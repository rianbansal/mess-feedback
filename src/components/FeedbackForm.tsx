"use client";

// The student feedback form. Built for one-handed use on cheap phones:
// big tap targets, one screen, a sticky submit button, no extra libraries.
// Each meal has its own colour (breakfast sun, lunch leaf, dinner grape).

import { useActionState, useState } from "react";
import { submitFeedback, type SubmitState } from "@/app/actions";
import { signOutStudent } from "@/app/login/actions";
import { CATEGORIES, ISSUE_TAGS, MESSAGE_MAX, RATING_WORDS, URGENT_TAGS, type CategoryKey } from "@/lib/constants";
import { formatTimeIST, type Meal } from "@/lib/meals";
import { MEAL_THEME, ratingTone } from "@/lib/theme";
import type { ExistingReview } from "@/lib/types";
import { Logo, Shapes, Sparkle } from "./Decor";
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

const TAG_EMOJI: Record<string, string> = {
  "Too salty": "🧂",
  "Too spicy": "🌶️",
  "Cold food": "🧊",
  Undercooked: "🍚",
  "Ran out of food": "🍽️",
  "Foreign object found": "⚠️",
  "Unclean utensils": "🧽",
  "Long queue": "⏳",
};

const SHAPE_TONE = { breakfast: "sun", lunch: "leaf", dinner: "grape" } as const;

