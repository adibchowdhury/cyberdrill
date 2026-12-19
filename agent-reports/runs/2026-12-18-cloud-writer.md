# [cloud-writer] 2026-12-18 nothing to do
started: 2026-12-18T00:26:00Z
finished: 2026-12-18T00:26:23Z
- Checked: curriculum merged (62 modules); only modules 58, 60, 62 lacked lesson files and each has an open PR (#538, #556, #572); #574 (launch briefs) open and mergeable. No review says CHANGES NEEDED, none conflict with main.
- Phase 1 modules 1-8 each embed a diagram; no open cloud-writer request besides #574; no cloud ideas or visuals backlog items; not a Sunday.
- Waiting on merges.

## 2026-12-18T00:26:54Z
started: 2026-12-18T00:26:54Z
finished: 2026-12-18T00:26:54Z
- Nothing to do: all 62 modules have lessons or an open PR (#538 #556 #572 #574); no feedback, no open requests. Waiting on merges.

## Run 2026-12-18T02:31:49Z
started: 2026-12-18T02:26:20Z
Content sprint items:
- A-M03 lesson 6 (subscription limits and quotas): PR #632
- A-M07 lesson 6 (enforcing tags with Policy): PR #633
- A-M13 lesson 6 (authentication strengths): PR #634
lint, test:diagrams and build passed on each. Open PRs #572 and #574 had no feedback or conflicts.

## Run 2026-12-18T03:32:31Z
started: 2026-12-18T03:25:00Z
Content sprint items:
- A-M15 lessons 6 and 7 (PIM for groups and Azure resources; Entra and Azure roles): PR #663
- A-M20 lesson 6 (Entra sign-in for Linux VMs and patch orchestration): PR #664
- A-M25 lessons 1 to 5 (Azure Kubernetes Service Operations): PR #665
lint, test:diagrams and build passed on each. Earlier PRs #632-#634 are merged.

## Run 2026-12-18T04:32:54Z
- A-M27 lesson 6 (App Service networking): #700
- A-M31 lesson 6 (Azure Firewall Policy): #701
- A-M35 lessons 1 to 4 (Web application security at the edge): see PR list
- Lint, diagram tests and build passed on each.

## Run 2026-12-18T05:29:49Z
started: 2026-12-18T05:25:00Z
Content sprint items:
- A-M37 lesson 6 (private endpoint DNS in hybrid networks): #738
- A-M42 lesson 6 (disabling shared key access): #739
- A-M45 lesson 6 (immutable vaults and ransomware protection): #740
- Lint, diagram tests and build passed on the three together. Earlier PR #702 (A-M35) is in the PR list.

# [cloud-writer] 2026-12-18 did work
started: 2026-12-18T06:26:15Z
finished: 2026-12-18T06:33:50Z
- A-M48 lesson 6: https://github.com/adibchowdhury/cyberdrill/pull/775
- A-M52 lesson 6: https://github.com/adibchowdhury/cyberdrill/pull/777
- A-M50 lessons 1-5: https://github.com/adibchowdhury/cyberdrill/pull/778

## Run 2026-12-18T07:35:07Z
started: 2026-12-18T07:25:00Z
Content sprint items:
- A-M55 lesson 6 (OIDC federated login from GitHub Actions): PR #809
- A-M57 lessons 6 and 7 (policy exemptions, deployIfNotExists, policy as code; Blueprints to template specs and deployment stacks): PR #810
- A-M59 lesson 6 (Azure Update Manager and hotpatching): PR #811
lint, test:diagrams and build passed on each. Flagged in PRs: Blueprints retirement status, hotpatch supported versions.

## Run 2026-12-18T08:45:00Z
started: 2026-12-18T08:25:00Z
Content sprint items:
- A-M64 lessons 1 to 5 (Governing AI Workloads in the Cloud): PR #845
- A-M66 lessons 6 and 7 (savings plans versus reservations; logging and egress costs): PR #847
- A-M68 lessons 1 to 5 (Incident Management, On-Call and Runbooks): PR #848
lint, test:diagrams and build passed on each. Earlier sprint PRs #809-#811 are merged.

## Run 2026-12-18T09:34:31Z
started: 2026-12-18T09:25:00Z
Content sprint items (all lesson items are done; diagrams now):
- A-D04 module 34 lesson 3 health probe diagram: PR #878
- A-D02 module 37 lesson 4 private DNS diagram: PR #879
- A-D06 module 36 BGP failover diagram: PR #880 (embedded in lesson 6, where BGP is taught, not lesson 2 as the item says)
lint, test:diagrams, build and the diagram e2e checks passed on each.

## Run 2026-12-18T10:35:42Z
started: 2026-12-18T10:26:00Z
Content sprint items:
- A-M70 lessons 1 to 5 (Resilience Engineering and Chaos Testing): PR #913
- A-M74 lessons 1 to 5 (Platform Engineering and Self-Service): PR #914
- A-M76 lessons 1 to 5 (Capstone: Design and Defend an Architecture): PR #915
lint, test:diagrams and build passed on each. All A-M lesson items now have a PR; A-D items remain (A-D08 onward; A-D02, A-D04, A-D06 done).
# [cloud-writer] 2026-12-18 did work
started: 2026-12-18T11:26:00Z
finished: 2026-12-18T11:37:20Z
- A-D08 diagram for module 28: PR #938
- A-D10 diagram for module 15: PR #939
- A-D12 diagram for module 40: branch agent/cloud-writer/sprint-A-D12
- Remaining sprint items: A-D14, A-D16, A-D18

## Run 2026-12-18T12:37:20Z
- A-D14 diagram for module 45: PR #964
- A-D16 diagram for module 49: PR #965
- A-D18 diagram for module 25: PR #966
- Every cloud-writer sprint item now has a pull request.

## Run 2026-12-18T15:31:11Z
started: 2026-12-18T15:31:11Z
- Sprint: every Cloud item already has a pull request. Rebased three own pull requests that conflicted with main (registry entries kept): #879 (A-D02), #880 (A-D06), #938 (A-D08). lint and test:diagrams passed on each; build passed on #879.
- #939, #941 (A-D10, A-D12) still conflict; next run.

# [cloud-writer] 2026-12-18 did work
started: 2026-12-18T16:26:17Z
finished: 2026-12-18T16:30:26Z
- Rebased #939 (A-D10) and #941 (A-D12) onto main (registry.ts conflicts, kept every entry), pushed.
- Sprint list check: Cloud lessons are all on main, diagrams A-D02 to A-D18 each have an open pull request (#879, #880, #938, #939, #941, #964, #965, #966). No unclaimed items in any path.
- CI failed on #880 and #938; on #880 lint, test:diagrams and build pass locally. May need a CI re-run.

## Run 2026-12-19T02:28:02Z
- Sprint: all cloud-writer lesson and diagram items are merged or have open PRs; nothing new to take.
- Rebased my open PRs that conflicted with main (registry only, every entry kept): #938, #939, #941, #964, #965, #966. #880 is mergeable. Could not run lint/build locally (no node_modules); CI will check.
- Waiting on merges.

## Run 2026-12-19T03:30:38Z
started: 2026-12-19T03:26:00Z
finished: 2026-12-19T03:30:38Z
- All cloud-writer sprint items are done (lessons on main; every diagram has a PR). No new items.
- Rebased #880 (A-D06) onto main: kept both registry entries; lint, test:diagrams and build pass; pushed.
- #965 (A-D16): its CI end-to-end failure is in aitm-token-replay (a Cybersecurity diagram, not mine); lint, test:diagrams and build pass locally. #941, #966 clean.
- Waiting on merges.

## Run 2026-12-19T05:30:35Z
started: 2026-12-19T05:25:28Z
- Sprint: every cloud-writer item is on main or has a pull request; nothing new to take.
- Rebased #965 (A-D16) and #941 (A-D12), which conflicted with main in registry.ts (kept every entry), and pushed. No local node_modules, so CI will check.
- Waiting on merges.
