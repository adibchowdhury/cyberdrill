"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const MACHINE = "/path/windows-administration/build-a-windows-server";

export function PathFrame({ header, children }: { header: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.replace(/\/$/, "") === MACHINE) {
    return <div className="fixed inset-0 z-50 overflow-hidden bg-[#071018]">{children}</div>;
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background font-sans text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 h-[68px] border-b border-line bg-background">{header}</header>
      <main id="main" className="w-full flex-1 overflow-x-clip px-5 py-8 min-[760px]:px-8">
        {children}
      </main>
    </div>
  );
}
