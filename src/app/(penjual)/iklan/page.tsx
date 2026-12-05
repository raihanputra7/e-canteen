"use client";

import { useCallback, useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toastNetworkError } from "@/lib/toast";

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
  const [walletBalance, setWalletBalance] = useState(0);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [title, setTitle] = useState("");
  const [placement, setPlacement] = useState<"top_banner" | "featured_booth">(
    "top_banner",
  );
  const [feeAmount, setFeeAmount] = useState("500");
  const [submitting, setSubmitting] = useState(false);

  const loadAds = useCallback(async (tid: string) => {
    const supabase = createClient();
    const [{ data: adData }, { data: tData }] = await Promise.all([
      supabase
        .from("tenant_ads")
        .select("*")
        .eq("tenant_id", tid)
        .order("created_at", { ascending: false }),
      supabase
        .from("tenants")
        .select("wallet_balance")
        .eq("id", tid)
        .single(),
    ]);
    setAds((adData as AdRow[]) ?? []);
    if (tData) {
      setWalletBalance(Number(tData.wallet_balance ?? 0));
    }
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
      loadAds(tenant.id);
    });
  }, [loadAds]);

  const parsedFee = Number(feeAmount || 0);
  const insufficientBalance = parsedFee > 0 && walletBalance < parsedFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    if (!Number.isFinite(parsedFee) || parsedFee < 1) {
      toast.error("Biaya iklan minimal Rp1.");
      return;
    }
    if (walletBalance < parsedFee) {
      toast.error("Saldo Kantin-Pay stan tidak mencukupi untuk mengajukan iklan.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("submit_tenant_ad", {
        p_tenant_id: tenantId,
        p_title: title.trim(),
        p_placement: placement,
        p_fee_amount: parsedFee,
        p_duration_days: 7,
      });

      if (error) {
        toast.error(error.message);
      } else {
        toast.success(
          "Iklan berhasil diajukan! Saldo Kantin-Pay stan telah dipotong.",
        );
        setTitle("");
        await loadAds(tenantId);
      }
    } catch {
      toastNetworkError("Gagal mengajukan iklan.");
    } finally {
      setSubmitting(false);
    }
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#002F63]">
            Ajukan Kampanye Iklan (7 Hari)
          </h2>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#002F63]">
            <Wallet className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>
              Saldo Kantin-Pay Stan:{" "}
              {walletBalance < 0
                ? `-${formatRupiah(Math.abs(walletBalance))}`
                : formatRupiah(walletBalance)}
            </span>
          </div>
        </div>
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
            min={1}
            value={feeAmount}
            onChange={(e) => setFeeAmount(e.target.value)}
            required
          />
        </div>
        {insufficientBalance && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
            Saldo Kantin-Pay stan belum mencukupi untuk biaya iklan sebesar{" "}
            {formatRupiah(parsedFee)}.
          </p>
        )}
        <p className="text-[11px] text-[#64748B]">
          Mengajukan iklan akan langsung memotong saldo Kantin-Pay stan dan
          meneruskannya ke Kantin-Pay Admin (otomatis dikembalikan jika iklan
          ditolak).
        </p>
        <Button
          type="submit"
          variant="primary"
          loading={submitting}
          disabled={insufficientBalance}
        >
          {submitting ? "Memproses..." : "Ajukan Iklan & Bayar"}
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
