-- Πληρωμές: αποδείξεις με αριθμό, δόσεις, υπενθύμιση οφειλής με σύνδεσμο πληρωμής,
-- και online πληρωμή με κάρτα (Viva Wallet ή Revolut) από σύνδεσμο ή από την εφαρμογή /me.

-- ---------------------------------------------------------------
-- Στοιχεία γυμναστηρίου για τις αποδείξεις (μία γραμμή, την αλλάζει ο διαχειριστής)
-- ---------------------------------------------------------------
create table public.gym_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'BioFitness',
  address text default 'Λεωφ. Αγίου Αθανασίου 29, Λεμεσός',
  phone text,
  email text,
  vat_no text,
  receipt_footer text default 'Ευχαριστούμε!',
  app_url text not null default 'https://biofitness-app.vercel.app',
  updated_at timestamptz not null default now()
);
insert into public.gym_settings default values on conflict do nothing;
alter table public.gym_settings enable row level security;
create policy gym_settings_read on public.gym_settings for select using (auth.uid() is not null);
create policy gym_settings_admin on public.gym_settings for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------
-- Αποδείξεις: κάθε πληρωμή παίρνει αύξοντα αριθμό. Οι παλιές αριθμούνται με σειρά ημερομηνίας.
-- ---------------------------------------------------------------
create sequence public.payment_receipt_seq;
alter table public.payments
  add column receipt_no bigint,
  add column provider text check (provider in ('viva', 'revolut')),  -- online πληρωμή: ποιος πάροχος
  add column provider_ref text;                                      -- ο κωδικός της συναλλαγής στον πάροχο
with o as (select id, row_number() over (order by paid_on, created_at, id) as n from public.payments)
update public.payments p set receipt_no = o.n from o where o.id = p.id;
select setval('public.payment_receipt_seq', coalesce((select max(receipt_no) from public.payments), 0) + 1, false);
alter table public.payments
  alter column receipt_no set default nextval('public.payment_receipt_seq'),
  alter column receipt_no set not null;
alter sequence public.payment_receipt_seq owned by public.payments.receipt_no;
create unique index payments_receipt_no_idx on public.payments (receipt_no);
create unique index payments_provider_ref_idx on public.payments (provider, provider_ref) where provider_ref is not null;
create index payments_membership_idx on public.payments (membership_id);

