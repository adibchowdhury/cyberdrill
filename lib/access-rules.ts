// Pure access rules, shared by lib/access.ts, its tests and the end-to-end tests.

/** Who is looking at a page: signed out, a free account, or a Pro account. */
export type Viewer = { signedIn: boolean; pro: boolean };

export const SIGNED_OUT: Viewer = { signedIn: false, pro: false };

/**
 * While true, HackLynx is free: every signed-in account gets everything Pro
 * gives (lib/access.ts), and the pricing page, Pro links and checkout are
 * hidden. Set back to false to switch the Pro gate on again.
 */
export const EVERYTHING_FREE = true;

/** Free modules need an account; Pro modules need Pro. */
export function canOpen(viewer: Viewer, tier: "free" | "pro") {
  return tier === "free" ? viewer.signedIn : viewer.pro;
}

/**
 * Account ids with Pro before subscriptions exist, set by the owner in the
 * hosting settings (comma or space separated). Everyone else gets Pro from an
 * active Stripe subscription (lib/billing/subscription.ts).
 */
export function proUserIds(raw: string | undefined) {
  return new Set((raw ?? "").split(/[\s,]+/).filter(Boolean));
}

/** Cookie the end-to-end tests set to act as a free or Pro account. */
export const TEST_VIEWER_COOKIE = "cyberdrill-e2e-viewer";

/**
 * The test viewer works only when CYBERDRILL_E2E=1, which only the Playwright
 * web server sets, and never on Vercel.
 */
export function testViewerEnabled(env: Record<string, string | undefined>) {
  return env.CYBERDRILL_E2E === "1" && !env.VERCEL && !env.VERCEL_ENV;
}

export function testViewerFromCookie(value: string | undefined): Viewer {
  if (value === "pro") return { signedIn: true, pro: true };
  if (value === "free") return { signedIn: true, pro: false };
  return SIGNED_OUT;
}
