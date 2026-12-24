"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { requestPasswordReset, type AuthState } from "@/app/auth/actions";
import { EmailField, FormError, FormMessage, SubmitButton, terminalLink } from "@/components/account/terminal-form";

const initialState: AuthState = { error: null, message: null };

export function ForgotPasswordForm() {
  const linkInvalid = useSearchParams().get("error") === "link_invalid";
  const [state, formAction, pending] = useActionState(requestPasswordReset, initialState);
  const id = useId();
  const errorId = state.error ? id : undefined;
  const back = (
    <p className="pt-1 text-sm">
      <Link href="/login" className={terminalLink}>
        Back to log in
      </Link>
    </p>
  );

  if (state.message) {
    return (
      <div className="mt-5 space-y-3">
        <FormMessage>{state.message}</FormMessage>
        {back}
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-5 space-y-3">
      {linkInvalid ? <FormError>That reset link is invalid or has expired. Request a new one.</FormError> : null}
      <EmailField errorId={errorId} />
      {state.error ? <FormError id={errorId}>{state.error}</FormError> : null}
      <SubmitButton pending={pending}>Send reset link</SubmitButton>
      {back}
    </form>
  );
}
