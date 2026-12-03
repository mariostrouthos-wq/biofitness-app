do $$
declare s text;
begin
  select value into s from private.settings where key = 'cron_secret';
  assert length(s) = 64, 'secret created';
  assert public.cron_secret_ok(s), 'right secret accepted';
  assert not public.cron_secret_ok('wrong'), 'wrong secret refused';
  assert not public.cron_secret_ok(''), 'empty refused';
  assert not has_function_privilege('authenticated', 'public.cron_secret_ok(text)', 'execute'), 'members cannot call it';
  assert has_function_privilege('service_role', 'public.cron_secret_ok(text)', 'execute'), 'function can call it';
  assert not has_table_privilege('authenticated', 'private.settings', 'select'), 'members cannot read it';
  raise notice 'cron secret ok';
end $$;
