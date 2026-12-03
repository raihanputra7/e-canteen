"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { onboardTenantAction } from "@/app/(admin)/admin/tenant/actions";
import { AdminShell } from "@/components/admin/admin-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface TenantRow {
  id: string;
  name: string;
  is_open: boolean;
  booths?: { code: string } | { code: string }[] | null;
}

interface BoothOption {
  id: string;
  code: string;
  floor: number;
}

export default function AdminTenantPage() {
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [emptyBooths, setEmptyBooths] = useState<BoothOption[]>([]);
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [boothId, setBoothId] = useState("");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [{ data: tData }, { data: bData }] = await Promise.all([
      supabase.from("tenants").select("id, name, is_open, booths(code)").order("name"),
      supabase.from("booths").select("id, code, floor").is("tenant_id", null).order("code"),
    ]);
    setTenants((tData as TenantRow[]) ?? []);
    const booths = (bData as BoothOption[]) ?? [];
    setEmptyBooths(booths);
    if (booths[0] && !boothId) setBoothId(booths[0].id);
  }, [boothId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    const res = await onboardTenantAction({
      ownerName,
      ownerEmail,
      initialPassword,
      tenantName,
      boothId,
      description,
    });
    setSubmitting(false);
    if (res.error) {
      setMsg(res.error);
    } else {
      setMsg("Tenant baru berhasil didaftarkan dan dipetakan ke stan.");
      setOwnerName("");
      setOwnerEmail("");
      setInitialPassword("");
      setTenantName("");
      setDescription("");
      loadData();
    }
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Kelola & Onboarding Tenant
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-2"
      >
        <div className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#002F63]">Data Tenant</h2>
          <Input
            label="Nama tenant"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
            required
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-[#334155]">
              Nomor stan kosong
            </label>
            <select
              value={boothId}
              onChange={(e) => setBoothId(e.target.value)}
              className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              {emptyBooths.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} (Lantai {b.floor})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Deskripsi"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#002F63]">
            Akun Pemilik (Penjual)
          </h2>
          <Input
            label="Nama pemilik"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            required
          />
          <Input
            label="Email pemilik"
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            required
          />
          <Input
            label="Kata sandi awal"
            type="password"
            value={initialPassword}
            onChange={(e) => setInitialPassword(e.target.value)}
            required
          />
        </div>

        {msg && (
          <p className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
            {msg}
          </p>
        )}

        <div className="md:col-span-2">
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Tenant"}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs font-bold text-[#334155]">
            <tr>
              <th className="px-4 py-3">No. Kios</th>
              <th className="px-4 py-3">Nama Tenant</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tenants.map((t) => {
              const b = Array.isArray(t.booths) ? t.booths[0] : t.booths;
              return (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-bold">{b?.code ?? "—"}</td>
                  <td className="px-4 py-3 font-semibold">{t.name}</td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {t.is_open ? "Buka" : "Tutup"}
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
