"use server";

// Admin server actions. These use the logged-in staff member's session, so the
// database (RLS + column grants) decides what they're allowed to do.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { STATUSES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_prev: { error: string } | null, form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Wrong email or password." };

  const { data: staff } = await supabase.from("staff").select("role").eq("user_id", data.user.id).maybeSingle();
  if (!staff) {
    await supabase.auth.signOut();
    return { error: "This account isn't registered as mess staff." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export type UpdateState = { ok: boolean; message: string } | null;

export async function updateFeedback(_prev: UpdateState, form: FormData): Promise<UpdateState> {
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  const reply = String(form.get("reply") ?? "").trim().slice(0, 500);
  const previousReply = String(form.get("previous_reply") ?? "");

  if (!STATUSES.some((s) => s.key === status)) return { ok: false, message: "Invalid status" };

  const changes: Record<string, string | null> = { status, admin_reply: reply || null };
  if (reply !== previousReply) changes.replied_at = reply ? new Date().toISOString() : null;

  const supabase = await createClient();
  const { data, error } = await supabase.from("feedback").update(changes).eq("id", id).select("id");
  if (error || !data?.length) return { ok: false, message: "Couldn't save. Are you still logged in?" };

  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved" };
}
