import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountCard } from "@/components/account/account-card";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to HackLynx with your email and password.",
};

export default function LoginPage() {
  return (
    <AccountCard title="Log in">
      {/* As tall as the form, so the window does not jump when it loads. */}
      <Suspense fallback={<p className="mt-5 min-h-56 text-sm text-muted">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </AccountCard>
  );
}
