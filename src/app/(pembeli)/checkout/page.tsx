"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { calculateItemPricing, calculateOrderTotals } from "@/lib/pricing";
import { useCartStore } from "@/stores/cart";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";
import { toastNetworkError } from "@/lib/toast";

export default function CheckoutPage() {
  const router = useRouter();
  const { showLoading, hideLoading } = useLoadingOverlay();
  const { items, tenantId, clearCart } = useCartStore();

  const [orderType, setOrderType] = useState<"dine_in" | "takeaway" | "delivery">(
    "dine_in",
  );
  const [tableNumber, setTableNumber] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"qris" | "cash">("qris");
  const [markupPercent, setMarkupPercent] = useState(5);
  const [roundingUnit, setRoundingUnit] = useState(100);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    id: string;
    order_code: string;
  } | null>(null);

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
  const deliveryFee = orderType === "delivery" ? 3000 : 0;
  const grandTotal = totals.totalAmount + deliveryFee;

  const handlePlaceOrder = async () => {
    if (!tenantId || items.length === 0) return;
    if (orderType === "delivery" && !deliveryLocation.trim()) {
      const msg = "Lokasi pengantaran wajib diisi untuk Antar Kurir.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    showLoading("Menyiapkan pesananmu", "Sebentar ya, mienya lagi diseduh");

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("create_order", {
        p_tenant_id: tenantId,
        p_items: items.map((i) => ({
          menu_id: i.menuId,
          quantity: i.quantity,
          note: i.note || null,
        })),
        p_order_type: orderType,
        p_table_number: orderType === "dine_in" && tableNumber ? tableNumber : null,
        p_payment_method: paymentMethod,
        p_notes: null,
        p_delivery_location:
          orderType === "delivery" ? deliveryLocation.trim() : null,
      });

      if (error) {
        hideLoading();
        setErrorMsg(error.message);
        toast.error(error.message);
        return;
      }

      const order = data as { id: string; order_code: string };
      hideLoading();
      clearCart();
      setCreatedOrder(order);
      toast.success(`Pesanan ${order.order_code} berhasil dibuat!`);
      setTimeout(() => {
        router.push(`/pesanan/${order.id}`);
      }, 1200);
    } catch {
      hideLoading();
      const msg = "Gagal terhubung ke server saat membuat pesanan.";
      setErrorMsg(msg);
      toastNetworkError(msg, handlePlaceOrder);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
        <p className="text-sm font-semibold text-[#64748B]">Nomor Antrean Anda</p>
        <h1 className="mt-2 text-5xl font-black tracking-tight text-[#002F63]">
          {createdOrder.order_code}
        </h1>
        <p className="mt-3 text-xs text-[#64748B]">
          Mengalihkan ke halaman status dan pembayaran...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Checkout" backHref="/keranjang" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        <div>
          <p className="mb-2 text-xs font-bold text-[#0F172A]">Tipe pesanan</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setOrderType("dine_in")}
              className={`rounded-2xl border p-3 text-left ${
                orderType === "dine_in"
                  ? "border-2 border-[#002F63] bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold text-[#002F63]">Dine-in</p>
              <p className="text-[11px] text-[#64748B]">Di tempat</p>
            </button>
            <button
              type="button"
              onClick={() => setOrderType("takeaway")}
              className={`rounded-2xl border p-3 text-left ${
                orderType === "takeaway"
                  ? "border-2 border-[#002F63] bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold text-[#0F172A]">Takeaway</p>
              <p className="text-[11px] text-[#64748B]">Bungkus</p>
            </button>
            <button
              type="button"
              onClick={() => setOrderType("delivery")}
              className={`rounded-2xl border p-3 text-left ${
                orderType === "delivery"
                  ? "border-2 border-[#002F63] bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold text-[#002F63]">Antar Kurir</p>
              <p className="text-[11px] text-[#16A34A] font-semibold">+Rp3.000</p>
            </button>
          </div>
        </div>

        {orderType === "dine_in" && (
          <Input
            label="Nomor meja (opsional)"
            placeholder="Contoh: Meja 12"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
          />
        )}

        {orderType === "delivery" && (
          <Input
            label="Lokasi pengantaran (Gedung / Lantai / Ruang)"
            placeholder="Contoh: Gedung A Lt. 3 Ruang 304"
            value={deliveryLocation}
            onChange={(e) => setDeliveryLocation(e.target.value)}
            required
          />
        )}

        <div>
          <p className="mb-2 text-xs font-bold text-[#0F172A]">
            Metode pembayaran
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentMethod("qris")}
              className={`rounded-2xl border p-3.5 text-left ${
                paymentMethod === "qris"
                  ? "border-2 border-[#002F63] bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-sm font-bold text-[#002F63]">
                Kantin-Pay (QRIS)
              </p>
              <p className="text-[11px] text-[#64748B]">Unggah bukti bayar</p>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod("cash")}
              className={`rounded-2xl border p-3.5 text-left ${
                paymentMethod === "cash"
                  ? "border-2 border-[#002F63] bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-sm font-bold text-[#0F172A]">Tunai di loket</p>
              <p className="text-[11px] text-[#64748B]">Bayar saat ambil</p>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-xs font-bold text-[#0F172A]">Ringkasan</p>
          <div className="flex flex-col gap-1.5 text-xs">
            {items.map((item) => {
              const p = calculateItemPricing(
                item.basePrice,
                item.quantity,
                markupPercent,
                roundingUnit,
              );
              return (
                <div key={item.menuId} className="flex justify-between">
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-semibold">
                    {formatRupiah(p.subtotalBuyer)}
                  </span>
                </div>
              );
            })}
            {deliveryFee > 0 && (
              <div className="flex justify-between text-[#0F172A]">
                <span>Ongkir Kurir Mahasiswa</span>
                <span className="font-semibold">{formatRupiah(deliveryFee)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#002F63]">
              <span>Total</span>
              <span>{formatRupiah(grandTotal)}</span>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#64748B]">
          Pesanan yang belum dibayar dibatalkan otomatis setelah 15 menit.
        </p>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#DC2626]">
            {errorMsg}
          </div>
        )}

        <div className="mt-auto pb-4">
          <Button
            variant="primary"
            fullWidth
            loading={submitting}
            disabled={items.length === 0}
            onClick={handlePlaceOrder}
          >
            {submitting ? "Membuat pesanan..." : "Buat Pesanan"}
          </Button>
        </div>
      </main>
    </div>
  );
}
