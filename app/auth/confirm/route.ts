import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { EMAIL_CHANGE_NEXT, safeNext } from "@/lib/auth/next";
import { RECOVERY_COOKIE, recoveryCookieOptions } from "@/lib/auth/recovery";
import { createClient } from "@/lib/supabase/server";

function amrMethods(amr: unknown) {
  if (!Array.isArray(amr)) return [];
  return amr.flatMap((entry) => {
    if (typeof entry === "string") return [entry];
    if (entry && typeof entry === "object" && "method" in entry && typeof entry.method === "string") {
      return [entry.method];
    }
    return [];
  });
}

function recoveryRedirect(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url));
  response.cookies.set(RECOVERY_COOKIE, "1", recoveryCookieOptions());
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next");
  const supabase = await createClient();
  // A change of email comes back to Settings (app/account/actions.ts). Opened on another device, or as the first of
  // two links, it arrives without a usable code even though Supabase accepted it, so Settings says what to check.
  const changedEmail = next === EMAIL_CHANGE_NEXT || type === "email_change";
  const emailResult = (worked: boolean) => NextResponse.redirect(new URL(worked ? EMAIL_CHANGE_NEXT : "/account?notice=email-failed", request.url));

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      let methods: string[] = [];
      try {
        const { data, error: claimsError } = await supabase.auth.getClaims();
        if (!claimsError) methods = amrMethods(data?.claims.amr);
      } catch {
        methods = [];
      }
      if (methods.includes("recovery")) {
        return recoveryRedirect(request, safeNext(next, "/reset-password"));
      }
      if (changedEmail) return emailResult(true);
      return NextResponse.redirect(new URL(safeNext(next, "/dashboard"), request.url));
    }
    if (next === "/reset-password") {
      return NextResponse.redirect(new URL("/forgot-password?error=link_invalid", request.url));
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error && changedEmail) return emailResult(true);
    if (!error) {
      const destination = type === "recovery" ? safeNext(next, "/reset-password") : safeNext(next, "/dashboard");
      if (type === "recovery") {
        return recoveryRedirect(request, destination);
      }
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  if (changedEmail) return emailResult(!searchParams.has("error") && !tokenHash);

  if (type === "recovery") {
    return NextResponse.redirect(new URL("/forgot-password?error=link_invalid", request.url));
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("error", "Could not confirm your account. Request a new confirmation email and try again.");
  return NextResponse.redirect(login);
}
