import { connection } from "next/server";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/server";

export async function academySignedIn() {
  await connection();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    return Boolean(data?.claims?.sub);
  } catch {
    return false;
  }
}

export function redirectToLogin(nextPath: string): never {
  const next = safeNext(nextPath, "/interview-academy");
  redirect(`/login?next=${encodeURIComponent(next)}`);
}

export async function requireAcademySession(nextPath: string) {
  if (!(await academySignedIn())) redirectToLogin(nextPath);
}
