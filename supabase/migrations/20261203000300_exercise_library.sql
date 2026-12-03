-- Βιβλιοθήκη ασκήσεων και έτοιμων προγραμμάτων
-- Ασκήσεις: αγγλικό όνομα, δευτερεύοντες μύες, εξοπλισμός, επίπεδο, κατηγορία και
-- στήλη αναζήτησης χωρίς τόνους (ο χρήστης γράφει «πλατη» και βρίσκει «Πλάτη»).

-- Πεζά + αφαίρεση ελληνικών τόνων/διαλυτικών, ώστε η αναζήτηση να μη θέλει τόνους.
create or replace function public.search_fold(t text)
returns text
language sql immutable parallel safe
as $$
  select translate(lower(coalesce(t, '')), 'άέήίόύώϊϋΐΰς', 'αεηιουωιυιυσ')
$$;

-- Κείμενο αναζήτησης άσκησης (array_to_string δεν είναι immutable, οπότε το τυλίγουμε εδώ).
create or replace function public.exercise_search_text(
  name text, name_en text, muscle_group text, equipment text, category text, secondary text[]
)
returns text
language sql immutable parallel safe
as $$
  select public.search_fold(
    concat_ws(' ', name, name_en, muscle_group, equipment, category, array_to_string(secondary, ' '))
  )
$$;

alter table public.exercises
  add column name_en text,
  add column secondary_muscles text[] not null default '{}',
  add column equipment text,
  add column level text check (level in ('beginner', 'intermediate', 'advanced')),
  add column category text,
  add column search text generated always as (
    public.exercise_search_text(name, name_en, muscle_group, equipment, category, secondary_muscles)
  ) stored;

-- Το αγγλικό όνομα είναι το σταθερό κλειδί της βιβλιοθήκης (για επανεκτέλεση χωρίς διπλά).
create unique index exercises_name_en_idx on public.exercises (lower(name_en)) where name_en is not null;
create index exercises_group_idx on public.exercises (muscle_group);

alter table public.programs
  add column library_key text unique,
  add column level text check (level in ('beginner', 'intermediate', 'advanced')),
  add column goal text,
  add column sport text,
  add column condition text,
  add column days_per_week int check (days_per_week between 1 and 7),
  add column duration_weeks int check (duration_weeks > 0),
  add column notes text;
create index programs_filters_idx on public.programs (is_template, level, goal);

-- assign_program: το προσωπικό αντίγραφο κρατά και τα νέα στοιχεία (εκτός από library_key).
create or replace function public.assign_program(template_id uuid, target_member uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_program uuid;
  new_day uuid;
  d record;
begin
  if not public.is_staff() then
    raise exception 'Μόνο το προσωπικό αναθέτει προγράμματα' using errcode = '42501';
  end if;

  insert into public.programs (name, description, is_template, member_id, level, goal, sport, condition, days_per_week, duration_weeks, notes)
  select name, description, false, target_member, level, goal, sport, condition, days_per_week, duration_weeks, notes
  from public.programs where id = template_id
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
end;
$$;
