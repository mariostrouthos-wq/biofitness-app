-- WhatsApp: αυτόματα μηνύματα με εγκεκριμένα πρότυπα της Meta, και απαντήσεις μελών.

-- Οι τιμές που συμπληρώνουν το μήνυμα ({first_name}, {end_date} κ.λπ.), για τα πρότυπα του WhatsApp
alter table public.message_outbox add column vars jsonb not null default '{}'::jsonb;

create or replace function public.enqueue_due_messages(now_ts timestamptz default now())
returns int
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := now_ts at time zone 'Europe/Nicosia';
  d date := local_now::date;
  r public.message_rules;
  inserted int := 0;
  n int;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Μόνο ο διαχειριστής' using errcode = '42501';
  end if;

  for r in
    select * from public.message_rules
    where active and send_time <= local_now::time
  loop
    with targets as (
      -- Γενέθλια
      select m, jsonb_build_object() as extra, r.id || ':' || m.id || ':' || d as key
      from public.members m
      where r.trigger = 'birthday' and m.birth_date is not null
        and to_char(m.birth_date, 'MM-DD') = to_char(d + r.offset_days, 'MM-DD')
      union all
      -- Λήξη συνδρομής (μόνο αν δεν έχει ανανεωθεί)
      select m, jsonb_build_object('end_date', to_char(ms.ends_on, 'DD/MM/YYYY'), 'package', p.name),
             r.id || ':' || ms.id
      from public.memberships ms
      join public.members m on m.id = ms.member_id
      join public.packages p on p.id = ms.package_id
      where r.trigger = 'membership_expiring'
        and ms.ends_on = d + r.offset_days
        and not exists (
          select 1 from public.memberships later
          where later.member_id = ms.member_id and later.id <> ms.id
            and coalesce(later.ends_on, 'infinity'::date) > ms.ends_on
        )
      union all
      -- Οφειλές
      select m, jsonb_build_object('balance', to_char(b.balance, 'FM999990.00') || ' €'),
             r.id || ':' || m.id || ':' || ((d - date '2000-01-01') / r.repeat_days)
      from public.member_balances b
      join public.members m on m.id = b.member_id
      where r.trigger = 'balance_due' and b.balance >= greatest(coalesce(r.min_amount, 0.01), 0.01)
      union all
      -- Χωρίς παρουσία για offset_days ημέρες
      select m, jsonb_build_object(), r.id || ':' || m.id || ':' || d
      from public.members m
      where r.trigger = 'inactive'
        and (select max(checked_in_at at time zone 'Europe/Nicosia')::date from public.attendance a where a.member_id = m.id)
            = d - r.offset_days
      union all
      -- Προγραμματισμένη αποστολή σε όλους
      select m, jsonb_build_object(), r.id || ':' || m.id
      from public.members m
      where r.trigger = 'scheduled' and r.send_on = d
    )
    insert into public.message_outbox (rule_id, member_id, channel, recipient, subject, body, vars, status, error, dedupe_key)
    select
      r.id,
      (t.m).id,
      r.channel,
      public.recipient_for(t.m, r.channel),
      r.subject,
      public.render_template(
        r.template,
        jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1)) || t.extra
      ),
      jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1)) || t.extra,
      case when public.recipient_for(t.m, r.channel) is null then 'skipped'::public.outbox_status else 'pending' end,
      case when public.recipient_for(t.m, r.channel) is null then 'Λείπει στοιχείο επικοινωνίας' end,
      t.key
    from targets t
    where (t.m).status = 'active' and not (t.m).messages_opt_out
    on conflict (dedupe_key) do nothing;

    get diagnostics n = row_count;
    inserted := inserted + n;
  end loop;

  return inserted;
end $$;


revoke all on function public.enqueue_due_messages(timestamptz) from public, anon;

-- ---------------------------------------------------------------
-- Μηνύματα που στέλνουν τα μέλη στο νούμερο WhatsApp της εφαρμογής.
-- Τα γράφει η function whatsapp-webhook (service role).
-- ---------------------------------------------------------------
create table public.whatsapp_inbound (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text unique,
  from_number text not null,
  from_name text,
  member_id uuid references public.members (id) on delete set null,
  body text not null,
  received_at timestamptz not null default now(),
  read_at timestamptz
);
create index whatsapp_inbound_received_idx on public.whatsapp_inbound (received_at desc);
create index whatsapp_inbound_member_idx on public.whatsapp_inbound (member_id, received_at desc);

alter table public.whatsapp_inbound enable row level security;
create policy whatsapp_inbound_staff_read on public.whatsapp_inbound for select using (public.is_staff());
create policy whatsapp_inbound_staff_update on public.whatsapp_inbound for update using (public.is_staff()) with check (public.is_staff());
grant select, update on public.whatsapp_inbound to authenticated;

-- Βρίσκει το μέλος από τον αριθμό που έστειλε (μόνο ψηφία, με κωδικό χώρας, π.χ. 35799123456)
create or replace function public.member_by_phone(digits text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.members
  where phone is not null
    and (
      regexp_replace(phone, '\D', '', 'g') = digits
      or regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^00', '') = digits
      or '357' || regexp_replace(phone, '\D', '', 'g') = digits
    )
  order by (status = 'active') desc, created_at desc
  limit 1
$$;
revoke all on function public.member_by_phone(text) from public, anon, authenticated;

-- Οι functions (send-messages, whatsapp-webhook) τρέχουν ως service_role
grant usage on schema public to service_role;
grant select, insert, update on public.whatsapp_inbound to service_role;
grant select, update on public.message_outbox to service_role;
grant select on public.message_rules, public.members to service_role;
grant execute on function public.member_by_phone(text) to service_role;
