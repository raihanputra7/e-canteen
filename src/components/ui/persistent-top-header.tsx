"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowLeft, Bell, User } from "lucide-react";
import { HeaderDecor } from "@/components/FoodDecor";

export type HeaderMode = "hero" | "compact" | "home";
type ScrollState = "top" | "scrolled-visible" | "hidden";

export interface TopHeaderOverride {
  title?: string;
  subtitle?: string;
  backHref?: string;
  greeting?: string;
}

interface TopHeaderContextValue {
  setRouteOverride: (pathname: string, data: TopHeaderOverride | null) => void;
}

const TopHeaderContext = createContext<TopHeaderContextValue>({
  setRouteOverride: () => {},
});

interface ResolvedHeaderRoute {
  mode: HeaderMode;
  title: string;
  subtitle?: string;
  backHref?: string;
  greeting?: string;
}

const EXCLUDED_PREFIXES = [
  "/admin",
  "/papan",
  "/menu",
  "/rekap",
  "/iklan",
  "/kios",
  "/offline",
  "/menunggu-persetujuan",
];

function resolveHeaderByPathname(pathname: string): ResolvedHeaderRoute | null {
  if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }
  if (pathname === "/") {
    return { mode: "hero", title: "E-Canteen" };
  }
  if (pathname === "/beranda") {
    return {
      mode: "home",
      title: "E-Canteen Viktor",
      greeting: "Selamat datang",
    };
  }
  if (pathname === "/masuk") {
    return { mode: "compact", title: "Masuk", backHref: "/" };
  }
  if (pathname === "/daftar") {
    return { mode: "compact", title: "Registrasi", backHref: "/" };
  }
  if (pathname === "/lupa-sandi") {
    return { mode: "compact", title: "Lupa Kata Sandi", backHref: "/masuk" };
  }
  if (pathname === "/lengkapi-profil") {
    return { mode: "compact", title: "Lengkapi Profil" };
  }
  if (pathname === "/pesanan") {
    return { mode: "compact", title: "Riwayat Pesanan" };
  }
  if (pathname.startsWith("/pesanan/") && pathname.endsWith("/ulasan")) {
    const orderId = pathname.split("/")[2];
    return {
      mode: "compact",
      title: "Beri Ulasan",
      backHref: orderId ? `/pesanan/${orderId}` : "/pesanan",
    };
  }
  if (pathname.startsWith("/pesanan/")) {
    return { mode: "compact", title: "Status Pesanan", backHref: "/pesanan" };
  }
  if (pathname === "/keranjang") {
    return { mode: "compact", title: "Keranjang" };
  }
  if (pathname === "/checkout") {
    return { mode: "compact", title: "Checkout", backHref: "/keranjang" };
  }
  if (pathname === "/kantin-pay") {
    return { mode: "compact", title: "Kantin-Pay" };
  }
  if (pathname === "/profil") {
    return { mode: "compact", title: "Profil Saya" };
  }
  if (pathname === "/kurir") {
    return { mode: "compact", title: "Papan Kurir", backHref: "/profil" };
  }
  if (pathname.startsWith("/stan/")) {
    return { mode: "compact", title: "Menu Stan", backHref: "/beranda" };
  }
  return null;
}

export function useTopHeaderOverride(
  variant: "default" | "auth" | "beranda",
  data: TopHeaderOverride,
) {
  const pathname = usePathname();
  const { setRouteOverride } = useContext(TopHeaderContext);
  const { title, subtitle, backHref, greeting } = data;

  useEffect(() => {
    if (!pathname) return;
    setRouteOverride(pathname, { title, subtitle, backHref, greeting });
  }, [pathname, variant, title, subtitle, backHref, greeting, setRouteOverride]);

  useEffect(() => {
    return () => {
      if (pathname) {
        setRouteOverride(pathname, null);
      }
    };
  }, [pathname, setRouteOverride]);
}

function getTransitionConfig(
  fromMode: HeaderMode | null,
  toMode: HeaderMode,
  scrollState: ScrollState,
): { durationMs: number; easing: string } {
  if (toMode === "home" && scrollState !== "top") {
    return {
      durationMs: 340,
      easing:
        scrollState === "hidden"
          ? "cubic-bezier(0.4, 0, 0.2, 1)"
          : "cubic-bezier(0.22, 1, 0.36, 1)",
    };
  }
  if (fromMode !== null && fromMode !== toMode) {
    if (toMode === "home") {
      return {
        durationMs: 460,
        easing: "cubic-bezier(0.22, 1.08, 0.36, 1)",
      };
    }
    if (fromMode === "hero" || toMode === "hero") {
      return {
        durationMs: 500,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      };
    }
    return {
      durationMs: 420,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    };
  }
  return {
    durationMs: 340,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  };
}

