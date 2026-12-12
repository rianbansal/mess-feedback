import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Shapes, Sparkle } from "@/components/Decor";
import FeedbackForm from "@/components/FeedbackForm";
import { chooseMess } from "./actions";
import { getSession } from "@/lib/auth";
import { EDIT_WINDOW_MS } from "@/lib/constants";
import { MESS_COOKIE } from "@/lib/cookies";
import { MEALS, formatDate, getMealContext, type Meal } from "@/lib/meals";
import { authorHash } from "@/lib/identity";
import { createServiceClient } from "@/lib/supabase/service";
import type { ExistingReview } from "@/lib/types";
import { isUuid } from "@/lib/validation";

// Student home page: the review form.
//   not logged in      → /login
//   staff / admin      → link to the dashboard
//   no QR scanned yet  → "scan the QR code"
export default async function Home({ searchParams }: PageProps<"/">) {
  const { invalid } = await searchParams;
  const { profile, blocked, student } = await getSession();

  if (blocked) redirect("/login?error=blocked");
  if (profile) {
    return (
      <Notice title="You're logged in as mess staff">
        <Link href="/admin" className="btn-primary mt-3 h-12 px-6">
          Open the dashboard →
        </Link>
      </Notice>
    );
  }
  if (!student) redirect("/login");

  // Students can't read the messes table directly (RLS), so the server looks it up.
  const db = createServiceClient();
  const { data: messes } = await db.from("messes").select("id, name, is_active").order("name");
  const messName = new Map((messes ?? []).map((m) => [m.id, m.name]));

  const messId = (await cookies()).get(MESS_COOKIE)?.value;
  const mess = isUuid(messId) && invalid !== "1" ? messes?.find((m) => m.id === messId && m.is_active) : undefined;
  if (!mess) {
    // No (valid) QR scanned: let the logged-in student pick their mess instead.
    return (
      <Notice title="Which mess are you in?">
        <p>
          {invalid === "1"
            ? "That QR code isn't active any more. Pick your mess below, or scan another code."
            : "Scan the QR code on your table, or pick your mess:"}
        </p>
        <form action={chooseMess} className="mt-5 flex w-full flex-col gap-2.5">
          {(messes ?? [])
            .filter((m) => m.is_active)
            .map((m, i) => (
              <button
                key={m.id}
                name="mess_id"
                value={m.id}
                className="card flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition hover:border-ink/30 active:scale-[0.99]"
              >
                <span
                  aria-hidden
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${["bg-leaf-soft", "bg-sun-soft", "bg-grape-soft", "bg-sky-soft"][i % 4]}`}
                >
                  🍽️
                </span>
                <span className="flex-1 font-semibold text-ink">{m.name}</span>
                <span aria-hidden className="text-muted">
                  →
                </span>
              </button>
            ))}
        </form>
      </Notice>
    );
  }

  const ctx = getMealContext();

  // This student's reviews for today's meals, found by their author hash.
  const { data: mine } = await db
    .from("reviews")
    .select("meal, mess_id, created_at, overall_rating, taste, quantity, hygiene, temperature, service, tags, message")
    .eq("author_hash", authorHash(student.email))
    .eq("meal_date", ctx.serviceDate);

  const existing = withEditWindow(mine ?? [], (id) => messName.get(id) ?? "another mess");

  return (
    <FeedbackForm
      messName={mess.name}
      rollNo={student.roll}
      serviceDate={ctx.serviceDate}
      dateLabel={formatDate(ctx.serviceDate)}
      meals={MEALS.map((m) => ({ key: m.key, label: m.label, open: ctx.available.includes(m.key), start: m.start }))}
      defaultMeal={ctx.current}
      existing={existing}
    />
  );
}

/** Adds "can still edit until …" to each of today's reviews (2-hour window). */
function withEditWindow(
  rows: (Omit<ExistingReview, "editableUntil" | "canEdit" | "messName"> & { meal: string; mess_id: string; created_at: string })[],
  messName: (id: string) => string,
) {
  const now = Date.now();
  const existing: Partial<Record<Meal, ExistingReview>> = {};
  for (const { meal, mess_id, created_at, ...r } of rows) {
    const until = new Date(created_at).getTime() + EDIT_WINDOW_MS;
    existing[meal as Meal] = {
      ...r,
      messName: messName(mess_id),
      editableUntil: new Date(until).toISOString(),
      canEdit: until > now,
    };
  }
  return existing;
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-4 pb-10">
      <Logo />
      <section className="relative mt-10">
        <Shapes tone="sun" className="absolute top-0 right-0 w-[72px]" />
        <Sparkle className="absolute top-20 right-24 h-4 w-4" color="var(--color-leaf)" />
        <p className="eyebrow text-leaf">Mess feedback</p>
        <h1 className="mt-2 pr-24 font-display text-[34px] leading-[1.05] font-bold tracking-tight">{title}</h1>
        <div className="mt-3 w-full text-ink-soft">{children}</div>
      </section>
    </main>
  );
}
