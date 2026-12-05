"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { AdminShell } from "@/components/admin/admin-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface PeakData {
  summary: {
    total_orders: number;
    total_buyer_amount: number;
    total_seller_base: number;
    total_markup_revenue: number;
  };
  hourly: Array<{ hour: number; orders_count: number; buyer_total: number }>;
}

export default function AdminDashboardPage() {
  const [peak, setPeak] = useState<PeakData | null>(null);
  const [adsRevenue, setAdsRevenue] = useState(0);
  const [platformBalance, setPlatformBalance] = useState(0);
  const [markupPercent, setMarkupPercent] = useState("5");
  const [roundingUnit, setRoundingUnit] = useState("100");
  const [kantinPayName, setKantinPayName] = useState("Kantin-Pay Unpam Viktor");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const today = new Date().toISOString().slice(0, 10);

    supabase
      .rpc("admin_peak_hours", { p_from: today, p_to: today })
      .then(({ data }) => {
        if (data) setPeak(data as PeakData);
      });

    supabase
      .from("tenant_ads")
      .select("fee_amount")
      .in("status", ["active", "expired"])
      .then(({ data }) => {
        const sum = (data ?? []).reduce(
          (acc, row) => acc + Number(row.fee_amount ?? 0),
          0,
        );
        setAdsRevenue(sum);
      });

    supabase
      .from("platform_settings")
      .select("*")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (data) {
          setMarkupPercent(String(data.markup_percent));
          setRoundingUnit(String(data.rounding_unit));
          setKantinPayName(data.kantin_pay_name);
          setPlatformBalance(Number(data.platform_wallet_balance ?? 0));
        }
      });
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("platform_settings")
      .update({
        markup_percent: Math.max(5, Number(markupPercent)),
        rounding_unit: Number(roundingUnit),
        kantin_pay_name: kantinPayName,
      })
      .eq("id", 1);
    setSaving(false);
    setMsg(
      error
        ? error.message
        : "Pengaturan Kantin-Pay dan markup berhasil diperbarui.",
    );
  };

  const maxHourCount = Math.max(
    1,
    ...(peak?.hourly ?? []).map((h) => h.orders_count),
  );

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Dashboard Analitik & Pengaturan Kantin-Pay
      </h1>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Transaksi Hari Ini
          </p>
          <p className="mt-1 text-2xl font-black text-[#002F63]">
            {peak?.summary.total_orders ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Total Hak Penjual
          </p>
          <p className="mt-1 text-2xl font-black text-[#002F63]">
            {formatRupiah(Number(peak?.summary.total_seller_base ?? 0))}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Pendapatan Markup Sistem
          </p>
          <p className="mt-1 text-2xl font-black text-[#16A34A]">
            {formatRupiah(Number(peak?.summary.total_markup_revenue ?? 0))}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#64748B]">
            Saldo Kantin-Pay Platform: {formatRupiah(platformBalance)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">
            Pendapatan Tenant Ads
          </p>
          <p className="mt-1 text-2xl font-black text-[#F59E0B]">
            {formatRupiah(adsRevenue)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Peak Hours Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-sm font-extrabold text-[#0F172A]">
            Jam Sibuk Pemesanan Hari Ini
          </h2>
          <div className="flex h-48 items-end gap-3 border-b-2 border-slate-300 px-2 pb-1">
            {(peak?.hourly ?? []).length === 0 ? (
              <p className="m-auto text-xs text-slate-400">
                Belum ada transaksi hari ini
              </p>
            ) : (
              peak?.hourly.map((h) => {
                const pct = Math.round((h.orders_count / maxHourCount) * 100);
                return (
                  <div
                    key={h.hour}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <span className="text-[10px] font-bold text-[#0F172A]">
                      {h.orders_count}
                    </span>
                    <div
                      style={{ height: `${Math.max(12, pct)}%` }}
                      className={`w-full rounded-t-md ${
                        h.orders_count === maxHourCount
                          ? "bg-[#F59E0B]"
                          : "bg-[#002F63]"
                      }`}
                    />
                    <span className="text-[10px] text-[#64748B]">
                      {String(h.hour).padStart(2, "0")}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Platform Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-sm font-extrabold text-[#0F172A]">
            Pengaturan Markup & Kantin-Pay
          </h2>
          <Input
            label="Nama Kantin-Pay"
            value={kantinPayName}
            onChange={(e) => setKantinPayName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Persentase Markup (min 5%)"
              type="number"
              min={5}
              max={100}
              step="0.5"
              value={markupPercent}
              onChange={(e) => setMarkupPercent(e.target.value)}
              required
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#334155]">
                Pembulatan (Rp)
              </label>
              <select
                value={roundingUnit}
                onChange={(e) => setRoundingUnit(e.target.value)}
                className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="1">1</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="1000">1000</option>
              </select>
            </div>
          </div>

          {msg && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
              {msg}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </Button>
        </form>
      </div>
    </AdminShell>
  );
}
