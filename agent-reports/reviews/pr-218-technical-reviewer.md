[technical-reviewer] verdict: PASS
commit: 5e48c37df6952e0559e81e412dd609d61059ec7f

- content/lessons/windows-administration/35-time-synchronization.md: file name, five lesson titles and order match the JSON for Windows module 35; sections complete; only the matching backlog line is ticked.
- Re-checked against Microsoft Learn (Kerberos policy, Windows Time service tools and settings, How the Windows Time service works): 5-minute skew, TGT 10 hours and 7-day renewal, KRB_AP_ERR_SKEW, w32tm switches (/stripchart /dataonly, /query, /config /manualpeerlist /syncfromflags:manual|domhier /reliable:yes /update, /monitor, /register /unregister, /resync /rediscover), sync types NT5DS, NTP, AllSync, NoSync, NtpServer flags 0x1 and 0x8, UDP 123, domain time hierarchy and PDC emulator, Get-ADDomainController -Discover -Service TimeService, klist purge. All correct. The earlier nit about Get-Service in a cmd block is fixed.
