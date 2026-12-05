"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";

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

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, booths!tenants_booth_id_fkey(code)")
        .eq("owner_id", user.id)
        .single();
      if (!tenant) return;
      setTenantId(tenant.id);
      setTenantName(tenant.name);
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");
      loadSales(tenant.id, selectedDate);
    });
  }, [loadSales, selectedDate]);

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#0F172A]">
          Rekap Penjualan Harian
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
    </TenantShell>
  );
}
