"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface NavyHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
}

export function NavyHeader({ title, subtitle, backHref }: NavyHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#002F63] px-4 py-3.5 text-white shadow-sm">
      <div className="mx-auto flex max-w-md items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <span className="truncate text-xs font-medium text-slate-300">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
