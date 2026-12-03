# Catatan Keputusan Teknis (DECISIONS)

Dokumen ini mencatat seluruh keputusan arsitektur dan asumsi teknis selama pembangunan **E-Canteen Unpam Viktor**.

1. **Build Next.js dengan `--webpack` untuk Serwist**:
   - `@serwist/next` memerlukan bundler Webpack untuk menghasilkan service worker saat `next build`. Skrip `build` di `package.json` menggunakan `next build --webpack` agar kompatibel dengan Next.js 15 + Serwist.
2. **Tailwind CSS v4 dengan CSS Design Tokens**:
   - Token warna mengacu pada desain referensi `baru bab 4 ui/`: Primary Navy `#002F63` (serta varian `#003366`), Aksen Amber `#F59E0B`, Latar `#F8FAFC`, Sukses `#16A34A`, Bahaya `#DC2626`.
3. **Login/Daftar Nomor WhatsApp**:
   - Karena penyedia OTP WhatsApp belum dikonfigurasi, tab "Nomor WhatsApp" pada `/masuk` dan `/daftar` ditampilkan dalam keadaan nonaktif dengan label **"Segera hadir"** sesuai aturan kerja (tanpa fitur palsu).
4. **Auto-Cancel Pesanan Belum Dibayar (> 15 Menit)**:
   - Fungsi SQL `public.auto_cancel_unpaid_orders()` disediakan dalam migrasi beserta komentar penjadwalan `pg_cron` per menit. Apabila instance Supabase tidak mengaktifkan `pg_cron`, disediakan juga endpoint/Edge Function terjadwal (`/api/cron/cancel-unpaid`) yang diamankan dengan `CRON_SECRET` untuk dipanggil oleh Vercel Cron.
5. **Pembulatan Markup (`rounding_unit`)**:
   - Perhitungan markup per item di server (`create_order`) dan utilitas `lib/pricing.ts` menggunakan pembulatan ke atas (`CEIL`) ke kelipatan `rounding_unit` (default `100` rupiah) agar nominal akhir rapi saat dibayar melalui QRIS Kantin-Pay maupun tunai.
6. **Ikon & Aset Media**:
   - Menggunakan ikon SVG placeholder yang jelas dan dapat langsung diganti di `public/icons/` untuk PWA (`192x192`, `512x512`, `maskable`).
7. **Middleware & Proteksi Rute**:
   - Middleware Next.js (`middleware.ts` + `lib/supabase/middleware.ts`) menyegarkan sesi `@supabase/ssr`, memvalidasi peran pengguna dari tabel `profiles`, mengarahkan pengguna terautentikasi ke beranda perannya masing-masing (`buyer -> /beranda`, `tenant -> /papan`, `admin -> /admin`), dan memblokir akses lintas peran.
