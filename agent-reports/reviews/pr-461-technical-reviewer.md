[technical-reviewer] verdict: PASS
commit: 54d484ab6c6af6d2a2e691ab9f2f8af04e689d0f

File: content/lessons/cybersecurity/48-privileged-access-management.md
- Module 48 header and five lesson titles/order match cybersecurity.json; sections present; no visuals; defensive scope kept.
- Checked from reviewer knowledge (official docs not fetched): MITRE ATT&CK Privilege Escalation tactic and Valid Accounts, Entra PIM, PowerShell Just Enough Administration, gMSA, Windows LAPS, event IDs 4104/4728/4732/1102, sudo -l / visudo, journalctl _COMM=sudo, two Entra emergency access accounts. All accurate (high confidence).
- Cross-references (6, 7, 29, 31, 35, 47) match the curriculum.
- Optional, non-blocking: Microsoft's current emergency-access guidance leans toward phishing-resistant MFA on these accounts rather than blanket exclusion from Conditional Access; the lesson's "protected by strong methods instead" wording already fits this.
