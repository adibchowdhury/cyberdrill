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

# [cloud-sim] run 2026-12-24 01:31 UTC
- Fact check: A-T35 Web Application Security at the Edge (#2115), A-T37 Private Endpoints and Securing PaaS Access (#2118), A-T39 Enterprise Network Architecture (#2120).
- Each: test:lessons for the module, test:diagrams, lint and build pass; PR ready with checklist, documentation pages opened (listed in docs/agents/fact-checks).
- Corrections include: WAF custom rule Log action continues evaluation, Matched vs Blocked log entries under anomaly scoring, DDoS Network Protection priced per 100 IPs, service endpoints break firewall rules on Azure public IPs, virtual hub minimum /24 and /22 with Azure Firewall, Azure Firewall SNAT port numbers.

# [cloud-sim] run 2026-12-24 03:31 UTC
- Fact check: A-T21, A-T23, A-T25 were already taken by open PRs #2039, #2040 and #2043, so no new pull requests (a module with an open PR is never taken twice).
- My fuller checks (Microsoft Learn, AWS, Kubernetes pages opened) are on branches agent/cloud-sim/teach-A-T21-facts-v2, -A-T23-facts-v2 and -A-T25-facts-v2 with no PR. They cover more corrections than the open PRs; the open PRs' branches are also based on an older main.
- Next run: take A-T47 onward (A-T21/23/25 stay with their open PRs).

# [cloud-sim] 2026-12-24 pull requests 2196, 2197, 2200
started: 2026-12-24T04:32:36Z
finished: 2026-12-24T04:43:24Z
- Rewrite: nothing left for me (only W-T2 remains, with an open teach pull request); took fact checks on my list.
- A-T47 facts (#2196): corrected VM insights "map" claim, EC2 basic monitoring detail, URL ping test deprecation, unsupported diagnostics-extension claim. Documentation box open (UTC timestamps and managed identity prerequisite unconfirmed).
- A-T49 facts (#2197): removed unsupported Entra P1/P2 licence claim, added retention, daily cap and CloudWatch retention details. Box open (Entra licence, Auxiliary in CLI unconfirmed).
- A-T51 facts (#2200): what-if change types completed, stack version minimums, CloudFormation preview options. Box open (ROLLBACK_COMPLETE, Service Catalog, @secure unconfirmed).

# [cloud-sim] 2026-12-24 pull request 2271
started: 2026-12-24T07:31:00Z
finished: 2026-12-24T07:37:02Z
- Rewrite: all five paths complete on main. Fact check: every other module on my lines is done or has an open pull request; A-T65 was the only one left.
- A-T65 facts (#2271): corrected Cost Explorer and Azure data latency, AWS tag backfill (12 months), cost allocation rule permissions, FOCUS not available through the CLI export; removed an unsupported currency claim; added the AWS notifications file. Documentation box open (FinOps Foundation wording, AWS Cost Categories, Advisor and Compute Optimizer not opened).
