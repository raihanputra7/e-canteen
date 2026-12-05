"use client";

import { useEffect, useState } from "react";
import { Bike, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { courierApplicationSchema } from "@/lib/validators/schemas";
import { Button } from "@/components/ui/button";
import { toastNetworkError } from "@/lib/toast";
import { compressImageFile } from "@/lib/image-compress";

interface CourierRegisterModalProps {
  open: boolean;
  defaultNim?: string;
  isReapply?: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

export function CourierRegisterModal({
  open,
  defaultNim = "",
  isReapply = false,
  onClose,
  onSubmitted,
}: CourierRegisterModalProps) {
  const [nim, setNim] = useState(defaultNim);
  const [kelas, setKelas] = useState("");
  const [prodi, setProdi] = useState("");
  const [ktmFile, setKtmFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultNim && !nim) {
      setNim(defaultNim);
    }
  }, [defaultNim, nim]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      const msg = "Foto KTM harus berformat JPG, PNG, atau WebP.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      const msg = "Ukuran foto KTM maksimal 3 MB.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setKtmFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = courierApplicationSchema.safeParse({ nim, kelas, prodi });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Data belum lengkap.";
      setErrorMsg(msg);
      return;
    }
    if (!ktmFile) {
      setErrorMsg("Foto KTM wajib diunggah untuk validasi admin.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setErrorMsg("Sesi habis, silakan masuk ulang.");
        return;
      }

      const uploadFile = await compressImageFile(ktmFile);
      const ext = uploadFile.name.split(".").pop() ?? "jpg";
      const ktmPath = `${user.id}/ktm-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("courier-ktm")
        .upload(ktmPath, uploadFile, { upsert: true });

      if (uploadErr) {
        setErrorMsg(uploadErr.message);
        toast.error(uploadErr.message);
        return;
      }

      const payload = {
        user_id: user.id,
        nim: parsed.data.nim,
        kelas: parsed.data.kelas,
        prodi: parsed.data.prodi,
        ktm_path: ktmPath,
        status: "pending" as const,
        rejection_reason: null,
      };

      const { error: dbErr } = isReapply
        ? await supabase
            .from("couriers")
            .update(payload)
            .eq("user_id", user.id)
        : await supabase
            .from("couriers")
            .upsert(payload, { onConflict: "user_id" });

      if (dbErr) {
        setErrorMsg(dbErr.message);
        toast.error(dbErr.message);
        return;
      }

      toast.success("Pengajuan kurir terkirim! Menunggu validasi KTM oleh admin.");
      onSubmitted();
      onClose();
    } catch {
      const msg = "Koneksi bermasalah saat mengirim pengajuan kurir.";
      setErrorMsg(msg);
      toastNetworkError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-3 backdrop-blur-[1px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="courier-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl"
      >
        {/* Compact Header */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#D97706]">
              <Bike className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="courier-modal-title"
                className="text-sm font-extrabold leading-tight text-[#0F172A]"
              >
                {isReapply ? "Ajukan Ulang Kurir" : "Daftar Jadi Kurir"}
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Verifikasi identitas mahasiswa (KTM)
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup form kurir"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Zero-scroll compact form */}
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="courier-nim"
                className="mb-1 block text-[11px] font-bold text-[#334155]"
              >
                NIM
              </label>
              <input
                id="courier-nim"
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                placeholder="241011400215"
                required
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#002F63] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="courier-kelas"
                className="mb-1 block text-[11px] font-bold text-[#334155]"
              >
                Kelas
              </label>
              <input
                id="courier-kelas"
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="05TPLP001"
                required
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#002F63] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="courier-prodi"
              className="mb-1 block text-[11px] font-bold text-[#334155]"
            >
              Program Studi (Prodi)
            </label>
            <input
              id="courier-prodi"
              value={prodi}
              onChange={(e) => setProdi(e.target.value)}
              placeholder="Contoh: Teknik Informatika"
              required
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#002F63] focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-bold text-[#334155]">
              Upload Foto KTM
            </span>
            <label className="flex h-16 cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[#002F63]/40 bg-slate-50 px-3 hover:bg-blue-50/40">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Preview KTM"
                  className="h-11 w-16 shrink-0 rounded-lg border object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#002F63] shadow-xs">
                  <Upload className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#002F63]">
                  {ktmFile ? ktmFile.name : "Pilih foto KTM (JPG/PNG/WebP)"}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  Maksimal 3 MB · Pastikan NIM & foto jelas
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#DC2626]">
              {errorMsg}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              fullWidth
              disabled={submitting}
              onClick={onClose}
              className="min-h-[42px] py-2 text-xs"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={submitting}
              className="min-h-[42px] py-2 text-xs"
            >
              {submitting ? "Mengirim..." : "Kirim Pengajuan"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
