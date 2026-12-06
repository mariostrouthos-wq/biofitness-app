-- Ηλεκτρονική κάρτα υγείας (δήλωση καταλληλότητας για άσκηση) με ηλεκτρονική υπογραφή.
-- Κάθε υπογραφή κρατά: τις απαντήσεις, το ακριβές κείμενο της φόρμας που είδε ο πελάτης (form),
-- την έκδοση της φόρμας, το όνομα και την υπογραφή του (ή του γονέα/κηδεμόνα για ανήλικο), την ώρα, τον λογαριασμό, IP και συσκευή.
-- Δεν αλλάζει ποτέ: δεν υπάρχει update για κανέναν. Νέα έκδοση φόρμας = νέα υπογραφή.
-- Τη βλέπουν μόνο ο ίδιος ο πελάτης και το προσωπικό. Διαγραφή μόνο ο διαχειριστής (π.χ. αίτημα GDPR).
create table public.health_declarations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  form_version text not null check (length(form_version) between 1 and 40),
  lang text not null default 'el' check (lang in ('el', 'en')),
  form jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  has_risk boolean not null default false,
  details text check (length(details) <= 4000),
  medications text check (length(medications) <= 2000),
  doctor_clearance boolean,
  emergency_name text check (length(emergency_name) <= 200),
  emergency_phone text check (length(emergency_phone) <= 60),
  guardian boolean not null default false,
  signer_name text not null check (length(trim(signer_name)) between 2 and 200),
  signature text not null check (signature like 'data:image/png;base64,%' and length(signature) <= 400000),
  signed_at timestamptz not null default now(),
  signed_by uuid references public.profiles (id) on delete set null default auth.uid(),
  ip text check (length(ip) <= 100),
  user_agent text check (length(user_agent) <= 500)
);
create index health_declarations_member_idx on public.health_declarations (member_id, signed_at desc);

-- Η ώρα και ο λογαριασμός τα βάζει πάντα η βάση, όχι η εφαρμογή: δεν μπορούν να αλλαχτούν.
create or replace function public.health_declarations_stamp()
returns trigger
language plpgsql set search_path = public as $$
begin
  new.signed_at := now();
  new.signed_by := auth.uid();
  return new;
end $$;
create trigger health_declarations_stamp before insert on public.health_declarations
  for each row execute function public.health_declarations_stamp();

alter table public.health_declarations enable row level security;

create policy health_declarations_staff_read on public.health_declarations for select using (public.is_staff());
create policy health_declarations_admin_delete on public.health_declarations for delete using (public.is_admin());
create policy health_declarations_self_read on public.health_declarations for select using (member_id = public.my_member_id());
create policy health_declarations_self_insert on public.health_declarations for insert
  with check (member_id = public.my_member_id());

revoke all on public.health_declarations from anon;
grant select, insert, delete on public.health_declarations to authenticated;
