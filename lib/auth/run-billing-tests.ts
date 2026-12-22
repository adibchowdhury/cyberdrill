import { createHmac } from "node:crypto";
import { checkoutBody, checkoutOpenFor, isStripeCheckoutUrl, isStripePortalUrl, parsePlan, portalBody, priceIdFor, sameOrigin } from "../billing/checkout";
import { blockedBySubscription, confirmationMatches, deletionDecision } from "../account/delete";
import { accessEndDate, cancellationAction, cancellationEmail, emailConfig } from "../billing/cancellation";
import { canOpen } from "../access-rules";
import { planDetail } from "../billing/plan";
import { OWNER_ALERTS, isNewAccount, isNewPro, ntfyConfig } from "../notify-owner";
import { isProStatus, shouldReplace, subscriptionIdFromEvent, subscriptionRow, verifyStripeSignature } from "../billing/webhook";

let failed = 0;
let count = 0;
function check(name: string, ok: boolean) {
  count++;
  if (!ok) {
    failed++;
    console.error("failed:", name);
  }
}

check("plans", parsePlan("monthly") === "monthly" && parsePlan("yearly") === "yearly");
check("unknown plans are refused", parsePlan("lifetime") === null && parsePlan(null) === null && parsePlan(undefined) === null);

const env = { STRIPE_PRICE_MONTHLY: "price_M1", STRIPE_PRICE_YEARLY: " price_Y1 " };
check("monthly price from env", priceIdFor("monthly", env) === "price_M1");
check("yearly price is trimmed", priceIdFor("yearly", env) === "price_Y1");
check("missing price is null", priceIdFor("monthly", {}) === null);
check("malformed price is null", priceIdFor("monthly", { STRIPE_PRICE_MONTHLY: "prod_123" }) === null);

const body = checkoutBody({ priceId: "price_M1", userId: "u1", origin: "https://cyberdrill.example" });
check("subscription mode", body.get("mode") === "subscription");
check("price and quantity", body.get("line_items[0][price]") === "price_M1" && body.get("line_items[0][quantity]") === "1");
check("account id is attached", body.get("client_reference_id") === "u1" && body.get("metadata[user_id]") === "u1" && body.get("subscription_data[metadata][user_id]") === "u1");
check("managed payments on", body.get("managed_payments[enabled]") === "true");
check("return urls stay on the site", body.get("success_url") === "https://cyberdrill.example/pricing?checkout=success" && body.get("cancel_url") === "https://cyberdrill.example/pricing?checkout=cancelled");
check("no card or email fields", ![...body.keys()].some((key) => /card|email/i.test(key)));

