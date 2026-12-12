import Link from "next/link";
import MessFilter from "@/components/admin/MessFilter";
import { Shapes } from "@/components/Decor";
import { requireStaffOrAdmin } from "@/lib/auth";
import { fetchAll } from "@/lib/fetch-all";
import { MEALS, formatDate, mealLabel, shiftDate, todayIST } from "@/lib/meals";
import { visibleMesses } from "@/lib/messes";
import { fmt, ratingBg, ratingColor, summarize } from "@/lib/stats";
import { MEAL_THEME } from "@/lib/theme";
import type { MealStatRow } from "@/lib/types";

export const metadata = { title: "Overview · Mess Feedback" };

// Goal: a mess admin understands "what went wrong today" in under a minute.
// Order on the page = order of importance: urgent → today → trends.
// RLS decides which messes' data each person sees.
export default async function OverviewPage({ searchParams }: PageProps<"/admin">) {
  const { supabase, profile } = await requireStaffOrAdmin();
  const { mess } = await searchParams;
  const { messes, selected, nameOf } = await visibleMesses(supabase, mess);

  if (messes.length === 0) {
    return (
      <p className="card p-6 text-ink-soft">
        {profile.role === "admin" ? (
          <>
            No messes yet. <Link href="/admin/messes" className="underline">Add your first mess</Link>.
          </>
        ) : (
          "You haven't been assigned to a mess yet. Ask the mess admin to add you."
        )}
      </p>
    );
  }

  const today = todayIST();
  const from30 = shiftDate(today, -29);
  const from7 = shiftDate(today, -6);
  // When a mess is picked, every query gets "only this mess" (otherwise RLS
  // already limits staff to their own messes).
  const messIds = selected ? [selected] : messes.map((m) => m.id);

  const [stats, tagRows, openRes, urgentRes] = await Promise.all([
    // fetchAll: these grow with the number of messes and can pass the 1000-row API limit.
    fetchAll<MealStatRow>((from, to) =>
      supabase
        .from("meal_stats")
        .select("*")
        .in("mess_id", messIds)
        .gte("meal_date", from30)
        .lte("meal_date", today)
        .order("meal_date")
        .order("mess_id")
        .order("meal")
        .range(from, to),
    ),
    fetchAll<{ tag: string; count: number }>((from, to) =>
      supabase
        .from("tag_counts")
        .select("tag, count")
        .in("mess_id", messIds)
        .gte("meal_date", from7)
        .order("meal_date")
        .order("mess_id")
        .order("meal")
        .order("tag")
        .range(from, to),
    ),
    supabase.from("reviews").select("id", { count: "exact", head: true }).in("mess_id", messIds).neq("status", "resolved"),
    supabase
      .from("reviews")
      .select("id, mess_id, meal_date, meal, tags, message")
      .in("mess_id", messIds)
      .eq("is_urgent", true)
      .neq("status", "resolved")
      .gte("meal_date", from7)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const week = summarize(stats.filter((r) => r.meal_date >= from7));
  const month = summarize(stats);
  const multi = !selected && messes.length > 1;
  const where = (messId: string) => (multi ? ` (${nameOf(messId)})` : "");
  const qs = selected ? `&mess=${selected}` : "";

  // Meals in the last 3 days that averaged below 2.5 with 10+ responses
  const badMeals = stats
    .filter((r) => r.meal_date >= shiftDate(today, -2) && r.responses >= 10 && r.rating_sum / r.responses < 2.5)
    .sort((a, b) => b.meal_date.localeCompare(a.meal_date));

  const tagTotals = new Map<string, number>();
  for (const t of tagRows) tagTotals.set(t.tag, (tagTotals.get(t.tag) ?? 0) + t.count);
  const topTags = [...tagTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxTag = topTags[0]?.[1] ?? 1;

  const trend = Array.from({ length: 14 }, (_, i) => {
    const date = shiftDate(today, i - 13);
    return { date, ...summarize(stats.filter((r) => r.meal_date === date)) };
  });
  const urgent = urgentRes.data ?? [];

  return (
    <div className="space-y-6">
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-leaf">
            {selected ? nameOf(selected) : messes.length > 1 ? "All messes" : messes[0].name} · {formatDate(today)}
          </p>
          <h1 className="mt-1 font-display text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
            How&apos;s the food <span className="highlight" style={{ "--hl": "var(--color-sun)" } as React.CSSProperties}>today?</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <MessFilter messes={messes} value={selected} />
          <Shapes tone="leaf" className="hidden w-16 sm:grid" />
        </div>
      </div>

      {(urgent.length > 0 || badMeals.length > 0) && (
        <section className="flex gap-4 rounded-[28px] border border-coral/30 bg-coral-soft p-5">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coral text-xl text-white">
            !
          </span>
          <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold text-[#a8370b]">Needs attention</h2>
          <ul className="mt-2 space-y-2 text-sm text-[#7c2a08]">
            {badMeals.map((m) => (
              <li key={`${m.mess_id}-${m.meal_date}-${m.meal}`}>
                <strong>
                  {mealLabel(m.meal)}, {formatDate(m.meal_date)}
                  {where(m.mess_id)}
                </strong>{" "}
                averaged {fmt(m.rating_sum / m.responses)}★ from {m.responses} reviews.{" "}
                <Link className="underline" href={`/admin/feedback?date=${m.meal_date}&meal=${m.meal}&mess=${m.mess_id}`}>
                  See reviews
                </Link>
              </li>
            ))}
            {urgent.map((f) => (
              <li key={f.id}>
                <strong>
                  {mealLabel(f.meal)}, {formatDate(f.meal_date)}
                  {where(f.mess_id)}:
                </strong>{" "}
                {f.tags.join(", ")}
                {f.message ? `: “${f.message}”` : ""}
              </li>
            ))}
          </ul>
          {urgent.length > 0 && (
            <Link href={`/admin/feedback?urgent=1&status=open${qs}`} className="btn mt-3 h-9 bg-coral px-4 text-sm text-white hover:brightness-95">
              Open all urgent reviews →
            </Link>
          )}
          </div>
        </section>
      )}

      <section>
        <h2 className="eyebrow mb-3 text-muted">Today, meal by meal</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {MEALS.map((meal) => {
            const s = summarize(stats.filter((r) => r.meal_date === today && r.meal === meal.key));
            const prev = summarize(
              stats.filter((r) => r.meal === meal.key && r.meal_date >= shiftDate(today, -7) && r.meal_date < today),
            );
            const delta = s.avg !== null && prev.avg !== null ? s.avg - prev.avg : null;
            const t = MEAL_THEME[meal.key];
            return (
              <Link
                key={meal.key}
                href={`/admin/feedback?date=${today}&meal=${meal.key}${qs}`}
                className={`relative overflow-hidden rounded-[28px] p-5 transition hover:-translate-y-0.5 ${t.soft}`}
              >
                <span aria-hidden className={`absolute -top-6 -right-6 h-20 w-20 rounded-full opacity-60 ${t.solid}`} />
                <div className="relative flex items-center gap-2 text-sm font-semibold text-ink-soft">
                  <span aria-hidden>{t.emoji}</span>
                  {meal.label}
                </div>
                <div className="relative mt-3 font-display text-5xl font-bold tracking-tight">
                  {fmt(s.avg)}
                  <span className="ml-1 text-2xl text-ink/50">★</span>
                </div>
                <div className="relative mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-ink-soft">
                  <span className="rounded-full bg-white/70 px-2.5 py-1">{s.responses} reviews</span>
                  {delta !== null && (
                    <span className={`rounded-full bg-white/70 px-2.5 py-1 ${delta >= 0 ? "text-[#1f7a50]" : "text-[#d9531c]"}`}>
                      {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)} vs last week
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-4">
        <Stat label="Avg rating · 7 days" value={`${fmt(week.avg)}★`} className={ratingColor(week.avg)} />
        <Stat label="Avg rating · 30 days" value={`${fmt(month.avg)}★`} className={ratingColor(month.avg)} />
        <Stat label="Reviews · 7 days" value={week.responses.toLocaleString("en-IN")} />
        <Stat label="Open issues" value={String(openRes.count ?? 0)} href={`/admin/feedback?status=open${qs}`} />
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg font-semibold">Daily average · last 14 days</h2>
        <div className="mt-4 flex h-40 items-end gap-1.5">
          {trend.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${formatDate(d.date)}: ${fmt(d.avg)}★, ${d.responses} reviews`}>
              <span className="text-[10px] text-muted">{fmt(d.avg)}</span>
              <div className={`w-full rounded-full ${ratingBg(d.avg)}`} style={{ height: `${Math.max(6, ((d.avg ?? 0) / 5) * 104)}px` }} />
              <span className="text-[10px] text-muted">{Number(d.date.slice(8))}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Category ratings · 7 days</h2>
          <ul className="mt-3 space-y-2">
            {week.categories.map((c) => (
              <li key={c.key} className="flex items-center gap-3 text-sm">
                <span className="w-24 text-ink-soft">{c.label}</span>
                <div className="h-2.5 flex-1 rounded-full bg-paper">
                  <div className={`h-2.5 rounded-full ${ratingBg(c.avg)}`} style={{ width: `${((c.avg ?? 0) / 5) * 100}%` }} />
                </div>
                <span className={`w-10 text-right font-medium ${ratingColor(c.avg)}`}>{fmt(c.avg)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Top complaints · 7 days</h2>
          {topTags.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No complaints tagged this week.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {topTags.map(([tag, count]) => (
                <li key={tag}>
                  <Link href={`/admin/feedback?tag=${encodeURIComponent(tag)}${qs}`} className="flex items-center gap-3 text-sm hover:underline">
                    <span className="w-36 text-ink-soft">{tag}</span>
                    <div className="h-2.5 flex-1 rounded-full bg-paper">
                      <div className="h-2.5 rounded-full bg-ink" style={{ width: `${(count / maxTag) * 100}%` }} />
                    </div>
                    <span className="w-8 text-right font-medium">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, className = "", href }: { label: string; value: string; className?: string; href?: string }) {
  const body = (
    <>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={`mt-1 font-display text-3xl font-bold tracking-tight ${className}`}>{value}</div>
    </>
  );
  const cls = "card block p-5";
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5 hover:border-ink/30`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
