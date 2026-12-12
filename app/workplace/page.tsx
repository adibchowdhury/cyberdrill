import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkplaceLoading } from "@/components/workplace/loading";
import { WorkplaceShell } from "@/components/workplace/workplace-shell";

export const metadata: Metadata = {
  title: "Virtual Workplace (Experimental)",
  robots: { index: false, follow: false },
};

export default function WorkplacePage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-x-0 top-16 bottom-0 grid place-items-center bg-background">
          <WorkplaceLoading progress={12} />
        </div>
      }
    >
      <WorkplaceShell />
    </Suspense>
  );
}
