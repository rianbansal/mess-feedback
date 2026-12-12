import Link from "next/link";
import { Logo, Shapes, Sparkle } from "@/components/Decor";
import LoginForm from "./LoginForm";

export const metadata = { title: "Staff login · Mess Feedback" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { denied } = await searchParams;
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-4 pt-4 pb-10">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/login" className="btn-soft h-9 px-3.5 text-xs">
          Student login
        </Link>
      </header>

      <div className="mt-10 grid items-center gap-10 md:mt-20 md:grid-cols-2">
        <section className="relative">
          <Shapes tone="grape" className="absolute top-0 right-0 w-[84px] md:hidden" />
          <p className="eyebrow text-grape">For mess staff &amp; committee</p>
          <h1 className="mt-2 pr-24 font-display text-[42px] leading-[1.02] font-bold tracking-tight md:pr-0 md:text-6xl">
            See what went wrong <span className="highlight" style={{ "--hl": "#d9bff0" } as React.CSSProperties}>today.</span>
          </h1>
          <p className="mt-4 max-w-md text-ink-soft">
            Urgent issues first, then today&apos;s ratings per meal, top complaints and every review, with nothing that
            identifies the students.
          </p>
          <div aria-hidden className="relative mt-10 hidden h-40 md:block">
            <Shapes tone="grape" className="absolute top-0 left-0 w-36" />
            <Sparkle className="absolute top-2 left-48 h-6 w-6" color="var(--color-sun)" />
            <Sparkle className="absolute top-24 left-56 h-4 w-4" color="var(--color-sky)" />
          </div>
        </section>

        <div className="card p-6 md:p-8">
          <h2 className="font-display text-2xl font-bold">Staff login</h2>
          <p className="mt-1 text-sm text-muted">Use the email and password your mess admin gave you.</p>
          {denied && (
            <p className="mt-4 rounded-2xl bg-coral-soft px-4 py-3 text-sm text-[#b3410f]">
              This account isn&apos;t an active staff or admin account.
            </p>
          )}
          <div className="mt-5">
            <LoginForm />
          </div>
        </div>
      </div>
    </main>
  );
}
