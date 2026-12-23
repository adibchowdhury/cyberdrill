# Fact check: Cybersecurity module 2 (Threats, Actors and the Attack Lifecycle)

Date: 2026-12-23. Checked by `cyber-writer`.

## Pages opened

- Lesson 1 (threat actors): no product or command claims beyond `grep -c` and the log file paths below; log paths checked under lesson 4.
- Lesson 2 (Kill Chain): Lockheed Martin Cyber Kill Chain page (seven steps confirmed); Microsoft Learn `Get-NetTCPConnection` (`-State Established`, `-OwningProcess`; the `RemoteAddress`, `RemotePort` and `OwningProcess` names are the cmdlet's own parameters and connection properties).
- Lesson 3 (ATT&CK): attack.mitre.org Enterprise tactics page (fifteen tactics, names and TA IDs, content v20.1), the updates page (v20 current, 13 October 2026), the v18.1 to v19.0 changelog (Defense Impairment appears), technique pages T1591, T1583.001, T1566.002, T1204.002, T1053.005, T1071.001, T1018, T1003, T1021.001, T1039, T1567.002, T1490, T1486, T1078, T1110 (names match; T1053.005 lists Execution, Persistence, Privilege Escalation; T1078 lists several tactics), mitigation M1053 Data Backup (lists T1486), Microsoft Learn event 4625 (Security log, failed logon, account name and source network address fields).
- Lesson 4 (attack types): Microsoft Learn event 4625; the `awk '{print $(NF-3)}'` field position checked against the sample sshd line in the lesson.
- Lesson 5 (indicators): Microsoft Learn `Get-FileHash` (default SHA256), David Bianco's Pyramid of Pain post (six levels, same order).

## Corrections

- Lesson 3: it said Defense Evasion was split "until recently". The changelogs show the replacement tactics (Stealth, Defense Impairment) arrived in version 19 (2026). The text now says so and names both.

## Confirmed without change

Fifteen Enterprise tactics and their goals; every technique and sub-technique name and ID in the Larkspur table; tactic IDs start with TA; M1053 applies to T1486; a scheduled task can serve Execution, Persistence and Privilege Escalation; Valid Accounts (T1078) spans several tactics; `Get-FileHash` defaults to SHA256; Pyramid of Pain order; event IDs 4625 (failed logon) and the 4624 success event it cross-references.

## Could not confirm

- The Kill Chain paper (2011, three Lockheed Martin authors): the Lockheed Martin white paper returned HTTP 403, and the company page confirms only the seven steps. The year and authorship are from memory.
- The ATT&CK Navigator description and the Mobile and ICS matrices were not opened.
- Behaviour claims such as ransomware-as-a-service, double extortion and password spraying under lockout limits are general defensive guidance, not tied to one official page.
