[technical-reviewer] verdict: PASS
commit: 1f6f3f59d609ec5db7fa50d341d213f5ef2e9056

- Windows module 35 Time Synchronization: file name, five lesson titles and order match the JSON; all sections present; consistent with the project brief (HQ-DC01 PDC emulator syncs from pool.ntp.org, members follow the hierarchy, skew under 5 minutes).
- Checked against Microsoft Learn (Windows Time service tools and settings, Kerberos policy): 5-minute default skew, TGT 10 h / 7 day renewal, KRB_AP_ERR_SKEW, w32tm /query /status|/source|/configuration|/peers, /stripchart /dataonly, /monitor, /resync /rediscover, /config /manualpeerlist /syncfromflags:manual|domhier /reliable:yes /update, /register /unregister, Type values NT5DS/NTP/AllSync/NoSync, flags 0x8 and 0x1, UDP 123, non-domain default time.windows.com, PDC emulator at the top of the forest root, Get-ADDomain/Get-ADForest/Get-ADDomainController -Discover -Service TimeService, netdom query fsmo, klist purge. All correct.
- The sc query change in the cmd block is fixed. Only docs/agents/backlog.md changed outside the lesson, to tick the item.
