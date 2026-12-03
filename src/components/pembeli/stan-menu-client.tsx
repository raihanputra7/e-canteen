"use client";

import Link from "next/link";
import { Plus, Minus, Search, Star, UtensilsCrossed } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { calculateItemPricing } from "@/lib/pricing";
import { useCartStore } from "@/stores/cart";
import { NavyHeader } from "@/components/ui/header";
import { Button } from "@/components/ui/button";

interface MenuRow {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  category: "food" | "beverage" | "snack";
  price: number;
  image_url: string | null;
  is_available: boolean;
}

const CATEGORIES = [
  { key: "all", label: "Semua" },
  { key: "food", label: "Makanan Utama" },
  { key: "beverage", label: "Minuman" },
  { key: "snack", label: "Cemilan" },
] as const;

export function StanMenuClient({
  tenant,
  initialMenus,
  markupPercent,
  roundingUnit,
}: {
  tenant: {
    id: string;
    name: string;
    description: string | null;
    isOpen: boolean;
    boothCode: string;
    avgRating: number;
    reviewCount: number;
  };
  initialMenus: MenuRow[];
  markupPercent: number;
  roundingUnit: number;
}) {
  const [menus, setMenus] = useState<MenuRow[]>(initialMenus);
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [pendingReplaceMenu, setPendingReplaceMenu] = useState<MenuRow | null>(
    null,
  );

  const { items, tenantId: cartTenantId, addItem, updateQuantity } =
    useCartStore();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`menus-${tenant.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "menus",
          filter: `tenant_id=eq.${tenant.id}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE") {
            const updated = payload.new as MenuRow;
            setMenus((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m)),
            );
          } else if (payload.eventType === "INSERT") {
            setMenus((prev) => [...prev, payload.new as MenuRow]);
          } else if (payload.eventType === "DELETE") {
            const oldRow = payload.old as { id: string };
            setMenus((prev) => prev.filter((m) => m.id !== oldRow.id));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenant.id]);

  const filteredMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menus.filter((m) => {
      if (category !== "all" && m.category !== category) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menus, category, search]);

  const handleAdd = (menu: MenuRow, force = false) => {
    if (!tenant.isOpen || !menu.is_available) return;
    const res = addItem(
      {
        menuId: menu.id,
        tenantId: tenant.id,
        tenantName: `${tenant.name} · Kios ${tenant.boothCode}`,
        name: menu.name,
        basePrice: Number(menu.price),
        imageUrl: menu.image_url,
      },
      force,
    );
    if (res.conflict) {
      setPendingReplaceMenu(menu);
    }
  };

  const cartForThisTenant =
    cartTenantId === tenant.id
      ? items
      : [];
  const totalQty = cartForThisTenant.reduce((s, i) => s + i.quantity, 0);
  const totalBuyer = cartForThisTenant.reduce(
    (s, i) =>
      s +
      calculateItemPricing(i.basePrice, i.quantity, markupPercent, roundingUnit)
        .subtotalBuyer,
    0,
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-24">
      <NavyHeader
        title={tenant.name}
        subtitle={`Kios ${tenant.boothCode}`}
        backHref="/beranda"
      />

      <main className="flex flex-1 flex-col gap-3.5 px-4 py-4">
        {!tenant.isOpen && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-[#DC2626]">
            Kios sedang tutup. Pemesanan dinonaktifkan sementara.
          </div>
        )}

        {tenant.reviewCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
            <span className="font-bold text-[#0F172A]">
              {tenant.avgRating.toFixed(1)}
            </span>
            <span>({tenant.reviewCount} ulasan)</span>
          </div>
        )}

        {/* Search menu */}
        <div className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2">
          <Search className="h-4 w-4 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu di stan ini..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>

        {/* Category filter */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategory(c.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                category === c.key
                  ? "bg-[#002F63] text-white"
                  : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Menu List */}
        <div className="flex flex-col gap-3">
          {filteredMenus.map((menu) => {
            const pricing = calculateItemPricing(
              Number(menu.price),
              1,
              markupPercent,
              roundingUnit,
            );
            const inCart = cartForThisTenant.find((i) => i.menuId === menu.id);
            const disabled = !tenant.isOpen || !menu.is_available;

            return (
              <div
                key={menu.id}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                  disabled
                    ? "border-slate-200 bg-slate-100/80 opacity-65"
                    : "border-slate-200 bg-white shadow-xs"
                }`}
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#002F63]">
                  <UtensilsCrossed className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-[#0F172A]">
                    {menu.name}
                  </h3>
                  <p className="text-xs font-bold text-[#002F63]">
                    {formatRupiah(pricing.unitBuyerPrice)}
                  </p>
                  {menu.description && (
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      {menu.description}
                    </p>
                  )}
                </div>

                {!menu.is_available ? (
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-600">
                    Habis
                  </span>
                ) : inCart ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Kurangi ${menu.name}`}
                      onClick={() => updateQuantity(menu.id, -1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#002F63] text-[#002F63]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-5 text-center text-sm font-extrabold">
                      {inCart.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah ${menu.name}`}
                      disabled={disabled}
                      onClick={() => handleAdd(menu)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#002F63] text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Tambah ${menu.name} ke keranjang`}
                    disabled={disabled}
                    onClick={() => handleAdd(menu)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#002F63] text-[#002F63] transition hover:bg-[#002F63] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {/* Floating Cart Bar */}
      {totalQty > 0 && (
        <div className="fixed bottom-4 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4">
          <Link
            href="/keranjang"
            className="flex items-center justify-between rounded-2xl bg-[#F59E0B] px-5 py-3.5 text-sm font-extrabold text-[#0F172A] shadow-lg"
          >
            <span>{totalQty} item</span>
            <span>Lihat Keranjang · {formatRupiah(totalBuyer)}</span>
          </Link>
        </div>
      )}

      {/* Confirmation modal when switching tenant */}
      {pendingReplaceMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-extrabold text-[#0F172A]">
              Kosongkan keranjang?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              Keranjang hanya dapat berisi menu dari satu stan. Tambah menu dari{" "}
              <b>{tenant.name}</b> dan hapus item sebelumnya?
            </p>
            <div className="mt-4 flex gap-2.5">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setPendingReplaceMenu(null)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  const m = pendingReplaceMenu;
                  setPendingReplaceMenu(null);
                  handleAdd(m, true);
                }}
              >
                Ganti Stan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
