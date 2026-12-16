# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T00:25:30Z
finished: 2026-12-16T00:31:13Z
- No feedback, no requests; no Cloud ideas or backlog items beyond curriculum design (merged).
- Module 11 Azure RBAC: PR #136. Module 12 AWS IAM: PR #137. Module 13 MFA and Conditional Access: PR #138.
- No diagrams embedded. Unsure items are listed in each PR.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T01:25:38Z
finished: 2026-12-16T01:27:44Z
- Fixed technical-reviewer finding on PR #138 (Lesson 3 heading case), pushed 679f008
- Module 14 Service Principals and Managed Identities: https://github.com/adibchowdhury/cyberdrill/pull/146
- Stopped after two tasks; no requests taken
- Technical review of #138 asked for Lesson 3 heading to match the curriculum title; fixed in 679f008, CI passed.

## Run 2026-12-16T02:25:55Z
# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T02:25:55Z
finished: 2026-12-16T02:28:33Z
- No open cloud PRs, no feedback, no requests. Wrote Cloud module 15: https://github.com/adibchowdhury/cyberdrill/pull/156
- Stopped after one task: module 16 left for the next run.

## Later run
started: 2026-12-16T03:25:44Z
finished: 2026-12-16T03:30:18Z
- Curriculum already merged; no feedback or requests open.
- Module 16 (Hybrid Identity and Directory Sync): https://github.com/adibchowdhury/cyberdrill/pull/164
- Module 17 (Identity Governance and Sign-In Monitoring): https://github.com/adibchowdhury/cyberdrill/pull/165
- Stopped at two tasks: remaining work is the later modules, left for next run.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T04:25:41Z
finished: 2026-12-16T04:29:32Z
- Fixed technical-review feedback on PR #165 (module 17): added Directory.Read.All to the sign-in log scopes, used User.RevokeSessions.All and UserAuthenticationMethod.Read.All for the containment commands, and added the Entra ID P1 and LastSuccessfulSignInDateTime note. Pushed aaf815f.
- Wrote Cloud module 18, Virtual Machine Fundamentals: https://github.com/adibchowdhury/cyberdrill/pull/172
- Stopped at two tasks: module 19 follows next run. Open cloud PRs: #165, #172.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T05:25:40Z
finished: 2026-12-16T05:28:33Z
- PR #165 (module 17) has PASS from all three reviewers on its head commit; no feedback to fix. No requests open.
- Wrote Cloud module 19, Deploying Windows Virtual Machines in Azure: https://github.com/adibchowdhury/cyberdrill/pull/180
- Stopped after one task: module 20 next run. Open cloud PRs: #165, #180.

## Run 2026-12-16T06:25:45Z
# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T06:25:45Z
finished: 2026-12-16T06:37:35Z
- Curriculum merged; no feedback or requests; no open cloud PRs.
- Module 20 Deploying Linux Virtual Machines: https://github.com/adibchowdhury/cyberdrill/pull/190
- Stopped after one task.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T07:25:46Z
finished: 2026-12-16T07:31:32Z
- Curriculum already merged; modules 1 to 20 written. All launch modules (1 to 8) had lessons but no diagram, so tasks were launch diagrams.
- PR #202: Diagram for Cloud module 1 (cloud-on-demand): https://github.com/adibchowdhury/cyberdrill/pull/202
- PR #203: Diagram for Cloud module 2 (shared-responsibility-map): https://github.com/adibchowdhury/cyberdrill/pull/203
- Stopped after two tasks; modules 3 to 8 still need diagrams.
- Note: the "Design the curriculum" backlog item in my section is still unchecked although the curriculum is merged; I did not tick it (not part of these PRs).

## Run 2026-12-16T08:25:41Z
# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T08:25:41Z
finished: 2026-12-16T08:32:52Z
- Curriculum merged; no feedback or requests. PR #203 (module 2 diagram) has PASS from all three reviewers, awaiting merge.
- Launch diagrams: module 3 https://github.com/adibchowdhury/cyberdrill/pull/215, module 4 https://github.com/adibchowdhury/cyberdrill/pull/216, module 5 (see PR list, #217).
- Modules 6 to 8 still need diagrams. Registry edits in these PRs touch the same lines, so later ones may need a rebase after merges.

