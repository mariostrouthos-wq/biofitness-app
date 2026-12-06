-- 10.000+ παραλλαγές ασκήσεων (supabase/seed/variants).
-- 1) load_exercises: φόρτωση ασκήσεων από JSON, ώστε τα αρχεία SQL να μένουν μικρά.
--    Όσες υπάρχουν ήδη (ίδιο name_en) παραλείπονται, άρα είναι ασφαλές να ξανατρέξει.
--    Τρέχει μόνο από το SQL editor (postgres).
-- 2) exercise_facets: μετρήσεις ανά μυϊκή ομάδα/εξοπλισμό για τα φίλτρα του ασκησιολογίου,
--    χωρίς να φορτώνονται όλες οι ασκήσεις στη σελίδα.

-- data: [{ n: όνομα, e: name_en, g: κύρια ομάδα, s: [δευτερεύοντες], q: εξοπλισμός, l: επίπεδο, c: κατηγορία, i: οδηγίες, ie: οδηγίες (αγγλικά) }]
create or replace function public.load_exercises(data jsonb, src text default null)
returns integer
language sql
set search_path = public
as $$
  with ins as (
    insert into public.exercises (name, name_en, muscle_group, secondary_muscles, equipment, level, category, instructions, instructions_en, source)
    select x->>'n', x->>'e', x->>'g',
           coalesce(array(select jsonb_array_elements_text(x->'s')), '{}'),
           x->>'q', x->>'l', x->>'c', x->>'i', x->>'ie', src
    from jsonb_array_elements(data) x
    on conflict (lower(name_en)) where name_en is not null do nothing
    returning 1
  )
  select count(*)::int from ins
$$;
revoke all on function public.load_exercises(jsonb, text) from public, anon, authenticated;

create or replace function public.exercise_facets()
returns table (kind text, value text, n bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select 'group', muscle_group, count(*) from public.exercises where muscle_group is not null group by muscle_group
  union all
  select 'equipment', equipment, count(*) from public.exercises where equipment is not null group by equipment
  union all
  select 'all', null, count(*) from public.exercises
$$;
grant execute on function public.exercise_facets() to authenticated;

create index if not exists exercises_equipment_idx on public.exercises (equipment);
create index if not exists exercises_name_order_idx on public.exercises (name);
