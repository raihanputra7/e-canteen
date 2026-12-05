"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";

interface DeliveryProofModalProps {
  open: boolean;
  orderId: string | null;
  orderCode: string | null;
  onClose: () => void;
  onCompleted: () => void;
}

export function DeliveryProofModal({
  open,
  orderId,
  orderCode,
  onClose,
  onCompleted,
}: DeliveryProofModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const resetAndClose = useCallback(() => {
    stopCamera();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProofFile(null);
    setPreviewUrl(null);
    setCameraError(null);
    onClose();
  }, [stopCamera, previewUrl, onClose]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !uploading) {
        resetAndClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopCamera();
    };
  }, [open, uploading, resetAndClose, stopCamera]);

  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [stopCamera, previewUrl]);

  if (!open || !orderId) return null;

  const openCamera = async () => {
    setCameraError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setProofFile(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Kamera browser tidak didukung. Gunakan tombol 'Kamera HP / Pilih Foto' di bawah.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        "Izin kamera ditolak atau tidak tersedia. Gunakan tombol 'Kamera HP / Pilih Foto'.",
      );
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast.error("Kamera belum siap. Tunggu sebentar lalu jepret lagi.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error("Gagal mengambil gambar dari kamera.");
          return;
        }
        const file = new File([blob], `bukti-antar-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setProofFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        stopCamera();
      },
      "image/jpeg",
      0.85,
    );
  };

  const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    stopCamera();

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format foto harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProofFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadAndFinish = async () => {
    if (!proofFile || !orderId) return;
    setUploading(true);
    try {
      const supabase = createClient();
      const uploadFile = await compressImageFile(proofFile);
      const ext = uploadFile.name.split(".").pop() ?? "jpg";
      const path = `${orderId}/proof-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("delivery-proofs")
        .upload(path, uploadFile);

      if (uploadErr) {
        toast.error(`Gagal unggah bukti foto: ${uploadErr.message}`);
        return;
      }

      const { error: rpcErr } = await supabase.rpc("update_delivery_status", {
        p_order_id: orderId,
        p_next_status: "delivered",
        p_proof_path: path,
      });

      if (rpcErr) {
        toast.error(rpcErr.message);
        return;
      }

      toast.success(
        `Bukti foto terunggah! Pengantaran ${orderCode ?? ""} selesai.`,
      );
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setProofFile(null);
      setPreviewUrl(null);
      onCompleted();
      onClose();
    } catch {
      toastNetworkError("Koneksi bermasalah saat mengunggah bukti pengantaran.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-3 backdrop-blur-[1px]"
      onClick={() => {
        if (!uploading) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delivery-proof-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2
              id="delivery-proof-title"
              className="text-sm font-extrabold text-[#0F172A]"
            >
              Bukti Foto Pengantaran {orderCode ? `· ${orderCode}` : ""}
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Wajib jepret foto serah-terima pesanan sebelum diselesaikan
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup modal bukti pengantaran"
            disabled={uploading}
            onClick={resetAndClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Camera Viewfinder / Photo Preview */}
        <div className="mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          {cameraActive ? (
            <div className="relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-56 w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-3 flex justify-center">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F59E0B] px-5 py-2.5 text-xs font-extrabold text-[#0F172A] shadow-lg active:scale-95"
                >
                  <Camera className="h-4 w-4" />
                  Jepret Foto
                </button>
              </div>
            </div>
          ) : previewUrl ? (
            <div className="relative bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Preview bukti pengantaran"
                className="h-56 w-full object-cover"
              />
              <button
                type="button"
                onClick={openCamera}
                className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-[#002F63] shadow-sm"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Jepret Ulang
              </button>
            </div>
          ) : (
            <div className="flex h-44 flex-col items-center justify-center gap-2.5 bg-slate-50 px-4 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-[#D97706]">
                <Camera className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-[#334155]">
                Ambil foto pesanan saat diserahkan ke pembeli
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={openCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#002F63] px-3.5 py-2 text-xs font-bold text-white"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Buka Kamera
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#002F63] bg-white px-3.5 py-2 text-xs font-bold text-[#002F63]">
                  <Upload className="h-3.5 w-3.5" />
                  Kamera HP / Foto
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handleFileFallback}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="mb-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] font-semibold text-amber-900">
            <p>{cameraError}</p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#002F63] px-3 py-1.5 text-xs font-bold text-white">
              <Upload className="h-3.5 w-3.5" />
              Kamera HP / Pilih Foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFileFallback}
                className="hidden"
              />
            </label>
          </div>
        )}

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            fullWidth
            disabled={uploading}
            onClick={resetAndClose}
            className="min-h-[44px] py-2 text-xs"
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            fullWidth
            disabled={!proofFile}
            loading={uploading}
            onClick={handleUploadAndFinish}
            className="min-h-[44px] py-2 text-xs"
          >
            <CheckCircle2 className="h-4 w-4" />
            {uploading ? "Mengunggah..." : "Unggah & Selesaikan"}
          </Button>
        </div>
      </div>
    </div>
  );
}
