-- ---------------------------------------------------------------
-- Πακέτα personal training ανά γυμναστή, με προπληρωμή:
--  * Κάθε γυμναστής φτιάχνει τα δικά του πακέτα (packages.trainer_id) με τις δικές του τιμές.
--  * Αν ο γυμναστής πουλά πακέτα, ο πελάτης κλείνει ραντεβού μαζί του μόνο με προπληρωμένες συνεδρίες.
--    Κάθε κράτηση αφαιρεί μία συνεδρία (bookings.membership_id).
--  * Ακύρωση μέχρι gym_settings.pt_cancel_hours ώρες πριν: η συνεδρία επιστρέφει. Αργότερα χάνεται.
--    Όταν ακυρώνει ή σβήνει ο γυμναστής, επιστρέφει πάντα.
--  * Τα χρήματα πάνε στον λογαριασμό (Viva/Revolut) του γυμναστηρίου. Οι πωλήσεις φαίνονται ανά γυμναστή.
-- ---------------------------------------------------------------

alter table public.packages
  add column if not exists trainer_id uuid references public.profiles (id) on delete set null;
create index if not exists packages_trainer_idx on public.packages (trainer_id) where trainer_id is not null;

alter table public.bookings
  add column if not exists membership_id uuid references public.memberships (id) on delete set null;

alter table public.gym_settings
  add column if not exists pt_cancel_hours int not null default 12 check (pt_cancel_hours between 0 and 168);

-- Ο γυμναστής αλλάζει μόνο τα δικά του πακέτα PT (ο διαχειριστής όλα). Τα πακέτα του γυμναστηρίου: όπως πριν.
create or replace function public.packages_trainer_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if (tg_op <> 'INSERT' and old.trainer_id is distinct from auth.uid() and old.trainer_id is not null)
       or (tg_op <> 'DELETE' and new.trainer_id is not null and new.trainer_id is distinct from auth.uid()) then
      raise exception 'Μόνο τα δικά σας πακέτα' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists packages_trainer_guard on public.packages;
create trigger packages_trainer_guard before insert or update or delete on public.packages
  for each row execute function public.packages_trainer_guard();

-- Πουλά ο γυμναστής πακέτα PT; (τότε οι πελάτες χρειάζονται προπληρωμή)
create or replace function public.trainer_sells_pt(p_trainer uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.packages p where p.trainer_id = p_trainer and p.active and coalesce(p.session_count, 0) > 0)
$$;
grant execute on function public.trainer_sells_pt(uuid) to authenticated;

-- Η συνδρομή PT του μέλους με αυτόν τον γυμναστή που έχει ακόμα συνεδρίες (η παλαιότερη/αυτή που λήγει πρώτη)
create or replace function public.pt_credit(p_member uuid, p_trainer uuid)
returns uuid
language sql stable security definer set search_path = public as $$
  select m.id from public.memberships m join public.packages p on p.id = m.package_id
  where m.member_id = p_member and p.trainer_id = p_trainer
    and coalesce(m.sessions_left, 0) > 0
    and (m.ends_on is null or m.ends_on >= public.gym_today())
  order by m.ends_on nulls last, m.starts_on, m.id
  limit 1
$$;
revoke all on function public.pt_credit(uuid, uuid) from public, anon;

-- Πόσες συνεδρίες μου μένουν ανά γυμναστή (για την εφαρμογή του πελάτη)
create or replace function public.my_pt_sessions()
returns table (trainer_id uuid, sessions_left int)
language sql stable security definer set search_path = public as $$
  select p.trainer_id, sum(m.sessions_left)::int
  from public.memberships m join public.packages p on p.id = m.package_id
  where m.member_id = public.my_member_id() and p.trainer_id is not null
    and coalesce(m.sessions_left, 0) > 0 and (m.ends_on is null or m.ends_on >= public.gym_today())
  group by p.trainer_id
$$;
revoke all on function public.my_pt_sessions() from public, anon;
grant execute on function public.my_pt_sessions() to authenticated;

-- Ο πελάτης δεν αλλάζει ποια συνδρομή «πλήρωσε» την κράτηση
create or replace function public.bookings_membership_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_staff() then
    if tg_op = 'INSERT' then
      new.membership_id := null;
    elsif new.membership_id is distinct from old.membership_id then
      raise exception 'Δεν επιτρέπεται' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_a_membership_guard on public.bookings;
create trigger bookings_a_membership_guard before insert or update on public.bookings
  for each row execute function public.bookings_membership_guard();

-- Κράτηση PT: αφαιρεί μία προπληρωμένη συνεδρία (τρέχει μετά τον έλεγχο θέσεων: όνομα «zz»)
create or replace function public.bookings_use_pt_credit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c record;
  ms uuid;
