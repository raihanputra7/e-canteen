"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toastNetworkError } from "@/lib/toast";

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
          setIsAvailable(menu.is_available);
        }
      }
    });
  }, [isNew, menuId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);

    try {
      const supabase = createClient();
      const payload = {
        tenant_id: tenantId,
        name,
        category,
        price: Number(price),
        description: description || null,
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
          min={500}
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
