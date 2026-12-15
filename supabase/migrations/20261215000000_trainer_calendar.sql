-- ---------------------------------------------------------------
-- Ημερολόγιο γυμναστών:
--  * Ραντεβού personal training (kind = 'pt') δίπλα στα ομαδικά μαθήματα (kind = 'class'),
--    στο γυμναστήριο ή online (mode = 'online', με σύνδεσμο βιντεοκλήσης).
--    Ραντεβού χωρίς πελάτη = ελεύθερη ώρα που κλείνει μόνος του ο πελάτης από την εφαρμογή.
--  * Σύνδεσμος ημερολογίου (Google / Apple / Outlook) για κάθε μέλος και κάθε γυμναστή:
--    /cal/<calendar_token>, ενημερώνεται μόνος του.
--  * Αυτόματη υπενθύμιση πριν το ραντεβού (κανόνας μηνυμάτων «Υπενθύμιση ραντεβού»).
-- ---------------------------------------------------------------

alter table public.class_sessions
  add column if not exists kind text not null default 'class' check (kind in ('class', 'pt')),
  add column if not exists mode text not null default 'gym' check (mode in ('gym', 'online')),
  add column if not exists video_url text check (video_url is null or video_url ~* '^https://'),
  add column if not exists notes text;
create index if not exists class_sessions_trainer_idx on public.class_sessions (trainer_id, starts_at);

-- Μυστικός σύνδεσμος ημερολογίου (μπορεί να αλλάξει αν διαρρεύσει)
alter table public.members
  add column if not exists calendar_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists members_calendar_token_idx on public.members (calendar_token);
alter table public.profiles
  add column if not exists calendar_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists profiles_calendar_token_idx on public.profiles (calendar_token);

-- Ο πελάτης δεν πρέπει να βλέπει ποιος έχει κλείσει ραντεβού με γυμναστή:
-- βλέπει τα ομαδικά μαθήματα, τις ελεύθερες ώρες PT και τα δικά του ραντεβού.
-- (security definer: ο πελάτης δεν βλέπει τις κρατήσεις των άλλων, άρα ο έλεγχος «είναι ελεύθερο» γίνεται εδώ)
create or replace function public.pt_visible_to_me(p_class uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bookings b where b.class_id = p_class and b.member_id = public.my_member_id())
      or not exists (select 1 from public.bookings b where b.class_id = p_class and b.status in ('booked', 'attended', 'waitlisted'))
$$;
revoke all on function public.pt_visible_to_me(uuid) from public, anon;
grant execute on function public.pt_visible_to_me(uuid) to authenticated;

drop policy if exists classes_read on public.class_sessions;
create policy classes_read on public.class_sessions for select
  using (
    auth.uid() is not null and (
      kind = 'class'
      or public.is_staff()
      or public.pt_visible_to_me(id)
    )
  );

-- Ο πελάτης αλλάζει τον σύνδεσμο ημερολογίου του (αν τον έστειλε κατά λάθος σε άλλον)
create or replace function public.reset_my_calendar_token()
returns text
language plpgsql security definer set search_path = public as $$
declare
  tok text := replace(gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if public.is_staff() then
    update public.profiles set calendar_token = tok where id = auth.uid();
  else
    update public.members set calendar_token = tok where id = public.my_member_id();
  end if;
  return tok;
end $$;
revoke all on function public.reset_my_calendar_token() from public, anon;
grant execute on function public.reset_my_calendar_token() to authenticated;

-- Ο πελάτης βλέπει τον δικό του σύνδεσμο (τα members είναι ορατά στον ίδιο, αλλά κρατάμε μία είσοδο)
create or replace function public.my_calendar_token()
returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_staff()
    then (select calendar_token from public.profiles where id = auth.uid())
    else (select calendar_token from public.members where id = public.my_member_id())
  end
$$;
revoke all on function public.my_calendar_token() from public, anon;
grant execute on function public.my_calendar_token() to authenticated;

-- ---------------------------------------------------------------
-- Υπενθύμιση ραντεβού: Χ ώρες πριν από κάθε κράτηση (μάθημα ή PT).
-- ---------------------------------------------------------------
alter type public.message_trigger add value if not exists 'session_reminder';
alter table public.message_rules
  add column if not exists offset_hours int not null default 24 check (offset_hours between 1 and 168);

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
    where active and (send_time <= local_now::time or trigger::text = 'session_reminder')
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
      union all
      -- Υπενθύμιση ραντεβού: κρατήσεις που ξεκινούν μέσα στις επόμενες offset_hours ώρες (μία φορά ανά κράτηση)
      select m,
             jsonb_build_object(
               'class', c.title,
               'date', to_char(c.starts_at at time zone 'Europe/Nicosia', 'DD/MM/YYYY'),
               'time', to_char(c.starts_at at time zone 'Europe/Nicosia', 'HH24:MI'),
               'trainer', coalesce(nullif(pr.full_name, ''), ''),
               'place', case when c.mode = 'online' then 'Online' || coalesce(': ' || c.video_url, '')
                             else coalesce(l.name, '') end),
             r.id || ':' || bk.id
      from public.bookings bk
      join public.class_sessions c on c.id = bk.class_id
      join public.members m on m.id = bk.member_id
      left join public.profiles pr on pr.id = c.trainer_id
      left join public.locations l on l.id = c.location_id
      where r.trigger::text = 'session_reminder'
        and bk.status = 'booked'
        and m.gym_id = r.gym_id
        and c.starts_at > now_ts
        and c.starts_at <= now_ts + make_interval(hours => r.offset_hours)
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
