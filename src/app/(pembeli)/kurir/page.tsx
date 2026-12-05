"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bike, CheckCircle2, MapPin, Package, Star } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  DELIVERY_STATUS_LABEL,
  formatRupiah,
  formatTimeJakarta,
  type DeliveryStatus,
  type OrderStatus,
} from "@/lib/format";
import { NavyHeader } from "@/components/ui/header";
import { OrderStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { OrderListSkeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";
import type { CourierRating } from "@/types/database";

interface DeliveryOrderRow {
  id: string;
  order_code: string;
  order_status: OrderStatus;
  delivery_location: string | null;
  delivery_fee: number;
  delivery_status: DeliveryStatus | null;
  courier_id: string | null;
  total_amount: number;
  created_at: string;
  tenants?:
    | { name: string; booths?: { code: string } | { code: string }[] | null }
    | { name: string; booths?: { code: string } | { code: string }[] | null }[]
    | null;
  order_items?: Array<{
    id: string;
    menu_name: string;
    quantity: number;
  }>;
}

export default function PapanKurirPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [rating, setRating] = useState<CourierRating | null>(null);
  const [tab, setTab] = useState<"available" | "mine">("available");
  const [availableOrders, setAvailableOrders] = useState<DeliveryOrderRow[]>([]);
  const [myOrders, setMyOrders] = useState<DeliveryOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionOrderId, setActionOrderId] = useState<string | null>(null);
  const [finishTarget, setFinishTarget] = useState<DeliveryOrderRow | null>(
    null,
  );

  const loadCourierData = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/masuk");
        return;
      }

      const { data: courier } = await supabase
        .from("couriers")
        .select("status, is_available")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!courier || courier.status !== "approved") {
        toast.info("Akun kurir Anda belum terverifikasi admin.");
        router.push("/profil");
        return;
      }

      setUserId(user.id);
      setIsAvailable(courier.is_available);

      const [{ data: rData }, { data: openData }, { data: mineData }] =
        await Promise.all([
          supabase
            .from("courier_ratings")
            .select(
              "courier_id, average_rating, review_count, completed_deliveries",
            )
            .eq("courier_id", user.id)
            .maybeSingle(),
          supabase
            .from("orders")
            .select(
              "id, order_code, order_status, delivery_location, delivery_fee, delivery_status, courier_id, total_amount, created_at, tenants(name, booths!tenants_booth_id_fkey(code)), order_items(id, menu_name, quantity)",
            )
            .eq("order_type", "delivery")
            .is("courier_id", null)
            .in("order_status", ["pending", "processing", "ready"])
            .order("created_at", { ascending: true }),
          supabase
            .from("orders")
            .select(
              "id, order_code, order_status, delivery_location, delivery_fee, delivery_status, courier_id, total_amount, created_at, tenants(name, booths!tenants_booth_id_fkey(code)), order_items(id, menu_name, quantity)",
            )
            .eq("courier_id", user.id)
            .order("created_at", { ascending: false }),
        ]);

      setRating((rData as CourierRating | null) ?? null);
      setAvailableOrders((openData as DeliveryOrderRow[]) ?? []);
      setMyOrders((mineData as DeliveryOrderRow[]) ?? []);
    } catch {
      toastNetworkError("Gagal memuat papan kurir.", loadCourierData);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadCourierData();

    const supabase = createClient();
    const channelName = `courier-board-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          loadCourierData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadCourierData]);

  const toggleAvailable = async () => {
    if (!userId) return;
    const next = !isAvailable;
    setIsAvailable(next);
    const supabase = createClient();
    const { error } = await supabase
      .from("couriers")
      .update({ is_available: next })
      .eq("user_id", userId);
    if (error) {
      setIsAvailable(!next);
      toast.error(error.message);
    } else {
      toast.success(
        next ? "Status kurir aktif (Online)." : "Status kurir nonaktif (Offline).",
      );
    }
  };

  const handleClaim = async (order: DeliveryOrderRow) => {
    setActionOrderId(order.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("claim_delivery_order", {
        p_order_id: order.id,
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(`Pesanan ${order.order_code} berhasil diambil!`);
        setTab("mine");
        loadCourierData();
      }
    } catch {
      toastNetworkError("Gagal mengambil pengantaran.", () =>
        handleClaim(order),
      );
    } finally {
      setActionOrderId(null);
    }
  };

  const handleUpdateDelivery = async (
    orderId: string,
    nextStatus: "picked_up" | "delivering" | "delivered",
  ) => {
    setActionOrderId(orderId);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("update_delivery_status", {
        p_order_id: orderId,
        p_next_status: nextStatus,
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(`Status pengantaran: ${DELIVERY_STATUS_LABEL[nextStatus]}`);
        setFinishTarget(null);
        loadCourierData();
      }
    } catch {
      toastNetworkError("Gagal memperbarui status pengantaran.", () =>
        handleUpdateDelivery(orderId, nextStatus),
      );
    } finally {
      setActionOrderId(null);
    }
  };

  const shownOrders = tab === "available" ? availableOrders : myOrders;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-8">
      <NavyHeader title="Papan Kurir Mahasiswa" backHref="/profil" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Courier Status & Rating Summary */}
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
              <span className="text-base font-black text-[#0F172A]">
                {Number(rating?.average_rating ?? 0).toFixed(1)}
              </span>
              <span className="text-xs text-[#64748B]">
                ({rating?.review_count ?? 0} ulasan)
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {rating?.completed_deliveries ?? 0} pengantaran selesai
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAvailable}
            onClick={toggleAvailable}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
              isAvailable
                ? "bg-green-100 text-[#16A34A]"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            <Bike className="h-4 w-4" />
            <span>{isAvailable ? "Online" : "Offline"}</span>
          </button>
        </section>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("available")}
            className={`rounded-xl py-2.5 text-xs font-bold transition ${
              tab === "available"
                ? "bg-[#002F63] text-white"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            Pesanan Tersedia ({availableOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("mine")}
            className={`rounded-xl py-2.5 text-xs font-bold transition ${
              tab === "mine"
                ? "bg-[#002F63] text-white"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            Pengantaran Saya ({myOrders.length})
          </button>
        </div>

        {loading ? (
          <OrderListSkeleton />
        ) : shownOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-[#64748B]">
            {tab === "available"
              ? "Belum ada pesanan Antar Kurir yang tersedia saat ini."
              : "Anda belum mengambil pesanan pengantaran."}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {shownOrders.map((o) => {
              const tRaw = Array.isArray(o.tenants) ? o.tenants[0] : o.tenants;
              const bRaw = tRaw?.booths
                ? Array.isArray(tRaw.booths)
                  ? tRaw.booths[0]
                  : tRaw.booths
                : null;
              const busy = actionOrderId === o.id;

              return (
                <div
                  key={o.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-black text-[#002F63]">
                        {o.order_code}
                      </p>
                      <p className="text-xs font-semibold text-[#64748B]">
                        {tRaw?.name ?? "Stan"} {bRaw?.code ? `· Kios ${bRaw.code}` : ""} ·{" "}
                        {formatTimeJakarta(o.created_at)}
                      </p>
                    </div>
                    <OrderStatusBadge status={o.order_status} />
                  </div>

                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-[#0F172A]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                    <div>
                      <p className="font-bold">Lokasi Antar:</p>
                      <p>{o.delivery_location || "Area Kampus Viktor"}</p>
                    </div>
                  </div>

                  <ul className="space-y-0.5 text-xs text-[#334155]">
                    {(o.order_items ?? []).map((it) => (
                      <li key={it.id} className="flex items-center gap-1.5">
                        <Package className="h-3 w-3 text-[#64748B]" />
                        <span>
                          <b>{it.quantity}×</b> {it.menu_name}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                    <span className="text-[#64748B]">
                      Ongkir:{" "}
                      <b className="text-[#16A34A]">
                        {formatRupiah(Number(o.delivery_fee || 3000))}
                      </b>
                    </span>
                    {o.delivery_status && (
                      <span className="font-bold text-[#002F63]">
                        {DELIVERY_STATUS_LABEL[o.delivery_status]}
                      </span>
                    )}
                  </div>

                  {tab === "available" ? (
                    <Button
                      type="button"
                      variant="primary"
                      fullWidth
                      loading={busy}
                      disabled={!isAvailable}
                      onClick={() => handleClaim(o)}
                    >
                      {isAvailable ? "Ambil Pengantaran" : "Aktifkan Status Online"}
                    </Button>
                  ) : o.order_status === "cancelled" ||
                    o.delivery_status === "delivered" ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl bg-green-50 py-2 text-xs font-bold text-[#16A34A]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {o.order_status === "cancelled"
                          ? "Pesanan Dibatalkan"
                          : "Pengantaran Selesai"}
                      </span>
                    </div>
                  ) : o.delivery_status === "waiting_courier" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      fullWidth
                      loading={busy}
                      onClick={() => handleUpdateDelivery(o.id, "picked_up")}
                    >
                      Sudah Diambil dari Stan
                    </Button>
                  ) : o.delivery_status === "picked_up" ? (
                    <Button
                      type="button"
                      variant="primary"
                      fullWidth
                      loading={busy}
                      onClick={() => handleUpdateDelivery(o.id, "delivering")}
                    >
                      Sedang Mengantar ke Pembeli
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      fullWidth
                      className="bg-[#16A34A] hover:bg-green-700"
                      loading={busy}
                      onClick={() => setFinishTarget(o)}
                    >
                      Tandai Sudah Diterima
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(finishTarget)}
        title="Selesaikan pengantaran?"
        description={
          finishTarget
            ? `Pastikan pesanan ${finishTarget.order_code} sudah diterima langsung oleh pembeli.`
            : ""
        }
        confirmLabel="Ya, Sudah Diterima"
        variant="primary"
        loading={Boolean(finishTarget && actionOrderId === finishTarget.id)}
        onConfirm={() => {
          if (finishTarget) handleUpdateDelivery(finishTarget.id, "delivered");
        }}
        onCancel={() => setFinishTarget(null)}
      />
    </div>
  );
}
