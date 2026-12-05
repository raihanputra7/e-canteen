"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return { error: "Hanya admin yang dapat memvalidasi kurir." as const };
  }
  return { user };
}

export async function getCourierKtmSignedUrlAction(ktmPath: string) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.storage
    .from("courier-ktm")
    .createSignedUrl(ktmPath, 300);

  if (error || !data?.signedUrl) {
    return { error: error?.message ?? "Gagal memuat foto KTM." };
  }
  return { signedUrl: data.signedUrl };
}

export async function approveCourierAction(courierId: string) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

  const adminClient = createServiceRoleClient();
  const { error } = await adminClient
    .from("couriers")
    .update({
      status: "approved",
      rejection_reason: null,
      verified_by: auth.user.id,
      verified_at: new Date().toISOString(),
    })
    .eq("id", courierId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/kurir");
  return { ok: true };
}

export async function rejectCourierAction(input: {
  courierId: string;
  reason?: string;
}) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

  const adminClient = createServiceRoleClient();
  const { error } = await adminClient
    .from("couriers")
    .update({
      status: "rejected",
      rejection_reason:
        input.reason?.trim() || "Foto KTM atau data mahasiswa belum valid.",
      verified_by: auth.user.id,
      verified_at: new Date().toISOString(),
    })
    .eq("id", input.courierId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/kurir");
  return { ok: true };
}
