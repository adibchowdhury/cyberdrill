import { isProStatus } from "@/lib/billing/webhook";
import { createClient } from "@/lib/supabase/server";

export type AccountSubscription = {
  status: string;
  pro: boolean;
  stripeCustomerId: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

/**
 * The signed-in learner's own subscription row, read with their session (row
 * level security lets each learner see only their own). Null when they have
 * none, or when it cannot be read: the site then treats them as free.
 */
export async function getOwnSubscription(userId: string): Promise<AccountSubscription | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status, stripe_customer_id, current_period_end, cancel_at_period_end")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      status: data.status,
      pro: isProStatus(data.status),
      stripeCustomerId: data.stripe_customer_id,
      currentPeriodEnd: data.current_period_end,
      cancelAtPeriodEnd: data.cancel_at_period_end === true,
    };
  } catch {
    return null;
  }
}
