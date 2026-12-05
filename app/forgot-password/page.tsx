import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { PageHeader } from "@/components/journey/page-header";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a link to reset your CyberDrill password.",
};

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md">
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <PageHeader
          eyebrow="Account"
          title="Forgot password"
          description="Enter the email for your CyberDrill account."
        />
        <Suspense fallback={<p className="mt-6 text-sm text-muted">Loading…</p>}>
          <ForgotPasswordForm />
        </Suspense>
      </section>
    </div>
  );
}
