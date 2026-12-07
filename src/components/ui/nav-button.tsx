"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";

interface NavButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href: string;
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  fullWidth?: boolean;
  loadingText?: string;
  overlayText?: string;
  overlaySubtext?: string;
  showOverlay?: boolean;
}

export function NavButton({
  href,
  variant = "primary",
  fullWidth = false,
  loadingText,
  overlayText = "Membuka halaman",
  overlaySubtext = "Sebentar ya, mienya lagi diseduh",
  showOverlay = true,
  className = "",
  children,
  onClick,
  ...props
}: NavButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { showLoading } = useLoadingOverlay();
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setPending(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPending(false), 10_000);
    return () => clearTimeout(timer);
  }, [pending]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    setPending(true);
    if (showOverlay) {
      showLoading(overlayText, overlaySubtext);
    }
    router.push(href);
  };

  return (
    <Button
      type="button"
      variant={variant}
      fullWidth={fullWidth}
      loading={pending}
      className={className}
      onClick={handleClick}
      {...props}
    >
      {pending && loadingText ? loadingText : children}
    </Button>
  );
}
