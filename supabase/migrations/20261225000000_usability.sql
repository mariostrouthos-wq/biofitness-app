-- Easier CRM and member app: member search that forgives accents and Greeklish, what each package includes,
-- the gym's public page and place on the map, and how busy the gym usually is.
-- Only adds things: the app also works before this runs (the new parts are then simply not shown).

-- ---------------------------------------------------------------- search
-- "Μαρία", "μαρια" and "maria" give the same key: accents go, and Greek and Latin letters meet in one simple form
-- that also joins the usual ways of writing a name (Χαραλάμπους / Charalambous, Λευτέρης / Lefteris, Ξένια / Xenia).
create or replace function public.name_search_key(s text) returns text
language plpgsql immutable parallel safe set search_path = public as $$
declare k text := lower(coalesce(s, ''));
begin
  k := translate(k, 'άέήίόύώϊϋΐΰςàáâäçèéêëìíîïñòóôöùúûü', 'αεηιουωιυιυσaaaaceeeeiiiinoooouuuu');
  k := replace(replace(replace(k, 'ου', 'u'), 'αυ', 'av'), 'ευ', 'ev');
  k := replace(replace(k, 'θ', 'th'), 'ψ', 'ps');
  k := translate(k, 'αβγδεζηικλμνξοπρστυφχω', 'avgdeziiklmnhoprstifho');
  k := replace(replace(replace(replace(k, 'ou', 'u'), 'ph', 'f'), 'ch', 'h'), 'ks', 'h');
  k := replace(replace(k, 'mp', 'mq'), 'mb', 'mq');
  k := replace(replace(k, 'nt', 'nd'), 'ng', 'g');
  k := translate(k, 'xcybwj', 'hkivoi');
  k := replace(replace(replace(k, 'ai', 'e'), 'oi', 'i'), 'ei', 'i');
  k := replace(replace(k, 'af', 'av'), 'ef', 'ev');
  k := regexp_replace(k, '(^|\s)(gi|ii)', '\1i', 'g');
  return regexp_replace(k, '([a-z])\1+', '\1', 'g');
end $$;

/* Members whose name, email, phone or card number matches every word typed. The caller's own rights apply (RLS). */
create or replace function public.search_members(q text, lim int default 12)
returns table (id uuid, full_name text, phone text, email text, status text, ends_on date, sessions_left int, balance numeric)
language sql stable security invoker set search_path = public as $$
  with w as (
    select lower(x) as raw, public.name_search_key(x) as key
    from regexp_split_to_table(left(trim(coalesce(q, '')), 80), '\s+') x where x <> ''
  ), d as (select regexp_replace(coalesce(q, ''), '\D', '', 'g') as digits),
  hit as (
    select m.* from public.members m, d
    where exists (select 1 from w) and (
      not exists (
        select 1 from w where not (
          position(w.key in public.name_search_key(m.full_name)) > 0
          or position(w.raw in lower(coalesce(m.email, ''))) > 0
          or lower(coalesce(m.card_number, '')) = w.raw))
      or (length(d.digits) >= 3 and position(d.digits in regexp_replace(coalesce(m.phone, ''), '\D', '', 'g')) > 0))
  )
  select h.id, h.full_name, h.phone, h.email, h.status::text, ms.ends_on, ms.sessions_left, coalesce(b.balance, 0)
  from (
    select * from hit
    order by (status = 'active') desc,
      (public.name_search_key(full_name) like (select key from w limit 1) || '%') desc, full_name
    limit least(greatest(lim, 1), 50)
  ) h
  left join lateral (
    select x.ends_on, x.sessions_left from public.memberships x where x.member_id = h.id
    order by x.ends_on desc nulls first limit 1) ms on true
  left join public.member_balances b on b.member_id = h.id
  order by (h.status = 'active') desc,
    (public.name_search_key(h.full_name) like (select key from w limit 1) || '%') desc, h.full_name
$$;
revoke all on function public.search_members(text, int) from public, anon;
grant execute on function public.search_members(text, int) to authenticated;

-- ---------------------------------------------------------------- what a package includes
alter table public.packages add column if not exists includes text[] not null default '{}';
alter table public.packages drop constraint if exists packages_includes_check;
alter table public.packages add constraint packages_includes_check
  check (cardinality(includes) <= 12 and length(array_to_string(includes, '')) <= 1200);

