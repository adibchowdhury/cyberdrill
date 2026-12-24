import type { Metadata } from "next";
import { Suspense } from "react";
import { TerminalWindow } from "@/components/account/terminal-window";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to HackLynx with your email and password.",
};

export default function LoginPage() {
  return (
    <TerminalWindow command="login" title="Welcome back." description="Sign in to your workspace.">
      {/* As tall as the form, so the window does not jump when it loads. */}
      <Suspense fallback={<p className="mt-5 min-h-48 text-sm text-muted">Loading sign-in…</p>}>
        <LoginForm />
      </Suspense>
    </TerminalWindow>
  );
}
