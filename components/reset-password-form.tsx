"use client";

import { useActionState, useId } from "react";
import { updatePassword, type AuthState } from "@/app/auth/actions";

const initialState: AuthState = { error: null, message: null };

const fieldClass =
  "mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent";

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(updatePassword, initialState);
  const errorId = useId();
  const hintId = useId();
  const invalid = state.error ? true : undefined;

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-foreground">
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={invalid}
          aria-describedby={state.error ? `${hintId} ${errorId}` : hintId}
          className={fieldClass}
        />
        <span id={hintId} className="mt-1 block text-sm font-normal text-muted">
          At least 8 characters.
        </span>
      </label>
      <label className="block text-sm font-medium text-foreground">
        Confirm new password
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={invalid}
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
        {pending ? "Please wait…" : "Update password"}
      </button>
    </form>
  );
}
