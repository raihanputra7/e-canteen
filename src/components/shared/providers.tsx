"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useEffect, useState } from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { Toaster } from "sonner";
import { InstallPromptProvider } from "@/hooks/use-install-prompt";
import { LoadingOverlayProvider } from "@/components/ui/loading-overlay";
import { NavigationProgress } from "@/components/ui/navigation-progress";
import { PersistentTopHeaderProvider } from "@/components/ui/persistent-top-header";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            retry: 1,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );

  const [isOffline, setIsOffline] = useState(false);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setSwUpdateAvailable(true);
            }
          });
        });
      });
    }

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <InstallPromptProvider>
        <LoadingOverlayProvider>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          <Toaster position="top-center" richColors closeButton duration={3500} />
          {isOffline && (
            <div
              role="status"
              aria-live="polite"
              className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Anda sedang offline — menampilkan data tersimpan.</span>
            </div>
          )}
          {swUpdateAvailable && (
            <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#002F63] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
              <span>Versi baru tersedia</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] px-2.5 py-1 font-bold text-[#0F172A]"
              >
                <RefreshCw className="h-3 w-3" />
                Muat ulang
              </button>
            </div>
          )}
          <PersistentTopHeaderProvider>{children}</PersistentTopHeaderProvider>
        </LoadingOverlayProvider>
      </InstallPromptProvider>
    </QueryClientProvider>
  );
}
