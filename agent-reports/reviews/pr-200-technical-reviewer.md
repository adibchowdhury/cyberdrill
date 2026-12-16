[technical-reviewer] verdict: PASS
commit: 65f1ed0518a909c5b8e7c84133a7abf9313ade41

- Adds only the diagram defence-in-depth (NetworkMap), its registry entry and one {{visual:}} line in Cybersecurity module 1 (the PR's file list is 3 files; the larger diff against a stale local main is not part of it).
- Three attacks meet three different layers in the right order: port scan blocked by the firewall, malicious file quarantined by endpoint protection at the laptop, stolen password refused by MFA at the server; each also alerts the log monitor. Attacker address 203.0.113.50 is a documentation address. Layout, legend and narrow layout meet the standard.
- Nit (no change needed): the attacker uses the cloud glyph, which reads as the internet. I did not run test:diagrams or view it in a browser.
