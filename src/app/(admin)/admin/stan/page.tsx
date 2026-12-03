"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";

interface BoothRow {
  id: string;
  code: string;
  floor: number;
  tenant_id: string | null;
}

interface UnmappedTenant {
  id: string;
  name: string;
}

export default function PemetaanStanPage() {
  const [booths, setBooths] = useState<BoothRow[]>([]);
  const [unmappedTenants, setUnmappedTenants] = useState<UnmappedTenant[]>([]);
  const [selectedBooth, setSelectedBooth] = useState<BoothRow | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState("");

  const loadAll = useCallback(async () => {
    const supabase = createClient();
    const [{ data: bData }, { data: tData }] = await Promise.all([
      supabase.from("booths").select("id, code, floor, tenant_id").order("code"),
      supabase.from("tenants").select("id, name").is("booth_id", null).order("name"),
    ]);
    setBooths((bData as BoothRow[]) ?? []);
    const u = (tData as UnmappedTenant[]) ?? [];
    setUnmappedTenants(u);
    if (u[0]) setSelectedTenantId(u[0].id);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssign = async () => {
    if (!selectedBooth || !selectedTenantId) return;
    const supabase = createClient();
    await supabase
      .from("booths")
      .update({ tenant_id: selectedTenantId })
      .eq("id", selectedBooth.id);
    await supabase
      .from("tenants")
      .update({ booth_id: selectedBooth.id })
      .eq("id", selectedTenantId);
    setSelectedBooth(null);
    loadAll();
  };

  const handleUnassign = async () => {
    if (!selectedBooth?.tenant_id) return;
    const supabase = createClient();
    await supabase
      .from("tenants")
      .update({ booth_id: null })
      .eq("id", selectedBooth.tenant_id);
    await supabase
      .from("booths")
      .update({ tenant_id: null })
      .eq("id", selectedBooth.id);
    setSelectedBooth(null);
    loadAll();
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Pemetaan Nomor Stan
      </h1>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {booths.map((b) => {
          const isSelected = selectedBooth?.id === b.id;
          const isFilled = Boolean(b.tenant_id);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedBooth(b)}
              className={`flex min-h-[84px] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition ${
                isSelected
                  ? "border-[#F59E0B] bg-[#FFFBEB] text-[#0F172A]"
                  : isFilled
                    ? "border-[#002F63] bg-[#002F63] text-white"
                    : "border-dashed border-slate-300 bg-white text-slate-600"
              }`}
            >
              <span className="text-lg font-black">{b.code}</span>
              <span className="text-[11px] font-semibold">
                {isFilled ? "Terisi" : "Kosong"} · Lt. {b.floor}
              </span>
            </button>
          );
        })}
      </div>

      {selectedBooth && (
        <div className="max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-extrabold text-[#002F63]">
            Stan {selectedBooth.code} (Lantai {selectedBooth.floor})
          </h2>

          {selectedBooth.tenant_id ? (
            <Button variant="danger" onClick={handleUnassign}>
              Lepas Tenant dari Stan Ini
            </Button>
          ) : unmappedTenants.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Semua tenant sudah memiliki nomor stan.
            </p>
          ) : (
            <>
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              >
                {unmappedTenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <Button variant="primary" onClick={handleAssign}>
                Simpan Pemetaan
              </Button>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
