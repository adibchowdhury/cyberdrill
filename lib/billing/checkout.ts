export type Plan = "monthly" | "yearly";

export function parsePlan(value: unknown): Plan | null {
  return value === "monthly" || value === "yearly" ? value : null;
}

/** The Stripe price id for a plan, from the hosting environment. Null when it is not set. */
export function priceIdFor(plan: Plan, env: Record<string, string | undefined>) {
  const id = (plan === "monthly" ? env.STRIPE_PRICE_MONTHLY : env.STRIPE_PRICE_YEARLY)?.trim();
  return id && /^price_[A-Za-z0-9]+$/.test(id) ? id : null;
}

/**
 * The form body for a Stripe Checkout Session: a subscription, paid on
 * Stripe's hosted page (card details never reach CyberDrill), through Managed
 * Payments. The account id travels as the client reference and as metadata so
 * the webhook can find the account.
 */
export function checkoutBody(input: { priceId: string; userId: string; origin: string }) {
  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("line_items[0][price]", input.priceId);
  body.set("line_items[0][quantity]", "1");
  body.set("client_reference_id", input.userId);
  body.set("metadata[user_id]", input.userId);
  body.set("subscription_data[metadata][user_id]", input.userId);
  body.set("managed_payments[enabled]", "true");
  body.set("success_url", `${input.origin}/pricing?checkout=success`);
  body.set("cancel_url", `${input.origin}/pricing?checkout=cancelled`);
  return body;
}

/** Only Stripe's own hosted checkout is an acceptable place to send a learner to pay. */
export function isStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com";
  } catch {
    return false;
  }
}

/** A form post is from this site when its Origin header (if any) matches the site's own origin. */
export function sameOrigin(originHeader: string | null, origin: string) {
  return originHeader === null || originHeader === origin;
}

/** The form body for a Stripe customer portal session that returns to the dashboard. */
export function portalBody(input: { customerId: string; origin: string }) {
  const body = new URLSearchParams();
  body.set("customer", input.customerId);
  body.set("return_url", `${input.origin}/dashboard`);
  return body;
}

/** Only Stripe's own billing portal is an acceptable place to send a learner to manage billing. */
export function isStripePortalUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "billing.stripe.com";
  } catch {
    return false;
  }
}

/**
 * Whether this account may start checkout. With Stripe test keys on the live
 * site, test cards would hand out free Pro, so only the owner's accounts in
 * CYBERDRILL_PRO_USER_IDS may check out there; everyone else sees "not open
 * yet" until the live keys are in. Previews and local runs are always open.
 */
export function checkoutOpenFor(input: { secretKey: string; vercelEnv: string | undefined; userId: string; testers: Set<string> }) {
  const testMode = /^(sk|rk)_test_/.test(input.secretKey);
  if (!testMode || input.vercelEnv !== "production") return true;
  return input.testers.has(input.userId);
}
