"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Eye, Star, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  approveCourierAction,
  getCourierKtmSignedUrlAction,
  rejectCourierAction,
} from "@/app/(admin)/admin/kurir/actions";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";
import type { CourierRating, CourierStatus } from "@/types/database";

interface AdminCourierRow {
  id: string;
  user_id: string;
  nim: string;
  kelas: string;
  prodi: string;
  ktm_path: string;
  status: CourierStatus;
  rejection_reason: string | null;
  created_at: string;
  profiles?:
    | { full_name: string; phone_number: string | null }
    | { full_name: string; phone_number: string | null }[]
    | null;
}

export default function AdminKurirPage() {
  const [tab, setTab] = useState<CourierStatus>("pending");
  const [couriers, setCouriers] = useState<AdminCourierRow[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, CourierRating>>({});
  const [loading, setLoading] = useState(true);

  const [ktmPreviewCourier, setKtmPreviewCourier] =
    useState<AdminCourierRow | null>(null);
  const [ktmSignedUrl, setKtmSignedUrl] = useState<string | null>(null);
  const [ktmLoading, setKtmLoading] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: "approve" | "reject";
    courier: AdminCourierRow;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadCouriers = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const [{ data: cData, error: cErr }, { data: rData }] = await Promise.all([
        supabase
          .from("couriers")
          .select(
            "id, user_id, nim, kelas, prodi, ktm_path, status, rejection_reason, created_at, profiles!couriers_user_id_fkey(full_name, phone_number)",
          )
          .eq("status", tab)
          .order("created_at", { ascending: tab === "pending" }),
        supabase
          .from("courier_ratings")
          .select("courier_id, average_rating, review_count, completed_deliveries"),
      ]);

      if (cErr) {
        toast.error(`Gagal memuat data kurir: ${cErr.message}`);
      } else {
        setCouriers((cData as AdminCourierRow[]) ?? []);
      }

      const map: Record<string, CourierRating> = {};
      for (const r of (rData as CourierRating[] | null) ?? []) {
        map[r.courier_id] = r;
      }
      setRatingsMap(map);
    } catch {
      toastNetworkError("Gagal memuat daftar kurir.", loadCouriers);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadCouriers();
  }, [loadCouriers]);

  const openKtmModal = async (c: AdminCourierRow) => {
    setKtmPreviewCourier(c);
    setKtmSignedUrl(null);
    setKtmLoading(true);
    try {
      const res = await getCourierKtmSignedUrlAction(c.ktm_path);
      if (res.error) {
        toast.error(res.error);
      } else {
        setKtmSignedUrl(res.signedUrl ?? null);
      }
    } catch {
      toastNetworkError("Gagal memuat foto KTM.");
    } finally {
      setKtmLoading(false);
    }
  };

  const handleDecision = async () => {
    if (!confirmAction) return;
    setSubmitting(true);
    try {
      if (confirmAction.type === "approve") {
        const res = await approveCourierAction(confirmAction.courier.id);
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success("KTM valid! Kurir berhasil dikonfirmasi.");
          setConfirmAction(null);
          setKtmPreviewCourier(null);
          loadCouriers();
        }
      } else {
        const res = await rejectCourierAction({
          courierId: confirmAction.courier.id,
          reason: rejectReason,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success("Pengajuan kurir ditolak.");
          setRejectReason("");
          setConfirmAction(null);
          setKtmPreviewCourier(null);
          loadCouriers();
        }
      }
    } catch {
      toastNetworkError("Gagal memproses validasi kurir.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Validasi Kurir Mahasiswa (KTM)
      </h1>

      <div className="mb-4 flex gap-2">
        {[
          { key: "pending", label: "Menunggu" },
          { key: "approved", label: "Terverifikasi" },
          { key: "rejected", label: "Ditolak" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as CourierStatus)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              tab === t.key
                ? "bg-[#002F63] text-white"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : couriers.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-[#64748B]">
          Tidak ada pendaftar kurir pada kategori ini.
        </p>
      ) : (
        <div className="space-y-3">
          {couriers.map((c) => {
            const prof = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
            const r = ratingsMap[c.user_id];
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#0F172A]">
                      {prof?.full_name || "Mahasiswa"}
                    </span>
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-[#002F63]">
                      NIM {c.nim}
                    </span>
                    {c.status === "approved" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        {Number(r?.average_rating ?? 0).toFixed(1)} (
                        {r?.review_count ?? 0} ulasan ·{" "}
                        {r?.completed_deliveries ?? 0} antar)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Kelas {c.kelas} · {c.prodi} · WA {prof?.phone_number || "—"}
                  </p>
                  {c.status === "rejected" && c.rejection_reason && (
                    <p className="text-xs font-semibold text-[#DC2626]">
                      Alasan: {c.rejection_reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[40px] px-3 py-2 text-xs"
                    onClick={() => openKtmModal(c)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Cek KTM
                  </Button>

                  {c.status !== "approved" && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-[40px] bg-[#16A34A] px-3 py-2 text-xs hover:bg-green-700"
                      onClick={() =>
                        setConfirmAction({ type: "approve", courier: c })
                      }
                    >
                      <Check className="h-3.5 w-3.5" />
                      Setujui
                    </Button>
                  )}

                  {c.status !== "rejected" && (
                    <Button
                      type="button"
                      variant="danger"
                      className="min-h-[40px] px-3 py-2 text-xs"
                      onClick={() => {
                        setRejectReason("");
                        setConfirmAction({ type: "reject", courier: c });
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      Tolak
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* KTM Preview Modal */}
      {ktmPreviewCourier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setKtmPreviewCourier(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-[#002F63]">
              Validasi Foto KTM · NIM {ktmPreviewCourier.nim}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Kelas {ktmPreviewCourier.kelas} · {ktmPreviewCourier.prodi}
            </p>
            <div className="my-4 flex min-h-[220px] items-center justify-center rounded-xl border bg-slate-50 p-2">
              {ktmLoading ? (
                <p className="text-xs text-[#64748B]">Memuat foto KTM...</p>
              ) : ktmSignedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ktmSignedUrl}
                  alt="Foto KTM Mahasiswa"
                  className="max-h-72 rounded-lg object-contain"
                />
              ) : (
                <p className="text-xs text-[#DC2626]">Foto KTM tidak tersedia.</p>
              )}
            </div>

            {ktmPreviewCourier.status !== "approved" && (
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setRejectReason("");
                    setConfirmAction({
                      type: "reject",
                      courier: ktmPreviewCourier,
                    });
                  }}
                >
                  <X className="h-4 w-4" />
                  Tolak
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="bg-[#16A34A] hover:bg-green-700"
                  onClick={() =>
                    setConfirmAction({
                      type: "approve",
                      courier: ktmPreviewCourier,
                    })
                  }
                >
                  <Check className="h-4 w-4" />
                  KTM Valid (Setujui)
                </Button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setKtmPreviewCourier(null)}
              className="mt-3 w-full text-center text-xs font-bold text-[#64748B]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === "approve"
            ? "Konfirmasi validasi kurir?"
            : "Tolak pengajuan kurir?"
        }
        description={
          confirmAction?.type === "approve"
            ? `Konfirmasi bahwa KTM NIM ${confirmAction.courier.nim} valid dan aktifkan akses kurir mahasiswa?`
            : `Tolak pengajuan kurir mahasiswa NIM ${confirmAction?.courier.nim}?`
        }
        confirmLabel={
          confirmAction?.type === "approve" ? "Ya, Konfirmasi Valid" : "Ya, Tolak"
        }
        variant={confirmAction?.type === "approve" ? "primary" : "danger"}
        loading={submitting}
        onConfirm={handleDecision}
        onCancel={() => setConfirmAction(null)}
      >
        {confirmAction?.type === "reject" && (
          <Input
            label="Alasan penolakan (opsional)"
            placeholder="Contoh: Foto KTM buram / NIM tidak sesuai"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        )}
      </ConfirmDialog>
    </AdminShell>
  );
}
