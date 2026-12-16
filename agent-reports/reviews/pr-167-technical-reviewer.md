[technical-reviewer] verdict: PASS
commit: e24ce23e6f78a115f89c05a35f2ca0ce21c8d3c9

- 29-first-hop-redundancy.md: file name, five lesson titles and order match the JSON; all sections present; no visuals.
- Checked against RFC 2281, RFC 5798 and Cisco HSRP/VRRP docs: HSRP 224.0.0.2/224.0.0.102 UDP 1985, 3 s/10 s timers, priority 100, virtual MACs 0000.0C07.ACxx / 0000.0C9F.Fxxx, v2 groups 0-4095, track decrement 10; VRRP 224.0.0.18, FF02::12, protocol 112, priority 1-254 and owner 255, MAC 0000.5E00.01xx, preemption on by default, master-down interval. All correct. Worked tracking example (110 minus 20 = 90 below 100) is right.
