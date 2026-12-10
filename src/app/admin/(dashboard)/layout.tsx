import Link from "next/link";
import { requireStaffOrAdmin } from "@/lib/auth";
import { signOut } from "../actions";

// Wraps every logged-in dashboard page. `(dashboard)` is a "route group": the
// bracketed folder name doesn't appear in URLs. /admin/login sits outside it.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaffOrAdmin();
  const isAdmin = profile.role === "admin";

  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/feedback", label: "Reviews" },
    ...(isAdmin
      ? [
          { href: "/admin/messes", label: "Messes & QR" },
          { href: "/admin/users", label: "People" },
        ]
      : []),
  ];

  return (
    <div className="min-h-dvh bg-stone-50">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white print:hidden">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 py-2 text-sm">
          <span className="mr-3 font-semibold">🍽️ Mess {isAdmin ? "Admin" : "Staff"}</span>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 hover:bg-stone-100">
              {l.label}
            </Link>
          ))}
          <div className="ml-auto flex items-center gap-1">
            <Link href="/admin/account" className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100">
              {profile.full_name || profile.email}
            </Link>
            <form action={signOut}>
              <button className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100">Sign out</button>
            </form>
          </div>
        </nav>
      </header>
      <div className="mx-auto max-w-5xl p-4">{children}</div>
    </div>
  );
}
