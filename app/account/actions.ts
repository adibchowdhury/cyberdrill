"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { cleanLine } from "@/lib/account/profile";
import { EMAIL_CHANGE_NEXT } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null; message: string | null };

const SESSION_ENDED = "Your session has ended. Log in again, then try once more.";
const TRY_LATER = "Too many attempts. Wait a few minutes and try again.";
const FAILED = "We could not save that just now. Please try again in a moment.";

const failed = (error: string): FormState => ({ error, message: null });
const saved = (message: string): FormState => ({ error: null, message });

type AuthError = { code?: string; status?: number };

function busy(error: AuthError) {
  return error.status === 429 || error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit";
}

/** The signed-in learner, checked with Supabase rather than read from the cookie. */
async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.email ? { supabase, email: data.user.email } : null;
}

type Account = NonNullable<Awaited<ReturnType<typeof signedIn>>>;

/** Asks for the password again before the sign-in details change, in case someone else is at the keyboard. Null when it is right. */
async function passwordProblem({ supabase, email }: Account, password: string): Promise<string | null> {
  if (!password) return "Enter your current password.";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return null;
  if (busy(error)) return TRY_LATER;
  return error.code === "invalid_credentials" ? "That is not your current password." : FAILED;
}

/** Saves whichever of name, occupation and goal the form has. */
export async function updateProfile(_state: FormState, formData: FormData): Promise<FormState> {
  const data = Object.fromEntries((["name", "occupation", "goal"] as const).filter((field) => formData.has(field)).map((field) => [field, cleanLine(formData.get(field))]));
  try {
    const account = await signedIn();
    if (!account) return failed(SESSION_ENDED);
    const { error } = await account.supabase.auth.updateUser({ data });
    if (error) return failed(busy(error) ? TRY_LATER : FAILED);
    // The top bar reads the name from the session, so get one that has the new name.
    await account.supabase.auth.refreshSession();
  } catch {
    return failed(FAILED);
  }
  refresh();
  return saved("Saved.");
}

async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  const store = await headers();
  const host = store.get("x-forwarded-host") ?? store.get("host");
  return host ? `${store.get("x-forwarded-proto") ?? "http"}://${host}` : null;
}

export async function changeEmail(_state: FormState, formData: FormData): Promise<FormState> {
  const next = String(formData.get("email") ?? "").trim();
  if (next.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) return failed("Enter a valid email address.");
  try {
    const account = await signedIn();
    if (!account) return failed(SESSION_ENDED);
    if (next.toLowerCase() === account.email.toLowerCase()) return failed("That is already your email address.");
    const problem = await passwordProblem(account, String(formData.get("currentPassword") ?? ""));
    if (problem) return failed(problem);
    const origin = await siteOrigin();
    const { error } = await account.supabase.auth.updateUser({ email: next }, origin ? { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(EMAIL_CHANGE_NEXT)}` } : undefined);
    if (error) return failed(busy(error) ? TRY_LATER : error.code === "email_exists" || error.code === "email_address_invalid" ? "That address cannot be used. Try another one." : FAILED);
  } catch {
    return failed(FAILED);
  }
  return saved(`We sent a link to ${next}. Open it to finish the change. If a link also arrives at your current address, open that one too.`);
}

export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return failed("Your new password must be at least 8 characters.");
  try {
    const account = await signedIn();
    if (!account) return failed(SESSION_ENDED);
    const problem = await passwordProblem(account, String(formData.get("currentPassword") ?? ""));
    if (problem) return failed(problem);
    const { error } = await account.supabase.auth.updateUser({ password });
    if (error) {
      if (busy(error)) return failed(TRY_LATER);
      if (error.code === "same_password") return failed("Choose a different password from your current one.");
      return failed(error.code === "weak_password" ? "That password is too easy to guess. Choose a longer or less common one." : FAILED);
    }
    await account.supabase.auth.signOut({ scope: "others" });
  } catch {
    return failed(FAILED);
  }
  return saved("Password updated. Any other devices have been signed out.");
}