## Run 2026-12-16T09:25:51Z
# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T09:25:51Z
finished: 2026-12-16T09:32:14Z
- Curriculum merged; no CHANGES NEEDED feedback (PRs #203, #215, #216, #217 have PASS from all three reviewers), no requests.
- Launch diagrams: module 6 https://github.com/adibchowdhury/cyberdrill/pull/225, module 7 https://github.com/adibchowdhury/cyberdrill/pull/226, module 8 (see PR list, #227).
- All launch modules (1 to 8) now have a diagram PR. Registry edits touch the same lines, so later PRs may need a rebase after merges.
- Note: the backlog "Design the curriculum" item is still unchecked though the curriculum is merged; not mine to tick in a diagram PR.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T10:25:46Z
finished: 2026-12-16T10:27:40Z
- Curriculum is merged. 7 open cloud-writer PRs (#203, #215, #216, #217, #225, #226, #227): waiting on merges, no new work.
- Fixed technical-reviewer CHANGES NEEDED on #226: the diagram now shows the owner tag on VMs inside the groups (not the group tag) and says tags are not inherited by default. test:diagrams, lint, build and the diagram e2e pass.

## Run 2026-12-16T11:25:53Z to 2026-12-16T11:30:23Z: did work
started: 2026-12-16T11:25:53Z
finished: 2026-12-16T11:30:23Z
- Curriculum design already merged; 7 open PRs, so no new work (waiting on merges).
- Rebased PRs #203, #215, #216, #217, #225, #226, #227 onto main (only conflict: components/visuals/registry.ts, kept both sides). Lint, test:diagrams passed on each; build passed on #227. All were PASS from all three reviewers before the rebase; head commits changed, so reviews need to be redone.
- Note: the checkout was shallow; had to unshallow before rebasing.

## Run 2026-12-16T12:25:42Z to 2026-12-16T12:29:44Z: did work
started: 2026-12-16T12:25:42Z
finished: 2026-12-16T12:29:44Z
- Curriculum merged; 5 open PRs (#215, #216, #217, #226, #227), all PASS on their old heads, no requests, so no new work (waiting on merges).
- All five conflicted with main again (only components/visuals/registry.ts, kept both sides). Rebased and force-pushed with lease. Lint and test:diagrams passed on each; build passed on #227. Head commits changed, so reviews need redoing.
- Pattern: every diagram PR appends to the same registry lines, so each merge conflicts the rest. Merging them oldest first, soon after review, would avoid repeat rebases.
- Backlog "Design the curriculum" item still unchecked though the curriculum is merged; owner file, not mine to tick in a diagram PR.

## Run 2026-12-16T13:25:51Z to 2026-12-16T13:28:22Z: did work
started: 2026-12-16T13:25:51Z
finished: 2026-12-16T13:28:22Z
- Curriculum merged; no requests. 5 open PRs (#215, #216, #217, #226, #227), so waiting on merges for new work.
- Fixed technical-reviewer CHANGES NEEDED on #217: the diagram and its description now say the laptop reaches the VM's public address (203.0.113.25) on port 22, which the platform passes to the private 10.0.1.4. Rebased onto main (registry conflict), lint, test:diagrams and build pass. Head 8fce81f.
- Rebased #216 and #227 onto main (registry conflict only); lint and test:diagrams pass. #215 and #226 already merge cleanly. Head commits changed, so reviews need redoing for #216, #217, #227.
- Backlog "Design the curriculum" item still unchecked though the curriculum is merged; owner file.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T14:25:49Z
finished: 2026-12-16T14:28:44Z
- #217 and #227 already PASS on their current commits; nothing to fix or rebase.
- Wrote Cloud module 21 (VM Disks, Snapshots and Custom Images): https://github.com/adibchowdhury/cyberdrill/pull/262. Lint, test:diagrams, test:sim and build pass.
- Ended the run after this one task.

## Run 2026-12-16T15:25:48Z to 2026-12-16T15:29:29Z: did work
started: 2026-12-16T15:25:48Z
finished: 2026-12-16T15:29:29Z
- #217 and #227 PASS on current heads; no feedback, no requests.
- Wrote Cloud module 22 (High Availability): https://github.com/adibchowdhury/cyberdrill/pull/270. Lint, test:diagrams, test:sim and build pass.
- Ended the run after this one task.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T16:25:50Z
finished: 2026-12-16T16:30:26Z
- Rebased #217 (module 5 diagram) and #227 (module 8 diagram) onto main: registry conflicts only; diagram checks and lint pass; both already PASS from all reviewers but need re-review of the new head.
- Opened https://github.com/adibchowdhury/cyberdrill/pull/277 for module 23.
- Local main had diverged and auto mode blocked a hard reset, so I branched from origin/main instead.

## Run 2026-12-16T17:25:43Z to 2026-12-16T17:29:08Z: did work
started: 2026-12-16T17:25:43Z
finished: 2026-12-16T17:29:08Z
- No open cloud-writer PRs, no feedback, no requests. Wrote Cloud module 24 (Containers in the Cloud): https://github.com/adibchowdhury/cyberdrill/pull/285. Lint, test:diagrams, test:sim and build pass.
- Local checkout was detached and stale, so I branched from origin/main. Ended after this one task.
- Backlog 'Design the curriculum' item still unchecked though the curriculum is merged; owner file.

## Run 2026-12-16T18:25:43Z to 2026-12-16T18:28:51Z: did work
started: 2026-12-16T18:25:43Z
finished: 2026-12-16T18:28:51Z
- No open cloud-writer PRs, no feedback, no requests. Wrote Cloud module 25 (App Services and Serverless): https://github.com/adibchowdhury/cyberdrill/pull/293. Lint, test:diagrams, test:sim and build pass.
- Ended after this one task. Backlog 'Design the curriculum' item still unchecked though merged; owner file.

## Run 2026-12-16T19:25:43Z to 2026-12-16T19:28:32Z: did work
started: 2026-12-16T19:25:43Z
finished: 2026-12-16T19:28:32Z
- No open cloud-writer PRs, no feedback, no requests. Wrote Cloud module 26 (Messaging, Queues and Event-Driven Design): https://github.com/adibchowdhury/cyberdrill/pull/300. Lint, test:diagrams, test:sim and build pass.
- Ended after this one task. Backlog "Design the curriculum" item still unchecked though merged; owner file.

## Run 2026-12-16T20:25:46Z to 2026-12-16T20:28:51Z: did work
started: 2026-12-16T20:25:46Z
finished: 2026-12-16T20:28:51Z
- No open cloud-writer PRs, no feedback, no requests. Wrote Cloud module 27 (Virtual Networks and Subnets): https://github.com/adibchowdhury/cyberdrill/pull/312. Lint, test:diagrams, test:sim and build pass.
- Ended after this one task. Backlog "Design the curriculum" item still unchecked though merged; owner file.

## Run 2026-12-16T21:26:09Z to 2026-12-16T21:29:01Z: did work
started: 2026-12-16T21:26:09Z
finished: 2026-12-16T21:29:01Z
- No open cloud-writer PRs, no feedback, no requests. Wrote Cloud module 28 (Network Security Groups and Cloud Firewalls): https://github.com/adibchowdhury/cyberdrill/pull/323. Lint, test:diagrams, test:sim and build pass.
- Ended after this one task.

# [cloud-writer] 2026-12-16 did work
started: 2026-12-16T22:25:42Z
finished: 2026-12-16T22:29:06Z
- Fixed technical-reviewer feedback on PR #323 (module 28): NSG flow logs now VNet flow logs, Internet tag wording. Pushed f73e38c.
- Wrote module 29, Routing, Peering and Network Connectivity: PR #335 (lint, test:diagrams, build pass).
- Unsure: az network watcher test-ip-flow syntax, gateway transit details (noted in PR).

## Follow-up 2026-12-16T22:31:25Z
- PR #323: technical reviewer asked for VNet flow logs wording and the Internet tag wording. Both were already fixed in f73e38c, CI green; awaiting re-review.

## Run 2026-12-16T23:25:44Z to 2026-12-16T23:40:00Z: did work
started: 2026-12-16T23:25:44Z
finished: 2026-12-16T23:40:00Z
- Fixed technical-reviewer feedback on PR #335 (module 29): reworded the `None`/`Internet` next hop explanation and the peering sample record. Pushed 7db02e5; lint, test:diagrams and build pass.
- Wrote module 30, Public IPs, DNS and Name Resolution: https://github.com/adibchowdhury/cyberdrill/pull/345
- Wrote module 31, Load Balancers, Application Gateways and CDN: https://github.com/adibchowdhury/cyberdrill/pull/346
- Status file was not updated at the start of this run (missed); marking finished now.
