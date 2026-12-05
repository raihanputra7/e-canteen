# Panduan Setup & Deploy — E-Canteen Unpam Viktor

## 1. Prasyarat
- Node.js 20+ (`npm` 10+)
- Akun **Supabase Cloud** (atau Supabase CLI + Docker untuk lokal)
- Akun **Vercel** untuk deploy frontend

## 2. Variabel Lingkungan (`.env.local`)
Salin `.env.example` menjadi `.env.local` di root folder proyek (`e-canteen-unpam-viktor/.env.local`), lalu isi setiap variabel berikut:

### A. Mengambil Key dari Supabase Cloud
1. Buka dashboard [Supabase](https://supabase.com/dashboard) lalu pilih proyek Anda (atau buat proyek baru).
2. Masuk ke menu **Project Settings** (ikon gerigi di kiri bawah) → **API** (atau **API Keys**).
3. Salin 3 nilai berikut:
   - **`NEXT_PUBLIC_SUPABASE_URL`**: berasal dari bagian **Project URL** (contoh format: `https://abcdefghijklmno.supabase.co`).
   - **`NEXT_PUBLIC_SUPABASE_ANON_KEY`**: berasal dari **anon / public** key (aman dipakai di browser karena dilindungi RLS).
   - **`SUPABASE_SERVICE_ROLE_KEY`**: berasal dari **service_role** key (klik *Reveal*). **Rahasia!** Hanya dipakai di server Next.js (onboarding tenant & kirim push), **jangan pernah** dikirim ke client atau di-commit ke Git.

### B. Membuat Key Web Push (VAPID Keys)
Jalankan perintah berikut di terminal (di dalam folder proyek):
```bash
npx web-push generate-vapid-keys
```
Terminal akan menampilkan dua baris kunci (`Public Key` dan `Private Key`). Masukkan ke:
- **`NEXT_PUBLIC_VAPID_PUBLIC_KEY`**: isi dengan **Public Key** hasil generate.
- **`VAPID_PRIVATE_KEY`**: isi dengan **Private Key** hasil generate (khusus server).
- **`VAPID_SUBJECT`**: isi dengan alamat email pengelola berawalan `mailto:` (contoh: `mailto:admin@ecanteen-unpam.ac.id`).

### C. Membuat `CRON_SECRET`
Digunakan untuk mengamankan endpoint `/api/cron/cancel-unpaid` (pembatalan otomatis pesanan belum dibayar > 5 menit jika `pg_cron` tidak aktif). Buat string acak minimal 32 karakter, misalnya lewat PowerShell atau Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Contoh Isi File `.env.local` Lengkap
*(Contoh di bawah menggunakan nilai ilustrasi — ganti dengan key milik proyek Anda sendiri)*:
```env
# 1. Supabase (Public)
NEXT_PUBLIC_SUPABASE_URL=https://xyzabc1234567890.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5emFiYzEyMzQ1Njc4OTAiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTczMzIwMDAwMCwiZXhwIjoyMDQ4Nzc2MDAwfQ.contoh_signature_anon_key

# 2. Supabase (Khusus Server — JANGAN disebar/commit)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5emFiYzEyMzQ1Njc4OTAiLCJyb2xlIjoic2VydmljZV9yb2xlIiwiaWF0IjoxNzMzMjAwMDAwLCJleHAiOjIwNDg3NzYwMDB9.contoh_signature_service_role_key

# 3. Web Push VAPID Keys (hasil dari: npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U
VAPID_PRIVATE_KEY=UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls
VAPID_SUBJECT=mailto:admin@ecanteen-unpam.ac.id

# 4. Cron Secret (string acak 64 karakter hex)
CRON_SECRET=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

## 3. Migrasi Database & Seed
Jalankan secara berurutan di Supabase SQL Editor (atau `supabase db push`):
1. `supabase/migrations/202612030001_initial_schema.sql`
2. `supabase/migrations/202612030002_functions_rpc_views.sql`
3. `supabase/migrations/202612030003_rls_and_storage.sql`
4. `supabase/migrations/202612030004_fix_profiles_rls.sql`
5. `supabase/migrations/202612050005_tenant_registration_approval.sql`
6. `supabase/migrations/202612050006_courier_feature.sql`
7. `supabase/migrations/202612050007_fix_tenants_rls_and_storage.sql`
8. `supabase/migrations/202612050008_delivery_proof_photo.sql`
9. `supabase/migrations/202612050009_kantin_pay_wallet_qris.sql`
10. `supabase/migrations/202612050010_user_wallet_withdrawals.sql`
11. `supabase/migrations/202612050011_platform_wallet_and_cash_commission.sql`
12. `supabase/migrations/202612050012_tenant_ads_wallet_payment.sql`
13. `supabase/migrations/202612060013_fix_orders_buyer_upload_proof_rls.sql`
14. `supabase/migrations/202612060014_delivery_complete_guard_and_5min_autocancel.sql`
15. `supabase/migrations/202612060015_refund_wallet_on_order_cancelled.sql`
16. `supabase/seed.sql`
17. (Opsional) Uji RLS dengan menjalankan `tests/sql/rls_tests.sql`.

### Membuat Akun Admin Pertama
**Cara 1 — Skrip Otomatis (`scripts/create-admin.ts`, disarankan):**
1. Tambahkan `ADMIN_EMAIL` dan `ADMIN_PASSWORD` (serta `SUPABASE_SERVICE_ROLE_KEY`) ke `.env.local`.
2. Jalankan perintah berikut:
   ```bash
   npm run create-admin
   ```
   Skrip akan membuat akun Auth (terkonfirmasi) dan mengatur `role = 'admin'` pada tabel `profiles`. Admin dapat langsung masuk lewat `/masuk` dan otomatis diarahkan ke `/admin`.

**Cara 2 — Manual via SQL Editor:**
Setelah mendaftar melalui `/daftar` atau Supabase Auth Dashboard, jalankan SQL berikut di Supabase SQL Editor:
```sql
update public.profiles
set role = 'admin', is_profile_complete = true, tenant_approval_status = 'approved', full_name = 'Admin Kantin Viktor'
where id = '<UUID_USER_ADMIN>';
```

## 4. Perintah Pengembangan & Pengujian
```bash
npm install
npm run dev        # Menjalankan server development
npm run lint       # Pemeriksaan ESLint
npm run typecheck  # Pemeriksaan TypeScript strict
npm test           # Menjalankan uji unit Vitest
npm run build      # Build produksi + Service Worker Serwist (--webpack)
npm run test:e2e   # Menjalankan uji E2E Playwright
```

## 5. Deploy ke Vercel + Supabase Cloud

### Langkah 1: Pastikan Backend (Supabase Cloud) Siap
1. Pastikan seluruh migrasi sudah dijalankan berurutan di **Supabase Dashboard → SQL Editor**:
   - `202612030001_initial_schema.sql`
   - `202612030002_functions_rpc_views.sql`
   - `202612030003_rls_and_storage.sql`
   - `202612030004_fix_profiles_rls.sql`
   - `202612050005_tenant_registration_approval.sql`
   - `202612050006_courier_feature.sql`
   - `202612050007_fix_tenants_rls_and_storage.sql`
   - `202612050008_delivery_proof_photo.sql`
   - `202612050009_kantin_pay_wallet_qris.sql`
   - `202612050010_user_wallet_withdrawals.sql`
   - `202612050011_platform_wallet_and_cash_commission.sql`
   - `202612050012_tenant_ads_wallet_payment.sql`
   - `202612060013_fix_orders_buyer_upload_proof_rls.sql`
   - `202612060014_delivery_complete_guard_and_5min_autocancel.sql`
   - `202612060015_refund_wallet_on_order_cancelled.sql`
   - `seed.sql`
2. Pastikan akun admin pertama sudah dibuat menggunakan `npm run create-admin` atau dipromosikan menjadi `role = 'admin'`.

### Langkah 2: Push Proyek ke GitHub
1. Pastikan file `.env.local` **tidak** ikut ter-commit (`.gitignore` bawaan Next.js sudah mengabaikan `.env*.local`).
2. Push folder `e-canteen-unpam-viktor` ke repositori GitHub Anda.

### Langkah 3: Buat Project & Masukkan `.env` di Vercel
1. Login ke [Vercel Dashboard](https://vercel.com/dashboard) → klik **Add New...** → **Project**.
2. Pilih repositori GitHub proyek Anda lalu klik **Import**.
3. **Framework Preset**: pastikan terdeteksi **Next.js**.
   - Jika folder proyek berada di dalam subfolder repositori, klik **Edit** pada **Root Directory** lalu pilih `e-canteen-unpam-viktor`.
4. Buka bagian **Environment Variables**:
   - **Cara cepat**: buka `.env.local` di editor Anda, salin seluruh isinya, lalu tempel (*paste*) langsung ke kolom **Key** pertama di Vercel — Vercel akan otomatis memecah semua baris menjadi pasangan `KEY` dan `VALUE`.
   - Atau masukkan satu per satu untuk **Production, Preview, dan Development**:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
     - `VAPID_PRIVATE_KEY`
     - `VAPID_SUBJECT`
     - `CRON_SECRET`
5. Pada **Build & Output Settings**, pastikan **Build Command** adalah `npm run build` dan **Install Command** adalah `npm install`.
6. Klik **Deploy** dan tunggu hingga proses build selesai serta muncul URL produksi (misalnya `https://e-canteen-unpam.vercel.app`).

### Langkah 4: Hubungkan Domain Vercel ke Supabase Auth (WAJIB)
Agar login, verifikasi email, dan reset kata sandi tidak mengarah ke `localhost:3000`:
1. Buka **Supabase Dashboard → Authentication → URL Configuration**.
2. Ubah **Site URL** menjadi URL Vercel Anda, misalnya: `https://e-canteen-unpam.vercel.app`.
3. Pada **Redirect URLs**, tambahkan:
   - `https://e-canteen-unpam.vercel.app/**`
   - `http://localhost:3000/**` *(agar development lokal tetap berjalan)*.
4. Klik **Save**.

### Langkah 5: Aktifkan Auto-Cancel Pesanan Belum Dibayar (> 5 Menit)
Pilih salah satu:
- **Via Supabase (`pg_cron`)** *(jika tersedia di paket Supabase Anda)*: jalankan di SQL Editor:
  ```sql
  select cron.schedule('auto-cancel-unpaid', '* * * * *', $$select public.auto_cancel_unpaid_orders();$$);
  ```
- **Via Cron Eksternal** *(mis. cron-job.org atau GitHub Actions setiap 1–5 menit)*: panggil `POST https://e-canteen-unpam.vercel.app/api/cron/cancel-unpaid` dengan header `Authorization: Bearer <nilai_CRON_SECRET_anda>`.

### Langkah 6: Verifikasi Setelah Deploy
1. Buka URL Vercel di HP (Chrome Android / Safari iOS), cek tombol **Pasang ke Layar Utama** muncul dan PWA bisa diinstal.
2. Uji alur end-to-end: Daftar → Lengkapi Profil → Pesan Menu (Kantin-Pay) → Login Penjual (`/papan`) → Terima & Tandai Siap → Login Admin (`/admin`).
