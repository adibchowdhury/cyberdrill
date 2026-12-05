import Link from "next/link";
import { connection } from "next/server";
import { Flame } from "lucide-react";
import { AccountDropdown } from "@/components/layout/account-dropdown";
import { BrandLink } from "@/components/layout/brand-link";
import { createClient } from "@/lib/supabase/server";
import { getPathProgress } from "@/lib/path/progress";

const barClass = "flex h-full w-full items-center gap-4 px-5 min-[760px]:px-8";

export function PathHeaderFallback() {
  return (
    <div className={barClass}>
      <BrandLink href="/" />
      <div className="ml-auto h-9 w-28" aria-hidden="true" />
    </div>
  );
}

export async function PathHeader() {
  await connection();
  let email: string | null = null;

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    email = data?.claims.email ?? null;
  } catch {
    email = null;
  }

  const { streakDays } = getPathProgress();

  return (
    <div className={barClass}>
      <BrandLink href="/" />
      <div className="ml-auto flex items-center gap-4">
        <p className="flex items-center gap-1.5 text-sm text-foreground">
          <Flame className="h-4 w-4 text-flame" aria-hidden="true" />
          <span>
            {streakDays} {streakDays === 1 ? "day" : "days"}
          </span>
        </p>
        {email ? (
          <AccountDropdown email={email} />
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              Get Started
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
