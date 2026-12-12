import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { openRoll, sealRoll } from "./identity";
import { createServiceClient } from "./supabase/service";
import { ROLL_RE } from "./validation";

// Kept out of the "use server" actions file on purpose: everything exported
// from there becomes callable from the browser, and these must not be.
//
// Students have no `users` row. Their roll no is sealed (see identity.ts) into
// their Supabase Auth app_metadata, which students can't change themselves,
// so the first roll no a verified email registers stays with it. Roll numbers
// are still self-declared: there is no official roll list to check against.

/** Every problem the login can report. The login page only shows text from
 *  this list, so nobody can craft a link that displays a fake message. */
export const LOGIN_PROBLEMS = {
  link: "That sign-in link has expired or was already used. Please ask for a new one.",
  staff: "This is a staff account. Please use the staff login.",
  emailRoll: "This email is registered with a different roll number.",
  otherDevice: "Please open the email on the same phone where you asked for it, or type the code from the email.",
  failed: "Couldn't finish registering. Please try again.",
  blocked: "This account has been blocked by the mess admin.",
} as const;
export type LoginProblem = keyof typeof LOGIN_PROBLEMS;

/** Before sending a code: is this a staff email, or tied to another roll no? */
export async function checkPair(email: string, roll: string): Promise<LoginProblem | null> {
  const db = createServiceClient();
  const { data: id } = await db.rpc("auth_user_id_by_email", { p_email: email });
  if (!id) return null; // first login

  const [{ data: staff }, { data: auth }] = await Promise.all([
    db.from("users").select("id").eq("id", id).maybeSingle(),
    db.auth.admin.getUserById(id as string),
  ]);
  if (staff) return "staff";
  const registered = openRoll(auth.user?.app_metadata?.roll_enc);
  return registered && registered !== roll ? "emailRoll" : null;
}

/**
 * After the email is verified: make sure this login is a student with a roll
 * no. `roll` is what they typed (empty if the sign-in link was opened on
 * another device). `supabase` is the caller's logged-in client, refreshed so
 * the new roll no is in its token straight away.
 */
export async function ensureStudentRoll(supabase: SupabaseClient, user: User, roll: string): Promise<LoginProblem | null> {
  const db = createServiceClient();
  const { data: staff } = await db.from("users").select("id").eq("id", user.id).maybeSingle();
  if (staff) return "staff";
  if (openRoll(user.app_metadata?.roll_enc)) return null; // registered before

  // First login: we need the roll number they typed on the form.
  if (!ROLL_RE.test(roll)) return "otherDevice";
  const { error } = await db.auth.admin.updateUserById(user.id, { app_metadata: { roll_enc: sealRoll(roll) } });
  if (error) {
    console.error("[login] save roll no:", error.message);
    return "failed";
  }
  await supabase.auth.refreshSession(); // best effort; getSession() falls back to getUser()
  return null;
}
