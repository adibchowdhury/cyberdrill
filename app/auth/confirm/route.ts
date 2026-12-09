import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { RECOVERY_COOKIE, recoveryCookieOptions } from "@/lib/auth/recovery";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: string | null, fallback: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  if (value.includes("://") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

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
      // TEMP: remove after confirming the recovery AMR method. Logged in the dev server terminal.
      console.log("cd_pw_recovery amr methods:", methods);
      if (methods.includes("recovery")) {
        return recoveryRedirect(request, safeNext(next, "/reset-password"));
      }
      return NextResponse.redirect(new URL(safeNext(next, "/dashboard"), request.url));
    }
    if (next === "/reset-password") {
      return NextResponse.redirect(new URL("/forgot-password?error=link_invalid", request.url));
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const destination = type === "recovery" ? safeNext(next, "/reset-password") : safeNext(next, "/dashboard");
      if (type === "recovery") {
        return recoveryRedirect(request, destination);
      }
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  if (type === "recovery") {
    return NextResponse.redirect(new URL("/forgot-password?error=link_invalid", request.url));
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("error", "Could not confirm your account. Request a new confirmation email and try again.");
  return NextResponse.redirect(login);
}
