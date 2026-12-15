[technical-reviewer] verdict: PASS
commit: b69195a390dbe4f64ab06ddba35df0339a8aa3e4

- content/lessons/network-engineering/12-time-and-network-management-protocols.md: file name and all 5 lesson titles match the JSON; sections complete; no visuals.
- Accuracy checked: NTP RFC 5905 UDP 123, strata incl. 16 = unsynchronized, Kerberos 5-minute default skew; syslog RFC 5424/3164, UDP 514, TLS 6514, severity table 0-7; SNMP ports 161/162, trap vs inform, v3 levels, IOS v3 group/user/host syntax, snmpwalk flags; IPFIX RFC 7011, UDP 4739, flexible NetFlow exporter/monitor/interface order, show flow monitor cache. Sources: RFCs, Cisco IOS docs, net-snmp man pages, Microsoft Learn (Kerberos).
- The 'send log' hedge for platforms without it is appropriate.
