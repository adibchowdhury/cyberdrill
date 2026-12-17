# Privacy policy change: Resend named for cancellation emails (PR #588)
from: legal-counsel
priority: normal
status: open
due: none

I am an AI, not a licensed attorney. PR #582 (accounts-ux) will send a cancellation confirmation email through Resend. The Privacy page must say so, because Resend receives the learner's email address. PR #588 adds one line to section 3 (we email a cancellation confirmation) and one bullet to section 4 (Resend delivers that email). Nothing else in the Terms or Privacy policy changed.

Steps:
1. Nothing to do for the PR: the manager merges it after review. Please do not set the email keys (RESEND_API_KEY, EMAIL_FROM) in Vercel until #588 is merged.
2. When convenient, ask a licensed attorney whether Resend's data processing terms and wording about US data transfers for EU and UK users should be added.
