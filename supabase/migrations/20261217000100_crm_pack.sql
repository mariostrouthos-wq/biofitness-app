-- CRM pack (Mario 2026-12-17):
--   * Ακύρωση μαθήματος από το μέλος μόνο μέχρι gyms.cancel_hours (24) ώρες πριν. Μετά δεν γίνεται.
--   * Leads + δοκιμαστικό: δημόσια φόρμα (submit_lead), στάδια νέο → δοκιμή → μέλος / χάθηκε.
--   * Παραπομπή φίλου (members.referral_code / referred_by), οικογένεια (members.family_id).
--   * Αυτόματα μηνύματα: υπενθύμιση μαθήματος, μήνυμα μετά τη δοκιμή, αίτημα κριτικής Google.
--   * Μέλη σε κίνδυνο (members_at_risk), kiosk check-in (kiosk_check_in), στατιστικά πλατφόρμας.

-- ---------------------------------------------------------------
-- Ρυθμίσεις ανά γυμναστήριο (τις αλλάζει ο διαχειριστής του γυμναστηρίου στο /gym)
-- ---------------------------------------------------------------
alter table public.gyms
  add column if not exists cancel_hours int not null default 24 check (cancel_hours between 0 and 168),
  add column if not exists google_review_url text check (google_review_url is null or google_review_url ~ '^https://');

-- ---------------------------------------------------------------
-- Ακύρωση κράτησης: το μέλος ακυρώνει δωρεάν μέχρι cancel_hours πριν. Μετά δεν επιτρέπεται.
-- Το προσωπικό μπορεί πάντα. Η αποχώρηση από λίστα αναμονής επιτρέπεται πάντα.
-- ---------------------------------------------------------------
create or replace function public.booking_cancel_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  starts timestamptz;
  hrs int;
begin
  if new.status = 'cancelled' and old.status = 'booked'
     and auth.uid() is not null and not public.is_staff() then
    select c.starts_at, coalesce(g.cancel_hours, 24) into starts, hrs
    from public.class_sessions c join public.gyms g on g.id = c.gym_id
    where c.id = new.class_id;
    if starts - now() < make_interval(hours => hrs) then
      raise exception 'Η ακύρωση γίνεται μέχρι % ώρες πριν το μάθημα.', hrs using errcode = 'P0002';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists bookings_cancel_guard on public.bookings;
create trigger bookings_cancel_guard before update on public.bookings
  for each row execute function public.booking_cancel_guard();

-- ---------------------------------------------------------------
-- Παραπομπή φίλου + οικογένεια
-- ---------------------------------------------------------------
alter table public.members
  add column if not exists referral_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  add column if not exists referred_by uuid references public.members (id) on delete set null,
  add column if not exists family_id uuid references public.members (id) on delete set null;
create unique index if not exists members_referral_code_idx on public.members (referral_code);
create index if not exists members_family_idx on public.members (family_id) where family_id is not null;

-- Η οικογένεια του μέλους που είναι συνδεδεμένο: ο υπεύθυνος (family_id = null, έχει μέλη) και όσοι δείχνουν σε αυτόν.
-- Τον σύνδεσμο πληρωμής τον βλέπει μόνο ο υπεύθυνος.
create or replace function public.my_family()
returns table (id uuid, full_name text, is_head boolean, is_me boolean, pay_token text)
language sql stable security definer set search_path = public as $$
  with me as (select m.id, coalesce(m.family_id, m.id) as head from public.members m where m.id = public.my_member_id())
  select m.id, m.full_name, m.id = me.head, m.id = me.id,
         case when me.id = me.head then m.pay_token end
  from public.members m, me
  where (m.id = me.head or m.family_id = me.head)
    and exists (select 1 from public.members f where f.family_id = me.head)
  order by m.id <> me.head, m.full_name
$$;
revoke all on function public.my_family() from public, anon;
grant execute on function public.my_family() to authenticated;

-- Κράτηση/ακύρωση μαθήματος για μέλος της οικογένειας (ίδιοι κανόνες με τη δική σου κράτηση).
create or replace function public.family_booking(p_class uuid, p_member uuid, p_cancel boolean default false)
returns public.booking_status
language plpgsql security definer set search_path = public as $$
declare
  head uuid := (select coalesce(family_id, id) from public.members where id = public.my_member_id());
  target public.members;
  cls public.class_sessions;
  b public.bookings;
  hrs int;
