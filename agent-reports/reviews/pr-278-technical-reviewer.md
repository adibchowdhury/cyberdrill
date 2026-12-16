[technical-reviewer] verdict: PASS
commit: 10eceaf2e2f1432e6ce347bc96ed86894ea8de6d

Network module 42 (Intrusion Detection and Prevention). Structure, titles, order match the JSON; no visuals. Checked: IDS passive versus IPS inline, fail-open/closed, SPAN config on Catalyst, Snort rule header/options and local sid range (1,000,000+), Suricata threshold.config suppress/threshold syntax, iptables NFQUEUE with suricata -q and --queue-bypass behaviour, EVE JSON jq query. The text correctly warns that syntax differs between Snort 2, Snort 3 and Suricata.
