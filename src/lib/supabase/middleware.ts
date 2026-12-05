import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/",
  "/offline",
  "/masuk",
  "/daftar",
  "/lupa-sandi",
  "/manifest.webmanifest",
];
const BUYER_PREFIXES = [
  "/beranda",
  "/stan",
  "/keranjang",
  "/checkout",
  "/pesanan",
  "/kantin-pay",
  "/profil",
  "/kurir",
  "/lengkapi-profil",
];
const TENANT_PREFIXES = ["/papan", "/menu", "/kios", "/iklan", "/rekap"];
const ADMIN_PREFIXES = ["/admin"];

function roleHome(role: string | null, tenantApproved = true): string {
  if (role === "admin") return "/admin";
  if (role === "tenant") return tenantApproved ? "/papan" : "/menunggu-persetujuan";
  return "/beranda";
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || (p !== "/" && pathname.startsWith(p)),
  );
  const isApi = pathname.startsWith("/api/");

  if (isApi) {
    return supabaseResponse;
  }

  // Fast path: skip Supabase network roundtrip for public routes when no auth cookie is present
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (isPublic && !hasAuthCookie) {
    return supabaseResponse;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>,
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (!isPublic) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/masuk";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_profile_complete, tenant_approval_status")
    .eq("id", user.id)
    .single();

  const role = (profile?.role as string | undefined) ?? "buyer";
  const tenantApproved =
    role !== "tenant" || profile?.tenant_approval_status === "approved";
  const home = roleHome(role, tenantApproved);

  // Redirect logged-in user away from splash/auth pages
  if (pathname === "/" || pathname === "/masuk" || pathname === "/daftar") {
    const dest = request.nextUrl.clone();
    dest.pathname =
      role === "buyer" && !profile?.is_profile_complete
        ? "/lengkapi-profil"
        : home;
    return NextResponse.redirect(dest);
  }

  // Handle pending/rejected tenant access
  if (role === "tenant" && !tenantApproved) {
    if (pathname !== "/menunggu-persetujuan") {
      const dest = request.nextUrl.clone();
      dest.pathname = "/menunggu-persetujuan";
      return NextResponse.redirect(dest);
    }
    return supabaseResponse;
  }

  if (pathname === "/menunggu-persetujuan") {
    const dest = request.nextUrl.clone();
    dest.pathname = home;
    return NextResponse.redirect(dest);
  }

  // Enforce profile completion for buyer before accessing buyer app
  if (
    role === "buyer" &&
    !profile?.is_profile_complete &&
    pathname !== "/lengkapi-profil" &&
    BUYER_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    const dest = request.nextUrl.clone();
    dest.pathname = "/lengkapi-profil";
    return NextResponse.redirect(dest);
  }

  // Role-based route guards
  if (
    BUYER_PREFIXES.some((p) => pathname.startsWith(p)) &&
    role !== "buyer"
  ) {
    const dest = request.nextUrl.clone();
    dest.pathname = home;
    return NextResponse.redirect(dest);
  }

  if (
    TENANT_PREFIXES.some((p) => pathname.startsWith(p)) &&
    role !== "tenant"
  ) {
    const dest = request.nextUrl.clone();
    dest.pathname = home;
    return NextResponse.redirect(dest);
  }

  if (
    ADMIN_PREFIXES.some((p) => pathname.startsWith(p)) &&
    role !== "admin"
  ) {
    const dest = request.nextUrl.clone();
    dest.pathname = home;
    return NextResponse.redirect(dest);
  }

  return supabaseResponse;
}
