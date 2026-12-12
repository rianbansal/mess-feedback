"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

const input = "field mt-1.5";
const button = "btn-primary h-13 w-full py-3.5 text-base";

export default function StudentLoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { step: "details" });

  if (state.step === "code") {
    return (
      <form action={action} className="space-y-4">
        <p className="rounded-2xl bg-leaf-soft px-4 py-3 text-sm text-[#1f5c3f]">
          We emailed <strong>{state.email}</strong>. Type the code from the email below, <em>or</em> just tap the
          sign-in link in it on this phone. It can take a minute; check spam too.
        </p>
        <label className="block">
          <span className="text-sm font-semibold text-ink-soft">Code from the email</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            autoFocus
            placeholder="12345678"
            className={`${input} text-center text-2xl tracking-[0.4em]`}
          />
        </label>
        {state.error && (
          <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-2 text-sm text-[#b3410f]">
            {state.error}
          </p>
        )}
        <button name="intent" value="verify" disabled={pending} className={button}>
          {pending ? "Please wait…" : "Log in →"}
        </button>
        <div className="flex items-center justify-between text-sm text-muted">
          <button name="intent" value="resend" disabled={pending} className="underline">
            {state.resent ? "Code sent again ✓" : "Resend code"}
          </button>
          <button name="intent" value="restart" disabled={pending} className="underline">
            Use a different email
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm font-semibold text-ink-soft">Roll number</span>
        <input
          name="roll"
          required
          autoComplete="off"
          autoCapitalize="characters"
          defaultValue={state.roll}
          placeholder="e.g. 22103045"
          className={input}
        />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-ink-soft">College email</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.email}
          placeholder="name.branch.yy@nitj.ac.in"
          className={input}
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-2 text-sm text-[#b3410f]">
          {state.error}
        </p>
      )}
      <button name="intent" value="send" disabled={pending} className={button}>
        {pending ? "Sending code…" : "Send me a code →"}
      </button>
    </form>
  );
}