export default function FeedbackForm({ messName, rollNo, serviceDate, dateLabel, meals, defaultMeal, existing }: Props) {
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(submitFeedback, null);
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  // Lets the student go back from the "thank you" screen to edit.
  const [dismissed, setDismissed] = useState<SubmitState>(null);

  const current = existing[meal];
  const mealName = meals.find((m) => m.key === meal)?.label ?? meal;
  const theme = MEAL_THEME[meal];
  const showThanks = state?.ok && state.meal === meal && state !== dismissed;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pb-36">
      <header className="flex items-center justify-between pt-4">
        <Logo />
        <form action={signOutStudent}>
          <button className="btn-soft h-9 px-3.5 text-xs" title="Log out">
            <span className="font-mono tracking-tight">{rollNo}</span>
            <span className="text-muted">· Log out</span>
          </button>
        </form>
      </header>

      {/* Hero */}
      <section className="relative mt-6">
        <Shapes tone={SHAPE_TONE[meal]} className="absolute top-1 right-0 w-[76px] opacity-95" />
        <Sparkle className="absolute top-[86px] right-[92px] h-4 w-4" color="var(--color-sky)" />
        <p className="eyebrow pr-24 text-leaf">
          {messName} · {dateLabel}
        </p>
        <h1 className="mt-2 pr-24 font-display text-[40px] leading-[1.02] font-bold tracking-tight">
          How was{" "}
          <span className="highlight" style={{ "--hl": theme.hl } as React.CSSProperties}>
            {mealName.toLowerCase()}?
          </span>
        </h1>
      </section>

      {/* Meal picker */}
      <div className="mt-5 flex gap-2" role="tablist" aria-label="Meal">
        {meals.map((m) => {
          const on = meal === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={on}
              disabled={!m.open}
              onClick={() => setMeal(m.key)}
              className={`flex flex-1 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-sm font-semibold transition active:scale-95 ${
                on
                  ? `${MEAL_THEME[m.key].solid} border-transparent text-ink shadow-sm`
                  : "border-line bg-white text-ink-soft"
              } disabled:border-dashed disabled:bg-transparent disabled:text-muted`}
            >
              <span className="flex items-center gap-1.5">
                <span aria-hidden>{m.open ? MEAL_THEME[m.key].emoji : "🔒"}</span>
                {m.label}
              </span>
              <span className={`text-[11px] font-medium ${on ? "text-ink/70" : ""}`}>
                {!m.open ? `opens ${m.start}` : existing[m.key] ? "rated ✓" : "open now"}
              </span>
            </button>
          );
        })}
      </div>

      {showThanks ? (
        <Celebrate
          tone={theme.solid}
          title={state.edited ? "Feedback updated" : "Thank you!"}
          body={`Your ${mealName.toLowerCase()} feedback goes to the mess committee today.`}
        >
          {current?.editableUntil && (
            <button type="button" onClick={() => setDismissed(state)} className="btn-soft mt-6 h-11 px-5 text-sm">
              ✏️ Edit my feedback · until {formatTimeIST(current.editableUntil)}
            </button>
          )}
        </Celebrate>
      ) : current && !current.canEdit ? (
        <Celebrate
          tone={theme.solid}
          title={`${mealName} is rated`}
          body="Thanks! You can rate the next meal when it opens."
        />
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
  const tone = ratingTone(rating || null);

  return (
    <form action={action} className="mt-5 space-y-4">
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
        <p className="rounded-2xl bg-sun-soft px-4 py-3 text-sm text-[#7a5500]">
          ✏️ You rated this at <strong>{initial.messName}</strong>. You can change it until{" "}
          <strong>{formatTimeIST(initial.editableUntil)}</strong>.
        </p>
      )}

      <section className="card p-5">
        <p className="eyebrow text-muted">Overall</p>
        <div className="mt-2 flex justify-between" role="radiogroup" aria-label="Overall rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}, ${RATING_WORDS[n]}`}
              onClick={() => setRating(n)}
              className="flex h-14 w-14 items-center justify-center rounded-full transition active:scale-90"
            >
              <Star filled={n <= rating} className={`h-12 w-12 transition ${n <= rating ? "scale-105" : ""}`} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex h-7 justify-center">
          {rating ? (
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${tone.soft} ${tone.text}`}>
              {RATING_WORDS[rating]}
            </span>
          ) : (
            <span className="text-sm text-muted">Tap a star</span>
          )}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg font-semibold">Anything off?</h2>
        <p className="text-sm text-muted">Tap all that apply. Skip if it was fine.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ISSUE_TAGS.map((t) => {
            const on = tags.includes(t);
            const urgent = (URGENT_TAGS as string[]).includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(t)}
                className={`chip ${
                  on
                    ? urgent
                      ? "border-coral bg-coral text-white"
                      : "border-ink bg-ink text-white"
                    : "border-line bg-paper text-ink-soft hover:border-ink/30"
                }`}
              >
                <span aria-hidden>{TAG_EMOJI[t]}</span>
                {t}
              </button>
            );
          })}
        </div>
      </section>

      <details className="card group overflow-hidden" open={CATEGORIES.some((c) => initial?.[c.key])}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
          <span className="font-display text-lg font-semibold">Rate the details</span>
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs text-muted">optional</span>
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-paper text-muted transition group-open:rotate-180">
              ▾
            </span>
          </span>
        </summary>
        <div className="space-y-1 px-5 pb-4">
          {CATEGORIES.map((c) => (
            <div key={c.key} className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink-soft">{c.label}</span>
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

      <section className="card p-5">
        <label htmlFor="message" className="font-display text-lg font-semibold">
          Anything else?
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. Dal was too watery, rotis ran out at 1:45"
          className="field mt-2 resize-none"
        />
        <p className="mt-1 text-right text-xs text-muted">
          {message.length}/{MESSAGE_MAX}
        </p>
      </section>

      <p className="flex gap-3 px-1 text-xs leading-relaxed text-muted">
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-sm">
          🔒
        </span>
        <span>
          <strong className="text-ink-soft">Private.</strong> Mess staff never see who wrote a review. The mess admin
          can look up the author of a specific review only when needed (e.g. a hygiene complaint), and every look-up is
          recorded. Please write about food and service, not about people.
        </span>
      </p>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper/95 to-transparent px-4 pt-6 pb-4">
        <div className="mx-auto max-w-md">
          {error && (
            <p role="alert" className="mb-2 rounded-2xl bg-coral-soft px-4 py-2 text-center text-sm text-[#b3410f]">
              {error}
            </p>
          )}
          <button type="submit" disabled={!rating || pending} className="btn-primary h-14 w-full text-base shadow-lg shadow-ink/20">
            {pending ? "Sending…" : !rating ? "Tap a star to rate" : initial ? "Update feedback →" : `Send ${mealName.toLowerCase()} feedback →`}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Big friendly confirmation: a coloured disc with a tick, plus sparkles. */
function Celebrate({ tone, title, body, children }: { tone: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <section className="card relative mt-5 overflow-hidden px-6 py-12 text-center">
      <Sparkle className="absolute top-6 left-8 h-5 w-5" color="var(--color-sun)" />
      <Sparkle className="absolute top-14 right-10 h-3.5 w-3.5" color="var(--color-sky)" />
      <Sparkle className="absolute bottom-10 left-12 h-3 w-3" color="var(--color-grape)" />
      <div className={`mx-auto grid h-24 w-24 place-items-center rounded-full ${tone}`}>
        <svg viewBox="0 0 24 24" className="h-11 w-11" aria-hidden>
          <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="var(--color-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h2 className="mt-5 font-display text-3xl font-bold tracking-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-ink-soft">{body}</p>
      {children}
    </section>
  );
}