-- ---------------------------------------------------------------- the gym's place, hours and public page
alter table public.gyms
  add column if not exists lat double precision check (lat between -90 and 90),
  add column if not exists lng double precision check (lng between -180 and 180),
  -- {"1": ["06:00","22:00"], …, "7": null}: 1 = Monday; a missing or null day is closed
  add column if not exists hours jsonb,
  add column if not exists about text check (length(about) <= 1000),
  add column if not exists amenities text[] not null default '{}',
  -- Shown on the public map and page only when the gym's admin switches it on
  add column if not exists listed boolean not null default false,
  add column if not exists timezone text not null default 'Europe/Nicosia';
alter table public.gyms drop constraint if exists gyms_amenities_check;
alter table public.gyms add constraint gyms_amenities_check check (cardinality(amenities) <= 30);
alter table public.gyms drop constraint if exists gyms_place_check;
alter table public.gyms add constraint gyms_place_check check ((lat is null) = (lng is null));

/* Gyms that chose to appear on the public map. Only what they publish, never members or staff. */
create or replace function public.gyms_directory()
returns table (code text, name text, logo_url text, color text, address text, lat double precision, lng double precision, hours jsonb, amenities text[], timezone text)
language sql stable security definer set search_path = public as $$
  select g.code, g.name, g.logo_url, g.color, g.address, g.lat, g.lng, g.hours, g.amenities, g.timezone
  from public.gyms g where g.active and g.listed order by g.name limit 2000
$$;
revoke all on function public.gyms_directory() from public;
grant execute on function public.gyms_directory() to anon, authenticated;

/* The public page of one gym: contact, hours, packages sold online and the kinds of classes of the next two weeks. */
create or replace function public.gym_public(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', g.code, 'name', g.name, 'logo_url', g.logo_url, 'color', g.color, 'address', g.address, 'phone', g.phone,
    'email', g.email, 'website', g.website, 'lat', g.lat, 'lng', g.lng, 'hours', g.hours, 'about', g.about,
    'amenities', g.amenities, 'timezone', g.timezone, 'cancel_hours', g.cancel_hours,
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.name, 'price', p.price, 'duration_days', p.duration_days,
        'session_count', p.session_count, 'weekly_visits', p.weekly_visits, 'credits', p.credits,
        'off_peak_only', p.off_peak_only, 'includes', p.includes) order by p.price)
      from public.packages p where p.gym_id = g.id and p.active and p.sell_online and p.trainer_id is null and p.price > 0), '[]'),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('title', c.title, 'per_week', c.n) order by c.n desc, c.title)
      from (select title, ceil(count(*) / 2.0)::int as n from public.class_sessions
            where gym_id = g.id and kind = 'class' and starts_at between now() and now() + interval '14 days'
            group by title order by count(*) desc limit 12) c), '[]'))
  from public.gyms g where g.active and g.listed and g.code = lower(trim(p_code))
$$;
revoke all on function public.gym_public(text) from public;
grant execute on function public.gym_public(text) to anon, authenticated;

-- ---------------------------------------------------------------- how busy the gym usually is
/* Average check-ins per hour for one weekday over the last 6 weeks, for the caller's own gym. Numbers only.
   Nothing until there are at least 40 check-ins, so a quiet gym does not show a misleading picture. */
create or replace function public.gym_busy(p_dow int)
returns table (hour int, avg_visits numeric)
language sql stable security definer set search_path = public as $$
  with g as (select id, timezone as tz from public.gyms where id = public.my_gym_id()),
  a as (
    select t.checked_in_at at time zone g.tz as at from public.attendance t join g on t.gym_id = g.id
    where auth.uid() is not null and t.checked_in_at > now() - interval '42 days' and t.checked_in_at <= now()
  )
  select extract(hour from at)::int, round(count(*) / 6.0, 2) from a
  where extract(isodow from at) = p_dow and (select count(*) from a) >= 40
  group by 1 order by 1
$$;
revoke all on function public.gym_busy(int) from public, anon;
grant execute on function public.gym_busy(int) to authenticated;
