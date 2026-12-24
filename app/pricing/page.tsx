import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { SubscribeButtons } from "@/components/billing/subscribe-buttons";
import { PageHeader } from "@/components/journey/page-header";
import { Enter } from "@/components/layout/enter";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { PRO_PLAN, pathOffers, simulationCounts } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description: EVERYTHING_FREE
    ? "HackLynx is free during early access: every learning path, simulation and the Interview Academy, with a free account."
    : `Start free with phase 1 of every learning path. ${PRO_PLAN.name} is ${PRO_PLAN.monthly} a month or ${PRO_PLAN.yearly} a year for every path, simulation and the Interview Academy.`,
  alternates: { canonical: "/pricing" },
};

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function Feature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5 text-sm leading-6 text-foreground">
      <Check className="mt-1 h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

const CHECKOUT_NOTICES: Record<string, { tone: "ok" | "warn"; text: string }> = {
  success: { tone: "ok", text: "Thank you. Your payment went through on Stripe. Pro is linked to your account automatically; if it does not show within a few minutes, contact us and we will sort it out." },
  cancelled: { tone: "warn", text: "Checkout was cancelled and you have not been charged. You can subscribe whenever you are ready." },
  unavailable: { tone: "warn", text: "Pro checkout is not open yet. You have not been charged. Phase 1 of every path stays free with your account." },
  error: { tone: "warn", text: "We could not start checkout, and you have not been charged. Please try again in a moment." },
};

async function CheckoutNotice({ searchParams }: { searchParams: Promise<{ checkout?: string | string[] }> }) {
  const { checkout } = await searchParams;
  const notice = typeof checkout === "string" && Object.hasOwn(CHECKOUT_NOTICES, checkout) ? CHECKOUT_NOTICES[checkout] : null;
  if (!notice) return null;
  return (
    <p
      role="status"
      className={`rounded-lg border px-4 py-3 text-sm leading-6 ${notice.tone === "ok" ? "border-accent bg-accent/10 text-foreground" : "border-line bg-surface text-foreground"}`}
    >
      {notice.text}
    </p>
  );
}

