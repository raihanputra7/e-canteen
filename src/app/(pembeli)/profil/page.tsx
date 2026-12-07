"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bike, CheckCircle2, Clock, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NavButton } from "@/components/ui/nav-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CourierRegisterModal } from "@/components/pembeli/courier-register-modal";
import { toastNetworkError } from "@/lib/toast";
import type { Courier, CourierRating } from "@/types/database";

export default function ProfilPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [courier, setCourier] = useState<Courier | null>(null);
  const [courierRating, setCourierRating] = useState<CourierRating | null>(null);
  const [courierModalOpen, setCourierModalOpen] = useState(false);

  const loadProfileData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: prof }, { data: cData }, { data: rData }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, nim_nip, phone_number")
          .eq("id", user.id)
          .single(),
        supabase
          .from("couriers")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("courier_ratings")
          .select("courier_id, average_rating, review_count, completed_deliveries")
          .eq("courier_id", user.id)
          .maybeSingle(),
      ]);

    if (prof) {
      setFullName(prof.full_name ?? "");
      setNimNip(prof.nim_nip ?? "");
      setPhoneNumber(prof.phone_number ?? "");
    }
    setCourier((cData as Courier | null) ?? null);
    setCourierRating((rData as CourierRating | null) ?? null);
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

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
    <div className="pb-floating-nav mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Profil Saya" />

      <main className="flex flex-1 flex-col gap-4 px-5 py-5">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#002F63] text-xl font-extrabold text-white">
            {fullName ? fullName.slice(0, 2).toUpperCase() : "EC"}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold text-[#002F63]">
              Peran: Pembeli
            </span>
            {courier?.status === "approved" && (
              <span className="rounded-full bg-green-100 px-3 py-0.5 text-xs font-bold text-[#16A34A]">
                Kurir Aktif
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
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

          <Button type="submit" variant="primary" fullWidth loading={saving}>
            {saving ? "Menyimpan..." : "Simpan Profil"}
          </Button>
        </form>

        {/* Student Courier Registration / Status Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-[#D97706]">
                <Bike className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">
                  Kurir Mahasiswa
                </h2>
                <p className="text-[11px] text-[#64748B]">
                  Antar pesanan di area kampus & dapatkan ongkir
                </p>
              </div>
            </div>
          </div>

          {!courier ? (
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => setCourierModalOpen(true)}
            >
              <Bike className="h-4 w-4" />
              Daftar Jadi Kurir
            </Button>
          ) : courier.status === "pending" ? (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                <Clock className="h-4 w-4" />
                <span>Menunggu Validasi Admin</span>
              </div>
              <p className="text-[11px] text-amber-900">
                NIM {courier.nim} · Kelas {courier.kelas} · {courier.prodi}
              </p>
              <p className="text-[11px] text-amber-800/80">
                Admin sedang memeriksa foto KTM Anda.
              </p>
            </div>
          ) : courier.status === "rejected" ? (
            <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#DC2626]">
                <XCircle className="h-4 w-4" />
                <span>Pengajuan Kurir Ditolak</span>
              </div>
              <p className="text-[11px] text-red-900">
                {courier.rejection_reason ||
                  "Foto KTM atau data identitas belum valid."}
              </p>
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => setCourierModalOpen(true)}
                className="min-h-[42px] py-2 text-xs"
              >
                Ajukan Ulang
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#16A34A]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Kurir Terverifikasi</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {courier.nim} · {courier.kelas} · {courier.prodi}
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1 text-xs font-extrabold text-[#F59E0B]">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    <span className="text-[#0F172A]">
                      {Number(courierRating?.average_rating ?? 0).toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B]">
                    {courierRating?.completed_deliveries ?? 0} antar ·{" "}
                    {courierRating?.review_count ?? 0} ulasan
                  </p>
                </div>
              </div>

              <NavButton
                href="/kurir"
                variant="secondary"
                fullWidth
                loadingText="Membuka papan kurir..."
                overlayText="Membuka papan kurir"
              >
                <Bike className="h-4 w-4" />
                Buka Papan Kurir
              </NavButton>
            </div>
          )}
        </section>

        <div className="mt-auto pt-2">
          <Button
            type="button"
            variant="danger"
            fullWidth
            onClick={() => setLogoutOpen(true)}
          >
            Keluar
          </Button>
        </div>
      </main>

      <BottomNav />

      <CourierRegisterModal
        open={courierModalOpen}
        defaultNim={nimNip}
        isReapply={courier?.status === "rejected"}
        onClose={() => setCourierModalOpen(false)}
        onSubmitted={loadProfileData}
      />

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
