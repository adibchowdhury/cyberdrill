"use client";

import Link from "next/link";
import { ArrowUpRight, CornerDownLeft } from "lucide-react";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { login, type AuthState } from "@/app/auth/actions";
import { EmailField, FormError, PasswordField, SubmitButton, terminalLink } from "@/components/account/terminal-form";
import { safeNext } from "@/lib/auth/next";

const initialState: AuthState = { error: null, message: null };

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "");
  const [state, formAction, pending] = useActionState(login, initialState);
  const error = state.error ?? params.get("error");
  const id = useId();
  const errorId = error ? id : undefined;

  return (
    <form action={formAction} className="mt-5 space-y-3">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <EmailField errorId={errorId} />
      <PasswordField errorId={errorId} />
      {error ? <FormError id={errorId}>{error}</FormError> : null}
      <SubmitButton pending={pending}>
        Sign in
        <CornerDownLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </SubmitButton>
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-3 pt-1 text-sm">
        <Link href="/forgot-password" className={terminalLink}>
          Forgot password?
        </Link>
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className={`${terminalLink} inline-flex items-center gap-1`}>
          Create account
          <ArrowUpRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </form>
  );
}
