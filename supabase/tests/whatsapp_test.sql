-- Run after messaging_test.sql on the same scratch database (as superuser).
reset role;
reset request.jwt.claim.sub;
do $$ begin
  -- the queued messages keep their template values for WhatsApp templates
  assert exists (select 1 from public.message_outbox where vars ->> 'first_name' = 'Πελάτης' and vars ? 'name'), 'vars has names';
  assert exists (select 1 from public.message_outbox where vars ->> 'end_date' = '07/12/2026'), 'vars has end_date';
  assert exists (select 1 from public.message_outbox where vars ->> 'balance' = '50.00 €'), 'vars has balance';
  -- members are found from the WhatsApp number, with or without +357 stored
  assert public.member_by_phone('35799000001') = (select id from public.members where email = 'a@bio.test'), 'match +357 number';
  assert public.member_by_phone('35711111111') is null, 'unknown number';
end $$;
update public.members set phone = '99 000 002' where email = 'b@bio.test';
do $$ begin
  assert public.member_by_phone('35799000002') = (select id from public.members where email = 'b@bio.test'), 'match number without code';
end $$;
-- staff see replies, clients do not
insert into public.whatsapp_inbound (wa_message_id, from_number, member_id, body)
  values ('wamid.1', '35799000001', public.member_by_phone('35799000001'), 'Ναι, θέλω ανανέωση');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin assert (select count(*) from public.whatsapp_inbound) = 1, 'staff sees replies'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin assert (select count(*) from public.whatsapp_inbound) = 0, 'client sees no replies'; end $$;
reset role;
select 'whatsapp ok';
