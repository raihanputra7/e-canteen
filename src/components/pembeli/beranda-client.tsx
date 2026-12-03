"use client";

import Link from "next/link";
import { Search, Star, Megaphone } from "lucide-react";
import { useMemo, useState } from "react";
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
}

interface AdItem {
  id: string;
  tenant_id: string;
  title: string;
  placement: string;
}

export function BerandaClient({
  tenants,
  ads,
}: {
  tenants: TenantItem[];
  ads: AdItem[];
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
        (t.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [tenants, query, filterOpen]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-20">
      <NavyHeader title="E-Canteen Viktor" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Search */}
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 shadow-xs">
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
              className={`rounded-full px-3 py-1 text-xs font-bold ${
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
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                filterOpen === "open"
                  ? "bg-[#002F63] text-white"
                  : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              Buka Saja
            </button>
          </div>
        </div>

        {/* Stan List */}
        {filtered.length === 0 ? (
          <EmptyState
            title="Stan tidak ditemukan"
            description="Coba kata kunci lain atau ubah filter status buka."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((tenant) => (
              <Link
                key={tenant.id}
                href={`/stan/${tenant.id}`}
                className={`flex items-center gap-3.5 rounded-2xl border bg-white p-3.5 shadow-xs transition hover:border-[#002F63] ${
                  featuredIds.has(tenant.id)
                    ? "border-amber-400 ring-1 ring-amber-200"
                    : "border-slate-200"
                } ${!tenant.isOpen ? "opacity-75" : ""}`}
              >
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white ${
                    tenant.isOpen
                      ? "bg-gradient-to-br from-[#002F63] to-[#0B4A8F]"
                      : "bg-slate-500"
                  }`}
                >
                  {tenant.boothCode}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-sm font-bold text-[#0F172A]">
                      {tenant.name}
                    </h3>
                    {featuredIds.has(tenant.id) && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Unggulan
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Kios {tenant.boothCode} · Lantai {tenant.floor}
                  </p>
                  {tenant.reviewCount > 0 && (
                    <div className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#F59E0B]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span>{tenant.avgRating.toFixed(1)}</span>
                      <span className="text-[#64748B]">
                        ({tenant.reviewCount})
                      </span>
                    </div>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    tenant.isOpen
                      ? "bg-green-100 text-green-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {tenant.isOpen ? "Buka" : "Tutup"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
