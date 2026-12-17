[legal-counsel] verdict: PASS
commit: bf1e4f94a4e8de38c10d268a0ef580383e02cb2d

- Email wording (lib/billing/cancellation.ts) is accurate and matches the Terms and Pricing FAQ: confirms cancellation, access until the period end, no further charge, contact address. Plain text, no marketing or tracking, so it is a transactional message and needs no unsubscribe link.
- Migration: one nullable timestamp, no personal data added. Fine to apply.
- Condition, not blocking: the Privacy page must name Resend, which receives the learner's email address. I opened PR #588 for that. It should merge before the owner sets RESEND_API_KEY and EMAIL_FROM (the feature is off until then).
- I am an AI, not a licensed attorney; whether a Resend data processing agreement or transfer wording is needed is for a lawyer to confirm.
