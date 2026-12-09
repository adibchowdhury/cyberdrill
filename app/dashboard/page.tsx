import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { PasswordUpdatedNotice } from "@/components/home/password-updated-notice";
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
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claim = data?.claims?.email;
    email = typeof claim === "string" ? claim : null;
  } catch {
    email = null;
  }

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
    </>
  );
}
