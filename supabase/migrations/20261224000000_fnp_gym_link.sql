-- Σύνδεση BioZeus ↔ Fit&NutriPlans με ένα πάτημα, και δοκιμή με λίγα μέλη. Τρέχει πολλές φορές χωρίς πρόβλημα.
--   * Κωδικός μίας χρήσης (8 γράμματα, 15 λεπτά) στη θέση του μόνιμου κλειδιού μέσα στον σύνδεσμο. Το κλειδί δίνεται μόνο στο Fit&NutriPlans που τον εξαργυρώνει.
--   * Συγκατάθεση του μέλους: πότε συμφώνησε και σε ποιο κείμενο. Το «πού πόνεσα» (στοιχείο υγείας) φτάνει στον προπονητή μόνο με ξεχωριστό ναι.
--   * Δοκιμή: ο διαχειριστής διαλέγει μέλη (έως gyms.fnp_seats). Έχουν ολόκληρο το Fit&NutriPlans για 30 μέρες από τη σύνδεση.
--   * Μέτρηση: ποιες μέρες το άνοιξε κάθε μέλος που συνδέθηκε (μόνο η μέρα, τίποτα από όσα κάνει εκεί).
-- Οι παλιές συνδέσεις μένουν, χωρίς τον πόνο, αφού δεν τον είχε εγκρίνει κανείς.

alter table public.gyms add column if not exists fnp_seats int not null default 0 check (fnp_seats between 0 and 5000);
update public.gyms set fnp_seats = 20 where is_default and fnp_seats = 0;

-- Τις θέσεις τις αλλάζει μόνο η πλατφόρμα (όπως την τιμή και τη διατροφή).
create or replace function public.gyms_seats_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.fnp_seats is distinct from old.fnp_seats and current_user in ('authenticated', 'anon') and not public.is_platform_admin() then
    raise exception 'Αυτά τα αλλάζει μόνο η πλατφόρμα' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists gyms_seats_guard on public.gyms;
create trigger gyms_seats_guard before update on public.gyms for each row execute function public.gyms_seats_guard();

alter table public.fnp_links
  add column if not exists consent_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists share_pain boolean not null default false;

