"use client";

import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";
import { NavyHeader } from "@/components/ui/header";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="E-Canteen Viktor" />
      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full border-2 border-blue-200 bg-blue-50 text-[#002F63]">
          <WifiOff className="h-10 w-10" />
        </div>
        <h2 className="text-xl font-extrabold text-[#002F63]">
          Kamu sedang offline
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#64748B]">
          Sinyal tidak tersedia. Menu yang terakhir dimuat masih bisa dilihat,
          tetapi pesanan baru butuh koneksi internet.
        </p>

        <div className="mt-8 flex w-full flex-col gap-3">
          <Button
            variant="primary"
            fullWidth
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
            Coba Lagi
          </Button>
          <Link href="/beranda" className="block">
            <Button variant="outline" fullWidth>
              Lihat Menu Tersimpan
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
