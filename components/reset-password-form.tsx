"use client";

import { useActionState, useId } from "react";
import { updatePassword, type AuthState } from "@/app/auth/actions";
import { FormError, PasswordField, SubmitButton } from "@/components/account/fields";

const initialState: AuthState = { error: null, message: null };

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(updatePassword, initialState);
  const id = useId();
  const hintId = useId();
  const errorId = state.error ? id : undefined;

  return (
    <form action={formAction} className="mt-5 space-y-3">
      <PasswordField label="New password" minLength={8} hintId={hintId} errorId={errorId} />
      <PasswordField name="confirmPassword" label="Type it again" minLength={8} errorId={errorId} />
      <p id={hintId} className="pl-5 text-left text-xs text-white/85">
        At least 8 characters.
      </p>
      {state.error ? <FormError id={errorId}>{state.error}</FormError> : null}
      <SubmitButton pending={pending}>Update password</SubmitButton>
    </form>
  );
}
