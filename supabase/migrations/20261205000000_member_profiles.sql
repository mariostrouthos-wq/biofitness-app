-- Προφίλ μέλους για τη μηχανή προγραμμάτων (src/lib/engine).
-- profile: στόχος, επίπεδο, ημέρες, λεπτά, εξοπλισμός, ύπνος, στρες, προτιμήσεις.
-- health: τραυματισμοί, παθήσεις, PAR-Q+. Αποθηκεύεται μόνο με συγκατάθεση (health_consent_at).
-- Πρόσβαση: μόνο το προσωπικό (admin/trainer). Το μέλος θα το βλέπει όταν μπει το ερωτηματολόγιο στο /me.
create table public.member_profiles (
  member_id uuid primary key references public.members (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  health jsonb not null default '{}'::jsonb,
  health_consent_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  check (health = '{}'::jsonb or health_consent_at is not null)
);

-- Κάθε πρόγραμμα που έφτιαξε η μηχανή: τι προφίλ πήρε, ποια έκδοση, ποιος σπόρος, γιατί.
create table public.program_generations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  program_id uuid references public.programs (id) on delete set null,
  engine_version text not null,
  seed bigint not null,
  variant int not null default 0,
  profile jsonb not null,
  result jsonb not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index program_generations_member_idx on public.program_generations (member_id, created_at desc);

alter table public.member_profiles enable row level security;
alter table public.program_generations enable row level security;
create policy member_profiles_staff on public.member_profiles for all
  using (public.is_staff()) with check (public.is_staff());
create policy program_generations_staff on public.program_generations for all
  using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.member_profiles, public.program_generations to authenticated;
