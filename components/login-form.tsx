"use client";

import Link from "next/link";
import { ArrowUpRight, CornerDownLeft, Eye, EyeOff } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { login, type AuthState } from "@/app/auth/actions";
import { safeNext } from "@/lib/auth/next";

const initialState: AuthState = { error: null, message: null };

// 16px text, so phones do not zoom in when a field is focused.
const row =
  "flex h-14 cursor-text items-center gap-3 rounded-lg border border-[#566886] bg-background px-4 text-base focus-within:border-accent focus-within:ring-1 focus-within:ring-accent";
const field = "peer h-full w-full min-w-0 bg-transparent text-foreground caret-accent outline-none placeholder-shown:caret-transparent";
const link = "rounded-sm font-medium text-accent outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent";

/** The terminal's block cursor: shown in the focused field until something is typed. */
function Cursor() {
  return <span className="login-cursor pointer-events-none absolute left-0 hidden h-6 w-2.5 bg-primary peer-placeholder-shown:peer-focus:block" aria-hidden="true" />;
}

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "");
  const [state, formAction, pending] = useActionState(login, initialState);
  const error = state.error ?? params.get("error");
  const errorId = useId();
  // Kept in state, because a form action clears the fields and a wrong password should not cost you the email too.
  const [email, setEmail] = useState("");
  const [shown, setShown] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  // Ready to type with a mouse and keyboard. On a phone this would open the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) emailRef.current?.focus({ preventScroll: true });
  }, []);

  const described = { "aria-invalid": error ? true : undefined, "aria-describedby": error ? errorId : undefined } as const;

  return (
    <form action={formAction} className="mt-8 space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <label className={row}>
        <span className="text-accent" aria-hidden="true">
          &gt;
        </span>
        <span className="text-foreground">Email:</span>
        <span className="relative flex h-full min-w-0 flex-1 items-center">
          <input
            ref={emailRef}
            name="email"
            type="email"
            autoComplete="email"
            placeholder=" "
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            {...described}
            className={field}
          />
          <Cursor />
        </span>
      </label>
      <div className={`${row} pr-2`}>
        <label className="flex h-full min-w-0 flex-1 cursor-text items-center gap-3">
          <span className="text-accent" aria-hidden="true">
            &gt;
          </span>
          <span className="text-foreground">Password:</span>
          <span className="relative flex h-full min-w-0 flex-1 items-center">
            <input
              name="password"
              type={shown ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              placeholder=" "
              required
              {...described}
              className={field}
            />
            <Cursor />
          </span>
        </label>
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-md text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          {shown ? <EyeOff className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /> : <Eye className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="text-sm leading-6 text-warning-text" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-6 inline-flex h-14 w-full items-center justify-center gap-3 rounded-lg bg-primary text-lg font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-band disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
        {pending ? null : <CornerDownLeft className="h-5 w-5" strokeWidth={2} aria-hidden="true" />}
      </button>
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-3 pt-2 text-sm">
        <Link href="/forgot-password" className={link}>
          Forgot password?
        </Link>
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className={`${link} inline-flex items-center gap-1`}>
          Create account
          <ArrowUpRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </form>
  );
}
