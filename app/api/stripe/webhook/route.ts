import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancellationAction, cancellationEmail, emailConfig, sendEmail } from "@/lib/billing/cancellation";
import { shouldReplace, subscriptionIdFromEvent, subscriptionRow, verifyStripeSignature } from "@/lib/billing/webhook";
import { isNewPro, notifyOwner } from "@/lib/notify-owner";

function text(body: string, status: number) {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
}

/**
 * Stripe calls this for subscription events. The event only says which
 * subscription changed: the route then reads that subscription from Stripe
 * itself, so events that arrive late or out of order cannot leave a stale
 * status behind, and writes it to the learner's row in Supabase.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const apiKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret || !apiKey) return text("Webhook not configured", 503);

  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret, Math.floor(Date.now() / 1000))) {
    return text("Invalid signature", 400);
  }

  let event: unknown;
  try {
    event = JSON.parse(payload);
  } catch {
    return text("Invalid payload", 400);
  }

  const subscriptionId = subscriptionIdFromEvent(event);
  if (!subscriptionId || !/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) return text("Ignored", 200);

  try {
    const response = await fetch(`https://api.stripe.com/v1/subscriptions/${subscriptionId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!response.ok) return text("Could not read the subscription", 502);
    const row = subscriptionRow(await response.json(), new Date());
    if (!row) return text("Ignored: no HackLynx account on this subscription", 200);

    const supabase = createAdminClient();
    const { data: existing, error: readError } = await supabase
      .from("subscriptions")
      .select("stripe_subscription_id, status, cancellation_notified_at")
      .eq("user_id", row.user_id)
      .maybeSingle();
    if (readError) return text("Could not read the account", 500);
    if (!shouldReplace(existing, row)) return text("Kept the current subscription", 200);

    const { error } = await supabase.from("subscriptions").upsert(row, { onConflict: "user_id" });
    if (error) return text("Could not save the subscription", 500);
    if (isNewPro(existing, row)) after(() => notifyOwner("pro"));

    // Confirm a cancellation by email, once. Claiming the row first means two
    // events arriving together cannot both send; a failed send releases it so
    // Stripe's retry tries again.
    const action = cancellationAction(row, existing?.stripe_subscription_id === row.stripe_subscription_id ? existing.cancellation_notified_at : null);
    if (action === "clear") {
      await supabase.from("subscriptions").update({ cancellation_notified_at: null }).eq("user_id", row.user_id);
    } else if (action === "claim") {
      const config = emailConfig(process.env);
      if (config) {
        const { data: claimed } = await supabase
          .from("subscriptions")
          .update({ cancellation_notified_at: new Date().toISOString() })
          .eq("user_id", row.user_id)
          .is("cancellation_notified_at", null)
          .select("user_id");
        if (claimed?.length) {
          const { data: user } = await supabase.auth.admin.getUserById(row.user_id);
          const to = user?.user?.email;
          const sent = to ? await sendEmail(config, to, cancellationEmail(row)) : false;
          if (!sent) {
            await supabase.from("subscriptions").update({ cancellation_notified_at: null }).eq("user_id", row.user_id);
            return text("Could not send the cancellation email", 500);
          }
        }
      }
    }
    return text("Saved", 200);
  } catch {
    // Stripe retries failed deliveries, so a temporary error here is not lost.
    return text("Temporary error", 500);
  }
}
