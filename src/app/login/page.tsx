import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Shapes, Sparkle } from "@/components/Decor";
import { getSession } from "@/lib/auth";
import { LOGIN_PROBLEMS } from "@/lib/students";
import { signOutStudent } from "./actions";
import StudentLoginForm from "./StudentLoginForm";

export const metadata = { title: "Student login · Mess Feedback" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { profile, blocked, student } = await getSession();
  if (student) redirect("/");

  // Only known messages are shown (see LOGIN_PROBLEMS), never raw URL text.
  const { error } = await searchParams;
  const problem = blocked
    ? LOGIN_PROBLEMS.blocked
    : typeof error === "string" && error in LOGIN_PROBLEMS
      ? LOGIN_PROBLEMS[error as keyof typeof LOGIN_PROBLEMS]
      : null;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-4 pb-10">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/admin/login" className="btn-soft h-9 px-3.5 text-xs">
          Staff login
        </Link>
      </header>

      <section className="relative mt-10">
        <Shapes tone="leaf" className="absolute top-0 right-0 w-[84px]" />
        <Sparkle className="absolute top-24 right-28 h-4 w-4" color="var(--color-sun)" />
        <Sparkle className="absolute -top-3 right-24 h-3 w-3" color="var(--color-grape)" />
        <p className="eyebrow text-leaf">NIT Jalandhar · Mess</p>
        <h1 className="mt-2 pr-24 font-display text-[42px] leading-[1.02] font-bold tracking-tight">
          Rate your meal in <span className="highlight" style={{ "--hl": "var(--color-sun)" } as React.CSSProperties}>10 seconds</span>
        </h1>
        <p className="mt-3 text-ink-soft">Log in once with your college email. You&apos;ll stay logged in on this phone.</p>
      </section>

      <ol className="mt-6 flex gap-2 text-xs font-medium text-ink-soft">
        {[
          ["1", "Scan the table QR", "bg-sun-soft"],
          ["2", "Tap stars & issues", "bg-leaf-soft"],
          ["3", "Mess fixes it", "bg-grape-soft"],
        ].map(([n, label, bg]) => (
          <li key={n} className={`flex flex-1 items-center gap-1.5 rounded-2xl px-2.5 py-2 ${bg}`}>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-[11px] font-bold text-ink">{n}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="card mt-6 p-5">
        {problem && !profile && (
          <p role="alert" className="mb-4 rounded-2xl bg-coral-soft px-4 py-3 text-sm text-[#b3410f]">
            {problem}
          </p>
        )}

        {blocked ? (
          <form action={signOutStudent}>
            <button className="btn-outline h-12 w-full">Log out</button>
          </form>
        ) : profile ? (
          <div className="text-center">
            <p className="text-ink-soft">You&apos;re logged in as mess {profile.role}.</p>
            <Link href="/admin" className="btn-primary mt-4 h-12 w-full">
              Go to the dashboard →
            </Link>
          </div>
        ) : (
          <StudentLoginForm />
        )}
      </div>

      <p className="mt-5 flex gap-3 px-1 text-xs leading-relaxed text-muted">
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-sm">
          🔒
        </span>
        <span>
          Mess staff never see who wrote a review. The mess admin can look up the author of a specific review only when
          needed (for example, to follow up on a hygiene complaint), and every look-up is recorded.
        </span>
      </p>
    </main>
  );
}
