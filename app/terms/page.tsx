import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";
import { Enter } from "@/components/layout/enter";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { PRO_PLAN } from "@/lib/pricing";
import { OPERATOR, SUPPORT_EMAIL, supportMailto } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `The rules for using HackLynx, including how ${PRO_PLAN.name} billing, renewal, cancellation and refunds work.`,
  alternates: { canonical: "/terms" },
};

const link = "font-medium text-accent underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Enter as="section" aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-6 text-foreground">{children}</div>
    </Enter>
  );
}

export default function TermsPage() {
  return (
    <div className="max-w-3xl space-y-10">
      <Enter>
        <PageHeader
          title="Terms of Service"
          description="These terms are the agreement between you and HackLynx. Please read them before you create an account or subscribe."
        />
      </Enter>
      <Enter as="p" order={1} className="text-sm text-muted">Last updated December 17, 2026.</Enter>
      <Enter as="p" order={2} className="rounded-lg border border-line p-4 text-sm leading-6">
        <strong>Please note:</strong> section 10 says that most disputes are settled by binding individual arbitration instead of in court, and that you
        give up the right to bring or join a class action. It also explains how to opt out of arbitration within 30 days.
      </Enter>

      <Section id="service" title="1. What HackLynx is">
        <p>
          HackLynx is an online service that teaches IT and cybersecurity through lessons, a simulated Windows Server and practice projects. The
          simulator is a teaching tool that runs in your browser; it is not real Windows software and is not a substitute for testing on real systems. Some
          features are marked Coming Soon and are not available yet.
        </p>
        <p>
          HackLynx is run by {OPERATOR.description}. In these terms, &ldquo;HackLynx&rdquo;, &ldquo;we&rdquo; and &ldquo;us&rdquo; mean that operator,
          and &ldquo;you&rdquo; means the person using HackLynx.
        </p>
      </Section>

      <Section id="accounts" title="2. Your account">
        <ul className="list-disc space-y-2 pl-5">
          <li>You need an account to open learning paths, lessons and projects. A free account includes the modules marked free on the pricing page, or more while early access is free (see section 3).</li>
          <li>You must be at least 13 years old to use HackLynx. It is not directed at children under 13, and we do not knowingly collect their information. If you are under the age of majority where you live, a parent or guardian must agree to these terms for you.</li>
          <li>Give accurate sign-up details, keep your password private, and tell us if you think someone else has used your account. You are responsible for activity on your account.</li>
          <li>One account is for one person. Do not share your login or resell access.</li>
        </ul>
      </Section>

      <Section id="subscriptions" title="3. HackLynx Pro subscriptions">
        {EVERYTHING_FREE ? (
          <p>
            <strong>Free during early access.</strong> For now, every account can open every published module, simulation and the Interview Academy at no
            charge, and {PRO_PLAN.name} is not open to new subscribers. This is an early-access offer, not a promise: we may end it, or start charging for
            some content, at any time. We will tell you in advance by email or in the service, and nothing is charged unless you choose a paid plan and
            confirm it. If you already subscribed to {PRO_PLAN.name}, the terms below still apply to your subscription, and you can cancel online at any time.
          </p>
        ) : null}
        <p>
          {PRO_PLAN.name} is a paid subscription that unlocks the modules, simulations and Interview Academy that are not free. You subscribe from the
          pricing page.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Price.</strong> {PRO_PLAN.monthly} a month or {PRO_PLAN.yearly} a year, in US dollars. Prices are plus applicable sales tax or VAT, which is calculated and shown at checkout before you pay.
          </li>
          <li>
            <strong>Payment processing.</strong> Payments are handled by Stripe, which acts as the seller of record and collects any sales tax or VAT. Your
            card details go to Stripe; HackLynx does not see or store them. Stripe&apos;s own terms apply to the payment.
          </li>
          <li>
            <strong>Automatic renewal.</strong> Your subscription renews automatically at the end of each billing period (each month for the monthly plan, each
            year for the yearly plan) and your payment method is charged the then-current price for the same period, until you cancel. We will tell you
            before any price change takes effect for you.
          </li>
          <li>
            <strong>Cancel anytime.</strong> You can cancel at any time from your account, online, without contacting us. Cancelling stops the next renewal.
            Your Pro access continues until the end of the period you have already paid for, and then your account returns to the free plan. Your account and
            free content stay available.
          </li>
          <li>
            <strong>No refunds.</strong> Payments are not refunded, including for a partly used period, except where the law where you live requires a
            refund. This does not limit any rights you have under applicable consumer law.
          </li>
          <li>
            <strong>Failed payments.</strong> If a renewal payment fails, we or Stripe may retry it, and Pro access may end until payment succeeds.
          </li>
          <li>
            <strong>No trial.</strong> There is no free trial. The free modules are there so you can try HackLynx before you pay.
          </li>
        </ul>
      </Section>

      <Section id="content" title="4. Content, and what we do not promise">
        <ul className="list-disc space-y-2 pl-5">
          <li>HackLynx content is for education only. We work to keep it accurate, but technology changes and mistakes happen. Check important details against official vendor documentation before you act on a real system.</li>
          <li>We do not promise any job, interview, pay rise, certification or exam result. HackLynx is not affiliated with or endorsed by any certification body or vendor.</li>
          <li>We add and change lessons, projects and features over time. Modules marked Coming Soon are not included until they are published, and we may change or remove content or features.</li>
        </ul>
      </Section>

      <Section id="ownership" title="5. Ownership and licence">
        <p>
          HackLynx&apos;s lessons, diagrams, simulator, text, design and code belong to HackLynx or its licensors. While your account is active, you may
          use them for your own personal learning. You may not copy, republish, scrape, resell, or use them to train a machine-learning model, or share your
          account to give others access, without our written permission.
        </p>
        <p>
          Microsoft, Windows, Windows Server, PowerShell, Azure, Amazon, AWS, Cisco, Linux and other product and company names are trademarks of their owners. HackLynx uses them
          only to describe the technologies it teaches, and is not affiliated with, sponsored by or endorsed by those owners.
        </p>
      </Section>

      <Section id="acceptable-use" title="6. Acceptable use, including security training">
        <p>You agree not to:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            use anything you learn here, including security and offensive techniques, against any system, network or account unless you own it or have clear,
            written permission from its owner to test it. Practice only in labs and systems you own or are authorised to use;
          </li>
          <li>break the law, or help anyone else to;</li>
          <li>attack, overload, probe or try to bypass the security or access controls of HackLynx or its providers, or access another person&apos;s account or data;</li>
          <li>use bots, scrapers or other automated means to copy the service, or interfere with how it works for others; or</li>
          <li>upload or submit anything unlawful, harmful, or that infringes someone else&apos;s rights.</li>
        </ul>
        <p>We may suspend or close accounts that break these rules.</p>
      </Section>

      <Section id="ending" title="7. Ending your account">
        <p>
          You can stop using HackLynx at any time. Cancelling a subscription does not delete your account. We may suspend or end your account if you break
          these terms or misuse the service; where we end a paid account for that reason, no refund is due. How we handle your data is described in the{" "}
          <Link href="/privacy" className={link}>
            Privacy Policy
          </Link>
          .
        </p>
      </Section>

      <Section id="disclaimers" title="8. Disclaimers and limits of liability">
        <p>
          HackLynx is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind to the fullest extent the law allows, including
          any promise that it will be uninterrupted, error-free or fit for a particular purpose. To the fullest extent the law allows, HackLynx is not liable
          for indirect, incidental or consequential losses, and its total liability for any claim is limited to the amount you paid for HackLynx in the 12
          months before the claim arose. Nothing in these terms limits liability that cannot be limited by law, or any consumer rights you have that cannot be
          waived.
        </p>
      </Section>

      <Section id="changes" title="9. Changes to these terms">
        <p>
          We may update these terms. When we make an important change, such as to billing, we will post the new version here with a new date and, for
          subscribers, tell you in advance by email or in the service. Using HackLynx after a change takes effect means you accept it. If you do not agree,
          you can cancel before it takes effect.
        </p>
      </Section>

      <Section id="disputes" title="10. Governing law and disputes">
        <p>
          These terms are governed by the laws of the State of {OPERATOR.state} and applicable United States federal law, without regard to conflict-of-law
          rules. The Federal Arbitration Act governs this section.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Talk to us first.</strong> Before starting a claim, email us at{" "}
            <a href={supportMailto("Dispute notice")} className={link}>
              {SUPPORT_EMAIL}
            </a>{" "}
            with your name, your account email, what happened and what you want. We will both try in good faith to resolve it within 30 days.
          </li>
          <li>
            <strong>Binding individual arbitration.</strong> If we cannot resolve it, any dispute arising from these terms or HackLynx will be settled by
            binding arbitration administered by the American Arbitration Association under its Consumer Arbitration Rules, instead of in court. The
            arbitrator decides the claim for you individually and can award the same relief a court could for an individual. There is no judge or jury, and
            review of an award is limited. Fees are paid as those rules provide. You may choose to hold the arbitration by video, by phone, in writing, or in
            the county where you live.
          </li>
          <li>
            <strong>No class actions.</strong> You and HackLynx each agree to bring claims only individually, not as a plaintiff or class member in any
            class, collective or representative proceeding, and the arbitrator may not combine claims of more than one person.
          </li>
          <li>
            <strong>Exceptions.</strong> Either of us may instead bring an individual claim in small claims court if it qualifies, and either of us may ask a
            court to stop infringement or misuse of intellectual property or to stop a breach of section 6.
          </li>
          <li>
            <strong>Opting out.</strong> You can opt out of arbitration by emailing us within 30 days after you first accept these terms, with your name,
            account email and a clear statement that you opt out. Opting out does not affect the rest of these terms.
          </li>
          <li>
            <strong>If part of this section fails.</strong> If the class-action waiver is found unenforceable for a claim, that claim will not be arbitrated
            and will go to court. Any claim that is not arbitrated goes to the state or federal courts located in {OPERATOR.state}, and you and we agree to
            their jurisdiction, unless the law where you live gives you the right to sue where you live.
          </li>
        </ul>
      </Section>

      <Section id="contact" title="11. Contact">
        <p>
          Questions about these terms, or a legal notice? Email{" "}
          <a href={supportMailto("Terms question")} className={link}>
            {SUPPORT_EMAIL}
          </a>{" "}
          or see the{" "}
          <Link href="/contact" className={link}>
            contact page
          </Link>
          . See also the{" "}
          <Link href="/pricing" className={link}>
            pricing page
          </Link>
          .
        </p>
      </Section>
    </div>
  );
}
