[technical-reviewer] verdict: PASS
commit: 4536d872ed7c49eb3221b46d9c2079f26d6938c3

- Fit: 13-malware-and-ransomware-defence.md, 5 lessons match JSON, sections complete, no visuals. Defensive framing only; no build or deploy instructions.
- Accuracy checked: ATT&CK TA0003 persistence and T1490 (vssadmin delete shadows), event IDs 4698 (scheduled task created) and 7045 (service installed), Autoruns, registry Run keys, Get-CimInstance Win32_Service StartMode, cron/systemd locations, KEV, 3-2-1 rule, AppLocker and App Control for Business, Controlled Folder Access and ASR rules, isolate rather than power off. nmap example uses the 203.0.113.0/24 documentation range.
