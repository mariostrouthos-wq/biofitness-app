-- Αυτόματη μηνιαία χρέωση κάρτας (Viva recurring), ως ΕΠΙΛΟΓΗ:
--   * Το γυμναστήριο την ανοίγει (gyms.auto_billing). Το μέλος τη διαλέγει με τικ όταν αγοράζει συνδρομή.
--     Η πρώτη πληρωμή γίνεται με το μέλος παρόν (συναίνεση), οι επόμενες χρεώνονται στη λήξη της συνδρομής.
--   * Το γυμναστήριο μπορεί επίσης να πληρώνει αυτόματα τη συνδρομή πλατφόρμας (50 € + 10 € διατροφή).
--   * Αν αποτύχει: νέα προσπάθεια μετά από 2 ημέρες, το πολύ 3 φορές, και μήνυμα με σύνδεσμο πληρωμής.
--   * Ακύρωση οποιαδήποτε στιγμή: από το μέλος (εφαρμογή), από το προσωπικό, ή από το γυμναστήριο για την πλατφόρμα.

alter table public.gyms add column if not exists auto_billing boolean not null default false;
alter table public.online_payments add column if not exists auto_renew boolean not null default false;
alter table public.platform_payments add column if not exists auto_renew boolean not null default false;

create table if not exists public.auto_renewals (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  kind text not null check (kind in ('member', 'platform')),
  member_id uuid references public.members (id) on delete cascade,
  package_id uuid references public.packages (id) on delete set null,
  months int not null default 1 check (months between 1 and 12),
  amount numeric(10, 2) not null check (amount > 0),
  provider text not null default 'viva' check (provider = 'viva'),
  initial_tx text not null,
  active boolean not null default true,
  next_charge_on date not null,
  fails int not null default 0,
  last_error text,
  last_attempt_at timestamptz,
  last_charge_at timestamptz,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  check ((kind = 'member') = (member_id is not null))
);
create unique index if not exists auto_renewals_one_member on public.auto_renewals (member_id) where active and kind = 'member';
create unique index if not exists auto_renewals_one_platform on public.auto_renewals (gym_id) where active and kind = 'platform';
create index if not exists auto_renewals_due on public.auto_renewals (next_charge_on) where active;
alter table public.auto_renewals enable row level security;

-- Διάβασμα: το μέλος τη δική του, το προσωπικό του γυμναστηρίου όλες. Γράφει μόνο ο server (service_role)
-- και οι συναρτήσεις ακύρωσης παρακάτω.
drop policy if exists auto_renewals_read on public.auto_renewals;
create policy auto_renewals_read on public.auto_renewals for select
  using ((kind = 'member' and member_id = public.my_member_id())
         or (public.is_staff() and gym_id = public.my_gym_id())
         or public.is_platform_admin());
grant select on public.auto_renewals to authenticated;
grant select, insert, update on public.auto_renewals to service_role;
grant select, update on public.online_payments, public.platform_payments to service_role;
grant insert on public.online_payments, public.platform_payments to service_role;

-- Ακύρωση: το μέλος τη δική του, ο διαχειριστής του γυμναστηρίου οποιαδήποτε του γυμναστηρίου (και της πλατφόρμας).
create or replace function public.cancel_auto_renewal(p_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  r public.auto_renewals;
begin
  select * into r from public.auto_renewals where id = p_id and active;
  if not found then return false; end if;
  if not ((r.kind = 'member' and r.member_id = public.my_member_id())
          or (public.is_staff() and r.gym_id = public.my_gym_id() and (r.kind = 'member' or public.is_admin()))
          or public.is_platform_admin()) then
    raise exception 'Δεν έχετε δικαίωμα για αυτή την ενέργεια.' using errcode = '42501';
  end if;
  update public.auto_renewals set active = false, cancelled_at = now(), cancelled_by = auth.uid() where id = p_id;
  return true;
end $$;
revoke all on function public.cancel_auto_renewal(uuid) from public, anon;
grant execute on function public.cancel_auto_renewal(uuid) to authenticated;

-- Ο server (service_role) διαβάζει ό,τι χρειάζεται για τη χρέωση και γράφει το μήνυμα αποτυχίας
grant select on public.members, public.packages, public.memberships, public.gyms, public.gym_settings to service_role;
grant insert on public.message_outbox to service_role;
grant execute on function public.queue_member_message(uuid, text, text, text) to service_role;
grant execute on function public.record_platform_payment(uuid) to service_role;