create table if not exists public.fnp_codes (
  code_hash text primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  consent_version text not null,
  share_pain boolean not null default false,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index if not exists fnp_codes_member_idx on public.fnp_codes (member_id, created_at);

create table if not exists public.fnp_opens (
  member_id uuid not null references public.members (id) on delete cascade,
  day date not null,
  primary key (member_id, day)
);

create table if not exists public.fnp_trial (
  member_id uuid primary key references public.members (id) on delete cascade,
  gym_id uuid not null references public.gyms (id) on delete cascade,
  added_by uuid default auth.uid(),
  added_at timestamptz not null default now(),
  starts_on date, -- η μέρα της πρώτης σύνδεσης
  ends_on date
);
create index if not exists fnp_trial_gym_idx on public.fnp_trial (gym_id);

-- Κανένα policy: οι πίνακες διαβάζονται μόνο μέσα από τις συναρτήσεις παρακάτω.
alter table public.fnp_codes enable row level security;
alter table public.fnp_opens enable row level security;
alter table public.fnp_trial enable row level security;

-- ---------------------------------------------------------------
-- Μέλος (συνδεδεμένο στο BioZeus)
-- ---------------------------------------------------------------
create or replace function public.fnp_link_code(p_consent text, p_pain boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare
  m uuid := public.my_member_id();
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 σύμβολα, χωρίς 0/O και 1/I
  raw bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  code text := '';
begin
  if m is null then raise exception 'not a member'; end if;
  if coalesce(p_consent, '') = '' then raise exception 'no consent'; end if;
  if (select count(*) from public.fnp_codes where member_id = m and created_at > now() - interval '1 hour') >= 20 then raise exception 'limit'; end if;
  -- τα bytes 6 και 8 του uuid έχουν σταθερά bits: παίρνουμε τα 0-5 και 9-10
  for i in 0..7 loop
    code := code || substr(abc, get_byte(raw, case when i < 6 then i else i + 3 end) % 32 + 1, 1);
  end loop;
  delete from public.fnp_codes where member_id = m and created_at < now() - interval '1 day';
  update public.fnp_codes set used_at = now() where member_id = m and used_at is null; -- ισχύει μόνο ο τελευταίος
  insert into public.fnp_codes (code_hash, member_id, consent_version, share_pain)
    values (public.fnp_hash(code), m, left(p_consent, 40), coalesce(p_pain, false));
  return code;
end $$;

-- Το μέλος ανοίγει ή κλείνει το «πού πόνεσα» όποτε θέλει.
create or replace function public.fnp_set_pain(p_on boolean)
returns void
language sql security definer set search_path = public
as $$ update public.fnp_links set share_pain = coalesce(p_on, false) where member_id = public.my_member_id() and revoked_at is null $$;

create or replace function public.fnp_link_status()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('linked', count(l.*) > 0, 'created_at', max(l.created_at), 'last_used_at', max(l.last_used_at),
    'pain', coalesce(bool_or(l.share_pain), false),
    'trial', exists (select 1 from public.fnp_trial t where t.member_id = public.my_member_id() and (t.ends_on is null or t.ends_on >= public.gym_today())),
    'trial_ends', (select t.ends_on from public.fnp_trial t where t.member_id = public.my_member_id()))
  from public.fnp_links l where l.member_id = public.my_member_id() and l.revoked_at is null
$$;

-- ---------------------------------------------------------------
-- Fit&NutriPlans (χωρίς σύνδεση: ο κωδικός ή το κλειδί είναι η απόδειξη)
-- ---------------------------------------------------------------
-- Κωδικός → κλειδί, μία φορά. null αν ο κωδικός δεν ισχύει. Έως 5 συσκευές ανά μέλος, η παλιότερη φεύγει.
create or replace function public.fnp_link_claim(p_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  c public.fnp_codes%rowtype;
  tok text;
begin
  update public.fnp_codes set used_at = now()
    where code_hash = public.fnp_hash(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')))
      and used_at is null and created_at > now() - interval '15 minutes'
    returning * into c;
  if c.member_id is null then return null; end if;
  update public.fnp_links set revoked_at = now() where revoked_at is null and token_hash in (
    select token_hash from public.fnp_links where member_id = c.member_id and revoked_at is null order by created_at desc offset 4);
  update public.fnp_links set share_pain = c.share_pain where member_id = c.member_id and revoked_at is null;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.fnp_links (token_hash, member_id, consent_at, consent_version, share_pain)
    values (public.fnp_hash(tok), c.member_id, c.created_at, c.consent_version, c.share_pain);
  update public.fnp_trial set starts_on = public.gym_today(), ends_on = public.gym_today() + 30
    where member_id = c.member_id and starts_on is null;
  return tok;
end $$;

-- Αποσύνδεση από το Fit&NutriPlans: σταματά το κλειδί και εδώ.
create or replace function public.fnp_unlink(p_token text)
returns void
language sql security definer set search_path = public
as $$ update public.fnp_links set revoked_at = now() where token_hash = public.fnp_hash(p_token) and revoked_at is null $$;

-- Ό,τι ξέρει το Fit&NutriPlans για το γυμναστήριο και τη δοκιμή (χωρίς όνομα ή πρόγραμμα). null αν το κλειδί δεν ισχύει.
create or replace function public.fnp_gym(p_token text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('gym', g.name, 'pain', l.share_pain,
    'pro_until', (select t.ends_on from public.fnp_trial t where t.member_id = m.id and t.ends_on >= public.gym_today()),
    'member_key', public.fnp_hash('fnp-member:' || m.id::text))
  from public.fnp_links l join public.members m on m.id = l.member_id join public.gyms g on g.id = m.gym_id
  where l.token_hash = public.fnp_hash(p_token) and l.revoked_at is null and length(coalesce(p_token, '')) >= 32
$$;

create or replace function public.fnp_opened(p_token text)
returns void
language sql security definer set search_path = public
as $$ insert into public.fnp_opens (member_id, day) select m, public.gym_today() from public.fnp_member(p_token) m where m is not null on conflict do nothing $$;

-- Καταγραφή: όπως πριν, αλλά ο πόνος περνά μόνο αν το μέλος το έχει επιτρέψει.
do $$ begin
  if to_regprocedure('public.fnp_log_raw(text, uuid, date, jsonb)') is null then
    alter function public.fnp_log(text, uuid, date, jsonb) rename to fnp_log_raw;
  end if;
end $$;
revoke execute on function public.fnp_log_raw(text, uuid, date, jsonb) from public, anon, authenticated;
create or replace function public.fnp_log(p_token text, p_day uuid, p_on date, p_items jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  items jsonb := case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end;
begin
  if not coalesce((select share_pain from public.fnp_links where token_hash = public.fnp_hash(p_token) and revoked_at is null), false) then
    select coalesce(jsonb_agg(x - 'pain'), '[]'::jsonb) into items from jsonb_array_elements(items) x where jsonb_typeof(x) = 'object';
  end if;
  return public.fnp_log_raw(p_token, p_day, p_on, items);
end $$;

-- ---------------------------------------------------------------
-- Προσωπικό: η δοκιμή
-- ---------------------------------------------------------------
create or replace function public.fnp_trial_set(p_member uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  g uuid := public.my_gym_id();
  seats int;
begin
  if not public.is_admin() then raise exception 'Μόνο ο διαχειριστής.' using errcode = '42501'; end if;
  if not exists (select 1 from public.members where id = p_member and gym_id = g) then raise exception 'bad member'; end if;
  if not p_on then delete from public.fnp_trial where member_id = p_member; return; end if;
  select fnp_seats into seats from public.gyms where id = g for update; -- δύο πατήματα μαζί δεν περνούν το όριο
  if exists (select 1 from public.fnp_trial where member_id = p_member) then return; end if;
  if (select count(*) from public.fnp_trial where gym_id = g) >= seats then
    raise exception 'Οι θέσεις της δοκιμής γέμισαν (%).', seats;
  end if;
  -- όποιος είναι ήδη συνδεδεμένος ξεκινά σήμερα, οι άλλοι τη μέρα που θα συνδεθούν
  insert into public.fnp_trial (member_id, gym_id, starts_on, ends_on)
    select p_member, g, case when x.on_ then public.gym_today() end, case when x.on_ then public.gym_today() + 30 end
    from (select exists (select 1 from public.fnp_links where member_id = p_member and revoked_at is null) as on_) x;
end $$;

-- Τα μέλη της δοκιμής: σύνδεση, μέρες που το άνοιξαν σε κάθε εβδομάδα από τη σύνδεση, προπονήσεις που ήρθαν από εκεί.
create or replace function public.fnp_trial_list()
returns table (member_id uuid, full_name text, added_at timestamptz, starts_on date, ends_on date, linked boolean,
               last_open date, weeks int[], workouts int)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, t.added_at, t.starts_on, t.ends_on,
    exists (select 1 from public.fnp_links l where l.member_id = m.id and l.revoked_at is null),
    (select max(o.day) from public.fnp_opens o where o.member_id = m.id),
    (select array_agg((select count(*)::int from public.fnp_opens o where o.member_id = m.id
        and o.day >= t.starts_on + w * 7 and o.day < t.starts_on + (w + 1) * 7) order by w) from generate_series(0, 3) w),
    (select count(*)::int from public.workout_sessions s where s.member_id = m.id and s.note = 'Fit&NutriPlans' and s.performed_on >= t.starts_on)
  from public.fnp_trial t join public.members m on m.id = t.member_id
  where t.gym_id = public.my_gym_id() and public.is_staff()
  order by m.full_name
$$;

-- Ποιους να καλέσουμε: ενεργή συνδρομή, πρόγραμμα από προπονητή και λογαριασμός στην εφαρμογή. Πρώτοι όσοι προπονούνται πιο συχνά.
create or replace function public.fnp_trial_candidates()
returns table (member_id uuid, full_name text, visits_28 int, workouts_28 int)
language sql stable security definer set search_path = public as $$
  select * from (
    select m.id, m.full_name,
      (select count(*)::int from public.attendance a where a.member_id = m.id and a.checked_in_at > now() - interval '28 days') as v,
      (select count(*)::int from public.workout_sessions s where s.member_id = m.id and s.performed_on > public.gym_today() - 28) as w
    from public.members m
    where m.gym_id = public.my_gym_id() and public.is_staff() and m.status = 'active' and m.profile_id is not null
      and not exists (select 1 from public.fnp_trial t where t.member_id = m.id)
      and exists (select 1 from public.programs p where p.member_id = m.id and not p.is_template)
      and exists (select 1 from public.memberships s where s.member_id = m.id and (s.ends_on is null or s.ends_on >= public.gym_today()))
  ) c order by c.v + c.w desc, c.full_name limit 60
$$;

revoke execute on function public.fnp_link_code(text, boolean), public.fnp_set_pain(boolean), public.fnp_link_status(),
  public.fnp_trial_set(uuid, boolean), public.fnp_trial_list(), public.fnp_trial_candidates() from public, anon;
grant execute on function public.fnp_link_code(text, boolean), public.fnp_set_pain(boolean), public.fnp_link_status(),
  public.fnp_trial_set(uuid, boolean), public.fnp_trial_list(), public.fnp_trial_candidates() to authenticated;
revoke execute on function public.fnp_link_claim(text), public.fnp_unlink(text), public.fnp_gym(text), public.fnp_opened(text), public.fnp_log(text, uuid, date, jsonb) from public;
grant execute on function public.fnp_link_claim(text), public.fnp_unlink(text), public.fnp_gym(text), public.fnp_opened(text), public.fnp_log(text, uuid, date, jsonb) to anon, authenticated;