begin
  if new.status <> 'booked' or new.membership_id is not null then return new; end if;
  if tg_op = 'UPDATE' and old.status in ('booked', 'attended') then return new; end if;
  select kind, trainer_id into c from public.class_sessions where id = new.class_id;
  if c.kind is distinct from 'pt' or c.trainer_id is null then return new; end if;
  perform 1 from public.members where id = new.member_id for update;
  ms := public.pt_credit(new.member_id, c.trainer_id);
  if ms is null then
    if public.trainer_sells_pt(c.trainer_id) and auth.uid() is not null and not public.is_staff() then
      raise exception 'Χρειάζεσαι προπληρωμένες συνεδρίες με αυτόν τον γυμναστή. Αγόρασε πακέτο.' using errcode = 'P0001';
    end if;
    return new;
  end if;
  update public.memberships set sessions_left = sessions_left - 1 where id = ms;
  new.membership_id := ms;
  return new;
end $$;
drop trigger if exists bookings_zz_pt_credit on public.bookings;
create trigger bookings_zz_pt_credit before insert or update of status on public.bookings
  for each row execute function public.bookings_use_pt_credit();

-- Ακύρωση: η συνεδρία επιστρέφει αν ακυρώθηκε έγκαιρα (ή από το προσωπικό)
create or replace function public.bookings_refund_pt_credit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  starts timestamptz;
  hours int;
begin
  if tg_op = 'DELETE' then
    if old.membership_id is not null and old.status = 'booked' then
      update public.memberships set sessions_left = coalesce(sessions_left, 0) + 1 where id = old.membership_id;
    end if;
    return old;
  end if;
  if old.membership_id is null or old.status <> 'booked' or new.status <> 'cancelled' then return new; end if;
  select c.starts_at, coalesce(s.pt_cancel_hours, 12) into starts, hours
    from public.class_sessions c left join public.gym_settings s on s.gym_id = c.gym_id
    where c.id = new.class_id;
  if public.is_staff() or auth.uid() is null or starts - now() >= make_interval(hours => hours) then
    update public.memberships set sessions_left = coalesce(sessions_left, 0) + 1 where id = old.membership_id;
    update public.bookings set membership_id = null where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists bookings_refund_pt_credit on public.bookings;
create trigger bookings_refund_pt_credit after update of status on public.bookings
  for each row execute function public.bookings_refund_pt_credit();
drop trigger if exists bookings_refund_pt_credit_delete on public.bookings;
create trigger bookings_refund_pt_credit_delete after delete on public.bookings
  for each row execute function public.bookings_refund_pt_credit();

create or replace function public.record_online_payment(p_id uuid, p_ref text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o public.online_payments;
  pkg public.packages;
  pid uuid;
  mid uuid;
  starts date;
begin
  select * into o from public.online_payments where id = p_id for update;
  if not found then raise exception 'no order'; end if;
  if o.payment_id is not null then return o.payment_id; end if;
  -- Ένα μέλος τη φορά: δύο πληρωμές πακέτου μαζί (επιστροφή + webhook, ή δύο παραγγελίες) δεν βγάζουν
  -- επικαλυπτόμενες συνδρομές.
  perform 1 from public.members where id = o.member_id for update;

  -- Αγορά πακέτου: νέα συνδρομή, που αρχίζει σήμερα ή την επομένη της λήξης της τρέχουσας (όχι για πακέτα PT).
  mid := o.membership_id;
  if o.package_id is not null and mid is null then
    select * into pkg from public.packages where id = o.package_id;
    if not found then raise exception 'no package'; end if;
    if pkg.trainer_id is not null then
      -- Πακέτο PT γυμναστή: ξεκινά σήμερα, ανεξάρτητα από τη συνδρομή του γυμναστηρίου.
      starts := public.gym_today();
    else
      select greatest(public.gym_today(), coalesce(max(ends_on) + 1, public.gym_today())) into starts
        from public.memberships m join public.packages p on p.id = m.package_id
        where m.member_id = o.member_id and m.ends_on is not null and p.trainer_id is null;
    end if;
    insert into public.memberships (member_id, package_id, starts_on, ends_on, sessions_left, credits_left, price, gym_id)
    values (o.member_id, pkg.id, starts,
            case when pkg.duration_days is not null then starts + pkg.duration_days - 1 end,
            pkg.session_count, pkg.credits, o.amount, o.gym_id)
    returning id into mid;
    update public.online_payments set membership_id = mid where id = p_id;
  end if;

  insert into public.payments (member_id, membership_id, amount, method, paid_on, note, created_by, provider, provider_ref)
  values (o.member_id, mid, o.amount, 'card', public.gym_today(),
          'Online · ' || case o.provider when 'viva' then 'Viva Wallet' else 'Revolut' end, null, o.provider, p_ref)
  on conflict (provider, provider_ref) where provider_ref is not null do nothing
  returning id into pid;
  if pid is null then
    select id into pid from public.payments where provider = o.provider and provider_ref = p_ref;
  end if;
  update public.online_payments set status = 'paid', payment_id = pid, paid_at = now() where id = p_id;
  return pid;
end $$;
revoke all on function public.record_online_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.record_online_payment(uuid, text) to service_role;
