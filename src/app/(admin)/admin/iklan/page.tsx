"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { AdminShell } from "@/components/admin/admin-shell";
import { toastNetworkError } from "@/lib/toast";

interface AdminAdRow {
  id: string;
  title: string;
  placement: string;
  fee_amount: number;
  status: string;
  tenants?: { name: string } | { name: string }[] | null;
}

export default function AdminIklanPage() {
  const [ads, setAds] = useState<AdminAdRow[]>([]);

  const loadAds = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("tenant_ads")
      .select("id, title, placement, fee_amount, status, tenants(name)")
      .order("created_at", { ascending: false });
    setAds((data as AdminAdRow[]) ?? []);
  }, []);

  useEffect(() => {
    loadAds();
  }, [loadAds]);

  const updateStatus = async (
    id: string,
    status: "active" | "paused" | "rejected",
  ) => {
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("review_tenant_ad", {
        p_ad_id: id,
        p_status: status,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(
        status === "active"
          ? "Iklan stan disetujui dan diaktifkan."
          : status === "paused"
            ? "Iklan stan dijeda."
            : "Iklan ditolak & biaya iklan dikembalikan ke Kantin-Pay stan.",
      );
      loadAds();
    } catch {
      toastNetworkError("Gagal memperbarui status iklan.");
    }
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Persetujuan & Pengelolaan Tenant Ads
      </h1>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs font-bold text-[#334155]">
            <tr>
              <th className="px-4 py-3">Stan</th>
              <th className="px-4 py-3">Judul Iklan</th>
              <th className="px-4 py-3">Biaya</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ads.map((a) => {
              const tName = Array.isArray(a.tenants)
                ? a.tenants[0]?.name
                : a.tenants?.name;
              return (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-semibold">{tName ?? "—"}</td>
                  <td className="px-4 py-3 font-bold">{a.title}</td>
                  <td className="px-4 py-3">
                    {formatRupiah(Number(a.fee_amount))}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold uppercase">
                    {a.status}
                  </td>
                  <td className="flex gap-2 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, "active")}
                      className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-bold text-white"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, "paused")}
                      className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800"
                    >
                      Jeda
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, "rejected")}
                      className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-[#DC2626]"
                    >
                      Tolak
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
