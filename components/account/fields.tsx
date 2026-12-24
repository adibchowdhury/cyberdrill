"use client";

import { Eye, EyeOff, Mail } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** The parts of the forms inside an `AccountCard`. */

const row = "relative flex h-12 items-center rounded-full border border-white/60 bg-[#0b1322]/40 focus-within:border-white focus-within:ring-1 focus-within:ring-white";
// 16px text, so phones do not zoom in when a field is focused.
const input = "account-input peer h-full w-full min-w-0 rounded-full bg-transparent pt-4 pr-12 pl-5 text-base text-foreground outline-none";
// The label fills the empty field, and moves up out of the way once there is something in it.
const label =
  "pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-[15px] text-foreground transition-all motion-reduce:transition-none peer-focus:top-3.5 peer-focus:text-[11px] peer-autofill:top-3.5 peer-autofill:text-[11px] peer-not-placeholder-shown:top-3.5 peer-not-placeholder-shown:text-[11px]";

export const accountLink = "rounded-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white";

export function EmailField({ errorId }: { errorId?: string }) {
  // Kept in state, because a form action clears the fields and an error should not cost you the email.
  const [email, setEmail] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();

  // Ready to type with a mouse and keyboard. On a phone this would open the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={row}>
      <input
        ref={ref}
        id={id}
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
      <label htmlFor={id} className={label}>
        Email
      </label>
      <Mail className="pointer-events-none absolute right-4.5 h-4.5 w-4.5 text-foreground" strokeWidth={1.75} aria-hidden="true" />
    </div>
  );
}

/** `minLength` marks a new password; without it, this is the current one. */
export function PasswordField({ name = "password", label: text = "Password", minLength, hintId, errorId }: { name?: string; label?: string; minLength?: number; hintId?: string; errorId?: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className={row}>
      <input
        id={id}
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
      <label htmlFor={id} className={label}>
        {text}
      </label>
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={`${shown ? "Hide" : "Show"} ${text.toLowerCase()}`}
        className="absolute right-1.5 grid h-9 w-9 cursor-pointer place-items-center rounded-full text-foreground outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
      >
        <Icon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export function FormError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-left text-sm leading-6 text-warning-text" role="alert">
      {children}
    </p>
  );
}

export function FormMessage({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-success/40 bg-[#0b1322]/70 px-4 py-3 text-left text-sm leading-6 text-success-text" role="status">
      {children}
    </p>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-12 w-full cursor-pointer rounded-full bg-white text-[15px] font-semibold text-[#0b1322] outline-none hover:bg-[#dbe7ff] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1322] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
