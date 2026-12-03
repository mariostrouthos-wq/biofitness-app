-- Καταστήματα, πλήρης καρτέλα πελάτη, τύποι συνδρομών, έξοδα, λίστα αναμονής
-- (αντιστοιχία με τις λειτουργίες του GymMaster)

-- ---------------------------------------------------------------
-- Καταστήματα / χώροι (π.χ. Pilates studio, Massage room).
-- Τα δημιουργεί ο διαχειριστής από την εφαρμογή, δεν υπάρχουν έτοιμα.
-- ---------------------------------------------------------------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  address text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.locations enable row level security;
create policy locations_read on public.locations for select using (auth.uid() is not null);
create policy locations_admin on public.locations for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------
-- Πλήρης καρτέλα πελάτη
-- ---------------------------------------------------------------
create type public.gender as enum ('male', 'female', 'other');

alter table public.members
  add column location_id uuid references public.locations (id) on delete set null,
  add column address text,
  add column city text,
  add column gender public.gender,
  add column category text,          -- π.χ. Member, Παιδικό, PT, GPT
  add column card_number text,
  add column referral_source text;   -- «Πώς μας βρήκατε»
create unique index members_card_number_idx on public.members (card_number) where card_number is not null;

-- ---------------------------------------------------------------
-- Τύποι συνδρομών: χρόνου, επισκέψεων, εβδομαδιαίων επισκέψεων, credits, combo
-- ---------------------------------------------------------------
alter type public.package_kind add value if not exists 'weekly_visits';
alter type public.package_kind add value if not exists 'credits';
alter type public.package_kind add value if not exists 'combo';

alter table public.packages
  add column weekly_visits int check (weekly_visits > 0),
  add column credits int check (credits > 0),
  add column off_peak_only boolean not null default false,
  add column location_id uuid references public.locations (id) on delete set null;

alter table public.memberships
  add column credits_left int;

-- ---------------------------------------------------------------
-- Μαθήματα ανά κατάστημα, με κόστος σε credits
-- ---------------------------------------------------------------
alter table public.class_sessions
  add column location_id uuid references public.locations (id) on delete set null,
  add column credits_cost int not null default 0 check (credits_cost >= 0);

-- ---------------------------------------------------------------
-- Λίστα αναμονής: αν το μάθημα είναι γεμάτο, η κράτηση μπαίνει σε αναμονή
-- και προωθείται αυτόματα όταν ελευθερωθεί θέση
-- ---------------------------------------------------------------
alter type public.booking_status add value if not exists 'waitlisted';
