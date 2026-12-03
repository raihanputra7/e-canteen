"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Grid,
  LogOut,
  Megaphone,
  ShieldCheck,
  Store,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: BarChart3, exact: true },
  { href: "/admin/tenant", label: "Kelola Tenant", icon: Store },
  { href: "/admin/stan", label: "Pemetaan Stan", icon: Grid },
  { href: "/admin/iklan", label: "Tenant Ads", icon: Megaphone },
  { href: "/admin/moderasi", label: "Moderasi", icon: ShieldCheck },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/masuk");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] md:flex-row">
      <aside className="flex w-full shrink-0 flex-col bg-[#002F63] p-4 text-white md:w-60">
        <div className="mb-5 border-b border-white/15 pb-4">
          <p className="text-xs font-bold text-[#F59E0B]">Admin Kantin</p>
          <h2 className="text-base font-extrabold">Unpam Viktor</h2>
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
          onClick={handleLogout}
          className="mt-4 hidden items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10 md:mt-auto md:flex"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </button>
      </aside>

      <main className="flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
