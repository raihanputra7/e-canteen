"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { profileSchema } from "@/lib/validators/schemas";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";
import { toastNetworkError } from "@/lib/toast";
import type { z } from "zod";

type ProfileForm = z.infer<typeof profileSchema>;

export default function LengkapiProfilPage() {
  const router = useRouter();
  const { showLoading, hideLoading } = useLoadingOverlay();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
  });

  const onSubmit = async (values: ProfileForm) => {
    setServerError(null);
    showLoading("Menyimpan profil", "Menyiapkan beranda kantin");
    const supabase = createClient();
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        hideLoading();
        router.push("/masuk");
        return;
      }

      const { data: updated, error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: values.fullName,
            nim_nip: values.nimNip,
            phone_number: values.phoneNumber,
            is_profile_complete: true,
          },
          { onConflict: "id" },
        )
        .select("id, is_profile_complete")
        .single();

      if (error || !updated?.is_profile_complete) {
        hideLoading();
        const msg =
          error?.message ??
          "Gagal menyimpan profil. Pastikan migrasi & kebijakan RLS profiles sudah dijalankan.";
        setServerError(msg);
        toast.error(msg);
        return;
      }

      toast.success("Profil berhasil disimpan!");
      window.location.assign("/beranda");
    } catch {
      hideLoading();
      const msg = "Koneksi bermasalah saat menyimpan profil.";
      setServerError(msg);
      toastNetworkError(msg);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Lengkapi Profil" />
      <main className="flex flex-1 flex-col px-5 py-6">
        <p className="mb-5 text-xs leading-relaxed text-[#64748B]">
          Lengkapi data diri Anda sebelum melakukan pemesanan makanan di kantin.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-4">
          <Input
            label="Nama lengkap"
            placeholder="Ahmad Rizky Pratama"
            error={errors.fullName?.message}
            {...register("fullName")}
          />

          <Input
            label="NIM / NIP"
            placeholder="241011400215"
            error={errors.nimNip?.message}
            {...register("nimNip")}
          />

          <Input
            label="Nomor HP (WhatsApp)"
            placeholder="0812xxxxxxxx"
            error={errors.phoneNumber?.message}
            {...register("phoneNumber")}
          />

          <p className="text-xs text-[#64748B]">
            Nomor HP dipakai untuk konfirmasi pesanan.
          </p>

          {serverError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
              {serverError}
            </p>
          )}

          <div className="mt-auto pt-4">
            <Button type="submit" fullWidth loading={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan Profil"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
