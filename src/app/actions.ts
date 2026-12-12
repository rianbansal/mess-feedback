"use server";

// Server Action: runs on the server when a student taps "Send feedback".
// The student is identified by their Supabase login, verified here. Their
// identity is stored on the review only sealed (see src/lib/identity.ts).

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { authorHash, sealAuthor } from "@/lib/identity";
import { CATEGORIES, EDIT_WINDOW_MS, ISSUE_TAGS, MESSAGE_MAX } from "@/lib/constants";
import { COOKIE_OPTIONS, MESS_COOKIE } from "@/lib/cookies";
import { getMealContext, isIsoDate, isMeal, isReviewOpen, mealLabel, type Meal } from "@/lib/meals";
import { isUrgent, moderateMessage } from "@/lib/moderation";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/validation";

export type SubmitState =
  | { ok: true; meal: Meal; edited: boolean }
  | { ok: false; error: string }
  | null;

const ratingOrNull = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

/** "Which mess are you in?" fallback for students who didn't scan a QR code. */
export async function chooseMess(form: FormData) {
  const { student } = await getSession();
  const messId = String(form.get("mess_id") ?? "");
  if (student && isUuid(messId)) {
    const db = createServiceClient();
    const { data: mess } = await db.from("messes").select("id").eq("id", messId).eq("is_active", true).maybeSingle();
    if (mess) (await cookies()).set(MESS_COOKIE, mess.id, COOKIE_OPTIONS);
  }
  redirect("/");
}

export async function submitFeedback(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  // 1. Who? Must be a logged-in student (a login with a roll no, no staff row).
  const { student } = await getSession();
  if (!student) return { ok: false, error: "Please log in again." };
  const author_hash = authorHash(student.email);

  // 2. Which mess? (set when the student scanned the table QR code)
  const messId = (await cookies()).get(MESS_COOKIE)?.value;
  if (!isUuid(messId)) return { ok: false, error: "Please scan the QR code on your mess table first." };

  // 3. Validate input. Never trust the browser.
  // The form says which day it was showing, so a page loaded at 7:14 and sent
  // at 7:16 still counts for that day. isReviewOpen() checks it's allowed.
  const posted = form.get("service_date");
  const serviceDate = isIsoDate(posted) ? posted : getMealContext().serviceDate;
  const meal = form.get("meal");
  if (!isMeal(meal) || !isReviewOpen(serviceDate, meal)) {
    return { ok: false, error: "That meal isn't open for feedback right now. Please refresh the page." };
  }
  const overall = ratingOrNull(form.get("rating"));
  if (!overall) return { ok: false, error: "Please tap a star rating." };

  const categories = Object.fromEntries(CATEGORIES.map((c) => [c.key, ratingOrNull(form.get(c.key))]));
  const tags = [...new Set(form.getAll("tags").map(String))].filter((t) => (ISSUE_TAGS as readonly string[]).includes(t));
  // Clean first, then cut to the limit: "[number removed]" can be longer than
  // the number it replaces, and the database rejects messages over 500 chars.
  const { clean, flagged } = moderateMessage(String(form.get("message") ?? "").slice(0, MESSAGE_MAX * 2));
  const message = clean.slice(0, MESSAGE_MAX).trim();

  const row = {
    overall_rating: overall,
    ...categories,
    tags,
    message: message || null,
    message_flagged: flagged,
    is_urgent: isUrgent(tags, clean),
  };

  // Students can't write to `reviews` directly (no grant), so the server does it.
  const db = createServiceClient();
  const { data: mess } = await db.from("messes").select("id").eq("id", messId).eq("is_active", true).maybeSingle();
  if (!mess) return { ok: false, error: "This mess isn't active. Please scan the QR code again." };

  // 4. Already reviewed this meal? Then it's an edit, if still within 2 hours.
  const { data: existing, error: findErr } = await db
    .from("reviews")
    .select("id, created_at")
    .match({ author_hash, meal_date: serviceDate, meal })
    .maybeSingle();
  if (findErr) return { ok: false, error: "Something went wrong. Please try again." };

  const alreadyDone = `You already rated ${mealLabel(meal).toLowerCase()} today. Thanks!`;
  if (existing) {
    if (Date.now() - new Date(existing.created_at).getTime() > EDIT_WINDOW_MS) return { ok: false, error: alreadyDone };
    const { error } = await db.from("reviews").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: "Couldn't save your changes. Please try again." };
    revalidatePath("/");
    return { ok: true, meal, edited: true };
  }

  // 5. New review. The unique (author, date, meal) rule stops double-taps.
  const { error } = await db
    .from("reviews")
    .insert({ ...row, author_hash, author_enc: sealAuthor(student), mess_id: messId, meal_date: serviceDate, meal });
  if (error) {
    if (error.code === "23505") return { ok: false, error: alreadyDone };
    console.error("[review] insert failed:", error.message);
    return { ok: false, error: "Couldn't save your feedback. Please try again." };
  }

  revalidatePath("/");
  return { ok: true, meal, edited: false };
}
