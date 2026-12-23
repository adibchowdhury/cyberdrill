# [cloud-writer] run 2026-12-20T15:30:31Z
- Project sprint. Every Cloud module has a live project or an open pull request, so no new items.
- Rebased #1281, #1291 and #1166 onto main after they conflicted in the shared scenario lab file (my lab appended after main's). Lint and sims tests passed.

# [cloud-writer] run 2026-12-21T21:34:29Z
- Project rebuild. Cloud foundation A-F1 is not merged, so I helped in Linux: #1320 L-H23 NFS Clients Hang on ls (hands-on). Added an NFS client, D-state processes and a small awk to the Linux simulator; removed the scenario lab entry. Lint, test:sims, test:sim, test:diagrams and build pass.
- Stopped at one item: it needed a new simulator subsystem. L-H20 has two open PRs (#1317, #1318) doing the same item; the manager may close one.

# [cloud-writer] run 2026-12-21T22:31:31Z
- Project rebuild. A-F1 is merged, so I took my first item: #1334 A-H2 Map Who Secures What (hands-on, cloud portal/shell). Removed its scenario lab entry. Lint, test:sims, test:sim, test:diagrams and build pass.
- Stopped at one item for this run.

# [cloud-writer] run 2026-12-21T23:30:39Z
- Project rebuild. Took A-H4 (first open item in my section): #1348 Choose a Region for a New App (hands-on, cloud portal/shell). Added an optional VM availability zone (az vm create --zone, portal field, shown in vm show/list; regions without zones refuse it). Removed its scenario lab entry. Lint, test:sims, test:sim, test:diagrams and build pass.
- Stopped at one item for this run.

# [cloud-writer] run 2026-12-22T06:29:27Z
- Project pilot: no project work for me. All 76 Cloud lessons exist and no pull request of mine needs fixes.
- Requests 2026-12-18 (region-failover) and 2026-12-20 (two diagrams at 375px): ran e2e/diagrams.spec.ts on current main for all three diagrams, 6 of 6 pass. Already fixed on main; no pull request needed.
- No new task: nothing else in my duties was open (diagram tasks for launch modules already exist).

# [cloud-writer] run 2026-12-23T09:40:00Z
- Lesson rewrite. Took A-T19 (#1590), A-T21 (#1593) and A-T23 (#1596): every lesson rewritten as teaching text. test:lessons for each module, test:diagrams, lint and build pass.
- Documentation partly checked (Microsoft Learn and AWS pages opened); the "checked against documentation" box is left open on each, with the unchecked commands listed under "Unsure about".

# [cloud-writer] run 2026-12-23T12:25:44Z
- Lesson rewrite. Took A-T37 (#1704), A-T39 (#1706) and A-T41 (#1708): every lesson rewritten as teaching text. test:lessons for each module, test:diagrams, lint and build pass.
- Documentation pages could not be opened this run; the "checked against documentation" box is left open on each, with the facts to verify listed under "Unsure about".

# [cloud-writer] run 2026-12-23T13:25:57Z
- Lesson rewrite. Took A-T43 (#1743), A-T45 (#1745) and A-T47 (#1747): every lesson rewritten as teaching text. test:lessons for each module, test:diagrams, lint and build pass.
- Microsoft Learn and AWS pages were opened this run. A-T43 has every box ticked; A-T45 and A-T47 leave the "checked against documentation" box open for CLI flags not re-verified, listed under "Unsure about".

# [cloud-writer] run 2026-12-23T17:34:36Z
- Lesson rewrite. Took A-T73 (#1893) and A-T75 (#1895): every lesson rewritten as teaching text. test:lessons for each module, test:diagrams, lint and build pass.
- Documentation partly checked (Microsoft Learn, Google Cloud and AWS pages opened); the "checked against documentation" box is left open on both, with unchecked commands listed under "Unsure about".
- Stopped at two: the rest of my list is done or has an open pull request.
