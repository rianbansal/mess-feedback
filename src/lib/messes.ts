import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Mess } from "./types";
import { isUuid } from "./validation";

/**
 * Messes this person can see (RLS: staff → assigned ones, admin → all), plus
 * the one picked in ?mess= if it's among them.
 */
export async function visibleMesses(supabase: SupabaseClient, requested: unknown) {
  const { data } = await supabase.from("messes").select("id, name, location, is_active").order("name");
  const messes = (data ?? []) as Mess[];
  const selected = isUuid(requested) && messes.some((m) => m.id === requested) ? requested : "";
  return { messes, selected, nameOf: (id: string) => messes.find((m) => m.id === id)?.name ?? "Unknown mess" };
}
