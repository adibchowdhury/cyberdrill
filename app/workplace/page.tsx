import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WorkplaceLoading } from "@/components/workplace/loading";
import { WorkplaceShell } from "@/components/workplace/workplace-shell";

export const metadata: Metadata = {
  title: "Virtual Workplace (Experimental)",
  robots: { index: false, follow: false },
};

/**
 * The Virtual Workplace is experimental: hidden on the live site (not found, and not in any menu)
 * until it is ready. Previews and local runs still show it, so it can be worked on and tested.
 */
export default function WorkplacePage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <Suspense
      fallback={
        <div className="fixed inset-x-0 top-(--bar-height) bottom-0 grid place-items-center bg-background">
          <WorkplaceLoading progress={12} />
        </div>
      }
    >
      <WorkplaceShell />
    </Suspense>
  );
}
