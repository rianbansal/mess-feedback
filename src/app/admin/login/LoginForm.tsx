"use client";

import { useActionState } from "react";
import { signIn } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm font-semibold text-ink-soft">Email</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          className="field mt-1.5"
        />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-ink-soft">Password</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="field mt-1.5"
        />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-2 text-sm text-[#b3410f]">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="btn-primary h-12 w-full text-base"
      >
        {pending ? "Signing in…" : "Sign in →"}
      </button>
    </form>
  );
}
