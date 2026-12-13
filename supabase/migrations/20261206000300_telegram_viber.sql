-- Telegram και Viber: το μέλος συνδέει τον λογαριασμό του από την εφαρμογή (/me),
-- διαλέγει πού θέλει να παίρνει τα μηνύματα, και κάθε κανόνας μπορεί να στέλνει
-- στο κανάλι που προτιμά το μέλος.

-- Πού προτιμά το μέλος να παίρνει μηνύματα (κενό = όπου ορίζει ο κανόνας)
alter table public.members
  add column preferred_channel public.message_channel,
  -- Μυστικός κωδικός για το link σύνδεσης (t.me/bot?start=... και viber://pa?...&context=...)
  add column chat_link_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index members_chat_link_token_idx on public.members (chat_link_token);

-- Ο κανόνας στέλνει στο κανάλι που προτιμά το μέλος (αν έχει συνδεθεί εκεί), αλλιώς στο δικό του κανάλι
alter table public.message_rules add column use_member_channel boolean not null default false;

-- Τα ονόματα των bots (τα γράφει η ρύθμιση από τη σελίδα Μηνύματα), για να φτιάχνει η εφαρμογή τα links
create table public.messaging_bots (
  channel public.message_channel primary key,
  username text,       -- Telegram: π.χ. BiofitnessBot
  uri text,            -- Viber: το URI του bot
  updated_at timestamptz not null default now()
);
alter table public.messaging_bots enable row level security;
create policy messaging_bots_read on public.messaging_bots for select using (auth.uid() is not null);
grant select on public.messaging_bots to authenticated;

-- Μηνύματα που στέλνουν τα μέλη στο bot του Telegram ή του Viber
create table public.chat_inbound (
  id uuid primary key default gen_random_uuid(),
  channel public.message_channel not null,
  external_id text not null,   -- chat_id (Telegram) ή user id (Viber)
  from_name text,
  member_id uuid references public.members (id) on delete set null,
  body text not null,
  received_at timestamptz not null default now(),
  read_at timestamptz
);
create index chat_inbound_received_idx on public.chat_inbound (received_at desc);
alter table public.chat_inbound enable row level security;
create policy chat_inbound_staff_read on public.chat_inbound for select using (public.is_staff());
create policy chat_inbound_staff_update on public.chat_inbound for update using (public.is_staff()) with check (public.is_staff());
grant select, update on public.chat_inbound to authenticated;

-- Το Viber bot στέλνει μόνο σε όσους έχουν συνδεθεί (όχι σε αριθμό τηλεφώνου)
create or replace function public.recipient_for(m public.members, ch public.message_channel)
returns text language sql stable as $$
  select case ch
    when 'email' then m.email
    when 'sms' then m.phone
    when 'whatsapp' then m.phone
    when 'viber' then m.viber_user_id
    when 'telegram' then m.telegram_chat_id
    when 'push' then m.profile_id::text
  end
$$;

-- Το κανάλι για ένα μέλος και έναν κανόνα
create or replace function public.channel_for(m public.members, r public.message_rules)
returns public.message_channel language sql stable as $$
  select case
    when r.use_member_channel and m.preferred_channel is not null
         and public.recipient_for(m, m.preferred_channel) is not null
      then m.preferred_channel
    else r.channel
  end
$$;

create or replace function public.enqueue_due_messages(now_ts timestamptz default now())
returns int
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := now_ts at time zone 'Europe/Nicosia';
  d date := local_now::date;
  r public.message_rules;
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
      -- Οφειλές
      select m, jsonb_build_object('balance', to_char(b.balance, 'FM999990.00') || ' €'),
             r.id || ':' || m.id || ':' || ((d - date '2000-01-01') / r.repeat_days)
      from public.member_balances b
      join public.members m on m.id = b.member_id
      where r.trigger = 'balance_due' and b.balance >= greatest(coalesce(r.min_amount, 0.01), 0.01)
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
             jsonb_build_object('name', (t.m).full_name, 'first_name', split_part((t.m).full_name, ' ', 1)) || t.extra as v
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

-- ---------------------------------------------------------------
-- Για το μέλος (εφαρμογή /me)
-- ---------------------------------------------------------------

-- Ο κωδικός σύνδεσης και τι έχει συνδέσει το μέλος
create or replace function public.my_chat_links()
returns table (token text, preferred public.message_channel, telegram boolean, viber boolean, whatsapp boolean, email boolean)
language sql stable security definer set search_path = public as $$
  select chat_link_token, preferred_channel, telegram_chat_id is not null, viber_user_id is not null,
         phone is not null, email is not null
  from public.members where profile_id = auth.uid()
$$;
revoke all on function public.my_chat_links() from public, anon;
grant execute on function public.my_chat_links() to authenticated;

-- Το μέλος διαλέγει πού θα παίρνει μηνύματα (κενό = όπου ορίζει το γυμναστήριο)
create or replace function public.set_my_preferred_channel(ch public.message_channel)
returns void language plpgsql security definer set search_path = public as $$
begin
  if ch is not null and ch not in ('email', 'whatsapp', 'telegram', 'viber') then
    raise exception 'Μη έγκυρο κανάλι' using errcode = '22023';
  end if;
  update public.members set preferred_channel = ch where profile_id = auth.uid();
end $$;
revoke all on function public.set_my_preferred_channel(public.message_channel) from public, anon;
grant execute on function public.set_my_preferred_channel(public.message_channel) to authenticated;

-- Αποσύνδεση Telegram/Viber από την εφαρμογή (νέος κωδικός, ώστε το παλιό link να μη δουλεύει)
create or replace function public.unlink_my_chat(ch public.message_channel)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.members set
    telegram_chat_id = case when ch = 'telegram' then null else telegram_chat_id end,
    viber_user_id = case when ch = 'viber' then null else viber_user_id end,
    preferred_channel = case when preferred_channel = ch then null else preferred_channel end,
    chat_link_token = replace(gen_random_uuid()::text, '-', '')
  where profile_id = auth.uid();
end $$;
revoke all on function public.unlink_my_chat(public.message_channel) from public, anon;
grant execute on function public.unlink_my_chat(public.message_channel) to authenticated;

-- ---------------------------------------------------------------
-- Για τα webhooks (service role)
-- ---------------------------------------------------------------

-- Συνδέει το μέλος με τον κωδικό του link. Αν δεν έχει επιλέξει κανάλι, γίνεται αυτό η προτίμησή του.
create or replace function public.link_chat(token text, ch public.message_channel, external text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  linked uuid;
begin
  if ch not in ('telegram', 'viber') or coalesce(token, '') = '' or coalesce(external, '') = '' then
    return null;
  end if;
  -- Ο ίδιος λογαριασμός Telegram/Viber ανήκει σε ένα μόνο μέλος
  update public.members set
    telegram_chat_id = case when ch = 'telegram' then null else telegram_chat_id end,
    viber_user_id = case when ch = 'viber' then null else viber_user_id end
  where chat_link_token <> token
    and ((ch = 'telegram' and telegram_chat_id = external) or (ch = 'viber' and viber_user_id = external));
  update public.members set
    telegram_chat_id = case when ch = 'telegram' then external else telegram_chat_id end,
    viber_user_id = case when ch = 'viber' then external else viber_user_id end,
    preferred_channel = coalesce(preferred_channel, ch)
  where chat_link_token = token
  returning id into linked;
  return linked;
end $$;

-- Το μέλος έφυγε από το bot (Telegram /stop, Viber unsubscribe)
create or replace function public.unlink_chat(ch public.message_channel, external text)
returns void language sql security definer set search_path = public as $$
  update public.members set
    telegram_chat_id = case when ch = 'telegram' then null else telegram_chat_id end,
    viber_user_id = case when ch = 'viber' then null else viber_user_id end,
    preferred_channel = case when preferred_channel = ch then null else preferred_channel end
  where (ch = 'telegram' and telegram_chat_id = external) or (ch = 'viber' and viber_user_id = external)
$$;

create or replace function public.member_by_chat(ch public.message_channel, external text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.members
  where (ch = 'telegram' and telegram_chat_id = external) or (ch = 'viber' and viber_user_id = external)
  limit 1
$$;

revoke all on function public.link_chat(text, public.message_channel, text) from public, anon, authenticated;
revoke all on function public.unlink_chat(public.message_channel, text) from public, anon, authenticated;
revoke all on function public.member_by_chat(public.message_channel, text) from public, anon, authenticated;
grant execute on function public.link_chat(text, public.message_channel, text) to service_role;
grant execute on function public.unlink_chat(public.message_channel, text) to service_role;
grant execute on function public.member_by_chat(public.message_channel, text) to service_role;
grant select, insert, update on public.chat_inbound, public.messaging_bots to service_role;
grant select on public.profiles to service_role;
