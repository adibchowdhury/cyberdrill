"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { MenuIcon } from "@/components/icons";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { BrandLink } from "@/components/layout/brand-link";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { isCurrent, learnerNav, publicNav } from "@/components/layout/nav-state";
import { PageContainer } from "@/components/layout/page-container";

const signInClass =
  "inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const getStartedClass =
  "inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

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

export function SiteHeader({ email }: { email: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  function closeMenu(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) menuButton.current?.focus();
  }

  return (
    <>
      <PageContainer className="flex h-16 items-center gap-3">
        <BrandLink href={email ? "/dashboard" : "/"} />
        {email ? (
          <>
            <nav aria-label="Primary" className="mx-auto hidden items-center gap-10 lg:flex">
              {learnerNav.map((item) => {
                const current = isCurrent(pathname, item.href);
                return (
                  <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined} className={learnerLinkClass(current)}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            {/* As wide as the logo, so the menu sits in the middle of the page. */}
            <div className="hidden w-[155px] justify-end lg:flex">
              <AccountDropdown email={email} />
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
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(true)}
        >
          <MenuIcon className="h-4 w-4" />
          Menu
        </button>
      </PageContainer>
      <MobileMenu open={open} onClose={closeMenu} pathname={pathname} email={email} />
    </>
  );
}
