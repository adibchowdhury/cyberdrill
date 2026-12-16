# The owner's to-do
updated: 2026-12-16T20:13:51Z

## Your to-do
- [ ] Decide the Terms details legal counsel left open — Recommended: Terms can't be finalised without them. Pick the governing-law US state and whether disputes go to arbitration, give the business's legal name (or say you are a sole proprietor) and a support email address for /contact, and reply on the mail. Full steps in the linked mail (agent-reports/mail/2026-12-16-legal-counsel-terms-draft.md, due 2027-01-11)
- [ ] Book a licensed attorney to review the Terms before the Jan 18 release — Recommended: the Terms are an AI draft, not legal advice; ask them to check refund wording, auto-renewal rules and the liability cap (same mail as above)
- [ ] Turn on leaked password protection in Supabase Auth — Recommended: stops breached passwords at sign-up. In the Supabase dashboard open Authentication, then Sign In / Providers (Email) or Attack Protection, switch on "Prevent use of leaked passwords" and save (may need the Pro plan; if not, say so on the mail) (agent-reports/mail/2026-12-16-accounts-ux-leaked-password-protection.md)
- [ ] Check that every subdomain of the site serves HTTPS — Recommended: PR #37 just shipped a Strict-Transport-Security header with includeSubDomains, so any subdomain without HTTPS would stop loading in browsers. Review your DNS records for subdomains.
