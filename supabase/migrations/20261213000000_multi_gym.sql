-- Πολλά γυμναστήρια (B2B): κάθε γυμναστήριο βλέπει μόνο τα δικά του δεδομένα.
--
-- Πώς δουλεύει:
--  * public.gyms: ένα γραμμή ανά γυμναστήριο (όνομα, κωδικός για τους πελάτες, λογότυπο, χρώμα).
--    Το BioFitness είναι το πρώτο (is_default) και παίρνει όλα τα υπάρχοντα δεδομένα.
--  * profiles.gym_id: σε ποιο γυμναστήριο ανήκει ο λογαριασμός (προσωπικό ή πελάτης).
--  * Κάθε πίνακας του γυμναστηρίου παίρνει gym_id, που συμπληρώνεται μόνο του (trigger):
--    από το μέλος / μάθημα / πρόγραμμα της γραμμής, αλλιώς από το γυμναστήριο του χρήστη.
--  * Μία RESTRICTIVE πολιτική ανά πίνακα: οι υπάρχουσες πολιτικές μένουν ίδιες, αλλά ισχύουν
--    μόνο για γραμμές του δικού σου γυμναστηρίου.
--  * Βιβλιοθήκη (ασκήσεις, έτοιμα προγράμματα): gym_id null = κοινά για όλους, μόνο για ανάγνωση.
--    Κάθε γυμναστήριο μπορεί να έχει και δικές του ασκήσεις/προγράμματα.
--  * Ο ιδιοκτήτης της πλατφόρμας (is_platform_admin) φτιάχνει γυμναστήρια και καλεί τον πρώτο διαχειριστή.

-- ---------------------------------------------------------------
-- Γυμναστήρια
-- ---------------------------------------------------------------
create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{1,30}$'),
  name text not null check (length(name) between 1 and 80),
  -- Σύνδεσμος https ή μικρή εικόνα που ανέβηκε (data URL, έως ~200 KB)
  logo_url text check (logo_url is null or (length(logo_url) < 280000 and logo_url ~ '^(https://|data:image/(png|jpeg|webp);base64,)')),
  color text not null default '#059669' check (color ~ '^#[0-9a-fA-F]{6}$'),
  address text,
  phone text,
  email text,
  website text,
  active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index gyms_one_default_idx on public.gyms (is_default) where is_default;

insert into public.gyms (id, code, name, is_default, website)
values ('00000000-0000-4000-8000-000000000001', 'biofitness', 'BioFitness', true, 'https://biofitnessclub.com');

alter table public.profiles
  add column gym_id uuid references public.gyms (id) on delete cascade,
  add column is_platform_admin boolean not null default false;
update public.profiles set gym_id = '00000000-0000-4000-8000-000000000001';
-- Ο σημερινός διαχειριστής (ο ιδιοκτήτης της εφαρμογής) γίνεται και διαχειριστής της πλατφόρμας
update public.profiles set is_platform_admin = true where role = 'admin';
alter table public.profiles alter column gym_id set not null;
create index profiles_gym_idx on public.profiles (gym_id);

create or replace function public.default_gym_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.gyms where is_default
$$;

create or replace function public.my_gym_id()
returns uuid language sql stable security definer set search_path = public as $$
  select gym_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false)
$$;

alter table public.gyms enable row level security;
create policy gyms_read on public.gyms for select
  using (id = public.my_gym_id() or public.is_platform_admin());
create policy gyms_admin_update on public.gyms for update
  using (id = public.my_gym_id() and public.is_admin())
  with check (id = public.my_gym_id() and public.is_admin());
create policy gyms_platform on public.gyms for all
  using (public.is_platform_admin()) with check (public.is_platform_admin());
grant select, insert, update, delete on public.gyms to authenticated;
grant select on public.gyms to service_role;

-- Στοιχεία που βλέπει ο καθένας πριν συνδεθεί (σελίδα εισόδου με κωδικό γυμναστηρίου)
create or replace function public.gym_by_code(p_code text)
returns table (code text, name text, logo_url text, color text)
language sql stable security definer set search_path = public as $$
  select g.code, g.name, g.logo_url, g.color from public.gyms g
  where g.active and g.code = lower(trim(p_code))
$$;
grant execute on function public.gym_by_code(text) to anon, authenticated;

