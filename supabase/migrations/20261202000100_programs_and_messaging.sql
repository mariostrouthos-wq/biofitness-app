-- Ανάθεση προγράμματος και αυτόματα μηνύματα

-- ---------------------------------------------------------------
-- Αντιγραφή προτύπου προγράμματος σε προσωπικό πρόγραμμα μέλους
-- (security invoker: ισχύουν οι κανόνες πρόσβασης του χρήστη που την καλεί)
-- ---------------------------------------------------------------
create or replace function public.assign_program(template_id uuid, target_member uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  new_program uuid;
  d record;
  new_day uuid;
begin
  if not public.is_staff() then
    raise exception 'Μόνο το προσωπικό αναθέτει προγράμματα' using errcode = '42501';
  end if;

  insert into public.programs (name, description, is_template, member_id)
  select name, description, false, target_member from public.programs where id = template_id
  returning id into new_program;

  if new_program is null then
    raise exception 'Το πρόγραμμα δεν βρέθηκε' using errcode = 'P0001';
  end if;

  for d in select * from public.program_days where program_id = template_id order by week, day loop
    insert into public.program_days (program_id, week, day, title)
    values (new_program, d.week, d.day, d.title)
    returning id into new_day;

    insert into public.program_exercises (program_day_id, exercise_id, position, sets, reps, rest_seconds, note)
    select new_day, exercise_id, position, sets, reps, rest_seconds, note
    from public.program_exercises where program_day_id = d.id;
  end loop;

  return new_program;
end $$;

-- ---------------------------------------------------------------
-- Στοιχεία επικοινωνίας για τα κανάλια
-- ---------------------------------------------------------------
alter table public.members
  add column telegram_chat_id text,
  add column viber_user_id text,
  add column messages_opt_out boolean not null default false;

create type public.message_channel as enum ('email', 'sms', 'whatsapp', 'viber', 'telegram', 'push');
create type public.message_trigger as enum (
  'birthday',            -- offset_days ημέρες πριν τα γενέθλια (0 = ανήμερα)
  'membership_expiring', -- offset_days ημέρες πριν τη λήξη (αρνητικό = μετά τη λήξη)
  'balance_due',         -- οφειλή >= min_amount, επανάληψη κάθε repeat_days
  'inactive',            -- offset_days ημέρες χωρίς check-in
  'scheduled'            -- μία φορά, στις send_on, σε όλα τα ενεργά μέλη
);
create type public.outbox_status as enum ('pending', 'sent', 'failed', 'skipped');

create table public.message_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger public.message_trigger not null,
  channel public.message_channel not null default 'email',
  offset_days int not null default 0,
  min_amount numeric(10, 2),
  repeat_days int not null default 7 check (repeat_days > 0),
  send_on date,
  send_time time not null default '10:00',
  subject text,
  template text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (trigger <> 'scheduled' or send_on is not null)
);

create table public.message_outbox (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid references public.message_rules (id) on delete set null,
  member_id uuid references public.members (id) on delete cascade,
  channel public.message_channel not null,
  recipient text,
  subject text,
  body text not null,
  status public.outbox_status not null default 'pending',
  error text,
  attempts int not null default 0,
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index message_outbox_pending_idx on public.message_outbox (created_at) where status = 'pending';

alter table public.message_rules enable row level security;
alter table public.message_outbox enable row level security;

create policy message_rules_admin on public.message_rules for all
  using (public.is_admin()) with check (public.is_admin());
create policy message_rules_staff_read on public.message_rules for select
  using (public.is_staff());
create policy message_outbox_staff_read on public.message_outbox for select
  using (public.is_staff());
create policy message_outbox_admin on public.message_outbox for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------
-- Συμπλήρωση προτύπου: {{name}}, {{first_name}}, {{end_date}}, {{package}}, {{balance}}
-- ---------------------------------------------------------------
create or replace function public.render_template(tpl text, vars jsonb)
returns text language plpgsql immutable as $$
declare
  k text;
  result text := tpl;
begin
  for k in select jsonb_object_keys(vars) loop
    result := replace(result, '{{' || k || '}}', coalesce(vars ->> k, ''));
  end loop;
  return result;
end $$;

create or replace function public.recipient_for(m public.members, ch public.message_channel)
returns text language sql stable as $$
  select case ch
    when 'email' then m.email
    when 'sms' then m.phone
    when 'whatsapp' then m.phone
    when 'viber' then coalesce(m.viber_user_id, m.phone)
    when 'telegram' then m.telegram_chat_id
    when 'push' then m.profile_id::text
  end
$$;

-- ---------------------------------------------------------------
-- Βάζει στην ουρά τα μηνύματα που πρέπει να φύγουν σήμερα.
-- Τρέχει κάθε ώρα (pg_cron). Κάθε μήνυμα μπαίνει μία φορά χάρη στο dedupe_key.
-- ---------------------------------------------------------------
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
    insert into public.message_outbox (rule_id, member_id, channel, recipient, subject, body, status, error, dedupe_key)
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
