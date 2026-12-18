"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { login, signup, type AuthState } from "@/app/auth/actions";
import { safeNext } from "@/lib/auth/next";

const initialState: AuthState = { error: null, message: null };

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "");
  const returnQuery = next ? `?next=${encodeURIComponent(next)}` : "";
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState(action, initialState);
  const queryError = mode === "login" ? params.get("error") : null;
  const error = state.error ?? queryError;
  const errorId = useId();
  const hintId = useId();

  if (state.message) {
    return (
      <p className="mt-6 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm leading-6 text-success-text" role="status">
        {state.message}
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <label className="block text-sm font-medium text-foreground">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
        />
      </label>
      <label className="block text-sm font-medium text-foreground">
        Password
        <input
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "signup" ? 8 : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={[mode === "signup" ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined}
          className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
        />
        {mode === "signup" ? (
          <span id={hintId} className="mt-1 block text-sm font-normal text-muted">
            At least 8 characters.
          </span>
        ) : null}
      </label>
      {mode === "login" ? (
        <p className="text-sm">
          <Link
            href="/forgot-password"
            className="font-medium text-cyan-text outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
          >
            Forgot password?
          </Link>
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm leading-6 text-warning-text" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
      </button>
      {mode === "signup" ? (
        <p className="text-xs leading-5 text-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="font-medium text-cyan-text underline outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
            Terms
          </Link>{" "}
          (which include binding individual arbitration and a class-action waiver; you can opt out within 30 days) and{" "}
          <Link href="/privacy" className="font-medium text-cyan-text underline outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
            Privacy Policy
          </Link>{" "}
          and confirm you are at least 13.
        </p>
      ) : null}
      <p className="text-sm text-muted">
        {mode === "login" ? (
          <>
            New to CyberDrill?{" "}
            <Link href={`/signup${returnQuery}`} className="font-medium text-cyan-text outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href={`/login${returnQuery}`} className="font-medium text-cyan-text outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
              Log in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
