"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";

export default function FormMenuPage() {
  const { menuId } = useParams<{ menuId: string }>();
  const isNew = menuId === "baru";
  const router = useRouter();

  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState("Memuat...");
  const [boothCode, setBoothCode] = useState("—");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<"food" | "beverage" | "snack">(
    "food",
  );
  const [price, setPrice] = useState("15000");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

      if (!isNew) {
        const { data: menu } = await supabase
          .from("menus")
          .select("*")
          .eq("id", menuId)
          .single();
        if (menu) {
          setName(menu.name);
          setCategory(menu.category);
          setPrice(String(menu.price));
          setDescription(menu.description ?? "");
          setImageUrl(menu.image_url ?? null);
          setImagePreview(menu.image_url ?? null);
          setIsAvailable(menu.is_available);
        }
      }
    });
  }, [isNew, menuId]);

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
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);

    try {
      const supabase = createClient();
      let nextImageUrl = imageUrl;

      if (imageFile) {
        const uploadFile = await compressImageFile(imageFile);
        const ext = uploadFile.name.split(".").pop() ?? "jpg";
        const path = `${tenantId}/menu-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("menu-images")
          .upload(path, uploadFile);

        if (uploadErr) {
          toast.error(`Gagal unggah gambar menu: ${uploadErr.message}`);
          return;
        }
        const { data: pub } = supabase.storage
          .from("menu-images")
          .getPublicUrl(path);
        nextImageUrl = pub.publicUrl;
      }

      const payload = {
        tenant_id: tenantId,
        name,
        category,
        price: Number(price),
        description: description || null,
        image_url: nextImageUrl,
        is_available: isAvailable,
      };

      const { error } = isNew
        ? await supabase.from("menus").insert(payload)
        : await supabase.from("menus").update(payload).eq("id", menuId);

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        isNew
          ? `Menu "${name}" berhasil ditambahkan.`
          : `Menu "${name}" berhasil diperbarui.`,
      );
      router.push("/menu");
    } catch {
      toastNetworkError("Gagal menyimpan menu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isNew) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("menus").delete().eq("id", menuId);
      if (error) {
        toast.error(error.message);
        return;
      }
      setDeleteOpen(false);
      toast.success(`Menu "${name}" berhasil dihapus.`);
      router.push("/menu");
    } catch {
      toastNetworkError("Gagal menghapus menu.", handleDelete);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        {isNew ? "Tambah Menu" : "Ubah Menu"}
      </h1>

      <form
        onSubmit={handleSave}
        className="max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        {/* Menu Cover Image Upload */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#334155]">
            Sampul Gambar Menu (opsional)
          </label>
          <div className="overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
            {imagePreview ? (
              <div className="relative h-40 w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Preview gambar menu"
                  className="h-full w-full object-cover"
                />
                <div className="absolute right-2.5 top-2.5 flex gap-1.5">
                  <label className="cursor-pointer rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold text-[#002F63] shadow-sm hover:bg-white">
                    Ganti
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Hapus gambar menu"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                      setImageUrl(null);
                    }}
                    className="rounded-xl bg-white/90 p-1.5 text-[#DC2626] shadow-sm hover:bg-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex h-32 cursor-pointer flex-col items-center justify-center gap-1.5 px-4 text-center hover:bg-blue-50/40">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#002F63] shadow-xs">
                  <ImagePlus className="h-4 w-4" />
                </div>
                <span className="text-xs font-bold text-[#002F63]">
                  Unggah Sampul Makanan / Minuman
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
          label="Nama menu"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#334155]">Kategori</label>
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as "food" | "beverage" | "snack")
            }
            className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm"
          >
            <option value="food">Makanan Utama</option>
            <option value="beverage">Minuman</option>
            <option value="snack">Cemilan</option>
          </select>
        </div>

        <Input
          label="Harga dasar hak penjual (Rp)"
          type="number"
          min={1}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />

        <Input
          label="Deskripsi (opsional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <label className="flex items-center gap-2.5 text-sm font-semibold">
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="h-4 w-4 accent-[#16A34A]"
          />
          Menu tersedia
        </label>

        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/menu")}
          >
            Batal
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {saving ? "Menyimpan..." : "Simpan Menu"}
          </Button>
          {!isNew && (
            <Button
              type="button"
              variant="danger"
              onClick={() => setDeleteOpen(true)}
              className="ml-auto"
            >
              Hapus
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        title="Hapus menu ini?"
        description={`Menu "${name}" akan dihapus permanen dari daftar stan Anda.`}
        confirmLabel="Ya, Hapus"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </TenantShell>
  );
}
