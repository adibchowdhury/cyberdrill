"use client";

import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** The parts of the forms inside a `TerminalWindow`. */

// 16px text on phones, so they do not zoom in when a field is focused.
const row =
  "flex h-11 items-center rounded-lg border border-[#566886] bg-background pl-3 text-base focus-within:border-accent focus-within:ring-1 focus-within:ring-accent sm:text-sm";
const label = "flex h-full min-w-0 flex-1 cursor-text items-center gap-2.5 pr-3";
const input = "peer h-full w-full min-w-0 bg-transparent text-foreground caret-accent outline-none placeholder-shown:caret-transparent";

export const terminalLink = "rounded-sm font-medium text-accent outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent";

function Prompt({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className={label}>
      <span className="text-accent" aria-hidden="true">
        &gt;
      </span>
      <span className="shrink-0 text-foreground">{name}:</span>
      <span className="relative flex h-full min-w-0 flex-1 items-center">
        {children}
        {/* The block cursor: in the focused field until something is typed. */}
        <span className="terminal-cursor pointer-events-none absolute left-0 hidden h-5 w-2 bg-primary peer-placeholder-shown:peer-focus:block" aria-hidden="true" />
      </span>
    </label>
  );
}

export function EmailField({ errorId }: { errorId?: string }) {
  // Kept in state, because a form action clears the fields and an error should not cost you the email.
  const [email, setEmail] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  // Ready to type with a mouse and keyboard. On a phone this would open the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={row}>
      <Prompt name="Email">
        <input
          ref={ref}
          name="email"
          type="email"
          autoComplete="email"
          placeholder=" "
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
          className={input}
        />
      </Prompt>
    </div>
  );
}

/** `minLength` marks a new password; without it, this is the current one. */
export function PasswordField({ name = "password", label: text = "Password", minLength, hintId, errorId }: { name?: string; label?: string; minLength?: number; hintId?: string; errorId?: string }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className={row}>
      <Prompt name={text}>
        <input
          name={name}
          type={shown ? "text" : "password"}
          autoComplete={minLength ? "new-password" : "current-password"}
          autoCapitalize="none"
          spellCheck={false}
          placeholder=" "
          required
          minLength={minLength}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
          className={input}
        />
      </Prompt>
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={`${shown ? "Hide" : "Show"} ${text.toLowerCase()}`}
        className="mr-1 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-md text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Icon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export function FormError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm leading-6 text-warning-text" role="alert">
      {children}
    </p>
  );
}

export function FormMessage({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm leading-6 text-success-text" role="status">
      {children}
    </p>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-band disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
