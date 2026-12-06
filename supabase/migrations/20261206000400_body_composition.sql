-- Σύσταση σώματος (Tanita): επιπλέον τιμές στις μετρήσεις και από πού ήρθε κάθε μέτρηση.
-- Οι τιμές έρχονται από αρχείο CSV της MyTANITA / TANITA App Universe ή από κάρτα SD επαγγελματικής ζυγαριάς,
-- ή γράφονται με το χέρι. Ίδια πρόσβαση με πριν: προσωπικό για όλους, το μέλος μόνο για τον εαυτό του.
alter table public.measurements
  add column if not exists measured_time time,
  add column if not exists source text not null default 'manual' check (source in ('manual', 'tanita')),
  add column if not exists bmi numeric(4, 1) check (bmi between 5 and 100),
  add column if not exists fat_mass_kg numeric(5, 2) check (fat_mass_kg between 0 and 300),
  add column if not exists muscle_mass_kg numeric(5, 2) check (muscle_mass_kg between 0 and 200),
  add column if not exists bone_mass_kg numeric(4, 2) check (bone_mass_kg between 0 and 15),
  add column if not exists body_water_pct numeric(4, 1) check (body_water_pct between 0 and 100),
  add column if not exists visceral_fat numeric(4, 1) check (visceral_fat between 0 and 60),
  add column if not exists metabolic_age smallint check (metabolic_age between 0 and 120),
  add column if not exists bmr_kcal smallint check (bmr_kcal between 0 and 6000),
  add column if not exists physique_rating smallint check (physique_rating between 1 and 9),
  add column if not exists segments jsonb;

create index if not exists measurements_member_source_idx on public.measurements (member_id, source, measured_on);
