import type { Metadata } from "next";
import { Suspense } from "react";
import { academySignedIn } from "@/lib/academy/access";
import { PathLanding } from "@/components/path/path-landing";
import { PathOverview } from "@/components/path/path-overview";

export const metadata: Metadata = {
  title: "Learning paths",
  description: "Choose your direction. Build the skills. Advance your career.",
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
  if (await academySignedIn()) return <PathOverview />;
  return <PathLanding />;
}
