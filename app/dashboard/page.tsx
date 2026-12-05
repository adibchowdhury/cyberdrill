import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PasswordUpdatedNotice } from "@/components/home/password-updated-notice";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your CyberDrill dashboard.",
};

export const instant = false;

export default async function DashboardPage() {
  await connection();

  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  } catch {
    signedIn = false;
  }
  if (!signedIn) redirect("/login");

  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={null}>
        <PasswordUpdatedNotice />
      </Suspense>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Dashboard</h1>
      <p className="mt-3 text-base leading-7 text-muted">Coming soon. This is where your progress will live.</p>
    </div>
  );
}
