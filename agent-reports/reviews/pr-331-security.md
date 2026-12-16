[security] verdict: PASS
commit: 78ea43fdccb3931eac3dcea2eff5ca2df3847f81

Checked app/api/stripe/checkout/route.ts, lib/billing/checkout.ts, pricing page, subscribe-buttons:
- Route checks Origin against Host (403), requires a verified session via getClaims (401), allowlists plan (monthly/yearly) and price ids from env (pattern-checked), only returns a URL whose host is exactly https://checkout.stripe.com, has a 15s timeout, Cache-Control no-store. Secret key read from env only, never sent to the client. Card details never reach the site. No raw errors leaked.
- Pricing notice uses an Object.hasOwn allowlist, so ?checkout= cannot inject text or hit __proto__. Login redirect uses a fixed next=/pricing.
- Nits (not blocking): return URLs use the Origin header when present (it must match Host, so fine behind Vercel); no check that the learner is already Pro (a duplicate subscription is possible); no rate limit.
- Note for merger: changes package.json (scripts only, no new dependency) and payments code, so this is a secretary-merge PR. The webhook that grants Pro is not in this PR, so nothing here changes access.
