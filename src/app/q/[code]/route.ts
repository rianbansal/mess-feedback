import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_OPTIONS, DEVICE_COOKIE, MESS_COOKIE } from "@/lib/device";
import { createServiceClient } from "@/lib/supabase/service";

// The QR code on every mess table points here: https://<app>/q/<qr_code>
// We look up which mess the code belongs to, remember it (plus a random
// device id) in cookies, and send the student to the feedback form.
// People who never scanned a QR (random internet visitors) can't submit.
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  const db = createServiceClient();
  const { data: mess, error } = await db
    .from("messes")
    .select("id")
    .eq("qr_code", code)
    .eq("is_active", true)
    .maybeSingle();

  if (error) console.error("[qr] mess lookup failed:", error.message);
  if (!mess) {
    return NextResponse.redirect(new URL("/?invalid=1", request.url));
  }

  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.set(MESS_COOKIE, mess.id, COOKIE_OPTIONS);
  if (!request.cookies.get(DEVICE_COOKIE)) {
    response.cookies.set(DEVICE_COOKIE, randomUUID(), COOKIE_OPTIONS);
  }
  return response;
}
