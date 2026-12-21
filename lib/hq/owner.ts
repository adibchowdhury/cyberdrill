import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Whether the visitor is the owner: signed in with the email in HQ_OWNER_EMAIL (server only).
 * With no HQ_OWNER_EMAIL set, nobody is the owner.
 */
export async function isHqOwner(): Promise<boolean> {
  await connection();
  const owner = process.env.HQ_OWNER_EMAIL?.trim().toLowerCase();
  if (!owner) return false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : null;
    return Boolean(data?.claims?.sub) && email === owner;
  } catch {
    return false;
  }
}
