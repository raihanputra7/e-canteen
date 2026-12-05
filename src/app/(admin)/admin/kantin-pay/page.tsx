"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Eye, QrCode, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { getTopupProofSignedUrlAction } from "@/app/(admin)/admin/kantin-pay/actions";
import { formatDateTimeJakarta, formatRupiah } from "@/lib/format";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DynamicQrisCard } from "@/components/ui/dynamic-qris-card";
import { toastNetworkError } from "@/lib/toast";
import type { WalletTransaction } from "@/types/database";

interface TopupAdminRow {
  id: string;
  user_id: string;
  amount: number;
  proof_path: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  profiles?:
    | { full_name: string; nim_nip: string | null }
    | { full_name: string; nim_nip: string | null }[]
    | null;
}

interface WithdrawalAdminRow {
  id: string;
  tenant_id: string;
  amount: number;
  destination_info: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  tenants?: { name: string } | { name: string }[] | null;
}

interface UserWithdrawalAdminRow {
  id: string;
  user_id: string;
  amount: number;
  destination_info: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  profiles?:
    | { full_name: string; nim_nip: string | null }
    | { full_name: string; nim_nip: string | null }[]
    | null;
}

export default function AdminKantinPayPage() {
  const [platformBalance, setPlatformBalance] = useState(0);
  const [platformLedger, setPlatformLedger] = useState<WalletTransaction[]>([]);
  const [kantinPayName, setKantinPayName] = useState("Kantin-Pay Unpam Viktor");
  const [staticQris, setStaticQris] = useState("");
  const [markupPercent, setMarkupPercent] = useState("5");
  const [roundingUnit, setRoundingUnit] = useState("100");
  const [savingSettings, setSavingSettings] = useState(false);

  const [topups, setTopups] = useState<TopupAdminRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalAdminRow[]>([]);
  const [userWithdrawals, setUserWithdrawals] = useState<
    UserWithdrawalAdminRow[]
  >([]);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofTarget, setProofTarget] = useState<TopupAdminRow | null>(null);

  const [confirmTopup, setConfirmTopup] = useState<{
    row: TopupAdminRow;
    approve: boolean;
  } | null>(null);
  const [confirmWithdrawal, setConfirmWithdrawal] = useState<{
    row: WithdrawalAdminRow;
    approve: boolean;
  } | null>(null);
  const [confirmUserWithdrawal, setConfirmUserWithdrawal] = useState<{
    row: UserWithdrawalAdminRow;
    approve: boolean;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [
        { data: sData },
        { data: tuData },
        { data: wdData },
        { data: uWdData },
        { data: pTxData },
      ] = await Promise.all([
        supabase
          .from("platform_settings")
          .select(
            "kantin_pay_name, static_qris_payload, markup_percent, rounding_unit, platform_wallet_balance",
          )
          .eq("id", 1)
          .single(),
        supabase
          .from("wallet_topups")
          .select(
            "id, user_id, amount, proof_path, status, created_at, profiles!wallet_topups_user_id_fkey(full_name, nim_nip)",
          )
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("tenant_withdrawals")
          .select(
            "id, tenant_id, amount, destination_info, status, created_at, tenants(name)",
          )
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("user_withdrawals")
          .select(
            "id, user_id, amount, destination_info, status, created_at, profiles!user_withdrawals_user_id_fkey(full_name, nim_nip)",
          )
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("wallet_transactions")
          .select("*")
          .is("user_id", null)
          .is("tenant_id", null)
          .in("kind", ["platform_earning", "order_refund"])
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      if (sData) {
        setKantinPayName(sData.kantin_pay_name);
        setStaticQris(sData.static_qris_payload ?? "");
        setMarkupPercent(String(sData.markup_percent));
        setRoundingUnit(String(sData.rounding_unit));
        setPlatformBalance(Number(sData.platform_wallet_balance ?? 0));
      }
      setTopups((tuData as TopupAdminRow[]) ?? []);
      setWithdrawals((wdData as WithdrawalAdminRow[]) ?? []);
      setUserWithdrawals((uWdData as UserWithdrawalAdminRow[]) ?? []);
      setPlatformLedger((pTxData as WalletTransaction[]) ?? []);
    } catch {
      toastNetworkError("Gagal memuat data Kantin-Pay.", loadAll);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("platform_settings")
        .update({
          kantin_pay_name: kantinPayName.trim(),
          static_qris_payload: staticQris.trim() || null,
          markup_percent: Number(markupPercent),
          rounding_unit: Number(roundingUnit),
        })
        .eq("id", 1);

      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Pengaturan QRIS Dinamis & biaya platform disimpan.");
      }
    } catch {
      toastNetworkError("Gagal menyimpan pengaturan.");
    } finally {
      setSavingSettings(false);
    }
  };

  const openProof = async (row: TopupAdminRow) => {
    setProofTarget(row);
    setProofUrl(null);
    if (!row.proof_path) return;
    const res = await getTopupProofSignedUrlAction(row.proof_path);
    if (res.error) {
      toast.error(res.error);
    } else {
      setProofUrl(res.signedUrl ?? null);
    }
  };

  const handleReviewTopup = async () => {
    if (!confirmTopup) return;
    setProcessing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("review_wallet_topup", {
        p_topup_id: confirmTopup.row.id,
        p_approve: confirmTopup.approve,
        p_reason: confirmTopup.approve ? null : "Bukti pembayaran tidak valid.",
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(
          confirmTopup.approve
            ? "Top Up disetujui & saldo mahasiswa bertambah."
            : "Top Up ditolak.",
        );
        setConfirmTopup(null);
        setProofTarget(null);
        loadAll();
      }
    } catch {
      toastNetworkError("Gagal memproses top up.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReviewWithdrawal = async () => {
    if (!confirmWithdrawal) return;
    setProcessing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("review_tenant_withdrawal", {
        p_withdrawal_id: confirmWithdrawal.row.id,
        p_approve: confirmWithdrawal.approve,
        p_reason: confirmWithdrawal.approve
          ? null
          : "Pengajuan pencairan ditolak admin.",
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(
          confirmWithdrawal.approve
            ? "Pencairan saldo tenant disetujui."
            : "Pencairan ditolak & saldo dikembalikan ke stan.",
        );
        setConfirmWithdrawal(null);
        loadAll();
      }
    } catch {
      toastNetworkError("Gagal memproses pencairan saldo.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReviewUserWithdrawal = async () => {
    if (!confirmUserWithdrawal) return;
    setProcessing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("review_user_withdrawal", {
        p_withdrawal_id: confirmUserWithdrawal.row.id,
        p_approve: confirmUserWithdrawal.approve,
        p_reason: confirmUserWithdrawal.approve
          ? null
          : "Pengajuan tarik saldo ditolak admin.",
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(
          confirmUserWithdrawal.approve
            ? "Tarik saldo mahasiswa / kurir disetujui."
            : "Tarik saldo ditolak & dana dikembalikan ke Kantin-Pay.",
        );
        setConfirmUserWithdrawal(null);
        loadAll();
      }
    } catch {
      toastNetworkError("Gagal memproses tarik saldo mahasiswa.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Kelola Kantin-Pay & QRIS Dinamis
      </h1>

      {/* Admin / Platform Kantin-Pay Fee Balance & Ledger */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#00224A] to-[#002F63] p-5 text-white shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#F59E0B]">
              <Wallet className="h-4 w-4" />
              <span>Saldo Kantin-Pay Platform (Biaya Admin)</span>
            </div>
            <p className="mt-2 text-3xl font-black">
              {formatRupiah(platformBalance)}
            </p>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            Akumulasi otomatis biaya layanan platform dari setiap transaksi
            lunas via Kantin-Pay, QRIS Dinamis, maupun potongan komisi tunai
            stan.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="mb-2.5 text-sm font-extrabold text-[#002F63]">
            Mutasi Pendapatan Biaya Admin
          </h2>
          {platformLedger.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Belum ada pendapatan biaya admin yang tercatat.
            </p>
          ) : (
            <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto pr-1">
              {platformLedger.map((tx) => {
                const isCredit = tx.direction === "credit";
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isCredit
                            ? "bg-green-100 text-[#16A34A]"
                            : "bg-red-100 text-[#DC2626]"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F172A]">
                          {tx.description}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {formatDateTimeJakarta(tx.created_at)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-extrabold ${
                        isCredit ? "text-[#16A34A]" : "text-[#DC2626]"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {formatRupiah(Number(tx.amount))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Dynamic QRIS & Demo Pricing Settings */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <form
          onSubmit={handleSaveSettings}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#002F63]">
            <QrCode className="h-4 w-4 text-[#F59E0B]" />
            <span>Konfigurasi QRIS Statis → Dinamis & Pembulatan Demo</span>
          </div>

          <Input
            label="Nama Merchant Kantin-Pay"
            value={kantinPayName}
            onChange={(e) => setKantinPayName(e.target.value)}
            required
          />

          <div>
            <label className="mb-1 block text-xs font-bold text-[#334155]">
              String Payload QRIS Statis (EMVCo, diawali 000201...)
            </label>
            <textarea
              rows={3}
              value={staticQris}
              onChange={(e) => setStaticQris(e.target.value)}
              placeholder="Tempel hasil decode teks QRIS statis Anda di sini (contoh: 00020101021126...6304ABCD)"
              className="w-full rounded-xl border border-[#CBD5E1] p-3 font-mono text-xs focus:border-[#002F63] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Saat diisi, setiap tagihan Top Up & Checkout otomatis mengubah QRIS ini menjadi QRIS dinamis sesuai nominal.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Markup Platform (%)"
              type="number"
              min={5}
              max={100}
              step="0.5"
              value={markupPercent}
              onChange={(e) => setMarkupPercent(e.target.value)}
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#334155]">
                Kelipatan Pembulatan (Rp)
              </label>
              <select
                value={roundingUnit}
                onChange={(e) => setRoundingUnit(e.target.value)}
                className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="1">Rp1 (Cocok untuk demo puluhan perak)</option>
                <option value="10">Rp10</option>
                <option value="50">Rp50</option>
                <option value="100">Rp100</option>
                <option value="500">Rp500</option>
                <option value="1000">Rp1.000</option>
              </select>
            </div>
          </div>

          <Button type="submit" variant="primary" loading={savingSettings}>
            {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
          </Button>
        </form>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-amber-200 bg-[#FFFBEB] p-5">
          <DynamicQrisCard
            staticPayload={staticQris || null}
            amount={100}
            title="Preview QRIS Dinamis (Rp100)"
          />
        </div>
      </div>

      {/* Top Up Queue */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-[#002F63]" />
          <h2 className="text-sm font-extrabold text-[#002F63]">
            Verifikasi Top Up Mahasiswa
          </h2>
        </div>

        {topups.length === 0 ? (
          <p className="text-xs text-[#64748B]">Belum ada permintaan top up.</p>
        ) : (
          <div className="space-y-2.5">
            {topups.map((row) => {
              const p = Array.isArray(row.profiles)
                ? row.profiles[0]
                : row.profiles;
              return (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#0F172A]">
                      {p?.full_name || "Mahasiswa"} ·{" "}
                      <span className="text-[#002F63]">
                        {formatRupiah(Number(row.amount))}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      NIM {p?.nim_nip || "—"} · {formatDateTimeJakarta(row.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {row.proof_path && (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-[38px] px-3 py-1.5 text-xs"
                        onClick={() => openProof(row)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Bukti
                      </Button>
                    )}

                    {row.status === "pending" ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          className="min-h-[38px] bg-[#16A34A] px-3 py-1.5 text-xs hover:bg-green-700"
                          onClick={() =>
                            setConfirmTopup({ row, approve: true })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Setujui
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          className="min-h-[38px] px-3 py-1.5 text-xs"
                          onClick={() =>
                            setConfirmTopup({ row, approve: false })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Tolak
                        </Button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                          row.status === "approved"
                            ? "bg-green-100 text-[#16A34A]"
                            : "bg-red-100 text-[#DC2626]"
                        }`}
                      >
                        {row.status === "approved" ? "Disetujui" : "Ditolak"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Student / Courier Withdrawal Queue */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#002F63]">
          Pengajuan Tarik Saldo Mahasiswa / Kurir
        </h2>
        {userWithdrawals.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Belum ada pengajuan tarik saldo mahasiswa / kurir.
          </p>
        ) : (
          <div className="space-y-2.5">
            {userWithdrawals.map((uw) => {
              const prof = Array.isArray(uw.profiles)
                ? uw.profiles[0]
                : uw.profiles;
              return (
                <div
                  key={uw.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#0F172A]">
                      {prof?.full_name || "Mahasiswa"} ·{" "}
                      <span className="text-[#002F63]">
                        {formatRupiah(Number(uw.amount))}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      NIM {prof?.nim_nip || "—"} · Tujuan: {uw.destination_info}{" "}
                      · {formatDateTimeJakarta(uw.created_at)}
                    </p>
                  </div>

                  {uw.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-[38px] bg-[#16A34A] px-3 py-1.5 text-xs hover:bg-green-700"
                        onClick={() =>
                          setConfirmUserWithdrawal({ row: uw, approve: true })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        className="min-h-[38px] px-3 py-1.5 text-xs"
                        onClick={() =>
                          setConfirmUserWithdrawal({ row: uw, approve: false })
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </Button>
                    </div>
                  ) : (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                        uw.status === "approved"
                          ? "bg-green-100 text-[#16A34A]"
                          : "bg-red-100 text-[#DC2626]"
                      }`}
                    >
                      {uw.status === "approved" ? "Disetujui" : "Ditolak"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tenant Withdrawal Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#002F63]">
          Pengajuan Pencairan Saldo Tenant
        </h2>
        {withdrawals.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Belum ada pengajuan pencairan saldo stan.
          </p>
        ) : (
          <div className="space-y-2.5">
            {withdrawals.map((w) => {
              const t = Array.isArray(w.tenants) ? w.tenants[0] : w.tenants;
              return (
                <div
                  key={w.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#0F172A]">
                      {t?.name || "Stan"} ·{" "}
                      <span className="text-[#002F63]">
                        {formatRupiah(Number(w.amount))}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Tujuan: {w.destination_info} ·{" "}
                      {formatDateTimeJakarta(w.created_at)}
                    </p>
                  </div>

                  {w.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-[38px] bg-[#16A34A] px-3 py-1.5 text-xs hover:bg-green-700"
                        onClick={() =>
                          setConfirmWithdrawal({ row: w, approve: true })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        className="min-h-[38px] px-3 py-1.5 text-xs"
                        onClick={() =>
                          setConfirmWithdrawal({ row: w, approve: false })
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </Button>
                    </div>
                  ) : (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                        w.status === "approved"
                          ? "bg-green-100 text-[#16A34A]"
                          : "bg-red-100 text-[#DC2626]"
                      }`}
                    >
                      {w.status === "approved" ? "Disetujui" : "Ditolak"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Proof Modal */}
      {proofTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setProofTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-[#002F63]">
              Bukti Top Up · {formatRupiah(Number(proofTarget.amount))}
            </h3>
            <div className="my-4 flex min-h-[200px] items-center justify-center rounded-xl border bg-slate-50 p-2">
              {proofUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proofUrl}
                  alt="Bukti Top Up"
                  className="max-h-72 rounded-lg object-contain"
                />
              ) : (
                <p className="text-xs text-[#64748B]">Memuat bukti bayar...</p>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => setProofTarget(null)}
            >
              Tutup
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTopup)}
        title={
          confirmTopup?.approve
            ? "Setujui Top Up saldo?"
            : "Tolak permintaan Top Up?"
        }
        description={
          confirmTopup
            ? `${confirmTopup.approve ? "Tambahkan" : "Tolak"} saldo sebesar ${formatRupiah(Number(confirmTopup.row.amount))}?`
            : ""
        }
        confirmLabel={confirmTopup?.approve ? "Ya, Setujui" : "Ya, Tolak"}
        variant={confirmTopup?.approve ? "primary" : "danger"}
        loading={processing}
        onConfirm={handleReviewTopup}
        onCancel={() => setConfirmTopup(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmWithdrawal)}
        title={
          confirmWithdrawal?.approve
            ? "Setujui pencairan saldo?"
            : "Tolak pencairan saldo?"
        }
        description={
          confirmWithdrawal
            ? `${confirmWithdrawal.approve ? "Konfirmasi transfer" : "Tolak & kembalikan"} dana sebesar ${formatRupiah(Number(confirmWithdrawal.row.amount))}?`
            : ""
        }
        confirmLabel={confirmWithdrawal?.approve ? "Ya, Setujui" : "Ya, Tolak"}
        variant={confirmWithdrawal?.approve ? "primary" : "danger"}
        loading={processing}
        onConfirm={handleReviewWithdrawal}
        onCancel={() => setConfirmWithdrawal(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmUserWithdrawal)}
        title={
          confirmUserWithdrawal?.approve
            ? "Setujui tarik saldo mahasiswa?"
            : "Tolak tarik saldo mahasiswa?"
        }
        description={
          confirmUserWithdrawal
            ? `${confirmUserWithdrawal.approve ? "Konfirmasi transfer" : "Tolak & kembalikan"} dana sebesar ${formatRupiah(Number(confirmUserWithdrawal.row.amount))}?`
            : ""
        }
        confirmLabel={
          confirmUserWithdrawal?.approve ? "Ya, Setujui" : "Ya, Tolak"
        }
        variant={confirmUserWithdrawal?.approve ? "primary" : "danger"}
        loading={processing}
        onConfirm={handleReviewUserWithdrawal}
        onCancel={() => setConfirmUserWithdrawal(null)}
      />
    </AdminShell>
  );
}
