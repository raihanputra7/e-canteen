"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Bell, Bike, Check, MapPin, Star, Upload, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  DELIVERY_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  formatRupiah,
  type DeliveryStatus,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/format";
import { NavyHeader } from "@/components/ui/header";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DynamicQrisCard } from "@/components/ui/dynamic-qris-card";
import { Skeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";

interface OrderDetail {
  id: string;
  order_code: string;
  tenant_id: string;
  order_type: "dine_in" | "takeaway" | "delivery";
  table_number: string | null;
  delivery_location: string | null;
  delivery_fee: number;
  courier_id: string | null;
  delivery_status: DeliveryStatus | null;
  delivery_proof_path: string | null;
  subtotal_base_amount: number;
  markup_percent: number;
  markup_amount: number;
  total_amount: number;
  order_status: OrderStatus;
  payment_method: "qris" | "cash" | "wallet";
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  tenants?: { name: string } | { name: string }[] | null;
  order_items?: Array<{
    id: string;
    menu_name: string;
    quantity: number;
    subtotal: number;
    subtotal_buyer: number;
    item_note: string | null;
  }>;
}

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "pending", label: "Menunggu Konfirmasi" },
  { key: "processing", label: "Sedang Disiapkan" },
  { key: "ready", label: "Siap Diambil" },
  { key: "completed", label: "Selesai" },
];

const STATUS_TOAST: Record<OrderStatus, string> = {
  pending: "Pesanan menunggu konfirmasi stan.",
  processing: "Pesanan Anda sedang disiapkan!",
  ready: "Pesanan Anda sudah siap diambil!",
  completed: "Pesanan selesai. Selamat menikmati!",
  cancelled: "Pesanan dibatalkan.",
};

