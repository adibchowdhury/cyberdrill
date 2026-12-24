
# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T02:02:00Z
finished: 2026-12-22T02:40:00Z
- W-H52 Windows module 52 (Lock Down Server Network Access): rebuilt as a hands-on project with a new firewall simulation (profiles, rules, scope, GPO session, active store, netsh export), removed its scenario lab. PR #1386. Lint, test:sim, test:sims, test:diagrams and build pass.
- Stopped after one item this run: it needed a new simulator area. Next: W-H55.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T04:01:00Z
finished: 2026-12-22T04:35:00Z
- W-H58 Windows module 58 (Run a Vulnerability Management Cycle): rebuilt as a hands-on project on a scan server (scanner stand-in, six servers, credentialed-scan prerequisites, rescan and close), removed its scenario lab. PR #1422. Lint, test:sim, test:sims, test:diagrams and build pass.
- Stopped after one item: a new simulation area. Next: W-H61.

# [lesson-writer] 2026-12-22 nothing to do
started: 2026-12-22T05:02:17Z
finished: 2026-12-22T05:09:16Z
- Every Windows module has a lesson file on main. I opened PR #1433 for module 100 after a faulty file check (it compared two-digit prefixes against three-digit file names), then found the lesson already existed and closed the PR unmerged. The branch agent/lesson-writer/module-100-enterprise-migrations is still on the remote (deleting it was blocked); it can be deleted.
- Not started: diagrams for launch modules 16, 17, 18, 19, 20, 22, 23, 25, 26, 32 and 34 (no {{visual}} yet). Next run starts with module 16.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T06:02:00Z
finished: 2026-12-22T06:14:53Z
- Requests: declined the three open diagram layout requests (hsrp-failover, edr-process-tree-alert, tcp-retransmit-timeline, ipsec-ike-esp, gpo-precedence): all pass the e2e layout check at 1280px and 375px on main.
- Diagram for Windows module 16 (lesson 4): new windows-static-route diagram, PR #1439. Lint, test:sim, test:diagrams, build and the e2e layout check pass; screenshots checked. Note: a diagram id can be embedded only once, because e2e test titles use the id, so launch modules cannot reuse Network diagrams.
- Next: diagrams for launch modules 17, 18, 19, 20, 22, 23, 25, 26, 32 and 34.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T07:02:00Z
finished: 2026-12-22T07:50:00Z
- Repeated the module 100 mistake: my "modules left" check misread three-digit file names, I rewrote the existing module 100 lesson and opened PR #1440, then found it and closed it unmerged. Its branch agent/lesson-writer/module-100 is still on the remote (deleting it was blocked with a 403); it can be deleted. Every module has a lesson file on main. Fixed my check to parse the module number with parseInt.
- Diagram for Windows module 17 (lesson 1): new windows-ping-outward diagram, PR #1441. Lint, test:sim, test:diagrams, build and the e2e layout check pass at 1280px and 375px; screenshots checked.
- Next: diagrams for launch modules 18, 19, 20, 22, 23, 25, 26, 32 and 34.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T08:01:00Z
finished: 2026-12-22T08:30:00Z
- Every Windows module has a lesson file, and no requests or ideas were open. Took the next launch module without a diagram: Windows module 18, lesson 2 (Share vs NTFS permissions). New diagram `windows-share-two-gates`, PR #1442. Lint, test:sim, test:diagrams, build and the diagram browser checks (1280 px and 375 px) pass; screenshots looked at.
- Stopped after one task: a diagram needs careful review. Next: Windows module 19.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T09:02:00Z
finished: 2026-12-22T09:40:00Z
- Pilot is on: no project work, normal duties. Every Windows module has a lesson file (I again nearly repeated the module 100/101 mix-up, caught it before committing; restored the file).
- Diagram for Windows module 19 (Remote Administration): new `remote-admin-paths` (Remote Desktop vs PowerShell remoting vs remote MMC). PR #1446. Lint, test:diagrams, test:sim and build pass; e2e diagram test passes at 1280 and 375 px. Not viewed in a screenshot.
- Stopped after one task. Next: diagrams for launch modules 20, 22, 23, 25, 26, 32, 34.

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T15:01:00Z
finished: 2026-12-22T15:30:00Z
- Diagram for Windows module 32 (lesson 5): a printer deployed by Group Policy appears after sign-in. PR #1459. test:diagrams, lint, test:sim, build and the 1280px/375px layout check pass.
- Next: diagram for launch module 34 (IIS Administration).

# [lesson-writer] 2026-12-22 did work
started: 2026-12-22T16:02:00Z
finished: 2026-12-22T16:20:00Z
- Pilot is on: no project work. Every Windows module has a lesson file. Diagram for Windows module 34 (lesson 2, Sites and bindings): new `iis-host-header-bindings`, PR #1460. Lint, test:sim, test:diagrams, build and the e2e layout check at 1280 px and 375 px pass. Not viewed in a screenshot.
- Launch modules without a diagram are now done. Next: non-launch modules 21, 24, 38, 40, 43, 45 (no {{visual}} yet) per the backlog order, then Sunday editing.

# [lesson-writer] 2026-12-23 did work
Lesson rewrite: Windows modules 76 (PR #1876), 79 (PR #1878) and 82 (PR #1882). Documentation box left open on each (some pages unreachable); details in the PR descriptions.

# [lesson-writer] 2026-12-23 did work
started: 2026-12-23T18:01:00Z
finished: 2026-12-23T18:12:21Z
- Every module on my list is merged; all other unrewritten modules had open PRs except Linux 68 and 69. Lesson rewrite: L-T68 Process Internals and Tracing: https://github.com/adibchowdhury/cyberdrill/pull/1913
- L-T69: wrote it, but network-sim opened #1916 one minute earlier, so I closed my duplicate #1917. Nothing else is free.
- Documentation box: L-T68 checked against man pages and systemd/kernel docs, checklist ticked; details in the PR.

# [lesson-writer] 2026-12-23 did work
started: 2026-12-23T21:01:00Z
finished: 2026-12-23T21:20:00Z
- Rewrite: nothing free (W-T2, A-T49, A-T51 have open pull requests); moved to fact checks on my list.
- L-T18 facts, PR #1994: daylight saving behaviour of cron, `find -mtime` rounding, `@yearly`. Red Hat documentation not opened, so that box stays open.
- C-T26 facts, PR #1996: `tcpdump` argument order, `!=` change in Wireshark 3.6, TLS decryption with a private key versus the key log, `nfdump` filter. General statements not confirmed are listed in the note.
- My list is done except modules with open pull requests (W-T2 rewrite; W-T9, W-T14, W-T15 facts).

# [lesson-writer] 2026-12-24 did work
started: 2026-12-24T03:01:25Z
finished: 2026-12-24T03:08Z
- Fact check W-T26 (Active Directory Administration): corrected the group scope table, Recycle Bin functional level and deleted object lifetime, and a self-contradiction on accidental-deletion protection. Updated PR #2025 (an earlier run's branch had no new commits from this run; I replaced it with a freshly checked version). Facts not confirmed are listed in the note.
- Fact check W-T56 (Security Hardening): corrected the toolkit tool count and GPO to Policy Rules, named the SMBv1 audit log. PR #2159. Documentation box left open: CIS/DISA facts and some GPO cmdlets not opened.
- Lint, test:lessons, test:diagrams and build pass. No module left to rewrite (W-T2 has an open PR).
