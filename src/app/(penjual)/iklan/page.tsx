"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface AdRow {
  id: string;
  title: string;
  placement: "top_banner" | "featured_booth";
  fee_amount: number;
  starts_at: string;
  ends_at: string;
  status: string;
  impressions_count: number;
  clicks_count: number;
}

export default function TenantAdsPage() {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState("Memuat...");
  const [boothCode, setBoothCode] = useState("—");
  const [ads, setAds] = useState<AdRow[]>([]);
  const [title, setTitle] = useState("");
  const [placement, setPlacement] = useState<"top_banner" | "featured_booth">(
    "top_banner",
  );
  const [feeAmount, setFeeAmount] = useState("50000");

  const loadAds = useCallback(async (tid: string) => {
    const supabase = createClient();
    const { data } = await supabase
      .from("tenant_ads")
      .select("*")
      .eq("tenant_id", tid)
      .order("created_at", { ascending: false });
    setAds((data as AdRow[]) ?? []);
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
      loadAds(tenant.id);
    });
  }, [loadAds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    const supabase = createClient();
    const startsAt = new Date().toISOString();
    const endsAt = new Date(Date.now() + 7 * 86400_000).toISOString();
    await supabase.from("tenant_ads").insert({
      tenant_id: tenantId,
      title,
      placement,
      fee_amount: Number(feeAmount),
      starts_at: startsAt,
      ends_at: endsAt,
      status: "pending",
    });
    setTitle("");
    loadAds(tenantId);
  };

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Layanan Tenant Ads (Promosi Stan)
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mb-6 max-w-xl space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="text-sm font-bold text-[#002F63]">
          Ajukan Kampanye Iklan (7 Hari)
        </h2>
        <Input
          label="Judul promosi"
          placeholder="Contoh: Diskon Paket Ayam Geprek + Es Teh"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-[#334155]">
              Penempatan
            </label>
            <select
              value={placement}
              onChange={(e) =>
                setPlacement(e.target.value as "top_banner" | "featured_booth")
              }
              className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="top_banner">Banner Atas Beranda</option>
              <option value="featured_booth">Stan Unggulan</option>
            </select>
          </div>
          <Input
            label="Biaya iklan (Rp)"
            type="number"
            min={0}
            value={feeAmount}
            onChange={(e) => setFeeAmount(e.target.value)}
          />
        </div>
        <Button type="submit" variant="primary">
          Ajukan Iklan
        </Button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs font-bold text-[#334155]">
            <tr>
              <th className="px-4 py-3">Judul</th>
              <th className="px-4 py-3">Penempatan</th>
              <th className="px-4 py-3">Biaya</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tayangan / Klik</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ads.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-bold">{a.title}</td>
                <td className="px-4 py-3 text-xs">{a.placement}</td>
                <td className="px-4 py-3">{formatRupiah(Number(a.fee_amount))}</td>
                <td className="px-4 py-3 text-xs font-bold uppercase">
                  {a.status}
                </td>
                <td className="px-4 py-3 text-xs">
                  {a.impressions_count} / {a.clicks_count}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </TenantShell>
  );
}
