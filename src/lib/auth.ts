import "server-only";
import { redirect } from "next/navigation";
import { openRoll, type StudentIdentity } from "./identity";
import { createClient } from "./supabase/server";
import type { AppUser } from "./types";

/**
 * Who is logged in?
 *  - session: Supabase login cookie, verified with getClaims()
 *  - profile: the `users` row, for staff and admins (RLS: own row)
 *  - student: a login with no `users` row whose roll no is set (sealed in
 *    app_metadata.roll_enc). Null for a student who verified their email but
 *    hasn't finished registering a roll number yet.
 */
export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, userId: null, email: null, profile: null, blocked: false, student: null };

  const { data: row } = await supabase
    .from("users")
    .select("id, email, role, full_name, mess_ids, is_active")
    .eq("id", userId)
    .maybeSingle<AppUser>();

  const email = ((data.claims.email as string | undefined) ?? "").toLowerCase() || null;
  let student: StudentIdentity | null = null;
  if (!row && email) {
    // The roll no is set right after the first login; an older token may not
    // carry it yet, so ask Supabase Auth for the current value in that case.
    let sealed = (data.claims.app_metadata as { roll_enc?: unknown } | undefined)?.roll_enc;
    if (!sealed) sealed = (await supabase.auth.getUser()).data.user?.app_metadata?.roll_enc;
    const roll = openRoll(sealed);
    if (roll) student = { email, roll };
  }

  return {
    supabase,
    userId,
    email,
    profile: row?.is_active ? row : null,
    /** Staff/admin account that an admin blocked. */
    blocked: !!row && !row.is_active,
    student,
  };
}

/** For dashboard pages: staff or admin, otherwise back to the staff login. */
export async function requireStaffOrAdmin() {
  const session = await getSession();
  if (!session.userId) redirect("/admin/login");
  if (!session.profile) redirect("/admin/login?denied=1");
  return { ...session, profile: session.profile };
}

/** For admin-only pages. Staff are sent back to the overview. */
export async function requireAdmin() {
  const session = await requireStaffOrAdmin();
  if (session.profile.role !== "admin") redirect("/admin");
  return session;
}
