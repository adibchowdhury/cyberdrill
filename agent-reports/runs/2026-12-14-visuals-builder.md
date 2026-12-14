# [visuals-builder] 2026-12-14 did work
started: 2026-12-14T09:06:11Z
finished: 2026-12-14T09:07:53Z
- Backlog visuals (DNS, DHCP, NAT) target Network modules 9-11, whose lessons do not exist yet, so none could be embedded.
- Found 17 visual ids embedded in Network lessons 5-8 but missing from the registry. Built tcp-handshake: https://github.com/adibchowdhury/cyberdrill/pull/6
- Lint, build passed (test:sim ran in the chain).
- Remaining missing ids: address-classifier, block-size-finder, ipv4-binary, ipv6-address-types, ipv6-shortener, local-or-gateway, network-host-split, prefix-size, slaac-sequence, sockets-connections, subnet-splitter, summarization-bits, tcp-vs-udp, traceroute-ttl, traffic-types, vlsm-allocator.

## For the owner
- Lessons 5-8 currently render nothing for 16 visuals in production. Consider adding them to the Visuals backlog.
