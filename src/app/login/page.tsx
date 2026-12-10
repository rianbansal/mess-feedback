import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LOGIN_PROBLEMS } from "@/lib/students";
import { signOutStudent } from "./actions";
import StudentLoginForm from "./StudentLoginForm";

export const metadata = { title: "Student login · Mess Feedback" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { profile, blocked } = await getSession();
  if (profile?.role === "student") redirect("/");

  // Only known messages are shown (see LOGIN_PROBLEMS), never raw URL text.
  const { error } = await searchParams;
  const problem = blocked
    ? LOGIN_PROBLEMS.blocked
    : typeof error === "string" && error in LOGIN_PROBLEMS
      ? LOGIN_PROBLEMS[error as keyof typeof LOGIN_PROBLEMS]
      : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <div className="text-4xl" aria-hidden>
          🍽️
        </div>
        <h1 className="mt-2 text-2xl font-semibold">Mess Feedback</h1>
        <p className="mt-1 text-sm text-stone-600">
          Log in once with your college email. You&apos;ll stay logged in on this phone.
        </p>
      </div>

      {problem && !profile && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {problem}
        </p>
      )}

      {blocked ? (
        <form action={signOutStudent}>
          <button className="h-12 w-full rounded-xl border border-stone-300 font-medium">Log out</button>
        </form>
      ) : profile ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          You&apos;re logged in as mess {profile.role}.{" "}
          <Link href="/admin" className="font-medium underline">
            Go to the dashboard
          </Link>
        </p>
      ) : (
        <StudentLoginForm />
      )}

      <p className="text-xs leading-relaxed text-stone-500">
        🔒 Mess staff never see who wrote a review. The mess admin can look up the author of a specific review only
        when needed (for example, to follow up on a hygiene complaint), and every look-up is recorded.
      </p>
      <Link href="/admin/login" className="text-center text-xs text-stone-400 underline">
        Mess staff / admin login
      </Link>
    </main>
  );
}
