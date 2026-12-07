"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Receipt, ShoppingCart, User, Wallet } from "lucide-react";
import { useCartStore } from "@/stores/cart";

export function BottomNav() {
  const pathname = usePathname();
  const totalItems = useCartStore((s) =>
    s.items.reduce((acc, item) => acc + item.quantity, 0),
  );

  const items = [
    { href: "/beranda", label: "Beranda", icon: Home },
    { href: "/pesanan", label: "Pesanan", icon: Receipt },
    { href: "/keranjang", label: "Keranjang", icon: ShoppingCart, badge: totalItems },
    { href: "/kantin-pay", label: "Kantin-Pay", icon: Wallet },
    { href: "/profil", label: "Profil", icon: User },
  ];

  return (
    <nav
      aria-label="Navigasi utama pembeli"
      className="floating-nav fixed bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] left-1/2 z-50 w-[calc(100%-28px)] max-w-[calc(28rem-28px)] -translate-x-1/2 p-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[10px] transition-colors duration-200 ${
                active
                  ? "bg-[#002F5F] font-bold text-white shadow-xs"
                  : "font-semibold text-[#64748B] hover:bg-slate-100/70 hover:text-[#002F5F]"
              }`}
            >
              <div className="relative">
                <Icon className="h-[19px] w-[19px]" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-extrabold text-[#0F172A]">
                    {item.badge}
                  </span>
                ) : null}
              </div>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
