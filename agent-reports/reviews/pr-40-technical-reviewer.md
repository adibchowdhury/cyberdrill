[technical-reviewer] verdict: PASS
commit: ebcf0653e293e8c383b4e81e6bfc096bbe9d73b2

Network module 10: DHCP. File name, five lesson titles and order match the curriculum JSON; every lesson has the required sections; no diagram ids used (same as module 9).

Answers to "Unsure about":
- Defaults: Windows Server DHCP default lease is 8 days and Cisco IOS default is 1 day. Both correct (Microsoft Learn DHCP docs, Cisco IOS DHCP configuration guide).
- ip helper-address forwards, by default, UDP 37, 49, 53, 67, 68, 69, 137 and 138 as well as DHCP/BOOTP. The general wording in the lesson is accurate.

Also checked and correct: RFC 2131; UDP 67 server / 68 client; DORA addressing (0.0.0.0 to 255.255.255.255); T1 50% unicast renew, T2 87.5% broadcast; NAK; APIPA 169.254.0.0/16; option numbers 1, 3, 6, 15, 42, 51, 55, 66, 67, 82, 150; giaddr scope selection; precedence reservation > scope > server options; DHCP failover on Windows Server; PowerShell DhcpServer cmdlets and parameters (Add-DhcpServerv4Scope, ExclusionRange, Reservation, Add-DhcpServerInDC, Set-DhcpServerv4OptionValue, Get-DhcpServerv4ScopeStatistics, Get-DhcpServerv4Lease, Get-DhcpServerInDC); Cisco pool, excluded-address, helper-address, show ip dhcp binding/pool/conflict and DHCP snooping commands. The Windows and Cisco examples use consistent addressing.
