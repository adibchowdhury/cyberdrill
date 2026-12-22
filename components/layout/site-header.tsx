"use client";

import { EVERYTHING_FREE } from "@/lib/access-rules";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { MenuIcon } from "@/components/icons";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { BrandLink } from "@/components/layout/brand-link";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { isCurrent } from "@/components/layout/nav-state";
import { PageContainer } from "@/components/layout/page-container";

const nav = [
  { href: "/path", label: "Learning paths" },
  { href: "/projects", label: "Projects", signedInOnly: true },
  { href: "/interview-academy", label: "Interview Academy" },
  ...(EVERYTHING_FREE ? [] : [{ href: "/pricing", label: "Pricing" }]),
] as const;

const signInClass =
  "inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const getStartedClass =
  "inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

function navLinkClass(current: boolean) {
  return `inline-flex h-9 items-center rounded-lg px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors ${
    current ? "bg-selected font-semibold text-accent" : "text-foreground hover:bg-raised"
  }`;
}

export function SiteHeader({ email }: { email: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const dashboardCurrent = isCurrent(pathname, "/dashboard");

  function closeMenu(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) menuButton.current?.focus();
  }

  return (
    <>
      <PageContainer className="flex h-16 items-center gap-3">
        <BrandLink href={email ? "/dashboard" : "/"} />
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <nav aria-label="Primary" className="flex items-center gap-1">
            {nav.filter((item) => email || !("signedInOnly" in item)).map((item) => {
              const current = isCurrent(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={navLinkClass(current)}
                >
                  {item.label}
                  {"beta" in item ? (
                    <span className="ml-1.5 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-wide text-accent uppercase">
                      Beta
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          {email ? (
            <>
              <Link
                href="/dashboard"
                aria-current={dashboardCurrent ? "page" : undefined}
                className={navLinkClass(dashboardCurrent)}
              >
                Dashboard
              </Link>
              <AccountDropdown email={email} />
            </>
          ) : (
            <div className="flex items-center gap-1">
              <Link href="/login" className={signInClass}>
                Sign In
              </Link>
              <Link href="/signup" className={getStartedClass}>
                Get Started
              </Link>
            </div>
          )}
        </div>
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
      <div id="mobile-navigation">
        <MobileMenu open={open} onClose={closeMenu} pathname={pathname} email={email} />
      </div>
    </>
  );
}
