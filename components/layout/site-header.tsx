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
import { openReportForm, ReportIssue } from "@/components/layout/report-issue";

// It works from the progress saved in this browser, and signed-out visitors never need it.
const NotificationsBell = dynamic(() => import("@/components/layout/notifications-bell"), { ssr: false, loading: () => <div className="h-10 w-10" /> });

function navLinkClass(current: boolean) {
  return `inline-flex h-10 items-center rounded-full px-1 text-[0.95rem] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-(--bar-face) motion-safe:transition-colors ${
    current ? "font-semibold text-foreground" : "text-muted hover:text-foreground"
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
      <div className="top-bar-pill">
        <BrandLink href={email ? "/dashboard" : "/"} />
        <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex xl:gap-9">
          {(email ? learnerNav : publicNav).map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined} className={navLinkClass(current)}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        {email ? (
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={openReportForm} className="btn btn-secondary hidden h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold lg:inline-flex xl:px-4">
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span className="max-xl:sr-only">Report issue</span>
            </button>
            <NotificationsBell />
            <div className="hidden lg:block">
              <AccountDropdown email={email} name={name} />
            </div>
          </div>
        ) : (
          <div className="ml-auto hidden items-center gap-5 lg:flex">
            <Link href="/login" className={navLinkClass(true)}>
              Sign In
            </Link>
            <Link href="/signup" className="btn btn-primary inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold">
              Get Started
            </Link>
          </div>
        )}
        <button
          ref={menuButton}
          type="button"
          className={`btn btn-secondary inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold lg:hidden ${email ? "" : "ml-auto"}`}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(true)}
        >
          <MenuIcon className="h-4 w-4" />
          <span className="max-[380px]:sr-only">Menu</span>
        </button>
      </div>
      <MobileMenu open={open} onClose={closeMenu} pathname={pathname} email={email} name={name} />
      {email ? <ReportIssue /> : null}
    </>
  );
}
