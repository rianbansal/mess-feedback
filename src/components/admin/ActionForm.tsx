"use client";

// A <form> wired to a server action that returns { ok, message }.
// Shows a pending label on the button and the result message next to it.
// Inputs are passed in as children (they can be server-rendered).

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin/actions";

type Props = {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  /** Clear the inputs after a successful submit (for "add" forms). */
  resetOnSuccess?: boolean;
};

export default function ActionForm({ action, submitLabel, children, className, buttonClassName, resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-2">
        <button
          disabled={pending}
          className={
            buttonClassName ??
            "rounded-lg bg-stone-900 px-4 py-1.5 text-sm font-medium text-white disabled:bg-stone-400"
          }
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {state && (
          <span role="status" className={`text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
