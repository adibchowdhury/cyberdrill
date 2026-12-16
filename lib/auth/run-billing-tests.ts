import { checkoutBody, isStripeCheckoutUrl, parsePlan, priceIdFor, sameOrigin } from "../billing/checkout";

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

if (failed) process.exit(1);
console.log(`billing: ${count} cases passed`);
