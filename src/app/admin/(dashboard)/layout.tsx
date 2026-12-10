import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../actions";

// Wraps every logged-in admin page. `(dashboard)` is a "route group": the
// folder name in brackets doesn't appear in the URL, so pages inside are
// /admin and /admin/feedback. /admin/login sits outside, so it skips this check.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/admin/login");

  const { data: staff } = await supabase
    .from("staff")
    .select("role, full_name")
    .eq("user_id", userId)
    .maybeSingle();
  if (!staff) redirect("/admin/login?denied=1");

  return (
    <div className="min-h-dvh bg-stone-50">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white">
        <nav className="mx-auto flex max-w-5xl items-center gap-1 px-4 py-2 text-sm">
          <span className="mr-3 font-semibold">🍽️ Mess Admin</span>
          <Link href="/admin" className="rounded-md px-3 py-1.5 hover:bg-stone-100">
            Overview
          </Link>
          <Link href="/admin/feedback" className="rounded-md px-3 py-1.5 hover:bg-stone-100">
            Feedback
          </Link>
          <form action={signOut} className="ml-auto">
            <button className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100">
              Sign out{staff.role === "super_admin" ? " (super admin)" : ""}
            </button>
          </form>
        </nav>
      </header>
      <div className="mx-auto max-w-5xl p-4">{children}</div>
    </div>
  );
}
