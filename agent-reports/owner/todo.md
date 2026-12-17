# The owner's to-do
updated: 2026-12-17T21:04:19Z

## Your to-do
- [ ] Let the site health agent reach the live site — Recommended: its live-site checks (certificate, headers, uptime) are not running because the agent proxy refuses the site's domain. In the routine's cloud environment, open network settings and allow cyberdrill-five.vercel.app (agent-reports/runs/2026-12-17-site-health.md)
- [x] Check that every subdomain of the site serves HTTPS — Recommended: the Strict-Transport-Security header now includes subdomains, so any subdomain without HTTPS would stop loading in browsers. Review your DNS records for subdomains. (done 2026-12-17: not needed yet; the site runs only on cyberdrill-five.vercel.app and the owner owns no custom domain. Re-check every subdomain when the custom domain is bought, about the week of 2026-12-21, before pointing it at Vercel.)
- [ ] Book a licensed attorney to review the Terms and Privacy Policy before launch — Recommended: both are AI drafts, not legal advice; ask about refund wording, auto-renewal rules, the liability cap and whether CCPA or GDPR apply
