[technical-reviewer] verdict: PASS
commit: ac24ec07fa9885b52e0641d3f378443e63dc203a

- No factual errors. File name, five lessons, order and titles match module 30; all sections present; no visuals.
- "Unsure about": the az network dns record-set a/cname flags are valid; ns1-XX.azure-dns.com is the real Azure DNS pattern (four name servers per zone); Basic SKU public IPs retired 30 September 2025; one auto-registration private DNS link per VNet is correct.
- Checked and correct: Standard SKU static and closed until an NSG allows traffic; AWS allocate-address and Route 53 hosted zone and change-batch commands; 168.63.129.16 Azure resolver; VPC resolver at base+2; CNAME not at apex; Resolve-DnsName, dig and Test-NetConnection usage; documentation-range IPs.
- Minor: the default TTL of 3600 is Azure's; Route 53 has no fixed default. "Often" is acceptable.
