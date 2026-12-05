-- Πλευρά πελάτη (δόση 2): ερωτηματολόγιο με έγκριση προπονητή, τεστ δύναμης, αλλαγή άσκησης.

-- Το ερωτηματολόγιο που στέλνει ο πελάτης από το /me. Ο προπονητής το βλέπει, το ελέγχει
-- και φτιάχνει το πρόγραμμα (τότε γίνεται approved). Υγεία μόνο με συγκατάθεση του ίδιου.
create table public.profile_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  health jsonb not null default '{}'::jsonb,
  health_consent_at timestamptz,
  note text check (length(note) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  check (health = '{}'::jsonb or health_consent_at is not null)
);
create index profile_requests_member_idx on public.profile_requests (member_id, created_at desc);
create index profile_requests_pending_idx on public.profile_requests (created_at desc) where status = 'pending';

-- Τεστ δύναμης: βάρος × επαναλήψεις μέχρι κοντά στην αποτυχία. Από αυτά βγαίνει το αρχικό βάρος κάθε άσκησης.
create table public.fitness_tests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  weight_kg numeric(6, 2) check (weight_kg >= 0 and weight_kg <= 1000),
  reps int check (reps between 1 and 30),
  tested_on date not null default current_date,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index fitness_tests_member_idx on public.fitness_tests (member_id, tested_on desc, created_at desc);

-- Κάθε αλλαγή άσκησης που έκανε ο πελάτης (και γιατί). Τη βλέπει ο προπονητής στις ειδοποιήσεις.
create table public.exercise_swaps (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  program_id uuid references public.programs (id) on delete cascade,
  from_exercise_id uuid references public.exercises (id) on delete set null,
  to_exercise_id uuid references public.exercises (id) on delete set null,
  reason text not null default 'other' check (reason in ('pain', 'equipment', 'dislike', 'hard', 'easy', 'other')),
  created_at timestamptz not null default now()
);
create index exercise_swaps_member_idx on public.exercise_swaps (member_id, created_at desc);

-- Πότε ο προπονητής είδε μια ειδοποίηση (για να μην ξαναεμφανίζεται).
create table public.alert_dismissals (
  key text primary key,
  dismissed_by uuid references public.profiles (id) on delete set null default auth.uid(),
  dismissed_at timestamptz not null default now()
);

alter table public.profile_requests enable row level security;
alter table public.fitness_tests enable row level security;
alter table public.exercise_swaps enable row level security;
alter table public.alert_dismissals enable row level security;

create policy profile_requests_staff on public.profile_requests for all using (public.is_staff()) with check (public.is_staff());
create policy profile_requests_self_read on public.profile_requests for select using (member_id = public.my_member_id());
create policy profile_requests_self_insert on public.profile_requests for insert
  with check (member_id = public.my_member_id() and status = 'pending' and reviewed_by is null and reviewed_at is null);

create policy fitness_tests_staff on public.fitness_tests for all using (public.is_staff()) with check (public.is_staff());
create policy fitness_tests_self_read on public.fitness_tests for select using (member_id = public.my_member_id());
create policy fitness_tests_self_insert on public.fitness_tests for insert with check (member_id = public.my_member_id());

create policy exercise_swaps_staff on public.exercise_swaps for all using (public.is_staff()) with check (public.is_staff());
create policy exercise_swaps_self_read on public.exercise_swaps for select using (member_id = public.my_member_id());

create policy alert_dismissals_staff on public.alert_dismissals for all using (public.is_staff()) with check (public.is_staff());

grant select, insert, update, delete on public.profile_requests, public.fitness_tests, public.exercise_swaps, public.alert_dismissals to authenticated;

-- Ο πελάτης αλλάζει μια άσκηση του προγράμματός του: σε αυτή τη μέρα και στις επόμενες εβδομάδες,
-- όπου υπάρχει η ίδια άσκηση. Μόνο στο δικό του πρόγραμμα. Γράφεται στο exercise_swaps.
create or replace function public.swap_my_exercise(p_program_exercise uuid, p_exercise uuid, p_reason text)
returns int
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_member_id();
  prog uuid;
  wk int;
  old uuid;
  n int;
begin
  if me is null then raise exception 'not a member'; end if;
  select d.program_id, d.week, pe.exercise_id into prog, wk, old
    from public.program_exercises pe
    join public.program_days d on d.id = pe.program_day_id
    join public.programs p on p.id = d.program_id
    where pe.id = p_program_exercise and p.member_id = me and not p.is_template;
  if prog is null then raise exception 'not your program'; end if;
  if not exists (select 1 from public.exercises where id = p_exercise) then raise exception 'unknown exercise'; end if;
  if old = p_exercise then return 0; end if;
  update public.program_exercises pe set exercise_id = p_exercise
    from public.program_days d
    where d.id = pe.program_day_id and d.program_id = prog and d.week >= wk and pe.exercise_id = old;
  get diagnostics n = row_count;
  insert into public.exercise_swaps (member_id, program_id, from_exercise_id, to_exercise_id, reason)
    values (me, prog, old, p_exercise, case when p_reason in ('pain', 'equipment', 'dislike', 'hard', 'easy') then p_reason else 'other' end);
  return n;
end $$;
revoke execute on function public.swap_my_exercise(uuid, uuid, text) from public, anon;
grant execute on function public.swap_my_exercise(uuid, uuid, text) to authenticated;

-- Ρυθμίσεις της μηχανής για όλο το γυμναστήριο (π.χ. προτιμήσεις ασκήσεων) και έτοιμα προφίλ (πρότυπα).
create table public.engine_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
create table public.profile_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  profile jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.engine_settings enable row level security;
alter table public.profile_templates enable row level security;
create policy engine_settings_staff on public.engine_settings for all using (public.is_staff()) with check (public.is_staff());
create policy profile_templates_staff on public.profile_templates for all using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.engine_settings, public.profile_templates to authenticated;
