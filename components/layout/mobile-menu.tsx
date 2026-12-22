"use client";

import { EVERYTHING_FREE } from "@/lib/access-rules";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/icons";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { isCurrent } from "@/components/layout/nav-state";

const nav = [
  { href: "/path", label: "Learning paths" },
  { href: "/interview-academy", label: "Interview Academy" },
  ...(EVERYTHING_FREE ? [] : [{ href: "/pricing", label: "Pricing" }]),
] as const;

const signInClass =
  "inline-flex h-9 items-center justify-start rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent";

const getStartedClass =
  "inline-flex h-9 w-full items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent";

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
  const dialog = useRef<HTMLDivElement>(null);
  const dashboardCurrent = isCurrent(pathname, "/dashboard");

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose(true);
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;
      const items = Array.from(
        dialog.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])"),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.current.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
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

  // Rendered on the body: the home page header has a transform, which would trap a fixed panel inside it.
  return createPortal(
    <div id="mobile-navigation" className="fixed inset-0 z-50 lg:hidden">
      <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => onClose(true)} />
      <div
        ref={dialog}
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
            className="grid h-10 w-10 place-items-center rounded-lg outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors"
          >
            <CloseIcon className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </button>
        </div>
        <nav aria-label="Mobile" className="flex flex-col gap-1 p-3">
          {nav.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
                onClick={() => onClose(false)}
                className={`inline-flex items-center rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors ${
                  current ? "bg-selected font-semibold text-accent" : "text-foreground hover:bg-raised"
                }`}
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
        <div className="mt-auto border-t border-line p-4">
          {email ? (
            <div className="flex flex-col gap-2">
              <Link
                href="/dashboard"
                aria-current={dashboardCurrent ? "page" : undefined}
                onClick={() => onClose(false)}
                className={`rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors ${
                  dashboardCurrent ? "bg-selected font-semibold text-accent" : "text-foreground hover:bg-raised"
                }`}
              >
                Dashboard
              </Link>
              <AccountDropdown email={email} placement="above" onNavigate={() => onClose(false)} />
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
    </div>,
    document.body,
  );
}
