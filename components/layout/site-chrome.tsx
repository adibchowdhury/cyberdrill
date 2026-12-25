"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { pageContainerClass } from "@/components/layout/page-container";
import { SkylineBackdrop } from "@/components/account/skyline/backdrop";
import { isProjectWorkspace } from "@/lib/path/data";

const ACCOUNT_PAGES = ["/login", "/signup", "/forgot-password", "/reset-password"];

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
  const workspace = isProjectWorkspace(pathname);
  const pathScreen = !workspace && (pathname === "/path" || pathname.startsWith("/path/"));
  const academyHome = pathname === "/interview-academy";
  const academy = academyHome || pathname.startsWith("/interview-academy/");

  if (workspace) {
    return <div className="always-dark flex min-h-full flex-1 flex-col">{children}</div>;
  }

  // 3D scenes, drawn for the dark.
  if (pathname === "/workplace" || pathname === "/hq") {
    return (
      <>
        {header}
        <main id="main" className={`always-dark ${pageContainerClass} flex-1 py-8`}>
          {children}
        </main>
        {footer}
      </>
    );
  }

  if (academyHome || pathname === "/projects" || pathname === "/about") {
    return (
      <>
        {header}
        <main id="main" className="w-full flex-1 overflow-x-clip">
          {children}
        </main>
        {footer}
      </>
    );
  }

  if (pathScreen || academy) {
    return (
      <>
        {header}
        <main id="main" className="w-full flex-1 overflow-x-clip px-5 py-8 min-[760px]:px-8">
          {children}
        </main>
        {footer}
      </>
    );
  }

  // The top bar and the dashboard fill the first screen; the footer is below it.
  if (pathname === "/dashboard") {
    return (
      <>
        <div className="dash-chrome flex min-h-svh flex-col">
          {header}
          <main id="main" className={`${pageContainerClass} flex flex-1 flex-col py-4`}>
            {children}
          </main>
        </div>
        {footer}
      </>
    );
  }

  // The skyline fills the first screen behind the form, and keeps moving from one account page to the next.
  // On phones the form sits at the top, so the city shows below it.
  if (ACCOUNT_PAGES.includes(pathname)) {
    return (
      <>
        <div className="always-dark flex min-h-svh flex-col">
          {header}
          <main id="main" className="under-bar relative flex flex-1 items-start justify-center overflow-hidden px-4 pt-[104px] pb-8 sm:items-center">
            <SkylineBackdrop />
            <div className="relative flex w-full justify-center">{children}</div>
          </main>
        </div>
        {footer}
      </>
    );
  }

  if (home) {
    return (
      <div className="home-chrome flex min-h-full flex-1 flex-col overflow-x-clip">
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
      <main id="main" className={`${pageContainerClass} flex-1 py-8`}>
        {children}
      </main>
      {footer}
    </>
  );
}
