"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { tenantOnboardingSchema } from "@/lib/validators/schemas";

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
    return { error: "Hanya admin yang dapat mengelola tenant." as const };
  }
  return { user };
}

export async function onboardTenantAction(formData: {
  ownerName: string;
  ownerEmail: string;
  initialPassword: string;
  tenantName: string;
  boothId: string;
  description?: string;
}) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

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
  const { error: profUpdateErr } = await adminClient
    .from("profiles")
    .update({
      full_name: parsed.data.ownerName,
      role: "tenant",
      is_profile_complete: true,
      tenant_approval_status: "approved",
    })
    .eq("id", ownerId);

  if (profUpdateErr) {
    // Fallback if migration 0005 (tenant_approval_status) has not been applied yet
    const { error: fallbackErr } = await adminClient
      .from("profiles")
      .update({
        full_name: parsed.data.ownerName,
        role: "tenant",
        is_profile_complete: true,
      })
      .eq("id", ownerId);
    if (fallbackErr) {
      return { error: fallbackErr.message };
    }
  }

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

export async function approveTenantAction(input: {
  profileId: string;
  boothId?: string;
  tenantName?: string;
}) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profErr } = await adminClient
    .from("profiles")
    .select("id, full_name, requested_tenant_name, role")
    .eq("id", input.profileId)
    .single();

  if (profErr || !profile) {
    return { error: "Data pendaftar tenant tidak ditemukan." };
  }
  if (profile.role !== "tenant") {
    return { error: "Akun ini bukan pendaftar penjual." };
  }

  const resolvedName =
    input.tenantName?.trim() ||
    profile.requested_tenant_name?.trim() ||
    profile.full_name?.trim() ||
    "Stan Baru";

  const { data: existingTenant } = await adminClient
    .from("tenants")
    .select("id")
    .eq("owner_id", input.profileId)
    .maybeSingle();

  let tenantId = existingTenant?.id;

  if (!tenantId) {
    const { data: createdTenant, error: tErr } = await adminClient
      .from("tenants")
      .insert({
        owner_id: input.profileId,
        booth_id: input.boothId || null,
        name: resolvedName,
        is_open: true,
      })
      .select("id")
      .single();

    if (tErr || !createdTenant) {
      return { error: tErr?.message ?? "Gagal membuat data stan tenant." };
    }
    tenantId = createdTenant.id;
  }

  if (input.boothId) {
    await adminClient
      .from("booths")
      .update({ tenant_id: tenantId })
      .eq("id", input.boothId);
  }

  const { error: updateErr } = await adminClient
    .from("profiles")
    .update({
      tenant_approval_status: "approved",
      rejection_reason: null,
      is_profile_complete: true,
    })
    .eq("id", input.profileId);

  if (updateErr) {
    return { error: updateErr.message };
  }

  revalidatePath("/admin/tenant");
  revalidatePath("/admin/stan");
  return { ok: true, tenantId };
}

export async function rejectTenantAction(input: {
  profileId: string;
  reason?: string;
}) {
  const auth = await requireAdmin();
  if ("error" in auth) return { error: auth.error };

  const adminClient = createServiceRoleClient();
  const { error } = await adminClient
    .from("profiles")
    .update({
      tenant_approval_status: "rejected",
      rejection_reason:
        input.reason?.trim() || "Pendaftaran penjual ditolak oleh admin kantin.",
    })
    .eq("id", input.profileId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/tenant");
  return { ok: true };
}
