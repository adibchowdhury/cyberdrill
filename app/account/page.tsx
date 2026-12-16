import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { DeleteAccount } from "@/components/account/delete-account";
import { PageHeader } from "@/components/journey/page-header";
import { getViewer, redirectToLogin } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Account",
  description: "Your CyberDrill account: your email, your plan and deleting your account.",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AccountPage() {
  await connection();
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin("/account", "/dashboard");

  let email: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claim = data?.claims?.email;
    email = typeof claim === "string" ? claim : null;
  } catch {
    email = null;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Account" title="Your account" description="Your sign-in email, your plan and what happens if you leave." />
      <section className="mt-8 rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-foreground">Email</h2>
        <p className="mt-1 text-sm break-all text-muted">{email ?? "Not available right now"}</p>
        <p className="mt-4 text-sm leading-6 text-muted">
          Your plan and billing are on your{" "}
          <Link href="/dashboard" className="font-semibold text-accent underline underline-offset-2">
            dashboard
          </Link>
          .
        </p>
      </section>
      <section aria-labelledby="delete-heading" className="mt-6 rounded-xl border border-line bg-surface p-5">
        <h2 id="delete-heading" className="text-base font-semibold text-foreground">
          Delete your account
        </h2>
        <p className="mt-1 mb-4 text-sm leading-6 text-muted">
          This permanently deletes your account, the progress saved to it and your subscription record. It cannot be undone. If you have a Pro subscription, cancel it from Manage billing on your dashboard first. See our{" "}
          <Link href="/privacy" className="font-semibold text-accent underline underline-offset-2">
            Privacy Policy
          </Link>{" "}
          for what we keep.
        </p>
        {email ? <DeleteAccount email={email} /> : <p className="text-sm text-muted">We could not read your email address just now, so deleting is paused. Please reload the page.</p>}
      </section>
    </div>
  );
}
