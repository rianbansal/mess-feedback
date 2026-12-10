import "server-only";
import { createServiceClient } from "./supabase/service";
import { ROLL_RE } from "./validation";

// Kept out of the "use server" actions file on purpose: everything exported
// from there becomes callable from the browser, and these must not be.
//
// Note: roll numbers are self-declared. The email is verified, but there is
// no official roll list to check the number against, so the first verified
// student to register a roll number keeps it. If that's ever wrong, an admin
// can fix the users row in Supabase.

/** Every problem the login can report. The login page only shows text from
 *  this list, so nobody can craft a link that displays a fake message. */
export const LOGIN_PROBLEMS = {
  link: "That sign-in link has expired or was already used. Please ask for a new one.",
  staff: "This is a staff account. Please use the staff login.",
  emailRoll: "This email is registered with a different roll number.",
  rollTaken: "This roll number is registered with another email. Contact the mess committee if that's wrong.",
  otherDevice: "Please open the email on the same phone where you asked for it, or type the code from the email.",
  failed: "Couldn't finish registering. Please try again.",
  blocked: "Your account has been blocked by the mess admin. Contact the mess committee if you think this is a mistake.",
} as const;
export type LoginProblem = keyof typeof LOGIN_PROBLEMS;

/** Checks a roll no / email pair against registered users. */
export async function checkPair(email: string, roll: string): Promise<LoginProblem | null> {
  const db = createServiceClient();
  const [{ data: byEmail }, { data: byRoll }] = await Promise.all([
    db.from("users").select("role, roll_no, is_active").eq("email", email).maybeSingle(),
    db.from("users").select("email").eq("roll_no", roll).maybeSingle(),
  ]);
  if (byEmail && byEmail.role !== "student") return "staff";
  if (byEmail && !byEmail.is_active) return "blocked";
  if (byEmail && byEmail.roll_no !== roll) return "emailRoll";
  if (byRoll && byRoll.email !== email) return "rollTaken";
  return null;
}

/** Makes sure a freshly verified login has a student `users` row. */
export async function ensureStudentProfile(userId: string, email: string, roll: string): Promise<LoginProblem | null> {
  const db = createServiceClient();
  const { data: existing } = await db.from("users").select("role, is_active").eq("id", userId).maybeSingle();
  if (existing) return existing.role !== "student" ? "staff" : existing.is_active ? null : "blocked";

  // First login: we need the roll number they typed on the form.
  if (!ROLL_RE.test(roll)) return "otherDevice";
  // Check again: someone may have registered this roll number in the meantime.
  const problem = await checkPair(email, roll);
  if (problem) return problem;

  const { error } = await db.from("users").insert({ id: userId, email, role: "student", roll_no: roll });
  if (error) {
    console.error("[login] create profile:", error.message);
    return "failed";
  }
  return null;
}
