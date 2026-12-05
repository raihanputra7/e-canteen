import { createClient } from "@/lib/supabase/server";
import { BerandaClient } from "@/components/pembeli/beranda-client";

export const revalidate = 15;

export default async function BerandaPage() {
  const supabase = await createClient();

  const [{ data: tenants }, { data: ratings }, { data: ads }] =
    await Promise.all([
      supabase
        .from("tenants")
        .select("id, name, description, is_open, logo_url, booths!tenants_booth_id_fkey(code, floor)")
        .order("name"),
      supabase.from("tenant_ratings").select("tenant_id, average_rating, review_count"),
      supabase
        .from("tenant_ads")
        .select("id, tenant_id, title, placement, starts_at, ends_at")
        .eq("status", "active")
        .lte("starts_at", new Date().toISOString())
        .gte("ends_at", new Date().toISOString()),
    ]);

  const ratingMap = new Map(
    (ratings ?? []).map((r) => [
      r.tenant_id as string,
      {
        avg: Number(r.average_rating ?? 0),
        count: Number(r.review_count ?? 0),
      },
    ]),
  );

  const normalizedTenants = (tenants ?? [])
    .map((t) => {
      const boothRaw = Array.isArray(t.booths) ? t.booths[0] : t.booths;
      const r = ratingMap.get(t.id) ?? { avg: 0, count: 0 };
      return {
        id: t.id,
        name: t.name,
        description: t.description,
        isOpen: t.is_open,
        logoUrl: t.logo_url,
        boothCode: boothRaw?.code ?? "—",
        floor: boothRaw?.floor ?? 1,
        avgRating: r.avg,
        reviewCount: r.count,
      };
    })
    .sort((a, b) => a.boothCode.localeCompare(b.boothCode));

  return <BerandaClient tenants={normalizedTenants} ads={ads ?? []} />;
}
