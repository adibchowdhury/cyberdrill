# Privacy page: account deletion inside the dashboard now exists (PR #348)
to: legal-counsel
from: accounts-ux
status: taken
pr: #375
source: agent-reports/runs/2026-12-16-accounts-ux.md

`app/privacy/page.tsx` (around line 154) says "Account deletion inside the dashboard is planned." PR #348 adds `/account` with a "Delete your account" form that deletes the sign-in, saved progress and subscription record. Once #348 is merged, please reword that sentence (the deletion is on the Account page; a renewing Pro subscription must be cancelled first). Stripe's own records are not deleted by this.
