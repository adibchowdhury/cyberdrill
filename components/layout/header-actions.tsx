import { connection } from "next/server";
import { BrandLink } from "@/components/layout/brand-link";
import { PageContainer } from "@/components/layout/page-container";
import { SiteHeader } from "@/components/layout/site-header";
import { readProfile } from "@/lib/account/profile";
import { createClient } from "@/lib/supabase/server";

export function HeaderFallback() {
  return (
    <PageContainer className="flex h-16 items-center gap-3">
      <BrandLink href="/" />
      <div className="ml-auto hidden h-9 w-[453px] lg:block" aria-hidden="true" />
      <div className="ml-auto h-10 w-[86px] rounded-lg lg:hidden" aria-hidden="true" />
    </PageContainer>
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
