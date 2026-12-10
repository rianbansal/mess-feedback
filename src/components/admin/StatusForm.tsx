"use client";

import { useActionState } from "react";
import { updateFeedback } from "@/app/admin/actions";
import { STATUSES, type Status } from "@/lib/constants";

const STATUS_STYLE: Record<Status, string> = {
  new: "bg-sky-50 text-sky-800 border-sky-200",
  acknowledged: "bg-violet-50 text-violet-800 border-violet-200",
  in_progress: "bg-amber-50 text-amber-800 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export default function StatusForm({ id, status, reply }: { id: string; status: Status; reply: string }) {
  const [state, action, pending] = useActionState(updateFeedback, null);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-start gap-2 border-t border-stone-100 pt-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="previous_reply" value={reply} />
      <select
        name="status"
        defaultValue={status}
        aria-label="Status"
        className={`rounded-lg border px-2 py-1.5 text-sm ${STATUS_STYLE[status]}`}
      >
        {STATUSES.map((s) => (
          <option key={s.key} value={s.key}>
            {s.label}
          </option>
        ))}
      </select>
      <input
        name="reply"
        defaultValue={reply}
        maxLength={500}
        placeholder="Reply (optional, shown to students later)"
        aria-label="Reply"
        className="min-w-48 flex-1 rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
      />
      <button
        disabled={pending}
        className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium hover:bg-stone-100 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {state && (
        <span className={`self-center text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</span>
      )}
    </form>
  );
}
