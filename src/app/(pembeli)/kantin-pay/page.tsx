"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock,
  PlusCircle,
  Upload,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeJakarta, formatRupiah } from "@/lib/format";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DynamicQrisCard } from "@/components/ui/dynamic-qris-card";
import { Skeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";
import type {
  UserWithdrawal,
  WalletTopup,
  WalletTransaction,
} from "@/types/database";

const PRESET_AMOUNTS = [100, 200, 500, 1000, 5000];

export default function KantinPayPage() {
  const [balance, setBalance] = useState(0);
  const [staticQris, setStaticQris] = useState<string | null>(null);
  const [qrisFallbackUrl, setQrisFallbackUrl] = useState<string | null>(null);
  const [kantinPayName, setKantinPayName] = useState("Kantin-Pay Unpam Viktor");
  const [topups, setTopups] = useState<WalletTopup[]>([]);
  const [withdrawals, setWithdrawals] = useState<UserWithdrawal[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<"topup" | "withdraw">("topup");

  // Top up form state
  const [amount, setAmount] = useState("200");
  const [showQrisStep, setShowQrisStep] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Withdrawal form state
  const [wdAmount, setWdAmount] = useState("");
  const [wdDestination, setWdDestination] = useState("");
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);
  const [submittingWd, setSubmittingWd] = useState(false);

  const loadWallet = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [
        { data: prof },
        { data: settings },
        { data: tuData },
        { data: wdData },
        { data: txData },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("wallet_balance")
          .eq("id", user.id)
          .single(),
        supabase
          .from("platform_settings")
          .select("kantin_pay_name, kantin_pay_qris_url, static_qris_payload")
          .eq("id", 1)
          .single(),
        supabase
          .from("wallet_topups")
          .select(
            "id, user_id, amount, proof_path, status, rejection_reason, created_at",
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("user_withdrawals")
          .select(
            "id, user_id, amount, destination_info, status, rejection_reason, created_at",
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("wallet_transactions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      setBalance(Number(prof?.wallet_balance ?? 0));
      if (settings) {
        setKantinPayName(settings.kantin_pay_name);
        setQrisFallbackUrl(settings.kantin_pay_qris_url);
        setStaticQris(settings.static_qris_payload ?? null);
      }
      setTopups((tuData as WalletTopup[]) ?? []);
      setWithdrawals((wdData as UserWithdrawal[]) ?? []);
      setTransactions((txData as WalletTransaction[]) ?? []);
    } catch {
      toastNetworkError("Gagal memuat data Kantin-Pay.", loadWallet);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const numericAmount = Math.max(0, Number(amount) || 0);
  const numericWdAmount = Math.max(0, Number(wdAmount) || 0);

  const handleSubmitTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount < 1) {
      toast.error("Nominal top up minimal Rp1.");
      return;
    }
    if (!proofFile) {
      toast.error("Unggah bukti pembayaran QRIS terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const uploadFile = await compressImageFile(proofFile);
      const ext = uploadFile.name.split(".").pop() ?? "jpg";
      const proofPath = `${user.id}/topup-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("topup-proofs")
        .upload(proofPath, uploadFile);

      if (uploadErr) {
        toast.error(`Gagal unggah bukti: ${uploadErr.message}`);
        return;
      }

      const { error: insertErr } = await supabase.from("wallet_topups").insert({
        user_id: user.id,
        amount: numericAmount,
        proof_path: proofPath,
        status: "pending",
      });

      if (insertErr) {
        toast.error(insertErr.message);
        return;
      }

      toast.success("Permintaan Top Up dikirim! Menunggu konfirmasi admin.");
      setProofFile(null);
      setShowQrisStep(false);
      loadWallet();
    } catch {
      toastNetworkError("Gagal mengirim permintaan top up.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenWithdrawConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericWdAmount < 1) {
      toast.error("Nominal tarik saldo minimal Rp1.");
      return;
    }
    if (numericWdAmount > balance) {
      toast.error("Nominal melebihi saldo Kantin-Pay Anda.");
      return;
    }
    if (!wdDestination.trim()) {
      toast.error("Tujuan pencairan (DANA / GoPay / Rekening) wajib diisi.");
      return;
    }
    setConfirmWithdrawOpen(true);
  };

  const handleConfirmWithdraw = async () => {
    setSubmittingWd(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("request_user_withdrawal", {
        p_amount: numericWdAmount,
        p_destination: wdDestination.trim(),
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        "Pengajuan tarik saldo berhasil dikirim! Menunggu transfer dari admin.",
      );
      setConfirmWithdrawOpen(false);
      setWdAmount("");
      setWdDestination("");
      loadWallet();
    } catch {
      toastNetworkError("Gagal mengajukan tarik saldo.");
    } finally {
      setSubmittingWd(false);
    }
  };

  return (
    <div className="pb-floating-nav mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Kantin-Pay" />

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Balance Hero Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#00224A] via-[#002F63] to-[#0B4A8F] p-5 text-white shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Wallet className="h-4 w-4 text-[#F59E0B]" />
              <span>Saldo Kantin-Pay Saya</span>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-[#FCD34D]">
              Pembeli & Kurir
            </span>
          </div>
          <p className="mt-2 text-3xl font-black tracking-tight">
            {loading ? "..." : formatRupiah(balance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            Saldo berasal dari Top Up maupun penghasilan ongkir Kurir Mahasiswa.
          </p>
        </section>

        {/* Action Switcher: Top Up vs Tarik Saldo */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("topup")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
              activeTab === "topup"
                ? "bg-[#002F63] text-white shadow-xs"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            <PlusCircle className="h-4 w-4" />
            <span>Top Up Saldo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("withdraw")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
              activeTab === "withdraw"
                ? "bg-[#002F63] text-white shadow-xs"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            <Banknote className="h-4 w-4" />
            <span>Tarik Saldo</span>
          </button>
        </div>

        {/* Top Up Tab */}
        {activeTab === "topup" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#002F63]" />
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Top Up Saldo via QRIS Dinamis
              </h2>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAmount(String(val));
                    setShowQrisStep(true);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    numericAmount === val
                      ? "bg-[#002F63] text-white"
                      : "border border-slate-300 bg-slate-50 text-slate-700"
                  }`}
                >
                  {formatRupiah(val)}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmitTopup} className="space-y-3">
              <Input
                label="Nominal Top Up (Rp)"
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />

              {!showQrisStep ? (
                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    if (numericAmount < 1) {
                      toast.error("Nominal top up minimal Rp1.");
                      return;
                    }
                    setShowQrisStep(true);
                  }}
                >
                  Tampilkan QRIS ({formatRupiah(numericAmount)})
                </Button>
              ) : (
                <div className="space-y-3 rounded-2xl border border-amber-300 bg-[#FFFBEB] p-4">
                  <DynamicQrisCard
                    staticPayload={staticQris}
                    fallbackImageUrl={qrisFallbackUrl}
                    amount={numericAmount}
                    title={kantinPayName}
                  />

                  <p className="text-center text-xs text-[#334155]">
                    Scan QRIS di atas dengan e-wallet Anda (nominal otomatis{" "}
                    <b className="text-[#002F63]">
                      {formatRupiah(numericAmount)}
                    </b>
                    ), lalu unggah bukti bayar:
                  </p>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#002F63] bg-white px-4 py-2.5 text-xs font-bold text-[#002F63]">
                    <Upload className="h-4 w-4" />
                    <span className="truncate">
                      {proofFile ? proofFile.name : "Pilih / Foto Bukti Bayar"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 3 * 1024 * 1024) {
                          toast.error("Ukuran bukti maksimal 3 MB.");
                          return;
                        }
                        setProofFile(f);
                      }}
                      className="hidden"
                    />
                  </label>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      fullWidth
                      onClick={() => {
                        setShowQrisStep(false);
                        setProofFile(null);
                      }}
                    >
                      Ubah Nominal
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      loading={submitting}
                      disabled={!proofFile}
                    >
                      {submitting ? "Mengirim..." : "Kirim Top Up"}
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </section>
        ) : (
          /* Withdraw Tab */
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-[#002F63]" />
                <h2 className="text-sm font-extrabold text-[#0F172A]">
                  Tarik Saldo Kantin-Pay
                </h2>
              </div>
              {balance > 0 && (
                <button
                  type="button"
                  onClick={() => setWdAmount(String(Math.floor(balance)))}
                  className="text-xs font-bold text-[#002F63] hover:underline"
                >
                  Tarik Semua
                </button>
              )}
            </div>

            <form onSubmit={handleOpenWithdrawConfirm} className="space-y-3">
              <Input
                label="Nominal Tarik Saldo (Rp)"
                type="number"
                min={1}
                max={Math.max(1, Math.floor(balance))}
                placeholder="Contoh: 300"
                value={wdAmount}
                onChange={(e) => setWdAmount(e.target.value)}
                required
              />

              <Input
                label="Tujuan Pencairan (DANA / GoPay / OVO / Rekening)"
                placeholder="Contoh: DANA 0812xxxxxxxx a.n. Budi"
                value={wdDestination}
                onChange={(e) => setWdDestination(e.target.value)}
                required
              />

              <p className="rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-[11px] leading-relaxed text-slate-600">
                Saldo otomatis ditahan saat pengajuan dikirim dan akan ditransfer admin ke e-wallet / rekening Anda. Jika ditolak, saldo kembali otomatis.
              </p>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                disabled={balance < 1}
              >
                {balance < 1
                  ? "Saldo Belum Mencukupi"
                  : "Ajukan Tarik Saldo"}
              </Button>
            </form>
          </section>
        )}

        {/* Recent Withdrawals Status */}
        {withdrawals.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#64748B]">
              <Banknote className="h-3.5 w-3.5" />
              Status Tarik Saldo Terakhir
            </h2>
            <div className="space-y-2">
              {withdrawals.slice(0, 5).map((wd) => (
                <div
                  key={wd.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0F172A]">
                      {formatRupiah(Number(wd.amount))}
                    </p>
                    <p className="truncate text-[10px] text-[#64748B]">
                      {wd.destination_info} ·{" "}
                      {formatDateTimeJakarta(wd.created_at)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      wd.status === "approved"
                        ? "bg-green-100 text-[#16A34A]"
                        : wd.status === "rejected"
                          ? "bg-red-100 text-[#DC2626]"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {wd.status === "approved"
                      ? "Disetujui"
                      : wd.status === "rejected"
                        ? "Ditolak"
                        : "Menunggu"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Pending / Recent Top Ups */}
        {topups.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#64748B]">
              <Clock className="h-3.5 w-3.5" />
              Status Top Up Terakhir
            </h2>
            <div className="space-y-2">
              {topups.slice(0, 5).map((tu) => (
                <div
                  key={tu.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      {formatRupiah(Number(tu.amount))}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {formatDateTimeJakarta(tu.created_at)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      tu.status === "approved"
                        ? "bg-green-100 text-[#16A34A]"
                        : tu.status === "rejected"
                          ? "bg-red-100 text-[#DC2626]"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {tu.status === "approved"
                      ? "Disetujui"
                      : tu.status === "rejected"
                        ? "Ditolak"
                        : "Menunggu"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Ledger History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-extrabold text-[#0F172A]">
            Riwayat Mutasi Saldo
          </h2>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : transactions.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#64748B]">
              Belum ada transaksi saldo Kantin-Pay.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => {
                const isCredit = tx.direction === "credit";
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isCredit
                            ? "bg-green-100 text-[#16A34A]"
                            : "bg-red-100 text-[#DC2626]"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#0F172A]">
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
        </section>
      </main>

      <BottomNav />

      <ConfirmDialog
        open={confirmWithdrawOpen}
        title="Ajukan tarik saldo?"
        description={`Tarik saldo sebesar ${formatRupiah(numericWdAmount)} ke ${wdDestination.trim()}?`}
        confirmLabel="Ya, Ajukan"
        variant="primary"
        loading={submittingWd}
        onConfirm={handleConfirmWithdraw}
        onCancel={() => setConfirmWithdrawOpen(false)}
      />
    </div>
  );
}
