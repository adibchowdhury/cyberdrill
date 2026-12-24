import type { Metadata } from "next";
import { ChevronDown, ChevronRight, CircleHelp, FileText, HeartHandshake, Mail, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { AccountArea, AccountCard } from "@/components/account/account-area";
import { CopyLink, ReportCard, supportCard } from "@/components/account/support-actions";
import { getViewer } from "@/lib/access";
import { supportMailto } from "@/lib/contact";
import { pageMeta, siteUrl } from "@/lib/site";
import { DONATION_URL, helpItems } from "@/lib/support-content";

export const metadata: Metadata = { ...pageMeta("Support and legal", "Help with HackLynx, how to reach us, ways to support us, and our terms and privacy policy."), alternates: { canonical: "/support" } };

export const instant = false;

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Card({ href, icon: Icon, title, text }: { href: string; icon: LucideIcon; title: string; text: string }) {
  return (
    <Link href={href} className={supportCard}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-selected text-accent">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}

/** Open to everyone. Signed-in learners also get the account tabs and the report form. */
export default async function SupportPage() {
  const { signedIn } = await getViewer();
  const content = (
    <>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Support &amp; legal</h1>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5">
        <li>
          <Card href="#help" icon={CircleHelp} title="Help" text="Answers to common questions." />
        </li>
        <li>
          <Card href="/contact" icon={Mail} title="Contact" text="Email us and a person will reply." />
        </li>
        {signedIn ? (
          <li>
            <ReportCard />
          </li>
        ) : null}
        <li>
          <Card href="#support-us" icon={HeartHandshake} title="Support us" text="Ways to help HackLynx grow." />
        </li>
        <li>
          <Card href="/terms" icon={FileText} title="Terms" text="The rules for using HackLynx." />
        </li>
        <li>
          <Card href="/privacy" icon={ShieldCheck} title="Privacy" text="What we collect and what we do with it." />
        </li>
      </ul>

      <AccountCard id="help" title="Help" className="mt-5 scroll-mt-20">
        <div className="mt-4">
          {helpItems.map((item) => (
            <details key={item.question} className="group border-t border-line">
              <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3.5 font-semibold hover:text-accent [&::-webkit-details-marker]:hidden ${focusRing}`}>
                {item.question}
                <ChevronDown className="h-5 w-5 shrink-0 text-muted group-open:rotate-180 motion-safe:transition-transform" aria-hidden="true" />
              </summary>
              <p className="max-w-3xl pb-4 text-sm leading-6 text-muted">
                {item.answer}{" "}
                {item.link ? (
                  <Link href={item.link.href} className={`rounded-sm font-semibold text-accent underline underline-offset-2 ${focusRing}`}>
                    {item.link.label}
                  </Link>
                ) : null}
              </p>
            </details>
          ))}
        </div>
      </AccountCard>

      <AccountCard id="support-us" title="Support us" className="mt-5 scroll-mt-20">
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          HackLynx is small, and word of mouth helps the most. Share it with someone who wants to work in IT, or tell us what you would change.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-3 gap-y-4 pb-1">
          <CopyLink url={siteUrl()} />
          <a href={supportMailto("Feedback")} className="btn btn-secondary inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
            <Mail className="h-4 w-4" aria-hidden="true" />
            Send feedback
          </a>
          {DONATION_URL ? (
            <a href={DONATION_URL} className="btn btn-secondary inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
              <HeartHandshake className="h-4 w-4" aria-hidden="true" />
              Donate
            </a>
          ) : null}
        </div>
      </AccountCard>
    </>
  );
  return signedIn ? <AccountArea current="/support">{content}</AccountArea> : <div className="mx-auto max-w-4xl">{content}</div>;
}
