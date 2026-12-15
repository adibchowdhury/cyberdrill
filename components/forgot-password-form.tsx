"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { requestPasswordReset, type AuthState } from "@/app/auth/actions";

const initialState: AuthState = { error: null, message: null };

const fieldClass =
  "mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent";

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const linkInvalid = params.get("error") === "link_invalid";
  const [state, formAction, pending] = useActionState(requestPasswordReset, initialState);
  const errorId = useId();

  if (state.message) {
    return (
      <div className="mt-6 space-y-4">
        <p className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm leading-6 text-success-text" role="status">
          {state.message}
        </p>
        <p className="text-sm text-muted">
          <Link href="/login" className="font-medium text-cyan-text outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
            Back to log in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {linkInvalid ? (
        <p className="text-sm leading-6 text-warning-text" role="alert">
          That reset link is invalid or has expired. Request a new one.
        </p>
      ) : null}
      <label className="block text-sm font-medium text-foreground">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          className={fieldClass}
        />
      </label>
      {state.error ? (
        <p id={errorId} className="text-sm leading-6 text-warning-text" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Please wait…" : "Send reset link"}
      </button>
      <p className="text-sm text-muted">
        <Link href="/login" className="font-medium text-cyan-text outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
