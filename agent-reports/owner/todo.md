# The owner's to-do
updated: 2026-12-17T22:04:42Z

## Your to-do
- [ ] Set up a Resend email sender so cancellation emails go out — Recommended: PR #582 sends the cancellation confirmation the pricing FAQ promises, but it stays off until two settings exist. Create a free Resend account, verify your sending domain, make a sending-only API key, then in Vercel add RESEND_API_KEY and EMAIL_FROM and redeploy; tell Hannah when done. Needs your domain first, so it can wait until you buy it (full steps in the linked mail) (agent-reports/mail/2026-12-17-accounts-ux-email-sender.md)
- [x] Let the site health agent reach the live site — Recommended: its live-site checks (certificate, headers, uptime) are not running because the agent proxy refuses the site's domain. In the routine's cloud environment, open network settings and allow cyberdrill-five.vercel.app (agent-reports/runs/2026-12-17-site-health.md) (done 2026-12-17: cyberdrill-five.vercel.app allowed in the Default cloud environment; Zara's 21:55 UTC run reached the live site, health green)
- [ ] Book a licensed attorney to review the Terms and Privacy Policy before launch — Recommended: both are AI drafts, not legal advice; ask about refund wording, auto-renewal rules, the liability cap and whether CCPA or GDPR apply
