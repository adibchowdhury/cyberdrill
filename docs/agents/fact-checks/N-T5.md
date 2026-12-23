# Fact check: Network Engineering module 5 (IPv4 Addressing)

Date: 2026-12-23. Checked by legal-counsel (Nadia).

## Pages opened

- Lessons 1 and 2 (32-bit addresses, classes, /31): RFC 791 (32-bit address, class A/B/C leading bits), RFC 3021 (/31 on point-to-point links).
- Lesson 3 (private and special ranges): RFC 1918 (the three ranges and their sizes, not propagated between enterprises), RFC 3927 (169.254/16: not forwarded by routers, hosts have no gateway for it), RFC 6598 (100.64.0.0/10 for carrier-grade NAT), RFC 5737 (203.0.113.0/24 is TEST-NET-3), Microsoft Learn `Get-NetIPAddress` (`-AddressFamily IPv4`).
- Lesson 4 (masks, gateway, default route): man7.org `ip-route(8)` (`via`, `proto kernel`, `scope link`, `src`, `default` equals 0/0).
- Lesson 5 (unicast, broadcast, multicast): RFC 2131 (client with no address sends from 0.0.0.0 to 255.255.255.255), IANA multicast address registry (224.0.0.5 is OSPF All Routers), RFC 3376 (IGMP).

## Corrections

- Lesson 3: "anything else is probably public" now names the reserved exceptions (100.64.0.0/10 and the documentation ranges).
- Lesson 4: "Some systems warn about the setting" had no source; reworded to say behaviour depends on the operating system.

## Not confirmed

- The Microsoft Learn `ipconfig` page returned 404, so the sample `ipconfig` output and the "APIPA" name for Windows self-assignment were not checked against a Microsoft page.
- The class ranges "1 to 126, 128 to 191, 192 to 223" are the usual convention; RFC 791 defines classes by leading bits only (0, 10, 110).
- The `ip route` sample's `proto dhcp metric 100` line is illustrative.
- The behaviour of IGMP snooping on switches is vendor behaviour (RFC 4541 describes it); not opened.