check("stripe checkout url ok", isStripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_1"));
check("other hosts refused", !isStripeCheckoutUrl("https://evil.example/") && !isStripeCheckoutUrl("https://checkout.stripe.com.evil.example/"));
check("http refused", !isStripeCheckoutUrl("http://checkout.stripe.com/x"));
check("non-strings refused", !isStripeCheckoutUrl(undefined) && !isStripeCheckoutUrl(5) && !isStripeCheckoutUrl("not a url"));

check("same origin ok", sameOrigin("https://a.example", "https://a.example") && sameOrigin(null, "https://a.example"));
check("cross origin refused", !sameOrigin("https://evil.example", "https://a.example"));

// Test-mode checkout on the live site is for the owner's accounts only.
const testers = new Set(["owner"]);
check("live keys open checkout for everyone", checkoutOpenFor({ secretKey: "sk_live_1", vercelEnv: "production", userId: "u1", testers }));
check("test keys in production are owner-only", !checkoutOpenFor({ secretKey: "sk_test_1", vercelEnv: "production", userId: "u1", testers }) && checkoutOpenFor({ secretKey: "sk_test_1", vercelEnv: "production", userId: "owner", testers }));
check("restricted test keys count as test", !checkoutOpenFor({ secretKey: "rk_test_1", vercelEnv: "production", userId: "u1", testers }));
check("previews and local runs stay open", checkoutOpenFor({ secretKey: "sk_test_1", vercelEnv: "preview", userId: "u1", testers }) && checkoutOpenFor({ secretKey: "sk_test_1", vercelEnv: undefined, userId: "u1", testers }));

// Customer portal.
const portal = portalBody({ customerId: "cus_1", origin: "https://cyberdrill.example" });
check("portal returns to the dashboard", portal.get("customer") === "cus_1" && portal.get("return_url") === "https://cyberdrill.example/dashboard");
check("stripe portal url ok", isStripePortalUrl("https://billing.stripe.com/p/session/test_1"));
check("other portal hosts refused", !isStripePortalUrl("https://billing.stripe.com.evil.example/") && !isStripePortalUrl("http://billing.stripe.com/x") && !isStripePortalUrl(null));

// Webhook signatures.
const secret = "whsec_test";
const payload = JSON.stringify({ id: "evt_1", type: "customer.subscription.updated" });
const sign = (t: number, body = payload, key = secret) => createHmac("sha256", key).update(`${t}.${body}`).digest("hex");
const now = 1_800_000_000;
check("valid signature", verifyStripeSignature(payload, `t=${now},v1=${sign(now)}`, secret, now));
check("one of several v1 signatures may match", verifyStripeSignature(payload, `t=${now},v1=deadbeef,v1=${sign(now)},v0=x`, secret, now));
check("wrong secret refused", !verifyStripeSignature(payload, `t=${now},v1=${sign(now, payload, "whsec_other")}`, secret, now));
check("changed body refused", !verifyStripeSignature(payload + " ", `t=${now},v1=${sign(now)}`, secret, now));
check("old signature refused", !verifyStripeSignature(payload, `t=${now - 301},v1=${sign(now - 301)}`, secret, now));
check("missing or malformed header refused", !verifyStripeSignature(payload, null, secret, now) && !verifyStripeSignature(payload, "garbage", secret, now) && !verifyStripeSignature(payload, `v1=${sign(now)}`, secret, now));
check("empty secret refused", !verifyStripeSignature(payload, `t=${now},v1=${sign(now, payload, "")}`, "", now));

// Which subscription an event is about.
check("subscription events", subscriptionIdFromEvent({ type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } }) === "sub_1");
check("checkout completion", subscriptionIdFromEvent({ type: "checkout.session.completed", data: { object: { mode: "subscription", subscription: "sub_2" } } }) === "sub_2");
check("one-off checkout ignored", subscriptionIdFromEvent({ type: "checkout.session.completed", data: { object: { mode: "payment", subscription: null } } }) === null);
check("other events ignored", subscriptionIdFromEvent({ type: "invoice.paid", data: { object: { id: "in_1" } } }) === null && subscriptionIdFromEvent(null) === null);

// Subscription rows.
const user = "7d38cfb0-0000-4000-8000-000000000001";
const at = new Date("2026-12-16T00:00:00Z");
const sub = { id: "sub_1", customer: "cus_1", status: "active", cancel_at_period_end: false, metadata: { user_id: user }, items: { data: [{ price: { id: "price_M1" }, current_period_end: 1_800_000_000 }] } };
const row = subscriptionRow(sub, at);
check("row from a subscription", row?.user_id === user && row.stripe_customer_id === "cus_1" && row.stripe_subscription_id === "sub_1" && row.status === "active" && row.price_id === "price_M1");
check("period end from the item (new API versions)", row?.current_period_end === new Date(1_800_000_000_000).toISOString());
check("period end from the subscription (older API versions)", subscriptionRow({ ...sub, current_period_end: 1_700_000_000 }, at)?.current_period_end === new Date(1_700_000_000_000).toISOString());
check("expanded customer object", subscriptionRow({ ...sub, customer: { id: "cus_9" } }, at)?.stripe_customer_id === "cus_9");
check("no account id, no row", subscriptionRow({ ...sub, metadata: {} }, at) === null && subscriptionRow({ ...sub, metadata: { user_id: "not-a-uuid" } }, at) === null);

