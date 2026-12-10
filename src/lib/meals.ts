// Meal timings and "which meal is it right now?" logic.
// Everything is in IST. India has no daylight saving, so a fixed +5:30
// offset is safe and avoids timezone libraries.

export type Meal = "breakfast" | "lunch" | "dinner";

export const MEALS: { key: Meal; label: string; start: string; end: string }[] = [
  { key: "breakfast", label: "Breakfast", start: "07:30", end: "09:30" },
  { key: "lunch", label: "Lunch", start: "12:30", end: "14:00" },
  { key: "dinner", label: "Dinner", start: "19:50", end: "21:30" },
];

const IST_OFFSET_MIN = 330;
/** Feedback for a meal opens this many minutes before it starts. */
const GRACE_MIN = 15;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Current IST date (YYYY-MM-DD) and minutes since IST midnight. */
export function nowInIST(at = new Date()) {
  const ist = new Date(at.getTime() + IST_OFFSET_MIN * 60_000);
  return {
    date: ist.toISOString().slice(0, 10),
    minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
  };
}

/** Add days to a YYYY-MM-DD string. */
export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const todayIST = () => nowInIST().date;

/**
 * Which day's meals can be rated right now, which meals are open, and which
 * one to pre-select.
 *  - A meal opens 15 min before it starts and stays open for the rest of the day.
 *  - Before breakfast opens (midnight to 7:15), you're rating *yesterday's* meals,
 *    with dinner pre-selected, for people giving feedback late at night.
 */
export function getMealContext(at = new Date()) {
  const { date, minutes } = nowInIST(at);
  const firstOpen = toMinutes(MEALS[0].start) - GRACE_MIN;

  if (minutes < firstOpen) {
    return {
      serviceDate: shiftDate(date, -1),
      available: MEALS.map((m) => m.key),
      current: "dinner" as Meal,
    };
  }
  const available = MEALS.filter((m) => minutes >= toMinutes(m.start) - GRACE_MIN).map((m) => m.key);
  return { serviceDate: date, available, current: available[available.length - 1] };
}

/** How long after the 7:15 switch a form opened earlier can still submit
 *  yesterday's meals (someone who loaded the page at 7:14 and pressed send at 7:16). */
const SWITCH_GRACE_MIN = 30;

/** Can a review for this service date + meal be submitted right now? */
export function isReviewOpen(serviceDate: string, meal: Meal, at = new Date()) {
  const ctx = getMealContext(at);
  if (serviceDate === ctx.serviceDate) return ctx.available.includes(meal);
  const { date, minutes } = nowInIST(at);
  const switchAt = toMinutes(MEALS[0].start) - GRACE_MIN;
  return serviceDate === shiftDate(date, -1) && minutes >= switchAt && minutes < switchAt + SWITCH_GRACE_MIN;
}

export const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const mealLabel = (key: string) => MEALS.find((m) => m.key === key)?.label ?? key;

export const isMeal = (v: unknown): v is Meal => MEALS.some((m) => m.key === v);

/** "2026-12-06" → "Sun, 6 Dec" */
export function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Timestamp → "3:15 pm" in IST */
export function formatTimeIST(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}
