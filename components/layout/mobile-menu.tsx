"use client";

import Link from "next/link";
import { useEffect, useId } from "react";
import { signOut } from "@/app/auth/actions";
import { CloseIcon } from "@/components/icons";
import { isCurrent } from "@/components/layout/nav-state";

const publicNav = [
  { href: "/careers", label: "Careers" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/pricing", label: "Pricing" },
] as const;

const signedInNav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/path", label: "Learning Path" },
] as const;

const signInClass =
  "inline-flex h-9 items-center justify-start rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/40";

const getStartedClass =
  "inline-flex h-9 w-full items-center justify-center rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/40";

export function MobileMenu({
  open,
  onClose,
  pathname,
  email,
}: {
  open: boolean;
  onClose: (restoreFocus: boolean) => void;
  pathname: string;
  email: string | null;
}) {
  const titleId = useId();
  const links = email ? signedInNav : publicNav;

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose(true);
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button type="button" aria-label="Close menu" className="absolute inset-0 bg-foreground/40" onClick={() => onClose(true)} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-y-0 right-0 flex w-[min(22rem,92vw)] flex-col border-l border-line bg-surface shadow-md"
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <p id={titleId} className="text-sm font-semibold text-foreground">
            Menu
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => onClose(true)}
            className="grid h-10 w-10 place-items-center rounded-lg outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
          >
            <CloseIcon className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </button>
        </div>
        <nav aria-label="Mobile" className="flex flex-col gap-1 p-3">
          {links.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
                onClick={() => onClose(false)}
                className={`rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors ${
                  current ? "bg-accent/10 font-semibold text-accent" : "text-foreground hover:bg-raised"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-line p-4">
          {email ? (
            <div className="flex flex-col gap-2">
              <p className="truncate px-3 text-sm text-muted" title={email}>
                {email}
              </p>
              <form action={signOut}>
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-start rounded-lg px-3 text-sm text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  Sign out
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link href="/login" onClick={() => onClose(false)} className={signInClass}>
                Sign In
              </Link>
              <Link href="/signup" onClick={() => onClose(false)} className={getStartedClass}>
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
