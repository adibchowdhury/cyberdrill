"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { signup, type AuthState } from "@/app/auth/actions";
import { EmailField, FormError, FormMessage, PasswordField, SubmitButton, accountLink } from "@/components/account/fields";
import { safeNext } from "@/lib/auth/next";

const initialState: AuthState = { error: null, message: null };

export function SignupForm() {
  const next = safeNext(useSearchParams().get("next"), "");
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const [state, formAction, pending] = useActionState(signup, initialState);
  const id = useId();
  const hintId = useId();
  const errorId = state.error ? id : undefined;

  if (state.message) {
    return (
      <div className="mt-5">
        <FormMessage>{state.message}</FormMessage>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-5 space-y-3">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <EmailField errorId={errorId} />
      <PasswordField minLength={8} hintId={hintId} errorId={errorId} />
      <p id={hintId} className="pl-5 text-left text-xs text-white/85">
        At least 8 characters.
      </p>
      {state.error ? (
        <FormError id={errorId}>
          {state.error}
          {state.accountExists ? (
            <>
              {" "}
              <Link href={loginHref} className="underline">
                Log in instead
              </Link>{" "}
              or{" "}
              <Link href="/forgot-password" className="underline">
                reset your password
              </Link>
              .
            </>
          ) : null}
        </FormError>
      ) : null}
      <SubmitButton pending={pending}>Sign up</SubmitButton>
      <p className="text-left text-xs leading-5 text-white/85">
        By creating an account you agree to the{" "}
        <Link href="/terms" className={`${accountLink} underline`}>
          Terms
        </Link>{" "}
        (which include binding individual arbitration and a class-action waiver; you can opt out within 30 days) and{" "}
        <Link href="/privacy" className={`${accountLink} underline`}>
          Privacy Policy
        </Link>{" "}
        and confirm you are at least 13.
      </p>
      <p className="pt-1 text-sm text-white/85">
        Already have an account?{" "}
        <Link href={loginHref} className={accountLink}>
          Log in
        </Link>
      </p>
    </form>
  );
}
