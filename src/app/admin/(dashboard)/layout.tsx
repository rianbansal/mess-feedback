import Link from "next/link";
import NavLinks from "@/components/admin/NavLinks";
import { Logo } from "@/components/Decor";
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
  const name = profile.full_name || profile.email;

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-10 px-3 pt-3 print:hidden">
        <nav className="card mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:rounded-full sm:px-4">
          <Logo href="/admin" label={isAdmin ? "mess admin" : "mess staff"} />
          <div className="order-3 w-full sm:order-none sm:w-auto">
            <NavLinks links={links} />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href="/admin/account"
              title="My account"
              className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-ink-soft hover:bg-paper"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-grape-soft text-xs font-bold text-[#6f3f9b] uppercase">
                {name.slice(0, 1)}
              </span>
              <span className="hidden max-w-36 truncate md:inline">{name}</span>
            </Link>
            <form action={signOut}>
              <button className="btn-soft h-8 px-3 text-xs">Sign out</button>
            </form>
          </div>
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
