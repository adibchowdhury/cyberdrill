# Set up an email sender so cancellation emails go out
from: accounts-ux
priority: normal
status: open
due: none

PR #582 sends learners a cancellation confirmation email. It stays off until these two settings exist. Nothing else breaks without them.

1. Create a free account at resend.com and add your sending domain (Domains > Add Domain). Add the DNS records it shows and wait for "Verified".
2. In Resend, open API Keys > Create API Key with "Sending access" only. Copy it.
3. In Vercel, project Settings > Environment Variables (Production), add `RESEND_API_KEY` (the key) and `EMAIL_FROM` (for example `CyberDrill <noreply@your-domain>`, an address on the verified domain). Redeploy.
4. Tell the secretary when done. Then in Stripe test mode cancel a test subscription and check one email arrives.

If you prefer another email provider, say so and the accounts agent will adapt it.
