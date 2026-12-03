"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { tenantOnboardingSchema } from "@/lib/validators/schemas";

export async function onboardTenantAction(formData: {
  ownerName: string;
  ownerEmail: string;
  initialPassword: string;
  tenantName: string;
  boothId: string;
  description?: string;
}) {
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
    return { error: "Hanya admin yang dapat melakukan onboarding tenant." };
  }

  const parsed = tenantOnboardingSchema.safeParse(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const adminClient = createServiceRoleClient();
  const { data: createdAuth, error: authErr } =
    await adminClient.auth.admin.createUser({
      email: parsed.data.ownerEmail,
      password: parsed.data.initialPassword,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.ownerName },
    });

  if (authErr || !createdAuth.user) {
    return { error: authErr?.message ?? "Gagal membuat akun penjual." };
  }

  const ownerId = createdAuth.user.id;
  await adminClient
    .from("profiles")
    .update({
      full_name: parsed.data.ownerName,
      role: "tenant",
      is_profile_complete: true,
    })
    .eq("id", ownerId);

  const { data: newTenant, error: tenantErr } = await adminClient
    .from("tenants")
    .insert({
      owner_id: ownerId,
      booth_id: parsed.data.boothId,
      name: parsed.data.tenantName,
      description: parsed.data.description || null,
      is_open: true,
    })
    .select("id")
    .single();

  if (tenantErr || !newTenant) {
    return { error: tenantErr?.message ?? "Gagal membuat data tenant." };
  }

  await adminClient
    .from("booths")
    .update({ tenant_id: newTenant.id })
    .eq("id", parsed.data.boothId);

  revalidatePath("/admin/tenant");
  revalidatePath("/admin/stan");
  return { ok: true, tenantId: newTenant.id };
}
