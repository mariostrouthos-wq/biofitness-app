-- Πλάνα διατροφής μέλους (src/lib/nutrition). Κρατάμε τα στοιχεία που μπήκαν (input), τους στόχους (targets)
-- και ολόκληρο το πλάνο (plan) όπως το είδε ο προπονητής, ώστε να μην αλλάζει αν αλλάξει η μηχανή.
-- Το προσωπικό τα φτιάχνει και τα σβήνει. Το μέλος βλέπει μόνο τα δικά του, και μόνο όσα είναι ενεργά.
create table public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  engine_version text not null,
  input jsonb not null,
  targets jsonb not null,
  plan jsonb not null,
  notes text check (length(notes) <= 4000),
  active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index nutrition_plans_member_idx on public.nutrition_plans (member_id, created_at desc);

alter table public.nutrition_plans enable row level security;
create policy nutrition_plans_staff on public.nutrition_plans for all
  using (public.is_staff()) with check (public.is_staff());
create policy nutrition_plans_self_read on public.nutrition_plans for select
  using (member_id = public.my_member_id() and active);

revoke all on public.nutrition_plans from anon;
grant select, insert, update, delete on public.nutrition_plans to authenticated;
