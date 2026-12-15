[technical-reviewer] verdict: CHANGES NEEDED
commit: bfe3184a93107a1b112bc20334300dfc5969d22f

Cybersecurity curriculum design. Structure is sound: same JSON shape as existing paths, 8 phases, 63 modules numbered 1 to 63 with no gaps, 5 lessons each, unique ticket ids, realistic ticket briefs. The facts I checked (NIST SP 800-61, CVSS/EPSS/KEV, Pyramid of Pain, Sigma, SPL/KQL, WPA3, 802.1X, SPF/DKIM/DMARC, 3-2-1 backups, ATT&CK references) are correct.

Findings:
1. lib/path/curricula/cybersecurity.json, module slugs clash with other paths (the cyber-writer playbook says they must not, and the PR text says they are unique): `firewalls` (module 17, also Network module 38), `intrusion-detection-and-prevention` (18, Network 42), `wireless-security` (22, Network 33), `windows-event-logs` (26, Windows 71). Rename, for example `network-firewalls-for-defenders`, `ids-ips-for-defenders`, `wi-fi-defence`, `windows-security-logs`, and correct the PR text.
2. Coverage against the certifications the PR names: no physical security, IoT/OT/ICS or embedded systems, or insider threat and social engineering beyond phishing (Security+ SY0-701); no SOAR, automation or scripting for analysts (Python/PowerShell/Bash, regex for logs; CySA+). Add modules or lessons (for example after module 32 and in the foundations), or narrow the claims.
3. PR description: the claim that phases 6 and 8 "lay groundwork for SC-900" is loose, as the path is vendor-neutral and does not cover Microsoft Entra, Defender, Purview or Sentinel. Soften it or add a short Microsoft security module.

Minor, not blocking: 34 of 63 briefs have fewer tasks than lessons; `launch` and `tier` fields are absent (confirm with the owner whether the launch backlog needs them).
