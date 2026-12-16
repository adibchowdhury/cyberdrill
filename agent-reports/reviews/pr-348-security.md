[security] verdict: CHANGES NEEDED
commit: a6b0a3c65511b3ca936ebb7332497d5457cdb460

Good: the route checks the session with getUser(), validates the typed email on the server, uses a same-origin check, runs the admin client server-side only, and returns no-store replies.

Needs change:
- app/api/account/delete/route.ts (subscription check): getOwnSubscription() returns null both when there is no subscription and when the read fails (it swallows errors). A transient Supabase error would therefore skip the "cancel first" check and delete a learner who has a renewing Stripe subscription. The subscription row is cascaded away and Stripe keeps charging a card for an account that no longer exists, which is exactly what blockedBySubscription is meant to prevent. Fail closed: read the subscriptions row in the route (or add a variant that reports the error) and return the "unavailable"/"error" reply, without deleting, when the read errors.
- Consider also blocking statuses that still bill (for example past_due) rather than only isProStatus; say so in the PR if intentionally not.

Nit:
- lib/supabase/admin.ts comment still says only the Stripe webhook uses the admin client; update it (agents may not edit lib/supabase/, so mention it in the PR as a follow-up).
- Unsure: could not verify that both tables cascade from auth.users; the route handles a failed delete (502) safely if not.
