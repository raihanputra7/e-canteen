"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";

export default function KelolaKiosPage() {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [boothCode, setBoothCode] = useState("—");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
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
        .select(
          "id, name, description, logo_url, is_open, auto_close_outside_hours, booths!tenants_booth_id_fkey(code)",
        )
        .eq("owner_id", user.id)
        .single();
      if (!tenant) return;
      setTenantId(tenant.id);
      setName(tenant.name);
      setDescription(tenant.description ?? "");
      setLogoUrl(tenant.logo_url ?? null);
      setCoverPreview(tenant.logo_url ?? null);
      setIsOpen(tenant.is_open);
      setAutoClose(tenant.auto_close_outside_hours);
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");
    });
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format gambar harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 3 MB.");
      return;
    }
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    setMsg(null);

    try {
      const supabase = createClient();
      let nextLogoUrl = logoUrl;

      if (coverFile) {
        const uploadFile = await compressImageFile(coverFile);
        const ext = uploadFile.name.split(".").pop() ?? "jpg";
        const path = `${tenantId}/cover-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("tenant-assets")
          .upload(path, uploadFile);

        if (uploadErr) {
          toast.error(`Gagal unggah gambar kios: ${uploadErr.message}`);
          setMsg(uploadErr.message);
          return;
        }
        const { data: pub } = supabase.storage
          .from("tenant-assets")
          .getPublicUrl(path);
        nextLogoUrl = pub.publicUrl;
      }

      const { error } = await supabase
        .from("tenants")
        .update({
          name,
          description: description || null,
          logo_url: nextLogoUrl,
          is_open: isOpen,
          auto_close_outside_hours: autoClose,
        })
        .eq("id", tenantId);

      if (error) {
        setMsg(error.message);
        toast.error(error.message);
      } else {
        setLogoUrl(nextLogoUrl);
        setCoverFile(null);
        setMsg("Perubahan kios berhasil disimpan.");
        toast.success("Perubahan kios berhasil disimpan.");
      }
    } catch {
      toastNetworkError("Gagal menyimpan perubahan kios.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <TenantShell tenantName={name || "Kios"} boothCode={boothCode}>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">Kelola Kios</h1>

      <form
        onSubmit={handleSave}
        className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        {/* Kios Cover / Profile Image */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#334155]">
            Sampul / Gambar Profil Kios (tampil di Beranda Mahasiswa)
          </label>
          <div className="overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
            {coverPreview ? (
              <div className="relative h-44 w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreview}
                  alt="Preview sampul kios"
                  className="h-full w-full object-cover"
                />
                <div className="absolute right-2.5 top-2.5 flex gap-1.5">
                  <label className="cursor-pointer rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold text-[#002F63] shadow-sm hover:bg-white">
                    Ganti Foto
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Hapus foto kios"
                    onClick={() => {
                      setCoverFile(null);
                      setCoverPreview(null);
                      setLogoUrl(null);
                    }}
                    className="rounded-xl bg-white/90 p-1.5 text-[#DC2626] shadow-sm hover:bg-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex h-36 cursor-pointer flex-col items-center justify-center gap-1.5 px-4 text-center hover:bg-blue-50/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#002F63] shadow-xs">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-[#002F63]">
                  Unggah Foto Sampul Kios
                </span>
                <span className="text-[11px] text-[#64748B]">
                  JPG, PNG, atau WebP · Maksimal 3 MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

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
          <label className="text-xs font-bold text-[#334155]">
            Deskripsi (tampil di kartu stan beranda)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Masakan rumahan ala Bu Siti: nasi, sate, dan sambal pedas buatan sendiri."
            className="rounded-xl border border-[#CBD5E1] p-3 text-sm focus:border-[#002F63] focus:outline-none"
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

        <Button type="submit" variant="primary" loading={saving}>
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </form>
    </TenantShell>
  );
}
