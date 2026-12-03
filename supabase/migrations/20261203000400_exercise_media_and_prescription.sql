-- Φωτογραφίες και αγγλικές οδηγίες για τις ασκήσεις,
-- και πλήρης συνταγογράφηση ανά άσκηση προγράμματος (όπως στο Trainerize).

alter table public.exercises
  add column image_urls text[] not null default '{}',
  add column instructions_en text,
  add column source text;

-- Ανά άσκηση προγράμματος: χρόνος, απόσταση, βάρος/ένταση, ρυθμός, υπερσειρά.
alter table public.program_exercises
  add column duration text,
  add column distance text,
  add column load text,
  add column tempo text,
  add column superset text;

-- Η ανάθεση προγράμματος σε μέλος αντιγράφει και τα νέα πεδία.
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

    insert into public.program_exercises
      (program_day_id, exercise_id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset)
    select new_day, exercise_id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset
    from public.program_exercises where program_day_id = d.id;
  end loop;

  return new_program;
end;
$$;
