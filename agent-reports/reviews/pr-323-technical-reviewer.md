[technical-reviewer] verdict: CHANGES NEEDED
commit: dddc3681b83d2dda6a52484026beccaa9b1c84f5

- content/lessons/cloud-administration/28-network-security-groups-and-firewalls.md, lesson 5 Key ideas (last bullet): 'Turn on NSG flow logs' is out of date. Microsoft stopped allowing new NSG flow logs on 30 June 2025 and retires them on 30 September 2027; the replacement is virtual network flow logs (Network Watcher). Recommend VNet flow logs (or say NSG flow logs are being retired) and keep the firewall logs.
- Lesson 3 Common mistakes: the Internet tag is described as everything 'that is not an Azure-internal range'. Microsoft defines it as the address space outside the virtual network reachable from the public internet, including Azure-owned public IPs. Reword.
- Everything else checked and correct: NSG priority range 100-4096, default rules and numbers, subnet/NIC evaluation order, ASG limits, AWS SG/NACL behaviour, az/aws commands, AzureFirewallSubnet, AzureBastionSubnet /26, Bastion over 443, JIT. Titles and sections match the JSON.
