"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Pill-shaped dashboard tabs; the current page is filled in. */
export default function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <div className="flex gap-1 overflow-x-auto rounded-full bg-paper p-1">
      {links.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
              active ? "bg-ink text-white" : "text-ink-soft hover:bg-white"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}
