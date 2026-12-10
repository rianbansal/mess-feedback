import "server-only";
import { headers } from "next/headers";

/**
 * The app's public address (e.g. https://mess-feedback.vercel.app).
 * Used inside QR codes and email sign-in links. Set NEXT_PUBLIC_SITE_URL in
 * production; locally it's worked out from the request.
 */
export async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    // Request headers can be faked, so production should always set this.
    console.warn("[site] NEXT_PUBLIC_SITE_URL is not set; using the request's host. Set it in Vercel.");
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
