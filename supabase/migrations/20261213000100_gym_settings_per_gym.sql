-- Στοιχεία αποδείξεων ανά γυμναστήριο: κάθε νέο γυμναστήριο παίρνει τη δική του γραμμή στο gym_settings,
-- και οι σύνδεσμοι πληρωμής στις υπενθυμίσεις χρησιμοποιούν τη διεύθυνση του γυμναστηρίου του μέλους.

create or replace function public.gym_settings_for_new_gym()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.gym_settings (gym_id, name, address, phone, email, receipt_footer)
  values (new.id, new.name, new.address, new.phone, new.email, 'Ευχαριστούμε!')
  on conflict (gym_id) do nothing;
  return new;
end $$;
revoke all on function public.gym_settings_for_new_gym() from public, anon, authenticated;

drop trigger if exists gyms_settings_row on public.gyms;
create trigger gyms_settings_row after insert on public.gyms
for each row execute function public.gym_settings_for_new_gym();

-- Γυμναστήρια που φτιάχτηκαν πριν από αυτό
insert into public.gym_settings (gym_id, name, address, phone, email, receipt_footer)
select g.id, g.name, g.address, g.phone, g.email, 'Ευχαριστούμε!'
from public.gyms g
where not exists (select 1 from public.gym_settings s where s.gym_id = g.id);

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
      -- Οφειλές (μόνο το ληξιπρόθεσμο ποσό)
      select m, jsonb_build_object('balance', to_char(b.balance, 'FM999990.00') || ' €', 'due', to_char(b.due_now, 'FM999990.00') || ' €'),
             r.id || ':' || m.id || ':' || ((d - date '2000-01-01') / r.repeat_days)
      from public.member_dues b
      join public.members m on m.id = b.member_id
      where r.trigger = 'balance_due' and b.due_now >= greatest(coalesce(r.min_amount, 0.01), 0.01)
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
    ),
    chosen as (
      select t.*, public.channel_for(t.m, r) as ch,
             jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1),
                                'pay_link', coalesce((select rtrim(s.app_url, '/') from public.gym_settings s where s.gym_id = (t.m).gym_id), 'https://biofitness-app.vercel.app') || '/pay/' || (t.m).pay_token) || t.extra as v
      from targets t
      where (t.m).status = 'active' and not (t.m).messages_opt_out
    )
    insert into public.message_outbox (rule_id, member_id, channel, recipient, subject, body, vars, status, error, dedupe_key)
    select
      r.id,
      (c.m).id,
      c.ch,
      public.recipient_for(c.m, c.ch),
      r.subject,
      public.render_template(r.template, c.v),
      c.v,
      case when public.recipient_for(c.m, c.ch) is null then 'skipped'::public.outbox_status else 'pending' end,
      case when public.recipient_for(c.m, c.ch) is null then 'Λείπει στοιχείο επικοινωνίας' end,
      c.key
    from chosen c
    on conflict (dedupe_key) do nothing;

    get diagnostics n = row_count;
    inserted := inserted + n;
  end loop;

  return inserted;
end $$;
revoke all on function public.enqueue_due_messages(timestamptz) from public, anon;
