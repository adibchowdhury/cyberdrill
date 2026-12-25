"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { emailAlreadyRegistered, signInErrorMessage, signUpErrorMessage } from "@/lib/auth/messages";
import { safeNext } from "@/lib/auth/next";
import { clearRecoveryCookie, hasRecoveryCookie } from "@/lib/auth/recovery";
import { isNewAccount, notifyOwner } from "@/lib/notify-owner";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  error: string | null;
  message: string | null;
  /** Sign-up only: the email already has an account, so the form offers log in and password reset. */
  accountExists?: boolean;
};

const PASSWORD_LENGTH_ERROR = "Password must be at least 8 characters.";
const RESET_SENT = "If an account exists for that email, we've sent a link to reset your password.";
const RESET_FAILED = "Something went wrong sending the reset email. Try again in a few minutes.";

function credentials(formData: FormData) {
  return {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  };
}

export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = credentials(formData);
  if (!email || !password) {
    return { error: "Enter your email and password.", message: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: signInErrorMessage(error), message: null };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(String(formData.get("next") ?? ""), "/dashboard"));
}

export async function signup(_state: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = credentials(formData);
  if (!email || !password) {
    return { error: "Enter your email and password.", message: null };
  }
  if (password.length < 8) {
    return { error: PASSWORD_LENGTH_ERROR, message: null };
  }

  const origin = await absoluteSiteUrl();
  const next = safeNext(String(formData.get("next") ?? ""), "");
  const confirmPath = next ? `/auth/confirm?next=${encodeURIComponent(next)}` : "/auth/confirm";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: origin ? { emailRedirectTo: `${origin}${confirmPath}` } : undefined,
  });

  if (emailAlreadyRegistered(data.user, error)) {
    return { error: signUpErrorMessage({ code: "user_already_exists" }), message: null, accountExists: true };
  }
  if (error) {
    return { error: signUpErrorMessage(error), message: null };
  }

  if (isNewAccount(data.user, Date.now())) after(() => notifyOwner("signup"));

  return { error: null, message: "Check your email to confirm your account" };
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function absoluteSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  if (!host) return null;
  return `${proto}://${host}`;
}

export async function requestPasswordReset(_state: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!validEmail(email)) {
    return { error: "Enter a valid email address.", message: null };
  }

  const origin = await absoluteSiteUrl();
  if (!origin) {
    return { error: RESET_FAILED, message: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (error.code === "user_not_found" || lower.includes("user not found")) {
      return { error: null, message: RESET_SENT };
    }
    return { error: RESET_FAILED, message: null };
  }

  return { error: null, message: RESET_SENT };
}

function plainPasswordError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("different from the old") || lower.includes("should be different")) {
    return "Choose a different password from your current one.";
  }
  if (lower.includes("easy to guess") || lower.includes("known to be weak") || lower.includes("pwned")) {
    return "That password is too easy to guess. Choose a different one.";
  }
  if (lower.includes("at least")) {
    return PASSWORD_LENGTH_ERROR;
  }
  if (message.length > 0 && message.length < 180 && !message.includes("{")) {
    return message;
  }
  return "Could not update your password. Try again.";
}

export async function updatePassword(_state: AuthState, formData: FormData): Promise<AuthState> {
  if (!(await hasRecoveryCookie())) {
    redirect("/forgot-password?error=link_invalid");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    redirect("/forgot-password?error=link_invalid");
  }

  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (!password || !confirmPassword) {
    return { error: "Enter and confirm your new password.", message: null };
  }
  if (password.length < 8) {
    return { error: PASSWORD_LENGTH_ERROR, message: null };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match.", message: null };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: plainPasswordError(error.message), message: null };
  }

  await clearRecoveryCookie();
  await supabase.auth.signOut({ scope: "others" });
  revalidatePath("/", "layout");
  redirect("/dashboard?notice=password-updated");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
