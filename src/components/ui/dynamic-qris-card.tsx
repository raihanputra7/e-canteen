"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { buildDynamicQris } from "@/lib/qris";
import { formatRupiah } from "@/lib/format";

interface DynamicQrisCardProps {
  staticPayload: string | null;
  fallbackImageUrl?: string | null;
  amount: number;
  title?: string;
}

export function DynamicQrisCard({
  staticPayload,
  fallbackImageUrl,
  amount,
  title = "Kantin-Pay (QRIS Dinamis)",
}: DynamicQrisCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setQrError(null);

    if (!staticPayload?.trim()) {
      setQrDataUrl(null);
      return;
    }

    try {
      const dynamicString = buildDynamicQris(staticPayload, amount);
      QRCode.toDataURL(dynamicString, {
        width: 240,
        margin: 1,
        color: { dark: "#002F63", light: "#FFFFFF" },
      })
        .then((url) => {
          if (!cancelled) setQrDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setQrError("Gagal membuat gambar QRIS.");
        });
    } catch (err) {
      setQrError(
        err instanceof Error ? err.message : "Format QRIS statis tidak valid.",
      );
      setQrDataUrl(null);
    }

    return () => {
      cancelled = true;
    };
  }, [staticPayload, amount]);

  return (
    <div className="flex flex-col items-center gap-2.5 text-center">
      <p className="text-xs font-extrabold text-[#002F63]">{title}</p>

      {qrDataUrl ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="QRIS Dinamis Kantin-Pay"
            className="h-44 w-44 object-contain"
          />
          <p className="mt-1.5 text-[10px] font-bold text-[#16A34A]">
            Nominal otomatis: {formatRupiah(amount)}
          </p>
        </div>
      ) : fallbackImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fallbackImageUrl}
          alt="QRIS Kantin-Pay"
          className="h-44 w-44 rounded-xl border bg-white object-contain p-2"
        />
      ) : (
        <div className="flex h-40 w-40 flex-col items-center justify-center rounded-xl border border-dashed border-[#002F63] bg-white p-3 text-xs font-bold text-[#002F63]">
          <span>QRIS Kantin-Pay</span>
          <span className="mt-1 text-sm">{formatRupiah(amount)}</span>
        </div>
      )}

      {qrError && (
        <p className="text-[11px] font-semibold text-[#DC2626]">{qrError}</p>
      )}
    </div>
  );
}
