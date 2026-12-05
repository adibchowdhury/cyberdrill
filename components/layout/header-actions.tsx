import Link from "next/link";
import { connection } from "next/server";
import { AccountMenu } from "@/components/account-menu";
import { createClient } from "@/lib/supabase/server";

const signInClass =
  "inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors";

const getStartedClass =
  "inline-flex h-9 items-center justify-center rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors";

function SignedOutActions({ placement }: { placement: "bar" | "menu" }) {
  const stacked = placement === "menu";
  return (
    <div className={stacked ? "flex flex-col gap-2" : "flex items-center gap-1"}>
      <Link href="/login" className={`${signInClass} ${stacked ? "justify-start" : ""}`}>
        Sign In
      </Link>
      <Link href="/signup" className={`${getStartedClass} ${stacked ? "w-full" : ""}`}>
        Get Started
      </Link>
    </div>
  );
}

export function HeaderActionsFallback({ placement = "bar" }: { placement?: "bar" | "menu" }) {
  return <SignedOutActions placement={placement} />;
}

export async function HeaderActions({ placement = "bar" }: { placement?: "bar" | "menu" }) {
  await connection();

  let email: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    email = data?.claims.email ?? null;
  } catch {
    email = null;
  }

  if (email) return <AccountMenu placement={placement} />;
  return <SignedOutActions placement={placement} />;
}
