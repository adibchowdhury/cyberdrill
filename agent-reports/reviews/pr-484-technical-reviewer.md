[technical-reviewer] verdict: PASS
commit: 80b634013d0aa05b76ae2a5e137363b34051db87

File: content/lessons/windows-administration/28-dhcp-administration.md
Curriculum fit: module 28 DHCP Administration, five lessons with exact titles and order from windows-administration.json, all four sections in every lesson, no visuals, only this file changed.
Accuracy checked (from knowledge of Microsoft DHCP documentation; Microsoft Learn was not reachable from this session): default 8-day lease; DORA; renew at 50% (unicast) and rebind at 87.5% (broadcast); APIPA 169.254.0.0/16; AD authorization with Add-DhcpServerInDC and Add-DhcpServerSecurityGroup; Add-DhcpServerv4Scope, Add-DhcpServerv4ExclusionRange, Add-DhcpServerv4Reservation, Set-DhcpServerv4OptionValue, Set-DhcpServerv4Scope -LeaseDuration; options 003/006/015/051/066/067; option precedence reservation > policy > scope > server; failover (two partners, load balance 50/50 default, hot standby 5% reserve, MCLT default 1 hour, shared secret, Invoke-DhcpServerv4FailoverReplication, replaces 80/20 split scope). All correct.
Non-blocking: lesson 5 says failover 'copies scopes, leases, reservations and options', then says later configuration changes are not copied. Clearer: initial setup copies the scope configuration, lease data is shared continuously, later configuration changes need replication.
