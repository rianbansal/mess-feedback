"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Mess } from "@/lib/types";

/** "All messes / AR Hostels Mess / …" picker. Stores the choice in ?mess= */
export default function MessFilter({ messes, value }: { messes: Mess[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (messes.length < 2) return null;

  return (
    <select
      aria-label="Mess"
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params);
        if (e.target.value) next.set("mess", e.target.value);
        else next.delete("mess");
        next.delete("page");
        router.push(`${pathname}?${next}`);
      }}
      className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm"
    >
      <option value="">All messes</option>
      {messes.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
          {m.is_active ? "" : " (inactive)"}
        </option>
      ))}
    </select>
  );
}
