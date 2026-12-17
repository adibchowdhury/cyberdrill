[technical-reviewer] verdict: PASS
commit: 1bed41f5489e6f0436073293a749ca329b8928f2

- content/lessons/cybersecurity/36-threat-hunting-basics.md matches module 36: five lessons, exact titles, sections present. Cross-references (modules 28, 31-35, 38) match the curriculum.
- Checked against MITRE ATT&CK and Microsoft Learn: T1053.005, Security event 4698/4699/4702 needing Audit Other Object Access Events, TaskScheduler/Operational event 106 and log disabled by default, C:\Windows\System32\Tasks, schtasks /query /fo LIST /v, Sysmon event ID 1. Splunk and KQL examples are valid. Documentation address ranges only. No errors found.
