import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { TerminalWindow } from "@/components/account/terminal-window";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { hasRecoveryCookie } from "@/lib/auth/recovery";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your HackLynx account.",
};

export const instant = false;

export default async function ResetPasswordPage() {
  await connection();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const recovery = await hasRecoveryCookie();
  if (!data?.claims?.sub || !recovery) {
    redirect("/forgot-password?error=link_invalid");
  }

  return (
    <TerminalWindow command="reset-password" title="Reset password." description="Choose a new one for your account.">
      <ResetPasswordForm />
    </TerminalWindow>
  );
}
