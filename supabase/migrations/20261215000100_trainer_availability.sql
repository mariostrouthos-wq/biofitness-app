-- ---------------------------------------------------------------
-- Διαθεσιμότητα γυμναστών και κλείσιμο ραντεβού από τον πελάτη:
--  * Ο γυμναστής δηλώνει τις ώρες που δουλεύει (π.χ. Δευτέρα 08:00-13:00, ραντεβού 60 λεπτών).
--  * Ο πελάτης βλέπει τις ώρες του γυμναστή: ελεύθερες ή «κλεισμένες» (χωρίς ονόματα) και κλείνει μόνος του.
--  * Ο ίδιος γυμναστής δεν μπορεί να έχει δύο ραντεβού/μαθήματα που επικαλύπτονται.
--  * Ιδιωτικότητα: ο ιδιοκτήτης της πλατφόρμας δεν βλέπει λογαριασμούς άλλων γυμναστηρίων.
-- ---------------------------------------------------------------

create table if not exists public.trainer_availability (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles (id) on delete cascade,
  weekday int not null check (weekday between 1 and 7), -- 1 = Δευτέρα ... 7 = Κυριακή (ISO)
  start_time time not null,
  end_time time not null,
  slot_min int not null default 60 check (slot_min between 15 and 240),
  mode text not null default 'gym' check (mode in ('gym', 'online', 'both')),
  location_id uuid references public.locations (id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists trainer_availability_trainer_idx on public.trainer_availability (trainer_id, weekday);

alter table public.trainer_availability add column if not exists gym_id uuid references public.gyms (id) on delete cascade;
drop trigger if exists trainer_availability_set_gym on public.trainer_availability;
create trigger trainer_availability_set_gym before insert on public.trainer_availability
  for each row execute function public.set_gym_id('owned');
create index if not exists trainer_availability_gym_idx on public.trainer_availability (gym_id);

alter table public.trainer_availability enable row level security;
drop policy if exists trainer_availability_gym on public.trainer_availability;
create policy trainer_availability_gym on public.trainer_availability as restrictive for all
  using (gym_id = public.my_gym_id()) with check (gym_id = public.my_gym_id());
drop policy if exists trainer_availability_read on public.trainer_availability;
create policy trainer_availability_read on public.trainer_availability for select
  using (auth.uid() is not null);
-- Ο γυμναστής αλλάζει τις δικές του ώρες, ο διαχειριστής όλων
drop policy if exists trainer_availability_write on public.trainer_availability;
create policy trainer_availability_write on public.trainer_availability for all
  using (public.is_admin() or (public.is_staff() and trainer_id = auth.uid()))
  with check (public.is_admin() or (public.is_staff() and trainer_id = auth.uid()));
grant select, insert, update, delete on public.trainer_availability to authenticated;
grant select, insert, update, delete on public.trainer_availability to service_role;

-- ---------------------------------------------------------------
-- Όχι δύο ραντεβού του ίδιου γυμναστή την ίδια ώρα
-- ---------------------------------------------------------------
create or replace function public.trainer_overlap(p_trainer uuid, p_start timestamptz, p_min int, p_except uuid default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.class_sessions c
    where c.trainer_id = p_trainer
      and c.id is distinct from p_except
      and c.starts_at < p_start + make_interval(mins => p_min)
      and c.starts_at + make_interval(mins => c.duration_min) > p_start
  )
$$;
revoke all on function public.trainer_overlap(uuid, timestamptz, int, uuid) from public, anon;

-- «Κλεισμένη» ώρα για τον πελάτη: μάθημα, ή ραντεβού PT με κράτηση. Ένα ραντεβού PT που ακυρώθηκε
-- (χωρίς κράτηση) είναι πάλι ελεύθερο και το κλείνει ο επόμενος.
create or replace function public.trainer_busy(p_trainer uuid, p_start timestamptz, p_min int)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.class_sessions c
    where c.trainer_id = p_trainer
      and c.starts_at < p_start + make_interval(mins => p_min)
      and c.starts_at + make_interval(mins => c.duration_min) > p_start
      and (c.kind is distinct from 'pt'
           or exists (select 1 from public.bookings b where b.class_id = c.id and b.status in ('booked', 'attended', 'waitlisted')))
  )
$$;
revoke all on function public.trainer_busy(uuid, timestamptz, int) from public, anon;

create or replace function public.class_sessions_no_overlap()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.trainer_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.trainer_id is not distinct from old.trainer_id
     and new.starts_at = old.starts_at and new.duration_min = old.duration_min then
    return new;
  end if;
  -- Μία κλήση τη φορά ανά γυμναστή, ώστε δύο πελάτες να μην πάρουν την ίδια ώρα ταυτόχρονα
  perform pg_advisory_xact_lock(hashtext('trainer:' || new.trainer_id::text));
  if public.trainer_overlap(new.trainer_id, new.starts_at, new.duration_min, new.id) then
    raise exception 'Ο γυμναστής έχει ήδη ραντεβού ή μάθημα αυτή την ώρα (%).',
      to_char(new.starts_at at time zone 'Europe/Nicosia', 'DD/MM HH24:MI') using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists class_sessions_no_overlap on public.class_sessions;
create trigger class_sessions_no_overlap before insert or update of trainer_id, starts_at, duration_min on public.class_sessions
  for each row execute function public.class_sessions_no_overlap();

-- ---------------------------------------------------------------
-- Οι ώρες ενός γυμναστή για τις επόμενες μέρες: ελεύθερες ή κλεισμένες (ποτέ ονόματα)
-- ---------------------------------------------------------------
create or replace function public.trainer_slots(p_trainer uuid, p_from date, p_days int default 7)
returns table (starts_at timestamptz, duration_min int, mode text, location_id uuid, busy boolean)
language sql stable security definer set search_path = public as $$
  with days as (
    select (p_from + i)::date as d from generate_series(0, least(greatest(p_days, 1), 31) - 1) i
  ),
  blocks as (
    select a.*, dd.d from public.trainer_availability a
    join days dd on extract(isodow from dd.d) = a.weekday
    where a.trainer_id = p_trainer and a.gym_id = public.my_gym_id()
  ),
  slots as (
    select ((b.d + b.start_time + make_interval(mins => b.slot_min * k)) at time zone 'Europe/Nicosia') as starts_at,
           b.slot_min as duration_min, b.mode, b.location_id
    from blocks b,
         generate_series(0, (extract(epoch from (b.end_time - b.start_time)) / 60 / b.slot_min)::int - 1) k
  )
  select s.starts_at, s.duration_min, s.mode, s.location_id,
         public.trainer_busy(p_trainer, s.starts_at, s.duration_min) as busy
  from slots s
  where auth.uid() is not null and s.starts_at > now()
  order by s.starts_at
$$;
revoke all on function public.trainer_slots(uuid, date, int) from public, anon;
grant execute on function public.trainer_slots(uuid, date, int) to authenticated;

-- ---------------------------------------------------------------
-- Ο πελάτης κλείνει μία ελεύθερη ώρα του γυμναστή (φτιάχνεται ραντεβού PT και η κράτησή του)
-- ---------------------------------------------------------------
create or replace function public.book_trainer_slot(p_trainer uuid, p_start timestamptz, p_mode text default 'gym')
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_member_id();
  s record;
  sid uuid;
begin
  if me is null then raise exception 'Μόνο για μέλη' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('trainer:' || p_trainer::text));
  select * into s from public.trainer_slots(p_trainer, (p_start at time zone 'Europe/Nicosia')::date, 1) x
    where x.starts_at = p_start;
  if not found then raise exception 'Αυτή η ώρα δεν είναι διαθέσιμη.' using errcode = 'P0001'; end if;
  if s.busy then raise exception 'Αυτή η ώρα μόλις κλείστηκε. Διάλεξε άλλη.' using errcode = 'P0001'; end if;
  if s.mode <> 'both' and p_mode is distinct from s.mode then p_mode := s.mode; end if;
  if p_mode not in ('gym', 'online') then p_mode := 'gym'; end if;
  -- Ένα ραντεβού που ακυρώθηκε στην ίδια ώρα ξαναχρησιμοποιείται
  select c.id into sid from public.class_sessions c
    where c.trainer_id = p_trainer and c.starts_at = p_start and c.kind = 'pt'
      and not exists (select 1 from public.bookings b where b.class_id = c.id and b.status in ('booked', 'attended', 'waitlisted'))
    limit 1;
  if sid is not null then
    update public.class_sessions set mode = p_mode, video_url = case when p_mode = 'online' then video_url end where id = sid;
    -- (update, not «on conflict»: οι triggers της εισαγωγής θα έτρεχαν και θα χρέωναν δύο φορές)
    update public.bookings set status = 'booked' where class_id = sid and member_id = me;
    if not found then
      insert into public.bookings (class_id, member_id, status, gym_id) values (sid, me, 'booked', public.my_gym_id());
    end if;
    return sid;
  end if;
  insert into public.class_sessions (title, kind, mode, trainer_id, starts_at, duration_min, capacity, location_id, gym_id)
    values ('Personal training', 'pt', p_mode, p_trainer, p_start, s.duration_min, 1,
            case when p_mode = 'online' then null else s.location_id end, public.my_gym_id())
    returning id into sid;
  insert into public.bookings (class_id, member_id, status, gym_id) values (sid, me, 'booked', public.my_gym_id());
  return sid;
