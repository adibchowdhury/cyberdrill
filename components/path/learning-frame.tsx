import type { ReactNode } from "react";
import { pageContainerClass } from "@/components/layout/page-container";

export function LearningFrame({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 min-[760px]:-mx-8">
      <article className={`${pageContainerClass} min-w-0`}>{children}</article>
    </div>
  );
}
