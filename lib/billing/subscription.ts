import { isProStatus } from "@/lib/billing/webhook";
import { createClient } from "@/lib/supabase/server";

export type AccountSubscription = {
  status: string;
  pro: boolean;
  stripeCustomerId: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export type SubscriptionRead = { ok: true; subscription: AccountSubscription | null } | { ok: false };

/**
 * Reads the signed-in learner's own subscription row with their session (row
 * level security lets each learner see only their own). Unlike
 * getOwnSubscription it says when the row could not be read, so a caller that
 * must not guess (deleting an account) can stop instead.
 */
export async function readOwnSubscription(userId: string): Promise<SubscriptionRead> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status, stripe_customer_id, current_period_end, cancel_at_period_end")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return { ok: false };
    if (!data) return { ok: true, subscription: null };
    return {
      ok: true,
      subscription: {
        status: data.status,
        pro: isProStatus(data.status),
        stripeCustomerId: data.stripe_customer_id,
        currentPeriodEnd: data.current_period_end,
        cancelAtPeriodEnd: data.cancel_at_period_end === true,
      },
    };
  } catch {
    return { ok: false };
  }
}

/**
 * The learner's subscription, or null when they have none or it cannot be
 * read: the site then treats them as free.
 */
export async function getOwnSubscription(userId: string): Promise<AccountSubscription | null> {
  const read = await readOwnSubscription(userId);
  return read.ok ? read.subscription : null;
}
