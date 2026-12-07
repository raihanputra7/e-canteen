"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validators/schemas";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLoadingOverlay } from "@/components/ui/loading-overlay";
import { toastNetworkError } from "@/lib/toast";
import type { z } from "zod";

type LoginForm = z.input<typeof loginSchema>;

export default function MasukPage() {
  const router = useRouter();
  const { showLoading, hideLoading } = useLoadingOverlay();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const rememberMe = watch("rememberMe") ?? true;

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    showLoading("Masuk ke akun", "Sebentar ya, sedang memuat halaman tujuan");
    const supabase = createClient();
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error || !data.user) {
        hideLoading();
        setServerError("Email atau kata sandi salah.");
        toast.error("Email atau kata sandi salah.");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_profile_complete, tenant_approval_status")
        .eq("id", data.user.id)
        .single();

      toast.success("Berhasil masuk!");

      if (profile?.role === "admin") {
        router.push("/admin");
      } else if (profile?.role === "tenant") {
        if (profile.tenant_approval_status === "approved") {
          router.push("/papan");
        } else {
          router.push("/menunggu-persetujuan");
        }
      } else if (!profile?.is_profile_complete) {
        router.push("/lengkapi-profil");
      } else {
        router.push("/beranda");
      }
      router.refresh();
    } catch {
      hideLoading();
      const msg = "Gagal terhubung ke server. Periksa koneksi internet Anda.";
      setServerError(msg);
      toastNetworkError(msg);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Masuk" backHref="/" variant="auth" />
      <main className="auth-form-enter flex flex-1 flex-col px-5 py-6">
        {/* Small logo */}
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
            <svg viewBox="0 0 64 64" className="h-10 w-10" fill="none">
              <path
                d="M22 14c-2 3 2 5 0 8M32 12c-2 3 2 5 0 8M42 14c-2 3 2 5 0 8"
                stroke="#F59E0B"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M12 28h40c0 12-8.5 21-20 21S12 40 12 28z"
                fill="#002F63"
              />
              <rect x="23" y="49" width="18" height="4.5" rx="2.2" fill="#002F63" />
            </svg>
          </div>
          <p className="text-sm font-extrabold text-[#002F63]">
            E-Canteen <span className="text-[#F59E0B]">Unpam Viktor</span>
          </p>
        </div>

        {/* Segmented pills */}
        <div className="mb-4 flex gap-2">
          <span className="rounded-full bg-[#002F63] px-4 py-1.5 text-xs font-bold text-white">
            Email
          </span>
          <span
            title="Login WhatsApp segera hadir"
            className="cursor-not-allowed rounded-full border border-slate-300 bg-slate-100 px-4 py-1.5 text-xs font-semibold text-slate-400"
          >
            Nomor WhatsApp (Segera hadir)
          </span>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-4">
          <Input
            label="Email"
            type="email"
            placeholder="mahasiswa@unpam.ac.id"
            error={errors.email?.message}
            {...register("email")}
          />

          <Input
            label="Kata sandi"
            type="password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register("password")}
          />

          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <button
                type="button"
                role="switch"
                aria-checked={rememberMe}
                onClick={() => setValue("rememberMe", !rememberMe)}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  rememberMe ? "bg-[#16A34A]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    rememberMe ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
              Tetap masuk
            </label>
            <Link
              href="/lupa-sandi"
              className="text-xs font-bold text-[#002F63] hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </div>

          {serverError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
              {serverError}
            </p>
          )}

          <Button type="submit" fullWidth loading={isSubmitting}>
            {isSubmitting ? "Memproses..." : "Masuk"}
          </Button>

          <p className="text-center text-xs text-[#64748B]">
            Belum punya akun?{" "}
            <Link href="/daftar" className="font-bold text-[#002F63] hover:underline">
              Daftar
            </Link>
          </p>

          <p className="mt-auto pt-6 text-center text-[11px] text-[#64748B]">
            Pembeli, penjual, dan admin masuk melalui halaman ini
          </p>
        </form>
      </main>
    </div>
  );
}