-- ---------------------------------------------------------------
-- Δόσεις: μια συνδρομή μπορεί να πληρώνεται σε δόσεις με ημερομηνίες.
-- Μια δόση θεωρείται πληρωμένη όταν οι πληρωμές της συνδρομής φτάνουν το άθροισμα ως εκείνη.
-- ---------------------------------------------------------------
create table public.installments (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid not null references public.memberships (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  due_on date not null,
  amount numeric(10, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index installments_membership_idx on public.installments (membership_id, due_on);
create index installments_member_idx on public.installments (member_id);
alter table public.installments enable row level security;
create policy installments_staff on public.installments for all using (public.is_staff()) with check (public.is_staff());
create policy installments_self on public.installments for select using (member_id = public.my_member_id());

-- Σήμερα στην ώρα της Κύπρου
create or replace function public.gym_today()
returns date language sql stable as $$ select (now() at time zone 'Europe/Nicosia')::date $$;

-- Ανά συνδρομή: τιμή, πόσα πληρώθηκαν, πόσα έπρεπε να έχουν πληρωθεί ως σήμερα
create view public.membership_dues
with (security_invoker = true) as
select
  ms.id as membership_id,
  ms.member_id,
  ms.starts_on,
  ms.price,
  coalesce((select sum(p.amount) from public.payments p where p.membership_id = ms.id), 0) as paid,
  case when exists (select 1 from public.installments i where i.membership_id = ms.id)
    then least(ms.price, coalesce((select sum(i.amount) from public.installments i where i.membership_id = ms.id and i.due_on <= public.gym_today()), 0))
    else ms.price
  end as due_to_date
from public.memberships ms;

-- Ανά μέλος: όλο το υπόλοιπο, και πόσο είναι ληξιπρόθεσμο σήμερα (χωρίς τις δόσεις που δεν ήρθε η ώρα τους)
create view public.member_dues
with (security_invoker = true) as
select
  b.member_id,
  b.balance,
  greatest(0, b.balance - coalesce((
    select sum(greatest(0, (d.price - d.due_to_date) - greatest(0, d.paid - d.due_to_date)))
    from public.membership_dues d where d.member_id = b.member_id
  ), 0)) as due_now
from public.member_balances b;

-- ---------------------------------------------------------------
-- Σύνδεσμος πληρωμής: κάθε μέλος έχει έναν μόνιμο μυστικό σύνδεσμο /pay/<pay_token>
-- ---------------------------------------------------------------
alter table public.members
  add column pay_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index members_pay_token_idx on public.members (pay_token);

-- Online παραγγελίες (Viva / Revolut). Τις γράφει μόνο ο server (service role).
create table public.online_payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  membership_id uuid references public.memberships (id) on delete set null,
  amount numeric(10, 2) not null check (amount > 0),
  provider text not null check (provider in ('viva', 'revolut')),
  order_ref text not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  payment_id uuid references public.payments (id) on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (provider, order_ref)
);
create index online_payments_member_idx on public.online_payments (member_id, created_at desc);
alter table public.online_payments enable row level security;
create policy online_payments_staff_read on public.online_payments for select using (public.is_staff());
create policy online_payments_self on public.online_payments for select using (member_id = public.my_member_id());
revoke insert, update, delete on public.online_payments from authenticated, anon;

-- Καταχωρεί την πληρωμή μιας online παραγγελίας που επιβεβαίωσε ο πάροχος (μία φορά μόνο).
-- Την καλεί μόνο ο server με το service role, αφού ελέγξει τη συναλλαγή στο API του παρόχου.
create or replace function public.record_online_payment(p_id uuid, p_ref text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o public.online_payments;
  pid uuid;
begin
  select * into o from public.online_payments where id = p_id for update;
  if not found then raise exception 'no order'; end if;
  if o.payment_id is not null then return o.payment_id; end if;
  insert into public.payments (member_id, membership_id, amount, method, paid_on, note, created_by, provider, provider_ref)
  values (o.member_id, o.membership_id, o.amount, 'card', public.gym_today(),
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

-- ---------------------------------------------------------------
-- Μήνυμα σε ένα μέλος (απόδειξη, σύνδεσμος πληρωμής): μπαίνει στην ουρά αποστολής,
-- στο κανάλι που προτιμά το μέλος (Telegram / Viber / email), αλλιώς email.
-- ---------------------------------------------------------------
create or replace function public.queue_member_message(p_member uuid, p_subject text, p_body text, p_key text default null)
returns public.message_channel
language plpgsql security definer set search_path = public as $$
declare
  m public.members;
  ch public.message_channel;
begin
  if auth.uid() is not null and not public.is_staff() then
    raise exception 'Μόνο το προσωπικό' using errcode = '42501';
  end if;
  select * into m from public.members where id = p_member;
  if not found then raise exception 'no member'; end if;
  ch := case
    when m.preferred_channel in ('telegram', 'viber', 'email') and public.recipient_for(m, m.preferred_channel) is not null then m.preferred_channel
    when m.email is not null then 'email'
    when m.telegram_chat_id is not null then 'telegram'
    when m.viber_user_id is not null then 'viber'
  end;
  if ch is null then return null; end if;
  insert into public.message_outbox (member_id, channel, recipient, subject, body, vars, dedupe_key)
  values (m.id, ch, public.recipient_for(m, ch), p_subject, p_body, '{}'::jsonb, p_key)
  on conflict (dedupe_key) do nothing;
  return ch;
end $$;
revoke all on function public.queue_member_message(uuid, text, text, text) from public, anon;

-- ---------------------------------------------------------------
-- Υπενθυμίσεις οφειλής: μετράει μόνο ό,τι είναι ληξιπρόθεσμο (όχι δόσεις του μέλλοντος),
-- και κάθε μήνυμα μπορεί να έχει {{pay_link}} (σύνδεσμος πληρωμής) και {{due}} (ληξιπρόθεσμο ποσό).
-- ---------------------------------------------------------------
create or replace function public.enqueue_due_messages(now_ts timestamptz default now())
returns int
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := now_ts at time zone 'Europe/Nicosia';
  d date := local_now::date;
  r public.message_rules;
  base_url text := coalesce((select rtrim(app_url, '/') from public.gym_settings where id = 1), 'https://biofitness-app.vercel.app');
  inserted int := 0;
  n int;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Μόνο ο διαχειριστής' using errcode = '42501';
  end if;

  for r in
    select * from public.message_rules
    where active and send_time <= local_now::time
  loop
    with targets as (
      -- Γενέθλια
      select m, jsonb_build_object() as extra, r.id || ':' || m.id || ':' || d as key
      from public.members m
      where r.trigger = 'birthday' and m.birth_date is not null
        and to_char(m.birth_date, 'MM-DD') = to_char(d + r.offset_days, 'MM-DD')
      union all
      -- Λήξη συνδρομής (μόνο αν δεν έχει ανανεωθεί)
      select m, jsonb_build_object('end_date', to_char(ms.ends_on, 'DD/MM/YYYY'), 'package', p.name),
             r.id || ':' || ms.id
      from public.memberships ms
      join public.members m on m.id = ms.member_id
      join public.packages p on p.id = ms.package_id
      where r.trigger = 'membership_expiring'
        and ms.ends_on = d + r.offset_days
        and not exists (
          select 1 from public.memberships later
          where later.member_id = ms.member_id and later.id <> ms.id
            and coalesce(later.ends_on, 'infinity'::date) > ms.ends_on
        )
      union all
      -- Οφειλές (μόνο το ληξιπρόθεσμο ποσό)
      select m, jsonb_build_object('balance', to_char(b.balance, 'FM999990.00') || ' €', 'due', to_char(b.due_now, 'FM999990.00') || ' €'),
             r.id || ':' || m.id || ':' || ((d - date '2000-01-01') / r.repeat_days)
      from public.member_dues b
      join public.members m on m.id = b.member_id
      where r.trigger = 'balance_due' and b.due_now >= greatest(coalesce(r.min_amount, 0.01), 0.01)
      union all
      -- Χωρίς παρουσία για offset_days ημέρες
      select m, jsonb_build_object(), r.id || ':' || m.id || ':' || d
      from public.members m
      where r.trigger = 'inactive'
        and (select max(checked_in_at at time zone 'Europe/Nicosia')::date from public.attendance a where a.member_id = m.id)
            = d - r.offset_days
      union all
      -- Προγραμματισμένη αποστολή σε όλους
      select m, jsonb_build_object(), r.id || ':' || m.id
      from public.members m
      where r.trigger = 'scheduled' and r.send_on = d
    ),
    chosen as (
      select t.*, public.channel_for(t.m, r) as ch,
             jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1),
                                'pay_link', base_url || '/pay/' || (t.m).pay_token) || t.extra as v
      from targets t
      where (t.m).status = 'active' and not (t.m).messages_opt_out
    )
    insert into public.message_outbox (rule_id, member_id, channel, recipient, subject, body, vars, status, error, dedupe_key)
    select
      r.id,
      (c.m).id,
      c.ch,
      public.recipient_for(c.m, c.ch),
      r.subject,
      public.render_template(r.template, c.v),
      c.v,
      case when public.recipient_for(c.m, c.ch) is null then 'skipped'::public.outbox_status else 'pending' end,
      case when public.recipient_for(c.m, c.ch) is null then 'Λείπει στοιχείο επικοινωνίας' end,
      c.key
    from chosen c
    on conflict (dedupe_key) do nothing;

    get diagnostics n = row_count;
    inserted := inserted + n;
  end loop;

  return inserted;
end $$;
revoke all on function public.enqueue_due_messages(timestamptz) from public, anon;
