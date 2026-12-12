"use server";

// Student login in two steps, handled by ONE action so both steps share state:
//   intent=send   roll no + college email → Supabase emails a code + sign-in link
//   intent=verify the code from the email (6–8 digits) → logged in; first time, we save their roll no
// Clicking the link in the email instead is handled by /auth/confirm.
// The roll number is only saved AFTER the email is verified, sealed into the
// login's app_metadata (students have no `users` row; see src/lib/students.ts).

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_OPTIONS, PENDING_ROLL_COOKIE } from "@/lib/cookies";
import { siteUrl } from "@/lib/site";
import { LOGIN_PROBLEMS, checkPair, ensureStudentRoll } from "@/lib/students";
import { createClient } from "@/lib/supabase/server";
import { COLLEGE_EMAIL_RE, ROLL_RE, normalizeEmail, normalizeRoll } from "@/lib/validation";

export type LoginState =
  | { step: "details"; error?: string; email?: string; roll?: string }
  | { step: "code"; email: string; roll: string; error?: string; resent?: boolean };

export async function login(prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = form.get("intent");
  if (intent === "verify" && prev.step === "code") return verify(prev, form);
  if (intent === "resend" && prev.step === "code") return send(prev.email, prev.roll, true);
  if (intent === "restart") return { step: "details" };
  return send(normalizeEmail(form.get("email")), normalizeRoll(form.get("roll")), false);
}

async function send(email: string, roll: string, resend: boolean): Promise<LoginState> {
  const back = (error: string): LoginState => ({ step: "details", error, email, roll });

  if (!ROLL_RE.test(roll)) return back("Enter your roll number (letters and digits only).");
  if (!COLLEGE_EMAIL_RE.test(email)) return back("Use your college email ending in nitj.ac.in.");

  const problem = await checkPair(email, roll);
  if (problem) return back(LOGIN_PROBLEMS[problem]);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${await siteUrl()}/auth/confirm` },
  });
  if (error) {
    console.error("[login] signInWithOtp:", error.status, error.message);
    return back(
      error.status === 429
        ? "Too many codes requested. Please wait a minute and try again."
        : "Couldn't send the email. Please try again in a minute.",
    );
  }

  // Remember "this email → this roll no" for the sign-in link (same phone, 30 min).
  (await cookies()).set(PENDING_ROLL_COOKIE, `${email}|${roll}`, { ...COOKIE_OPTIONS, maxAge: 60 * 30 });
  return { step: "code", email, roll, resent: resend };
}

async function verify(prev: Extract<LoginState, { step: "code" }>, form: FormData): Promise<LoginState> {
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  if (token.length < 6) return { ...prev, resent: false, error: "Enter the code from the email." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: prev.email, token, type: "email" });
  if (error || !data.user) return { ...prev, resent: false, error: "That code is wrong or has expired." };

  const problem = await ensureStudentRoll(supabase, data.user, prev.roll);
  if (problem) {
    await supabase.auth.signOut();
    return { step: "details", error: LOGIN_PROBLEMS[problem], email: prev.email, roll: prev.roll };
  }
  (await cookies()).delete(PENDING_ROLL_COOKIE);
  redirect("/");
}

export async function signOutStudent() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
