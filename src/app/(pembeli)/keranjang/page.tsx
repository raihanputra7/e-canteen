"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { calculateOrderTotals } from "@/lib/pricing";
import { useCartStore } from "@/stores/cart";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function KeranjangPage() {
  const { items, tenantName, updateQuantity, updateNote, removeItem } =
    useCartStore();
  const [markupPercent, setMarkupPercent] = useState(5);
  const [roundingUnit, setRoundingUnit] = useState(100);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("platform_settings")
      .select("markup_percent, rounding_unit")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (data) {
          setMarkupPercent(Number(data.markup_percent));
          setRoundingUnit(Number(data.rounding_unit));
        }
      });
  }, []);

  const totals = calculateOrderTotals(items, markupPercent, roundingUnit);
  const totalPortions = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="pb-floating-nav mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Keranjang" />

      <main className="flex flex-1 flex-col gap-3.5 px-4 py-4">
        {items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="Keranjang masih kosong"
            description="Pilih stan favorit Anda dan tambahkan menu terlebih dahulu."
            action={
              <Link href="/beranda">
                <Button variant="primary">Cari Menu</Button>
              </Link>
            }
          />
        ) : (
          <>
            <p className="text-xs font-bold text-[#64748B]">{tenantName}</p>

            <div className="flex flex-col gap-3">
              {items.map((item) => (
                <div
                  key={item.menuId}
                  className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-[#0F172A]">
                        {item.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#64748B]">
                        {formatRupiah(item.basePrice)} / porsi
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.menuId, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#002F63] text-[#002F63]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center text-sm font-extrabold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.menuId, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#002F63] text-[#002F63]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.name}`}
                        onClick={() => removeItem(item.menuId)}
                        className="ml-1 text-slate-400 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={item.note}
                    onChange={(e) => updateNote(item.menuId, e.target.value)}
                    placeholder="Catatan khusus (mis. pedas sedang)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#002F63] focus:bg-white focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="mt-auto flex flex-col gap-3 border-t border-slate-200 pt-4">
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between text-[#334155]">
                  <span>Subtotal Menu ({totalPortions} porsi)</span>
                  <span className="font-semibold">
                    {formatRupiah(totals.subtotalBaseAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#334155]">
                  <span>Biaya Layanan Platform ({markupPercent}%)</span>
                  <span className="font-semibold">
                    {formatRupiah(totals.markupAmount)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
                  <span className="font-bold text-[#0F172A]">Estimasi Total</span>
                  <span className="text-base font-extrabold text-[#002F63]">
                    {formatRupiah(totals.totalAmount)}
                  </span>
                </div>
              </div>
              <Link href="/checkout" className="block">
                <Button variant="primary" fullWidth>
                  Checkout
                </Button>
              </Link>
            </div>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
