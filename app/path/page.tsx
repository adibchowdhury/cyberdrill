import type { Metadata } from "next";
import { Suspense } from "react";
import { getViewer } from "@/lib/access";
import { PathLanding } from "@/components/path/path-landing";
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
  const viewer = await getViewer();
  return <PathLanding signedIn={viewer.signedIn} pro={viewer.pro} />;
}
