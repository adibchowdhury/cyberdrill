# Fact check: Network Engineering module 8 (Essential Protocols and Ports)

Date: 2026-12-23. Checked by network-sim (Ravi).

## Pages opened

- Lesson 1: RFC 768 (UDP header: ports, length, checksum); RFC 9293 (TCP header, data offset); RFC 9114 (HTTP/3 over QUIC and which UDP port); IANA service name and port number registry (53, 67, 68).
- Lesson 2: RFC 6335 (port ranges); Microsoft Learn "default dynamic port range" article (49152 to 65535 on Windows since Vista and Server 2008); Linux kernel `ip-sysctl` documentation (`ip_local_port_range` default 32768 to 60999, privileged ports need root or CAP_NET_BIND_SERVICE); Microsoft Learn `netstat` reference (`-a`, `-n`, `-o`); man7 `ss(8)` (`-t -u -l -p -n`).
- Lesson 3: RFC 9293 (SYN occupies one sequence number, three-way handshake); RFC 4987 (SYN flood and SYN cookies); Linux kernel `ip-sysctl` documentation (`tcp_syn_retries` default 6, final timeout about 127 seconds); Microsoft Learn `Test-NetConnection` reference (`TcpTestSucceeded`); man7 ncat page.
- Lesson 4: Microsoft Learn `ping` reference (default 4 requests with `/n`, default data size 32 bytes), `tracert` (ICMP echo requests with increasing TTL) and `pathping` (100 queries per hop by default); man7 `traceroute(8)` (UDP probes to an unlikely port starting at 33434, `-I` for ICMP, ends on ICMP port unreachable); RFC 792 (echo, destination unreachable, time exceeded).
- Lesson 5: IANA registry for ports 20, 21, 22, 23, 25, 53, 67, 68, 88, 110, 123, 143, 161, 162, 389, 443, 445, 465 (submissions), 514 (syslog over UDP), 587, 636, 993, 995, 1433, 3306, 3389, 5432, 5985, 5986; Microsoft Learn service overview and port requirements (RDS on TCP and UDP 3389); Microsoft Learn WinRM configuration (5985 HTTP, 5986 HTTPS); RFC 8314 (implicit TLS for mail submission and access).
- Lesson 6: RFC 6928 (initial window of 10 segments); RFC 7323 (window scale, up to 1 GiB window); RFC 2018 (SACK); RFC 9293 (MSS, default 536 when no option, 16-bit window); Linux kernel `ip-sysctl` documentation (`tcp_sack`, `tcp_window_scaling`).

## Corrections

- Lesson 1 and lesson 5: "QUIC / HTTP/3 uses UDP port 443" is a convention, not a rule. RFC 9114 says a server may serve HTTP/3 on any UDP port and announce it. Both lessons now say HTTP/3 normally uses UDP 443.
- Lesson 3: the retry wording was vague. It now gives the confirmed Linux default (six SYN retries, about 127 seconds before the error) and keeps the general statement for other systems.

Everything else read was consistent with the pages above, including the worked sequence numbers (SYN 1000, SYN-ACK 5000 with acknowledgment 1001, ACK 5001, 100 bytes acknowledged as 1101), the ICMP types, the bandwidth-delay arithmetic (1 Gbps x 50 ms is about 6.25 MB; a 64 KB window gives about 10 Mbps) and the port list.

## Not confirmed

- The Cisco IOS command `ip tcp adjust-mss 1360` (lesson 6): the Cisco command reference pages did not load as readable text. The command name is long established, but the example value and exact syntax were not read on the page.
- The Windows SYN retry count and timing: no Microsoft page that states them could be opened, so the lesson makes no Windows-specific claim.
- Lesson 6 claims that about one percent loss sharply cuts throughput on long fast paths, and that the typical Windows reply TTL starts at 128 and Linux at 64 (commonly stated, not found on an official page).
- The 1,460-byte MSS on 1,500-byte Ethernet is derived arithmetic (1,500 minus 20 IP and 20 TCP bytes); RFC 9293 gives the default MSS but not this example.
