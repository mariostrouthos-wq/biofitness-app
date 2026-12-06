-- Κατάλογος 1000+ έτοιμων προγραμμάτων (supabase/seed/catalog).
-- 1) Νέο επίπεδο «elite» για επαγγελματίες/αγωνιστικούς αθλητές.
-- 2) Συνάρτηση φόρτωσης προγραμμάτων από JSON, ώστε το SQL του καταλόγου να μένει μικρό
--    (ένα jsonb ανά αρχείο αντί για χιλιάδες insert). Τρέχει μόνο από το SQL editor (postgres).

alter table public.programs drop constraint if exists programs_level_check;
alter table public.programs
  add constraint programs_level_check check (level in ('beginner', 'intermediate', 'advanced', 'elite'));

create index if not exists programs_template_level_idx on public.programs (level) where is_template;
create index if not exists programs_template_goal_idx on public.programs (goal) where is_template;
create index if not exists programs_template_sport_idx on public.programs (sport) where is_template;

-- data: [{ key, name, description, level, goal, sport, condition, days_per_week, duration_weeks, notes,
--          days: [{ week, title, items: [{ ex, sets, reps, rest, note, duration, distance, load, tempo, ss }] }] }]
-- Προγράμματα με library_key που υπάρχει ήδη παραλείπονται (ασφαλής επανεκτέλεση).
-- Επιστρέφει πόσα προγράμματα προστέθηκαν.
create or replace function public.load_library_programs(data jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  missing text;
  p jsonb;
  d jsonb;
  pid uuid;
  did uuid;
  di int;
  n int := 0;
begin
  -- Πρώτα έλεγχος: όλες οι ασκήσεις πρέπει να υπάρχουν στη βιβλιοθήκη (με name_en).
  select string_agg(distinct x->>'ex', ', ') into missing
  from jsonb_array_elements(data) p0
  cross join jsonb_array_elements(p0->'days') d0
  cross join jsonb_array_elements(d0->'items') x
  where not exists (select 1 from public.exercises e where lower(e.name_en) = lower(x->>'ex'));
  if missing is not null then
    raise exception 'Λείπουν ασκήσεις από τη βιβλιοθήκη: %', missing;
  end if;

  for p in select value from jsonb_array_elements(data) loop
    pid := null;
    insert into public.programs (library_key, name, description, is_template, level, goal, sport, condition, days_per_week, duration_weeks, notes)
    values (p->>'key', p->>'name', p->>'description', true, p->>'level', p->>'goal', p->>'sport', p->>'condition',
      (p->>'days_per_week')::int, (p->>'duration_weeks')::int, p->>'notes')
    on conflict (library_key) do nothing
    returning id into pid;
    continue when pid is null;
    n := n + 1;
    di := 0;
    for d in select value from jsonb_array_elements(p->'days') loop
      di := di + 1;
      insert into public.program_days (program_id, week, day, title)
      values (pid, coalesce((d->>'week')::int, 1), di, d->>'title')
      returning id into did;
      insert into public.program_exercises
        (program_day_id, exercise_id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset)
      select did, e.id, (x.ord - 1)::int, (x.v->>'sets')::int, x.v->>'reps', (x.v->>'rest')::int, x.v->>'note',
        x.v->>'duration', x.v->>'distance', x.v->>'load', x.v->>'tempo', x.v->>'ss'
      from jsonb_array_elements(d->'items') with ordinality x(v, ord)
      cross join lateral (
        select id from public.exercises where lower(name_en) = lower(x.v->>'ex') limit 1
      ) e;
    end loop;
  end loop;
  return n;
end;
$$;

revoke execute on function public.load_library_programs(jsonb) from public, anon, authenticated;
