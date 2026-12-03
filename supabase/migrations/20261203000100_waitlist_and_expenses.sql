-- Λίστα αναμονής και έξοδα
-- (ξεχωριστό αρχείο: οι νέες τιμές enum του προηγούμενου αρχείου χρησιμοποιούνται μόνο αφού γίνει commit)

-- Γεμάτο μάθημα: η νέα κράτηση γίνεται 'waitlisted' αντί για σφάλμα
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
    where class_id = new.class_id and status in ('booked', 'attended') and id <> new.id;
  if taken >= cap then
    if tg_op = 'INSERT' then
      new.status := 'waitlisted';
    else
      raise exception 'Το μάθημα είναι πλήρες' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- Όταν ακυρώνεται μια κράτηση, ο πρώτος της λίστας αναμονής παίρνει τη θέση
create or replace function public.promote_waitlist()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  next_id uuid;
begin
  if old.status in ('booked', 'attended') and new.status = 'cancelled' then
    select id into next_id from public.bookings
      where class_id = new.class_id and status = 'waitlisted'
      order by created_at
      limit 1;
    if next_id is not null then
      update public.bookings set status = 'booked' where id = next_id;
    end if;
  end if;
  return new;
end $$;

create trigger bookings_promote_waitlist
after update of status on public.bookings
for each row execute function public.promote_waitlist();

-- Ο πελάτης μπορεί να κάνει κράτηση (μπαίνει σε αναμονή αν είναι γεμάτο) και να ακυρώσει
-- (ο έλεγχος της πολιτικής γίνεται μετά το trigger, άρα πρέπει να δέχεται και 'waitlisted')
drop policy if exists bookings_self_insert on public.bookings;
create policy bookings_self_insert on public.bookings for insert
  with check (member_id = public.my_member_id() and status in ('booked', 'waitlisted'));

drop policy if exists bookings_self_cancel on public.bookings;
create policy bookings_self_cancel on public.bookings for update
  using (member_id = public.my_member_id())
  with check (member_id = public.my_member_id() and status in ('booked', 'waitlisted', 'cancelled'));

-- ---------------------------------------------------------------
-- Έξοδα
-- ---------------------------------------------------------------
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

insert into public.expense_categories (name) values
  ('Ενοίκιο'), ('Διαφήμιση'), ('Πληρωμή προσωπικού'), ('Καθαρισμός'), ('Καθαριστικά'),
  ('Αναλώσιμα'), ('Συμπληρώματα διατροφής'), ('Λογιστής'), ('Κοινωνικές ασφαλίσεις'),
  ('Τηλέφωνο'), ('Νερό'), ('Ρεύμα'), ('Εξοπλισμός'), ('Άλλο');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  spent_on date not null default current_date,
  amount numeric(10, 2) not null check (amount > 0),
  vat_pct numeric(4, 1) not null default 19 check (vat_pct >= 0),
  category_id uuid references public.expense_categories (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  note text,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index expenses_spent_on_idx on public.expenses (spent_on desc);

alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
create policy expense_categories_staff_read on public.expense_categories for select using (public.is_staff());
create policy expense_categories_admin on public.expense_categories for all using (public.is_admin()) with check (public.is_admin());
create policy expenses_admin on public.expenses for all using (public.is_admin()) with check (public.is_admin());
