import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the SECRET key. It BYPASSES row-level security.
 *
 * Used for the student side (QR lookup, saving and reading their reviews by
 * author hash; students have no RLS access of their own) and for admin-only
 * login management. `server-only` makes the build fail if this file is
 * ever imported into browser code, so the key can't leak to phones.
 */
export function createServiceClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
