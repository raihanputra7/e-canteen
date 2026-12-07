"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Store, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validators/schemas";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";
import { toastNetworkError } from "@/lib/toast";
import type { z } from "zod";

type RegisterForm = z.input<typeof registerSchema>;

export default function DaftarPage() {
  const router = useRouter();
  const { showLoading, hideLoading } = useLoadingOverlay();
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "buyer",
      email: "",
      password: "",
      confirmPassword: "",
      fullName: "",
      tenantName: "",
      phoneNumber: "",
    },
  });

  const selectedRole = watch("role") ?? "buyer";

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    setInfoMessage(null);
    showLoading("Mendaftarkan akun", "Sebentar ya, sedang memproses data");
    const supabase = createClient();

    try {
      const isTenant = values.role === "tenant";
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: {
            requested_role: isTenant ? "tenant" : "buyer",
            full_name: values.fullName?.trim() || "",
            tenant_name: isTenant ? values.tenantName?.trim() || "" : undefined,
            phone_number: isTenant ? values.phoneNumber?.trim() || "" : undefined,
          },
        },
      });

      if (error) {
        hideLoading();
        setServerError(error.message);
        toast.error(error.message);
        return;
      }

      if (data.session) {
        if (isTenant) {
          toast.success("Pendaftaran penjual berhasil! Menunggu persetujuan admin.");
          router.push("/menunggu-persetujuan");
        } else {
          toast.success("Pendaftaran berhasil! Silakan lengkapi profil Anda.");
          router.push("/lengkapi-profil");
        }
        router.refresh();
      } else {
        hideLoading();
        const msg = isTenant
          ? "Pendaftaran penjual berhasil! Periksa email untuk verifikasi, lalu tunggu persetujuan admin."
          : "Pendaftaran berhasil! Silakan periksa email Anda untuk verifikasi lalu masuk.";
        setInfoMessage(msg);
        toast.success(msg);
      }
    } catch {
      hideLoading();
      const errMsg = "Koneksi bermasalah saat mendaftar.";
      setServerError(errMsg);
      toastNetworkError(errMsg);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Registrasi" backHref="/" variant="auth" />
      <main className="auth-form-enter flex flex-1 flex-col px-5 py-5">
        {/* Role selector: Buyer vs Tenant (never Admin) */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-bold text-[#334155]">Daftar sebagai</p>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Daftar sebagai">
            <button
              type="button"
              role="radio"
              aria-checked={selectedRole === "buyer"}
              onClick={() => setValue("role", "buyer", { shouldValidate: true })}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                selectedRole === "buyer"
                  ? "border-2 border-[#002F63] bg-blue-50 text-[#002F63]"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <User className="h-4 w-4" />
              <span>Pembeli</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={selectedRole === "tenant"}
              onClick={() => setValue("role", "tenant", { shouldValidate: true })}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                selectedRole === "tenant"
                  ? "border-2 border-[#002F63] bg-blue-50 text-[#002F63]"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <Store className="h-4 w-4" />
              <span>Penjual (Tenant)</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-3.5">
          {selectedRole === "tenant" && (
            <>
              <Input
                label="Nama stan / kios"
                placeholder="Contoh: Warung Bu Sari"
                error={errors.tenantName?.message}
                {...register("tenantName")}
              />
              <Input
                label="Nama pemilik (opsional)"
                placeholder="Nama lengkap pemilik stan"
                error={errors.fullName?.message}
                {...register("fullName")}
              />
              <Input
                label="Nomor HP / WhatsApp"
                placeholder="0812xxxxxxxx"
                error={errors.phoneNumber?.message}
                {...register("phoneNumber")}
              />
            </>
          )}

          <Input
            label="Email"
            type="email"
            placeholder={
              selectedRole === "tenant"
                ? "penjual@unpam.ac.id"
                : "mahasiswa@unpam.ac.id"
            }
            error={errors.email?.message}
            {...register("email")}
          />

          <Input
            label="Kata sandi"
            type="password"
            placeholder="Minimal 8 karakter"
            error={errors.password?.message}
            {...register("password")}
          />

          <Input
            label="Konfirmasi kata sandi"
            type="password"
            placeholder="Ulangi kata sandi"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-relaxed text-slate-600">
            {selectedRole === "tenant"
              ? "Akun penjual berstatus menunggu persetujuan admin kantin sebelum dapat membuka papan pesanan penjual."
              : "Setelah mendaftar, lengkapi profil (nama lengkap, NIM/NIP, dan nomor HP WhatsApp)."}
          </p>

          {serverError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
              {serverError}
            </p>
          )}
          {infoMessage && (
            <p className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-semibold text-[#16A34A]">
              {infoMessage}
            </p>
          )}

          <div className="mt-auto flex flex-col gap-3 pt-4">
            <Button type="submit" fullWidth loading={isSubmitting}>
              {isSubmitting ? "Mendaftarkan..." : "Daftar"}
            </Button>

            <p className="text-center text-xs text-[#64748B]">
              Sudah punya akun?{" "}
              <Link href="/masuk" className="font-bold text-[#002F63] hover:underline">
                Masuk
              </Link>
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
