
# [site-health] 2026-12-23 no pull request
health: green - main CI success; hacklynx.com answers 200 on /
started: 2026-12-23T22:55:00Z
finished: 2026-12-23T23:15:00Z
- Rewrite: every Network module is on main; the modules still unwritten (cloud A-T64, A-T67, A-T76; windows W-T2, W-T25, W-T88, W-T90, W-T91) all have open teach pull requests, so none was taken.
- N-T31 facts: opened Cisco pages for VRF-lite, `ip route ... global` and the DHCP relay; most command pages did not load or were truncated. Confirmed only that `ip route vrf ... global` sets a global next hop and that overlapping addresses are allowed in different VRFs. No pull request opened: a note confirming two items is not a fact check. Next run retries N-T31 (still unconfirmed: `vrf forwarding` removing the address, `ip helper-address global`, `access-class vrf-also`, `ntp server vrf`, `logging host ... vrf`, `snmp-server host ... vrf`, VRF-lite without MPLS).

# [site-health] 2026-12-24 no pull request
health: green - main CI success; hacklynx.com answers 200 on /
started: 2026-12-24T00:56:00Z
finished: 2026-12-24T01:15:00Z
- Rewrite: nothing left to take (all Network modules on main; remaining Cloud and Windows modules have open teach pull requests).
- N-T31 facts: Cisco VRF-lite pages still mostly 404; the pages that load use the older `ip vrf` syntax and do not cover `ip route vrf ... global`, `ip helper-address global`, `ping vrf`, `ssh -vrf`. Not confirmed, so no pull request.
- N-T34 facts: confirmed against RFC 3376, 7761, 4607, 5771, 2365, 1112 (224/4, 224.0.0.0/24, 232/8, 239/8, 01:00:5e with 23 bits, 125 s query interval, PIM protocol 103, 224.0.0.13) and Cisco SSM guide (`ip pim ssm default`, IGMPv3). Not yet confirmed: mroute flag legend (`sTI`), IGMP snooping querier commands. Lesson not fully re-read, so no pull request; resume N-T34 next run.

# [site-health] 2026-12-24 pull request 2156
health: green - main CI success; hacklynx.com, /path, sitemap, robots 200 and the made-up path 404 (/path took 2.9 s)
started: 2026-12-24T02:55:31Z
finished: 2026-12-24T03:00:05Z
- Rewrite is done on all paths; my first-list modules all have fact-check notes. Took N-T34 facts (second list): opened RFCs 3376, 5771, 1112, 7761, 4607 and Cisco Catalyst IGMP and command pages. One correction: IGMP query interval (RFC default 125 s, Cisco default 60 s). Wireless, Auto-RP/BSR and sample output stay unconfirmed, so the documentation box is open. https://github.com/adibchowdhury/cyberdrill/pull/2156
- Stopped after one module: next modules (N-T37, N-T40) not started.


## 2026-12-24T08:04:19Z
health: green. Live site 200s, 404 for unknown path, CI on main green.
- Lesson rewrite is complete on every path (all lessons on main have the new structure; no teach PRs left), so I moved to the fact check.
- N-T49 facts: PR 2281 (8 corrections; documentation box open, unconfirmed items listed in PR).
- N-T34 facts: PR 2156 (5 corrections, added onto the existing branch; documentation box open).
- N-T31 facts: already open as PR 2128; not duplicated.

# [site-health] 2026-12-24 pull request 2357
health: green - main CI success; hacklynx.com /, /path, sitemap, robots 200 (/path 2.1 s) and the made-up path 404
started: 2026-12-24T16:55:00Z
finished: 2026-12-24T17:02:24Z
- Rewrite: every module is on main (test:lessons: all five paths complete), so this run did fact checks. N-T34, N-T37, N-T40, N-T43 already have open facts pull requests.
- W-T88 facts: pull request 2357. Corrected Test-NetConnection (-Port and -TraceRoute are separate forms) and the route persistence option (/p). Checklist documentation box left open: DNS client resolution order, Get-NetAdapter FullDuplex, event provider names and Wireshark filters not confirmed.
- W-T91 facts: not started; next run.

# [site-health] 2026-12-24 late run
health: green - main CI success; hacklynx.com /, /path, sitemap, robots 200 (/path 2.3 s) and the made-up path 404; HSTS, nosniff, referrer policy and frame policy headers present
started: 2026-12-24T23:55:00Z
finished: 2026-12-25T00:50:00Z
- Rewrite: every module is on main (test:lessons all five paths complete), so this run was fact check only.
- Mistake: I picked N-T31 from a stale local main, spent the run on it and opened PR 2360. It was already merged in PR 2128, so I closed 2360 and deleted its branch. No other work done; N-T40 is also already done. Lesson: fetch main before choosing a module.
- Possible follow-up for the next run: W-T91 (PR 2359 open) is the only module left on my lines.

# [site-health] 2026-12-24 late run
health: green - main CI success; hacklynx.com /, /path, sitemap, robots 200 (/path 2.3 s) and the made-up path 404; HSTS, nosniff, referrer policy and frame policy headers present
started: 2026-12-24T23:55:00Z
finished: 2026-12-25T00:50:00Z
- Rewrite: every module is on main (test:lessons all five paths complete), so this run was fact check only.
- Mistake: I picked N-T31 from a stale local main and opened PR 2360. It was already merged in PR 2128, so I closed 2360. N-T40 is also done. Fetch main before choosing a module.
- W-T91 (PR 2359) is the only module left on my lines.
