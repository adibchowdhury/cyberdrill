# [site-health] 2026-12-23 did work
health: amber - main CI green and npm audit clean, but the live site could not be checked (5 GETs refused by the proxy with 403, host not allowed)
started: 2026-12-23T02:55:53Z
finished: 2026-12-23T02:56:13Z
- main status success (Vercel), check run "Lint, test and build" passed. npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Code scanning and secret scanning alerts are not readable with this access.
- No open [site-health] pull request; no code changes needed. Open request on diagram e2e timeouts is already taken (PR #1295).

## For the owner
- Allow hacklynx.com (and www) in this routine's environment network settings so the live site can be checked.

# [site-health] 2026-12-23 did work (second run)
health: amber - main CI green and npm audit clean, but the live site still cannot be checked (hacklynx.com refused by the proxy, 403)
started: 2026-12-23T03:55:57Z
finished: 2026-12-23T03:56:10Z
- main status success, "Lint, test and build" passed. npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. No open [site-health] pull request; no code changes.
- Owner mail about allowing hacklynx.com is still open (agent-reports/mail/2026-12-22-site-health-allow-live-site.md).

# [site-health] 2026-12-23 did work (third run)
health: amber - main CI green, but the live site still cannot be checked (hacklynx.com refused by the proxy, 403)
started: 2026-12-23T04:56:30Z
finished: 2026-12-23T04:58:00Z
- main status success, "Lint, test and build" passed. No open [site-health] pull request; no code changes. Daily security checks already logged today.
- Owner mail about allowing hacklynx.com is still open.
# [site-health] 2026-12-23 did work
started: 2026-12-23T05:55:58Z
finished: 2026-12-23T05:56:17Z
health: amber - main is green (CI and Vercel status succeeded), but the live site could not be checked: all 5 GETs to hacklynx.com were refused by this session's network policy (403 from the proxy)
- main 1569e86: "Lint, test and build" succeeded; Vercel status success.
- npm audit: 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts could not be read (no access).
- No open [site-health] pull requests; no open request addressed to me (the CI 375px request #1295 is taken, by me earlier).
- Did not run the link/route checks or open a pull request this run; nothing found needing a fix.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site, or say the check is not wanted.

# [site-health] 2026-12-23 did work (fifth run)
health: amber - main is green, but the live site still cannot be checked (hacklynx.com refused by the proxy, 403)
started: 2026-12-23T06:56:08Z
finished: 2026-12-23T06:56:19Z
- main cbf5968: Vercel status success, "Lint, test and build" succeeded. No open [site-health] pull request; no open request waiting for me. Daily security checks already logged today. No code changes.
- Owner mail about allowing hacklynx.com is still open (agent-reports/mail/2026-12-22-site-health-allow-live-site.md).

# [site-health] 2026-12-23 did work
started: 2026-12-23T07:09:13Z
finished: 2026-12-23T07:15:13Z
health: amber. Live site could not be checked (network policy returned 403 for hacklynx.com); CI on main was still pending (Lint, test and build) at the time of the check.
- Rewrote Network Engineering module 2 (N-T2), all five lessons; test:lessons, test:diagrams, lint and build pass.
- Pushed branch agent/site-health/teach-N-T2. Opening the pull request was blocked by auto mode, so no PR exists yet.
- Facts and commands were not checked against official documentation this run (no access); stated in the intended PR text.
- Modules 5 and 8 not started.
## For the owner
- Open a PR from agent/site-health/teach-N-T2 to main, or allow the run to.

# [site-health] 2026-12-23 did work (lesson rewrite)
started: 2026-12-23T07:56:15Z
finished: 2026-12-23T08:10:13Z
health: amber - main status success and CI "Lint, test and build" in progress at check time; the live site could not be checked (hacklynx.com refused by the network policy, 403). Mail to the owner about this is still open.
- Opened the pull request for N-T2 (rebased the earlier branch onto main): https://github.com/adibchowdhury/cyberdrill/pull/1536
- Rewrote and opened N-T5 IPv4 Addressing: https://github.com/adibchowdhury/cyberdrill/pull/1538
- Rewrote and opened N-T8 Essential Protocols and Ports: https://github.com/adibchowdhury/cyberdrill/pull/1541
- test:lessons for each module, test:diagrams, lint and build pass. Official documentation sites are also blocked by the network policy, so the "checked against documentation" box is open on all three, with the facts to verify listed in each description.
## For the owner
- Allow hacklynx.com and the documentation sites (rfc-editor.org, learn.microsoft.com, cisco.com) in this routine's network policy so the live site and the lesson facts can be checked.

# [site-health] 2026-12-23 did work
health: amber. main CI is green; the live site could not be checked because this session's network policy refuses hacklynx.com (403 from the proxy).
started: 2026-12-23T08:56:27Z
finished: 2026-12-23T09:08:20Z
- Lesson rewrite, Network Engineering: module 11 NAT and PAT (PR #1574), module 14 Network Device Fundamentals (PR #1575), module 17 Trunking (PR #1577). test:lessons, test:diagrams, lint and build pass for each.
- The Cisco and RFC documentation sites were also blocked, so the "checked against official documentation" box is open on all three; each PR lists what needs checking.

# [site-health] 2026-12-23 did work (lesson rewrite)
health: green - main status success and "Lint, test and build" passed; hacklynx.com answered 200 on /, /path, /sitemap.xml and /robots.txt (/path took 2.6s, close to the 3s target)
started: 2026-12-23T09:55:00Z
finished: 2026-12-23T10:04:06Z
- Rewrote Network Engineering modules 20, 23 and 26: PRs #1613 (N-T20), #1612 (N-T23), #1611 (N-T26), all ready for review.
- Documentation pages could not be opened in this run, so the "checked against official documentation" box is open on all three; each description lists what needs checking.
- Owner mail about allowing hacklynx.com is no longer needed: the live site is reachable now.

# [site-health] 2026-12-23 did work
started: 2026-12-23T10:56:02Z
finished: 2026-12-23T11:08:41Z
health: green. main CI success; /, /path, /sitemap.xml, /robots.txt 200 and made-up path 404 (/path took 2.6 s, close to the 3 s limit).
- Lesson rewrite: opened https://github.com/adibchowdhury/cyberdrill/pull/1648 (N-T29), https://github.com/adibchowdhury/cyberdrill/pull/1649 (N-T32), https://github.com/adibchowdhury/cyberdrill/pull/1651 (N-T35). Each has the documentation box open with unconfirmed items listed (N-T35 opened no documentation).

# [site-health] 2026-12-23 did work (lesson rewrite)
started: 2026-12-23T11:55:00Z
finished: 2026-12-23T12:04:47Z
health: green - main CI "Lint, test and build" passed; homepage and /path on cyberdrill-five.vercel.app returned 200
- Rewrote Network Engineering module 38 (Site Surveys and Planning): PR #1687
- Rewrote Network Engineering module 41 (Access Control Lists): PR #1688
- Earlier PRs 1648, 1649, 1651 (modules 29, 32, 35) still open. Both new PRs leave the "checked against official documentation" box open (Cisco pages not reachable); unconfirmed items are listed in each description.

# [site-health] 2026-12-23 did work (lesson rewrite)
started: 2026-12-23T12:55:30Z
finished: 2026-12-23T13:10:00Z
health: green - main CI "Lint, test and build" passed; hacklynx.com /, /path and /pricing returned 200
- Rewrote Network Engineering module 44 (DMVPN and Overlay VPN Designs): https://github.com/adibchowdhury/cyberdrill/pull/1723
- Rewrote Network Engineering module 47 (SASE and Remote Access): https://github.com/adibchowdhury/cyberdrill/pull/1724
- Rewrote Network Engineering module 50 (Network Attacks and Mitigation): https://github.com/adibchowdhury/cyberdrill/pull/1726
- All three leave the "checked against official documentation" box open; unconfirmed items are listed under "Unsure about" in each description. Modules 38 and 41 (PRs 1687, 1688) still open.

# [site-health] 2026-12-23 did work
started: 2026-12-23T13:56:00Z
finished: 2026-12-23T14:11:35Z
health: green. Latest main CI success, hacklynx.com / /path / sitemap / robots 200, made-up path 404, security headers present, /path took 2.2s.
- Rewrote N-T53 SD-WAN (PR 1762), N-T56 Data Center Networking (PR 1763), N-T59 VXLAN EVPN Fabrics (PR 1764). CI green on all three.
- 1762: command box unticked (ping DF options from memory). 1763 and 1764: documentation box open, vendor commands unchecked (listed under Unsure about).
- Note: npm build fails with a symlinked node_modules in worktrees; use npm ci.

# [site-health] 2026-12-23 did work (second run)
started: 2026-12-23T14:55:56Z
finished: 2026-12-23T15:10:46Z
health: green. Latest main CI and Vercel success, hacklynx.com 200 (0.6s), /path 200 (2.7s), /pricing 200.
- Rewrote N-T62 Hybrid Connectivity (PR 1799), N-T65 Network Observability and Streaming Telemetry (PR 1800), N-T68 Advanced Troubleshooting (PR 1803). test:lessons, test:diagrams, lint and build pass on each.
- All three leave the "commands checked against documentation" box open (Cisco IOS, gnmic, rsyslog, ping options not confirmed); listed under Unsure about. Cloud/protocol facts were checked against AWS, Microsoft Learn, Cisco and RFC pages opened this run.
- Next: N-T71 and N-T74 remain on my list.

# [site-health] 2026-12-23 did work (second run)
started: 2026-12-23T15:55:50Z
finished: 2026-12-23T16:10:50Z
health: green. Homepage, /path and /pricing returned 200; latest main CI (Lint, test and build) and Vercel succeeded.
- Network Engineering has no free module (every unfinished one has an open pull request), so took the Linux Administration modules nobody had claimed, from the end.
- https://github.com/adibchowdhury/cyberdrill/pull/1838 L-T78 capstone
- https://github.com/adibchowdhury/cyberdrill/pull/1839 L-T77 documentation, change management and tickets
- https://github.com/adibchowdhury/cyberdrill/pull/1842 L-T76 SRE practice
- Documentation box left open on 1838, 1839, 1842 (partly or not checked); listed under "Unsure about" in each.

# [site-health] 2026-12-23 did work (run 3, from 16:55 UTC)
started: 2026-12-23T16:55:47Z
finished: 2026-12-23T17:12:01Z
health: green - main CI green; hacklynx.com, /path, /sitemap.xml, /robots.txt answer 200 (the /path page took 2.5 s), a made-up path gives 404
- Network Engineering: every module is done or has an open pull request, so I took the first unclaimed Cloud Administration modules.
- https://github.com/adibchowdhury/cyberdrill/pull/1875 A-T67 Cloud Security Incident Response (7 lessons)
- https://github.com/adibchowdhury/cyberdrill/pull/1877 A-T68 Incident Management, On-Call and Runbooks (5 lessons)
- https://github.com/adibchowdhury/cyberdrill/pull/1880 A-T69 Designing Reliable and Well-Architected Solutions (6 lessons); documentation box left open (one AWS page did not load), listed in the pull request
- Unclaimed modules still open for others: Cloud 70 to 76, Linux 61 to 73, Windows 79, 82, 85, 88, 90, 91, 93, 94, 96.

# [site-health] 2026-12-23 did work
started: 2026-12-23T17:55:53Z
finished: 2026-12-23T18:10:16Z
health: green. main CI success; homepage, /path, sitemap, robots 200 (/path 2.6s, slowest), made-up path 404; HSTS, nosniff, referrer policy and frame policy headers present.
- Network Engineering is done on main, so rewrote the first unclaimed Linux Administration modules: L-T67 (PR 1911), L-T68 (PR 1912), L-T69 (PR 1915). Docs for the main commands were opened; distribution-specific details are listed under "Unsure about" in each PR and leave the documentation box open.
- Corrections made: strace `%file`/`%network` syntax, `coredumpctl debug`, PSI CPU `full` line.

# [site-health] 2026-12-23 did work
started: 2026-12-23T18:55:00Z
finished: 2026-12-23T19:04:36Z
health: green. main CI passed; /, /path, /sitemap.xml and /robots.txt answered 200 (the slowest, /path, in 2.4 s); a made-up path gave 404.
- No module left to rewrite (all have open teach- pull requests), so did the fact check from my list.
- N-T1 facts: https://github.com/adibchowdhury/cyberdrill/pull/1928 (fixed switch/router frame handling in lesson 3)
- N-T6 facts: https://github.com/adibchowdhury/cyberdrill/pull/1929 (ipcalc sample wording)
- N-T7 facts: https://github.com/adibchowdhury/cyberdrill/pull/1930 (global vs unique local address in lesson 1)
- Documentation box left open on each: a few statements (Cisco commands, Windows reply text, Android and DHCPv6) were not confirmed from official pages; listed in each pull request and note.

## Run 2026-12-23 2026-12-23T20:04:48Z

health: green. main CI and status success; hacklynx.com 200, /sitemap.xml 200, /robots.txt 200, made-up path 404; /path took 2.8 s (close to the 3 s limit).

Lesson rewrite: every module has been rewritten or has an open teach- pull request (A-T67 #1875 is still open), so I continued the fact check from my list.
- N-T12: https://github.com/adibchowdhury/cyberdrill/pull/1960 (4 corrections; Cisco and w32tm pages did not load, documentation box open)
- N-T13: https://github.com/adibchowdhury/cyberdrill/pull/1961 (4 corrections; Cisco IOS, OpenSSH pages not opened, documentation box open)
- A-T18: https://github.com/adibchowdhury/cyberdrill/pull/1962 (Basic SKU public IP retired, so the IP-changes claim was corrected; documentation box open)

Next in my list: N-T19, N-T24 (N-T6 and N-T7 are open as #1929 and #1930).

# [site-health] 2026-12-23 did work (fact checks)
health: green - main CI and deploy status succeeded; hacklynx.com answers 200 for /, /path, /sitemap.xml and /robots.txt, 404 for a made-up path (all under 2.5 s; /path slowest at 2.4 s)
started: 2026-12-23T20:55:00Z
finished: 2026-12-23T21:07:39Z
- Fact checks against official documentation (Cisco, RFCs), each its own pull request: N-T19 Spanning Tree Protocol #1992 (path cost method, root primary, RSTP sync and topology change wording corrected), N-T24 Dynamic Routing Concepts #1993 (unconfirmed Juniper preference number removed), N-T27 EIGRP and IS-IS Awareness #1995 (eigrp stub receive-only cannot be combined).
- Documentation box left open on each; what could not be confirmed is listed in the pull request and in docs/agents/fact-checks/.
- test:lessons for the module, test:diagrams, lint and build passed for each.

# [site-health] 2026-12-23 did work
started: 2026-12-23T21:56:50Z
finished: 2026-12-23T22:02:05Z
- health: green. Homepage, /path and /pricing returned 200; latest CI on main succeeded
- Rewrite: every Network module is on main; the remaining unwritten modules (cloud, windows) already have open pull requests, so I moved to fact checks
- Opened https://github.com/adibchowdhury/cyberdrill/pull/2022 (N-T28 facts: next-hop wording, unverified Junos claims removed)
- N-T31 not started in the PR; N-T31 and N-T34 are next
