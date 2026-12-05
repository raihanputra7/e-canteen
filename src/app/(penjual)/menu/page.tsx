"use client";

import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/format";
import { TenantShell } from "@/components/penjual/tenant-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toastNetworkError } from "@/lib/toast";

interface MenuItem {
  id: string;
  name: string;
  category: "food" | "beverage" | "snack";
  price: number;
  is_available: boolean;
}

const CAT_LABEL = {
  food: "Makanan Utama",
  beverage: "Minuman",
  snack: "Cemilan",
};

export default function KelolaMenuPage() {
  const [tenantName, setTenantName] = useState("Memuat...");
  const [boothCode, setBoothCode] = useState("—");
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadMenus = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, booths!tenants_booth_id_fkey(code)")
        .eq("owner_id", user.id)
        .single();
      if (!tenant) return;
      setTenantName(tenant.name);
      const b = Array.isArray(tenant.booths) ? tenant.booths[0] : tenant.booths;
      setBoothCode(b?.code ?? "—");

      const { data, error } = await supabase
        .from("menus")
        .select("id, name, category, price, is_available")
        .eq("tenant_id", tenant.id)
        .order("name");
      if (error) {
        toastNetworkError("Gagal memuat daftar menu.", loadMenus);
      } else {
        setMenus((data as MenuItem[]) ?? []);
      }
    } catch {
      toastNetworkError("Koneksi bermasalah saat memuat menu.", loadMenus);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  const toggleAvailability = async (menu: MenuItem) => {
    const nextVal = !menu.is_available;
    setMenus((prev) =>
      prev.map((m) => (m.id === menu.id ? { ...m, is_available: nextVal } : m)),
    );
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("menus")
        .update({ is_available: nextVal })
        .eq("id", menu.id);

      if (error) {
        setMenus((prev) =>
          prev.map((m) =>
            m.id === menu.id ? { ...m, is_available: menu.is_available } : m,
          ),
        );
        toast.error(error.message);
      } else {
        toast.success(
          `${menu.name} ditandai ${nextVal ? "Tersedia" : "Habis"}.`,
        );
      }
    } catch {
      setMenus((prev) =>
        prev.map((m) =>
          m.id === menu.id ? { ...m, is_available: menu.is_available } : m,
        ),
      );
      toastNetworkError("Gagal mengubah ketersediaan menu.", () =>
        toggleAvailability(menu),
      );
    }
  };

  const filtered = menus.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <TenantShell tenantName={tenantName} boothCode={boothCode}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#0F172A]">Kelola Menu</h1>
        <Link href="/menu/baru">
          <Button variant="primary">
            <Plus className="h-4 w-4" />
            Tambah Menu
          </Button>
        </Link>
      </div>

      <div className="mb-4 flex max-w-sm items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari menu..."
          className="w-full text-sm focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-xs font-bold text-[#334155]">
              <tr>
                <th className="px-4 py-3">Menu</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Harga Dasar</th>
                <th className="px-4 py-3">Ketersediaan</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-bold text-[#0F172A]">
                    {m.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">
                    {CAT_LABEL[m.category]}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatRupiah(Number(m.price))}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={m.is_available}
                      onClick={() => toggleAvailability(m)}
                      className="inline-flex items-center gap-2"
                    >
                      <span
                        className={`relative h-6 w-11 rounded-full transition-colors ${
                          m.is_available ? "bg-[#16A34A]" : "bg-slate-400"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                            m.is_available ? "left-[22px]" : "left-0.5"
                          }`}
                        />
                      </span>
                      <span className="text-xs font-bold">
                        {m.is_available ? "Tersedia" : "Habis"}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/menu/${m.id}`}
                      className="text-xs font-bold text-[#002F63] hover:underline"
                    >
                      Ubah
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </TenantShell>
  );
}
