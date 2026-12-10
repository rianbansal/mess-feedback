// Input checks shared by the login and admin forms. The database enforces the
// same rules again (check constraints + the sign-up guard), so these exist to
// give friendly error messages, not as the only line of defence.

/** Any address at nitj.ac.in or a subdomain of it (e.g. @ha.nitj.ac.in). */
export const COLLEGE_EMAIL_RE = /^[^\s@]+@([a-z0-9-]+\.)*nitj\.ac\.in$/i;

export const normalizeEmail = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** "21 103 045" → "21103045". Letters allowed for formats like "21BCS045". */
export const normalizeRoll = (v: unknown) => String(v ?? "").replace(/\s+/g, "").toUpperCase();
export const ROLL_RE = /^[A-Z0-9]{5,15}$/;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);