begin
  select * into target from public.members where id = p_member;
  if head is null or not found or coalesce(target.family_id, target.id) <> head then
    raise exception 'Δεν είναι μέλος της οικογένειάς σας.' using errcode = '42501';
  end if;
  select * into cls from public.class_sessions where id = p_class and gym_id = target.gym_id;
  if not found then raise exception 'Το μάθημα δεν βρέθηκε.' using errcode = 'P0002'; end if;
  select * into b from public.bookings where class_id = p_class and member_id = p_member;
  if p_cancel then
    if b.id is null or b.status not in ('booked', 'waitlisted') then return 'cancelled'; end if;
    hrs := (select cancel_hours from public.gyms where id = cls.gym_id);
    if b.status = 'booked' and cls.starts_at - now() < make_interval(hours => hrs) then
      raise exception 'Η ακύρωση γίνεται μέχρι % ώρες πριν το μάθημα.', hrs using errcode = 'P0002';
    end if;
    update public.bookings set status = 'cancelled' where id = b.id;
    return 'cancelled';
  end if;
  if cls.starts_at < now() then raise exception 'Το μάθημα έχει ήδη ξεκινήσει.' using errcode = 'P0002'; end if;
  if b.id is null then
    insert into public.bookings (class_id, member_id, status, gym_id) values (p_class, p_member, 'booked', cls.gym_id)
    returning * into b;
  elsif b.status = 'cancelled' then
    update public.bookings set status = 'booked' where id = b.id returning * into b;
  end if;
  return b.status;
end $$;
revoke all on function public.family_booking(uuid, uuid, boolean) from public, anon;
grant execute on function public.family_booking(uuid, uuid, boolean) to authenticated;

-- Οι κρατήσεις ενός μέλους της οικογένειας (για τη σελίδα μαθημάτων).
create or replace function public.family_bookings(p_member uuid, ids uuid[])
returns table (class_id uuid, status public.booking_status)
language sql stable security definer set search_path = public as $$
  select b.class_id, b.status from public.bookings b
  where b.member_id = p_member and b.class_id = any(ids)
    and exists (select 1 from public.my_family() f where f.id = p_member)
$$;
revoke all on function public.family_bookings(uuid, uuid[]) from public, anon;
grant execute on function public.family_bookings(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------
-- Leads (υποψήφια μέλη) και δοκιμαστικό
-- ---------------------------------------------------------------
do $$ begin
  create type public.lead_stage as enum ('new', 'trial', 'member', 'lost');
exception when duplicate_object then null; end $$;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  full_name text not null check (length(full_name) between 1 and 120),
  phone text check (phone is null or length(phone) <= 40),
  email text check (email is null or length(email) <= 200),
  source text check (source is null or length(source) <= 60),
  message text check (message is null or length(message) <= 1000),
  stage public.lead_stage not null default 'new',
  trial_at timestamptz,
  notes text,
  member_id uuid references public.members (id) on delete set null,
  referred_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone is not null or email is not null)
);
create index if not exists leads_gym_idx on public.leads (gym_id, stage, created_at desc);
alter table public.leads enable row level security;
drop trigger if exists leads_set_gym on public.leads;
create trigger leads_set_gym before insert on public.leads for each row execute function public.set_gym_id('owned');
drop policy if exists leads_staff on public.leads;
create policy leads_staff on public.leads for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists leads_gym on public.leads;
create policy leads_gym on public.leads as restrictive for all
  using (gym_id = public.my_gym_id()) with check (gym_id = public.my_gym_id());
grant select, insert, update, delete on public.leads to authenticated;

