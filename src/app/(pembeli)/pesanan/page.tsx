"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  PAYMENT_METHOD_LABEL,
  formatDateTimeJakarta,
  formatRupiah,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/format";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { OrderStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { OrderListSkeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";

interface OrderListRow {
  id: string;
  order_code: string;
  total_amount: number;
  order_status: OrderStatus;
  payment_method: PaymentMethod;
  created_at: string;
  tenants?: { name: string } | { name: string }[] | null;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Menunggu konfirmasi",
  processing: "Sedang disiapkan",
  ready: "Siap diambil!",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export default function PesananPage() {
  const [orders, setOrders] = useState<OrderListRow[]>([]);
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const [loading, setLoading] = useState(true);
  const [reconnecting, setReconnecting] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, order_code, total_amount, order_status, payment_method, created_at, tenants(name)",
        )
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false });
      if (error) {
        toastNetworkError("Gagal memuat daftar pesanan.", loadOrders);
        return user.id;
      }
      setOrders((data as OrderListRow[]) ?? []);
      return user.id;
    } catch {
      toastNetworkError("Koneksi bermasalah saat memuat pesanan.", loadOrders);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let uid = "";

    loadOrders().then((resolvedUid) => {
      if (resolvedUid) uid = resolvedUid;
    });

    const channelName = `buyer-orders-list-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          const row = payload.new as {
            buyer_id?: string;
            order_code?: string;
            order_status?: OrderStatus;
          };
          if (!uid || row.buyer_id === uid) {
            if (payload.eventType === "UPDATE" && row.order_code && row.order_status) {
              toast.info(
                `Pesanan ${row.order_code}: ${STATUS_LABEL[row.order_status] ?? row.order_status}`,
              );
            }
            loadOrders();
          }
        },
      )
      .subscribe((status) => {
        setReconnecting(status === "CHANNEL_ERROR" || status === "TIMED_OUT");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  useEffect(() => {
    if (!reconnecting) return;
    const interval = setInterval(() => {
      loadOrders();
    }, 10_000);
    return () => clearInterval(interval);
  }, [reconnecting, loadOrders]);

  const filtered = orders.filter((o) => {
    if (filter === "active") {
      return ["pending", "processing", "ready"].includes(o.order_status);
    }
    if (filter === "done") {
      return ["completed", "cancelled"].includes(o.order_status);
    }
    return true;
  });

  return (
    <div className="pb-floating-nav mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Riwayat Pesanan" />

      <main className="flex flex-1 flex-col gap-3.5 px-4 py-4">
        {reconnecting && (
          <div className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900">
            Menyambungkan ulang...
          </div>
        )}

        <div className="flex gap-2">
          {[
            { key: "all", label: "Semua" },
            { key: "active", label: "Aktif" },
            { key: "done", label: "Selesai" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as "all" | "active" | "done")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                filter === tab.key
                  ? "bg-[#002F63] text-white"
                  : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <OrderListSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" />}
            title="Belum ada pesanan"
            description="Pesanan yang Anda buat akan muncul di sini."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((o) => {
              const tName = Array.isArray(o.tenants)
                ? o.tenants[0]?.name
                : o.tenants?.name;
              return (
                <Link
                  key={o.id}
                  href={`/pesanan/${o.id}`}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#002F63]"
                >
                  <div>
                    <p className="text-base font-extrabold text-[#002F63]">
                      {o.order_code}
                    </p>
                    <p className="text-xs font-medium text-[#64748B]">
                      {tName ?? "Stan Kantin"} ·{" "}
                      {PAYMENT_METHOD_LABEL[o.payment_method]}
                    </p>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      {formatDateTimeJakarta(o.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <OrderStatusBadge status={o.order_status} />
                    <span className="text-sm font-extrabold text-[#0F172A]">
                      {formatRupiah(Number(o.total_amount))}
                    </span>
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
