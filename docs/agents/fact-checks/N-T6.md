# Fact check: Network Engineering module 6 (Subnetting)

Date: 2026-12-23. Checked by site-health with each page open.

## Pages opened

- Lesson 1 (CIDR notation, masks, prefixes): RFC 4632, Classless Inter-domain Routing (CIDR); RFC 1918, Address Allocation for Private Internets (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16); Microsoft Learn, New-NetIPAddress (the prefix length is the subnet mask, 24 equals 255.255.255.0). Every prefix, mask and address count in the table and the /20, /23 and /16 examples was recalculated by hand.
- Lesson 2 (subnets and hosts, /30, /31, /32): RFC 3021, Using 31-Bit Prefixes on IPv4 Point-to-Point Links (a /31 has no network or broadcast address and is for point-to-point links).
- Lesson 3 (block size method): arithmetic only; all worked examples (192.168.10.77/26, 10.20.37.5/22, 172.16.45.9/20) recalculated and correct.
- Lesson 4 (VLSM): arithmetic only; the allocation of 10.1.0.0/24 and the 232 + 24 = 256 check recalculated and correct.
- Lesson 5 (summarization): RFC 4632 (aggregation and longest-match forwarding); the /22 and /21 examples recalculated and correct.
- Lesson 6 (shortcuts, ipcalc): Debian manpages, ipcalc(1) (an IPv4 netmask and broadcast calculator that takes ADDRESS and NETMASK or prefix).

## Corrections

- Lesson 6, "Using a tool to double-check": the sample `ipcalc` output is shortened, and real output differs by distribution and version (binary columns, wildcard line). The sentence now says so.

## Could not confirm in official documentation

- `show ip route` on Cisco equipment (lesson 5): the Cisco command reference page I tried returned 404 in this run. The command is standard, but it was not confirmed against a Cisco page here.
- The `ipcalc` sample lines: the Debian manual page documents the tool but does not show this exact output.
- The claim that "essentially all" routing protocols in use carry the prefix length (lesson 4) was not checked against a protocol specification.
