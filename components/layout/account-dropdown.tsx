"use client";

import Link from "next/link";
import { useId } from "react";
import { signOut } from "@/app/auth/actions";
import { usePopover } from "@/components/layout/use-popover";

const itemClass =
  "inline-flex h-10 w-full items-center justify-start rounded-lg px-2 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/profile", label: "Profile" },
  { href: "/account", label: "Settings" },
  { href: "/support", label: "Support & legal" },
];

export function AccountDropdown({
  email,
  name,
  placement = "below",
  onNavigate,
}: {
  email: string;
  name: string;
  /** "above" suits the mobile menu, where the button sits at the bottom of the screen. */
  placement?: "above" | "below";
  onNavigate?: () => void;
}) {
  const { open, setOpen, containerRef, buttonRef } = usePopover();
  const panelId = useId();
  const initial = [...(name || email).trim()][0]?.toUpperCase() ?? "?";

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
        className="btn btn-primary grid h-10 w-10 place-items-center rounded-full text-sm font-semibold"
      >
        <span className="sr-only">Account</span>
        {initial}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`absolute z-50 w-64 rounded-xl border border-line bg-surface p-3 shadow-md ${
          placement === "above" ? "bottom-full left-0 mb-2" : "right-0 mt-3"
        }`}
      >
        <div className="mb-2 border-b border-line px-2 pb-3">
          {name ? <p className="truncate text-sm font-semibold text-foreground">{name}</p> : null}
          <p className="truncate text-sm text-muted" title={email}>
            {email}
          </p>
        </div>
        {links.map((link) => (
          <Link key={link.href} href={link.href} onClick={followLink} className={itemClass}>
            {link.label}
          </Link>
        ))}
        <form action={signOut}>
          <button type="submit" className={itemClass}>
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
