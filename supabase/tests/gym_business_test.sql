-- Payment keys per gym, platform subscription, nutrition switch. Runs after multi_gym_test (gym X, admin b1, client b2).
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
-- Gym X admin enters keys: they are stored but can never be read back
select public.set_gym_payment_keys('{"viva_client_id":"cid","viva_client_secret":"sec","viva_source_code":"1234","revolut_secret_key":"sk_x"}');
do $$ begin
  assert (select viva and revolut and not viva_webhook from public.gym_payment_status()), 'status shows what is set';
  begin
    perform * from public.gym_payment_keys;
    assert false, 'admin cannot read keys';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_gym_payment_keys('{"evil":"x"}');
    assert false, 'unknown field';
  exception when invalid_parameter_value then null;
  end;
  -- gym admin cannot give itself nutrition, change prices or paid-until
  begin
    update public.gyms set nutrition_enabled = true where id = public.my_gym_id();
    assert false, 'admin cannot switch nutrition';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.gyms set paid_until = '2099-01-01' where id = public.my_gym_id();
    assert false, 'admin cannot set paid until';
  exception when insufficient_privilege then null;
  end;
  update public.gyms set name = 'Xfitness Club' where id = public.my_gym_id(); -- own name is fine
  begin
    perform public.record_platform_payment(gen_random_uuid());
    assert false, 'admin cannot record subscription payments';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Clearing Revolut
select public.set_gym_payment_keys('{"revolut_secret_key":""}');
do $$ begin
  assert (select not revolut from public.gym_payment_status()), 'revolut cleared';
end $$;

-- Client of gym X: no status, cannot set keys
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  assert (select count(*) from public.gym_payment_status()) = 0, 'client sees no key status';
  begin
    perform public.set_gym_payment_keys('{"viva_client_id":"x"}');
    assert false, 'client cannot set keys';
  exception when insufficient_privilege then null;
  end;
  assert (select nutrition_enabled from public.gyms where id = public.my_gym_id()) = false, 'new gym: no nutrition';
end $$;

-- Platform owner: nutrition on, a month paid outside the app
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
update public.gyms set nutrition_enabled = true where code = 'xfitness';
insert into public.platform_payments (gym_id, months, amount, provider) select id, 1, 60, 'manual' from public.gyms where code = 'xfitness';
select public.record_platform_payment(id) from public.platform_payments where provider = 'manual';
select public.record_platform_payment(id) from public.platform_payments where provider = 'manual'; -- twice = once
do $$ begin
  assert (select paid_until from public.gyms where code = 'xfitness') = (current_date + interval '1 month')::date, 'paid one month';
  assert (select count(*) from public.platform_payments where status = 'paid') = 1, 'one payment';
end $$;
reset role;
do $$ begin
  assert (select keys.viva_client_secret from public.gym_payment_keys keys join public.gyms g on g.id = keys.gym_id where g.code = 'xfitness') = 'sec', 'server reads the key';
  assert (select revolut_secret_key from public.gym_payment_keys) is null, 'cleared key is null';
end $$;
