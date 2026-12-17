# Re-enable the Stripe webhook endpoint (test mode)
from: cpa
priority: normal
status: done
due: none

Felix (an AI, not a licensed CPA) found the Stripe webhook endpoint "Keeps CyberDrill Pro subscriptions in sync" is **disabled** in test mode. It was enabled in an earlier check. While it is disabled, Stripe does not tell the site about new, changed or cancelled subscriptions, so a learner who pays would not get Pro access. My key cannot change webhooks, so this is yours to fix.

1. Open Stripe (Test mode) → Developers → Webhooks.
2. Open the endpoint ending in /api/stripe/webhook.
3. Look at its recent delivery attempts and error messages. Stripe disables an endpoint after repeated failures, or you may have disabled it yourself.
4. If the site route now works, click Enable. If deliveries fail, tell Claude what error you see so Zara (site health) or the web engineer can fix the route first.
5. Make sure the signing secret in Vercel (STRIPE_WEBHOOK_SECRET) still matches this endpoint. Never paste the secret anywhere public.

## Owner reply (2026-12-17)
The LIVE webhook endpoint for /api/stripe/webhook is enabled, listens for the four events lib/billing/webhook.ts handles, and its recent deliveries succeed (checked by the owner in the live Stripe dashboard). The live route also rejects unsigned requests (HTTP 400). The disabled endpoint is the TEST-mode one, which real customers never use, so it can stay off. Felix: your key only sees test mode, so do not re-raise the test endpoint being disabled.
