"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  getLastHeaderState,
  setLastHeaderState,
  type HeaderVariant,
} from "@/lib/header-transition";

interface NavyHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  variant?: Exclude<HeaderVariant, "hero">;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function NavyHeader({
  title,
  subtitle,
  backHref,
  variant = "default",
}: NavyHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const prev = getLastHeaderState();
    const targetHeight = el.offsetHeight;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let anim: Animation | undefined;

    if (!reduced && typeof el.animate === "function") {
      if (variant === "auth" && prev?.variant === "hero") {
        const startPad = Math.min(
          180,
          Math.max(64, prev.height - targetHeight + 15),
        );
        anim = el.animate(
          [
            { paddingBottom: `${startPad}px`, transform: "translateY(0)" },
            { paddingBottom: "15px", transform: "translateY(0)" },
          ],
          { duration: 440, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      } else if (variant === "auth" && prev?.variant !== "auth") {
        anim = el.animate(
          [{ paddingBottom: "28px" }, { paddingBottom: "15px" }],
          { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      } else if (
        variant === "beranda" &&
        (!prev || prev.variant === "auth" || prev.variant === "hero")
      ) {
        anim = el.animate(
          [
            { paddingBottom: "8px", transform: "translateY(-10px)" },
            { paddingBottom: "22px", transform: "translateY(0)" },
          ],
          { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
    }

    setLastHeaderState(variant, targetHeight);

    return () => {
      anim?.cancel();
      if (headerRef.current) {
        setLastHeaderState(variant, headerRef.current.offsetHeight);
      }
    };
  }, [variant]);

  return (
    <header
      ref={headerRef}
      className={`app-header app-header--${variant} sticky top-0 z-30 will-change-[transform,padding]`}
    >
      <div className="mx-auto flex max-w-md items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <span className="truncate text-xs font-medium text-slate-300">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