export function PersistentTopHeaderProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const [overrides, setOverrides] = useState<
    Record<string, TopHeaderOverride>
  >({});
  const [scrollStateMap, setScrollStateMap] = useState<{
    pathname: string;
    state: ScrollState;
  }>({ pathname: "/beranda", state: "top" });

  const shellRef = useRef<HTMLDivElement>(null);
  const prevModeRef = useRef<HeaderMode | null>(null);
  const willChangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setRouteOverride = useCallback(
    (targetPath: string, data: TopHeaderOverride | null) => {
      setOverrides((prev) => {
        if (!data) {
          if (!(targetPath in prev)) return prev;
          const next = { ...prev };
          delete next[targetPath];
          return next;
        }
        const curr = prev[targetPath];
        if (
          curr &&
          curr.title === data.title &&
          curr.subtitle === data.subtitle &&
          curr.backHref === data.backHref &&
          curr.greeting === data.greeting
        ) {
          return prev;
        }
        return { ...prev, [targetPath]: data };
      });
    },
    [],
  );

  const baseRoute = useMemo(() => resolveHeaderByPathname(pathname), [pathname]);
  const override = overrides[pathname];
  const resolved = useMemo<ResolvedHeaderRoute | null>(() => {
    if (!baseRoute) return null;
    return {
      mode: baseRoute.mode,
      title: override?.title ?? baseRoute.title,
      subtitle: override?.subtitle ?? baseRoute.subtitle,
      backHref: override?.backHref ?? baseRoute.backHref,
      greeting: override?.greeting ?? baseRoute.greeting,
    };
  }, [baseRoute, override]);

  const mode: HeaderMode | null = resolved?.mode ?? null;
  const scrollState: ScrollState =
    mode === "home" && scrollStateMap.pathname === pathname
      ? scrollStateMap.state
      : "top";

  useEffect(() => {
    if (mode !== "home") return;

    let rafId = 0;
    let lastY = Math.max(0, window.scrollY);

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const currentY = Math.max(0, window.scrollY);

        if (currentY <= 12) {
          lastY = currentY;
          setScrollStateMap((prev) =>
            prev.pathname === pathname && prev.state === "top"
              ? prev
              : { pathname, state: "top" },
          );
          return;
        }

        const delta = currentY - lastY;
        if (Math.abs(delta) < 8) {
          return;
        }

        const nextState: ScrollState =
          delta > 0 && currentY > 80
            ? "hidden"
            : currentY <= 48
              ? "top"
              : "scrolled-visible";

        lastY = currentY;
        setScrollStateMap((prev) =>
          prev.pathname === pathname && prev.state === nextState
            ? prev
            : { pathname, state: nextState },
        );
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [mode, pathname]);

  const transition = useMemo(
    () => getTransitionConfig(prevModeRef.current, mode ?? "compact", scrollState),
    [mode, scrollState],
  );

  useEffect(() => {
    const el = shellRef.current;
    if (el) {
      el.classList.add("pheader--animating");
      if (willChangeTimerRef.current) clearTimeout(willChangeTimerRef.current);
      willChangeTimerRef.current = setTimeout(() => {
        shellRef.current?.classList.remove("pheader--animating");
      }, transition.durationMs + 80);
    }
    prevModeRef.current = mode;

    return () => {
      if (willChangeTimerRef.current) clearTimeout(willChangeTimerRef.current);
    };
  }, [mode, scrollState, transition.durationMs]);

  const contextValue = useMemo(
    () => ({ setRouteOverride }),
    [setRouteOverride],
  );

  const backdropState =
    mode === "hero"
      ? "hero"
      : mode === "home"
        ? `home-${scrollState}`
        : "compact";

  const zIndexClass =
    mode === "home" && scrollState !== "top" ? "z-40" : "z-30";

  return (
    <TopHeaderContext.Provider value={contextValue}>
      {resolved && mode && (
        <div
          ref={shellRef}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("pheader__backdrop")) {
              shellRef.current?.classList.remove("pheader--animating");
            }
          }}
          data-mode={mode}
          data-scroll={scrollState}
          style={
            {
              "--pheader-dur": `${transition.durationMs}ms`,
              "--pheader-ease": transition.easing,
            } as React.CSSProperties
          }
          className={`pheader pointer-events-none fixed left-1/2 top-0 w-full max-w-md -translate-x-1/2 ${zIndexClass}`}
        >
          {/* GPU-only translating rounded navy backdrop */}
          <div
            className={`pheader__backdrop pheader__backdrop--${backdropState} pointer-events-auto`}
          >
            <div
              className={`pheader__decor transition-opacity duration-300 ${
                mode === "hero"
                  ? "opacity-100"
                  : mode === "home"
                    ? "opacity-20"
                    : "opacity-0"
              }`}
            >
              <HeaderDecor />
            </div>
          </div>

          {/* Layer 1: Hero mode (Landing '/') */}
          <div
            aria-hidden={mode !== "hero"}
            className={`pheader__layer pheader__hero pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] pb-6 text-center text-white ${
              mode === "hero"
                ? "pheader__layer--active pointer-events-auto"
                : "pheader__layer--hidden-up pointer-events-none"
            }`}
          >
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-lg">
              <svg viewBox="0 0 64 64" className="h-10 w-10" fill="none">
                <path
                  d="M22 14c-2 3 2 5 0 8M32 12c-2 3 2 5 0 8M42 14c-2 3 2 5 0 8"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M12 28h40c0 12-8.5 21-20 21S12 40 12 28z"
                  fill="#002F5F"
                />
                <rect x="23" y="49" width="18" height="4.5" rx="2.2" fill="#002F5F" />
              </svg>
            </div>
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight">
              E-Canteen
            </h1>
            <p className="mt-0.5 text-base font-bold text-[#F59E0B]">
              Unpam Viktor
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-xs leading-snug text-slate-200">
              Pesan makanan tanpa antre di gedung kantin baru Kampus Viktor
            </p>
          </div>

          {/* Layer 2: Compact mode (/masuk, /daftar, /pesanan, etc.) */}
          <div
            aria-hidden={mode !== "compact"}
            className={`pheader__layer pheader__compact flex h-[calc(68px+env(safe-area-inset-top,0px))] items-center gap-3 px-5 pt-[env(safe-area-inset-top,0px)] text-white ${
              mode === "compact"
                ? "pheader__layer--active pointer-events-auto"
                : "pheader__layer--hidden-down pointer-events-none"
            }`}
          >
            {resolved.backHref && (
              <Link
                href={resolved.backHref}
                tabIndex={mode === "compact" ? undefined : -1}
                aria-label="Kembali"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white transition hover:bg-white/22"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            )}
            <div className="flex min-w-0 flex-1 items-baseline gap-2">
              <h2 className="truncate text-lg font-bold tracking-tight">
                {resolved.title}
              </h2>
              {resolved.subtitle && (
                <span className="truncate text-xs font-medium text-slate-300">
                  {resolved.subtitle}
                </span>
              )}
            </div>
          </div>

          {/* Layer 3: Home mode (/beranda) */}
          <div
            aria-hidden={mode !== "home" || scrollState === "hidden"}
            className={`pheader__layer pheader__home flex h-[calc(78px+env(safe-area-inset-top,0px))] items-center justify-between gap-3 px-5 pt-[env(safe-area-inset-top,0px)] text-white ${
              mode === "home"
                ? scrollState === "hidden"
                  ? "pheader__layer--hidden-scroll pointer-events-none"
                  : "pheader__layer--active pointer-events-auto"
                : "pheader__layer--hidden-down pointer-events-none"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-[#FCD34D]">
                {resolved.greeting ?? "Selamat datang"}
              </p>
              <h2 className="truncate text-lg font-extrabold leading-tight tracking-tight text-white">
                {resolved.title}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/pesanan"
                tabIndex={mode === "home" && scrollState !== "hidden" ? undefined : -1}
                aria-label="Pesanan dan notifikasi"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-white transition hover:bg-white/22"
              >
                <Bell className="h-[18px] w-[18px]" />
              </Link>
              <Link
                href="/profil"
                tabIndex={mode === "home" && scrollState !== "hidden" ? undefined : -1}
                aria-label="Profil saya"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-white transition hover:bg-white/22"
              >
                <User className="h-[18px] w-[18px]" />
              </Link>
            </div>
          </div>
        </div>
      )}
      {children}
    </TopHeaderContext.Provider>
  );
}
