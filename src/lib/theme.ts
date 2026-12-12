// Colour roles shared by the student form and the dashboard.
// Tailwind needs full class names written out, so each theme lists them.

import type { Meal } from "./meals";

export const MEAL_THEME: Record<
  Meal,
  { emoji: string; solid: string; soft: string; text: string; ring: string; hl: string }
> = {
  breakfast: {
    emoji: "☕",
    solid: "bg-sun",
    soft: "bg-sun-soft",
    text: "text-[#9a6b00]",
    ring: "ring-sun",
    hl: "var(--color-sun)",
  },
  lunch: {
    emoji: "🍛",
    solid: "bg-leaf",
    soft: "bg-leaf-soft",
    text: "text-[#1f7a50]",
    ring: "ring-leaf",
    hl: "#9be2bf",
  },
  dinner: {
    emoji: "🌙",
    solid: "bg-grape",
    soft: "bg-grape-soft",
    text: "text-[#6f3f9b]",
    ring: "ring-grape",
    hl: "#d9bff0",
  },
};

/** Colour for a 1–5 rating: coral (bad) → sun (okay) → leaf (good). */
export function ratingTone(avg: number | null) {
  if (avg === null || Number.isNaN(avg)) return { text: "text-muted", solid: "bg-line", soft: "bg-paper" };
  if (avg < 2.5) return { text: "text-[#d9531c]", solid: "bg-coral", soft: "bg-coral-soft" };
  if (avg < 3.5) return { text: "text-[#9a6b00]", solid: "bg-sun", soft: "bg-sun-soft" };
  return { text: "text-[#1f7a50]", solid: "bg-leaf", soft: "bg-leaf-soft" };
}
