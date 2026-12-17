import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";
import { OPERATOR, SUPPORT_EMAIL, supportMailto } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach CyberDrill for help with your account, billing, privacy requests or the terms.",
  alternates: { canonical: "/contact" },
};

const link = "font-medium text-accent underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-accent";

const topics = [
  { title: "Account and sign-in", body: "Trouble signing in, a password reset that did not arrive, or a question about your progress.", subject: "Account help" },
  { title: "Billing and Pro", body: "Questions about your subscription. You can cancel or change your plan yourself from Manage billing on your dashboard.", subject: "Billing question" },
  { title: "Privacy requests", body: "Ask to access, correct, export or delete your personal information. Send it from the email address on your account.", subject: "Privacy request" },
  { title: "Terms and legal notices", body: "Questions about the Terms of Service, a dispute notice, or an arbitration opt-out.", subject: "Legal notice" },
];

export default function ContactPage() {
  return (
    <div className="max-w-3xl space-y-10">
      <PageHeader title="Contact" description="Questions, problems or requests: email us and a person will reply." />

      <section aria-labelledby="email" className="space-y-3">
        <h2 id="email" className="text-xl font-semibold tracking-tight">
          Email
        </h2>
        <p className="text-sm leading-6">
          <a href={supportMailto()} className={link}>
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="text-sm leading-6 text-muted">
          Please include the email address you use for CyberDrill, and never send your password or card details.
        </p>
      </section>

      <section aria-labelledby="topics" className="space-y-4">
        <h2 id="topics" className="text-xl font-semibold tracking-tight">
          What to write about
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {topics.map((t) => (
            <li key={t.title} className="rounded-lg border border-line p-4">
              <h3 className="text-sm font-semibold">{t.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted">{t.body}</p>
              <a href={supportMailto(t.subject)} className={`${link} mt-2 inline-block text-sm`}>
                Email about this
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm leading-6 text-muted">
        {OPERATOR.name} is run by {OPERATOR.description}. See the{" "}
        <Link href="/terms" className={link}>
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={link}>
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
