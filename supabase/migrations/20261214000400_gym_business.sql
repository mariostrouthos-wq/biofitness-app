-- Έτοιμο για πολλά γυμναστήρια (πριν μπει το 2ο γυμναστήριο):
--  1) Κάθε γυμναστήριο βάζει τα δικά του κλειδιά Viva / Revolut, ώστε τα λεφτά των μελών του να πηγαίνουν στον δικό του λογαριασμό.
--     Τα κλειδιά μπαίνουν μόνο (δεν διαβάζονται ποτέ από την εφαρμογή): τα διαβάζει μόνο ο server (service_role) τη στιγμή της πληρωμής.
--     Χωρίς δικά του κλειδιά, το BioFitness (is_default) συνεχίζει με τα κλειδιά του Vercel. Τα άλλα γυμναστήρια δεν έχουν online πληρωμή.
--  2) Συνδρομή πλατφόρμας: 50 €/μήνα + 10 €/μήνα αν έχει ενεργή τη διατροφή. Τα αλλάζει μόνο ο ιδιοκτήτης της πλατφόρμας.
--  3) Σύνδεση σε 2 βήματα: ανά γυμναστήριο, υποχρεωτική για διαχειριστές (ο έλεγχος γίνεται στην εφαρμογή, με το Supabase MFA).

