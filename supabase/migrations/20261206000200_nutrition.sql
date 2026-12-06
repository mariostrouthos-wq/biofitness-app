-- Nutrition planner (src/lib/nutrition).
-- nutrition_plans: one per member. The client fills in settings; every change goes back to the coach
-- ("pending") and only the coach can approve. adjust_kcal = the 2-week weight check correction.
-- food_logs: the client's food diary (planned meals ticked, foods searched, barcodes).
create table public.nutrition_plans (
  member_id uuid primary key references public.members (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'changes')),
  coach_note text check (length(coach_note) <= 2000),
  kcal_override int check (kcal_override between 800 and 6000),
  adjust_kcal int not null default 0 check (adjust_kcal between -750 and 750),
  adjusted_on date,
  adjust_log jsonb not null default '[]'::jsonb,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  eaten_on date not null default current_date,
  meal smallint not null default 0 check (meal between 0 and 9),
  name text not null check (length(name) <= 200),
  grams numeric(6, 1) not null check (grams > 0 and grams <= 5000),
  kcal numeric(6, 1) not null check (kcal >= 0),
  protein numeric(5, 1) not null default 0,
  carbs numeric(5, 1) not null default 0,
  fat numeric(5, 1) not null default 0,
  source text not null default 'food' check (source in ('plan', 'food', 'barcode', 'usda')),
  created_at timestamptz not null default now()
);
create index food_logs_member_idx on public.food_logs (member_id, eaten_on desc);

-- A client can change settings and accept the 2-week correction, but never approve a plan or
-- change the coach's fields. Any settings change sends the plan back to the coach.
create or replace function public.nutrition_plans_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_staff() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.coach_note := null; new.kcal_override := null;
    new.approved_by := null; new.approved_at := null;
    return new;
  end if;
  new.coach_note := old.coach_note; new.kcal_override := old.kcal_override;
  new.approved_by := old.approved_by; new.approved_at := old.approved_at;
  -- "seed" only reshuffles the meals, so it does not need a new approval.
  if (new.settings - 'seed') is distinct from (old.settings - 'seed') then
    new.status := 'pending';
  else
    new.status := old.status;
  end if;
  -- The client may move the correction by at most 250 kcal at a time.
  if abs(new.adjust_kcal - old.adjust_kcal) > 250 then
    new.adjust_kcal := old.adjust_kcal; new.adjusted_on := old.adjusted_on; new.adjust_log := old.adjust_log;
  end if;
  return new;
end $$;
create trigger nutrition_plans_guard before insert or update on public.nutrition_plans
  for each row execute function public.nutrition_plans_guard();

alter table public.nutrition_plans enable row level security;
alter table public.food_logs enable row level security;
create policy nutrition_plans_staff on public.nutrition_plans for all
  using (public.is_staff()) with check (public.is_staff());
create policy nutrition_plans_self on public.nutrition_plans for all
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());
create policy food_logs_staff on public.food_logs for all
  using (public.is_staff()) with check (public.is_staff());
create policy food_logs_self on public.food_logs for all
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());
grant select, insert, update, delete on public.nutrition_plans, public.food_logs to authenticated;
