"use client";

import { Download, Share, Smartphone, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import {
  getLastHeaderState,
  setLastHeaderState,
} from "@/lib/header-transition";
import { Button } from "@/components/ui/button";
import { NavButton } from "@/components/ui/nav-button";
import { BackdropDecor, HeaderDecor } from "@/components/FoodDecor";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function LandingPage() {
  const { canInstall, isIos, shouldShowInstallCard, promptInstall } =
    useInstallPrompt();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    const prev = getLastHeaderState();
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let anim: Animation | undefined;
    if (
      !reduced &&
      typeof el.animate === "function" &&
      (prev?.variant === "auth" ||
        prev?.variant === "beranda" ||
        prev?.variant === "default")
    ) {
      anim = el.animate(
        [
          { transform: "translateY(-36px)", opacity: 0.92 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }

    setLastHeaderState("hero", el.offsetHeight);

    return () => {
      anim?.cancel();
      if (heroRef.current) {
        setLastHeaderState("hero", heroRef.current.offsetHeight);
      }
    };
  }, []);

  useEffect(() => {
    if (!showInstallGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowInstallGuide(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInstallGuide]);

  const handleInstall = async () => {
    if (canInstall) {
      const result = await promptInstall();
      if (result.outcome === "dismissed") {
        toast.info("Pemasangan dibatalkan. Anda dapat memasang kapan saja.");
      }
      return;
    }
    setShowInstallGuide(true);
  };

  return (
    <main className="relative mx-auto flex h-dvh w-full max-w-md flex-col justify-between overflow-hidden bg-[#F8FAFC] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <BackdropDecor />

      {/* Hero Navy Header */}
      <section
        ref={heroRef}
        className="relative shrink-0 overflow-hidden rounded-b-[28px] bg-gradient-to-b from-[#00224A] to-[#002F5F] px-5 pb-[clamp(1.25rem,3.5dvh,2.5rem)] pt-[calc(env(safe-area-inset-top)+clamp(1rem,4dvh,2.75rem))] text-center text-white shadow-[0_10px_24px_-12px_rgba(0,47,95,0.55)]"
      >
        <HeaderDecor />
        <div className="relative z-10">
          <div className="mx-auto mb-[clamp(0.5rem,1.8dvh,1.25rem)] flex h-[clamp(3.75rem,9.5dvh,5.5rem)] w-[clamp(3.75rem,9.5dvh,5.5rem)] items-center justify-center rounded-2xl bg-white shadow-lg">
            <svg
              viewBox="0 0 64 64"
              className="h-[clamp(2.25rem,5.8dvh,3.25rem)] w-[clamp(2.25rem,5.8dvh,3.25rem)]"
              fill="none"
            >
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

          <h1 className="text-[clamp(1.5rem,3.8dvh,1.875rem)] font-extrabold leading-tight tracking-tight">
            E-Canteen
          </h1>
          <p className="mt-0.5 text-[clamp(0.95rem,2.2dvh,1.125rem)] font-bold text-[#F59E0B]">
            Unpam Viktor
          </p>
          <p className="mx-auto mt-[clamp(0.35rem,1.2dvh,0.75rem)] max-w-xs text-[clamp(0.75rem,1.8dvh,0.875rem)] leading-snug text-slate-200">
            Pesan makanan tanpa antre di gedung kantin baru Kampus Viktor
          </p>
        </div>
      </section>

      {/* Action Cards */}
      <section className="relative z-10 flex flex-1 flex-col justify-end gap-[clamp(0.5rem,1.4dvh,0.75rem)] px-5 py-[clamp(0.75rem,2.2dvh,1.5rem)]">
        {shouldShowInstallCard && (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-[clamp(0.625rem,1.6dvh,0.875rem)]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#002F63]">
                <svg viewBox="0 0 64 64" className="h-6 w-6" fill="none">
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
                <p className="text-[clamp(0.8rem,1.9dvh,0.875rem)] font-bold text-[#0F172A]">
                  Pasang aplikasi
                </p>
                <p className="text-[clamp(0.7rem,1.6dvh,0.75rem)] text-[#64748B]">
                  Tambahkan ke layar utama tanpa Play Store
                </p>
              </div>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDE68A] text-[#92400E]">
                <Download className="h-4 w-4" />
              </div>
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={handleInstall}
              className="min-h-[clamp(44px,6dvh,48px)] py-2.5"
            >
              <Download className="h-4 w-4" />
              Pasang ke Layar Utama
            </Button>
          </>
        )}

        <NavButton
          href="/masuk"
          variant="secondary"
          fullWidth
          loadingText="Membuka halaman masuk..."
          overlayText="Membuka halaman masuk"
          className="min-h-[clamp(44px,6dvh,48px)] py-2.5"
        >
          Masuk
        </NavButton>

        <NavButton
          href="/daftar"
          variant="outline"
          fullWidth
          loadingText="Membuka registrasi..."
          overlayText="Membuka registrasi"
          className="min-h-[clamp(44px,6dvh,48px)] py-2.5"
        >
          Daftar Akun Baru
        </NavButton>
      </section>

      {/* Install Guide Modal (iOS & browsers without native beforeinstallprompt) */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-[1px]"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
                  {isIos ? (
                    <Share className="h-5 w-5" />
                  ) : (
                    <Smartphone className="h-5 w-5" />
                  )}
                </div>
                <h2
                  id="install-guide-title"
                  className="text-base font-extrabold text-[#0F172A]"
                >
                  Pasang ke Layar Utama
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panduan pasang"
                onClick={() => setShowInstallGuide(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#334155]">
                <li>
                  1. Ketuk ikon <b>Bagikan (Share)</b> di bilah bawah Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih{" "}
                  <b>&ldquo;Tambah ke Layar Utama&rdquo;</b> (Add to Home Screen).
                </li>
                <li>
                  3. Ketuk <b>Tambah</b> di pojok kanan atas.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#334155]">
                <li>
                  1. Buka menu peramban (ikon <b>⋮</b> atau <b>Bagikan</b>).
                </li>
                <li>
                  2. Pilih <b>&ldquo;Instal aplikasi&rdquo;</b> atau{" "}
                  <b>&ldquo;Tambahkan ke layar utama&rdquo;</b>.
                </li>
                <li>
                  3. Pastikan membuka aplikasi melalui HTTPS atau produksi agar prompt otomatis tersedia.
                </li>
              </ol>
            )}

            <div className="mt-4">
              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={() => setShowInstallGuide(false)}
              >
                Mengerti
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
