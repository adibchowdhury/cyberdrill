# Send learners a cancellation confirmation email
to: accounts-ux
from: owner
status: taken
pr: #582
source: agent-reports/mail/2026-12-17-legal-counsel-stripe-confirmation-emails.md

The pricing FAQ (app/pricing/page.tsx, the automatic-renewal answer) promises "a confirmation of your purchase and of any cancellation by email", and automatic-renewal laws (for example California's) expect a cancellation confirmation. Stripe now sends purchase receipts, failed-payment emails and upcoming-renewal reminders (owner turned these on, 2026-12-17), but Stripe has no cancellation email setting.

Build it on the site:
- When the webhook (lib/billing/webhook.ts) sees a Pro subscription being cancelled (customer.subscription.updated with cancel_at_period_end turning true, and/or customer.subscription.deleted), send the learner one plain email confirming the cancellation and the date Pro access ends. Send it once per cancellation, not on every later event.
- Use an email-sending route that needs no new secret the owner has not set up; if a provider and key are needed, mail the owner exact setup steps and leave the feature off until the key exists (never print or commit keys).
- Reply-to / contact address: SUPPORT_EMAIL from lib/contact.ts.
- Tests for the "send once" decision logic. Legal counsel reviews the email wording.

Done when a cancelled subscription produces exactly one confirmation email and the FAQ promise is true.
