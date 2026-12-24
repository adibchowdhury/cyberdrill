import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PlanCard } from "@/components/billing/plan-card";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { PasswordUpdatedNotice } from "@/components/home/password-updated-notice";
import { getViewer, redirectToLogin } from "@/lib/access";
import { displayName, readProfile } from "@/lib/account/profile";
import { getOwnSubscription, type AccountSubscription } from "@/lib/billing/subscription";
import { learningPaths } from "@/lib/path/paths";
import { unpublishedLessonKeys } from "@/lib/progress/published";
import { pageMeta } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = pageMeta("Dashboard", "See your lesson and project progress and continue where you left off.");

export const instant = false;

export default async function DashboardPage() {
  await connection();

  let name = "";
  let subscription: AccountSubscription | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claim = data?.claims?.email;
    name = displayName(readProfile(data?.claims?.user_metadata), typeof claim === "string" ? claim : null);
    const userId = data?.claims?.sub;
    if (typeof userId === "string") subscription = await getOwnSubscription(userId);
  } catch {
    name = "";
  }

  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin("/dashboard", "/dashboard");

  return (
    <>
      <Suspense fallback={null}>
        <PasswordUpdatedNotice />
      </Suspense>
      <DashboardView
        name={name || null}
        paths={learningPaths
          .filter((path) => path.status === "available")
          .map(({ slug, title, illustration }) => ({ slug, title, illustration, unpublished: unpublishedLessonKeys(slug) }))}
      />
      {viewer.signedIn && (!EVERYTHING_FREE || subscription) ? <PlanCard pro={viewer.pro} subscription={subscription} /> : null}
    </>
  );
}
