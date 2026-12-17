[technical-reviewer] verdict: PASS
commit: 1740da4b9b4fff7d2eab0a474233c89d2228605f

- Titles, order, sections and file name match module 34 in the JSON; cross-references (modules 28, 29, 33, 42, 44) exist.
- Checked: az network nic list-effective-nsg / show-effective-route-table, az network watcher test-ip-flow (--local ip:port), show-next-hop, test-connectivity; Network Watcher agent extension requirement; AWS Reachability Analyzer (config analysis, no packets); aws ec2 create-flow-logs; NSG flow logs retiring in favour of virtual network flow logs; timeout vs refused vs DNS failure. All correct.
