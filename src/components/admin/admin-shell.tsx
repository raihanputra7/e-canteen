"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Bike,
  Grid,
  LogOut,
  Megaphone,
  ShieldCheck,
  Store,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toastNetworkError } from "@/lib/toast";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: BarChart3, exact: true },
  { href: "/admin/tenant", label: "Kelola Tenant", icon: Store },
  { href: "/admin/stan", label: "Pemetaan Stan", icon: Grid },
  { href: "/admin/kurir", label: "Validasi Kurir", icon: Bike },
  { href: "/admin/kantin-pay", label: "Kantin-Pay", icon: Wallet },
  { href: "/admin/iklan", label: "Tenant Ads", icon: Megaphone },
  { href: "/admin/moderasi", label: "Moderasi", icon: ShieldCheck },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setLogoutOpen(false);
      toast.success("Berhasil keluar dari akun admin.");
      router.push("/masuk");
      router.refresh();
    } catch {
      toastNetworkError("Gagal keluar dari akun.", handleLogout);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] md:flex-row">
      <aside className="flex w-full shrink-0 flex-col bg-[#002F63] p-4 text-white md:w-60">
        <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-4 md:block">
          <div>
            <p className="text-xs font-bold text-[#F59E0B]">Admin Kantin</p>
            <h2 className="text-base font-extrabold">Unpam Viktor</h2>
          </div>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            aria-label="Keluar"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 md:hidden"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>

        <nav className="flex flex-row gap-1.5 overflow-x-auto md:flex-col">
          {ADMIN_NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                  active
                    ? "bg-[#F59E0B] text-[#0F172A]"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="mt-4 hidden items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10 md:mt-auto md:flex"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </button>
      </aside>

      <main className="flex-1 p-4 md:p-6">{children}</main>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari akun admin?"
        description="Anda akan keluar dari dasbor admin E-Canteen Unpam Viktor."
        confirmLabel="Ya, Keluar"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}
