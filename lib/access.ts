import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { canOpen, EVERYTHING_FREE, proUserIds, SIGNED_OUT, TEST_VIEWER_COOKIE, testViewerEnabled, testViewerFromCookie, type Viewer } from "@/lib/access-rules";
import { safeNext } from "@/lib/auth/next";
import { getOwnSubscription } from "@/lib/billing/subscription";
import { createClient } from "@/lib/supabase/server";
import type { Tier } from "@/lib/path/data";

export type { Viewer };

export async function getViewer(): Promise<Viewer> {
  await connection();
  if (testViewerEnabled(process.env)) return testViewerFromCookie((await cookies()).get(TEST_VIEWER_COOKIE)?.value);
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return SIGNED_OUT;
    if (EVERYTHING_FREE) return { signedIn: true, pro: true };
    if (proUserIds(process.env.CYBERDRILL_PRO_USER_IDS).has(userId)) return { signedIn: true, pro: true };
    const subscription = await getOwnSubscription(userId);
    return { signedIn: true, pro: subscription?.pro === true };
  } catch {
    return SIGNED_OUT;
  }
}

export function redirectToLogin(nextPath: string, fallback = "/path"): never {
  const next = safeNext(nextPath, fallback);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}

/**
 * Sends signed-out visitors to log in, then back. Returns whether the viewer
 * may open content of this tier; when not, the page shows the Pro notice.
 */
export async function requireAccess(tier: Tier, nextPath: string) {
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin(nextPath);
  return { viewer, allowed: canOpen(viewer, tier) };
}
