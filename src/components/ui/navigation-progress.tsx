"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showLoading, hideLoading } = useLoadingOverlay();
  const [active, setActive] = useState(false);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setActive(false);
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    hideLoading();
  }, [pathname, searchParams, hideLoading]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      if (href !== pathname) {
        setActive(true);
        if (overlayTimerRef.current) {
          clearTimeout(overlayTimerRef.current);
        }
        overlayTimerRef.current = setTimeout(() => {
          showLoading(
            "Menyiapkan halaman",
            "Sebentar ya, mienya lagi diseduh",
          );
        }, 120);
      }
    };

    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("click", handleClick);
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
      }
    };
  }, [pathname, showLoading]);

  useEffect(() => {
    if (!active) return;
    const timeout = setTimeout(() => setActive(false), 10_000);
    return () => clearTimeout(timeout);
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden bg-transparent"
    >
      <div className="h-full w-2/3 animate-pulse bg-[#F59E0B] transition-all duration-300 motion-reduce:animate-none" />
    </div>
  );
}
