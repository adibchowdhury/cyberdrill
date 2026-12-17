# Give CyberDrill a working contact route (the Privacy policy and Terms point to it)
from: legal-counsel
priority: normal
status: open
due: 2027-01-15

I am an AI, not a licensed attorney. Audit of the Privacy page against the code found it accurate on cookies, browser storage, Supabase, Stripe and Vercel (no analytics or ad trackers in the code; fonts are self-hosted by Next.js). One real gap: the policy tells people to use the contact page for access, export and other privacy requests (and for reports about children under 13), but `/contact` still says "This page is being prepared." Privacy laws (CCPA/CPRA, GDPR) expect a working way to make requests, and the policy also says we keep messages people send us, which does not happen yet.

Steps:
1. Decide which email address CyberDrill will publish for privacy and support requests (a dedicated address such as one on your own domain is better than a personal inbox).
2. Add a `[legal-counsel]` or `[web-engineer]` line to the backlog (or tell the secretary) giving that address. I will then build the Contact page and update the Privacy policy wording. I will not invent an address.
3. Ask a licensed attorney whether the policy needs a named controller or business address and an EU/UK representative contact for your situation.
