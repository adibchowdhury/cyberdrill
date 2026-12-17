[technical-reviewer] verdict: CHANGES NEEDED
commit: 2f3c41ecbfc49d8b7dd062f77b85f204659dbc37

File: content/lessons/cybersecurity/47-directory-and-active-directory-security.md
- Module 47 header and lesson titles/order match cybersecurity.json; sections present; no visuals. Kerberos (TGT 10 hours, 5 minute skew), T1558.003, event IDs 4624/4625/4720/4722/4726/4728/4732/4756/4768/4769/4771/4662/4740/1102, Protected Users, gMSA, krbtgt double reset and the PowerShell cmdlets are accurate (high confidence).

Changes needed:
1. Lesson 1 (Key ideas) and Key terms: "a domain is a security boundary". In AD the forest is the security boundary; a domain is an administrative and replication boundary. Reword both places (for example "a domain is an administrative unit; the forest is the real security boundary").
2. Lesson 4 (In practice): "change management (module 7)". Module 7 is Security Frameworks and Policy; change control is module 15 (Secure Configuration Management).
3. Lesson 5 (last Key ideas bullet): "(modules 6 and 35)" for responding to a suspected domain compromise. Incident response is module 55 (The Incident Response Lifecycle); 35 is alert triage. Use module 55.
