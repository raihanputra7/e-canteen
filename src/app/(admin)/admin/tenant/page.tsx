"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  approveTenantAction,
  onboardTenantAction,
  rejectTenantAction,
} from "@/app/(admin)/admin/tenant/actions";
import { AdminShell } from "@/components/admin/admin-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";

interface TenantRow {
  id: string;
  name: string;
  is_open: boolean;
  booths?: { code: string } | { code: string }[] | null;
}

interface BoothOption {
  id: string;
  code: string;
  floor: number;
}

interface PendingTenantProfile {
  id: string;
  full_name: string;
  phone_number: string | null;
  requested_tenant_name: string | null;
  created_at: string;
}

export default function AdminTenantPage() {
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [emptyBooths, setEmptyBooths] = useState<BoothOption[]>([]);
  const [pendingTenants, setPendingTenants] = useState<PendingTenantProfile[]>(
    [],
  );
  const [selectedPendingBooth, setSelectedPendingBooth] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);

  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [boothId, setBoothId] = useState("");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmDecision, setConfirmDecision] = useState<{
    type: "approve" | "reject";
    profile: PendingTenantProfile;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient();
      const [
        { data: tData, error: tErr },
        { data: bData, error: bErr },
        { data: pData, error: pErr },
      ] = await Promise.all([
        supabase
          .from("tenants")
          .select("id, name, is_open, booths!tenants_booth_id_fkey(code)")
          .order("name"),
        supabase
          .from("booths")
          .select("id, code, floor")
          .is("tenant_id", null)
          .order("code"),
        supabase
          .from("profiles")
          .select(
            "id, full_name, phone_number, requested_tenant_name, created_at",
          )
          .eq("role", "tenant")
          .eq("tenant_approval_status", "pending")
          .order("created_at", { ascending: true }),
      ]);

      if (tErr) {
        toast.error(`Gagal memuat tabel tenant: ${tErr.message}`);
      } else {
        setTenants((tData as TenantRow[]) ?? []);
      }

      if (bErr) {
        toast.error(`Gagal memuat daftar stan: ${bErr.message}`);
      } else {
        const booths = (bData as BoothOption[]) ?? [];
        setEmptyBooths(booths);
        setBoothId((prev) => prev || booths[0]?.id || "");
      }

      if (pErr) {
        // Fallback if migration 0005 has not been applied yet
        setPendingTenants([]);
      } else {
        setPendingTenants((pData as PendingTenantProfile[]) ?? []);
      }

      setLoading(false);
    } catch {
      setLoading(false);
      toastNetworkError("Gagal memuat daftar tenant.", loadData);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await onboardTenantAction({
        ownerName,
        ownerEmail,
        initialPassword,
        tenantName,
        boothId,
        description,
      });
      setSubmitting(false);
      if (res.error) {
        setMsg(res.error);
        toast.error(res.error);
      } else {
        const successMsg =
          "Tenant baru berhasil didaftarkan dan dipetakan ke stan.";
        setMsg(successMsg);
        toast.success(successMsg);
        setOwnerName("");
        setOwnerEmail("");
        setInitialPassword("");
        setTenantName("");
        setDescription("");
        loadData();
      }
    } catch {
      setSubmitting(false);
      toastNetworkError("Gagal menyimpan tenant baru.");
    }
  };

  const handleDecision = async () => {
    if (!confirmDecision) return;
    setDecisionLoading(true);
    try {
      if (confirmDecision.type === "approve") {
        const chosenBooth = selectedPendingBooth[confirmDecision.profile.id] || "";
        const res = await approveTenantAction({
          profileId: confirmDecision.profile.id,
          boothId: chosenBooth || undefined,
          tenantName:
            confirmDecision.profile.requested_tenant_name ?? undefined,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            `Tenant "${confirmDecision.profile.requested_tenant_name ?? confirmDecision.profile.full_name}" disetujui.`,
          );
          setConfirmDecision(null);
          loadData();
        }
      } else {
        const res = await rejectTenantAction({
          profileId: confirmDecision.profile.id,
          reason: rejectReason,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success("Pengajuan tenant ditolak.");
          setRejectReason("");
          setConfirmDecision(null);
          loadData();
        }
      }
    } catch {
      toastNetworkError("Gagal memproses keputusan persetujuan tenant.");
    } finally {
      setDecisionLoading(false);
    }
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Kelola & Onboarding Tenant
      </h1>

      {/* Pending Tenant Approval Queue */}
      <section className="mb-6 rounded-2xl border border-amber-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#D97706]" />
            <h2 className="text-sm font-extrabold text-[#002F63]">
              Antrean Persetujuan Tenant
            </h2>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
            {pendingTenants.length}
          </span>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : pendingTenants.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Tidak ada pendaftar penjual yang menunggu persetujuan.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingTenants.map((pt) => (
              <div
                key={pt.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#0F172A]">
                    {pt.requested_tenant_name || "Stan Tanpa Nama"}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Pemilik: {pt.full_name || "—"} · WA: {pt.phone_number || "—"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Pilih stan untuk ${pt.requested_tenant_name || pt.full_name}`}
                    value={selectedPendingBooth[pt.id] ?? ""}
                    onChange={(e) =>
                      setSelectedPendingBooth((prev) => ({
                        ...prev,
                        [pt.id]: e.target.value,
                      }))
                    }
                    className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="">Petakan stan nanti</option>
                    {emptyBooths.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} (Lt. {b.floor})
                      </option>
                    ))}
                  </select>

                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[40px] bg-[#16A34A] px-3 py-2 text-xs hover:bg-green-700"
                    onClick={() =>
                      setConfirmDecision({ type: "approve", profile: pt })
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Setujui
                  </Button>

                  <Button
                    type="button"
                    variant="danger"
                    className="min-h-[40px] px-3 py-2 text-xs"
                    onClick={() => {
                      setRejectReason("");
                      setConfirmDecision({ type: "reject", profile: pt });
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    Tolak
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <form
        onSubmit={handleSubmit}
        className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-2"
      >
        <div className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#002F63]">Data Tenant</h2>
          <Input
            label="Nama tenant"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
            required
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-[#334155]">
              Nomor stan kosong
            </label>
            <select
              value={boothId}
              onChange={(e) => setBoothId(e.target.value)}
              className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              {emptyBooths.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} (Lantai {b.floor})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Deskripsi"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#002F63]">
            Akun Pemilik (Penjual)
          </h2>
          <Input
            label="Nama pemilik"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            required
          />
          <Input
            label="Email pemilik"
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            required
          />
          <Input
            label="Kata sandi awal"
            type="password"
            value={initialPassword}
            onChange={(e) => setInitialPassword(e.target.value)}
            required
          />
        </div>

        {msg && (
          <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63] md:col-span-2">
            {msg}
          </p>
        )}

        <div className="md:col-span-2">
          <Button type="submit" variant="primary" loading={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Tenant"}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs font-bold text-[#334155]">
            <tr>
              <th className="px-4 py-3">No. Kios</th>
              <th className="px-4 py-3">Nama Tenant</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={3} className="px-4 py-4">
                  <Skeleton className="h-10 w-full" />
                </td>
              </tr>
            ) : tenants.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-4 py-6 text-center text-xs text-[#64748B]"
                >
                  Belum ada data tenant yang terdaftar di tabel tenants.
                </td>
              </tr>
            ) : (
              tenants.map((t) => {
                const b = Array.isArray(t.booths) ? t.booths[0] : t.booths;
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-bold">{b?.code ?? "—"}</td>
                    <td className="px-4 py-3 font-semibold">{t.name}</td>
                    <td className="px-4 py-3 text-xs font-bold">
                      {t.is_open ? "Buka" : "Tutup"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        title={
          confirmDecision?.type === "approve"
            ? "Setujui pendaftaran penjual?"
            : "Tolak pendaftaran penjual?"
        }
        description={
          confirmDecision?.type === "approve"
            ? `Aktifkan stan "${confirmDecision.profile.requested_tenant_name || confirmDecision.profile.full_name}" agar penjual dapat membuka papan pesanan?`
            : `Tolak pengajuan stan "${confirmDecision?.profile.requested_tenant_name || confirmDecision?.profile.full_name}"?`
        }
        confirmLabel={
          confirmDecision?.type === "approve" ? "Ya, Setujui" : "Ya, Tolak"
        }
        variant={confirmDecision?.type === "approve" ? "primary" : "danger"}
        loading={decisionLoading}
        onConfirm={handleDecision}
        onCancel={() => setConfirmDecision(null)}
      >
        {confirmDecision?.type === "reject" && (
          <Input
            label="Alasan penolakan (opsional)"
            placeholder="Contoh: Data stan belum lengkap"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        )}
      </ConfirmDialog>
    </AdminShell>
  );
}
