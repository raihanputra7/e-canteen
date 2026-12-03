# Rencana Pengembangan — E-Canteen Unpam Viktor (PWA)

Dokumen ini merangkum rencana pembangunan aplikasi **E-Canteen Unpam Viktor** menggunakan metode **RAD (Requirements Planning, User Design, Construction, Cutover)** dalam 8 milestone berurutan (`M0`–`M7`).

## 1. Tujuan & Model Bisnis
- Menghilangkan antrean fisik di gedung kantin baru Universitas Pamulang (Unpam) Kampus Viktor.
- **Kantin-Pay (QRIS Internal)** & Tunai di kasir: tanpa *payment gateway* pihak ketiga.
- **Markup Harga & Hak Penjual**: setiap menu dikenakan *markup* (minimal 5%, dapat diatur admin) di atas harga dasar menu. Penjual menerima hak bersih sesuai harga dasar (`subtotal_base_amount`), sedangkan porsi *markup* (`markup_amount`) dicatat sebagai pendapatan *maintenance*/jasa sistem.
- **Tenant Ads**: layanan promosi/iklan stan (*top_banner* & *featured_booth*) sebagai jalur pendapatan tambahan.
- **Tiga Peran**: Pembeli (`buyer`), Penjual (`tenant`), Admin Kantin (`admin`).

## 2. Urutan Milestone
1. **M0 — Fondasi**: Inisialisasi Next.js (App Router, TypeScript strict), Tailwind CSS dengan token desain (`#002F63` / `#003366`, `#F59E0B`, `#F8FAFC`), ESLint, struktur folder, `.env.example`, `docs/PLAN.md`, `docs/DECISIONS.md`.
2. **M1 — Skema & Keamanan Database**: Migrasi SQL berurutan (`profiles`, `platform_settings`, `booths`, `tenants`, `tenant_hours`, `menus`, `orders`, `order_items`, `tenant_ads`, `reviews`, `push_subscriptions`), fungsi/trigger (`handle_new_user`, `is_admin`, `my_role`, `touch_updated_at`), RPC (`create_order`, `auto_cancel_unpaid_orders`, `daily_sales`, `admin_peak_hours`), view `tenant_ratings`, RLS di semua tabel, Storage buckets, `seed.sql`, dan uji RLS.
3. **M2 — Autentikasi & Layar Awal**: Splash / Pasang Aplikasi (`/`), Daftar (`/daftar`), Masuk (`/masuk`), Lupa Sandi (`/lupa-sandi`), Lengkapi Profil (`/lengkapi-profil`), middleware proteksi peran, dan komponen UI dasar (`components/ui/*`).
4. **M3 — Iterasi 1 (Alur Pembeli)**: Beranda (`/beranda`) dengan slot Tenant Ads & daftar stan, halaman stan (`/stan/[tenantId]`) + pencarian & filter kategori, keranjang Zustand (`/keranjang`), checkout Kantin-Pay/tunai (`/checkout`), pelacakan pesanan (`/pesanan`, `/pesanan/[orderId]`), profil (`/profil`).
5. **M4 — Iterasi 2 (Dapur Penjual & Realtime)**: Papan Kitchen Display 3 kolom (`/papan`), notifikasi suara, verifikasi bukti bayar Kantin-Pay, kelola menu & toggle ketersediaan 1-sentuhan (`/menu`, `/menu/[menuId]`), rekap penjualan bersih stan (`/rekap`), pengajuan & statistik Tenant Ads (`/iklan`).
6. **M5 — Admin, Ulasan, Kios**: Dashboard analitik admin (`/admin`) dengan pengaturan markup & QRIS Kantin-Pay, onboarding tenant (`/admin/tenant`), pemetaan nomor stan grid (`/admin/stan`), persetujuan Tenant Ads (`/admin/iklan`), moderasi ulasan (`/admin/moderasi`), ulasan pembeli (`/pesanan/[orderId]/ulasan`), dan jam operasional kios (`/kios`).
7. **M6 — PWA Penuh**: Konfigurasi Serwist (`app/sw.ts`), `app/manifest.ts`, ikon PWA placeholder (`public/icons/`), `useInstallPrompt`, halaman `/offline`, banner koneksi online/offline, Web Push (`web-push` + `/api/push/subscribe`), getar (`navigator.vibrate`), dan toast pembaruan SW.
8. **M7 — Cutover & Dokumentasi**: `README.md`, `docs/SETUP.md`, `docs/TEST-REPORT.md`, uji unit (Vitest), E2E (Playwright), dan verifikasi build produksi.

## 3. Asumsi Awal
- Sistem dirancang mengacu pada 24 desain antarmuka referensi di folder `baru bab 4 ui/`.
- Lingkungan lokal tidak memiliki Docker/Supabase CLI terpasang; oleh karena itu seluruh skema SQL, RLS, RPC, dan `seed.sql` ditulis siap eksekusi di Supabase Cloud / SQL Editor, sementara pengujian unit memverifikasi seluruh logika bisnis murni (kalkulasi markup, pembulatan, keranjang, validator Zod, pemetaan status).
