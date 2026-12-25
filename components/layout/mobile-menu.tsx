"use client";

import { Flag } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/icons";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { isCurrent, learnerNav, publicNav } from "@/components/layout/nav-state";
import { openReportForm } from "@/components/layout/report-issue";

const signInClass =
  "inline-flex h-9 items-center justify-start rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent";

const getStartedClass =
  "btn btn-primary btn-pop inline-flex h-10 w-full items-center justify-center rounded-lg px-3 text-sm font-semibold";

export function MobileMenu({
  open,
  onClose,
  pathname,
  email,
  name,
}: {
  open: boolean;
  onClose: (restoreFocus: boolean) => void;
  pathname: string;
  email: string | null;
  name: string;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);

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
          {(email ? learnerNav : publicNav).map((item) => {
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
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-line p-4">
          {email ? (
            <div className="flex items-center justify-between gap-3">
              <AccountDropdown email={email} name={name} placement="above" onNavigate={() => onClose(false)} />
              <button
                type="button"
                onClick={() => {
                  onClose(true);
                  openReportForm();
                }}
                className="btn btn-secondary inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold"
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                Report issue
              </button>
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
