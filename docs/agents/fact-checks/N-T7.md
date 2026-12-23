# Fact check: Network Engineering module 7 (IPv6 Addressing)

Date: 2026-12-23. Checked by site-health with each page open.

## Pages opened

- Lesson 1 (why IPv6, what changes): RFC 8200, IPv6 Specification (fixed 40-octet header with no header checksum field; fragmentation only by source nodes); Microsoft Learn, "Configure IPv6 in Windows" (Microsoft does not recommend disabling IPv6 because some Windows components might not function; prefer "Prefer IPv4 over IPv6" instead).
- Lesson 2 (format and shortening): RFC 5952, A Recommendation for IPv6 Address Text Representation (leading zeros dropped, `::` must not shorten a single 0 field, longest run first, lowercase recommended); RFC 4291, IP Version 6 Addressing Architecture; RFC 3849 (2001:DB8::/32 is the documentation prefix). The 2001:0db8:b17e:0010:0:0:0:1 shortening, the expansion of 2001:db8:a::1 and the /48 = 65,536 /64s count were rechecked by hand.
- Lesson 3 (address types): IANA IPv6 Address Space registry (2000::/3 global unicast, fe80::/10 link-local, fc00::/7 unique local, ff00::/8 multicast); RFC 4291 (::1 loopback, solicited-node address FF02:0:0:0:0:1:FFXX:XXXX); RFC 4193 (unique local: FC00::/7 with a 40-bit global ID, so `fd` in practice).
- Lesson 4 (SLAAC and DHCPv6): RFC 4861 (Neighbor Discovery: router solicitation to the all-routers group, router advertisement, neighbor solicitation and advertisement); RFC 4862 (SLAAC and duplicate address detection); RFC 8415 (DHCPv6); RFC 7217 and RFC 8981 (stable opaque and temporary interface identifiers); Microsoft Learn, Get-NetNeighbor (`-AddressFamily IPv6`).
- Lesson 5 (dual stack and transition): RFC 8305 (Happy Eyeballs v2); RFC 7526 (6to4 anycast relay prefix deprecated); Microsoft Learn, Test-NetConnection (output includes `RemoteAddress`).

## Corrections

- Lesson 1, "In practice": it said any address not starting with `fe80` signals working global IPv6. A `fd` address is a private unique local address, so the text now says a global address starts with 2 or 3.

## Could not confirm in official documentation

- That Android does not support DHCPv6 address assignment (lesson 4): no official page opened in this run states it.
- That DHCPv6 never supplies a default gateway (lesson 4): RFC 4861 shows the router advertisement carries the default router, and RFC 8415 defines no default-gateway option, but this was read from the absence of an option, not from a sentence saying so.
- That the IANA free pool ran out in 2011 (lesson 1): the IANA IPv4 registry page opened does not state the date.
- Cisco commands `ipv6 unicast-routing`, `ipv6 address` and `show ipv6 interface brief`, and the sample router and `ipconfig` output: no Cisco page was opened in this run.
- RA Guard (lesson 4) and the DNS64 behaviour with literal IPv4 addresses (lesson 5): not checked against a source in this run.
