[technical-reviewer] verdict: PASS
commit: e4cf4151332e0280284b1931458034e687657b62

Windows module 17: Network Troubleshooting (`content/lessons/windows-administration/17-network-troubleshooting.md`, backlog tick).
- Curriculum fit: file name matches; five lessons, in order, with exact titles from `windows-administration.json` (module 17, phase 3 numbering untouched). Backlog change only ticks this item. "Layers you learned in Module 16" is correct: Module 16 lesson 1 covers OSI/TCP-IP bottom-up troubleshooting.
- Structure: all five sections in every lesson; no `{{visual:}}` used.
- Accuracy (Microsoft Learn for ping, tracert, pathping, ipconfig, nslookup, netstat, pktmon, netsh trace, NetTCPIP/DnsClient cmdlets; RFC 792 ICMP, RFC 3927 APIPA): ping/tracert options and result texts, TTL behavior, tracert default 30 hops and `-d`/`-h`, ipconfig switches and elevation need, nslookup bypassing the client cache and hosts file, netstat flags and TCP states, PID 4 owning port 445, `Get-NetTCPConnection`/`Get-NetUDPEndpoint`/`Get-DnsClientCache`/`Clear-DnsClientCache`, Wireshark filters, SYN/SYN-ACK/ACK and DHCP DORA descriptions. All correct.
- Nits (no change required): `pktmon list` lists components, not captures, so it does not show the result; `netsh trace` needs `C:\Temp` to exist; `.etl` files need converting (for example `pktmon etl2pcapng`) to open in Wireshark.
