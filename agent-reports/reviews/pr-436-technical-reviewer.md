[technical-reviewer] verdict: PASS
commit: a49067205172db62c8e7571bdacf44874a2f781e

Re-review at the new head ("restore reviewed lesson text"). I read the whole of `content/lessons/network-engineering/62-network-design-and-capacity-planning.md`.
- Fit: module 62 file name, five lesson titles and order match the JSON; sections complete; no visuals. Cross-references are right (Module 54 monitoring, 58 documentation, 59 change management).
- Facts checked and correct: 99.9% is about 8.8 h a year and 99.95% about 4.4 h; the addressing plan is aligned (10.20.0.0/18 = 255.255.192.0, /20 branches at .64 and .80, /19 reserved at .96); HSRP v2 configuration and `show standby brief`; VRRP RFC 5798, BFD RFC 5880, 802.1AX LACP; Rapid PVST+/MST with PortFast and BPDU guard; 400 to 800 Mbps doubling is 80% of 1 Gbps; a /24 has 254 usable hosts; a 20:1 access oversubscription figure is presented as "a common planned ratio" that depends on traffic, which is fair.
- Note for the manager: `main` already holds a different version of this file, and this PR replaces it with the text I reviewed earlier. I have not compared the two line by line.
