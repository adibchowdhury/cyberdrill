import Link from "next/link";
import { ManageBillingButton } from "@/components/billing/manage-billing-button";
import type { AccountSubscription } from "@/lib/billing/subscription";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function dateLabel(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The learner's plan on the dashboard, with the way to manage or start a subscription. */
export function PlanCard({ pro, subscription }: { pro: boolean; subscription: AccountSubscription | null }) {
  const until = dateLabel(subscription?.currentPeriodEnd ?? null);
  let detail: string;
  if (subscription?.pro && subscription.status === "past_due") {
    detail = "Your last payment did not go through. Update your card in billing to keep Pro.";
  } else if (subscription?.pro && subscription.cancelAtPeriodEnd) {
    detail = until ? `Cancelled. Pro stays on until ${until}, then your account returns to the free plan.` : "Cancelled. Pro stays on until the end of the period you paid for.";
  } else if (subscription?.pro) {
    detail = until ? `Renews automatically on ${until}.` : "Renews automatically until you cancel.";
  } else if (pro) {
    detail = "Pro access is turned on for this account.";
  } else {
    detail = "Phase 1 of every path is free. Pro unlocks every phase and the Interview Academy.";
  }

  return (
    <section aria-label="Your plan" className="mt-8 flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold">{pro ? "CyberDrill Pro" : "Free plan"}</h2>
        <p className="mt-1 text-sm leading-6 text-muted">{detail}</p>
      </div>
      {subscription ? (
        <ManageBillingButton />
      ) : pro ? null : (
        <Link
          href="/pricing"
          className={`inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
        >
          See Pro
        </Link>
      )}
    </section>
  );
}
