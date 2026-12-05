"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NoodleLoader } from "@/components/ui/noodle-loader";

interface LoadingOverlayContextValue {
  isLoading: boolean;
  showLoading: (text?: string, subtext?: string) => void;
  hideLoading: () => void;
}

const LoadingOverlayContext = createContext<LoadingOverlayContextValue>({
  isLoading: false,
  showLoading: () => {},
  hideLoading: () => {},
});

function RouteChangeListener({ onRouteChange }: { onRouteChange: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    onRouteChange();
  }, [pathname, searchParams, onRouteChange]);

  return null;
}

export function LoadingOverlayProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<{
    visible: boolean;
    text: string;
    subtext: string;
  }>({
    visible: false,
    text: "Menyiapkan halaman",
    subtext: "Sebentar ya, mienya lagi diseduh",
  });

  const showLoading = useCallback(
    (
      text = "Menyiapkan halaman",
      subtext = "Sebentar ya, mienya lagi diseduh",
    ) => {
      setState({ visible: true, text, subtext });
    },
    [],
  );

  const hideLoading = useCallback(() => {
    setState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  useEffect(() => {
    if (!state.visible) return;
    const safety = setTimeout(() => {
      setState((prev) => ({ ...prev, visible: false }));
    }, 12_000);
    return () => clearTimeout(safety);
  }, [state.visible]);

  return (
    <LoadingOverlayContext.Provider
      value={{ isLoading: state.visible, showLoading, hideLoading }}
    >
      <Suspense fallback={null}>
        <RouteChangeListener onRouteChange={hideLoading} />
      </Suspense>
      {children}
      {state.visible && (
        <NoodleLoader
          overlay
          compact
          text={state.text}
          subtext={state.subtext}
        />
      )}
    </LoadingOverlayContext.Provider>
  );
}

export function useLoadingOverlay() {
  return useContext(LoadingOverlayContext);
}
