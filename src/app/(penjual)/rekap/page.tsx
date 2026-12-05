"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeJakarta, formatRupiah } from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toastNetworkError } from "@/lib/toast";
import type { TenantWithdrawal, WalletTransaction } from "@/types/database";

interface DailySalesRow {
  total_base_revenue: number;
  total_markup_amount: number;
  total_portions: number;
  completed_orders: number;
}

export default function RekapPenjualPage() {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState("Memuat...");
  const [boothCode, setBoothCode] = useState("—");
  const [walletBalance, setWalletBalance] = useState(0);
  const [withdrawals, setWithdrawals] = useState<TenantWithdrawal[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  const [wdAmount, setWdAmount] = useState("");
  const [wdDestination, setWdDestination] = useState("");
  const [submittingWd, setSubmittingWd] = useState(false);

  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [stats, setStats] = useState<DailySalesRow>({
    total_base_revenue: 0,
    total_markup_amount: 0,
    total_portions: 0,
    completed_orders: 0,
  });

  const loadSales = useCallback(async (tid: string, dateStr: string) => {
    const supabase = createClient();
    const { data } = await supabase.rpc("daily_sales", {
      p_tenant_id: tid,
      p_date: dateStr,
    });
    const row = Array.isArray(data) ? data[0] : data;
    if (row) setStats(row as DailySalesRow);
  }, []);

  const loadTenantWallet = useCallback(async (tid: string) => {
    const supabase = createClient();
    const [{ data: tRow }, { data: wdData }, { data: txData }] =
      await Promise.all([
        supabase
          .from("tenants")
          .select("wallet_balance")
          .eq("id", tid)
          .single(),
        supabase
          .from("tenant_withdrawals")
          .select("*")
          .eq("tenant_id", tid)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("wallet_transactions")
          .select("*")
          .eq("tenant_id", tid)
          .order("created_at", { ascending: false })
          .limit(15),
      ]);
    setWalletBalance(Number(tRow?.wallet_balance ?? 0));
    setWithdrawals((wdData as TenantWithdrawal[]) ?? []);
    setTransactions((txData as WalletTransaction[]) ?? []);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, wallet_balance, booths!tenants_booth_id_fkey(code)")
        .eq("owner_id", user.id)
        .single();
      if (!tenant) return;
      setTenantId(tenant.id);
      setTenantName(tenant.name);
      setWalletBalance(Number(tenant.wallet_balance ?? 0));
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");
      loadSales(tenant.id, selectedDate);
      loadTenantWallet(tenant.id);
    });
  }, [loadSales, loadTenantWallet, selectedDate]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    const amt = Number(wdAmount);
    if (!Number.isFinite(amt) || amt < 1) {
      toast.error("Nominal pencairan tidak valid.");
      return;
    }

    setSubmittingWd(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("request_tenant_withdrawal", {
        p_tenant_id: tenantId,
        p_amount: amt,
        p_destination: wdDestination,
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Pengajuan pencairan saldo berhasil dikirim ke admin.");
        setWdAmount("");
        setWdDestination("");
        loadTenantWallet(tenantId);
      }
    } catch {
      toastNetworkError("Gagal mengajukan pencairan saldo.");
    } finally {
      setSubmittingWd(false);
    }
  };

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#0F172A]">
          Rekap & Saldo Stan
        </h1>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            setSelectedDate(e.target.value);
            if (tenantId) loadSales(tenantId, e.target.value);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
        />
      </div>

      {/* Tenant Wallet Card + Withdraw Form */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-gradient-to-br from-[#00224A] to-[#002F63] p-5 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F59E0B]">
              <Wallet className="h-4 w-4" />
              <span>Saldo Pendapatan Stan (Kantin-Pay)</span>
            </div>
            {walletBalance < 0 && (
              <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-red-200">
                Tagihan Komisi Tunai
              </span>
            )}
          </div>
          <p
            className={`mt-2 text-3xl font-black ${
              walletBalance < 0 ? "text-red-300" : "text-white"
            }`}
          >
            {walletBalance < 0
              ? `-${formatRupiah(Math.abs(walletBalance))}`
              : formatRupiah(walletBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            {walletBalance < 0
              ? "Saldo minus berasal dari potongan biaya layanan pesanan tunai dan akan terpotong otomatis oleh pesanan Kantin-Pay / QRIS berikutnya."
              : "Bertambah otomatis dari pesanan Kantin-Pay / QRIS lunas, dan terpotong otomatis untuk biaya layanan pesanan tunai."}
          </p>
        </div>

        <form
          onSubmit={handleWithdraw}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <h2 className="text-sm font-extrabold text-[#002F63]">
            Ajukan Pencairan Saldo
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input
              label="Nominal (Rp)"
              type="number"
              min={1}
              placeholder="Contoh: 500"
              value={wdAmount}
              onChange={(e) => setWdAmount(e.target.value)}
              required
            />
            <Input
              label="Tujuan (DANA / Rekening)"
              placeholder="Contoh: DANA 0812xxxx"
              value={wdDestination}
              onChange={(e) => setWdDestination(e.target.value)}
              required
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            loading={submittingWd}
            disabled={walletBalance < 1}
          >
            {submittingWd ? "Mengirim..." : "Ajukan Pencairan"}
          </Button>
        </form>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Omzet Bersih Hak Stan
          </p>
          <p className="mt-1 text-2xl font-black text-[#002F63]">
            {formatRupiah(Number(stats.total_base_revenue))}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Porsi Terjual</p>
          <p className="mt-1 text-2xl font-black text-[#002F63]">
            {stats.total_portions} porsi
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Pesanan Selesai
          </p>
          <p className="mt-1 text-2xl font-black text-[#002F63]">
            {stats.completed_orders}
          </p>
        </div>
      </div>

      {/* Withdrawals + Ledger */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-extrabold text-[#0F172A]">
            Riwayat Pencairan Saldo
          </h2>
          {withdrawals.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada pengajuan pencairan.</p>
          ) : (
            <div className="space-y-2">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      {formatRupiah(Number(w.amount))} · {w.destination_info}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {formatDateTimeJakarta(w.created_at)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      w.status === "approved"
                        ? "bg-green-100 text-[#16A34A]"
                        : w.status === "rejected"
                          ? "bg-red-100 text-[#DC2626]"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {w.status === "approved"
                      ? "Disetujui"
                      : w.status === "rejected"
                        ? "Ditolak"
                        : "Menunggu"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-extrabold text-[#0F172A]">
            Mutasi Saldo Stan
          </h2>
          {transactions.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada mutasi saldo stan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => {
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
        </section>
      </div>
    </TenantShell>
  );
}
