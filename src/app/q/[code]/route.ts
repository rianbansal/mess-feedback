import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_OPTIONS, MESS_COOKIE } from "@/lib/cookies";
import { createServiceClient } from "@/lib/supabase/service";

// Every QR code on a mess table points here: https://<app>/q/<code>
// A mess can have several codes (backups), and each can be switched off.
// We remember which mess was scanned, then send the student on to the form
// (which asks them to log in first if needed).
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  const db = createServiceClient();
  const { data: qr, error } = await db
    .from("qr_codes")
    .select("mess_id, messes!inner(is_active)")
    .eq("code", code.toLowerCase())
    .eq("is_active", true)
    .eq("messes.is_active", true)
    .maybeSingle();

  if (error) console.error("[qr] lookup failed:", error.message);
  if (!qr) return NextResponse.redirect(new URL("/?invalid=1", request.url));

  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.set(MESS_COOKIE, qr.mess_id, COOKIE_OPTIONS);
  return response;
}
