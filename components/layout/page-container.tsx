import type { ReactNode } from "react";

export const pageContainerClass = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";

export function PageContainer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${pageContainerClass} ${className}`.trim()}>{children}</div>;
}
