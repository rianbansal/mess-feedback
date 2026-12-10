import { cookies } from "next/headers";
import FeedbackForm from "@/components/FeedbackForm";
import { EDIT_WINDOW_MS } from "@/lib/constants";
import { DEVICE_COOKIE, MESS_COOKIE, hashDevice, isUuid } from "@/lib/device";
import { MEALS, formatDate, getMealContext, type Meal } from "@/lib/meals";
import { createServiceClient } from "@/lib/supabase/service";
import type { ExistingFeedback } from "@/lib/types";

// Student home page: the feedback form.
// It's a Server Component, so it renders HTML on the server and ships only
// the small interactive form to the phone (fast on slow mess Wi-Fi).
export default async function Home({ searchParams }: PageProps<"/">) {
  const { invalid } = await searchParams;
  const cookieStore = await cookies();
  const messId = cookieStore.get(MESS_COOKIE)?.value;

  if (!isUuid(messId)) return <ScanPrompt invalid={invalid === "1"} />;

  const db = createServiceClient();
  const { data: mess } = await db
    .from("messes")
    .select("id, name")
    .eq("id", messId)
    .eq("is_active", true)
    .maybeSingle();
  if (!mess) return <ScanPrompt invalid />;

  const ctx = getMealContext();

  // Has this phone already rated today's meals? (for edit / "already done")
  const existing: Partial<Record<Meal, ExistingFeedback>> = {};
  const deviceId = cookieStore.get(DEVICE_COOKIE)?.value;
  if (isUuid(deviceId)) {
    const { data: locks } = await db
      .from("submission_locks")
      .select("meal, created_at, feedback (overall_rating, taste, quantity, hygiene, temperature, service, tags, message)")
      .match({ device_hash: hashDevice(deviceId), mess_id: mess.id, meal_date: ctx.serviceDate });

    const now = new Date();
    for (const lock of locks ?? []) {
      const fb = Array.isArray(lock.feedback) ? lock.feedback[0] : lock.feedback;
      if (!fb) continue;
      const until = new Date(new Date(lock.created_at).getTime() + EDIT_WINDOW_MS);
      existing[lock.meal as Meal] = { ...fb, editableUntil: until.toISOString(), canEdit: until > now };
    }
  }

  return (
    <FeedbackForm
      messName={mess.name}
      dateLabel={formatDate(ctx.serviceDate)}
      meals={MEALS.map((m) => ({
        key: m.key,
        label: m.label,
        open: ctx.available.includes(m.key),
        start: m.start,
      }))}
      defaultMeal={ctx.current}
      existing={existing}
    />
  );
}

function ScanPrompt({ invalid }: { invalid?: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-5xl" aria-hidden>
        🍽️
      </div>
      <h1 className="text-xl font-semibold">Mess Feedback</h1>
      <p className="text-stone-600">
        {invalid
          ? "That QR code isn't valid any more. Please scan the QR code on your mess table again."
          : "Scan the QR code on your mess table to rate today's meal. It takes 10 seconds and it's anonymous."}
      </p>
    </main>
  );
}
