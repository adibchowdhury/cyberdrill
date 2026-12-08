"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isProjectWorkspace } from "@/lib/path/data";

export function PathFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (isProjectWorkspace(pathname)) {
    return <div className="fixed inset-0 z-50 overflow-hidden bg-[#071018]">{children}</div>;
  }

  return children;
}
