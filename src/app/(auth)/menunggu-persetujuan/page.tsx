"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Clock, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function MenungguPersetujuanPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [tenantName, setTenantName] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const checkStatus = useCallback(async (showToast = false) => {
    setChecking(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setChecking(false);
      router.push("/masuk");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, tenant_approval_status, requested_tenant_name, rejection_reason")
      .eq("id", user.id)
      .single();

    setChecking(false);

    if (!profile || profile.role !== "tenant") {
      router.push("/beranda");
      return;
    }

    setTenantName(profile.requested_tenant_name);
    setReason(profile.rejection_reason);

    if (profile.tenant_approval_status === "approved") {
      toast.success("Akun penjual Anda sudah disetujui! Mengalihkan ke papan penjual.");
      router.push("/papan");
      router.refresh();
      return;
    }

    setStatus(profile.tenant_approval_status as "pending" | "rejected");
    if (showToast) {
      toast.info(
        profile.tenant_approval_status === "rejected"
          ? "Pendaftaran penjual ditolak oleh admin."
          : "Akun masih menunggu persetujuan admin.",
      );
    }
  }, [router]);

  useEffect(() => {
    checkStatus(false);
  }, [checkStatus]);

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    setLoggingOut(false);
    setLogoutOpen(false);
    toast.success("Berhasil keluar akun.");
    router.push("/masuk");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Status Pendaftaran Penjual" />
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <div
          className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${
            status === "rejected"
              ? "bg-red-100 text-[#DC2626]"
              : "bg-amber-100 text-[#D97706]"
          }`}
        >
          {status === "rejected" ? (
            <XCircle className="h-8 w-8" />
          ) : (
            <Clock className="h-8 w-8" />
          )}
        </div>

        <h1 className="text-xl font-extrabold text-[#0F172A]">
          {status === "rejected"
            ? "Pendaftaran Penjual Ditolak"
            : "Menunggu Persetujuan Admin"}
        </h1>

        {tenantName && (
          <p className="mt-2 rounded-full bg-blue-100 px-3.5 py-1 text-xs font-bold text-[#002F63]">
            Stan: {tenantName}
          </p>
        )}

        <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#64748B]">
          {status === "rejected"
            ? reason ||
              "Pengajuan stan Anda belum disetujui admin kantin. Silakan hubungi pengelola kantin untuk informasi lebih lanjut."
            : "Akun penjual Anda sedang ditinjau oleh admin kantin Unpam Viktor. Papan pesanan penjual akan terbuka setelah pengajuan disetujui."}
        </p>

        <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
          <Button
            type="button"
            variant="secondary"
            fullWidth
            loading={checking}
            onClick={() => checkStatus(true)}
          >
            <RefreshCw className="h-4 w-4" />
            Periksa Status Persetujuan
          </Button>

          <Button
            type="button"
            variant="danger"
            fullWidth
            onClick={() => setLogoutOpen(true)}
          >
            Keluar Akun
          </Button>
        </div>
      </main>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari akun?"
        description="Anda harus masuk kembali untuk mengecek status persetujuan penjual."
        confirmLabel="Ya, Keluar"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}
