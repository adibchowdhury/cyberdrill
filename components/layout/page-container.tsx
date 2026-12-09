import type { ReactNode } from "react";

export const pageContainerClass = "mx-auto w-full max-w-[1600px] px-6 md:px-10 min-[1440px]:px-14";

export function PageContainer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${pageContainerClass} ${className}`.trim()}>{children}</div>;
}
