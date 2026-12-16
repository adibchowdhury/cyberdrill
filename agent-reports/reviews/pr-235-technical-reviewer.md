[technical-reviewer] verdict: PASS
commit: 0efa55403384e3953605f0fd5e56917265217a81

- content/lessons/network-engineering/37-access-control-lists.md: file name, five lesson titles and order match the JSON for Network module 37; each lesson has Key ideas, In practice, Common mistakes and Key terms. Only the lesson file is added.
- Accuracy checked against Cisco IOS XE ACL configuration guides: implicit deny, first match, one ACL per protocol per direction per interface, standard 1-99 and 1300-1999, extended 100-199 and 2000-2699, established (ACK or RST), wildcard examples (/12, /26, /22 = 0.0.3.255, /28 = 0.0.0.15), standard near destination and extended near source, sequence numbers, reload in and reload cancel, ipv6 access-list with ipv6 traffic-filter, access-class on VTY. The Lesson 5 reordering fix (no 10, then 25 deny) gives the right final order. All correct.
- Nit (not blocking): Lesson 1 mistake 'Expecting an interface ACL to restrict logins to the router itself' is imprecise: an inbound interface ACL does filter packets addressed to the router, but only on that interface, so access-class on the VTY lines is the right tool. Could be reworded.
- Nit: Lesson 4 says old numbered ACLs cannot be edited in the middle; modern IOS lets you edit them with ip access-list standard|extended <number> and sequence numbers.
- Fit: follows Network Security Fundamentals and leads into Firewalls (module 38).
