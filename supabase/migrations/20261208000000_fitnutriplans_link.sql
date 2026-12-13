-- Σύνδεση με το Fit&NutriPlans (fitnutriplans.pages.dev):
-- ο πελάτης φτιάχνει στο /me ένα «κλειδί» και βλέπει το πρόγραμμα του προπονητή του στο Fit&NutriPlans.
-- Οι προπονήσεις που καταγράφει εκεί γυρίζουν εδώ (workout_sessions / workout_logs), για να τις βλέπει ο προπονητής.
-- Το κλειδί αποθηκεύεται μόνο ως hash. Ο πελάτης το ακυρώνει όποτε θέλει. Τρέχει πολλές φορές χωρίς πρόβλημα.

create table if not exists public.fnp_links (
  token_hash text primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists fnp_links_member_idx on public.fnp_links (member_id);
-- Κανένα policy: ο πίνακας διαβάζεται μόνο μέσα από τις συναρτήσεις παρακάτω.
alter table public.fnp_links enable row level security;

create or replace function public.fnp_hash(p_token text)
returns text language sql immutable set search_path = public
as $$ select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') $$;

-- Νέο κλειδί για τον συνδεδεμένο πελάτη (τα παλιά ακυρώνονται: ένα ενεργό κλειδί ανά πελάτη).
create or replace function public.fnp_link_create()
returns text
language plpgsql security definer set search_path = public as $$
declare
  m uuid := public.my_member_id();
  tok text;
begin
  if m is null then raise exception 'not a member'; end if;
  update public.fnp_links set revoked_at = now() where member_id = m and revoked_at is null;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.fnp_links (token_hash, member_id) values (public.fnp_hash(tok), m);
  return tok;
end $$;

-- Αποσύνδεση: ακυρώνει όλα τα κλειδιά του πελάτη.
create or replace function public.fnp_link_revoke()
returns void
language sql security definer set search_path = public
as $$ update public.fnp_links set revoked_at = now() where member_id = public.my_member_id() and revoked_at is null $$;

-- Πότε χρησιμοποιήθηκε τελευταία φορά (για να δείχνει το /me αν είναι συνδεδεμένο).
create or replace function public.fnp_link_status()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('linked', count(*) > 0, 'created_at', max(created_at), 'last_used_at', max(last_used_at))
  from public.fnp_links where member_id = public.my_member_id() and revoked_at is null
$$;

create or replace function public.fnp_member(p_token text)
returns uuid
language sql stable security definer set search_path = public
as $$ select member_id from public.fnp_links where token_hash = public.fnp_hash(p_token) and revoked_at is null and length(coalesce(p_token, '')) >= 32 $$;

-- Το τρέχον πρόγραμμα του πελάτη (όπως στο /me/program) + ποιες ημέρες έχει κάνει. null αν το κλειδί δεν ισχύει.
create or replace function public.fnp_program(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m uuid := public.fnp_member(p_token);
  prog public.programs%rowtype;
  out jsonb;
begin
  if m is null then return null; end if;
  update public.fnp_links set last_used_at = now() where token_hash = public.fnp_hash(p_token);
  select * into prog from public.programs
    where member_id = m and is_template = false order by created_at desc limit 1;
  select jsonb_build_object(
    'member', split_part(coalesce(mm.full_name, ''), ' ', 1),
    'program', case when prog.id is null then null else jsonb_build_object(
      'id', prog.id, 'name', prog.name, 'description', prog.description, 'notes', prog.notes,
      'days_per_week', prog.days_per_week, 'duration_weeks', prog.duration_weeks, 'created_at', prog.created_at,
      'days', coalesce((select jsonb_agg(jsonb_build_object(
          'id', d.id, 'week', d.week, 'day', d.day, 'title', d.title,
          'items', coalesce((select jsonb_agg(jsonb_build_object(
              'id', pe.id, 'sets', pe.sets, 'reps', pe.reps, 'duration', pe.duration, 'distance', pe.distance, 'load', pe.load,
              'tempo', pe.tempo, 'rest', pe.rest_seconds, 'superset', pe.superset, 'note', pe.note,
              'name', e.name, 'name_en', e.name_en, 'image', e.image_urls[1], 'youtube', e.youtube_url, 'muscle', e.muscle_group)
            order by pe.position) from public.program_exercises pe join public.exercises e on e.id = pe.exercise_id where pe.program_day_id = d.id), '[]'::jsonb))
        order by d.week, d.day) from public.program_days d where d.program_id = prog.id), '[]'::jsonb)) end,
    'done', coalesce((select jsonb_agg(jsonb_build_object('day', s.program_day_id, 'on', s.performed_on) order by s.performed_on desc)
      from public.workout_sessions s where s.member_id = m and prog.id is not null
        and s.program_day_id in (select id from public.program_days where program_id = prog.id)), '[]'::jsonb))
  into out from public.members mm where mm.id = m;
  return out;
end $$;

-- Καταγραφή προπόνησης από το Fit&NutriPlans. p_items: [{id: program_exercise id, pain, sets: [{kg, reps}]}]
create or replace function public.fnp_log(p_token text, p_day uuid, p_on date, p_items jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  m uuid := public.fnp_member(p_token);
  dy public.program_days%rowtype;
  sid uuid;
  it jsonb;
  st jsonb;
  pe public.program_exercises%rowtype;
  n int;
begin
  if m is null then raise exception 'bad token'; end if;
  select d.* into dy from public.program_days d join public.programs p on p.id = d.program_id
    where d.id = p_day and p.member_id = m and p.is_template = false;
  if dy.id is null then raise exception 'bad day'; end if;
  if p_on is null or p_on > current_date + 1 or p_on < current_date - 30 then raise exception 'bad date'; end if;
  if (select count(*) from public.workout_sessions where member_id = m and created_at > now() - interval '1 day') >= 20 then raise exception 'limit'; end if;
  insert into public.workout_sessions (member_id, program_day_id, title, performed_on, note)
    values (m, dy.id, coalesce(dy.title, 'Ημέρα ' || dy.day), p_on, 'Fit&NutriPlans') returning id into sid;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) limit 40 loop
    if coalesce(it->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
    select * into pe from public.program_exercises where id = (it->>'id')::uuid and program_day_id = dy.id;
    if pe.id is null then continue; end if;
    n := 0;
    for st in select * from jsonb_array_elements(coalesce(it->'sets', '[]'::jsonb)) limit 20 loop
      n := n + 1;
      insert into public.workout_logs (member_id, program_exercise_id, exercise_id, performed_on, set_number, reps, weight_kg, session_id, pain)
        values (m, pe.id, pe.exercise_id, p_on, n,
          case when jsonb_typeof(st->'reps') = 'number' then least(greatest((st->>'reps')::numeric, 0), 1000)::int end,
          case when jsonb_typeof(st->'kg') = 'number' then least(greatest((st->>'kg')::numeric, 0), 1000) end,
          sid, coalesce((it->>'pain')::boolean, false));
    end loop;
    if n = 0 and coalesce((it->>'pain')::boolean, false) then
      insert into public.workout_logs (member_id, program_exercise_id, exercise_id, performed_on, set_number, session_id, pain)
        values (m, pe.id, pe.exercise_id, p_on, 1, sid, true);
    end if;
  end loop;
  return sid;
end $$;

revoke execute on function public.fnp_link_create(), public.fnp_link_revoke(), public.fnp_link_status() from public, anon;
grant execute on function public.fnp_link_create(), public.fnp_link_revoke(), public.fnp_link_status() to authenticated;
revoke execute on function public.fnp_member(text) from public, anon, authenticated;
grant execute on function public.fnp_program(text), public.fnp_log(text, uuid, date, jsonb) to anon, authenticated;
