[security] verdict: PASS
commit: 01dd1e7d7ba775c6eaea9bffa6c72cd4c68a2154

Owner pull request (not an agent branch), reviewed in full because it adds payment routes, an admin Supabase client and a migration. No blocking findings.

- `app/api/stripe/webhook/route.ts`, `lib/billing/webhook.ts`: signature is HMAC-SHA256 over `t.payload`, constant-time compare, 300 s tolerance, raw body read before parsing. The route re-reads the subscription from Stripe (id checked against `^sub_[A-Za-z0-9]+$` before use in the URL), so a replayed or reordered event cannot set a stale status. The account id is only trusted from Stripe-held metadata and must be a UUID. Error replies leak nothing.
- `checkout` and `portal` routes: sign-in checked with `getClaims()` before anything else; plan is whitelisted; price ids come from env and are pattern-checked; Origin header must match the Host-derived origin; returned URLs must be `https://checkout.stripe.com` or `https://billing.stripe.com` before the client navigates to them. The portal customer id comes from the caller's own row (row level security), so one learner cannot open another's portal. Test-key checkout on production is limited to owner accounts.
- `supabase/migrations/...subscriptions.sql`: RLS on, select-own policy only, no write policy, so the public API cannot grant Pro. Writes only via the secret key in the webhook.
- `lib/access.ts`: fails closed (read error means free). Env allow-list still works.
- `lib/supabase/admin.ts`: uses `SUPABASE_SECRET_KEY` (no `NEXT_PUBLIC_` prefix), imported only by the webhook route. Pricing page notice is looked up from a fixed map, no raw HTML.
- No secrets in the diff.

Nits (not blocking): add `import "server-only";` to `lib/supabase/admin.ts` so an accidental client import fails the build. The risky files (`lib/access*.ts`, `package.json`, migration, payments) mean the secretary merges this one.
