"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { useState } from "react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  const { canInstall, isStandalone, isIos, promptInstall } = useInstallPrompt();
  const [showIosGuide, setShowIosGuide] = useState(false);

  const handleInstall = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIos) {
      setShowIosGuide((v) => !v);
    } else {
      setShowIosGuide((v) => !v);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between bg-[#F8FAFC]">
      {/* Hero Navy Header matching landing-pasang-aplikasi.png */}
      <section className="relative overflow-hidden rounded-b-[36px] bg-gradient-to-b from-[#00224A] to-[#002F63] px-6 pb-12 pt-14 text-center text-white shadow-md">
        <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-white shadow-lg">
          <svg viewBox="0 0 64 64" className="h-14 w-14" fill="none">
            <path
              d="M22 14c-2 3 2 5 0 8M32 12c-2 3 2 5 0 8M42 14c-2 3 2 5 0 8"
              stroke="#F59E0B"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M12 28h40c0 12-8.5 21-20 21S12 40 12 28z"
              fill="#002F63"
            />
            <rect x="23" y="49" width="18" height="4.5" rx="2.2" fill="#002F63" />
          </svg>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight">E-Canteen</h1>
        <p className="mt-0.5 text-lg font-bold text-[#F59E0B]">Unpam Viktor</p>
        <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-slate-200">
          Pesan makanan tanpa antre di gedung kantin baru Kampus Viktor
        </p>
      </section>

      {/* Action Cards */}
      <section className="flex flex-col gap-3 px-6 py-8">
        {!isStandalone && (
          <>
            <div className="flex items-center gap-3.5 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#002F63]">
                <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none">
                  <path
                    d="M22 14c-2 3 2 5 0 8M32 12c-2 3 2 5 0 8M42 14c-2 3 2 5 0 8"
                    stroke="#F59E0B"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 28h40c0 12-8.5 21-20 21S12 40 12 28z"
                    fill="#FFFFFF"
                  />
                  <rect x="23" y="49" width="18" height="4.5" rx="2.2" fill="#FFFFFF" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#0F172A]">
                  Pasang aplikasi
                </p>
                <p className="text-xs text-[#64748B]">
                  Tambahkan ke layar utama tanpa Play Store
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FDE68A] text-[#92400E]">
                <Download className="h-4 w-4" />
              </div>
            </div>

            <Button variant="primary" fullWidth onClick={handleInstall}>
              <Download className="h-4 w-4" />
              Pasang ke Layar Utama
            </Button>

            {showIosGuide && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {isIos
                  ? 'Pada Safari iOS, ketuk ikon Bagikan (Share) lalu pilih "Tambah ke Layar Utama" (Add to Home Screen).'
                  : 'Buka menu peramban (⋮) lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".'}
              </p>
            )}
          </>
        )}

        <Link href="/masuk" className="block">
          <Button variant="secondary" fullWidth>
            Masuk
          </Button>
        </Link>

        <Link href="/daftar" className="block">
          <Button variant="outline" fullWidth>
            Daftar Akun Baru
          </Button>
        </Link>
      </section>
    </main>
  );
}
