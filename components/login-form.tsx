"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { login, type AuthState } from "@/app/auth/actions";
import { EmailField, FormError, PasswordField, SubmitButton, accountLink } from "@/components/account/fields";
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
      <p className="text-right text-sm">
        <Link href="/forgot-password" className={accountLink}>
          Forgot password?
        </Link>
      </p>
      {error ? <FormError id={errorId}>{error}</FormError> : null}
      <SubmitButton pending={pending}>Log in</SubmitButton>
      <p className="pt-1 text-sm text-white/85">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className={accountLink}>
          Create account
        </Link>
      </p>
    </form>
  );
}
