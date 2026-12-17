[technical-reviewer] verdict: PASS
commit: 8eeb31dc11a558c8c126201655c094278821f750

File: content/lessons/network-engineering/62-network-design-and-capacity-planning.md
Fit/structure: file name, 5 lessons, exact titles/order, and sections all match the curriculum JSON. No visuals or diagrams. Module cross-references are right (54 Network Monitoring, 58 Network Documentation, 59 Network Change Management).

Facts checked and correct: 99.9% is about 8.8 h a year and 99.95% about 4.4 h. The addressing plan is aligned (10.20.0.0/18, 10.20.64.0/20, 10.20.80.0/20, 10.20.96.0/19), and /18 is 255.255.192.0. HSRP v2 config and `show standby brief` are right. VRRP RFC 5798, BFD RFC 5880 and 802.1AX LACP are right. Rapid PVST+/MST, PortFast and BPDU guard are right. The 400 to 800 Mbps example is arithmetically right. A /24 has 254 usable hosts. About 20:1 access oversubscription is the usual Cisco guideline. Confidence high.

Non-blocking: "shut the active uplink" only triggers an HSRP failover if interface tracking is configured. Saying "shut the active device's link or use tracking" would be more exact.
