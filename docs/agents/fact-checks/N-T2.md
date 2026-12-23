# Fact check: Network Engineering module 2 (The OSI and TCP/IP Models)

Date: 2026-12-23. Checked by network-sim (Ravi).

## Pages opened

- Lesson 1: Microsoft Learn `ping` reference (default of 4 echo requests, `/n`); RFC 792 (ICMP echo and echo reply).
- Lesson 2: IANA Service Name and Transport Protocol Port Number Registry (ssh 22, domain 53, http 80, https 443, bootps 67, bootpc 68); Microsoft Learn `ipconfig` reference (`/all` shows the full configuration).
- Lesson 3: RFC 1122 section 1.1.3 (application, transport, internet and link layers; the application layer combines the OSI application and presentation layers); RFC 2131 (DHCP uses UDP, server port 67, client port 68, client broadcast before it has an address); RFC 9293 (three-way handshake, initial sequence numbers); Microsoft Learn Test-NetConnection reference (`-Port`, `TcpTestSucceeded`); Ncat reference (`-z` zero-I/O mode).
- Lesson 4: RFC 894 (Ethernet payload of 1500 octets); RFC 791 (TTL, 20-octet typical internet header); RFC 9293 (TCP header, Data Offset minimum 5 words = 20 bytes); RFC 1812 (router decrements TTL by at least one); Microsoft Learn `tracert` (incrementing TTL, ICMP time exceeded) and `arp -a` references.
- Lesson 5: Microsoft Learn `ping`, `ipconfig`, `arp`, `nslookup` references; Linux `ip-link` and `ip-address` man pages (`ip link`, `ip addr`).

## Corrections

- Lesson 1: "This sends four test messages" is true for the Windows default only; now says so and notes that Linux ping runs until stopped.
- Lesson 3: "Application layer covers everything OSI calls layers 5, 6 and 7" now follows RFC 1122, which says the application layer combines the OSI application and presentation layers, and notes the usual mapping that also includes session.
- Lesson 3: the reason DHCP uses UDP ("a lightweight message is enough") is not given in RFC 2131; replaced with what the RFC states (UDP, ports 67 and 68, broadcast before an address exists).
- Lesson 3: removed the unsourced account of OSI being "designed by committee" and of who had switched by when; kept the claim the sources support.

## Not confirmed

- ISO/IEC 7498-1 as the publication of the OSI model: the ISO page did not load (blocked), so the lesson's statement that ISO published it was not checked against ISO.
- The Ethernet header and FCS trailer layout comes from IEEE 802.3, which is paywalled and was not opened.
- Placement of TLS at the presentation layer is a convention, not defined by an official source; the lesson already says it fits no layer perfectly.
- The mnemonic "Please Do Not Throw Sausage Pizza Away" is a teaching aid, not sourced.
