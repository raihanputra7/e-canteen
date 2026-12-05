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

-- Membuat / mempromosikan akun admin pertama:
-- Cara 1 (disarankan): isi ADMIN_EMAIL, ADMIN_PASSWORD, dan SUPABASE_SERVICE_ROLE_KEY di .env.local lalu jalankan:
--   npm run create-admin
-- Cara 2 (manual SQL jika user auth sudah dibuat di Supabase Dashboard):
--   update public.profiles
--   set role = 'admin', is_profile_complete = true, tenant_approval_status = 'approved', full_name = 'Admin Kantin Viktor'
--   where id = '<UUID_USER_ADMIN>';
--
-- Untuk data demo lengkap (1 admin, 5 tenant, 10 pembeli), ikuti panduan di docs/SETUP.md.
