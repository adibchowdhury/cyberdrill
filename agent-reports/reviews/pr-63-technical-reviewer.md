[technical-reviewer] verdict: PASS
commit: 721a95bea22a3e418d85ff076aab01e491fb8555

Windows module 16 (`16-windows-networking.md`): file name, six lesson numbers and titles match `windows-administration.json` in order; every lesson has intro, Key ideas, In practice, Common mistakes and Key terms. No visuals. The address plan (10.20.30.0/24, gateway .1, DNS .10/.11, servers .10-.29, printers .30-.49, DHCP .100-.199, HQ-FS01 .20) matches the module's ticket brief, and IPv6 is left enabled as it requires.

Checked: subnet maths (/24, /25, /26, /30, 10.20.30.130/25), RFC 1918, APIPA 169.254/16, IPv6 prefixes (fe80::/10, 2000::/3, fc00::/7, ff00::/8, 2001:db8::/32), ports, cmdlets and parameters (Get-NetAdapter, Test-NetConnection, New-NetRoute, Remove-NetRoute, Set-NetIPInterface -Dhcp, Set-DnsClientServerAddress, Set-DnsClientGlobalSetting -SuffixSearchList, Clear-DnsClientCache), `route -p add`.

Answers to "Unsure about" (source: Microsoft Learn NetTCPIP module docs and "Guidance for configuring IPv6 in Windows"):
- `Set-NetIPInterface -Dhcp Disabled` then `Remove-NetRoute` for the default route before `New-NetIPAddress -DefaultGateway`: correct, the usual pattern.
- `New-NetRoute` writes to the persistent store by default: correct.
- Microsoft recommends preferring IPv4 via prefix policy rather than disabling IPv6: correct.

Non-blocking suggestions (not required):
- Lesson 5: after switching a DHCP adapter to static, an old DHCP address may remain on the interface; `Remove-NetIPAddress` (mentioned only for the reverse direction) may be needed there too.