-- ---------------------------------------------------------------
-- 1) Κλειδιά πληρωμών
-- ---------------------------------------------------------------
create table if not exists public.gym_payment_keys (
  gym_id uuid primary key references public.gyms (id) on delete cascade,
  viva_client_id text,
  viva_client_secret text,
  viva_source_code text,
  viva_merchant_id text,
  viva_api_key text,
  revolut_secret_key text,
  revolut_webhook_secret text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.gym_payment_keys enable row level security;
-- Καμία πολιτική: ούτε μέλη ούτε προσωπικό διαβάζουν αυτόν τον πίνακα
revoke all on public.gym_payment_keys from public, anon, authenticated;
grant select on public.gym_payment_keys to service_role;

/** Ο διαχειριστής βάζει ή σβήνει κλειδιά του γυμναστηρίου του. Στο p μόνο ό,τι αλλάζει: "" = σβήσιμο. */
create or replace function public.set_gym_payment_keys(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  g uuid := public.my_gym_id();
  k text;
  allowed text[] := array['viva_client_id', 'viva_client_secret', 'viva_source_code', 'viva_merchant_id', 'viva_api_key', 'revolut_secret_key', 'revolut_webhook_secret'];
begin
  if g is null or not public.is_admin() then
    raise exception 'Μόνο ο διαχειριστής του γυμναστηρίου' using errcode = '42501';
  end if;
  insert into public.gym_payment_keys (gym_id) values (g) on conflict (gym_id) do nothing;
  for k in select jsonb_object_keys(p) loop
    if not k = any(allowed) then raise exception 'Άγνωστο πεδίο %', k using errcode = '22023'; end if;
    if length(coalesce(p->>k, '')) > 500 then raise exception 'Πολύ μεγάλο κλειδί' using errcode = '22023'; end if;
    execute format('update public.gym_payment_keys set %I = $1 where gym_id = $2', k)
      using nullif(btrim(p->>k), ''), g;
  end loop;
  update public.gym_payment_keys set updated_at = now(), updated_by = auth.uid() where gym_id = g;
end $$;
revoke all on function public.set_gym_payment_keys(jsonb) from public, anon;
grant execute on function public.set_gym_payment_keys(jsonb) to authenticated;

/** Τι έχει βάλει το γυμναστήριο (μόνο ναι/όχι, ποτέ τα κλειδιά). */
create or replace function public.gym_payment_status()
returns table (viva boolean, viva_webhook boolean, revolut boolean, revolut_webhook boolean, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.viva_client_id is not null and k.viva_client_secret is not null and k.viva_source_code is not null,
         k.viva_merchant_id is not null and k.viva_api_key is not null,
         k.revolut_secret_key is not null,
         k.revolut_webhook_secret is not null,
         k.updated_at
  from public.gym_payment_keys k
  where k.gym_id = public.my_gym_id() and public.is_admin()
$$;
revoke all on function public.gym_payment_status() from public, anon;
grant execute on function public.gym_payment_status() to authenticated;

-- ---------------------------------------------------------------
-- 2) Συνδρομή πλατφόρμας και διακόπτης διατροφής, 3) 2 βήματα
-- ---------------------------------------------------------------
alter table public.gyms
  add column if not exists nutrition_enabled boolean not null default false,
  add column if not exists plan_price numeric(8, 2) not null default 50 check (plan_price >= 0),
  add column if not exists nutrition_price numeric(8, 2) not null default 10 check (nutrition_price >= 0),
  add column if not exists paid_until date,
  add column if not exists require_2fa boolean not null default true;
-- Το BioFitness (ιδιοκτήτης της πλατφόρμας): διατροφή ανοιχτή, χωρίς συνδρομή, 2 βήματα προαιρετικά
update public.gyms set nutrition_enabled = true, plan_price = 0, nutrition_price = 0, require_2fa = false where is_default;

/** Μόνο ο ιδιοκτήτης της πλατφόρμας αλλάζει τιμές, διατροφή, πληρωμένο-έως και κωδικό. */
-- (security invoker: current_user is the role that makes the change; the server and SQL editor are not "authenticated")
create or replace function public.gyms_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_platform_admin() then return new; end if;
  if new.nutrition_enabled is distinct from old.nutrition_enabled
     or new.plan_price is distinct from old.plan_price
     or new.nutrition_price is distinct from old.nutrition_price
     or new.paid_until is distinct from old.paid_until
     or new.code is distinct from old.code
     or new.active is distinct from old.active
     or new.is_default is distinct from old.is_default then
    raise exception 'Αυτά τα αλλάζει μόνο η πλατφόρμα' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists gyms_guard on public.gyms;
create trigger gyms_guard before update on public.gyms for each row execute function public.gyms_guard();

-- Πληρωμές συνδρομής πλατφόρμας (το γυμναστήριο πληρώνει με κάρτα, στον λογαριασμό της πλατφόρμας)
create table if not exists public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  months int not null default 1 check (months between 1 and 12),
  amount numeric(10, 2) not null check (amount > 0),
  provider text not null check (provider in ('viva', 'revolut', 'manual')),
  order_ref text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paid_at timestamptz,
  period_from date,
  period_to date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists platform_payments_order_idx on public.platform_payments (provider, order_ref) where order_ref is not null;
create index if not exists platform_payments_gym_idx on public.platform_payments (gym_id, created_at desc);
alter table public.platform_payments enable row level security;
create policy platform_payments_read on public.platform_payments for select
  using ((gym_id = public.my_gym_id() and public.is_admin()) or public.is_platform_admin());
create policy platform_payments_platform on public.platform_payments for all
  using (public.is_platform_admin()) with check (public.is_platform_admin());
grant select on public.platform_payments to authenticated;
grant insert, update, delete on public.platform_payments to authenticated;
grant select, insert, update on public.platform_payments to service_role;

/**
 * Καταχωρεί μια πληρωμή συνδρομής μία φορά και μεταφέρει το «πληρωμένο έως» κατά τους μήνες της.
 * Καλείται από τον server (service_role) αφού ο πάροχος επιβεβαιώσει, ή από τον ιδιοκτήτη για πληρωμή εκτός εφαρμογής.
 */
create or replace function public.record_platform_payment(p_id uuid)
returns date language plpgsql security definer set search_path = public as $$
declare
  r public.platform_payments;
  start date;
  until date;
begin
  -- the server (service_role, no signed-in user) or the platform owner
  if not (auth.uid() is null or public.is_platform_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into r from public.platform_payments where id = p_id for update;
  if r.id is null then return null; end if;
  if r.status = 'paid' then return r.period_to; end if;
  select greatest(coalesce(paid_until, current_date), current_date) into start from public.gyms where id = r.gym_id for update;
  until := (start + make_interval(months => r.months))::date;
  update public.platform_payments set status = 'paid', paid_at = now(), period_from = start, period_to = until where id = r.id;
  update public.gyms set paid_until = until where id = r.gym_id;
  return until;
end $$;
revoke all on function public.record_platform_payment(uuid) from public, anon;
grant execute on function public.record_platform_payment(uuid) to authenticated, service_role;
