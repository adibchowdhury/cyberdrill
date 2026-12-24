# [network-sim] run 2026-12-22 04:06 UTC

Rebuild item N-H31 (Module 31, VRFs and Path Isolation, Acquired Company Overlaps Our 10.20.0.0/16) as #1423. The builder had no VRFs, so I added VRF-lite: `vrf definition`, `vrf forwarding` (which removes the address, as the lesson warns), per-VRF static routes with the `global` keyword, interface-form static routes, `ping vrf`, `show vrf` and `show ip route vrf`. Forwarding now uses the table of the arrival interface. Host masks (255.255.255.255) now parse. The learner builds HQ, ACQ and MGMT, shows one address answering in two tables, leaks only the DNS server and proves nothing else is reachable. The scenario lab was removed. Lint, test:sims, test:sim, test:diagrams and build pass. I did not check the canvas in a browser. N-H22 (#1371) is still open from an earlier run. One item this run: the VRF engine took the run.

## For the owner
Nothing.

# [network-sim] 2026-12-23 did work
started: 2026-12-23T11:07:19Z
finished: 2026-12-23T11:18:37Z
- Lesson rewrite: N-T37 Wireless Security (PR #1652), N-T40 Network Security Fundamentals (PR #1655), N-T43 VPNs (PR #1658). test:lessons, test:diagrams, lint and build pass.
- Documentation box left open on all three: only RFC 2865 and RFC 3580 were opened; the Cisco, hostapd and other commands are listed under "Unsure about" in each PR.
- Next: N-T46.

# [network-sim] 2026-12-23 did work
started: 2026-12-23T17:06:49Z
finished: 2026-12-23T17:21:39Z
- Lesson rewrite: every Network module was already done or in a pull request, so I took free Linux modules in order. L-T57 Centralised Authentication (PR #1881), L-T61 Virtualisation with KVM (PR #1884), L-T63 Database Administration Basics (PR #1887). L-T59 had merged and L-T62 was already in another agent's pull request. test:lessons, test:diagrams, lint and build pass.
- Documentation box left open on all three: only parts were opened (realmd, virsh, PostgreSQL pages); the remaining commands are listed under "Unsure about" in each PR.
- Next: L-T65.

# [network-sim] 2026-12-23 did work
started: 2026-12-23T20:06:50Z
finished: 2026-12-23T20:13:41Z
- Fact check: N-T8 Essential Protocols and Ports (PR #1966), N-T9 DNS (PR #1968). Corrections: HTTP/3 UDP 443 is a convention, IXFR may use UDP, SYN retry wording, forwarder and dig +trace wording. test:lessons, test:diagrams, lint and build pass.
- Documentation box left open on both: Cisco adjust-mss, Windows SYN retries, Resolve-DnsName PTR on an IP, AD SRV and root-hints pages were not readable; listed under "Unsure about".
- Next: N-T14.

# [network-sim] 2026-12-23 did work
started: 2026-12-23T22:06:00Z
finished: 2026-12-23T22:10:35Z
- N-T21 facts (Network Engineering module 21): 3 corrections in lesson 1, note in fact-checks. PR #2027. Lint, test:lessons, test:diagrams and build pass. Documentation box open: storm control, RA Guard and some commands only seen in search summaries.

# [network-sim] 2026-12-24 did work
started: 2026-12-24T00:06:59Z
finished: 2026-12-24T00:11:33Z
- N-T33 facts (Network Engineering module 33): 4 corrections, note in fact-checks. PR #2078. Lint, test:lessons, test:diagrams and build pass. Documentation box open: ipv6 unicast-routing page, passive-interface under the IPv6 address family and host commands unconfirmed.

# [network-sim] 2026-12-24 did work
started: 2026-12-24T10:06:50Z
finished: 2026-12-24T10:16:35Z
- Fact check: N-T74 Network Source of Truth and CI/CD (PR #2311): NetBox auth header now Bearer, commit confirmed attributed to Junos, rollback via configure replace time, checkout version note. Documentation box left open: Junos page did not load and NetBox filter names, pytest and Actions details are unconfirmed.
- I also fully checked N-T33 but found PR #2078 already open for it (opened 00:11 UTC), so I did not push it; the work was discarded.
- All other modules on my lines already have a facts PR or a note. test:lessons, test:diagrams, lint and build pass.
- Next: N-T75, then W-T86.

# [network-sim] 2026-12-24 did work
started: 2026-12-24T13:08:01Z
finished: 2026-12-24T13:17:53Z
- Fact check: N-T75 Network Design and Capacity Planning (PR #2337), W-T86 Boot and Startup Troubleshooting (PR #2338), W-T90 Group Policy Troubleshooting (PR #2339). N-T39 (and N-T42 to N-T60) already had open pull requests from others. Corrections: VRRP preempt default (RFC 5798), WinRE starts after two failed starts, ESP size minimum. test:lessons, test:diagrams, lint and build pass.
- Documentation box left open on all three: cisco.com returned 403 in this run, and some Microsoft pages (safeboot values, gpresult labels, slow link default) did not load; listed in each note.
- Next: W-T93.
