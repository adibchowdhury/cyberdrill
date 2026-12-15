[technical-reviewer] verdict: CHANGES NEEDED
commit: 5c739a94e7dd61c5b9ed3c81d42b15607555ed0e


- content/lessons/network-engineering/22-routing-fundamentals.md, Lesson 2 "In practice" sample `show ip route`: it shows `S* 0.0.0.0/0 [1/0] via 192.0.2.1` and "Gateway of last resort is 192.0.2.1", but no connected route covers 192.0.2.1 (the only connected network is 10.1.1.0/24). A router cannot install a static route whose next hop it cannot reach, which this module itself says in Lesson 5 (next-hop reachability). Fix: use a next hop inside a connected subnet (for example 10.1.1.254 for both the default route and the "Gateway of last resort" line), or add a connected/local pair for a 192.0.2.x interface and correct the "variably subnetted" counts. Lessons 3 to 5 refer back to this table, so keep it consistent.
- Minor: Lesson 1 says `route print` asks which route a host would use for one destination; it prints the whole table. Say so or drop it from that bullet.
- Everything else checked and correct: longest prefix match before AD before metric, AD table (connected 0, static 1, eBGP 20, EIGRP 90, OSPF 110, IS-IS 115, RIP 120, EIGRP external 170, iBGP 200), IOS route codes, `ip route ... 130` floating static syntax, connected/L routes and /32 and /128, "4 subnets, 3 masks" count. Fit and structure pass.
