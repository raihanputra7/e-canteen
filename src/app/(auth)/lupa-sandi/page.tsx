"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function LupaSandiPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/masuk`,
    });
    setLoading(false);
    if (error) {
      setStatus({ ok: false, msg: error.message });
    } else {
      setStatus({
        ok: true,
        msg: "Tautan atur ulang kata sandi telah dikirim ke email Anda.",
      });
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Lupa Kata Sandi" backHref="/masuk" />
      <main className="flex flex-1 flex-col px-5 py-6">
        <p className="mb-4 text-xs leading-relaxed text-[#64748B]">
          Masukkan email terdaftar Anda. Kami akan mengirimkan tautan untuk
          mengatur ulang kata sandi.
        </p>

        <form onSubmit={handleReset} className="flex flex-col gap-4">
          <Input
            label="Email"
            type="email"
            required
            placeholder="mahasiswa@unpam.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {status && (
            <p
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                status.ok
                  ? "border-green-200 bg-green-50 text-[#16A34A]"
                  : "border-red-200 bg-red-50 text-[#DC2626]"
              }`}
            >
              {status.msg}
            </p>
          )}

          <Button type="submit" fullWidth disabled={loading}>
            {loading ? "Mengirim..." : "Kirim Tautan Reset"}
          </Button>
        </form>
      </main>
    </div>
  );
}