-- Δημόσια φόρμα (site, Instagram, παραπομπή φίλου). Χωρίς σύνδεση.
create or replace function public.submit_lead(
  p_gym text, p_name text, p_phone text, p_email text, p_source text default null,
  p_message text default null, p_ref text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  g uuid := (select id from public.gyms where code = lower(trim(p_gym)) and active);
  ph text := nullif(left(trim(coalesce(p_phone, '')), 40), '');
  em text := nullif(lower(left(trim(coalesce(p_email, '')), 200)), '');
  ref uuid;
begin
  if g is null then raise exception 'Το γυμναστήριο δεν βρέθηκε.' using errcode = 'P0002'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or (ph is null and em is null) then
    raise exception 'Γράψτε όνομα και τηλέφωνο ή email.' using errcode = '22023';
  end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Το email δεν είναι έγκυρο.' using errcode = '22023';
  end if;
  -- Όριο ενάντια σε spam: 30 αιτήσεις την ώρα ανά γυμναστήριο
  if (select count(*) from public.leads where gym_id = g and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Πολλές αιτήσεις. Δοκιμάστε σε λίγο.' using errcode = '54000';
  end if;
  -- Ίδιο άτομο ξανά μέσα σε 7 ημέρες: δεν γράφεται δεύτερη φορά
  if exists (select 1 from public.leads where gym_id = g and created_at > now() - interval '7 days'
             and ((ph is not null and phone = ph) or (em is not null and email = em))) then
    return true;
  end if;
  if p_ref is not null then
    ref := (select id from public.members where referral_code = p_ref and gym_id = g);
  end if;
  insert into public.leads (gym_id, full_name, phone, email, source, message, referred_by)
  values (g, left(trim(p_name), 120), ph, em,
          coalesce(nullif(left(trim(coalesce(p_source, '')), 60), ''), case when ref is not null then 'referral' else 'web' end),
          nullif(left(trim(coalesce(p_message, '')), 1000), ''), ref);
  return true;
end $$;
revoke all on function public.submit_lead(text, text, text, text, text, text, text) from public;
grant execute on function public.submit_lead(text, text, text, text, text, text, text) to anon, authenticated;

-- Μηνύματα προς leads: γράφονται στην ίδια ουρά
alter table public.message_outbox add column if not exists lead_id uuid references public.leads (id) on delete cascade;

-- ---------------------------------------------------------------
-- Αυτόματα μηνύματα: προσθήκη υπενθύμισης μαθήματος, μηνύματος μετά τη δοκιμή, αιτήματος κριτικής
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
    where active and (send_time <= local_now::time or trigger::text in ('class_reminder', 'trial_followup'))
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
      -- Υπενθύμιση μαθήματος: offset_days = ώρες πριν (η ουρά τρέχει κάθε ώρα)
      select m, jsonb_build_object('class', c.title,
                                   'time', to_char(c.starts_at at time zone 'Europe/Nicosia', 'HH24:MI'),
                                   'date', to_char(c.starts_at at time zone 'Europe/Nicosia', 'DD/MM')),
             r.id || ':' || bk.id
      from public.bookings bk
      join public.class_sessions c on c.id = bk.class_id
      join public.members m on m.id = bk.member_id
      where r.trigger::text = 'class_reminder' and bk.status = 'booked'
        and c.starts_at > now_ts and c.starts_at <= now_ts + make_interval(hours => greatest(r.offset_days, 1))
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

-- Προεπιλεγμένοι κανόνες για κάθε γυμναστήριο (μόνο αν δεν υπάρχει ήδη κανόνας αυτού του είδους),
-- και αυτόματα για κάθε νέο γυμναστήριο.
create or replace function public.seed_crm_rules(p_gym uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.message_rules (gym_id, name, trigger, channel, offset_days, subject, template, use_member_channel)
  select p_gym, x.name, x.trg::public.message_trigger, 'email', x.off, x.subj, x.tpl, true
  from (values
    ('Υπενθύμιση μαθήματος (2 ώρες πριν)', 'class_reminder', 2, 'Υπενθύμιση: {{class}} στις {{time}}',
     'Γεια {{first_name}}! Σε περιμένουμε σήμερα στις {{time}} για {{class}}.'),
    ('Μετά τη δοκιμή', 'trial_followup', 1, 'Πώς σου φάνηκε η δοκιμή στο {{gym}};',
     'Γεια {{first_name}}! Ευχαριστούμε που ήρθες για δοκιμή στο {{gym}}. Θέλεις να γίνεις μέλος; Απάντησε σε αυτό το email ή πάρε μας τηλέφωνο {{phone}}.'),
    ('Αίτημα κριτικής Google (10 επισκέψεις)', 'review_request', 10, 'Μας κάνεις μια χάρη;',
     'Γεια {{first_name}}! Έκλεισες 10 επισκέψεις, μπράβο! Αν σου αρέσει το γυμναστήριο, γράψε μας μια κριτική στο Google: {{review_link}}')
  ) as x(name, trg, off, subj, tpl)
  where not exists (select 1 from public.message_rules r where r.gym_id = p_gym and r.trigger::text = x.trg)
$$;
revoke all on function public.seed_crm_rules(uuid) from public, anon, authenticated;
select public.seed_crm_rules(id) from public.gyms;

create or replace function public.gyms_seed_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.seed_crm_rules(new.id);
  return new;
end $$;
drop trigger if exists gyms_seed_rules on public.gyms;
create trigger gyms_seed_rules after insert on public.gyms for each row execute function public.gyms_seed_rules();

-- ---------------------------------------------------------------
-- Μέλη σε κίνδυνο: ενεργή συνδρομή, αλλά 12+ ημέρες χωρίς επίσκεψη
-- ή οι επισκέψεις των τελευταίων 4 εβδομάδων έπεσαν στο μισό.
-- ---------------------------------------------------------------
create or replace function public.members_at_risk(p_days int default 12)
returns table (member_id uuid, full_name text, phone text, email text, last_visit timestamptz,
               days_away int, visits_28 int, visits_prev_28 int, ends_on date, reason text)
language sql stable security invoker set search_path = public as $$
  with active as (
    select m.*, (select max(coalesce(ms.ends_on, 'infinity'::date)) from public.memberships ms where ms.member_id = m.id) as ends
    from public.members m
    where m.status = 'active' and public.is_staff()
  ), stats as (
    select a.*,
      (select max(checked_in_at) from public.attendance x where x.member_id = a.id) as last_visit,
      (select count(*) from public.attendance x where x.member_id = a.id and x.checked_in_at > now() - interval '28 days')::int as v28,
      (select count(*) from public.attendance x where x.member_id = a.id
         and x.checked_in_at between now() - interval '56 days' and now() - interval '28 days')::int as p28
    from active a
    where a.ends >= public.gym_today()
  )
  select s.id, s.full_name, s.phone, s.email, s.last_visit,
         (public.gym_today() - (s.last_visit at time zone 'Europe/Nicosia')::date)::int,
         s.v28, s.p28, case when s.ends = 'infinity'::date then null else s.ends end,
         case when s.last_visit is null then 'never'
              when s.last_visit < now() - make_interval(days => p_days) then 'away'
              else 'dropping' end
  from stats s
  where s.last_visit is null
     or s.last_visit < now() - make_interval(days => p_days)
     or (s.p28 >= 4 and s.v28 * 2 <= s.p28)
  order by s.last_visit nulls first
$$;
revoke all on function public.members_at_risk(int) from public, anon;
grant execute on function public.members_at_risk(int) to authenticated;

-- ---------------------------------------------------------------
-- Kiosk check-in: η ρεσεψιόν σκανάρει το QR της κάρτας μέλους.
-- Δεν γράφει δεύτερη είσοδο μέσα σε 2 ώρες. Αφαιρεί μία συνεδρία από πακέτο συνεδριών.
-- ---------------------------------------------------------------
create or replace function public.kiosk_check_in(p_member uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m public.members;
  ms public.memberships;
  pkg text;
  already boolean;
  ok boolean;
begin
  if not public.is_staff() then raise exception 'Μόνο το προσωπικό' using errcode = '42501'; end if;
  select * into m from public.members where id = p_member and gym_id = public.my_gym_id();
  if not found then return jsonb_build_object('found', false); end if;
  select * into ms from public.memberships
   where member_id = m.id and coalesce(ends_on, 'infinity'::date) >= public.gym_today() and starts_on <= public.gym_today()
   order by (sessions_left is null or sessions_left > 0) desc, starts_on desc limit 1;
  pkg := (select name from public.packages where id = ms.package_id);
  ok := ms.id is not null and m.status = 'active' and (ms.sessions_left is null or ms.sessions_left > 0);
  already := exists (select 1 from public.attendance where member_id = m.id and checked_in_at > now() - interval '2 hours');
  if ok and not already then
    insert into public.attendance (member_id, gym_id) values (m.id, m.gym_id);
    if ms.sessions_left is not null then
      update public.memberships set sessions_left = sessions_left - 1 where id = ms.id returning * into ms;
    end if;
  end if;
  return jsonb_build_object(
    'found', true, 'ok', ok, 'already', already, 'name', m.full_name, 'status', m.status,
    'package', pkg, 'ends_on', ms.ends_on, 'sessions_left', ms.sessions_left,
    'due', coalesce((select due_now from public.member_dues where member_id = m.id), 0));
end $$;
revoke all on function public.kiosk_check_in(uuid) from public, anon;
grant execute on function public.kiosk_check_in(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Πίνακας πλατφόρμας: ανά γυμναστήριο, μέλη, ενεργά, επισκέψεις 30 ημερών, χρέωση
-- ---------------------------------------------------------------
create or replace function public.platform_stats()
returns table (gym_id uuid, members int, active_members int, visits_30 int, leads_30 int, monthly_fee numeric, paid_until date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Μόνο η πλατφόρμα' using errcode = '42501'; end if;
  return query
  select g.id,
    (select count(*) from public.members m where m.gym_id = g.id)::int,
    (select count(distinct ms.member_id) from public.memberships ms
       where ms.gym_id = g.id and coalesce(ms.ends_on, 'infinity'::date) >= public.gym_today())::int,
    (select count(*) from public.attendance a where a.gym_id = g.id and a.checked_in_at > now() - interval '30 days')::int,
    (select count(*) from public.leads l where l.gym_id = g.id and l.created_at > now() - interval '30 days')::int,
    g.plan_price + case when g.nutrition_enabled then g.nutrition_price else 0 end,
    g.paid_until
  from public.gyms g;
end $$;
revoke all on function public.platform_stats() from public, anon;
grant execute on function public.platform_stats() to authenticated;
