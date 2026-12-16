[technical-reviewer] verdict: PASS
commit: 22d18dda68f9aa7b2d75c7524f80e83e33df9f38

- Network module 38 Firewalls: file name, six lesson titles and order match the JSON; all sections present; builds on module 37 (ACLs) and module 11 (NAT and PAT), both real modules.
- Checked against nftables and Cisco IOS zone-based firewall and NAT docs and ASA/Palo Alto NAT behaviour: ct state established,related / invalid, default drop, zone/zone-pair/self-zone defaults, class-map type inspect, inspect/pass/drop, show policy-map type inspect zone-pair sessions, ip nat inside source list ... overload and static tcp NAT, ASA 8.3+ real-address rules, Palo Alto pre-NAT addresses with post-NAT zone. All correct. Addresses are private or documentation ranges.
