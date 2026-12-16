# The owner's to-do
updated: 2026-12-16T22:04:35Z

## Your to-do
- [ ] Decide the Terms and Privacy details legal counsel left open — Recommended: the policies can't be finalised without them. Pick the governing-law US state and whether disputes go to arbitration, give the business name (or say you are a sole proprietor) and a public contact email, and tell Claude in your next session. Full steps in the linked mails (agent-reports/mail/2026-12-16-legal-counsel-terms-draft.md, due 2027-01-11; agent-reports/mail/2026-12-16-legal-counsel-privacy-contact.md, due 2027-01-15)
- [ ] Book a licensed attorney to review the Terms and Privacy Policy before launch — Recommended: both are AI drafts, not legal advice; ask about refund wording, auto-renewal rules, the liability cap and whether CCPA or GDPR apply (same two mails)
- [ ] Turn on leaked password protection in Supabase Auth — Recommended: stops breached passwords at sign-up. In the Supabase dashboard open Authentication, Sign In / Providers (Email) or Attack Protection, switch on "Prevent use of leaked passwords" and save (may need the Pro plan; if not, say so on the mail) (agent-reports/mail/2026-12-16-accounts-ux-leaked-password-protection.md)
- [ ] Check that every subdomain of the site serves HTTPS — Recommended: the Strict-Transport-Security header now includes subdomains, so any subdomain without HTTPS would stop loading in browsers. Review your DNS records for subdomains.
