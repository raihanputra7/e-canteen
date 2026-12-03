# Laporan Pengujian — E-Canteen Unpam Viktor

## 1. Pemeriksaan Statis & Build Produksi
Seluruh pemeriksaan dijalankan pada direktori proyek `e-canteen-unpam-viktor`:

| Pemeriksaan | Perintah | Hasil | Keterangan |
| :--- | :--- | :---: | :--- |
| TypeScript Strict | `npm run typecheck` (`tsc --noEmit`) | **LULUS** | 0 error tipe |
| ESLint | `npm run lint` (`eslint .`) | **LULUS** | 0 error & 0 warning |
| Build Produksi & PWA | `npm run build` (`next build`) | **LULUS** | 28/28 halaman ter-build + Service Worker `/sw.js` (Serwist) berhasil di-bundle |

## 2. Pengujian Unit (`npm test` — Vitest)
- **Total File Uji**: 3 file (`tests/unit/pricing.test.ts`, `tests/unit/cart.test.ts`, `tests/unit/validators.test.ts`)
- **Total Kasus Uji**: **11 / 11 LULUS**
  - `pricing.test.ts` (5 tes): kalkulasi *markup* 5% (Rp15.000 → Rp15.750 / pembulatan Rp100 → Rp15.800), pemisahan hak penjual (`subtotalBaseAmount`) & pendapatan *markup* (`markupAmount`), format rupiah, dan pemetaan label status pesanan Bahasa Indonesia.
  - `cart.test.ts` (2 tes): tambah/kurangi item Zustand, catatan item, deteksi konflik lintas stan, dan ganti stan.
  - `validators.test.ts` (4 tes): validasi Zod registrasi, profil WhatsApp, batas minimal *markup* 5%, dan batas 200 karakter ulasan.

## 3. Pengujian Basis Data / RLS & E2E (Siap Dijalankan di Supabase Cloud)
- Skrip uji RLS tersedia di `tests/sql/rls_tests.sql` (memverifikasi `RLS enabled` pada seluruh 11 tabel `public` serta *check constraint* `markup_percent >= 5.00`).
- Skrip uji E2E Playwright tersedia di `tests/e2e/smoke.spec.ts` (viewport HP Pixel 5).
- *Catatan*: Lingkungan lokal tidak memiliki Docker/Supabase CLI dan kredensial Supabase Cloud belum diisi, sehingga eksekusi `rls_tests.sql`, E2E end-to-end dengan database live, dan audit Lighthouse pada URL produksi dijalankan setelah migrasi diterapkan ke Supabase Cloud dan variabel `.env.local` diisi (lihat `docs/SETUP.md`).