// Pro statuses and replacing rows.
check("pro statuses", isProStatus("active") && isProStatus("trialing") && isProStatus("past_due"));
check("not pro", !isProStatus("canceled") && !isProStatus("unpaid") && !isProStatus("incomplete") && !isProStatus("incomplete_expired") && !isProStatus(undefined));
const active = { stripe_subscription_id: "sub_1", status: "active" };
check("first row is written", shouldReplace(null, row!));
check("same subscription always updates", shouldReplace(active, { ...row!, status: "canceled" }));
check("a cancelled stray subscription does not end Pro", !shouldReplace(active, { ...row!, stripe_subscription_id: "sub_2", status: "canceled" }));
check("a new active subscription replaces an ended one", shouldReplace({ stripe_subscription_id: "sub_1", status: "canceled" }, { ...row!, stripe_subscription_id: "sub_2", status: "active" }));

check("no subscription does not block deleting", !blockedBySubscription(null));
check("a renewing subscription blocks deleting", blockedBySubscription({ pro: true, cancelAtPeriodEnd: false }));
check("a cancelled-at-period-end subscription does not block", !blockedBySubscription({ pro: true, cancelAtPeriodEnd: true }));
check("an ended subscription does not block", !blockedBySubscription({ pro: false, cancelAtPeriodEnd: false }));
check("an unreadable subscription stops deleting (fails closed)", deletionDecision({ ok: false }) === "unavailable");
check("a readable renewing subscription blocks", deletionDecision({ ok: true, subscription: { pro: true, cancelAtPeriodEnd: false } }) === "subscription");
check("a readable missing subscription proceeds", deletionDecision({ ok: true, subscription: null }) === "proceed");
check("typed email matches ignoring case and spaces", confirmationMatches("  Ada@Example.com ", "ada@example.com"));
check("a different email does not match", !confirmationMatches("bob@example.com", "ada@example.com"));
check("empty or non-string confirmation does not match", !confirmationMatches("", "") && !confirmationMatches(42, "a@b.c") && !confirmationMatches("a@b.c", null));

// Account states: what each kind of learner can open and what the plan card says.
const acct = (status: string, extra: { cancelAtPeriodEnd?: boolean; currentPeriodEnd?: string | null } = {}) => ({
  status,
  pro: isProStatus(status),
  cancelAtPeriodEnd: extra.cancelAtPeriodEnd ?? false,
  currentPeriodEnd: extra.currentPeriodEnd === undefined ? "2027-01-15T12:00:00.000Z" : extra.currentPeriodEnd,
});
const viewerFor = (s: ReturnType<typeof acct> | null) => ({ signedIn: true, pro: s?.pro === true });
const opensPro = (s: ReturnType<typeof acct> | null) => canOpen(viewerFor(s), "pro");
check("free account: phase 1 only", !opensPro(null) && canOpen(viewerFor(null), "free"));
check("active subscription opens Pro", opensPro(acct("active")));
check("trialing subscription opens Pro", opensPro(acct("trialing")));
check("past-due subscription keeps Pro while the card is retried", opensPro(acct("past_due")));
check("cancelled but paid-up subscription keeps Pro until the period ends", opensPro(acct("active", { cancelAtPeriodEnd: true })));
check("ended subscription returns to free", !opensPro(acct("canceled")) && canOpen(viewerFor(acct("canceled")), "free"));
check("unpaid and incomplete subscriptions do not open Pro", !opensPro(acct("unpaid")) && !opensPro(acct("incomplete")));
check("plan card: free", planDetail(false, null).startsWith("Phase 1 of every path is free"));
check("plan card: renewal date", planDetail(true, acct("active")) === "Renews automatically on January 15, 2027.");
check("plan card: renewal without a date", planDetail(true, acct("active", { currentPeriodEnd: null })) === "Renews automatically until you cancel.");
check("plan card: cancelled shows the end date", planDetail(true, acct("active", { cancelAtPeriodEnd: true })).startsWith("Cancelled. Pro stays on until January 15, 2027"));
check("plan card: cancelled without a date", planDetail(true, acct("active", { cancelAtPeriodEnd: true, currentPeriodEnd: null })).startsWith("Cancelled. Pro stays on until the end"));
check("plan card: failed payment asks to update the card", planDetail(true, acct("past_due")).includes("Update your card"));
check("plan card: ended subscription reads as free", planDetail(false, acct("canceled")).startsWith("Phase 1 of every path is free"));
check("plan card: allow-listed account", planDetail(true, null) === "Pro access is turned on for this account.");
check("plan card: bad date is ignored", planDetail(true, acct("active", { currentPeriodEnd: "nonsense" })) === "Renews automatically until you cancel.");

