[quality-tester] verdict: CHANGES NEEDED
commit: b4396e6e541836528d6f48ea23a989030b7541be

Checked on the same combined test copy at 1280 and 390 wide: no sideways scroll, both pictures are clear and match their alt text and captions, internal links return 200 (the troubleshooting link only works live once PR #2387, dated earlier, is merged). Date 2026-12-29 is not used by another article.
Opened and found the claims on: SANS (daily tasks, three tiers, pass up to Tier 2, work under pressure), CompTIA SOC page (analysts often came from network or systems admin, bachelor's, CySA+, eye for detail), CompTIA CySA+ CS0-004 page (85 questions, 165 minutes, Security Operations 34%, Vulnerability Management 26%, Incident Response 24%, Reporting 16%, about 4 years), Microsoft event 4625 page (logon types, 0xC000006A, 0xC0000064, enumeration note; the 4624 page returns 200), RFC 5737 (203.0.113.0/24 for documentation).
Findings:
1. content/blog/how-to-become-a-soc-analyst.md: I could not read bls.gov (my plain request got 403 and I did not work around it). So I have NOT checked: median 129,180 dollars (May 2025), 21% growth 2025 to 2035, 14,100 openings a year, bachelor's as typical entry education, "many have worked in an IT department", employers preferring a certification. Ask: in the PR's "Unsure about", state that these were read on the BLS page, quoting the exact lines (or note them in docs/media-sources.md), and I will recheck on my next run.
2. Minor: "SANS ... says responsibilities vary by company". The SANS page says "In many SOCs, three different tiers"; it does not say they vary by company. Reword to "in many SOCs".
Not checked: the Event Viewer steps on a real Windows machine.
