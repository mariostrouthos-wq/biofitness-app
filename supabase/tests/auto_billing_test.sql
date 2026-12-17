-- Automatic renewal: who can see and stop it. Runs after crm_pack_test (gym X admin b1, client b2 "Πελάτης Χ").
reset role;
reset request.jwt.claim.sub;
insert into public.auto_renewals (gym_id, kind, member_id, package_id, amount, initial_tx, next_charge_on)
select m.gym_id, 'member', m.id, p.id, 50, 'tx-1', current_date + 30
from public.members m, public.packages p where m.full_name = 'Πελάτης Χ' and p.name = '5 visits';
insert into public.auto_renewals (gym_id, kind, amount, initial_tx, next_charge_on)
select id, 'platform', 60, 'tx-2', current_date + 30 from public.gyms where code = 'xfitness';
do $$ begin
  begin
    insert into public.auto_renewals (gym_id, kind, member_id, amount, initial_tx, next_charge_on)
    select gym_id, 'member', member_id, 50, 'tx-3', current_date from public.auto_renewals where kind = 'member';
    assert false, 'one active renewal per member';
  exception when unique_violation then null;
  end;
end $$;

set role authenticated;
-- Another gym's staff: sees nothing, cannot stop
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.auto_renewals) = 2, 'platform owner sees all';
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  assert (select count(*) from public.auto_renewals) = 1, 'member sees only own renewal';
  begin
    perform public.cancel_auto_renewal((select id from public.auto_renewals where kind = 'member'));
  end;
  assert (select not active from public.auto_renewals where kind = 'member'), 'member stopped own renewal';
  begin
    update public.auto_renewals set active = true;
    assert (select not active from public.auto_renewals where kind = 'member'), 'member cannot write directly';
  exception when insufficient_privilege then null;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $$ begin
  assert (select count(*) from public.auto_renewals) = 2, 'gym admin sees gym renewals';
  assert public.cancel_auto_renewal((select id from public.auto_renewals where kind = 'platform')), 'gym admin stops platform renewal';
end $$;
reset role;
