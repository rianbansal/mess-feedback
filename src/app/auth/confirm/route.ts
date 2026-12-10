import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { PENDING_ROLL_COOKIE } from "@/lib/cookies";
import { ensureStudentProfile } from "@/lib/students";
import { createClient } from "@/lib/supabase/server";

// The sign-in link in the login email lands here. Supabase sends one of:
//   ?code=…                     (default "Magic Link" email template)
//   ?token_hash=…&type=email    (if the template is customised to use it)
// We turn it into a login session, make sure the student has a profile
// (using the roll number remembered from the form), then open the review form.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  const result = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : null;

  const user = result?.data.user;
  if (!result || result.error || !user?.email) {
    if (result?.error) console.error("[auth/confirm]", result.error.message);
    redirect("/login?error=link");
  }

  const cookieStore = await cookies();
  // The cookie holds "email|roll" from the login form. Only use the roll if it
  // was typed for THIS email (not a later attempt with a different email).
  const email = user.email.toLowerCase();
  const [pendingEmail, pendingRoll] = (cookieStore.get(PENDING_ROLL_COOKIE)?.value ?? "").split("|");
  const roll = pendingEmail === email ? (pendingRoll ?? "") : "";
  const problem = await ensureStudentProfile(user.id, email, roll);
  if (problem) {
    await supabase.auth.signOut();
    redirect(`/login?error=${problem}`);
  }
  cookieStore.delete(PENDING_ROLL_COOKIE);
  redirect("/");
}
