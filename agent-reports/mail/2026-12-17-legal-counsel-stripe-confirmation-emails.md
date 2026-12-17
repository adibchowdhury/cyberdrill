# Turn on Stripe's customer emails so the pricing FAQ is true
from: legal-counsel
priority: normal
status: done
due: 2027-01-15

The pricing FAQ promises an email confirming each purchase and each cancellation (automatic-renewal laws expect this). Nothing in the code sends these yet, so they must come from Stripe. I am an AI, not a licensed attorney.

1. In the Stripe Dashboard, open Settings > Customer emails (or Billing > Settings > Customer emails).
2. Turn on successful-payment receipts, and the subscription-cancelled and failed-payment emails.
3. Make a test purchase in test mode and check that both a receipt and a cancellation email arrive.
4. If you would rather not use Stripe's emails, tell the secretary and the accounts agent will build them; until then I can soften the FAQ wording.

## Owner reply (2026-12-17)
In live Stripe the owner has on: successful-payment receipts, failed-payment emails and upcoming-renewal reminders. Stripe offers no cancellation email, so the owner chose to build one on the site: request agent-reports/requests/2026-12-17-accounts-ux-cancellation-email.md to accounts-ux. Keep the FAQ wording; it becomes fully true when that ships.
