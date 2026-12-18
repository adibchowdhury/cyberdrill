[security] verdict: PASS
commit: bf1e4f94a4e8de38c10d268a0ef580383e02cb2d

Migration review (read the whole diff, 4 files):
- supabase/migrations/20261217220000_subscription_cancellation_notice.sql: one nullable timestamptz column, additive. The table keeps its existing select-own policy only, so learners cannot write the column through the public API; only the webhook (secret key) sets it. The column is readable by the owner of the row, which is harmless.
- app/api/stripe/webhook/route.ts: signature check and subscription read from Stripe still come first. The claim update uses is(null) so two events cannot both send; a failed send releases the claim and returns 500 so Stripe retries (shouldReplace returns true for the same subscription, so the retry reaches the email step).
- lib/billing/cancellation.ts: email goes only to the account's own address from auth admin, plain text, no user-controlled content; EMAIL_FROM is checked for CR/LF; API key read from env only, never logged; fetch has a timeout.
- Tests cover the action logic and header injection.
Non-blocking: if RESEND settings are absent the cancellation is never marked, so it will be emailed after the settings are added on the next subscription event; acceptable.
