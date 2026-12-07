"use client";

import { useTopHeaderOverride } from "@/components/ui/persistent-top-header";

interface NavyHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  variant?: "default" | "auth" | "beranda";
  greeting?: string;
}

export function NavyHeader({
  title,
  subtitle,
  backHref,
  variant = "default",
  greeting,
}: NavyHeaderProps) {
  useTopHeaderOverride(variant, { title, subtitle, backHref, greeting });

  if (variant === "beranda") {
    return null;
  }

  return <div className="pheader-spacer-compact" aria-hidden="true" />;
}
