# Fact check: Network Engineering module 3 (Ethernet and Switching Basics)

Date: 2026-12-23. Checked by network-sim (Ravi).

## Pages opened

- Lesson 1: IEEE Registration Authority OUI list (00-15-5D is Microsoft Corporation); RFC 7042 (Group bit 01 and Local bit 02 of the first byte); IANA IEEE 802 numbers registry (EtherType 0x0800 IPv4, 0x0806 ARP, 0x86DD IPv6); Microsoft Learn `getmac` and `ipconfig` references.
- Lesson 2: nothing official on the MAC aging default could be opened (see below).
- Lesson 3: no official page was opened for collision and broadcast domains or CSMA/CD (textbook material); the Cisco duplex page above covers late collisions.
- Lesson 4: RFC 826 (ARP), RFC 5227 (ARP announcements, the standard form of gratuitous ARP); Microsoft Learn `arp` reference.
- Lesson 5: Cisco "Configuring and Troubleshooting Ethernet 10/100/1000Mb Half/Full Duplex Auto-Negotiation" (late collisions on the half-duplex side, runts on the full-duplex side, both sides auto or both fixed).
- Lesson 6: RFC 1191 (ICMP type 3 code 4, "fragmentation needed and DF set", next-hop MTU); RFC 8200 and RFC 8201 (IPv6 routers never fragment, ICMPv6 Packet Too Big); RFC 4443 (Packet Too Big is type 2); RFC 2516 (PPPoE MRU at most 1492); RFC 879 and RFC 9293 (MSS); RFC 894 (1500-byte Ethernet payload); Microsoft Learn `ping` reference (`/f` sets Do not Fragment, `/l` sets data size); Cisco Catalyst 9300 command reference, `system mtu` (1500 to 9198, default 1500); Linux `ip-link` man page.

## Corrections

- Lesson 5: the lesson said the full-duplex side of a mismatch shows CRC errors and runts and the half-duplex side shows collisions. Cisco says late collisions and FCS/alignment errors appear on the half-duplex side and runts on the full-duplex side. The text, the "what to look for" sentence and the key idea now say that.
- Lesson 5: "setting both ends to fixed values avoids this, and so does leaving both on automatic" now states Cisco's rule (both auto or both off).
- Lesson 3: "the switch stores each frame" implied store-and-forward only; replaced with wording that holds for any switching method.
- Lesson 2: "300 seconds on most Cisco switches" now "the usual default ... which an administrator can change".
- Lesson 6: "some use `system mtu` or `system jumbomtu`, some need a reload" replaced with the confirmed `system mtu` range and default for Catalyst 9300.

## Not confirmed

- The 300-second MAC aging default and the "MAC flapping" log message: the Cisco command reference pages for them returned 404 or could not be opened.
- The 46-byte minimum payload and 64-byte minimum frame, the 14-byte header and 4-byte FCS, and the 1,518 and 1,522 byte maximums: IEEE 802.3 and 802.1Q are paywalled.
- 1000BASE-T autonegotiation being mandatory, and a port that sees no negotiation pulses assuming half duplex: IEEE 802.3 not opened; the Cisco page confirms the both-auto-or-both-fixed rule but not the parallel detection detail.
- The PowerShell properties `FullDuplex` (Get-NetAdapter) and `NlMtu` (Get-NetIPInterface): the Microsoft Learn cmdlet pages do not list them, so the exact output was not confirmed.
- Dynamic ARP Inspection, Get-NetNeighbor, `ip neigh` and `ethtool` behaviour were read from memory, not from open pages. `show ip arp` was not opened.
- ARP cache lifetimes, jumbo frames of about 9,000 bytes and baby giants of about 1,600 bytes are vendor-dependent and not in a standard.
