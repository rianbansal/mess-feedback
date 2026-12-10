"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

const input = "mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base outline-none focus:border-stone-900";
const button = "h-12 w-full rounded-xl bg-stone-900 font-semibold text-white disabled:bg-stone-400";

export default function StudentLoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { step: "details" });

  if (state.step === "code") {
    return (
      <form action={action} className="space-y-4">
        <p className="text-sm text-stone-700">
          We emailed <strong>{state.email}</strong>. Type the code from the email below, <em>or</em> just tap the
          sign-in link in it on this phone. It can take a minute; check spam too.
        </p>
        <label className="block">
          <span className="text-sm font-medium">Code from the email</span>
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
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}
        <button name="intent" value="verify" disabled={pending} className={button}>
          {pending ? "Please wait…" : "Log in"}
        </button>
        <div className="flex items-center justify-between text-sm text-stone-600">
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
        <span className="text-sm font-medium">Roll number</span>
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
        <span className="text-sm font-medium">College email</span>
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
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button name="intent" value="send" disabled={pending} className={button}>
        {pending ? "Sending code…" : "Send code"}
      </button>
    </form>
  );
}
