"use client";

import Link from "next/link";
import { ArrowRight, Megaphone, PlusCircle, Search, Star, Store, Wallet, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/format";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { EmptyState } from "@/components/ui/empty-state";

interface TenantItem {
  id: string;
  name: string;
  description: string | null;
  isOpen: boolean;
  logoUrl: string | null;
  boothCode: string;
  floor: number;
  avgRating: number;
  reviewCount: number;
  favoriteMenu: string | null;
}

interface AdItem {
  id: string;
  tenant_id: string;
  title: string;
  placement: string;
}

function DefaultStanCover({ index }: { index: number }) {
  const palettes = [
    { from: "#c2710c", to: "#6b2f0b" },
    { from: "#0f3a70", to: "#021024" },
    { from: "#4b5563", to: "#18181b" },
  ];
  const p = palettes[index % palettes.length] ?? {
    from: "#c2710c",
    to: "#6b2f0b",
  };
  return (
    <svg
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`stan-bg-${index}`} cx=".35" cy=".3" r="1">
          <stop offset="0" stopColor={p.from} />
          <stop offset="1" stopColor={p.to} />
        </radialGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#stan-bg-${index})`} />
      <circle cx="320" cy="40" r="64" fill="#f59e0b" fillOpacity=".18" />
      <circle cx="70" cy="180" r="80" fill="#ffffff" fillOpacity=".07" />
      <g transform="translate(150 48) scale(1.6)">
        <path
          d="M22 14c-2 3 2 5 0 8M32 12c-2 3 2 5 0 8M42 14c-2 3 2 5 0 8"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M12 28h40c0 12-8.5 21-20 21S12 40 12 28z" fill="#FFFFFF" />
        <rect x="23" y="49" width="18" height="4.5" rx="2.2" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function BerandaClient({
  tenants,
  ads,
  walletBalance = 0,
}: {
  tenants: TenantItem[];
  ads: AdItem[];
  walletBalance?: number;
}) {
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState<"all" | "open">("all");

  const featuredIds = useMemo(
    () =>
      new Set(
        ads
          .filter((a) => a.placement === "featured_booth")
          .map((a) => a.tenant_id),
      ),
    [ads],
  );

  const topBanners = ads.filter((a) => a.placement === "top_banner");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filterOpen === "open" && !t.isOpen) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.boothCode.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        (t.favoriteMenu ?? "").toLowerCase().includes(q)
      );
    });
  }, [tenants, query, filterOpen]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-24">
      <NavyHeader title="E-Canteen Viktor" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Compact Kantin-Pay Wallet Widget */}
        <Link
          href="/kantin-pay"
          className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#00224A] to-[#002F63] px-4 py-3 text-white shadow-sm transition hover:opacity-95"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-[#0F172A]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-300">
                Saldo Kantin-Pay
              </p>
              <p className="text-base font-black tracking-tight text-white">
                {formatRupiah(walletBalance)}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-[#FCD34D]">
            <PlusCircle className="h-3.5 w-3.5" />
            Top Up
          </span>
        </Link>

        {/* Search */}
        <div className="flex items-center gap-2.5 rounded-full border border-[#CBD5E1] bg-white px-4 py-2.5 shadow-xs">
          <Search className="h-4 w-4 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu atau stan..."
            aria-label="Cari menu atau stan"
            className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
          />
        </div>

        {/* Active Tenant Ads Top Banner */}
        {topBanners.length > 0 && (
          <div className="flex flex-col gap-2">
            {topBanners.map((ad) => (
              <Link
                key={ad.id}
                href={`/stan/${ad.tenant_id}`}
                className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] p-3.5 shadow-xs"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-[#0F172A]">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                    Promosi Stan
                  </span>
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {ad.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Filter Chips */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0F172A]">Daftar Stan</h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setFilterOpen("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                filterOpen === "all"
                  ? "bg-[#002F63] text-white"
                  : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilterOpen("open")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                filterOpen === "open"
                  ? "bg-[#002F63] text-white"
                  : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              Buka Saja
            </button>
          </div>
        </div>

        {/* Stan Cover Cards */}
        {filtered.length === 0 ? (
          <EmptyState
            title="Stan tidak ditemukan"
            description="Coba kata kunci lain atau ubah filter status buka."
          />
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((tenant, idx) => {
              const isFeatured = featuredIds.has(tenant.id);
              return (
                <Link
                  key={tenant.id}
                  href={`/stan/${tenant.id}`}
                  className={`group overflow-hidden rounded-3xl border bg-white shadow-sm transition active:scale-[0.985] ${
                    isFeatured
                      ? "border-amber-400 ring-1 ring-amber-200"
                      : "border-slate-200 hover:border-[#002F63]"
                  } ${!tenant.isOpen ? "opacity-80" : ""}`}
                >
                  {/* Large Cover Image */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                    {tenant.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={tenant.logoUrl}
                        alt={`Sampul ${tenant.name}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <DefaultStanCover index={idx} />
                    )}

                    {/* Bottom gradient + glass pills */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent" />
                    <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/60 px-2.5 py-1 text-xs font-extrabold text-white backdrop-blur-xs">
                        <Store className="h-3.5 w-3.5 text-[#F59E0B]" />
                        Kios {tenant.boothCode}
                      </span>

                      {isFeatured ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCD34D] px-3 py-1 text-xs font-extrabold text-[#1A1200] shadow-xs">
                          <Zap className="h-3.5 w-3.5 fill-current text-orange-600" />
                          Unggulan
                        </span>
                      ) : (
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-extrabold shadow-xs ${
                            tenant.isOpen
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {tenant.isOpen ? "Buka" : "Tutup"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="px-4 pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-lg font-extrabold text-[#0F172A]">
                        {tenant.name}
                      </h3>
                      {tenant.reviewCount > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-300/70 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-[#0F172A]">
                          <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {tenant.avgRating.toFixed(1)}
                          <span className="font-semibold text-[#64748B]">
                            ({tenant.reviewCount})
                          </span>
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-xl border border-amber-300/70 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-[#0F172A]">
                          Baru
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                      <span>
                        Kios {tenant.boothCode} · Lantai {tenant.floor}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-extrabold ${
                          tenant.isOpen ? "text-[#002F63]" : "text-slate-500"
                        }`}
                      >
                        <i
                          className={`h-2 w-2 rounded-full ${
                            tenant.isOpen ? "bg-[#16A34A]" : "bg-slate-400"
                          }`}
                        />
                        {tenant.isOpen ? "Buka" : "Tutup"}
                      </span>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                      {tenant.description?.trim() ||
                        "Pesan makanan dan minuman favoritmu langsung dari stan ini tanpa antre."}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 py-3 text-xs">
                      <span className="truncate text-[#64748B]">
                        {tenant.favoriteMenu ? (
                          <>
                            Menu:{" "}
                            <b className="text-[#0F172A]">
                              {tenant.favoriteMenu}
                            </b>
                          </>
                        ) : (
                          "Lihat daftar menu"
                        )}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-extrabold text-[#002F63]">
                        Pilih Menu
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
