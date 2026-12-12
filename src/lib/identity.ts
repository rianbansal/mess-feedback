import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

// Student identity never sits in the database in readable form.
//
//   reviews.author_enc   AES-256-GCM of {email, roll}: only this server can
//                        open it, and only the logged admin reveal does.
//   reviews.author_hash  HMAC-SHA256 of the email: lets the server find "this
//                        student's reviews" (one per meal, 2-hour edits)
//                        without the database knowing who that is.
//   app_metadata.roll_enc  the student's roll no, sealed the same way, so it
//                        stays fixed to their email across logins.
//
// Both keys are derived from IDENTITY_KEY (32 random bytes, base64), which
// lives only in the app's environment. Lose it and reveals become impossible;
// change it and every student starts with a fresh hash.

const VERSION = "v1";

function keys() {
  const raw = process.env.IDENTITY_KEY;
  const master = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (master.length !== 32) {
    throw new Error("IDENTITY_KEY must be 32 random bytes, base64-encoded (openssl rand -base64 32)");
  }
  const derive = (info: string) => Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), info, 32));
  return { enc: derive("mess-feedback/identity-enc"), mac: derive("mess-feedback/author-hash") };
}

function seal(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keys().enc, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `${VERSION}.${iv.toString("base64url")}.${body.toString("base64url")}`;
}

/** Returns null for anything we didn't seal (wrong key, tampered, demo data). */
function open(sealed: string | null | undefined): string | null {
  const [version, iv, body] = (sealed ?? "").split(".");
  if (version !== VERSION || !iv || !body) return null;
  try {
    const buf = Buffer.from(body, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", keys().enc, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(buf.subarray(buf.length - 16));
    return Buffer.concat([decipher.update(buf.subarray(0, buf.length - 16)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type StudentIdentity = { email: string; roll: string };

export const authorHash = (email: string) => createHmac("sha256", keys().mac).update(email.toLowerCase()).digest("hex");

export const sealAuthor = (s: StudentIdentity) => seal(JSON.stringify({ email: s.email.toLowerCase(), roll: s.roll }));

export function openAuthor(sealed: string | null | undefined): StudentIdentity | null {
  const json = open(sealed);
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    return typeof v?.email === "string" && typeof v?.roll === "string" ? { email: v.email, roll: v.roll } : null;
  } catch {
    return null;
  }
}

export const sealRoll = (roll: string) => seal(roll);
export const openRoll = (sealed: unknown) => (typeof sealed === "string" ? open(sealed) : null);
