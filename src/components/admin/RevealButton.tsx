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
      <p className="mt-2 rounded-2xl bg-grape-soft px-4 py-2.5 text-sm text-[#4e2a70]">
        👤 Roll no <strong>{state.roll_no}</strong> · {state.email}
        <span className="ml-2 text-xs text-[#6f3f9b]">(this look-up was logged)</span>
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-xs text-muted underline">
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
        className="field min-w-56 flex-1 border-grape/40 py-2 text-sm"
      />
      <button disabled={pending} className="btn h-9 bg-grape px-4 text-sm text-white hover:brightness-95 disabled:opacity-50">
        {pending ? "…" : "Reveal"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted underline">
        Cancel
      </button>
      {state && !state.ok && <span className="w-full text-xs text-[#c2410c]">{state.message}</span>}
    </form>
  );
}
