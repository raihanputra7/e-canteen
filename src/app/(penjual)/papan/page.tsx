"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, Eye, Check, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  DELIVERY_STATUS_LABEL,
  formatRupiah,
  formatTimeJakarta,
  type DeliveryStatus,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { KanbanBoardSkeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";

interface BoardOrder {
  id: string;
  order_code: string;
  order_type: "dine_in" | "takeaway" | "delivery";
  table_number: string | null;
  delivery_location: string | null;
  delivery_status: DeliveryStatus | null;
  subtotal_base_amount: number;
  total_amount: number;
  order_status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  created_at: string;
  order_items?: Array<{
    id: string;
    menu_name: string;
    quantity: number;
    item_note: string | null;
  }>;
}

const ORDER_STATUS_TOAST: Record<OrderStatus, string> = {
  pending: "Pesanan dikembalikan ke antrean.",
  processing: "Pesanan diterima dan mulai diproses.",
  ready: "Pesanan ditandai siap diambil!",
  completed: "Pesanan selesai.",
  cancelled: "Pesanan ditolak.",
};

export default function PapanPenjualPage() {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState("Memuat...");
  const [boothCode, setBoothCode] = useState("—");
  const [orders, setOrders] = useState<BoardOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);
  const [selectedProofOrder, setSelectedProofOrder] = useState<BoardOrder | null>(
    null,
  );
  const [signedProofUrl, setSignedProofUrl] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BoardOrder | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const playBeep = useCallback(() => {
    if (!soundEnabledRef.current) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      osc.frequency.value = 880;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore audio errors
    }
  }, []);

  const loadBoard = useCallback(async (tid: string) => {
    try {
      const supabase = createClient();
      await supabase.rpc("auto_cancel_unpaid_orders");
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, order_code, order_type, table_number, delivery_location, delivery_status, subtotal_base_amount, total_amount, order_status, payment_method, payment_status, payment_proof_path, created_at, order_items(id, menu_name, quantity, item_note)",
        )
        .eq("tenant_id", tid)
        .in("order_status", ["pending", "processing", "ready"])
        .order("created_at", { ascending: true });
      if (error) {
        toastNetworkError("Gagal memuat pesanan masuk.", () => loadBoard(tid));
      } else {
        setOrders((data as BoardOrder[]) ?? []);
      }
    } catch {
      toastNetworkError("Koneksi bermasalah saat memuat papan pesanan.", () =>
        loadBoard(tid),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let tid = "";
    let cancelled = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (cancelled) return;
      if (!user) {
        setLoading(false);
        return;
      }
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, booths!tenants_booth_id_fkey(code)")
        .eq("owner_id", user.id)
        .single();
      if (cancelled) return;
      if (!tenant) {
        setLoading(false);
        return;
      }
      tid = tenant.id;
      setTenantId(tenant.id);
      setTenantName(tenant.name);
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");
      loadBoard(tenant.id);

      const channelName = `tenant-board-${tenant.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      activeChannel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "orders",
            filter: `tenant_id=eq.${tenant.id}`,
          },
          (payload) => {
            if (payload.eventType === "INSERT") {
              playBeep();
              const newRow = payload.new as { order_code?: string };
              toast.info(
                `Pesanan baru masuk${newRow.order_code ? `: ${newRow.order_code}` : "!"}`,
              );
            }
            loadBoard(tid);
          },
        )
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
    };
  }, [loadBoard, playBeep]);

  const hasPendingUnpaid = orders.some(
    (o) => o.order_status === "pending" && o.payment_status === "unpaid",
  );

  useEffect(() => {
    if (!hasPendingUnpaid) return;
    setNowMs(Date.now());
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [hasPendingUnpaid]);

  useEffect(() => {
    if (!tenantId || !hasPendingUnpaid) return;
    const unpaidPending = orders.filter(
      (o) => o.order_status === "pending" && o.payment_status === "unpaid",
    );
    const earliestDeadline = Math.min(
      ...unpaidPending.map(
        (o) => new Date(o.created_at).getTime() + 5 * 60 * 1000 + 1500,
      ),
    );
    const delayMs = Math.max(2000, earliestDeadline - Date.now());
    const expiryTimer = setTimeout(() => {
      loadBoard(tenantId);
    }, delayMs);
    const poll = setInterval(() => {
      loadBoard(tenantId);
    }, 15_000);

    return () => {
      clearTimeout(expiryTimer);
      clearInterval(poll);
    };
  }, [tenantId, orders, hasPendingUnpaid, loadBoard]);

  const updateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("orders")
        .update({ order_status: nextStatus })
        .eq("id", orderId);

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(ORDER_STATUS_TOAST[nextStatus]);

      if (nextStatus === "ready") {
        fetch("/api/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        }).catch(() => {});
      }
      if (tenantId) loadBoard(tenantId);
    } catch {
      toastNetworkError("Gagal memperbarui status pesanan.", () =>
        updateOrderStatus(orderId, nextStatus),
      );
    }
  };

  const confirmRejectOrder = async () => {
    if (!rejectTarget) return;
    setRejecting(true);
    await updateOrderStatus(rejectTarget.id, "cancelled");
    setRejecting(false);
    setRejectTarget(null);
  };

  const updatePaymentStatus = async (
    orderId: string,
    nextPayment: PaymentStatus,
  ) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("orders")
        .update({ payment_status: nextPayment })
        .eq("id", orderId);

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        nextPayment === "paid"
          ? "Pembayaran ditandai lunas."
          : "Bukti pembayaran ditolak.",
      );
      setSelectedProofOrder(null);
      setSignedProofUrl(null);
      if (tenantId) loadBoard(tenantId);
    } catch {
      toastNetworkError("Gagal memperbarui status pembayaran.", () =>
        updatePaymentStatus(orderId, nextPayment),
      );
    }
  };

  const openProofModal = async (order: BoardOrder) => {
    setSelectedProofOrder(order);
    setSignedProofUrl(null);
    if (order.payment_proof_path) {
      const supabase = createClient();
      const { data } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(order.payment_proof_path, 300);
      setSignedProofUrl(data?.signedUrl ?? null);
    }
  };

  const columns: Array<{
    key: OrderStatus;
    title: string;
    badgeColor: string;
  }> = [
    { key: "pending", title: "Pesanan Masuk", badgeColor: "bg-blue-100 text-blue-800" },
    { key: "processing", title: "Diproses", badgeColor: "bg-amber-100 text-amber-800" },
    { key: "ready", title: "Siap Ambil", badgeColor: "bg-green-100 text-green-800" },
  ];

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#0F172A]">
          Papan Pesanan (Kitchen Display)
        </h1>
        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
            soundEnabled
              ? "border-green-300 bg-green-50 text-green-800"
              : "border-slate-300 bg-white text-slate-700"
          }`}
        >
          <Volume2 className="h-4 w-4" />
          {soundEnabled ? "Suara Aktif" : "Aktifkan Suara"}
        </button>
      </div>

      {loading ? (
        <KanbanBoardSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {columns.map((col) => {
            const colOrders = orders.filter((o) => o.order_status === col.key);
            return (
              <section
                key={col.key}
                className="flex flex-col gap-3 rounded-2xl bg-slate-200/70 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#0F172A]">
                    {col.title}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${col.badgeColor}`}
                  >
                    {colOrders.length}
                  </span>
                </div>

                {colOrders.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Belum ada pesanan
                  </p>
                ) : (
                  colOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-base font-black text-[#002F63]">
                            {order.order_code}
                          </span>
                          <span className="ml-2 text-[11px] font-semibold text-[#64748B]">
                            {order.order_type === "dine_in"
                              ? "Dine-in"
                              : order.order_type === "delivery"
                                ? "Antar Kurir"
                                : "Takeaway"}{" "}
                            · {formatTimeJakarta(order.created_at)}
                          </span>
                        </div>
                        <PaymentStatusBadge status={order.payment_status} />
                      </div>

                      {order.order_type === "delivery" && order.delivery_location && (
                        <p className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                          Antar ke: {order.delivery_location}
                        </p>
                      )}

                      {order.order_status === "pending" &&
                        order.payment_status === "unpaid" &&
                        (() => {
                          const remainingSec = Math.max(
                            0,
                            Math.ceil(
                              (new Date(order.created_at).getTime() +
                                5 * 60 * 1000 -
                                nowMs) /
                                1000,
                            ),
                          );
                          const mm = String(
                            Math.floor(remainingSec / 60),
                          ).padStart(2, "0");
                          const ss = String(remainingSec % 60).padStart(2, "0");
                          return (
                            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#DC2626]">
                              <Clock className="h-3 w-3" />
                              <span>
                                Batas bayar {mm}:{ss}
                              </span>
                            </div>
                          );
                        })()}

                      <ul className="space-y-1 text-xs text-[#334155]">
                        {(order.order_items ?? []).map((it) => (
                          <li key={it.id}>
                            <b>{it.quantity}×</b> {it.menu_name}
                            {it.item_note && (
                              <span className="text-[#64748B]">
                                {" "}
                                ({it.item_note})
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                        <span className="text-[#64748B]">
                          Hak Stan:{" "}
                          <b className="text-[#0F172A]">
                            {formatRupiah(Number(order.subtotal_base_amount))}
                          </b>
                        </span>
                        {order.payment_method === "qris" &&
                        order.payment_proof_path ? (
                          <button
                            type="button"
                            onClick={() => openProofModal(order)}
                            className="inline-flex items-center gap-1 font-bold text-[#002F63] hover:underline"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Cek Bukti
                          </button>
                        ) : order.payment_method === "cash" &&
                          order.payment_status !== "paid" ? (
                          <button
                            type="button"
                            onClick={() => updatePaymentStatus(order.id, "paid")}
                            className="font-bold text-[#16A34A] hover:underline"
                          >
                            Tandai Lunas
                          </button>
                        ) : null}
                      </div>

                      {col.key === "pending" && (
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(order.id, "processing")
                            }
                            className="col-span-2 min-h-[48px] rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-green-700"
                          >
                            Terima Pesanan
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(order)}
                            className="min-h-[48px] rounded-xl border border-red-300 bg-red-50 px-2 py-2 text-xs font-bold text-[#DC2626] transition hover:bg-red-100"
                          >
                            Tolak
                          </button>
                        </div>
                      )}

                      {col.key === "processing" && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, "ready")}
                          className="min-h-[48px] w-full rounded-xl bg-[#F59E0B] px-3 py-2 text-xs font-extrabold text-[#0F172A] transition hover:bg-[#D97706]"
                        >
                          Pesanan Siap
                        </button>
                      )}

                      {col.key === "ready" &&
                        (() => {
                          const waitingCourierDelivery =
                            order.order_type === "delivery" &&
                            order.delivery_status !== "delivered";
                          if (waitingCourierDelivery) {
                            return (
                              <div className="flex flex-col gap-1.5">
                                <button
                                  type="button"
                                  disabled
                                  className="min-h-[48px] w-full cursor-not-allowed rounded-xl bg-slate-200 px-3 py-2 text-xs font-extrabold text-slate-500"
                                >
                                  {order.delivery_status
                                    ? DELIVERY_STATUS_LABEL[
                                        order.delivery_status
                                      ]
                                    : "Menunggu Kurir"}
                                </button>
                                <p className="text-center text-[11px] text-[#64748B]">
                                  Pesanan selesai otomatis setelah kurir
                                  menyelesaikan pengantaran.
                                </p>
                              </div>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                updateOrderStatus(order.id, "completed")
                              }
                              className="min-h-[48px] w-full rounded-xl bg-[#002F63] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#00224A]"
                            >
                              Tandai Selesai
                            </button>
                          );
                        })()}
                    </div>
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Proof Verification Modal */}
      {selectedProofOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-extrabold text-[#002F63]">
              Verifikasi Kantin-Pay · {selectedProofOrder.order_code}
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Total dibayar pembeli:{" "}
              <b>{formatRupiah(Number(selectedProofOrder.total_amount))}</b>
            </p>
            <div className="my-4 flex min-h-[220px] items-center justify-center rounded-xl border bg-slate-50 p-2">
              {signedProofUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signedProofUrl}
                  alt="Bukti pembayaran QRIS"
                  className="max-h-64 rounded-lg object-contain"
                />
              ) : (
                <p className="text-xs text-[#64748B]">Memuat bukti bayar...</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="danger"
                onClick={() =>
                  updatePaymentStatus(selectedProofOrder.id, "rejected")
                }
              >
                <X className="h-4 w-4" />
                Tolak
              </Button>
              <Button
                variant="secondary"
                className="bg-[#16A34A] hover:bg-green-700"
                onClick={() =>
                  updatePaymentStatus(selectedProofOrder.id, "paid")
                }
              >
                <Check className="h-4 w-4" />
                Setujui (Lunas)
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProofOrder(null)}
              className="mt-3 w-full text-center text-xs font-bold text-[#64748B]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Confirm Reject Order */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Tolak pesanan ini?"
        description={
          rejectTarget
            ? `Pesanan ${rejectTarget.order_code} akan dibatalkan dan pembeli akan menerima pemberitahuan.`
            : ""
        }
        confirmLabel="Ya, Tolak"
        variant="danger"
        loading={rejecting}
        onConfirm={confirmRejectOrder}
        onCancel={() => setRejectTarget(null)}
      />
    </TenantShell>
  );
}
