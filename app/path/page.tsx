import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { getViewer } from "@/lib/access";
import { PathLanding } from "@/components/path/path-landing";
import { PATH_INTRO_COOKIE } from "@/lib/path/intro";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Learning paths", "Choose your direction. Build the skills. Advance your career."),
  alternates: { canonical: "/path" },
};

export const instant = false;

export default function PathPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading learning paths…</p>}>
      <PathGate />
    </Suspense>
  );
}

async function PathGate() {
  const [viewer, jar] = await Promise.all([getViewer(), cookies()]);
  return <PathLanding signedIn={viewer.signedIn} pro={viewer.pro} intro={!jar.has(PATH_INTRO_COOKIE)} />;
}
