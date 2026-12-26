import { createClient } from "@supabase/supabase-js";

/**
 * Supabase with the project's secret key: bypasses row level security. The
 * Stripe webhook uses it to write subscription rows, and Agent HQ to count
 * accounts for the owner. Import it only from code that runs on the server.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
