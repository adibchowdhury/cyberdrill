import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PlanCard } from "@/components/billing/plan-card";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { PasswordUpdatedNotice } from "@/components/home/password-updated-notice";
import { getViewer, redirectToLogin } from "@/lib/access";
import { getOwnSubscription, type AccountSubscription } from "@/lib/billing/subscription";
import { pathHref } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { publishedLessons } from "@/lib/progress/published";
import { pageMeta } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = pageMeta("Dashboard", "See your lesson and project progress and continue where you left off.");

export const instant = false;

export default async function DashboardPage() {
  await connection();

  let email: string | null = null;
  let subscription: AccountSubscription | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claim = data?.claims?.email;
    email = typeof claim === "string" ? claim : null;
    const userId = data?.claims?.sub;
    if (typeof userId === "string") subscription = await getOwnSubscription(userId);
  } catch {
    email = null;
  }

  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin("/dashboard", "/dashboard");

  return (
    <>
      <Suspense fallback={null}>
        <PasswordUpdatedNotice />
      </Suspense>
      <DashboardView
        email={email}
        paths={learningPaths
          .filter((path) => path.status === "available")
          .map((path) => ({
            slug: path.slug,
            title: path.title,
            href: pathHref(path.slug),
            lessons: publishedLessons(path.slug),
          }))}
      />
      {viewer.signedIn && (!EVERYTHING_FREE || subscription) ? <PlanCard pro={viewer.pro} subscription={subscription} /> : null}
    </>
  );
}
