import "server-only";
import { createHmac } from "node:crypto";

// Students don't log in. Each phone gets a random ID in a cookie the first time
// it scans the QR code. We never store that ID: we store an HMAC of it (a
// one-way, keyed hash), so even someone holding the database can't link a row
// back to a phone without also stealing DEVICE_HASH_SECRET from the server.

export const DEVICE_COOKIE = "mf_device";
export const MESS_COOKIE = "mf_mess";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365, // 1 year
};

export function hashDevice(deviceId: string) {
  const secret = process.env.DEVICE_HASH_SECRET;
  if (!secret) throw new Error("DEVICE_HASH_SECRET is not set");
  return createHmac("sha256", secret).update(deviceId).digest("hex");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string | undefined): v is string => !!v && UUID_RE.test(v);
