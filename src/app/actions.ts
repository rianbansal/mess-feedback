"use server";

// Server Action: runs on the server when a student taps "Submit".
// The browser never sees the database key or the device hash.

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { CATEGORIES, EDIT_WINDOW_MS, ISSUE_TAGS, MESSAGE_MAX } from "@/lib/constants";
import { COOKIE_OPTIONS, DEVICE_COOKIE, MESS_COOKIE, hashDevice, isUuid } from "@/lib/device";
import { getMealContext, isMeal, mealLabel, type Meal } from "@/lib/meals";
import { isUrgent, moderateMessage } from "@/lib/moderation";
import { createServiceClient } from "@/lib/supabase/service";

export type SubmitState =
  | { ok: true; meal: Meal; edited: boolean }
  | { ok: false; error: string }
  | null;

const ratingOrNull = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

export async function submitFeedback(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const cookieStore = await cookies();

  // 1. Which mess? (set when the student scanned the table QR code)
  const messId = cookieStore.get(MESS_COOKIE)?.value;
  if (!isUuid(messId)) {
    return { ok: false, error: "Please scan the QR code on your mess table first." };
  }

  // 2. Which phone? Create an id if the cookie was cleared.
  let deviceId = cookieStore.get(DEVICE_COOKIE)?.value;
  if (!isUuid(deviceId)) {
    deviceId = randomUUID();
    cookieStore.set(DEVICE_COOKIE, deviceId, COOKIE_OPTIONS);
  }

  // 3. Validate input. Never trust the browser.
  const { serviceDate, available } = getMealContext();
  const meal = form.get("meal");
  if (!isMeal(meal) || !available.includes(meal)) {
    return { ok: false, error: "That meal isn't open for feedback yet." };
  }
  const overall = ratingOrNull(form.get("rating"));
  if (!overall) return { ok: false, error: "Please tap a star rating." };

  const categories = Object.fromEntries(
    CATEGORIES.map((c) => [c.key, ratingOrNull(form.get(c.key))]),
  );
  const tags = [...new Set(form.getAll("tags").map(String))].filter((t) =>
    (ISSUE_TAGS as readonly string[]).includes(t),
  );
  const raw = String(form.get("message") ?? "").slice(0, MESSAGE_MAX);
  const { clean, flagged } = moderateMessage(raw);

  const row = {
    overall_rating: overall,
    ...categories,
    tags,
    message: clean || null,
    message_flagged: flagged,
    is_urgent: isUrgent(tags, clean),
  };

  const db = createServiceClient();
  const deviceHash = hashDevice(deviceId);
  const key = { device_hash: deviceHash, mess_id: messId, meal_date: serviceDate, meal };

  // 4. Already submitted for this meal? Then it's an edit, if still within 2 hours.
  const { data: lock, error: lockErr } = await db
    .from("submission_locks")
    .select("feedback_id, created_at")
    .match(key)
    .maybeSingle();
  if (lockErr) return { ok: false, error: "Something went wrong. Please try again." };

  if (lock) {
    if (Date.now() - new Date(lock.created_at).getTime() > EDIT_WINDOW_MS) {
      return { ok: false, error: `You already rated ${mealLabel(meal).toLowerCase()} today. Thanks!` };
    }
    const { error } = await db.from("feedback").update(row).eq("id", lock.feedback_id);
    if (error) return { ok: false, error: "Couldn't save your changes. Please try again." };
    revalidatePath("/");
    return { ok: true, meal, edited: true };
  }

  // 5. New submission: save the feedback, then claim the lock.
  const { data: inserted, error: insertErr } = await db
    .from("feedback")
    .insert({ ...row, mess_id: messId, meal_date: serviceDate, meal })
    .select("id")
    .single();
  if (insertErr || !inserted) {
    return { ok: false, error: "Couldn't save your feedback. Please try again." };
  }

  const { error: claimErr } = await db.from("submission_locks").insert({ ...key, feedback_id: inserted.id });
  if (claimErr) {
    // Double-tap / two tabs: another request won the race. Undo ours.
    await db.from("feedback").delete().eq("id", inserted.id);
    return { ok: false, error: `You already rated ${mealLabel(meal).toLowerCase()} today. Thanks!` };
  }

  revalidatePath("/");
  return { ok: true, meal, edited: false };
}
