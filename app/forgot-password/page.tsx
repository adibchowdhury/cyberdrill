import type { Metadata } from "next";
import { Suspense } from "react";
import { TerminalWindow } from "@/components/account/terminal-window";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a link to reset your HackLynx password.",
};

export default function ForgotPasswordPage() {
  return (
    <TerminalWindow command="forgot-password" title="Forgot password?" description="We will email you a reset link.">
      {/* As tall as the form, so the window does not jump when it loads. */}
      <Suspense fallback={<p className="mt-5 min-h-36 text-sm text-muted">Loading…</p>}>
        <ForgotPasswordForm />
      </Suspense>
    </TerminalWindow>
  );
}
