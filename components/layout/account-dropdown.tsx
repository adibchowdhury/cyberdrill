"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "@/app/auth/actions";

export function AccountDropdown({
  email,
  placement = "below",
  onNavigate,
}: {
  email: string;
  /** "above" suits the mobile menu, where the button sits at the bottom of the screen. */
  placement?: "above" | "below";
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const initial = email.trim().charAt(0).toUpperCase() || "?";

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function followLink() {
    setOpen(false);
    onNavigate?.();
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="grid h-9 w-9 place-items-center rounded-full bg-primary text-sm font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-colors"
      >
        <span className="sr-only">Account</span>
        {initial}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`absolute z-50 w-64 rounded-xl border border-line bg-surface p-3 shadow-md ${
          placement === "above" ? "bottom-full left-0 mb-2" : "right-0 mt-2"
        }`}
      >
        <p className="truncate px-2 text-sm text-muted" title={email}>
          {email}
        </p>
        <Link
          href="/dashboard"
          onClick={followLink}
          className="mt-2 inline-flex h-9 w-full items-center justify-start rounded-lg px-2 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Dashboard
        </Link>
        <Link
          href="/account"
          onClick={followLink}
          className="inline-flex h-9 w-full items-center justify-start rounded-lg px-2 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Account
        </Link>
        <form action={signOut} className="mt-1">
          <button
            type="submit"
            className="inline-flex h-9 w-full items-center justify-start rounded-lg px-2 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