export default function PesananDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [qrisUrl, setQrisUrl] = useState<string | null>(null);
  const [staticQrisPayload, setStaticQrisPayload] = useState<string | null>(null);
  const [kantinPayName, setKantinPayName] = useState("Kantin-Pay Unpam Viktor");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [courierInfo, setCourierInfo] = useState<{
    name: string;
    avgRating: number;
    reviewCount: number;
  } | null>(null);
  const [deliveryProofUrl, setDeliveryProofUrl] = useState<string | null>(null);
  const [hasReviewed, setHasReviewed] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const supabase = createClient();
      await supabase.rpc("auto_cancel_unpaid_orders");
      const [{ data: ord, error }, { data: settings }, { data: reviewRow }] =
        await Promise.all([
          supabase
            .from("orders")
            .select(
              "id, order_code, tenant_id, order_type, table_number, delivery_location, delivery_fee, courier_id, delivery_status, delivery_proof_path, subtotal_base_amount, markup_percent, markup_amount, total_amount, order_status, payment_method, payment_status, payment_proof_path, tenants(name), order_items(id, menu_name, quantity, subtotal, subtotal_buyer, item_note)",
            )
            .eq("id", orderId)
            .single(),
          supabase
            .from("platform_settings")
            .select("kantin_pay_name, kantin_pay_qris_url, static_qris_payload")
            .eq("id", 1)
            .single(),
          supabase
            .from("reviews")
            .select("id")
            .eq("order_id", orderId)
            .maybeSingle(),
        ]);
      setHasReviewed(Boolean(reviewRow));
      if (error) {
        toastNetworkError("Gagal memuat detail pesanan.", loadOrder);
      }
      if (ord) {
        const typedOrd = ord as OrderDetail;
        setOrder(typedOrd);
        if (typedOrd.courier_id) {
          const [{ data: cProf }, { data: cRat }] = await Promise.all([
            supabase
              .from("profiles")
              .select("full_name")
              .eq("id", typedOrd.courier_id)
              .maybeSingle(),
            supabase
              .from("courier_ratings")
              .select("average_rating, review_count")
              .eq("courier_id", typedOrd.courier_id)
              .maybeSingle(),
          ]);
          setCourierInfo({
            name: cProf?.full_name || "Kurir Mahasiswa",
            avgRating: Number(cRat?.average_rating ?? 0),
            reviewCount: Number(cRat?.review_count ?? 0),
          });
        } else {
          setCourierInfo(null);
        }
        if (typedOrd.delivery_proof_path) {
          const { data: signed } = await supabase.storage
            .from("delivery-proofs")
            .createSignedUrl(typedOrd.delivery_proof_path, 300);
          setDeliveryProofUrl(signed?.signedUrl ?? null);
        } else {
          setDeliveryProofUrl(null);
        }
      }
      if (settings) {
        setKantinPayName(settings.kantin_pay_name);
        setQrisUrl(settings.kantin_pay_qris_url);
        setStaticQrisPayload(settings.static_qris_payload ?? null);
      }
    } catch {
      toastNetworkError("Koneksi bermasalah saat memuat detail pesanan.", loadOrder);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();

    if ("Notification" in window && "serviceWorker" in navigator) {
      setPushSupported(true);
      setPushSubscribed(Notification.permission === "granted");
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`order-detail-${orderId}-${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          const updated = payload.new as Partial<OrderDetail>;
          setOrder((prev) => (prev ? { ...prev, ...updated } : prev));
          if (updated.order_status) {
            toast.info(STATUS_TOAST[updated.order_status] ?? "Status pesanan diperbarui.");
          } else if (updated.payment_status === "paid") {
            toast.success("Pembayaran Anda telah dikonfirmasi lunas!");
          } else if (updated.payment_status === "rejected") {
            toast.error("Bukti pembayaran ditolak. Silakan unggah ulang.");
          }
          if (updated.order_status === "ready" && "vibrate" in navigator) {
            navigator.vibrate([200, 100, 200]);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, loadOrder]);

  const handleEnablePush = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        toast.info("Izin notifikasi belum diberikan.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) return;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      setPushSubscribed(true);
      toast.success("Notifikasi pesanan diaktifkan!");
    } catch {
      toast.error("Gagal mengaktifkan notifikasi di perangkat ini.");
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !order) return;
    setUploadError(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      const msg = "Format file harus JPG, PNG, atau WebP.";
      setUploadError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      const msg = "Ukuran file maksimal 3 MB.";
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const uploadFile = await compressImageFile(file);
      const ext = uploadFile.name.split(".").pop() ?? "jpg";
      const path = `${order.id}/proof-${Date.now()}.${ext}`;

      const { error: storageErr } = await supabase.storage
        .from("payment-proofs")
        .upload(path, uploadFile, { upsert: true });

      if (storageErr) {
        setUploadError(storageErr.message);
        toast.error(storageErr.message);
        return;
      }

      const { error: updateErr } = await supabase
        .from("orders")
        .update({
          payment_proof_path: path,
          payment_status: "awaiting_verification",
        })
        .eq("id", order.id);

      if (updateErr) {
        setUploadError(updateErr.message);
        toast.error(updateErr.message);
      } else {
        toast.success("Bukti pembayaran berhasil diunggah!");
        loadOrder();
      }
    } catch {
      const msg = "Koneksi bermasalah saat mengunggah bukti bayar.";
      setUploadError(msg);
      toastNetworkError(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("orders")
        .update({ order_status: "cancelled" })
        .eq("id", order.id);

      if (error) {
        toast.error(error.message);
      } else {
        toast.success(`Pesanan ${order.order_code} berhasil dibatalkan.`);
        setCancelOpen(false);
        loadOrder();
      }
    } catch {
      toastNetworkError("Gagal membatalkan pesanan.", handleCancelOrder);
    } finally {
      setCancelling(false);
    }
  };

  if (!order) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
        <NavyHeader title="Status Pesanan" backHref="/pesanan" />
        <main className="flex flex-col gap-4 px-4 py-4">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </main>
      </div>
    );
  }

  const tenantName = Array.isArray(order.tenants)
    ? order.tenants[0]?.name
    : order.tenants?.name;
  const activeStepIndex = STEPS.findIndex((s) => s.key === order.order_status);
  const canBuyerCancel =
    order.order_status === "pending" &&
    (order.payment_status === "unpaid" || order.payment_status === "rejected");

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-8">
      <NavyHeader title="Status Pesanan" backHref="/pesanan" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Queue Card */}
        <div className="rounded-2xl border-2 border-[#002F63] bg-white p-5 text-center shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Nomor antrean</p>
          <p className="mt-1 text-4xl font-black tracking-tight text-[#002F63]">
            {order.order_code}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {tenantName} ·{" "}
            {order.order_type === "dine_in"
              ? `Dine-in${order.table_number ? ` (${order.table_number})` : ""}`
              : order.order_type === "delivery"
                ? "Antar Kurir"
                : "Takeaway"}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <OrderStatusBadge status={order.order_status} />
            <PaymentStatusBadge status={order.payment_status} />
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#002F63]">
              {PAYMENT_METHOD_LABEL[order.payment_method]}
            </span>
          </div>
        </div>

        {/* Courier Delivery Status Card */}
        {order.order_type === "delivery" && (
          <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#002F63]">
                <Bike className="h-4 w-4 text-[#F59E0B]" />
                <span>Pengantaran Kurir Mahasiswa</span>
              </div>
              {order.delivery_status && (
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-[#002F63]">
                  {DELIVERY_STATUS_LABEL[order.delivery_status]}
                </span>
              )}
            </div>
            <div className="mt-2 flex items-start gap-1.5 text-xs text-[#334155]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#64748B]" />
              <span>{order.delivery_location || "Area Kampus Viktor"}</span>
            </div>
            {courierInfo ? (
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                <span className="font-bold text-[#0F172A]">
                  Kurir: {courierInfo.name}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#F59E0B]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span className="text-[#0F172A]">
                    {courierInfo.avgRating.toFixed(1)}
                  </span>
                  <span className="text-[#64748B]">
                    ({courierInfo.reviewCount})
                  </span>
                </span>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-[#64748B]">
                Menunggu kurir mahasiswa mengambil pesanan Anda...
              </p>
            )}
            {deliveryProofUrl && (
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <p className="mb-1.5 text-[11px] font-bold text-[#334155]">
                  Bukti Foto Pengantaran
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={deliveryProofUrl}
                  alt="Bukti pengantaran kurir"
                  className="max-h-48 w-full rounded-xl border object-cover"
                />
              </div>
            )}
          </div>
        )}

        {/* 4-Stage Stepper */}
        {order.order_status !== "cancelled" && (
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-center">
            {STEPS.map((st, idx) => {
              const done =
                idx < activeStepIndex || order.order_status === "completed";
              const current =
                idx === activeStepIndex && order.order_status !== "completed";
              return (
                <div key={st.key} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? "bg-[#16A34A] text-white"
                        : current
                          ? "bg-[#F59E0B] text-[#0F172A]"
                          : "border-2 border-slate-300 text-slate-400"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : idx + 1}
                  </div>
                  <span
                    className={`text-[10px] leading-tight ${
                      current
                        ? "font-bold text-amber-800"
                        : done
                          ? "font-semibold text-slate-700"
                          : "text-slate-400"
                    }`}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Kantin-Pay Dynamic QRIS Upload */}
        {order.payment_method === "qris" &&
          order.payment_status !== "paid" &&
          order.order_status !== "cancelled" && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-300 bg-[#FFFBEB] p-4 text-center">
              <DynamicQrisCard
                staticPayload={staticQrisPayload}
                fallbackImageUrl={qrisUrl}
                amount={Number(order.total_amount)}
                title={kantinPayName}
              />
              <p className="text-xs text-[#334155]">
                Bayar tepat{" "}
                <b className="text-[#002F63]">
                  {formatRupiah(Number(order.total_amount))}
                </b>{" "}
                lalu unggah bukti pembayaran.
              </p>

              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-3 text-sm font-bold text-[#0F172A] shadow-xs hover:bg-[#D97706]">
                <Upload className="h-4 w-4" />
                <span>
                  {uploading
                    ? "Mengunggah..."
                    : order.payment_proof_path
                      ? "Unggah Ulang Bukti Bayar"
                      : "Unggah Bukti Pembayaran"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleProofUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>

              {uploadError && (
                <p className="text-xs font-semibold text-[#DC2626]">
                  {uploadError}
                </p>
              )}
            </div>
          )}

        {/* Items Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-xs font-bold text-[#0F172A]">
            Rincian Pesanan
          </p>
          <div className="flex flex-col gap-1.5 text-xs">
            {(order.order_items ?? []).map((it) => (
              <div key={it.id} className="flex justify-between">
                <div>
                  <span>
                    {it.quantity}× {it.menu_name}
                  </span>
                  {it.item_note && (
                    <p className="text-[11px] text-[#64748B]">
                      Catatan: {it.item_note}
                    </p>
                  )}
                </div>
                <span className="font-semibold">
                  {formatRupiah(Number(it.subtotal))}
                </span>
              </div>
            ))}
            <div className="mt-1.5 flex justify-between border-t border-slate-100 pt-2 text-[#334155]">
              <span>Metode Pembayaran</span>
              <span className="font-semibold text-[#002F63]">
                {PAYMENT_METHOD_LABEL[order.payment_method]}
              </span>
            </div>
            <div className="flex justify-between text-[#334155]">
              <span>Subtotal Menu</span>
              <span className="font-semibold">
                {formatRupiah(Number(order.subtotal_base_amount))}
              </span>
            </div>
            <div className="flex justify-between text-[#334155]">
              <span>Biaya Layanan Platform ({Number(order.markup_percent)}%)</span>
              <span className="font-semibold">
                {formatRupiah(Number(order.markup_amount))}
              </span>
            </div>
            {Number(order.delivery_fee) > 0 && (
              <div className="flex justify-between text-[#0F172A]">
                <span>Ongkir Kurir Mahasiswa</span>
                <span className="font-semibold">
                  {formatRupiah(Number(order.delivery_fee))}
                </span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#002F63]">
              <span>Total</span>
              <span>{formatRupiah(Number(order.total_amount))}</span>
            </div>
          </div>
        </div>

        {/* Web Push Prompt after order created */}
        {pushSupported && !pushSubscribed && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-3.5">
            <div className="flex items-center gap-2.5">
              <Bell className="h-5 w-5 shrink-0 text-[#002F63]" />
              <p className="text-xs text-[#334155]">
                Aktifkan notifikasi agar langsung tahu saat pesanan siap diambil.
              </p>
            </div>
            <button
              type="button"
              onClick={handleEnablePush}
              className="shrink-0 rounded-lg bg-[#002F63] px-3 py-1.5 text-xs font-bold text-white"
            >
              Aktifkan
            </button>
          </div>
        )}

        {/* Cancel pending order CTA */}
        {canBuyerCancel && (
          <Button
            type="button"
            variant="danger"
            fullWidth
            onClick={() => setCancelOpen(true)}
          >
            <XCircle className="h-4 w-4" />
            Batalkan Pesanan
          </Button>
        )}

        {/* Review CTA */}
        {order.order_status === "completed" &&
          (hasReviewed ? (
            <Button variant="secondary" fullWidth disabled>
              <Check className="h-4 w-4" />
              Anda sudah melakukan rating
            </Button>
          ) : (
            <Link href={`/pesanan/${order.id}/ulasan`} className="block">
              <Button variant="primary" fullWidth>
                Beri Ulasan & Rating
              </Button>
            </Link>
          ))}
      </main>

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan pesanan ini?"
        description={`Pesanan ${order.order_code} akan dibatalkan dan tidak diproses oleh stan.`}
        confirmLabel="Ya, Batalkan"
        variant="danger"
        loading={cancelling}
        onConfirm={handleCancelOrder}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
