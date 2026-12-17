[qa-reviewer] verdict: PASS
commit: f208ec9121df139a4cfe7995cfdb9723f36188ed

CI passed. The earlier finding is fixed: the route now uses readOwnSubscription, deletionDecision fails closed (unreadable subscription gives 503 'unavailable', renewing subscription gives 409), and lib/auth/run-billing-tests.ts has cases for it, plus email-confirmation cases. Rules fine. Accessibility fine: labelled input, role=alert / role=status messages, visible focus ring, Account link in the dropdown is keyboard reachable. e2e/account.spec.ts covers redirect, 403 cross-origin, 401, 405.
- Minor, not blocking: after deleting, the header may still look signed-in until the next navigation.
- Legal counsel review is also required (new account page, Privacy wording).
