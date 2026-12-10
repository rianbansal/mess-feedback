"use client";

// The student feedback form. Built for one-handed use on cheap phones:
// big tap targets, one screen, a sticky submit button, no extra libraries.

import { useActionState, useState } from "react";
import { submitFeedback, type SubmitState } from "@/app/actions";
import { CATEGORIES, ISSUE_TAGS, MESSAGE_MAX, RATING_WORDS, URGENT_TAGS, type CategoryKey } from "@/lib/constants";
import { formatTimeIST, type Meal } from "@/lib/meals";
import { signOutStudent } from "@/app/login/actions";
import type { ExistingReview } from "@/lib/types";
import Star from "./Star";

type MealOption = { key: Meal; label: string; open: boolean; start: string };

type Props = {
  messName: string;
  rollNo: string;
  serviceDate: string;
  dateLabel: string;
  meals: MealOption[];
  defaultMeal: Meal;
  existing: Partial<Record<Meal, ExistingReview>>;
};

export default function FeedbackForm({ messName, rollNo, serviceDate, dateLabel, meals, defaultMeal, existing }: Props) {
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(submitFeedback, null);
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  // Lets the student go back from the "thank you" screen to edit.
  const [dismissed, setDismissed] = useState<SubmitState>(null);

  const current = existing[meal];
  const mealName = meals.find((m) => m.key === meal)?.label ?? meal;
  const showThanks = state?.ok && state.meal === meal && state !== dismissed;

  return (
    <main className="mx-auto min-h-dvh max-w-md pb-28">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 px-4 pt-3 pb-3 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-stone-500">
          <span>
            {messName} · {dateLabel}
          </span>
          <form action={signOutStudent}>
            <button className="underline" title="Log out">
              {rollNo} · Log out
            </button>
          </form>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1" role="tablist">
          {meals.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={meal === m.key}
              disabled={!m.open}
              onClick={() => setMeal(m.key)}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                meal === m.key ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
              } disabled:text-stone-400`}
            >
              {m.label}
              {!m.open && <span className="block text-[10px] font-normal">opens {m.start}</span>}
              {existing[m.key] && <span className="ml-1 text-emerald-600">✓</span>}
            </button>
          ))}
        </div>
      </header>

      {showThanks ? (
        <ThankYou
          mealName={mealName}
          edited={state.edited}
          editableUntil={current?.editableUntil}
          onEdit={() => setDismissed(state)}
        />
      ) : current && !current.canEdit ? (
        <div className="px-4 py-12 text-center">
          <div className="text-4xl">✅</div>
          <h2 className="mt-3 text-lg font-semibold">You already rated {mealName.toLowerCase()}</h2>
          <p className="mt-1 text-stone-600">Thanks! You can rate the next meal when it opens.</p>
        </div>
      ) : (
        <MealForm
          // Remount (and re-fill) whenever the meal or the saved feedback changes.
          key={`${meal}-${current?.editableUntil ?? "new"}`}
          meal={meal}
          serviceDate={serviceDate}
          mealName={mealName}
          initial={current}
          action={formAction}
          pending={pending}
          error={state && !state.ok ? state.error : null}
        />
      )}
    </main>
  );
}

function MealForm({
  meal,
  serviceDate,
  mealName,
  initial,
  action,
  pending,
  error,
}: {
  meal: Meal;
  serviceDate: string;
  mealName: string;
  initial?: ExistingReview;
  action: (fd: FormData) => void;
  pending: boolean;
  error: string | null;
}) {
  const [rating, setRating] = useState(initial?.overall_rating ?? 0);
  const [cats, setCats] = useState<Partial<Record<CategoryKey, number>>>(() =>
    Object.fromEntries(CATEGORIES.filter((c) => initial?.[c.key]).map((c) => [c.key, initial![c.key]!])),
  );
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [message, setMessage] = useState(initial?.message ?? "");

  const toggleTag = (t: string) => setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  const setCat = (key: CategoryKey, v: number) => setCats((prev) => ({ ...prev, [key]: prev[key] === v ? undefined : v }));

  return (
    <form action={action} className="space-y-6 px-4 pt-5">
      {/* Hidden inputs carry the tapped values to the server action */}
      <input type="hidden" name="meal" value={meal} />
      <input type="hidden" name="service_date" value={serviceDate} />
      <input type="hidden" name="rating" value={rating || ""} />
      {CATEGORIES.map((c) => (
        <input key={c.key} type="hidden" name={c.key} value={cats[c.key] ?? ""} />
      ))}
      {tags.map((t) => (
        <input key={t} type="hidden" name="tags" value={t} />
      ))}

      {initial && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You already rated this meal at {initial.messName}. You can change it until{" "}
          {formatTimeIST(initial.editableUntil)}.
        </p>
      )}

      <section>
        <h1 className="text-lg font-semibold">How was {mealName.toLowerCase()}?</h1>
        <div className="mt-3 flex justify-between" role="radiogroup" aria-label="Overall rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}, ${RATING_WORDS[n]}`}
              onClick={() => setRating(n)}
              className="flex h-14 w-14 items-center justify-center rounded-full active:scale-90"
            >
              <Star filled={n <= rating} className="h-11 w-11" />
            </button>
          ))}
        </div>
        <p className="mt-1 h-5 text-center text-sm font-medium text-amber-700">{RATING_WORDS[rating]}</p>
      </section>

      <section>
        <h2 className="text-sm font-medium text-stone-700">Anything wrong? (tap all that apply)</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {ISSUE_TAGS.map((t) => {
            const on = tags.includes(t);
            const urgent = (URGENT_TAGS as string[]).includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(t)}
                className={`rounded-full border px-3 py-2 text-sm transition ${
                  on
                    ? urgent
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </section>

      <details className="group rounded-xl border border-stone-200" open={CATEGORIES.some((c) => initial?.[c.key])}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-stone-700">
          <span>
            Rate details <span className="font-normal text-stone-400">(optional)</span>
          </span>
          <span className="text-stone-400 transition group-open:rotate-180">▾</span>
        </summary>
        <div className="space-y-2 px-4 pb-4">
          {CATEGORIES.map((c) => (
            <div key={c.key} className="flex items-center justify-between">
              <span className="text-sm text-stone-600">{c.label}</span>
              <div className="flex" role="radiogroup" aria-label={c.label}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={cats[c.key] === n}
                    aria-label={`${c.label} ${n}`}
                    onClick={() => setCat(c.key, n)}
                    className="flex h-9 w-9 items-center justify-center"
                  >
                    <Star filled={n <= (cats[c.key] ?? 0)} className="h-6 w-6" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </details>

      <section>
        <label htmlFor="message" className="text-sm font-medium text-stone-700">
          Anything else? <span className="font-normal text-stone-400">(optional)</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. Dal was too watery, rotis ran out at 1:45"
          className="mt-2 w-full rounded-xl border border-stone-300 p-3 text-base outline-none focus:border-stone-900"
        />
        <p className="text-right text-xs text-stone-400">
          {message.length}/{MESSAGE_MAX}
        </p>
      </section>

      <p className="text-xs leading-relaxed text-stone-500">
        🔒 <strong>Private.</strong> Mess staff never see who wrote a review. The mess admin can look up the author of
        a specific review only when needed (e.g. a hygiene complaint), and every look-up is recorded. Please write
        about food and service, not about people.
      </p>

      <div className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white p-3">
        <div className="mx-auto max-w-md">
          {error && (
            <p role="alert" className="mb-2 text-center text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={!rating || pending}
            className="h-12 w-full rounded-xl bg-stone-900 font-semibold text-white disabled:bg-stone-300"
          >
            {pending ? "Sending…" : !rating ? "Tap a star to rate" : initial ? "Update feedback" : "Send feedback"}
          </button>
        </div>
      </div>
    </form>
  );
}

function ThankYou({
  mealName,
  edited,
  editableUntil,
  onEdit,
}: {
  mealName: string;
  edited: boolean;
  editableUntil?: string;
  onEdit: () => void;
}) {
  return (
    <div className="px-4 py-12 text-center">
      <div className="text-5xl">🙏</div>
      <h2 className="mt-3 text-xl font-semibold">{edited ? "Feedback updated" : "Thanks for your feedback!"}</h2>
      <p className="mt-1 text-stone-600">
        Your {mealName.toLowerCase()} feedback goes to the mess committee today.
      </p>
      {editableUntil && (
        <button type="button" onClick={onEdit} className="mt-6 text-sm font-medium text-stone-900 underline">
          Edit my feedback (until {formatTimeIST(editableUntil)})
        </button>
      )}
    </div>
  );
}
