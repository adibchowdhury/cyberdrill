import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { AccountArea, AccountCard } from "@/components/account/account-area";
import { DeleteAccount } from "@/components/account/delete-account";
import { NoticeSettings, ThemePicker } from "@/components/account/preferences";
import { EmailForm, NameForm, PasswordForm } from "@/components/account/settings-forms";
import { ManageBillingButton } from "@/components/billing/manage-billing-button";
import { getViewer, redirectToLogin } from "@/lib/access";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { readAccount } from "@/lib/account/session";
import { planDetail } from "@/lib/billing/plan";
import { getOwnSubscription } from "@/lib/billing/subscription";

export const metadata: Metadata = {
  title: "Settings",
  description: "Your HackLynx settings: name, email, password, appearance, notifications and your account.",
  robots: { index: false, follow: false },
};

export const instant = false;

/** Shown after the link in a change-of-email message (app/auth/confirm/route.ts). */
const emailNotices: Record<string, string> = {
  "email-changed": "Thanks, that link worked. If your new email is not shown below yet, open the link we sent to your other address too.",
  "email-failed": "That link has expired or was already used. If your email below is not the new one, ask for the change again.",
};

export default async function SettingsPage({ searchParams }: PageProps<"/account">) {
  await connection();
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin("/account", "/dashboard");
  const { userId, email, profile } = await readAccount();
  const subscription = userId ? await getOwnSubscription(userId) : null;
  const { notice } = await searchParams;
  const emailNotice = typeof notice === "string" && Object.hasOwn(emailNotices, notice) ? emailNotices[notice] : null;

  return (
    <AccountArea current="/account">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Settings</h1>
      {emailNotice ? (
        <p role="status" className="mt-5 rounded-xl border border-edge bg-selected px-4 py-3 text-sm leading-6">
          {emailNotice}
        </p>
      ) : null}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
        <div className="grid gap-5">
          <AccountCard id="details" title="Your details">
            <div className="mt-4 space-y-5 border-t border-line pt-5">
              <NameForm name={profile.name} />
              <EmailForm email={email} />
            </div>
          </AccountCard>
          <AccountCard id="password" title="Password">
            <div className="mt-4 border-t border-line pt-5">
              <PasswordForm />
            </div>
          </AccountCard>
        </div>
        <div className="grid gap-5">
          <AccountCard id="appearance" title="Appearance">
            <div className="mt-4 border-t border-line pt-5">
              <ThemePicker />
              <p className="mt-3 text-sm text-muted">Saved on this device. Simulators and diagrams stay dark.</p>
            </div>
          </AccountCard>
          <AccountCard id="notifications" title="Notifications">
            <NoticeSettings />
          </AccountCard>
          {!EVERYTHING_FREE || subscription ? (
            <AccountCard id="plan" title="Plan and billing">
              <p className="mt-1 mb-4 text-sm leading-6 text-muted">{planDetail(viewer.pro, subscription)}</p>
              {subscription ? (
                <ManageBillingButton />
              ) : viewer.pro ? null : (
                <Link href="/pricing" className="btn btn-secondary inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold">
                  See plans
                </Link>
              )}
            </AccountCard>
          ) : null}
          <AccountCard id="delete" title="Delete your account">
            <p className="mt-1 text-sm leading-6 text-muted">
              This removes your account, progress, profile and reports for good.{subscription ? " Cancel your subscription first." : ""} See our{" "}
              <Link href="/privacy" className="font-semibold text-accent underline underline-offset-2">
                Privacy Policy
              </Link>{" "}
              for what we keep.
            </p>
            {email ? (
              <details className="mt-4">
                <summary className="btn btn-danger inline-flex h-10 list-none items-center rounded-lg px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">Delete account</summary>
                <div className="mt-5 border-t border-line pt-5">
                  <DeleteAccount email={email} />
                </div>
              </details>
            ) : (
              <p className="mt-3 text-sm text-muted">We could not read your email address just now, so deleting is paused. Please reload the page.</p>
            )}
          </AccountCard>
        </div>
      </div>
    </AccountArea>
  );
}
