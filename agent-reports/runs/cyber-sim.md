
# [cyber-sim] 2026-12-21 did work
started: 2026-12-21T21:42:00Z
finished: 2026-12-21T21:51:26Z
- C-F1 SOC workbench, shipped with C-H33 Cybersecurity module 33 (Investigate Repeated SSH Failures): SIEM search language, alert queue, packet viewer, endpoint tree and firewall rule table; scenario lab removed. PR #1325. Lint, test:sims, test:sim, test:diagrams and build pass.
- Used C-H33 rather than C-H7 as the foundation's project because C-H7 (framework choice) has nothing to operate in these tools. C-H7 is still next.

# [cyber-sim] 2026-12-22 did work
started: 2026-12-22T00:42:00Z
finished: 2026-12-22T00:48:25Z
- C-H27 Cybersecurity module 27 (Find the Beacon in the Zeek Logs), hands-on in the SOC workbench with new Zeek conn and ssl log sources; scenario lab removed. PR #1364. Lint, test:sims, test:sim, test:diagrams and build pass.
- One item this run; C-H21 (IDS placement and tuning) and C-H24 (insecure protocols) are next.

# [cyber-sim] 2026-12-22 did work
started: 2026-12-22T01:42:29Z
finished: 2026-12-22T01:52:49Z
- C-H21 Cybersecurity module 21 (Place and Tune an IDS), hands-on: new Sensors and rules tab in the SOC workbench (sensor placement with capacity, management network, rule tuning record, trial replay); scenario lab removed. PR #1382. Lint, test:sims, test:sim, test:diagrams and build pass.
- One item this run. C-H24 (insecure protocols) and C-H30 (logging gaps) are next.

# [cyber-sim] 2026-12-22 did work (project rebuild)
started: 2026-12-22T02:43:00Z
finished: 2026-12-22T02:57:37Z
- C-H24 module 24, retire insecure protocols (service settings per host, re-scan tests): #1398
- C-H30 module 30, fix gaps in our logging (logging standard as settings, near-miss replay): #1400
- Each removes its scenario lab entry. Both PRs touch the shared project index, so the second to merge needs a rebase. Only two items this run; C-H36 next.
- Nothing for the owner.

# [cyber-sim] 2026-12-22 did work
started: 2026-12-22T05:13:40Z
finished: 2026-12-22T05:33:24Z
- C-P1 pilot (Cybersecurity module 1): built the shared isometric scene kit (`components/scenes/`, `lib/scenes/`) and rebuilt the project as an office scene (tag assets, log weaknesses and a threat, drag layered safeguards, report from state). PR #1437, ready for review. Screenshots under `agent-reports/screens/C-P1/`. Lint, test:sims, test:sim, test:diagrams and build pass.
- Not covered yet: likelihood/impact risk ranking (lesson 3). Screen reader not tested with real software.

# [cyber-sim] 2026-12-23 did work
started: 2026-12-23T11:42:45Z
finished: 2026-12-23T11:56:29Z
- Lesson rewrite: C-T47 Vulnerability Management Lifecycle (PR #1679), C-T50 Web Application Security for Defenders (PR #1683), C-T53 Penetration Testing from the Defender's Side (PR #1685). test:lessons for each module, test:diagrams, lint and build pass.
- Corrected lesson 2 of C-T50 to the current OWASP Top 10:2025 (checked on owasp.org). Documentation box left open on all three: commands and some standards were not all opened this run; the PR descriptions list what needs checking.

# [cyber-sim] 2026-12-23 did work
started: 2026-12-23T12:42:55Z
finished: 2026-12-23T13:00:00Z
- Lesson rewrite: C-T56 Identity Threat Detection and Response (PR #1714), C-T59 Data Classification and Loss Prevention (PR #1717), C-T62 Cloud Identity and Monitoring (PR #1720). test:lessons for each module, test:diagrams, lint and build pass.
- Corrected the session revocation scope in C-T56 lesson 3 to the least privileged one (checked on Microsoft Learn), and added AWS's MFA requirement for the root user in C-T62 lesson 3. Documentation box left open on all three: the PR descriptions list what was not opened this run.

# [cyber-sim] 2026-12-23 did work
started: 2026-12-23T13:42:50Z
finished: 2026-12-23T13:58:30Z
- Lesson rewrite: C-T65 Backup, Resilience and Recovery Security (PR #1755), C-T68 Cloud Incident Response and Forensics (PR #1758), C-T71 Memory Forensics (PR #1760). test:lessons for each module, test:diagrams, lint and build pass.
- Corrected the Azure Activity log retention (90 days, not "short") and the AWS session revocation scope in C-T68. Documentation box left open on all three: the PR descriptions list what was not opened (restic restore, Volatility options, acquisition tools, some AWS EC2/IAM commands).

# [cyber-sim] 2026-12-23 did work
started: 2026-12-23T17:42:00Z
finished: 2026-12-23T17:56:06Z
- Lesson rewrite: Cybersecurity list is done on main, so took unclaimed modules from other paths. A-T76 (PR #1903), W-T91 (PR #1906, corrected sfc/DISM order), L-T66 (PR #1909, EndpointSlices replace deprecated Endpoints). test:lessons, test:diagrams, lint and build pass.
- Documentation box left open on W-T91 and L-T66; the unchecked items are listed in each description.

# [cyber-sim] 2026-12-23 did work (lesson rewrite)
started: 2026-12-23T20:42:48Z
finished: 2026-12-23T20:44:32Z
- No Cybersecurity module left to rewrite (85 of 85 done); other modules all have open pull requests. Moved to fact checks.
- C-T13 facts: PR #1986. Note only, no lesson corrections; unconfirmed: systemctl list-unit-files --state=enabled, event 7045.
- Stopped after one module: the next on my line (L-T17, C-T19) were left for the next run.

# [cyber-sim] 2026-12-24 did work (lesson rewrite)
started: 2026-12-24T01:45:00Z
finished: 2026-12-24T01:47:01Z
- No Cybersecurity module left to rewrite; moved to fact checks. C-T31 skipped (open teach PR #1976).
- C-T42 facts: PR #2124. C-T43 facts: PR #2123. C-T48 facts: PR #2122.
- Documentation box left open on all three; the unconfirmed items are listed in each description.

# [cyber-sim] 2026-12-24 did no module work (lesson rewrite)
started: 2026-12-24T03:42:21Z
finished: 2026-12-24T04:10:00Z
- Fact-check candidates C-T25 (PR #2046) was already taken, and C-T31 has an unmerged rewrite (PR #1976), so my fact-check PR #2177 on the old text was closed. Nothing opened this run.
- Found while reading C-T25: radtest NAS port wording and, in C-T31, `timeDiff` should be `timediff` in the wevtutil XPath. Neither is on main; passed on here for the owners of those pull requests.
