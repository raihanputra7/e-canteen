"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toastNetworkError } from "@/lib/toast";

export default function ProfilPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
    try {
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

      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Profil berhasil disimpan.");
      }
    } catch {
      toastNetworkError("Gagal menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setLogoutOpen(false);
      toast.success("Anda telah keluar dari akun.");
      router.push("/masuk");
      router.refresh();
    } catch {
      toastNetworkError("Gagal keluar dari akun.", handleLogout);
    } finally {
      setLoggingOut(false);
    }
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

          <div className="mt-auto flex flex-col gap-2.5 pt-4">
            <Button type="submit" variant="primary" fullWidth loading={saving}>
              {saving ? "Menyimpan..." : "Simpan Profil"}
            </Button>
            <Button
              type="button"
              variant="danger"
              fullWidth
              onClick={() => setLogoutOpen(true)}
            >
              Keluar
            </Button>
          </div>
        </form>
      </main>

      <BottomNav />

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari akun?"
        description="Anda akan keluar dari sesi pembeli E-Canteen Unpam Viktor."
        confirmLabel="Ya, Keluar"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}