const live = { status: "active", cancel_at_period_end: false };
const ending = { status: "active", cancel_at_period_end: true };
check("cancel: first cancellation is claimed", cancellationAction(ending, null) === "claim");
check("cancel: ended subscription is claimed", cancellationAction({ status: "canceled", cancel_at_period_end: false }, null) === "claim");
check("cancel: sent once, later events do nothing", cancellationAction(ending, "2026-12-17T00:00:00Z") === "none");
check("cancel: ending after the period end does not send again", cancellationAction({ status: "canceled", cancel_at_period_end: false }, "2026-12-17T00:00:00Z") === "none");
check("cancel: live subscription sends nothing", cancellationAction(live, null) === "none");
check("cancel: keeping Pro clears the mark", cancellationAction(live, "2026-12-17T00:00:00Z") === "clear");
check("cancel: date is formatted", accessEndDate("2027-01-05T10:00:00Z") === "January 5, 2027");
check("cancel: bad date is ignored", accessEndDate("nonsense") === null && accessEndDate(null) === null);
const mail = cancellationEmail({ status: "active", current_period_end: "2099-01-05T10:00:00Z" });
check("cancel: email names the end date", mail.text.includes("January 5, 2099") && mail.text.includes("itlabs.support@gmail.com"));
check("cancel: email has no marketing links", !/https?:\/\//.test(mail.text));
check("cancel: ended email says so", cancellationEmail({ status: "canceled", current_period_end: "2020-01-05T10:00:00Z" }).text.includes("has ended"));
check("email is off without settings", emailConfig({}) === null && emailConfig({ RESEND_API_KEY: "k" }) === null && emailConfig({ EMAIL_FROM: "a@b.c" }) === null);
check("email is on with both", emailConfig({ RESEND_API_KEY: " k ", EMAIL_FROM: "HackLynx <a@b.c>" })?.apiKey === "k");
check("email refuses header injection", emailConfig({ RESEND_API_KEY: "k", EMAIL_FROM: "a@b.c\nBcc: x@y.z" }) === null);

const alertNow = Date.parse("2026-12-22T12:00:00Z");
const fresh = { created_at: "2026-12-22T11:59:58Z", identities: [{}] };
check("alert: a new account counts", isNewAccount(fresh, alertNow));
check("alert: an email that already has an account does not", !isNewAccount({ ...fresh, identities: [] }, alertNow) && !isNewAccount(null, alertNow));
check("alert: resending the confirmation does not", !isNewAccount({ ...fresh, created_at: "2026-12-22T11:50:00Z" }, alertNow));
const stored = (status: string, id = "sub_1") => ({ stripe_subscription_id: id, status });
check("alert: first Pro subscription counts", isNewPro(null, stored("active")) && isNewPro(stored("incomplete"), stored("active")));
check("alert: coming back to Pro counts", isNewPro(stored("canceled"), stored("active", "sub_2")));
check("alert: renewals and changes do not", !isNewPro(stored("active"), stored("active")) && !isNewPro(stored("past_due"), stored("active")));
check("alert: unpaid or ended does not", !isNewPro(null, stored("incomplete")) && !isNewPro(stored("active"), stored("canceled")));
check("alerts are off without a topic", ntfyConfig({}) === null && ntfyConfig({ NTFY_TOPIC: " " }) === null);
check("alerts refuse a short or unsafe topic", ntfyConfig({ NTFY_TOPIC: "hacklynx" }) === null && ntfyConfig({ NTFY_TOPIC: "../abcdefghijklmnopqrst" }) === null);
check("alerts are on with a topic", ntfyConfig({ NTFY_TOPIC: " abcdefghijklmnop1234 " })?.url === "https://ntfy.sh/abcdefghijklmnop1234");
check("alert text is plain ASCII for the header", Object.values(OWNER_ALERTS).every((alert) => /^[ -~]+$/.test(alert.title)));

if (failed) process.exit(1);
console.log(`billing: ${count} cases passed`);
