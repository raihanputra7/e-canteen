import { createClient } from "@/lib/supabase/server";
import { BerandaClient } from "@/components/pembeli/beranda-client";

export const revalidate = 15;

export default async function BerandaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: tenants },
    { data: ratings },
    { data: ads },
    { data: menus },
    { data: profile },
  ] = await Promise.all([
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
    supabase
      .from("menus")
      .select("tenant_id, name")
      .eq("is_available", true)
      .order("created_at", { ascending: true }),
    user
      ? supabase
          .from("profiles")
          .select("wallet_balance, full_name")
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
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

  const favMenuMap = new Map<string, string>();
  for (const m of menus ?? []) {
    if (!favMenuMap.has(m.tenant_id as string)) {
      favMenuMap.set(m.tenant_id as string, m.name as string);
    }
  }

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
        favoriteMenu: favMenuMap.get(t.id) ?? null,
      };
    })
    .sort((a, b) => a.boothCode.localeCompare(b.boothCode));

  return (
    <BerandaClient
      tenants={normalizedTenants}
      ads={ads ?? []}
      walletBalance={Number(profile?.wallet_balance ?? 0)}
      userName={profile?.full_name ?? null}
    />
  );
}
