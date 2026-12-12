"use client";

import { useActionState } from "react";
import { updateReview } from "@/app/admin/actions";
import { STATUSES, type Status } from "@/lib/constants";

const STATUS_STYLE: Record<Status, string> = {
  new: "bg-sky-soft text-[#2858b8] border-transparent",
  acknowledged: "bg-grape-soft text-[#6f3f9b] border-transparent",
  in_progress: "bg-sun-soft text-[#7a5500] border-transparent",
  resolved: "bg-leaf-soft text-[#1f7a50] border-transparent",
};

export default function StatusForm({ id, status, reply }: { id: string; status: Status; reply: string }) {
  const [state, action, pending] = useActionState(updateReview, null);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-start gap-2 border-t border-line pt-3">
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
        className="field min-w-48 flex-1 py-2 text-sm"
      />
      <button
        disabled={pending}
        className="btn-soft h-9 px-4 text-sm disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {state && (
        <span className={`self-center text-xs ${state.ok ? "text-[#1f7a50]" : "text-[#c2410c]"}`}>{state.message}</span>
      )}
    </form>
  );
}
