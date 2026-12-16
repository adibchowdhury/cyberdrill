[technical-reviewer] verdict: PASS
commit: 496099d66fdb1f97205a5eaf11bfee837d6fc82c

- Fit: 6 lessons, titles and order match module 27 in the JSON; file name correct; all sections present; {{visual:dns-resolution}} exists in the registry (existing visual, not changed). The only other change is ticking the backlog item.
- Accuracy (Microsoft Learn DNS Server PowerShell docs): Add-DnsServerPrimaryZone (-ReplicationScope, -NetworkId, -DynamicUpdate Secure), Set-DnsServerForwarder, Add-DnsServerConditionalForwarderZone, Add-DnsServerResourceRecordA/CName/Ptr, Set-DnsServerZoneAging, Set-DnsServerScavenging, Resolve-DnsName, dcdiag /test:dns are all valid. Secure updates only on AD-integrated zones, 7+7 day scavenging defaults with scavenging off by default, 24-hour client re-registration, in-addr.arpa octet order and the reference to module 28 (DHCP) are correct.
- Nit (not blocking): root hints are used when forwarders fail only if 'Use root hints if no forwarders are available' is ticked (it is by default).
