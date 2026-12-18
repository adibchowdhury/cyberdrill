import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/billing/checkout";
import { confirmationMatches, deletionDecision } from "@/lib/account/delete";
import { readOwnSubscription } from "@/lib/billing/subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function reply(body: { ok: true } | { error: string }, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Deletes the signed-in learner's account. Their saved progress and
 * subscription record are removed with it (both tables cascade from the
 * account). The learner must type their email, and must cancel a renewing
 * subscription first.
 */
export async function POST(request: Request) {
  const host = request.headers.get("host");
  const claimed = request.headers.get("origin");
  if (claimed !== null && (!host || !sameOrigin(claimed, `${new URL(claimed).protocol}//${host}`))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  let userId: string | undefined;
  let email: string | undefined;
  try {
    supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id;
    email = data.user?.email ?? undefined;
  } catch {
    return reply({ error: "signin" }, 401);
  }
  if (!userId || !email) return reply({ error: "signin" }, 401);

  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  if (!confirmationMatches(body?.confirm, email)) return reply({ error: "confirm" }, 400);

  const decision = deletionDecision(await readOwnSubscription(userId));
  if (decision === "unavailable") return reply({ error: "unavailable" }, 503);
  if (decision === "subscription") return reply({ error: "subscription" }, 409);

  try {
    const { error } = await createAdminClient().auth.admin.deleteUser(userId);
    if (error) return reply({ error: "error" }, 502);
  } catch {
    return reply({ error: "unavailable" }, 503);
  }

  await supabase.auth.signOut().catch(() => undefined);
  return reply({ ok: true });
}
