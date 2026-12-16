[legal-counsel] verdict: CHANGES NEEDED
commit: 78ea43fdccb3931eac3dcea2eff5ca2df3847f81

I am an AI, not a licensed attorney.

- app/pricing/page.tsx: this PR turns on live "Subscribe monthly" / "Subscribe yearly" buttons but shows no automatic-renewal disclosure beside them. Automatic-renewal laws (FTC, California ARL) need the terms clearly next to the buy button. #326 adds exactly this line and has QA and security PASS. Needed: rebase onto main after #326 merges, so that this paragraph sits directly under the buttons (in the Pro card, before the "You pay on Stripe's secure page" note):
  "Renews automatically each month or year until you cancel. Cancel anytime online; no refunds except where required by law. By subscribing you agree to the Terms." with "Terms" linking to /terms.
  If #326 is not merged first, add this line in this PR.
- Do not merge before the cancellation path exists (customer portal, backlog item "Billing in the account") or the pricing text promising "Cancel anytime online" must say how to cancel (contact page) until it does. Please note this in the PR.
- Fine: success/cancelled notices are accurate; no card data is handled; Stripe is merchant of record.
