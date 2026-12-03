-- BioFitness: αρχικό σχήμα βάσης δεδομένων
-- Ρόλοι: admin (ιδιοκτήτης), trainer (συνεργάτες), client (πελάτες)

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Τύποι
-- ---------------------------------------------------------------
create type public.user_role as enum ('admin', 'trainer', 'client');
create type public.member_status as enum ('active', 'inactive');
create type public.package_kind as enum ('monthly', 'sessions', 'personal');
create type public.payment_method as enum ('cash', 'card', 'bank');
create type public.booking_status as enum ('booked', 'cancelled', 'attended', 'no_show');

-- ---------------------------------------------------------------
-- Προφίλ χρηστών (1-1 με auth.users)
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  full_name text not null default '',
  email text,
  phone text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Βοηθητικές συναρτήσεις για τους κανόνες πρόσβασης
-- ---------------------------------------------------------------
create or replace function public.current_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce((select role in ('admin', 'trainer') from public.profiles where id = auth.uid()), false) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;

-- ---------------------------------------------------------------
-- Μέλη (πελάτες γυμναστηρίου). Ένα μέλος μπορεί να μην έχει ακόμη λογαριασμό.
-- ---------------------------------------------------------------
create table public.members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  birth_date date,
  joined_on date not null default current_date,
  status public.member_status not null default 'active',
  trainer_id uuid references public.profiles (id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);
create index members_full_name_idx on public.members (lower(full_name));
create unique index members_email_idx on public.members (lower(email)) where email is not null;

create or replace function public.my_member_id()
returns uuid
language sql stable security definer set search_path = public
as $$ select id from public.members where profile_id = auth.uid() $$;

-- ---------------------------------------------------------------
-- Πακέτα, συνδρομές, πληρωμές
-- ---------------------------------------------------------------
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind public.package_kind not null default 'monthly',
  price numeric(10, 2) not null check (price >= 0),
  duration_days int check (duration_days > 0),
  session_count int check (session_count > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  package_id uuid not null references public.packages (id),
  starts_on date not null default current_date,
  ends_on date,
  sessions_left int,
  price numeric(10, 2) not null check (price >= 0),
  created_at timestamptz not null default now()
);
create index memberships_member_idx on public.memberships (member_id);
create index memberships_ends_on_idx on public.memberships (ends_on);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  membership_id uuid references public.memberships (id) on delete set null,
  amount numeric(10, 2) not null check (amount > 0),
  method public.payment_method not null default 'cash',
  paid_on date not null default current_date,
  note text,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index payments_member_idx on public.payments (member_id);

-- Υπόλοιπο ανά μέλος = σύνολο συνδρομών - σύνολο πληρωμών
create view public.member_balances
with (security_invoker = true) as
select
  m.id as member_id,
  coalesce((select sum(price) from public.memberships ms where ms.member_id = m.id), 0)
  - coalesce((select sum(amount) from public.payments p where p.member_id = m.id), 0) as balance
from public.members m;

-- ---------------------------------------------------------------
-- Μαθήματα, κρατήσεις, παρουσίες
-- ---------------------------------------------------------------
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  trainer_id uuid references public.profiles (id) on delete set null,
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min > 0),
  capacity int not null default 10 check (capacity > 0),
  created_at timestamptz not null default now()
);
create index class_sessions_starts_at_idx on public.class_sessions (starts_at);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.class_sessions (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  status public.booking_status not null default 'booked',
  created_at timestamptz not null default now(),
  unique (class_id, member_id)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) default auth.uid()
);
create index attendance_member_idx on public.attendance (member_id, checked_in_at desc);

-- Δεν επιτρέπεται κράτηση πάνω από τη χωρητικότητα
create or replace function public.enforce_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  taken int;
  cap int;
begin
  if new.status <> 'booked' then
    return new;
  end if;
  select capacity into cap from public.class_sessions where id = new.class_id for update;
  select count(*) into taken from public.bookings
    where class_id = new.class_id and status = 'booked' and id <> new.id;
  if taken >= cap then
    raise exception 'Το μάθημα είναι πλήρες' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger bookings_capacity
before insert or update of status on public.bookings
for each row execute function public.enforce_capacity();

-- ---------------------------------------------------------------
-- Ασκησιολόγιο και προγράμματα
-- ---------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text,
  youtube_url text check (youtube_url is null or youtube_url ~* '^https?://(www\.|m\.)?(youtube\.com|youtu\.be)/'),
  instructions text,
  created_at timestamptz not null default now()
);
create index exercises_name_idx on public.exercises (lower(name));

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_template boolean not null default true,
  member_id uuid references public.members (id) on delete cascade,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index programs_member_idx on public.programs (member_id);

create table public.program_days (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  week int not null default 1 check (week > 0),
  day int not null default 1 check (day > 0),
  title text,
  unique (program_id, week, day)
);

create table public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_day_id uuid not null references public.program_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  position int not null default 0,
  sets int check (sets > 0),
  reps text,
  rest_seconds int check (rest_seconds >= 0),
  note text
);
create index program_exercises_day_idx on public.program_exercises (program_day_id, position);

-- Καταγραφές προπόνησης από τον πελάτη
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  program_exercise_id uuid references public.program_exercises (id) on delete set null,
  exercise_id uuid not null references public.exercises (id),
  performed_on date not null default current_date,
  set_number int not null default 1,
  reps int,
  weight_kg numeric(6, 2),
  created_at timestamptz not null default now()
);
create index workout_logs_member_idx on public.workout_logs (member_id, performed_on desc);

