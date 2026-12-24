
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
