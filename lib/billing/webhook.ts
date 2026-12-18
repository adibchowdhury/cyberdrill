import { createHmac, timingSafeEqual } from "node:crypto";

/** How old a signed webhook may be before it is refused (Stripe's own default). */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

/**
 * Checks a `Stripe-Signature` header against the raw request body, the way
 * Stripe's libraries do: HMAC-SHA256 of `${timestamp}.${body}` with the
 * endpoint's signing secret, compared in constant time, within the tolerance.
 */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSeconds: number) {
  if (!header || !secret) return false;
  let timestamp = NaN;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key?.trim() === "t") timestamp = Number(value);
    if (key?.trim() === "v1" && value) signatures.push(value.trim());
  }
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest("hex"), "utf8");
  return signatures.some((signature) => {
    const given = Buffer.from(signature, "utf8");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Subscription statuses that keep Pro on. `past_due` keeps it while Stripe retries the card. */
export const PRO_STATUSES = new Set(["active", "trialing", "past_due"]);

export function isProStatus(status: unknown) {
  return typeof status === "string" && PRO_STATUSES.has(status);
}

/** The events the webhook acts on. Every one of them names a subscription. */
export const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

type StripeObject = Record<string, unknown>;

function idOf(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof (value as StripeObject).id === "string") return (value as StripeObject).id as string;
  return null;
}

/** The subscription id an event is about, or null for events the webhook ignores. */
export function subscriptionIdFromEvent(event: unknown): string | null {
  if (!event || typeof event !== "object") return null;
  const { type, data } = event as { type?: unknown; data?: { object?: StripeObject } };
  if (typeof type !== "string" || !HANDLED_EVENTS.has(type)) return null;
  const object = data?.object;
  if (!object) return null;
  if (type === "checkout.session.completed") return object.mode === "subscription" ? idOf(object.subscription) : null;
  return idOf(object.id);
}

export type SubscriptionRow = {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  status: string;
  price_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  updated_at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The database row for a Stripe subscription object, or null when it does not
 * carry a CyberDrill account id (checkout puts it in the subscription's
 * metadata). Newer Stripe API versions keep the period end on the item.
 */
export function subscriptionRow(subscription: unknown, now: Date): SubscriptionRow | null {
  if (!subscription || typeof subscription !== "object") return null;
  const sub = subscription as StripeObject;
  const userId = (sub.metadata as StripeObject | undefined)?.user_id;
  const id = idOf(sub.id);
  const customer = idOf(sub.customer);
  if (typeof userId !== "string" || !UUID.test(userId) || !id || !customer || typeof sub.status !== "string") return null;
  const item = ((sub.items as StripeObject | undefined)?.data as StripeObject[] | undefined)?.[0];
  const periodEnd = typeof sub.current_period_end === "number" ? sub.current_period_end : typeof item?.current_period_end === "number" ? item.current_period_end : null;
  return {
    user_id: userId,
    stripe_customer_id: customer,
    stripe_subscription_id: id,
    status: sub.status,
    price_id: idOf(item?.price),
    current_period_end: periodEnd === null ? null : new Date(periodEnd * 1000).toISOString(),
    cancel_at_period_end: sub.cancel_at_period_end === true,
    updated_at: now.toISOString(),
  };
}

/**
 * Whether a new row may replace the stored one. A learner has one row; an
 * ended or unpaid subscription never overwrites a different one that still
 * gives Pro (for example a stray second checkout being cancelled).
 */
export function shouldReplace(existing: Pick<SubscriptionRow, "stripe_subscription_id" | "status"> | null, next: SubscriptionRow) {
  if (!existing) return true;
  if (existing.stripe_subscription_id === next.stripe_subscription_id) return true;
  return isProStatus(next.status) || !isProStatus(existing.status);
}
