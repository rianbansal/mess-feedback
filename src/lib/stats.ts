import { CATEGORIES } from "./constants";
import type { MealStatRow } from "./types";

/** Combine many meal_stats rows (days / meals) into one summary. */
export function summarize(rows: MealStatRow[]) {
  const responses = rows.reduce((s, r) => s + r.responses, 0);
  const ratingSum = rows.reduce((s, r) => s + r.rating_sum, 0);
  const low = rows.reduce((s, r) => s + r.low_count, 0);
  const urgent = rows.reduce((s, r) => s + r.urgent_count, 0);

  const categories = CATEGORIES.map((c) => {
    const n = rows.reduce((s, r) => s + r[`${c.key}_n`], 0);
    const sum = rows.reduce((s, r) => s + r[`${c.key}_sum`], 0);
    return { key: c.key, label: c.label, avg: n ? sum / n : null, n };
  });

  return {
    responses,
    avg: responses ? ratingSum / responses : null,
    lowShare: responses ? low / responses : 0,
    urgent,
    categories,
  };
}

export const fmt = (n: number | null, digits = 1) => (n === null ? "-" : n.toFixed(digits));

/** Tailwind text colour for a 1-5 average. */
export const ratingColor = (avg: number | null) =>
  avg === null ? "text-stone-400" : avg < 2.5 ? "text-red-600" : avg < 3.5 ? "text-amber-600" : "text-emerald-600";

export const ratingBg = (avg: number | null) =>
  avg === null ? "bg-stone-300" : avg < 2.5 ? "bg-red-500" : avg < 3.5 ? "bg-amber-400" : "bg-emerald-500";
