"use server";

import { createClient, createServiceRoleClient } from "@/lib/supabase/server";

export async function getTopupProofSignedUrlAction(proofPath: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return { error: "Hanya admin yang dapat melihat bukti top up." };
  }

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.storage
    .from("topup-proofs")
    .createSignedUrl(proofPath, 300);

  if (error || !data?.signedUrl) {
    return { error: error?.message ?? "Gagal memuat bukti bayar." };
  }
  return { signedUrl: data.signedUrl };
}
