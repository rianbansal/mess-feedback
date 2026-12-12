"use server";

// Dashboard server actions. Most run as the logged-in staff member/admin, so
// the database (RLS + column grants) decides what's allowed. The few that need
// the secret key (creating/removing logins) check for an admin first.

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaffOrAdmin } from "@/lib/auth";
import { STATUSES } from "@/lib/constants";
import { openAuthor } from "@/lib/identity";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid, normalizeEmail } from "@/lib/validation";

export type ActionState = { ok: boolean; message: string } | null;
const fail = (message: string): ActionState => ({ ok: false, message });
const done = (message: string): ActionState => ({ ok: true, message });

// ---------- Login ----------

export async function signIn(_prev: { error: string } | null, form: FormData) {
  const email = normalizeEmail(form.get("email"));
  const password = String(form.get("password") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Wrong email or password." };

  const { data: me } = await supabase.from("users").select("role, is_active").eq("id", data.user.id).maybeSingle();
  if (!me || !me.is_active) {
    await supabase.auth.signOut();
    return { error: "This account isn't an active staff or admin account." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function changePassword(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireStaffOrAdmin();
  const password = String(form.get("password") ?? "");
  if (password.length < 10) return fail("Use at least 10 characters.");
  if (password !== form.get("confirm")) return fail("The two passwords don't match.");
  const { error } = await supabase.auth.updateUser({ password });
  return error ? fail(error.message) : done("Password changed.");
}

// ---------- Reviews ----------

export async function updateReview(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireStaffOrAdmin();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  const reply = String(form.get("reply") ?? "").trim().slice(0, 500);
  const previousReply = String(form.get("previous_reply") ?? "");
  if (!isUuid(id) || !STATUSES.some((s) => s.key === status)) return fail("Invalid input");

  const changes: Record<string, string | null> = { status, admin_reply: reply || null };
  if (reply !== previousReply) changes.replied_at = reply ? new Date().toISOString() : null;

  const { data, error } = await supabase.from("reviews").update(changes).eq("id", id).select("id");
  if (error || !data?.length) return fail("Couldn't save. You may not have access to this mess.");
  revalidatePath("/admin", "layout");
  return done("Saved");
}

export type RevealState = { ok: true; roll_no: string; email: string } | { ok: false; message: string } | null;

/**
 * Admin only, enforced by the database function, which logs the reveal and
 * hands back the sealed author. Only this server holds the key to open it.
 */
export async function revealAuthor(_prev: RevealState, form: FormData): Promise<RevealState> {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (!isUuid(id)) return { ok: false, message: "Invalid review." };
  const { data, error } = await supabase.rpc("reveal_review_author", {
    p_review_id: id,
    p_reason: String(form.get("reason") ?? ""),
  });
  if (error) return { ok: false, message: error.message };
  const author = openAuthor(typeof data === "string" ? data : null);
  if (!author) return { ok: false, message: "Couldn't read who wrote this (demo data, or IDENTITY_KEY has changed)." };
  return { ok: true, roll_no: author.roll, email: author.email };
}

// ---------- Messes & QR codes (admin) ----------

export async function createMess(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const name = String(form.get("name") ?? "").trim();
  const location = String(form.get("location") ?? "").trim() || null;
  if (name.length < 2) return fail("Enter a name.");

  const { data, error } = await supabase.from("messes").insert({ name, location }).select("id").single();
  if (error) return fail(error.code === "23505" ? "A mess with that name already exists." : error.message);

  // Every new mess starts with one QR code.
  await supabase.from("qr_codes").insert({ mess_id: data.id, code: newCode(name), label: "Main" });
  revalidatePath("/admin/messes");
  return done(`Added ${name}.`);
}

export async function updateMess(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const location = String(form.get("location") ?? "").trim() || null;
  const is_active = form.get("is_active") === "on";
  if (!isUuid(id) || name.length < 2) return fail("Enter a name.");

  const { error } = await supabase.from("messes").update({ name, location, is_active }).eq("id", id);
  if (error) return fail(error.code === "23505" ? "A mess with that name already exists." : error.message);
  revalidatePath("/admin", "layout");
  return done("Saved");
}

function newCode(messName: string) {
  const slug = messName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "mess";
  return `${slug}-${randomBytes(4).toString("hex")}`;
}

export async function addQrCode(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const messId = String(form.get("mess_id") ?? "");
  const label = String(form.get("label") ?? "").trim().slice(0, 60) || null;
  const { data: mess } = await supabase.from("messes").select("name").eq("id", messId).maybeSingle();
  if (!mess) return fail("Mess not found.");

  const { error } = await supabase.from("qr_codes").insert({ mess_id: messId, code: newCode(mess.name), label });
  if (error) return fail(error.message);
  revalidatePath(`/admin/messes/${messId}`);
  return done("New QR code added.");
}

export async function setQrActive(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const messId = String(form.get("mess_id") ?? "");
  await supabase.from("qr_codes").update({ is_active: form.get("active") === "1" }).eq("id", id);
  revalidatePath(`/admin/messes/${messId}`);
}

// ---------- People (admin) ----------

export async function createStaff(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { profile } = await requireAdmin();
  const email = normalizeEmail(form.get("email"));
  const full_name = String(form.get("full_name") ?? "").trim().slice(0, 100) || null;
  const password = String(form.get("password") ?? "");
  const role = form.get("role") === "admin" ? "admin" : "staff";
  const mess_ids = form.getAll("mess_ids").map(String).filter(isUuid);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email.");
  if (password.length < 10) return fail("Temporary password must be at least 10 characters.");
  if (role === "staff" && mess_ids.length === 0) return fail("Pick at least one mess for staff.");

  // Creating a login needs the secret key; we've checked this is an admin above.
  // The invite lets non-college emails (e.g. Gmail) past the sign-up guard.
  const db = createServiceClient();
  await db.from("staff_invites").upsert({ email });
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role },
  });
  await db.from("staff_invites").delete().eq("email", email);

  let userId = data?.user?.id;
  let reused = false;
  if (error || !userId) {
    const taken = error?.code === "email_exists" || /already/i.test(error?.message ?? "");
    if (!taken) return fail(error?.message ?? "Failed");

    // The email already has a login. If it has no `users` row it's a student
    // login (or an unfinished one): turn it into this staff login. Their past
    // reviews aren't linked to the login, so nothing about them changes.
    // If it's already staff/admin, refuse.
    const { data: existingId } = await db.rpc("auth_user_id_by_email", { p_email: email });
    if (!existingId) return fail("Someone already uses that email.");
    const { data: row } = await db.from("users").select("role").eq("id", existingId).maybeSingle();
    if (row) return fail(`That email already has a ${row.role} account.`);

    const { error: updErr } = await db.auth.admin.updateUserById(existingId, {
      password,
      email_confirm: true,
      app_metadata: { role },
    });
    if (updErr) return fail(updErr.message);
    userId = existingId as string;
    reused = true;
  }

  const { error: rowErr } = await db
    .from("users")
    .insert({ id: userId, email, role, full_name, mess_ids: role === "admin" ? [] : mess_ids });
  if (rowErr) {
    if (!reused) await db.auth.admin.deleteUser(userId); // undo half-created login
    return fail(rowErr.message);
  }
  console.log(`[admin] ${profile.email} created ${role} ${email}`);
  revalidatePath("/admin/users");
  return done(`Added ${email}. Share the temporary password with them privately; they can change it after logging in.`);
}

export async function updateStaffMesses(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const mess_ids = form.getAll("mess_ids").map(String).filter(isUuid);
  const { data, error } = await supabase.from("users").update({ mess_ids }).eq("id", id).eq("role", "staff").select("id");
  if (error || !data?.length) return fail("Couldn't save.");
  revalidatePath("/admin/users");
  return done("Saved");
}

export async function setUserActive(form: FormData) {
  const { supabase, profile } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (id === profile.id) return; // can't lock yourself out
  await supabase.from("users").update({ is_active: form.get("active") === "1" }).eq("id", id);
  revalidatePath("/admin/users");
}

export async function removeStaff(form: FormData) {
  const { profile } = await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (!isUuid(id) || id === profile.id) return;

  const db = createServiceClient();
  const { data: target } = await db.from("users").select("role, email").eq("id", id).maybeSingle();
  if (!target) return;
  await db.auth.admin.deleteUser(id); // also deletes their `users` row
  console.log(`[admin] ${profile.email} removed ${target.role} ${target.email}`);
  revalidatePath("/admin/users");
}
