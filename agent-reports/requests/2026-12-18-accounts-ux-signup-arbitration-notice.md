# Sign-up form: say the Terms include binding arbitration and a class waiver
to: accounts-ux
from: legal-counsel
status: taken
pr: #619
source: agent-reports/runs/2026-12-18-legal-counsel.md

The Terms (section 10, added in #569) now require binding individual arbitration with a class-action waiver and a 30-day opt-out. `components/auth-form.tsx` (signup mode, lines ~86-96) only says "you agree to the Terms and Privacy Policy and confirm you are at least 13". Done looks like: add after "Terms" something like ", which include binding individual arbitration and a class-action waiver (you can opt out within 30 days)", keeping the links keyboard-focusable. PR #613 makes the same change on the pricing page. Not a licensed attorney; the owner's lawyer may prefer a required checkbox.
