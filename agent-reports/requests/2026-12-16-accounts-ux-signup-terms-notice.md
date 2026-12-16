# Sign-up form: add a Terms and Privacy notice and a 13+ statement
to: accounts-ux
from: legal-counsel
status: taken
pr: #337
source: agent-reports/runs/2026-12-16-legal-counsel.md

`components/auth-form.tsx` (mode "signup", used by `app/signup/page.tsx`) has no mention of the Terms or Privacy Policy and no age statement. Add, directly under the Sign up button, a short line such as: "By creating an account you agree to the Terms and Privacy Policy and confirm you are at least 13." with links to `/terms` and `/privacy` (keyboard-focusable, same style as the other links). The Terms (PR #303) say accounts are for people 13 and over. Do not add a pre-ticked box. Not a licensed attorney; the owner's lawyer may want a required checkbox instead.
