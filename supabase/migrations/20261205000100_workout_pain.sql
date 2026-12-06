-- Αναφορά πόνου ανά άσκηση στην καταγραφή προπόνησης (/me). Τη διαβάζει η αυτόματη προσαρμογή
-- (src/lib/engine/adjust.ts): πόνος → πρόταση για ευκολότερη παραλλαγή. Ίδια πρόσβαση με τις υπόλοιπες καταγραφές.
alter table public.workout_logs add column if not exists pain boolean not null default false;
