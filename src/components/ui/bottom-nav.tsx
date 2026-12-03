"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Receipt, ShoppingCart, User } from "lucide-react";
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
    { href: "/profil", label: "Profil", icon: User },
  ];

  return (
    <nav
      aria-label="Navigasi utama pembeli"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                active ? "text-[#002F63] font-bold" : "text-[#64748B]"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-extrabold text-[#0F172A]">
                    {item.badge}
                  </span>
                ) : null}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
