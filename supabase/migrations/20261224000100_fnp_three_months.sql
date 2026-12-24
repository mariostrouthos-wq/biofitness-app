-- Fit&NutriPlans δωρεάν για 3 μήνες σε όλα τα ενεργά μέλη (Mario, 24/12/2026). Τρέχει πολλές φορές χωρίς πρόβλημα.
--   * Οι μήνες του δώρου είναι ρύθμιση του γυμναστηρίου (gyms.fnp_months). Μετράνε από τη μέρα που συνδέεται το κάθε μέλος.
--   * fnp_trial_add_all: βάζει με μία κίνηση κάθε ενεργό μέλος με συνδρομή που δεν έχει λήξει. Δεν στέλνει τίποτα.
-- Χρειάζεται πρώτα το 20261224000000_fnp_gym_link.sql.

alter table public.gyms add column if not exists fnp_months int not null default 3 check (fnp_months between 1 and 24);
update public.gyms set fnp_seats = 300 where is_default and fnp_seats < 300;

create or replace function public.gyms_seats_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.fnp_seats, new.fnp_months) is distinct from (old.fnp_seats, old.fnp_months) and current_user in ('authenticated', 'anon') and not public.is_platform_admin() then
    raise exception 'Αυτά τα αλλάζει μόνο η πλατφόρμα' using errcode = '42501';
  end if;
  return new;
end $$;

-- Η τελευταία μέρα του δώρου για όποιον ξεκινά σήμερα.
create or replace function public.fnp_trial_end(p_gym uuid)
returns date
language sql stable security definer set search_path = public
as $$ select (public.gym_today() + make_interval(months => g.fnp_months))::date from public.gyms g where g.id = p_gym $$;
revoke execute on function public.fnp_trial_end(uuid) from public, anon, authenticated;

create or replace function public.fnp_link_status()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('linked', count(l.*) > 0, 'created_at', max(l.created_at), 'last_used_at', max(l.last_used_at),
    'pain', coalesce(bool_or(l.share_pain), false),
    'trial', exists (select 1 from public.fnp_trial t where t.member_id = public.my_member_id() and (t.ends_on is null or t.ends_on >= public.gym_today())),
    'months', (select g.fnp_months from public.members m join public.gyms g on g.id = m.gym_id where m.id = public.my_member_id()),
    'trial_ends', (select t.ends_on from public.fnp_trial t where t.member_id = public.my_member_id()))
  from public.fnp_links l where l.member_id = public.my_member_id() and l.revoked_at is null
$$;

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
  update public.fnp_trial set starts_on = public.gym_today(), ends_on = public.fnp_trial_end(gym_id)
    where member_id = c.member_id and starts_on is null;
  return tok;
end $$;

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
    select p_member, g, case when x.on_ then public.gym_today() end, case when x.on_ then public.fnp_trial_end(g) end
    from (select exists (select 1 from public.fnp_links where member_id = p_member and revoked_at is null) as on_) x;
end $$;

-- Μέλη ενός γυμναστηρίου με συνδρομή που ισχύει και δεν έχουν ακόμα το δώρο. Όποιος είναι ήδη συνδεδεμένος ξεκινά σήμερα.
create or replace function public.fnp_trial_fill(p_gym uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare
  seats int;
  n int;
begin
  select fnp_seats into seats from public.gyms where id = p_gym for update;
  insert into public.fnp_trial (member_id, gym_id, starts_on, ends_on)
    select x.id, p_gym, case when x.on_ then public.gym_today() end, case when x.on_ then public.fnp_trial_end(p_gym) end
    from (select m.id, exists (select 1 from public.fnp_links l where l.member_id = m.id and l.revoked_at is null) as on_
          from public.members m
          where m.gym_id = p_gym and m.status = 'active'
            and exists (select 1 from public.memberships s where s.member_id = m.id and (s.ends_on is null or s.ends_on >= public.gym_today()))) x
    on conflict (member_id) do nothing;
  get diagnostics n = row_count;
  if n > 0 and (select count(*) from public.fnp_trial where gym_id = p_gym) > seats then
    raise exception 'Οι θέσεις της δοκιμής γέμισαν (%).', seats;
  end if;
  return n;
end $$;
revoke execute on function public.fnp_trial_fill(uuid) from public, anon, authenticated;

create or replace function public.fnp_trial_add_all()
returns int
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο ο διαχειριστής.' using errcode = '42501'; end if;
  return public.fnp_trial_fill(public.my_gym_id());
end $$;
revoke execute on function public.fnp_trial_add_all() from public, anon;
grant execute on function public.fnp_trial_add_all() to authenticated;

create or replace function public.fnp_trial_list()
returns table (member_id uuid, full_name text, added_at timestamptz, starts_on date, ends_on date, linked boolean,
               last_open date, weeks int[], workouts int)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, t.added_at, t.starts_on, t.ends_on,
    exists (select 1 from public.fnp_links l where l.member_id = m.id and l.revoked_at is null),
    (select max(o.day) from public.fnp_opens o where o.member_id = m.id),
    (select array_agg((select count(*)::int from public.fnp_opens o where o.member_id = m.id
        and o.day >= t.starts_on + w * 7 and o.day < t.starts_on + (w + 1) * 7) order by w) from generate_series(0, greatest(ceil((t.ends_on - t.starts_on) / 7.0)::int - 1, 3)) w),
    (select count(*)::int from public.workout_sessions s where s.member_id = m.id and s.note = 'Fit&NutriPlans' and s.performed_on >= t.starts_on)
  from public.fnp_trial t join public.members m on m.id = t.member_id
  where t.gym_id = public.my_gym_id() and public.is_staff()
  order by m.full_name
$$;
