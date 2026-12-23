# Fact check: Cybersecurity module 4 (Networking for Security)

Date: 2026-12-23. Checked by `security`.

## Pages opened

- Lesson 1 (TCP/IP model, tools): Microsoft Learn `arp` and `ipconfig` command pages, man7 `ip-neighbour(8)`, RFC 1918 (private ranges), RFC 5737 and RFC 3849 (documentation addresses).
- Lesson 2 (addresses, ports): IANA Service Name and Transport Protocol Port Number Registry (every port in the table), RFC 6335 (system, user and dynamic port ranges), Linux kernel `ip-sysctl` documentation (`ip_local_port_range`), man7 `ss(8)`, Microsoft Learn `Get-NetTCPConnection`.
- Lesson 3 (DNS): Microsoft Learn `Get-DnsClientCache` and `nslookup` (the `-type=` option), BIND `dig` manual (`-x`), RFC 8484 (DoH), RFC 7858 (DNS over TLS).
- Lesson 4 (HTTP, TLS): RFC 9110 (status codes 200, 401, 403, 404), RFC 8446 (TLS 1.3), RFC 8996 (TLS 1.0 and 1.1 must not be used), RFC 7568 (SSL 3.0 must not be used), RFC 6066 (server_name extension), RFC 6797 (HSTS), RFC 9849 (Encrypted Client Hello), OpenSSL `s_client` manual (`-connect`, `-servername`).
- Lesson 5 (captures): tcpdump manual (`-i`, `-n`, `-w`), Wireshark User's Guide (capture filters versus display filters, `tcp.flags.syn`).

## Corrections

- Lesson 4, Encrypted Client Hello: it said "a newer extension ... not yet used everywhere". It is now a published standard (RFC 9849, March 2026). The text says so, and that it only helps where browser and site both support it.

## Confirmed without change

Port ranges 0-1023, 1024-49151, 49152-65535; Linux default ephemeral range 32768-60999; the `ss -tunap` flags; the private and documentation ranges; the common port table; TLS 1.0 and 1.1 deprecated and SSL broken; TLS 1.3 as current; SNI sent in the clear in the client's first message; the tcpdump and `openssl s_client` options; Wireshark capture and display filters; `nslookup -type=MX`; every port in the common-port table matches the IANA registry.

## Could not confirm

- The HSTS sentence about "downgrading" is a paraphrase of RFC 6797's active-network-attacker threat; the RFC does not use the word.
- Behaviour claims not tied to one document (a neighbour table with two IPs on one MAC suggesting ARP spoofing; beaconing and DGA patterns) are general defensive guidance, not checked against a single official page.
