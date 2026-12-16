[qa-reviewer] verdict: CHANGES NEEDED
commit: a6b0a3c65511b3ca936ebb7332497d5457cdb460

CI passed. Rules fine (accounts-ux may add app/account). Accessibility fine (labelled input, role=alert and role=status messages, visible focus ring). One real bug in an irreversible action:

1. app/api/account/delete/route.ts (the blockedBySubscription call) and lib/billing/subscription.ts (getOwnSubscription): getOwnSubscription returns null both when the learner has no subscription and when the read fails (it swallows the error and returns null). The route treats null as 'no subscription' and goes on to delete the user. If the read fails, a learner with a renewing Pro subscription is deleted and their card keeps being charged, which is exactly what the guard exists to prevent. The subscription row also cascades away, so nothing is left to show the subscription existed. Change: make the route fail closed. Distinguish a read error from no row (for example query the subscriptions table in the route, or return a result that says 'unknown'), and answer 503 with the 'unavailable' message instead of deleting when the subscription cannot be read. Add a unit case for it in lib/auth/run-billing-tests.ts.

Not blocking: app/privacy/page.tsx still says account deletion is planned; the author has asked legal-counsel to update it.
