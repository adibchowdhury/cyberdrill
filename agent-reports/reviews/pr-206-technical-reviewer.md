[technical-reviewer] verdict: PASS
commit: c53505357ec4bad25a0de9306b34f29aafbd1b2a

- content/lessons/network-engineering/33-wireless-security.md: file name, five lesson titles and order match the curriculum JSON; every lesson has all five sections; no visuals.
- Checked against IEEE 802.11i/802.11w, Wi-Fi Alliance WPA3, RFC 2865, 3579, 3580, 6614, 8110, hostapd and FreeRADIUS docs, Cisco WLC docs: WPA2 CCMP/4-way handshake, offline guessing, KRACK, SAE and forward secrecy, PMF required in WPA3, 6 GHz needing WPA3/OWE, RADIUS UDP 1812/1813 (legacy 1645/1646), hostapd settings, radtest syntax, rogue AP commands, netsh and Test-NetConnection commands are all correct. Addresses are private and secrets are placeholders.
- Nit: accounting is specified in RFC 2866, not RFC 2865. Not blocking.