-- ---------------------------------------------------------------
-- Προσκλήσεις προσωπικού: όταν φτιάξει λογαριασμό αυτό το email, μπαίνει στο γυμναστήριο με αυτόν τον ρόλο
-- ---------------------------------------------------------------
create table public.gym_invites (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+$'),
  role public.user_role not null default 'trainer' check (role in ('admin', 'trainer')),
  invited_by uuid references public.profiles (id) on delete set null default auth.uid(),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index gym_invites_open_idx on public.gym_invites (lower(email)) where accepted_at is null;
alter table public.gym_invites enable row level security;
create policy gym_invites_admin on public.gym_invites for all
  using ((gym_id = public.my_gym_id() and public.is_admin()) or public.is_platform_admin())
  with check ((gym_id = public.my_gym_id() and public.is_admin()) or public.is_platform_admin());
grant select, insert, update, delete on public.gym_invites to authenticated;

-- ---------------------------------------------------------------
-- Νέος λογαριασμός: γυμναστήριο από πρόσκληση, αλλιώς από τον κωδικό που διάλεξε ο πελάτης στην είσοδο
-- ---------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  inv public.gym_invites;
  g uuid;
begin
  select * into inv from public.gym_invites
    where accepted_at is null and lower(email) = lower(new.email)
    order by created_at desc limit 1;
  if inv.id is not null then
    g := inv.gym_id;
    update public.gym_invites set accepted_at = now() where id = inv.id;
  else
    select id into g from public.gyms
      where active and code = lower(trim(coalesce(new.raw_user_meta_data ->> 'gym', '')));
    g := coalesce(g, public.default_gym_id());
  end if;

  insert into public.profiles (id, email, full_name, role, gym_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case
      when inv.id is not null then inv.role
      -- Ο πρώτος χρήστης της βάσης γίνεται admin, όλοι οι υπόλοιποι ξεκινούν ως client
      when exists (select 1 from public.profiles) then 'client'::public.user_role
      else 'admin'::public.user_role
    end,
    g
  );
  if inv.id is null then
    update public.members set profile_id = new.id
      where gym_id = g and profile_id is null and email is not null and lower(email) = lower(new.email);
  end if;
  return new;
end $$;

-- Πρόσκληση για λογαριασμό που υπάρχει ήδη (π.χ. πελάτης που γίνεται προπονητής): την αποδέχεται ο ίδιος
create or replace function public.accept_gym_invite()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  inv public.gym_invites;
begin
  select i.* into inv from public.gym_invites i join auth.users u on lower(u.email) = lower(i.email)
    where u.id = auth.uid() and i.accepted_at is null
    order by i.created_at desc limit 1;
  if inv.id is null then
    return false;
  end if;
  update public.profiles set gym_id = inv.gym_id, role = inv.role where id = auth.uid();
  update public.gym_invites set accepted_at = now() where id = inv.id;
  return true;
end $$;
revoke execute on function public.accept_gym_invite() from public, anon;
grant execute on function public.accept_gym_invite() to authenticated;

-- Σύνδεση λογαριασμού με μέλος: μόνο με μέλος του ίδιου γυμναστηρίου
create or replace function public.link_my_member()
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  linked uuid;
begin
  select id into linked from public.members where profile_id = auth.uid();
  if linked is not null then
    return linked;
  end if;
  update public.members m set profile_id = auth.uid()
    from auth.users u, public.profiles p
    where u.id = auth.uid() and p.id = auth.uid()
      and p.role = 'client'
      and m.gym_id = p.gym_id
      and m.profile_id is null
      and m.email is not null
      and lower(m.email) = lower(u.email)
    returning m.id into linked;
  return linked;
end $$;

-- Κανείς δεν αλλάζει μόνος του γυμναστήριο ή δικαιώματα πλατφόρμας (μόνο ο ιδιοκτήτης ή ο server)
create or replace function public.profiles_gym_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  -- current_user: ο ρόλος της κλήσης (authenticated από την εφαρμογή). Οι συναρτήσεις security definer
  -- (π.χ. accept_gym_invite) και ο server τρέχουν ως ιδιοκτήτης και περνούν.
  if current_user in ('authenticated', 'anon') and not public.is_platform_admin()
     and (new.gym_id is distinct from old.gym_id or new.is_platform_admin is distinct from old.is_platform_admin) then
    raise exception 'Δεν επιτρέπεται αλλαγή γυμναστηρίου' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_gym_guard before update on public.profiles
for each row execute function public.profiles_gym_guard();

create policy profiles_gym on public.profiles as restrictive for all
  using (id = auth.uid() or gym_id = public.my_gym_id() or public.is_platform_admin())
  with check (id = auth.uid() or gym_id = public.my_gym_id() or public.is_platform_admin());

-- ---------------------------------------------------------------
-- gym_id σε κάθε πίνακα
-- ---------------------------------------------------------------

-- Συμπληρώνει το gym_id από τη "γονική" γραμμή ή από τον χρήστη.
-- TG_ARGV[0] = 'owned': αν δεν βρεθεί (π.χ. webhook χωρίς μέλος), πάει στο βασικό γυμναστήριο.
-- TG_ARGV[0] = 'shared': αν δεν βρεθεί (π.χ. φόρτωση βιβλιοθήκης από τον server), μένει null = κοινό.
create or replace function public.set_gym_id()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  j jsonb;
  g uuid;
begin
  if new.gym_id is not null then
    return new;
  end if;
  j := to_jsonb(new);
  if j ? 'member_id' and j ->> 'member_id' is not null then
    select gym_id into g from public.members where id = (j ->> 'member_id')::uuid;
  end if;
  if g is null and j ? 'class_id' and j ->> 'class_id' is not null then
    select gym_id into g from public.class_sessions where id = (j ->> 'class_id')::uuid;
  end if;
  if g is null and j ? 'program_id' and j ->> 'program_id' is not null then
    select gym_id into g from public.programs where id = (j ->> 'program_id')::uuid;
  end if;
  if g is null and j ? 'program_day_id' and j ->> 'program_day_id' is not null then
    select gym_id into g from public.program_days where id = (j ->> 'program_day_id')::uuid;
  end if;
  g := coalesce(g, public.my_gym_id());
  if g is null and tg_argv[0] = 'owned' then
    g := public.default_gym_id();
  end if;
  new.gym_id := g;
  return new;
end $$;

do $$
declare
  t text;
  owned text[] := array[
    'members', 'packages', 'memberships', 'payments', 'class_sessions', 'bookings', 'attendance',
    'measurements', 'messages', 'message_rules', 'message_outbox', 'locations', 'expense_categories',
    'expenses', 'workout_sessions', 'workout_logs', 'whatsapp_inbound', 'chat_inbound', 'member_profiles',
    'program_generations', 'profile_requests', 'fitness_tests', 'exercise_swaps', 'alert_dismissals',
    'engine_settings', 'profile_templates', 'health_declarations', 'nutrition_plans', 'food_logs',
    'messaging_bots', 'fnp_links',
    -- πίνακες της ενότητας πληρωμών (αν υπάρχουν ήδη)
    'installments', 'online_payments', 'gym_settings'
  ];
  shared text[] := array['exercises', 'programs', 'program_days', 'program_exercises'];
begin
  foreach t in array owned || shared loop
    continue when to_regclass('public.' || t) is null;
    execute format('alter table public.%I add column if not exists gym_id uuid references public.gyms (id) on delete cascade', t);
    execute format('create index if not exists %I on public.%I (gym_id)', t || '_gym_idx', t);
    execute format('drop trigger if exists %I on public.%I', t || '_set_gym', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.set_gym_id(%L)',
      t || '_set_gym', t, case when t = any(shared) then 'shared' else 'owned' end);
  end loop;

  foreach t in array owned loop
    continue when to_regclass('public.' || t) is null;
    execute format('update public.%I set gym_id = public.default_gym_id() where gym_id is null', t);
    execute format('alter table public.%I alter column gym_id set not null', t);
    execute format('drop policy if exists %I on public.%I', t || '_gym', t);
    execute format('create policy %I on public.%I as restrictive for all using (gym_id = public.my_gym_id()) with check (gym_id = public.my_gym_id())', t || '_gym', t);
  end loop;

  foreach t in array shared loop
    -- Οτιδήποτε ανήκει σε μέλος γίνεται του γυμναστηρίου του. Τα υπόλοιπα μένουν κοινά (null).
    execute format('drop policy if exists %I on public.%I', t || '_gym_read', t);
    execute format('create policy %I on public.%I as restrictive for select using (gym_id is null or gym_id = public.my_gym_id())', t || '_gym_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_gym_insert', t);
    execute format('create policy %I on public.%I as restrictive for insert with check (gym_id = public.my_gym_id() or (gym_id is null and public.is_platform_admin()))', t || '_gym_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_gym_update', t);
    execute format('create policy %I on public.%I as restrictive for update using (gym_id = public.my_gym_id() or (gym_id is null and public.is_platform_admin())) with check (gym_id = public.my_gym_id() or (gym_id is null and public.is_platform_admin()))', t || '_gym_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_gym_delete', t);
    execute format('create policy %I on public.%I as restrictive for delete using (gym_id = public.my_gym_id() or (gym_id is null and public.is_platform_admin()))', t || '_gym_delete', t);
  end loop;
end $$;

-- Ό,τι στη βιβλιοθήκη ανήκει σε μέλος (προγράμματα μελών και οι μέρες/ασκήσεις τους) γίνεται του γυμναστηρίου
update public.programs set gym_id = public.default_gym_id() where member_id is not null and gym_id is null;
update public.program_days d set gym_id = p.gym_id from public.programs p where p.id = d.program_id and p.gym_id is not null and d.gym_id is null;
update public.program_exercises e set gym_id = d.gym_id from public.program_days d where d.id = e.program_day_id and d.gym_id is not null and e.gym_id is null;
-- Δικά μας πρότυπα (όχι από τον έτοιμο κατάλογο). Οι υπάρχουσες ασκήσεις μένουν κοινή βιβλιοθήκη.
update public.programs set gym_id = public.default_gym_id() where gym_id is null and library_key is null;
update public.program_days d set gym_id = p.gym_id from public.programs p where p.id = d.program_id and p.gym_id is not null and d.gym_id is null;
update public.program_exercises e set gym_id = d.gym_id from public.program_days d where d.id = e.program_day_id and d.gym_id is not null and e.gym_id is null;

-- Μοναδικότητα ανά γυμναστήριο (το ίδιο email / κάρτα / όνομα μπορεί να υπάρχει σε δύο γυμναστήρια)
drop index if exists public.members_email_idx;
create unique index members_email_idx on public.members (gym_id, lower(email)) where email is not null;
drop index if exists public.members_card_number_idx;
create unique index members_card_number_idx on public.members (gym_id, card_number) where card_number is not null;
alter table public.locations drop constraint if exists locations_name_key;
create unique index locations_gym_name_idx on public.locations (gym_id, name);
alter table public.expense_categories drop constraint if exists expense_categories_name_key;
create unique index expense_categories_gym_name_idx on public.expense_categories (gym_id, name);

-- Ρυθμίσεις ανά γυμναστήριο (το upsert της εφαρμογής δουλεύει όπως πριν: το gym_id μπαίνει από το trigger)
alter table public.engine_settings drop constraint engine_settings_pkey, add primary key (gym_id, key);
alter table public.alert_dismissals drop constraint alert_dismissals_pkey, add primary key (gym_id, key);
alter table public.messaging_bots drop constraint messaging_bots_pkey, add primary key (gym_id, channel);

-- Στοιχεία αποδείξεων (gym_settings, από την ενότητα πληρωμών): μία γραμμή ανά γυμναστήριο αντί για μία συνολικά.
-- Το id = 1 μένει, ώστε ο κώδικας που διαβάζει id = 1 να παίρνει (μέσω RLS) τη γραμμή του δικού του γυμναστηρίου.
do $$ begin
  if to_regclass('public.gym_settings') is not null then
    alter table public.gym_settings drop constraint if exists gym_settings_id_check;
    alter table public.gym_settings drop constraint if exists gym_settings_pkey;
    alter table public.gym_settings add primary key (gym_id);
  end if;
end $$;

-- Αυτόματα μηνύματα: ένας κανόνας στέλνει μόνο σε μέλη του δικού του γυμναστηρίου
create or replace function public.outbox_same_gym()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.rule_id is not null and new.member_id is not null
     and (select gym_id from public.message_rules where id = new.rule_id)
         is distinct from (select gym_id from public.members where id = new.member_id) then
    return null;
  end if;
  return new;
end $$;
create trigger message_outbox_same_gym before insert on public.message_outbox
for each row execute function public.outbox_same_gym();

-- Ελεύθερες θέσεις: μόνο για μαθήματα του δικού σου γυμναστηρίου
create or replace function public.class_spots(ids uuid[])
returns table (class_id uuid, taken int, waiting int)
language sql stable security definer set search_path = public as $$
  select b.class_id,
         count(*) filter (where b.status in ('booked', 'attended'))::int,
         count(*) filter (where b.status = 'waitlisted')::int
  from public.bookings b
  where auth.uid() is not null and b.class_id = any(ids) and b.gym_id = public.my_gym_id()
  group by b.class_id
$$;

-- Δικαιώματα ρητά (τα νέα έργα Supabase δεν τα δίνουν πάντα αυτόματα)
grant execute on function public.my_gym_id(), public.default_gym_id(), public.is_platform_admin(),
  public.class_spots(uuid[]), public.link_my_member() to authenticated;
grant select on public.gyms, public.gym_invites to service_role;
