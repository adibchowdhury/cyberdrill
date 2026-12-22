import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOwnSubscription } from "@/lib/billing/subscription";
import { EVERYTHING_FREE, proUserIds } from "@/lib/access-rules";
import { checkoutBody, checkoutOpenFor, isStripeCheckoutUrl, parsePlan, priceIdFor, sameOrigin } from "@/lib/billing/checkout";

// The page calls this with fetch and then navigates to the returned address.
// A plain form post cannot work: the site's Content-Security-Policy has
// `form-action 'self'`, which also blocks the redirect to Stripe.
function reply(body: { url: string } | { error: "unavailable" | "error" | "already" }, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Starts a Stripe Checkout subscription for the signed-in learner and returns Stripe's hosted page address. */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const host = request.headers.get("host");
  const claimed = request.headers.get("origin");
  if (claimed !== null && (!host || !sameOrigin(claimed, `${new URL(claimed).protocol}//${host}`))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = parsePlan(body?.plan);
  if (!plan) return reply({ error: "error" }, 400);

  let userId: string | undefined;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    userId = data?.claims?.sub;
  } catch {
    userId = undefined;
  }
  if (!userId) return new NextResponse(JSON.stringify({ error: "signin" }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

  // While HackLynx is free (EVERYTHING_FREE), nobody can start a subscription.
  if (EVERYTHING_FREE) return reply({ error: "unavailable" }, 503);

  // One subscription per account: someone who already has Pro manages it in the billing portal instead.
  if ((await getOwnSubscription(userId))?.pro) return reply({ error: "already" }, 409);

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId = priceIdFor(plan, process.env);
  if (!secretKey || !priceId) return reply({ error: "unavailable" }, 503);
  const testers = proUserIds(process.env.CYBERDRILL_PRO_USER_IDS);
  if (!checkoutOpenFor({ secretKey, vercelEnv: process.env.VERCEL_ENV, userId, testers })) return reply({ error: "unavailable" }, 503);

  const returnOrigin = claimed ?? origin;
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: checkoutBody({ priceId, userId, origin: returnOrigin }),
      signal: AbortSignal.timeout(15000),
    });
    const session = (await response.json().catch(() => null)) as { url?: unknown } | null;
    if (!response.ok || !isStripeCheckoutUrl(session?.url)) return reply({ error: "error" }, 502);
    return reply({ url: session.url });
  } catch {
    return reply({ error: "error" }, 502);
  }
}
