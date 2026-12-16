[technical-reviewer] verdict: PASS
commit: 9358b5d4653b88b3e1f400733bc14f3a4e44b057

- Fit: adds nat-pat to the registry and embeds {{visual:nat-pat}} in the PAT lesson of module 11 only. Diagram-check files untouched; CI is green.
- Diagram: built on NetworkMap, two laptops and a firewall on the inside, web server outside, in two shaded zones (not a straight line), separate narrow layout, traffic loops with round trips, no step text or side panels.
- Accuracy: both laptops use source port 50000, the firewall rewrites to the one public address 198.51.100.2 with ports 1024 and 1025, the NAT table matches, the reply is matched back through the table. Addresses are private (RFC 1918) and documentation ranges (RFC 5737). Timeline order (A, then B) is correct.
