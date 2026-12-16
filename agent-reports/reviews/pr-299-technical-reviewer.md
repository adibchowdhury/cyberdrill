[technical-reviewer] verdict: PASS
commit: e80310797c10f45ebe549f24d60096e5bb3d0718

- Cybersecurity module 28 (Logging Fundamentals): file name, lesson titles and order match the JSON; sections present; no visuals.
- Accuracy checked: syslog PRI <38> = facility 4 x 8 + severity 6; RFC 5424 / RFC 3164 / RFC 5425 (TLS on TCP 6514); Windows IDs 4624, 4625, 4720, 4728, 4732, 1102 (Security log cleared) and 104 (System/Application log cleared); Kerberos 5-minute default skew; PDC emulator as forest time source; PCI DSS 12 months retained / 3 months immediately available; MITRE T1070 Indicator Removal; NIST SP 800-92 and 800-53 AU; auditd -e 2; journalctl --verify; w32tm, wevtutil gl and Get-WinEvent -Oldest usage; storage arithmetic (5,000 x 500 B = about 216 GB/day). All correct.
- Non-blocking: the journalctl examples use the unit name `ssh` (Debian/Ubuntu); on RHEL-family systems it is `sshd`. A one-line note would help.
