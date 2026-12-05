"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function SiteChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const home = pathname === "/";
  const learningPath = pathname === "/path" || pathname.startsWith("/path/");
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    if (!home) return;
    function onScroll() {
      const hero = document.getElementById("hero");
      const limit = hero ? Math.max(hero.offsetHeight - 64, 0) : 0;
      setSolid(window.scrollY > limit);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [home]);

  if (learningPath) {
    return <div className="flex min-h-full flex-1 flex-col">{children}</div>;
  }

  if (home) {
    return (
      <div className={`home-chrome flex min-h-full flex-1 flex-col overflow-x-clip ${solid ? "is-solid" : ""}`}>
        {header}
        <main id="main" className="w-full flex-1 overflow-x-clip">
          {children}
        </main>
        {footer}
      </div>
    );
  }

  return (
    <>
      {header}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
      {footer}
    </>
  );
}