/** While HackLynx is free (EVERYTHING_FREE), the plans give way to this note. */
function FreeForNow() {
  const offers = pathOffers();
  return (
    <div className="space-y-8">
      <Enter>
        <PageHeader
          eyebrow="Pricing"
          title="HackLynx is free right now."
          description="While we polish the lessons and projects, everything is free with a free account. There is nothing to pay and no card to enter."
        />
      </Enter>
      <Enter as="section" order={1} aria-label="What is included" className="max-w-xl rounded-xl border border-line bg-surface p-6 shadow-sm">
        <ul className="space-y-2.5">
          <Feature>Every module of all {offers.length} learning paths, as each is published</Feature>
          <Feature>Every lesson, diagram, simulation and hands-on project</Feature>
          <Feature>The Interview Academy</Feature>
          <Feature>Your progress saved to your account</Feature>
        </ul>
        <Link
          href="/signup"
          className={`mt-7 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
        >
          Create a free account
        </Link>
      </Enter>
      <Enter as="p" order={2} className="max-w-xl text-sm leading-6 text-muted">
        Already subscribed to Pro? You can cancel any time from Manage billing on your dashboard, or contact us and we will sort it out.
      </Enter>
    </div>
  );
}

export default function PricingPage({ searchParams }: { searchParams: Promise<{ checkout?: string | string[] }> }) {
  if (EVERYTHING_FREE) return <FreeForNow />;
  const offers = pathOffers();
  const sims = simulationCounts();
  const freeModules = offers.reduce((sum, offer) => sum + offer.free, 0);
  const totalModules = offers.reduce((sum, offer) => sum + offer.total, 0);
  const publishedModules = offers.reduce((sum, offer) => sum + offer.published, 0);

  const faq = [
    {
      question: "When can I subscribe to Pro?",
      answer: "Now. Choose monthly or yearly above, pay on Stripe's secure page, and Pro switches on for your account within a minute or so. A free account still includes phase 1 of every path.",
    },
    {
      question: "Is there a free trial?",
      answer: "There is no trial. Instead, phase 1 of every path is free with a free account, so you can try each path before you pay.",
    },
    {
      question: "Can I cancel?",
      answer: "Yes, at any time online, without contacting anyone: choose Manage billing on your dashboard. Pro stays active until the end of the month or year you have paid for, and then your account returns to the free plan. Payments are not refunded, except where the law says they must be. See the Terms for the details.",
    },
    {
      question: "Does Pro renew automatically?",
      answer: `Yes. Pro renews automatically every month (${PRO_PLAN.monthly}) or every year (${PRO_PLAN.yearly}), at the price you chose, until you cancel. Cancel before the renewal date to avoid the next charge. You will get a confirmation of your purchase and of any cancellation by email.`,
    },
    {
      question: "Monthly or yearly?",
      answer: `Yearly is ${PRO_PLAN.yearly}, about ${PRO_PLAN.yearlyPerMonth} a month: ${PRO_PLAN.yearlySaving} less than twelve monthly payments. Both include exactly the same things.`,
    },
    {
      question: "Are taxes included?",
      answer: "Prices are in US dollars. Depending on where you live, sales tax or VAT may be added at checkout.",
    },
    {
      question: "Who handles my payment?",
      answer: "Payments are processed by Stripe on its secure checkout page. HackLynx never sees or stores your card details.",
    },
    {
      question: "What if a module is not written yet?",
      answer: `Today ${publishedModules} of the ${totalModules} modules have lessons. Any module still marked Coming Soon is included in Pro as soon as it is published.`,
    },
  ];

  return (
    <div className="space-y-14">
      <Enter>
        <PageHeader
          eyebrow="Pricing"
          title="Start free. Go Pro for every path."
          description="Phase 1 of every learning path is free with an account. One simple plan unlocks everything else."
        />
      </Enter>

      <Suspense fallback={null}>
        <CheckoutNotice searchParams={searchParams} />
      </Suspense>

      <section aria-label="Plans" className="grid gap-5 md:grid-cols-2">
        <Enter as="article" order={1} className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Free</h2>
          <p className="mt-3 text-4xl font-semibold tracking-tight">$0</p>
          <p className="mt-1 text-sm text-muted">With a free account</p>
          <ul className="mt-6 flex-1 space-y-2.5">
            <Feature>
              Phase 1 of all {offers.length} learning paths: {freeModules} modules
            </Feature>
            <Feature>Their lessons, diagrams and IT-ticket projects</Feature>
            {sims.free ? <Feature>The {sims.free} hands-on projects in those modules</Feature> : null}
            <Feature>Your progress tracked as you learn</Feature>
          </ul>
          <Link
            href="/signup"
            className={`mt-7 inline-flex h-11 items-center justify-center rounded-lg border border-line bg-background px-4 text-sm font-semibold text-foreground hover:bg-raised motion-safe:transition-colors ${focusRing}`}
          >
            Create a free account
          </Link>
        </Enter>

        <Enter as="article" order={2} className="flex flex-col rounded-xl border-2 border-accent bg-surface p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{PRO_PLAN.name}</h2>
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">{PRO_PLAN.opensShort}</span>
          </div>
          <p className="mt-3 text-4xl font-semibold tracking-tight">
            {PRO_PLAN.monthly}
            <span className="text-base font-medium text-muted"> / month</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            or {PRO_PLAN.yearly} / year, about {PRO_PLAN.yearlyPerMonth} a month (save {PRO_PLAN.yearlySaving})
          </p>
          <ul className="mt-6 flex-1 space-y-2.5">
            <Feature>Everything in Free</Feature>
            <Feature>
              Every module of every path: {publishedModules} of {totalModules} published so far, and new ones included as they appear
            </Feature>
            <Feature>
              {sims.total > sims.free ? `All ${sims.total} hands-on projects (simulations and scenario labs with automatic checks)` : "Every hands-on project (simulations and scenario labs)"}
            </Feature>
            <Feature>The Interview Academy</Feature>
            <Feature>Cancel anytime</Feature>
          </ul>
          <p className="mt-4 text-xs leading-5 text-muted">
            Renews automatically each month or year until you cancel. Cancel anytime online; no refunds except where required by law. By subscribing you agree to the{" "}
            <Link href="/terms" className={`underline hover:text-foreground ${focusRing}`}>
              Terms
            </Link>
            , which include binding individual arbitration and a class-action waiver (you can opt out within 30 days; see section 10).
          </p>
          <SubscribeButtons />
          <p className="mt-3 text-xs leading-5 text-muted">
            You pay on Stripe&apos;s secure page, and sign in first if you have not. Plus sales tax or VAT where it applies. Manage or cancel anytime from your dashboard.
          </p>
        </Enter>
      </section>

      <Enter as="section" aria-labelledby="paths-heading" className="space-y-4">
        <h2 id="paths-heading" className="text-xl font-semibold tracking-tight">
          What each path includes
        </h2>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead className="bg-surface text-left text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Path
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Free
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Pro
                </th>
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => (
                <tr key={offer.slug} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">
                    <Link href={`/path/${offer.slug}`} className={`hover:text-accent ${focusRing}`}>
                      {offer.title}
                    </Link>
                  </th>
                  <td className="px-4 py-3 text-muted">
                    {offer.free} modules <span className="block text-xs">{offer.freeTitle}</span>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    All {offer.total} modules <span className="block text-xs">{offer.published} published so far</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Enter>

      <Enter as="section" aria-labelledby="pricing-faq-heading" className="max-w-3xl space-y-5">
        <h2 id="pricing-faq-heading" className="text-xl font-semibold tracking-tight">
          Questions
        </h2>
        <dl className="space-y-5">
          {faq.map((item) => (
            <div key={item.question}>
              <dt className="font-semibold">{item.question}</dt>
              <dd className="mt-1 text-sm leading-6 text-muted">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </Enter>
    </div>
  );
}
