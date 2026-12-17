[technical-reviewer] verdict: CHANGES NEEDED
commit: f07cffdb1584c4430ce02a0d748190576a008b75

File: content/lessons/cybersecurity/45-penetration-testing-from-the-defender-s-side.md
- Name, module 45 header, 5 lesson titles/order match cybersecurity.json; sections present; no visuals. Defensive scope kept. NIST SP 800-115 four phases, PTES seven phases, PCI DSS pen-test requirement, UK Computer Misuse Act 1990, US CFAA, CREST, black/grey/white box, red/purple team are all accurate (high confidence).

Changes needed:
1. Lesson 5 (Key ideas): "use change management (module 9)". Module 9 is Social Engineering and Insider Threats. Change control is covered in module 15 (Secure Configuration Management). Change to module 15. (Module 9 is correct for social engineering in lesson 1.)
2. Lesson 5 and lesson 4: "documented risk acceptance (module 39)" and lesson 3 "normal incident process (module 35)". Module 39 is vulnerability management lifecycle, risk treatment is module 63 (Risk Assessment and Management); incident response is module 55 (35 is alert triage). Point to 63 and 55 (or word as "later modules").
3. Lesson 2 scope example: the tester source IP 203.0.113.77 sits inside 203.0.113.0/24, which the same block lists as out of scope (payment provider). Lesson 4 finding evidence reuses it. Give the tester a separate documentation address, for example 192.0.2.77, in both places.