end $$;
revoke all on function public.book_trainer_slot(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_trainer_slot(uuid, timestamptz, text) to authenticated;

-- Οι πελάτες βλέπουν τα ονόματα των γυμναστών του γυμναστηρίου τους (για να διαλέξουν με ποιον κλείνουν)
create or replace function public.gym_trainers()
returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1))
  from public.profiles p
  where auth.uid() is not null and p.gym_id = public.my_gym_id() and p.role in ('admin', 'trainer')
    and exists (select 1 from public.trainer_availability a where a.trainer_id = p.id)
  order by 2
$$;
revoke all on function public.gym_trainers() from public, anon;
grant execute on function public.gym_trainers() to authenticated;

-- ---------------------------------------------------------------
-- Ιδιωτικότητα: ο ιδιοκτήτης της πλατφόρμας βλέπει μόνο τα δικά του γυμναστήρια/λογαριασμούς.
-- Τα στοιχεία πελατών και προσωπικού άλλων γυμναστηρίων δεν φαίνονται, ούτε μπορεί να «μεταφερθεί» σε άλλο γυμναστήριο.
-- ---------------------------------------------------------------
drop policy if exists profiles_gym on public.profiles;
create policy profiles_gym on public.profiles as restrictive for all
  using (id = auth.uid() or gym_id = public.my_gym_id())
  with check (id = auth.uid() or gym_id = public.my_gym_id());

create or replace function public.profiles_gym_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  -- Από την εφαρμογή κανείς (ούτε ο ιδιοκτήτης της πλατφόρμας) δεν αλλάζει γυμναστήριο λογαριασμού.
  -- Οι συναρτήσεις security definer (π.χ. accept_gym_invite) και ο server περνούν.
  if current_user in ('authenticated', 'anon') and new.gym_id is distinct from old.gym_id then
    raise exception 'Δεν επιτρέπεται αλλαγή γυμναστηρίου' using errcode = '42501';
  end if;
  if current_user in ('authenticated', 'anon') and not public.is_platform_admin()
     and new.is_platform_admin is distinct from old.is_platform_admin then
    raise exception 'Δεν επιτρέπεται αλλαγή δικαιωμάτων πλατφόρμας' using errcode = '42501';
  end if;
  return new;
end $$;
