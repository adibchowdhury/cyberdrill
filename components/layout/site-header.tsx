"use client";

import { Flag } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { MenuIcon } from "@/components/icons";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { BrandLink } from "@/components/layout/brand-link";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { isCurrent, learnerNav, publicNav } from "@/components/layout/nav-state";
import { PageContainer } from "@/components/layout/page-container";
import { openReportForm, ReportIssue } from "@/components/layout/report-issue";

// It works from the progress saved in this browser, and signed-out visitors never need it.
const NotificationsBell = dynamic(() => import("@/components/layout/notifications-bell"), { ssr: false, loading: () => <div className="h-9 w-9" /> });

const signInClass =
  "inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const getStartedClass =
  "btn btn-primary inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold";

function navLinkClass(current: boolean) {
  return `inline-flex h-9 items-center rounded-lg px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors ${
    current ? "bg-selected font-semibold text-accent" : "text-foreground hover:bg-raised"
  }`;
}

function learnerLinkClass(current: boolean) {
  return `relative inline-flex h-16 items-center px-1 text-sm outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-full focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset motion-safe:transition-colors ${
    current ? "font-semibold text-foreground after:bg-primary" : "text-foreground/85 hover:text-foreground hover:after:bg-line"
  }`;
}

export function SiteHeader({ email, name }: { email: string | null; name: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  function closeMenu(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) menuButton.current?.focus();
  }

  return (
    <>
      <PageContainer className={`flex h-16 items-center gap-3 ${email ? "lg:grid lg:grid-cols-[1fr_auto_1fr]" : ""}`}>
        <BrandLink href={email ? "/dashboard" : "/"} />
        {email ? (
          <>
            <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex xl:gap-10">
              {learnerNav.map((item) => {
                const current = isCurrent(pathname, item.href);
                return (
                  <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined} className={learnerLinkClass(current)}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <button type="button" onClick={openReportForm} className="btn btn-secondary hidden h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold lg:inline-flex">
                <Flag className="h-4 w-4" aria-hidden="true" />
                Report issue
              </button>
              <NotificationsBell />
              <div className="hidden lg:block">
                <AccountDropdown email={email} name={name} />
              </div>
            </div>
          </>
        ) : (
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <nav aria-label="Primary" className="flex items-center gap-1">
              {publicNav.map((item) => {
                const current = isCurrent(pathname, item.href);
                return (
                  <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined} className={navLinkClass(current)}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="flex items-center gap-1">
              <Link href="/login" className={signInClass}>
                Sign In
              </Link>
              <Link href="/signup" className={getStartedClass}>
                Get Started
              </Link>
            </div>
          </div>
        )}
        <button
          ref={menuButton}
          type="button"
          className={`btn btn-secondary inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold lg:hidden ${email ? "" : "ml-auto"}`}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(true)}
        >
          <MenuIcon className="h-4 w-4" />
          <span className="max-[380px]:sr-only">Menu</span>
        </button>
      </PageContainer>
      <MobileMenu open={open} onClose={closeMenu} pathname={pathname} email={email} name={name} />
      {email ? <ReportIssue /> : null}
    </>
  );
}
