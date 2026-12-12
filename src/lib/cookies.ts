// Cookie names used outside Supabase's own login cookies.

/** Which mess the student last scanned a QR code for. Not secret. */
export const MESS_COOKIE = "mf_mess";

/** "email|roll" typed on the login form, remembered for 30 minutes so the
 *  email sign-in link (opened on the same phone) can finish registering. */
export const PENDING_ROLL_COOKIE = "mf_pending_roll";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365, // 1 year
};
