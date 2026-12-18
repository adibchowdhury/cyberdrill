import type { AccountSubscription } from "@/lib/billing/subscription";

function dateLabel(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/**
 * The sentence the dashboard's plan card shows under the plan name, for each
 * kind of account: free, subscribed, payment failing, cancelled but still
 * paid up, ended, and Pro by the owner's allow list.
 */
export function planDetail(pro: boolean, subscription: Pick<AccountSubscription, "status" | "pro" | "cancelAtPeriodEnd" | "currentPeriodEnd"> | null) {
  const until = dateLabel(subscription?.currentPeriodEnd ?? null);
  if (subscription?.pro && subscription.status === "past_due") {
    return "Your last payment did not go through. Update your card in billing to keep Pro.";
  }
  if (subscription?.pro && subscription.cancelAtPeriodEnd) {
    return until ? `Cancelled. Pro stays on until ${until}, then your account returns to the free plan.` : "Cancelled. Pro stays on until the end of the period you paid for.";
  }
  if (subscription?.pro) return until ? `Renews automatically on ${until}.` : "Renews automatically until you cancel.";
  if (pro) return "Pro access is turned on for this account.";
  return "Phase 1 of every path is free. Pro unlocks every phase and the Interview Academy.";
}
