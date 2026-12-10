import "server-only";
import { headers } from "next/headers";

/**
 * The app's public address (e.g. https://mess-feedback.vercel.app).
 * Used inside QR codes and email sign-in links. Set NEXT_PUBLIC_SITE_URL in
 * production; locally it's worked out from the request.
 */
export async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
