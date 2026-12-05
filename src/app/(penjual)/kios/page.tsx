"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function KelolaKiosPage() {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [boothCode, setBoothCode] = useState("—");
  const [description, setDescription] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [autoClose, setAutoClose] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, description, is_open, auto_close_outside_hours, booths!tenants_booth_id_fkey(code)")
        .eq("owner_id", user.id)
        .single();
      if (!tenant) return;
      setTenantId(tenant.id);
      setName(tenant.name);
      setDescription(tenant.description ?? "");
      setIsOpen(tenant.is_open);
      setAutoClose(tenant.auto_close_outside_hours);
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("tenants")
      .update({
        name,
        description: description || null,
        is_open: isOpen,
        auto_close_outside_hours: autoClose,
      })
      .eq("id", tenantId);
    setSaving(false);
    setMsg(error ? error.message : "Perubahan kios berhasil disimpan.");
  };

  return (
    <TenantShell tenantName={name || "Kios"} boothCode={boothCode}>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">Kelola Kios</h1>

      <form
        onSubmit={handleSave}
        className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <Input
          label="Nama kios"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Input
          label="Nomor kios (ditetapkan admin)"
          value={boothCode}
          disabled
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#334155]">Deskripsi</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] p-3 text-sm"
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">Status Kios</p>
            <p className="text-xs text-[#64748B]">
              Kios yang tutup tidak menerima pesanan baru
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isOpen}
            onClick={() => setIsOpen((v) => !v)}
            className={`relative h-8 w-14 rounded-full transition-colors ${
              isOpen ? "bg-[#16A34A]" : "bg-slate-400"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-transform ${
                isOpen ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-[#334155]">
          <input
            type="checkbox"
            checked={autoClose}
            onChange={(e) => setAutoClose(e.target.checked)}
            className="h-4 w-4 accent-[#002F63]"
          />
          Tutup otomatis di luar jam operasional
        </label>

        {msg && (
          <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
            {msg}
          </p>
        )}

        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </form>
    </TenantShell>
  );
}
