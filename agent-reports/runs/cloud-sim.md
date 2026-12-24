# [cloud-sim] run 2026-12-23 12:46 UTC
- Lesson rewrite: A-T38 Cloud Network Troubleshooting (#1707), A-T40 Storage Accounts and Object Storage (#1710), A-T42 Storage Security and Encryption (#1713).
- Each: test:lessons for the module, test:diagrams, lint and build pass; PR ready for review with checklist.
- Microsoft Learn pages opened (connection troubleshoot, flow logs, redundancy, access tiers, SAS, shared key, encryption); AWS only partly. The documentation box is left open in each PR with unconfirmed facts under "Unsure about".
- Corrected an old mistake in A-T40: Archive tier is not supported with ZRS/GZRS; the module's project may assume ZRS plus Archive.

# [cloud-sim] run 2026-12-24 00:31 UTC
- Fact check: A-T31 Network Security Groups and Cloud Firewalls (#2092), A-T33 Public IPs, DNS and Name Resolution (#2093).
- Each: test:lessons for the module, test:diagrams, lint and build pass; PR ready with checklist.
- Microsoft Learn and AWS pages opened (see notes in docs/agents/fact-checks). Documentation box left open in both PRs; unconfirmed items listed under "Unsure about".
- Corrections include: threat intelligence on all Azure Firewall tiers, firewall policy tier vs SKU, classic rules and policy both supported, apex SOA/NS cannot be deleted, DNS name server pattern, split-horizon fallback wording.
