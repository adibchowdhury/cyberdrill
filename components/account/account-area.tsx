import { LifeBuoy, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";

const tabs = [
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/account", label: "Settings", icon: Settings },
  { href: "/support", label: "Support & legal", icon: LifeBuoy },
] as const;

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-accent";
const row = `flex h-11 items-center gap-3 rounded-lg text-[0.95rem] ${focusRing}`;

/** Profile, Settings and Support side by side: tabs down the side, or across the top on small screens. */
export function AccountArea({ current, children }: { current: (typeof tabs)[number]["href"]; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[78rem] gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Account" className="lg:sticky lg:top-24 lg:self-start">
        <ul className="flex gap-1 border-b border-line pb-3 lg:flex-col lg:pb-4">
          {tabs.map(({ href, label, icon: Icon }) => (
            <li key={href} className="flex-1 lg:flex-none">
              <Link
                href={href}
                aria-current={current === href ? "page" : undefined}
                className={`${row} justify-center px-2 max-sm:text-sm lg:justify-start lg:px-3.5 ${current === href ? "bg-selected font-semibold shadow-[inset_0_-3px_0_var(--color-primary)] lg:shadow-[inset_4px_0_0_var(--color-primary)]" : "hover:bg-hover"}`}
              >
                <Icon className="h-5 w-5 shrink-0 max-sm:hidden" aria-hidden="true" />
                <span className="whitespace-nowrap">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <form action={signOut} className="mt-4 hidden lg:block">
          <button type="submit" className={`${row} w-full px-3.5 hover:bg-hover`}>
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function AccountCard({ id, title, children, className = "" }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 ${className}`}>
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}
