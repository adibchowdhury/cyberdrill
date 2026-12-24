import type { Metadata } from "next";
import { Suspense } from "react";
import { TerminalWindow } from "@/components/account/terminal-window";
import { SignupForm } from "@/components/signup-form";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a HackLynx account with your email and password.",
};

export default function SignupPage() {
  return (
    <TerminalWindow command="signup" title="Create your account." description="Use your email and a password.">
      {/* As tall as the form, so the window does not jump when it loads. */}
      <Suspense fallback={<p className="mt-5 min-h-80 text-sm text-muted">Loading sign-up…</p>}>
        <SignupForm />
      </Suspense>
    </TerminalWindow>
  );
}