-- Μετρήσεις προόδου
create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5, 2),
  body_fat_pct numeric(4, 1),
  waist_cm numeric(5, 1),
  chest_cm numeric(5, 1),
  hips_cm numeric(5, 1),
  photo_path text,
  note text,
  created_at timestamptz not null default now()
);
create index measurements_member_idx on public.measurements (member_id, measured_on desc);

-- Μηνύματα προπονητή - πελάτη (ένα νήμα ανά μέλος)
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) default auth.uid(),
  body text not null check (length(body) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_member_idx on public.messages (member_id, created_at);

-- ---------------------------------------------------------------
-- Νέος χρήστης => προφίλ. Αν το email ταιριάζει με μέλος, γίνεται σύνδεση.
-- ---------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    -- Ο πρώτος χρήστης γίνεται admin, όλοι οι υπόλοιποι ξεκινούν ως client
    case when exists (select 1 from public.profiles) then 'client'::public.user_role else 'admin'::public.user_role end
  );
  update public.members set profile_id = new.id
    where profile_id is null and email is not null and lower(email) = lower(new.email);
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Κανόνες πρόσβασης (Row Level Security)
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.packages enable row level security;
alter table public.memberships enable row level security;
alter table public.payments enable row level security;
alter table public.class_sessions enable row level security;
alter table public.bookings enable row level security;
alter table public.attendance enable row level security;
alter table public.exercises enable row level security;
alter table public.programs enable row level security;
alter table public.program_days enable row level security;
alter table public.program_exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.measurements enable row level security;
alter table public.messages enable row level security;

-- Προφίλ: ο καθένας βλέπει το δικό του, το προσωπικό βλέπει όλα, μόνο ο admin αλλάζει ρόλους
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_staff());
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_role());
create policy profiles_admin_all on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());

-- Πίνακες που διαχειρίζεται μόνο το προσωπικό, ενώ ο πελάτης βλέπει τα δικά του
create policy members_staff on public.members for all
  using (public.is_staff()) with check (public.is_staff());
create policy members_self on public.members for select
  using (profile_id = auth.uid());

create policy packages_staff on public.packages for all
  using (public.is_staff()) with check (public.is_staff());
create policy packages_read on public.packages for select
  using (auth.uid() is not null and active);

create policy memberships_staff on public.memberships for all
  using (public.is_staff()) with check (public.is_staff());
create policy memberships_self on public.memberships for select
  using (member_id = public.my_member_id());

-- Πληρωμές: μόνο ο admin σβήνει ή αλλάζει, οι προπονητές καταχωρούν
create policy payments_staff_read on public.payments for select
  using (public.is_staff());
create policy payments_staff_insert on public.payments for insert
  with check (public.is_staff());
create policy payments_admin_update on public.payments for update
  using (public.is_admin()) with check (public.is_admin());
create policy payments_admin_delete on public.payments for delete
  using (public.is_admin());
create policy payments_self on public.payments for select
  using (member_id = public.my_member_id());

create policy classes_staff on public.class_sessions for all
  using (public.is_staff()) with check (public.is_staff());
create policy classes_read on public.class_sessions for select
  using (auth.uid() is not null);

create policy bookings_staff on public.bookings for all
  using (public.is_staff()) with check (public.is_staff());
create policy bookings_self_read on public.bookings for select
  using (member_id = public.my_member_id());
create policy bookings_self_insert on public.bookings for insert
  with check (member_id = public.my_member_id() and status = 'booked');
create policy bookings_self_cancel on public.bookings for update
  using (member_id = public.my_member_id())
  with check (member_id = public.my_member_id() and status in ('booked', 'cancelled'));

create policy attendance_staff on public.attendance for all
  using (public.is_staff()) with check (public.is_staff());
create policy attendance_self on public.attendance for select
  using (member_id = public.my_member_id());

create policy exercises_staff on public.exercises for all
  using (public.is_staff()) with check (public.is_staff());
create policy exercises_read on public.exercises for select
  using (auth.uid() is not null);

create policy programs_staff on public.programs for all
  using (public.is_staff()) with check (public.is_staff());
create policy programs_self on public.programs for select
  using (member_id = public.my_member_id());

create policy program_days_staff on public.program_days for all
  using (public.is_staff()) with check (public.is_staff());
create policy program_days_self on public.program_days for select
  using (exists (select 1 from public.programs p where p.id = program_id and p.member_id = public.my_member_id()));

create policy program_exercises_staff on public.program_exercises for all
  using (public.is_staff()) with check (public.is_staff());
create policy program_exercises_self on public.program_exercises for select
  using (exists (
    select 1 from public.program_days d join public.programs p on p.id = d.program_id
    where d.id = program_day_id and p.member_id = public.my_member_id()
  ));

create policy workout_logs_staff on public.workout_logs for all
  using (public.is_staff()) with check (public.is_staff());
create policy workout_logs_self on public.workout_logs for all
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());

create policy measurements_staff on public.measurements for all
  using (public.is_staff()) with check (public.is_staff());
create policy measurements_self on public.measurements for all
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());

create policy messages_staff on public.messages for all
  using (public.is_staff()) with check (public.is_staff() and sender_id = auth.uid());
create policy messages_self_read on public.messages for select
  using (member_id = public.my_member_id());
create policy messages_self_insert on public.messages for insert
  with check (member_id = public.my_member_id() and sender_id = auth.uid());
