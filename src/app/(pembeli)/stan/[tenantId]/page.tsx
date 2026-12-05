import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StanMenuClient } from "@/components/pembeli/stan-menu-client";

export const revalidate = 10;

export default async function StanDetailPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const supabase = await createClient();

  const [{ data: tenant }, { data: menus }, { data: settings }, { data: rating }] =
    await Promise.all([
      supabase
        .from("tenants")
        .select("id, name, description, is_open, booths!tenants_booth_id_fkey(code)")
        .eq("id", tenantId)
        .single(),
      supabase
        .from("menus")
        .select("id, tenant_id, name, description, category, price, image_url, is_available")
        .eq("tenant_id", tenantId)
        .order("category")
        .order("name"),
      supabase
        .from("platform_settings")
        .select("markup_percent, rounding_unit")
        .eq("id", 1)
        .single(),
      supabase
        .from("tenant_ratings")
        .select("average_rating, review_count")
        .eq("tenant_id", tenantId)
        .single(),
    ]);

  if (!tenant) {
    notFound();
  }

  const boothRaw = Array.isArray(tenant.booths)
    ? tenant.booths[0]
    : tenant.booths;

  return (
    <StanMenuClient
      tenant={{
        id: tenant.id,
        name: tenant.name,
        description: tenant.description,
        isOpen: tenant.is_open,
        boothCode: boothRaw?.code ?? "—",
        avgRating: Number(rating?.average_rating ?? 0),
        reviewCount: Number(rating?.review_count ?? 0),
      }}
      initialMenus={menus ?? []}
      markupPercent={Number(settings?.markup_percent ?? 5)}
      roundingUnit={Number(settings?.rounding_unit ?? 100)}
    />
  );
}
