import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountCard } from "@/components/account/account-card";
import { SignupForm } from "@/components/signup-form";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a HackLynx account with your email and password.",
};

export default function SignupPage() {
  return (
    <AccountCard title="Create your account">
      {/* As tall as the form, so the window does not jump when it loads. */}
      <Suspense fallback={<p className="mt-5 min-h-80 text-sm text-muted">Loading…</p>}>
        <SignupForm />
      </Suspense>
    </AccountCard>
  );
}
