"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validators/schemas";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { z } from "zod";

type RegisterForm = z.infer<typeof registerSchema>;

export default function DaftarPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    setInfoMessage(null);
    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    if (data.session) {
      router.push("/lengkapi-profil");
      router.refresh();
    } else {
      setInfoMessage(
        "Pendaftaran berhasil! Silakan periksa email Anda untuk verifikasi lalu masuk.",
      );
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Registrasi" backHref="/" />
      <main className="flex flex-1 flex-col px-5 py-5">
        <div className="mb-4 flex gap-2">
          <span className="rounded-full bg-[#002F63] px-4 py-1.5 text-xs font-bold text-white">
            Email
          </span>
          <span
            title="Pendaftaran WhatsApp segera hadir"
            className="cursor-not-allowed rounded-full border border-slate-300 bg-slate-100 px-4 py-1.5 text-xs font-semibold text-slate-400"
          >
            Nomor WhatsApp (Segera hadir)
          </span>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-3.5">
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
            Setelah mendaftar, lengkapi profil (nama lengkap, NIM/NIP, dan nomor HP WhatsApp).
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
            <Button type="submit" fullWidth disabled={isSubmitting}>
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
