"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ProfilPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase
        .from("profiles")
        .select("full_name, nim_nip, phone_number")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data) {
            setFullName(data.full_name ?? "");
            setNimNip(data.nim_nip ?? "");
            setPhoneNumber(data.phone_number ?? "");
          }
        });
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        nim_nip: nimNip,
        phone_number: phoneNumber,
        is_profile_complete: true,
      })
      .eq("id", user.id);

    setSaving(false);
    setMsg(error ? error.message : "Profil berhasil disimpan.");
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/masuk");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-24">
      <NavyHeader title="Profil Saya" />

      <main className="flex flex-1 flex-col px-5 py-5">
        <div className="mb-5 flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#002F63] text-xl font-extrabold text-white">
            {fullName ? fullName.slice(0, 2).toUpperCase() : "EC"}
          </div>
          <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold text-[#002F63]">
            Peran: Pembeli
          </span>
        </div>

        <form onSubmit={handleSave} className="flex flex-1 flex-col gap-3.5">
          <Input
            label="Nama lengkap"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            label="NIM / NIP"
            value={nimNip}
            onChange={(e) => setNimNip(e.target.value)}
            required
          />
          <Input
            label="Nomor HP (WhatsApp)"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            required
          />

          {msg && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
              {msg}
            </p>
          )}

          <div className="mt-auto flex flex-col gap-2.5 pt-4">
            <Button type="submit" variant="primary" fullWidth disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Profil"}
            </Button>
            <Button
              type="button"
              variant="danger"
              fullWidth
              onClick={handleLogout}
            >
              Keluar
            </Button>
          </div>
        </form>
      </main>

      <BottomNav />
    </div>
  );
}
