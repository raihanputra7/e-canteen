-- Seed data for E-Canteen Unpam Viktor
-- Note: Create demo auth users via Supabase Dashboard or setup script before running role/tenant mappings,
-- or use the UUIDs below in a local Supabase instance.

insert into public.platform_settings (id, markup_percent, rounding_unit, kantin_pay_name)
values (1, 5.00, 100, 'Kantin-Pay Unpam Viktor')
on conflict (id) do nothing;

-- Seed 8 booths (A-01 .. A-05 mapped, B-01 .. B-03 empty for admin booth mapping demo)
insert into public.booths (id, code, floor) values
  ('10000000-0000-0000-0000-000000000001', 'A-01', 1),
  ('10000000-0000-0000-0000-000000000002', 'A-02', 1),
  ('10000000-0000-0000-0000-000000000003', 'A-03', 1),
  ('10000000-0000-0000-0000-000000000004', 'A-04', 1),
  ('10000000-0000-0000-0000-000000000005', 'A-05', 1),
  ('10000000-0000-0000-0000-000000000006', 'B-01', 1),
  ('10000000-0000-0000-0000-000000000007', 'B-02', 2),
  ('10000000-0000-0000-0000-000000000008', 'B-03', 2)
on conflict (code) do nothing;

-- Note: For full demo accounts (1 admin, 5 tenants, 10 buyers, menus, ads, orders),
-- run `node scripts/seed-demo.mjs` with SUPABASE_SERVICE_ROLE_KEY as documented in docs/SETUP.md.
