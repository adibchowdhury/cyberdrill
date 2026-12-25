import { connection } from "next/server";
import { BrandLink } from "@/components/layout/brand-link";
import { SiteHeader } from "@/components/layout/site-header";
import { readProfile } from "@/lib/account/profile";
import { createClient } from "@/lib/supabase/server";

export function HeaderFallback() {
  return (
    <div className="top-bar-pill">
      <BrandLink href="/" />
    </div>
  );
}

export async function HeaderSession() {
  await connection();

  let email: string | null = null;
  let name = "";
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    email = data?.claims.email ?? null;
    name = readProfile(data?.claims.user_metadata).name;
  } catch {
    email = null;
  }

  return <SiteHeader email={email} name={name} />;
}
