import { cookies } from "next/headers";

export const RECOVERY_COOKIE = "cd_pw_recovery";

export function recoveryCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 15,
  };
}

export async function hasRecoveryCookie() {
  const store = await cookies();
  return store.get(RECOVERY_COOKIE)?.value === "1";
}

export async function clearRecoveryCookie() {
  const store = await cookies();
  store.set(RECOVERY_COOKIE, "", { ...recoveryCookieOptions(), maxAge: 0 });
}
