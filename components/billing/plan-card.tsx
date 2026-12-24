import Link from "next/link";
import { ManageBillingButton } from "@/components/billing/manage-billing-button";
import { planDetail } from "@/lib/billing/plan";
import type { AccountSubscription } from "@/lib/billing/subscription";

/** The learner's plan on the dashboard, with the way to manage or start a subscription. */
export function PlanCard({ pro, subscription }: { pro: boolean; subscription: AccountSubscription | null }) {
  const detail = planDetail(pro, subscription);

  return (
    <section aria-label="Your plan" className="mt-8 flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold">{pro ? "HackLynx Pro" : "Free plan"}</h2>
        <p className="mt-1 text-sm leading-6 text-muted">{detail}</p>
      </div>
      {subscription ? (
        <ManageBillingButton />
      ) : pro ? null : (
        <Link
          href="/pricing"
          className="btn btn-primary inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold"
        >
          See Pro
        </Link>
      )}
    </section>
  );
}
