import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";
import { Enter } from "@/components/layout/enter";
import { PRO_PLAN } from "@/lib/pricing";
import { OPERATOR, SUPPORT_EMAIL, supportMailto } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What HackLynx collects about you, why, who it is shared with, how long it is kept, and the choices and rights you have.",
  alternates: { canonical: "/privacy" },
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

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl space-y-10">
      <Enter>
        <PageHeader
          title="Privacy Policy"
          description="What HackLynx collects, why, who it is shared with, and the choices you have. We keep it short and we collect as little as we can."
        />
      </Enter>
      <Enter as="p" order={1} className="text-sm text-muted">Last updated December 24, 2026.</Enter>

      <Section id="summary" title="1. In short">
        <ul className="list-disc space-y-2 pl-5">
          <li>We collect your email address and password to run your account, and the progress you make so it can follow you between devices.</li>
          <li>We do not sell your personal information and we do not use advertising trackers. We count page visits with Vercel Web Analytics, which uses no cookies and does not identify you.</li>
          <li>Card details are handled by our payment provider, Stripe. They never reach HackLynx&apos;s own servers.</li>
          <li>HackLynx is not for children under 13, and we do not knowingly collect their information.</li>
        </ul>
        <p>
          HackLynx is run by {OPERATOR.description}, who is responsible for your personal information. For any privacy question or request, email{" "}
          <a href={supportMailto("Privacy request")} className={link}>
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </Section>

      <Section id="collect" title="2. What we collect">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Account details.</strong> The email address and password you sign up with. Your password is stored by our authentication provider in
            hashed form; we cannot read it. You can also add your name, occupation and goal to your profile. They are optional, and only you see them on the site. We also keep technical account records such as when the account was created and when you last signed in.
          </li>
          <li>
            <strong>Learning progress.</strong> Which lessons you finished, when you started and last visited them, the project you were last working on,
            and the state of projects you work on in the simulator. When you are signed in, your lesson and project progress and the saved state of the simulators, scenario labs and Interview Academy
            (what you typed, changed or answered while working) are saved to your account so they follow you between devices.
          </li>
          <li>
            <strong>Payment and subscription details</strong> (if you subscribe to {PRO_PLAN.name}). Stripe collects your card or other payment details, billing
            details and tax information at checkout. We receive from Stripe your plan, the subscription&apos;s status and renewal date, and a customer
            reference. We do not receive or store your full card number.
          </li>
          <li>
            <strong>Messages you send us.</strong> If you contact us, we keep your message and email address so we can reply. If you use
            Report issue, we save what you wrote, the page you were on and the time with your account, so we can fix the problem.
          </li>
          <li>
            <strong>Technical data.</strong> Like any website, our hosting provider receives your IP address, browser type and the pages you request, and
            keeps server logs for security and to keep the site running.
          </li>
        </ul>
        <p>We do not ask for, and you should not enter, sensitive personal information such as health or government identification numbers.</p>
      </Section>

      <Section id="use" title="3. How we use it">
        <ul className="list-disc space-y-2 pl-5">
          <li>To create and secure your account, sign you in, and send account emails such as confirmation and password reset, and to email you a confirmation when you cancel a subscription.</li>
          <li>To provide the service: unlock the lessons and projects your plan includes and save your progress.</li>
          <li>To take payment and manage your subscription, through Stripe.</li>
          <li>To answer your questions, and to keep the site secure and working.</li>
          <li>To meet legal obligations.</li>
        </ul>
        <p>
          Where the GDPR or UK GDPR applies, our legal bases are: performing our contract with you (accounts, progress, subscriptions); our legitimate
          interests in running and securing the service; complying with legal obligations; and your consent where we ask for it.
        </p>
      </Section>

      <Section id="share" title="4. Who we share it with">
        <p>We share personal information only with the providers that help us run HackLynx, and only what they need:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Supabase</strong> provides sign-in and the database that holds your account and saved progress. It also sends our account emails.
          </li>
          <li>
            <strong>Stripe</strong> processes subscription payments. For {PRO_PLAN.name}, Stripe Managed Payments is the seller of record: it collects and
            remits sales tax or VAT, and handles payment fraud checks and disputes. Stripe is responsible for the payment details it collects under its own
            privacy policy.
          </li>
          <li>
            <strong>Resend</strong> delivers the emails we send: the link to confirm your account, password reset links, and the email when you cancel a
            subscription. It receives your email address and the message, and handles them only to deliver it.
          </li>
          <li>
            <strong>Vercel</strong> hosts the website and receives the technical data described above when your browser requests a page. Its Web
            Analytics counts visits for us: the page, the referring site, your country, and your browser, device and operating system type. It sets no
            cookies, keeps no IP address, and cannot recognise you on another site or on a later day.
          </li>
        </ul>
        <p>
          We may also disclose information if the law requires it, to protect people&apos;s safety or our rights, or in a sale or reorganisation of the
          business (in which case we will tell you if your information is handled differently). We do not sell or share your personal information for
          cross-context behavioural advertising.
        </p>
        <p>
          These providers may process data in the United States and other countries. Where required, transfers rely on safeguards such as standard
          contractual clauses.
        </p>
      </Section>

      <Section id="cookies" title="5. Cookies and browser storage">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Sign-in cookies.</strong> When you sign in, our authentication provider sets cookies that keep you signed in. While you reset a password, the site also sets one short-lived cookie (about 15 minutes) that
            marks the reset as in progress. The site needs them to work, so they are used without asking for consent.
          </li>
          <li>
            <strong>Local storage and IndexedDB.</strong> Your browser stores your lesson progress, your last visited page, the simulator&apos;s saved
            machine state for the projects you work on, and small preferences such as your Interview Academy role, light or dark mode, your notification choices and whether you have dismissed a hint.
            When you are signed in, copies of the simulator and project saves and your notification choices are also stored in your account (see section 2); otherwise this stays in your browser, and you can clear it in your browser&apos;s settings. Clearing it removes
            progress that is not saved to your account.
          </li>
        </ul>
        <p>
          We do not use advertising cookies or tracking tools. Our only analytics is Vercel Web Analytics (described in section 4), which sets no cookies and
          stores nothing in your browser. If that changes, we will update this policy first and ask for consent where the law requires it. Because we do not track you across sites, we have nothing to switch off for browser &ldquo;Do Not Track&rdquo; or Global
          Privacy Control signals.
        </p>
      </Section>

      <Section id="keep" title="6. How long we keep it">
        <ul className="list-disc space-y-2 pl-5">
          <li>Account details and saved progress: for as long as your account exists, then deleted when the account is deleted, apart from the exceptions below.</li>
          <li>Payment records: Stripe and we keep them as long as tax, accounting and other laws require.</li>
          <li>Messages to us: only as long as needed to deal with them. Issue reports are deleted with your account at the latest.</li>
          <li>Server logs: kept by our hosting provider for a limited time under its own settings.</li>
          <li>Backups may keep deleted data for a short time before they are overwritten.</li>
        </ul>
      </Section>

      <Section id="rights" title="7. Your choices and rights">
        <p>
          You can ask us to access, correct, export or delete your personal information. Depending on where you live (for example California, other US
          states, the European Economic Area or the United Kingdom) you may also have the right to object to or restrict some processing, to withdraw consent,
          and to complain to your data protection authority. We will not treat you worse for using these rights. We will confirm it is you before acting on a
          request.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>You can change your name, email, password and profile, and manage your subscription, yourself.</li>
          <li>
            You can delete your account yourself on the{" "}
            <Link href="/account" className={link}>
              Settings page
            </Link>{" "}
            after signing in. This permanently deletes your sign-in, your profile, the progress saved to your account, your issue reports and your subscription record, and cannot be undone. If you
            have a renewing Pro subscription, cancel it first from Manage billing on your dashboard. Deleting your account does not delete Stripe&rsquo;s own
            payment records, which Stripe and we keep as described in section 6, and progress saved only in your browser stays on your device until you clear
            your browser data.
          </li>
          <li>
            To use any other right, or if you cannot use the Settings page, email{" "}
            <a href={supportMailto("Privacy request")} className={link}>
              {SUPPORT_EMAIL}
            </a>{" "}
            from the address on your account (see also the{" "}
            <Link href="/contact" className={link}>
              contact page
            </Link>
            ).
          </li>
          <li>We do not sell personal information and do not use it for automated decisions with legal effects.</li>
        </ul>
      </Section>

      <Section id="children" title="8. Children">
        <p>
          HackLynx is not directed at children under 13, and you must be at least 13 to create an account. If you believe a child under 13 has given us
          personal information, email{" "}
          <a href={supportMailto("Child account")} className={link}>
            {SUPPORT_EMAIL}
          </a>{" "}
          and we will delete it.
        </p>
      </Section>

      <Section id="security" title="9. Security">
        <p>
          We use reputable providers, encrypted connections, hashed passwords and access rules that limit each account to its own saved data. No online
          service can promise perfect security, so please use a strong, unique password.
        </p>
      </Section>

      <Section id="changes" title="10. Changes to this policy">
        <p>
          We may update this policy as HackLynx changes. We will post the new version here with a new date and, for important changes, tell account holders
          by email or in the service. See also our{" "}
          <Link href="/terms" className={link}>
            Terms of Service
          </Link>
          .
        </p>
      </Section>
    </div>
  );
}
