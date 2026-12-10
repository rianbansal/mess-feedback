import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { AppUser } from "./types";

/**
 * Who is logged in? Returns their row from `users`, or null.
 *  - session: Supabase login cookie, verified with getClaims()
 *  - profile: the `users` row (RLS lets everyone read their own row)
 * `profile` is null for a student who verified their email but hasn't
 * finished registering a roll number yet.
 */
export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, userId: null, email: null, profile: null, blocked: false };

  const { data: row } = await supabase
    .from("users")
    .select("id, email, role, full_name, roll_no, mess_ids, is_active")
    .eq("id", userId)
    .maybeSingle<AppUser>();

  return {
    supabase,
    userId,
    email: (data.claims.email as string | undefined) ?? null,
    profile: row?.is_active ? row : null,
    /** Has a profile, but an admin blocked it. */
    blocked: !!row && !row.is_active,
  };
}

/** For dashboard pages: staff or admin, otherwise back to the staff login. */
export async function requireStaffOrAdmin() {
  const session = await getSession();
  if (!session.userId) redirect("/admin/login");
  if (!session.profile || session.profile.role === "student") redirect("/admin/login?denied=1");
  return { ...session, profile: session.profile };
}

/** For admin-only pages. Staff are sent back to the overview. */
export async function requireAdmin() {
  const session = await requireStaffOrAdmin();
  if (session.profile.role !== "admin") redirect("/admin");
  return session;
}
