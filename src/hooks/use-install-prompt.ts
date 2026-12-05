"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallPromptContextValue {
  canInstall: boolean;
  isStandalone: boolean;
  isInstalled: boolean;
  isIos: boolean;
  shouldShowInstallCard: boolean;
  promptInstall: () => Promise<{
    outcome: "accepted" | "dismissed" | "unavailable";
  }>;
}

const InstallPromptContext = createContext<InstallPromptContextValue>({
  canInstall: false,
  isStandalone: false,
  isInstalled: false,
  isIos: false,
  shouldShowInstallCard: true,
  promptInstall: async () => ({ outcome: "unavailable" }),
});

export function InstallPromptProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const checkStandalone = () => {
      const standalone =
        mediaQuery.matches ||
        ("standalone" in window.navigator &&
          (window.navigator as Navigator & { standalone?: boolean })
            .standalone === true);
      setIsStandalone(standalone);
      if (standalone) {
        setIsInstalled(true);
      }
    };

    checkStandalone();
    mediaQuery.addEventListener("change", checkStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      toast.success("Aplikasi E-Canteen berhasil dipasang ke layar utama!");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener("change", checkStandalone);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<{
    outcome: "accepted" | "dismissed" | "unavailable";
  }> => {
    if (!deferredPrompt) {
      return { outcome: "unavailable" };
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      setIsInstalled(true);
      return { outcome: "accepted" };
    }
    return { outcome: "dismissed" };
  }, [deferredPrompt]);

  const shouldShowInstallCard = !isStandalone && !isInstalled;

  return createElement(
    InstallPromptContext.Provider,
    {
      value: {
        canInstall: Boolean(deferredPrompt),
        isStandalone,
        isInstalled,
        isIos,
        shouldShowInstallCard,
        promptInstall,
      },
    },
    children,
  );
}

export function useInstallPrompt() {
  return useContext(InstallPromptContext);
}
