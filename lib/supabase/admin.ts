import { createClient } from "@supabase/supabase-js";

/**
 * Supabase with the project's secret key: bypasses row level security. Only
 * the Stripe webhook uses it, to write subscription rows. Import it only from
 * route handlers, never from code that runs in the browser.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
