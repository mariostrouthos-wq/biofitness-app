-- Ημερολόγιο γυμναστών + PT, μαζί με το πακέτο CRM (20261217000100):
--  * Η υπενθύμιση μαθήματος (class_reminder) δείχνει και γυμναστή / χώρο / σύνδεσμο online ({{trainer}}, {{place}}).
--    Οι παλιοί κανόνες session_reminder (αν υπάρχουν) συνεχίζουν να δουλεύουν.
--  * Η προπληρωμένη συνεδρία PT επιστρέφει με τον ίδιο κανόνα ακύρωσης του γυμναστηρίου (gyms.cancel_hours).
--    Το gym_settings.pt_cancel_hours δεν χρησιμοποιείται πια.

create or replace function public.bookings_refund_pt_credit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  starts timestamptz;
  hours int;
begin
  if tg_op = 'DELETE' then
    if old.membership_id is not null and old.status = 'booked' then
      update public.memberships set sessions_left = coalesce(sessions_left, 0) + 1 where id = old.membership_id;
    end if;
    return old;
  end if;
  if old.membership_id is null or old.status <> 'booked' or new.status <> 'cancelled' then return new; end if;
  select c.starts_at, coalesce(g.cancel_hours, 24) into starts, hours
    from public.class_sessions c left join public.gyms g on g.id = c.gym_id
    where c.id = new.class_id;
  if public.is_staff() or auth.uid() is null or starts - now() >= make_interval(hours => hours) then
    update public.memberships set sessions_left = coalesce(sessions_left, 0) + 1 where id = old.membership_id;
    update public.bookings set membership_id = null where id = new.id;
  end if;
  return new;
end $$;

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
    where active and (send_time <= local_now::time or trigger::text in ('class_reminder', 'session_reminder', 'trial_followup'))
  loop
    -- Μηνύματα σε leads (δεν είναι ακόμη μέλη): μόνο με email
    if r.trigger::text = 'trial_followup' then
      insert into public.message_outbox (rule_id, lead_id, gym_id, channel, recipient, subject, body, vars, status, error, dedupe_key)
      select r.id, l.id, l.gym_id, 'email', l.email, r.subject,
             public.render_template(r.template, v), v,
             case when l.email is null then 'skipped'::public.outbox_status else 'pending' end,
             case when l.email is null then 'Λείπει email' end,
             r.id || ':lead:' || l.id
      from public.leads l
      join public.gyms g on g.id = l.gym_id
      cross join lateral (select jsonb_build_object(
        'name', l.full_name, 'first_name', split_part(l.full_name, ' ', 1), 'gym', g.name,
        'phone', coalesce(g.phone, '')) as v) x
      where l.gym_id = r.gym_id and l.stage = 'trial' and l.trial_at is not null
        and l.trial_at <= now_ts - make_interval(days => r.offset_days)
        and l.trial_at > now_ts - make_interval(days => r.offset_days + 3)
      on conflict (dedupe_key) do nothing;
      get diagnostics n = row_count;
      inserted := inserted + n;
      continue;
    end if;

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
      union all
      -- Υπενθύμιση μαθήματος / ραντεβού με γυμναστή (class_reminder: offset_days = ώρες πριν,
      -- session_reminder: offset_hours). Μία φορά ανά κράτηση. Με γυμναστή, χώρο ή σύνδεσμο online.
      select m, jsonb_build_object('class', c.title,
                                   'time', to_char(c.starts_at at time zone 'Europe/Nicosia', 'HH24:MI'),
                                   'date', to_char(c.starts_at at time zone 'Europe/Nicosia', 'DD/MM'),
                                   'trainer', coalesce(nullif(pr.full_name, ''), ''),
                                   'place', case when c.mode = 'online' then 'Online' || coalesce(': ' || c.video_url, '')
                                                 else coalesce(l.name, '') end),
             r.id || ':' || bk.id
      from public.bookings bk
      join public.class_sessions c on c.id = bk.class_id
      join public.members m on m.id = bk.member_id
      left join public.profiles pr on pr.id = c.trainer_id
      left join public.locations l on l.id = c.location_id
      where r.trigger::text in ('class_reminder', 'session_reminder') and bk.status = 'booked'
        and c.starts_at > now_ts
        and c.starts_at <= now_ts + make_interval(hours => case when r.trigger::text = 'session_reminder'
                                                                 then r.offset_hours else greatest(r.offset_days, 1) end)
      union all
      -- Αίτημα κριτικής Google: μία φορά, όταν το μέλος φτάσει offset_days επισκέψεις
      select m, jsonb_build_object('review_link', g.google_review_url), r.id || ':' || m.id
      from public.members m
      join public.gyms g on g.id = m.gym_id
      where r.trigger::text = 'review_request' and g.google_review_url is not null
        and (select count(*) from public.attendance a where a.member_id = m.id) >= greatest(r.offset_days, 1)
        and exists (select 1 from public.attendance a where a.member_id = m.id
                    and a.checked_in_at > now_ts - interval '3 days')
    ),
    chosen as (
      select t.*, public.channel_for(t.m, r) as ch,
             jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1),
                                'pay_link', coalesce((select rtrim(s.app_url, '/') from public.gym_settings s where s.gym_id = (t.m).gym_id), 'https://biofitness-app.vercel.app') || '/pay/' || (t.m).pay_token) || t.extra as v
      from targets t
      where (t.m).status = 'active' and not (t.m).messages_opt_out and (t.m).gym_id = r.gym_id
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
