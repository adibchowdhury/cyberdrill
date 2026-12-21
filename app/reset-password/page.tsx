import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { PageHeader } from "@/components/journey/page-header";
import { hasRecoveryCookie } from "@/lib/auth/recovery";
import { createClient } from "@/lib/supabase/server";
import { Mascot } from "@/components/brand/mascot";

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
    <div className="mx-auto max-w-md">
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <Mascot mood="wave" size={56} className="mb-4" />
        <PageHeader
          eyebrow="Account"
          title="Reset password"
          description="Choose a new password for your HackLynx account."
        />
        <ResetPasswordForm />
      </section>
    </div>
  );
}
