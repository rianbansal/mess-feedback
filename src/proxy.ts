import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Runs before every page request. It keeps the Supabase login fresh (access
// tokens expire hourly) for students, staff and admins alike, and sends
// logged-out visitors of /admin to the staff login. Real permission checks
// happen in the pages and in the database (RLS).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const path = request.nextUrl.pathname;

  // Safety net: if Supabase sends an email sign-in link to the home or login
  // page (e.g. the redirect URL isn't allow-listed), finish it at /auth/confirm.
  if ((path === "/" || path === "/login") && request.nextUrl.searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/confirm";
    return NextResponse.redirect(url);
  }

  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && path.startsWith("/admin") && path !== "/admin/login") {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return response;
}

export const config = {
  // Everything except static files and the QR entry route.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|q/).*)"],
};
