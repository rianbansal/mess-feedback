"use client";

// Admin-only: look up who wrote a review. The database checks the caller is
// an admin, requires a reason, and records the look-up in identity_reveals.

import { useActionState, useState } from "react";
import { revealAuthor, type RevealState } from "@/app/admin/actions";

export default function RevealButton({ reviewId }: { reviewId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<RevealState, FormData>(revealAuthor, null);

  if (state?.ok) {
    return (
      <p className="mt-2 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">
        👤 Roll no <strong>{state.roll_no ?? "-"}</strong> · {state.email}
        {state.full_name ? ` · ${state.full_name}` : ""}
        <span className="ml-2 text-xs text-violet-600">(this look-up was logged)</span>
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-xs text-stone-500 underline">
        Reveal student
      </button>
    );
  }

  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={reviewId} />
      <input
        name="reason"
        required
        minLength={5}
        maxLength={300}
        autoFocus
        placeholder="Reason (logged), e.g. hygiene follow-up"
        className="min-w-56 flex-1 rounded-lg border border-violet-300 px-2 py-1.5 text-sm"
      />
      <button disabled={pending} className="rounded-lg bg-violet-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
        {pending ? "…" : "Reveal"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-stone-500 underline">
        Cancel
      </button>
      {state && !state.ok && <span className="w-full text-xs text-red-700">{state.message}</span>}
    </form>
  );
}
