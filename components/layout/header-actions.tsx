import { connection } from "next/server";
import { BrandLink } from "@/components/layout/brand-link";
import { SiteHeader } from "@/components/layout/site-header";
import { createClient } from "@/lib/supabase/server";

const barClass = "mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8";

export function HeaderFallback() {
  return (
    <div className={barClass}>
      <BrandLink href="/" />
      <div className="ml-auto hidden h-9 w-[443px] lg:block" aria-hidden="true" />
      <div className="ml-auto h-10 w-[86px] rounded-lg lg:hidden" aria-hidden="true" />
    </div>
  );
}

export async function HeaderSession() {
  await connection();

  let email: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    email = data?.claims.email ?? null;
  } catch {
    email = null;
  }

  return <SiteHeader email={email} />;
}
