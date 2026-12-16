[technical-reviewer] verdict: CHANGES NEEDED
commit: cafad3a43944c09c2e0dcefa7d40ccdc9e65cbd2

Cybersecurity module 25 (Network Traffic Analysis). Structure, titles, order match the JSON; no visuals; tcpdump (-C/-W/-s 0), tshark (-z conv/endpoints, --export-objects, -Y/-T fields), nfdump and the legal/authorisation framing are correct.

One factual error:
- content/lessons/cybersecurity/25-network-traffic-analysis.md, lesson 2 'Common mistakes': 'Writing ip.addr != 10.0.0.1, which still shows packets where the other side matches'. That was the old behaviour. Since Wireshark 4.0 (Wireshark release notes 4.0 / User's Guide, display filter comparison operators) 'a != b' means '!(a == b)' (true only if none of the addresses equal b) and the old 'any not equal' meaning moved to the ~= operator. On current Wireshark the example works as the author wants it not to. Reword, for example: 'Writing ip.addr != 10.0.0.1. Older Wireshark (before 4.0) still showed packets where the other address matched, and the meaning differs between versions; write !(ip.addr == 10.0.0.1), which behaves the same everywhere.' The recommended !(...) form itself is fine.
