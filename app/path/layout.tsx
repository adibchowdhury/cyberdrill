import { Suspense } from "react";
import { PathFrame } from "@/components/path/path-frame";
import { PathHeader, PathHeaderFallback } from "@/components/path/path-header";

export default function PathLayout({ children }: { children: React.ReactNode }) {
  return (
    <PathFrame
      header={
        <Suspense fallback={<PathHeaderFallback />}>
          <PathHeader />
        </Suspense>
      }
    >
      {children}
    </PathFrame>
  );
}
