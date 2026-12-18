import { NextResponse } from "next/server";
import { getOwnSubscription } from "@/lib/billing/subscription";
import { isStripePortalUrl, portalBody, sameOrigin } from "@/lib/billing/checkout";
import { createClient } from "@/lib/supabase/server";

function reply(body: { url: string } | { error: string }, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Opens Stripe's customer portal for the signed-in learner: change card, switch plan, cancel, invoices. */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const host = request.headers.get("host");
  const claimed = request.headers.get("origin");
  if (claimed !== null && (!host || !sameOrigin(claimed, `${new URL(claimed).protocol}//${host}`))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let userId: string | undefined;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    userId = data?.claims?.sub;
  } catch {
    userId = undefined;
  }
  if (!userId) return reply({ error: "signin" }, 401);

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) return reply({ error: "unavailable" }, 503);
  const subscription = await getOwnSubscription(userId);
  if (!subscription) return reply({ error: "none" }, 404);

  try {
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: portalBody({ customerId: subscription.stripeCustomerId, origin: claimed ?? origin }),
      signal: AbortSignal.timeout(15000),
    });
    const session = (await response.json().catch(() => null)) as { url?: unknown } | null;
    if (!response.ok || !isStripePortalUrl(session?.url)) return reply({ error: "error" }, 502);
    return reply({ url: session.url });
  } catch {
    return reply({ error: "error" }, 502);
  }
}
