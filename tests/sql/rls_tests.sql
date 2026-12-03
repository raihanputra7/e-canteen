-- Automated RLS & Server Calculation Verification Tests (run against Supabase PostgreSQL)
begin;

-- 1. Verify platform_settings markup constraint >= 5.00
do $$
begin
  begin
    update public.platform_settings set markup_percent = 3.00 where id = 1;
    raise exception 'Expected check constraint violation for markup < 5.00';
  exception when check_violation then
    raise notice 'PASS: platform_settings rejects markup < 5.00';
  end;
end $$;

-- 2. Verify RLS is enabled on all 11 public tables
do $$
declare
  v_missing integer;
begin
  select count(*) into v_missing
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and not c.relrowsecurity;

  if v_missing > 0 then
    raise exception 'FAIL: % public table(s) do not have RLS enabled', v_missing;
  end if;
  raise notice 'PASS: All public tables have RLS enabled';
end $$;

rollback;
