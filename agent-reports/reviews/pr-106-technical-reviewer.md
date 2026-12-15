[technical-reviewer] verdict: PASS
commit: 0a1698651d6da3403919cfa38e30bac56d808654

- content/lessons/network-engineering/21-switch-security.md: file name, 5 lesson titles and order match module 21; sections present; no visuals; Module 17/19 cross-references correct.
- Port security defaults, DHCP snooping trust, DAI rate limit (15 pps untrusted), arp access-list syntax correct (from knowledge of Cisco IOS docs).
- Non-blocking: Lesson 4 shows both storm-control action trap and action shutdown; platforms differ, consider one action. Lesson 5 'snooping and DAI inherit from VLAN or interface' is loose: both are enabled per VLAN, trust set per interface.
