# Module 31: Network Security Groups and Cloud Firewalls

A subnet gives servers an address; it does not decide who may talk to them. This module covers the filters that do: Azure network security groups, AWS security groups and network ACLs, and the managed firewalls that sit above them. It ends with the most common cloud finding in practice, management ports open to the internet, and how to close it without locking yourself out.

## Lesson 1: Network security groups and rules

A network security group (NSG) is a list of allow and deny rules that filters traffic to and from Azure resources in a virtual network. It is the basic firewall of an Azure network.

### Key ideas
- An NSG is a **separate resource** that you attach (associate) to a **subnet**, to a **network interface (NIC)**, or both. Creating one does nothing until it is associated.
- Each rule matches on five things: **source**, **source port**, **destination**, **destination port** and **protocol** (TCP, UDP, ICMP or any). It then has an **action**, Allow or Deny, a **direction**, Inbound or Outbound, and a **priority**.
- NSGs are **stateful**. If you allow a connection in, the reply is allowed out automatically, and the other way round. You do not write a rule for the return traffic.
- A source or destination can be an IP address, a CIDR range, a service tag, or an application security group (lesson 3).
- When an NSG is on both the subnet and the NIC, **both** must allow the traffic. Inbound traffic is checked by the subnet NSG first, then the NIC NSG. Outbound traffic is checked in the opposite order.
- NSGs filter at layers 3 and 4: addresses, ports and protocols. They do not read web requests or know which URL a client asked for.
- Keep NSG rules in version control or a template where you can. Rules edited by hand in the portal are the hardest to audit.
- In AWS the matching idea is the **security group**, covered in lesson 4.

### In practice
- Create an NSG and a rule that allows HTTPS from anywhere:

```bash
az network nsg create --resource-group rg-net --name nsg-web --location westeurope
az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name allow-https-in \
  --priority 200 --direction Inbound --access Allow --protocol Tcp \
  --source-address-prefixes Internet --source-port-ranges '*' \
  --destination-address-prefixes '*' --destination-port-ranges 443
```

- Associate it with a subnet:

```bash
az network vnet subnet update --resource-group rg-net --vnet-name vnet-orders --name snet-web --network-security-group nsg-web
```

- The same rule in PowerShell:

```powershell
$rule = New-AzNetworkSecurityRuleConfig -Name allow-https-in -Priority 200 -Direction Inbound -Access Allow `
  -Protocol Tcp -SourceAddressPrefix Internet -SourcePortRange * -DestinationAddressPrefix * -DestinationPortRange 443
New-AzNetworkSecurityGroup -Name nsg-web -ResourceGroupName rg-net -Location westeurope -SecurityRules $rule
```

- List the rules to review what is there:

```bash
az network nsg rule list --resource-group rg-net --nsg-name nsg-web --output table
```

### Common mistakes
- Creating an NSG and forgetting to associate it. The rules exist, but nothing is filtered.
- Writing a rule for the reply traffic. NSGs are stateful, so it is not needed and only widens access.
- Allowing source `*` or `Internet` on a management port "just for now". It is rarely removed later.
- Expecting an NSG to filter by website name or URL. That needs a firewall (lesson 5).

### Key terms
- **Network security group (NSG):** an Azure resource holding allow and deny rules for network traffic.
- **Association:** attaching an NSG to a subnet or NIC so its rules apply.
- **Stateful:** reply traffic for an allowed connection is allowed automatically.
- **Inbound and outbound:** the direction of a rule, from the point of view of the resource.

## Lesson 2: Priority and default rules

Several rules can match one packet, so the NSG needs a way to choose. It uses a priority number, and it ships with default rules that decide what happens when nothing you wrote matches.

### Key ideas
- Priority is a number from **100 to 4096**. A **lower number is processed first**. The first rule that matches decides, and the NSG stops looking.
- Because the first match wins, order is part of the meaning. A broad Deny at priority 100 hides a specific Allow at priority 200.
- Every NSG has **default rules** with priorities 65000 and above. You cannot delete or change them, but any rule you write with a lower number is processed first and so overrides them.
- The default **inbound** rules: `AllowVnetInBound` (65000) allows traffic from inside the virtual network, `AllowAzureLoadBalancerInBound` (65001) allows the platform load balancer's health probes, and `DenyAllInBound` (65500) denies everything else.
- The default **outbound** rules: `AllowVnetOutBound` (65000), `AllowInternetOutBound` (65001) and `DenyAllOutBound` (65500).
- So by default a server can be reached from its own virtual network and not from the internet, and it can reach the internet. A public IP address alone does not expose a server: an inbound rule has to allow the traffic.
- Leave gaps between priorities (100, 200, 300), so you can insert a rule later without renumbering.
- Priorities must be unique within one direction of one NSG.

### In practice
- Allow RDP from the office range only, and deny it from everywhere else, in the right order:

```bash
az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name allow-rdp-office \
  --priority 300 --direction Inbound --access Allow --protocol Tcp \
  --source-address-prefixes 203.0.113.0/24 --destination-port-ranges 3389

az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name deny-rdp-any \
  --priority 310 --direction Inbound --access Deny --protocol Tcp \
  --source-address-prefixes '*' --destination-port-ranges 3389
```

- Show the rules that really apply to a NIC, after both NSGs are combined:

```bash
az network nic list-effective-nsg --resource-group rg-net --name nic-web01
```

- Ask Network Watcher whether a specific packet would be allowed, and which rule decides it:

```bash
az network watcher test-ip-flow --resource-group rg-net --vm vm-web01 --direction Inbound \
  --protocol TCP --local 10.30.1.4:3389 --remote 203.0.113.50:50000
```

### Common mistakes
- Putting a Deny with a lower number than the Allow it was meant to follow, so the Allow never matches.
- Reading only the subnet NSG when the NIC has one too, and wondering why traffic is still blocked.
- Using priorities 100, 101, 102 with no spare numbers, then renumbering every rule to add one.
- Assuming the default `AllowVnetInBound` rule is safe everywhere. It lets every machine in the network, and every connected network, reach every other machine. Add your own Deny where tiers should be separate.

### Key terms
- **Priority:** the number that sets the order of rules; lower is checked first.
- **Default rules:** the built-in rules at 65000 and above that every NSG has.
- **Effective security rules:** the combined result of all NSGs that apply to a NIC.
- **Network Watcher:** the Azure service with network diagnostic tools, such as IP flow verify.

## Lesson 3: Application security groups and service tags

Writing rules with IP addresses breaks as soon as servers are added or moved. Service tags and application security groups let you write rules about what a thing is instead of where it is.

### Key ideas
- A **service tag** is a name Microsoft maintains for a group of IP address ranges. Examples are `Internet`, `VirtualNetwork`, `AzureLoadBalancer`, `Storage` and `Sql`. You use it as a source or destination, and Microsoft keeps the ranges current.
- Service tags save you from copying lists of addresses that change. A rule that allows outbound `Storage` stays correct when Microsoft adds a range.
- An **application security group (ASG)** is a label you place on NICs, such as `asg-web` or `asg-db`. A rule can then say "from `asg-web` to `asg-db` on port 1433".
- ASGs describe a tier by role, not by address. A new web server joins `asg-web` and the rules apply to it with no edit.
- The NICs in an ASG must be in the **same virtual network** as each other, and the ASG must be in the same region as the NSG that uses it.
- This gives you a clear three-tier design: the internet reaches web, web reaches the application tier, the application tier reaches the database, and nothing else is allowed.
- AWS reaches the same goal differently. A security group rule can name another security group as its source (lesson 4).

### In practice
- Create the groups and a rule that lets only the web tier reach SQL Server:

```bash
az network asg create --resource-group rg-net --name asg-web --location westeurope
az network asg create --resource-group rg-net --name asg-db --location westeurope

az network nsg rule create --resource-group rg-net --nsg-name nsg-data --name allow-web-to-db \
  --priority 200 --direction Inbound --access Allow --protocol Tcp \
  --source-asgs asg-web --destination-asgs asg-db --destination-port-ranges 1433
```

- Put a server's NIC into an ASG:

```bash
az network nic ip-config update --resource-group rg-net --nic-name nic-web01 --name ipconfig1 --application-security-groups asg-web
```

- Allow outbound traffic to Azure Storage only, using a service tag:

```bash
az network nsg rule create --resource-group rg-net --nsg-name nsg-data --name allow-storage-out \
  --priority 400 --direction Outbound --access Allow --protocol Tcp \
  --destination-address-prefixes Storage --destination-port-ranges 443
```

### Common mistakes
- Typing a server's IP address into a rule. When the server is rebuilt with a new address, the rule is wrong.
- Allowing the `VirtualNetwork` tag and thinking it means "this subnet". It covers the whole virtual network and everything connected to it.
- Forgetting to add the new server's NIC to its ASG, so it matches no rule.
- Treating the `Internet` tag as "the bad part of the internet". It means the address space outside the virtual network that is reachable from the public internet, including Azure-owned public IP addresses.

### Key terms
- **Service tag:** a Microsoft-maintained name for a set of IP ranges, used in rules.
- **Application security group (ASG):** a label on NICs used as a source or destination in NSG rules.
- **Tier:** a layer of an application, such as web, application or database.

## Lesson 4: AWS security groups and NACLs

AWS filters traffic with two tools at two levels. Security groups protect individual resources, and network ACLs protect whole subnets. Most day-to-day work happens in security groups.

### Key ideas
- A **security group** is attached to a network interface (so to an instance, a load balancer, a database and so on). It is **stateful** and contains **allow rules only**. There is no deny rule.
- A new security group allows **no inbound traffic** and **all outbound traffic**. Anything not allowed is denied.
- Security group rules have no priority. AWS looks at **all** the rules and allows the traffic if any one of them matches.
- A rule's source can be a CIDR range, a prefix list, or **another security group**. "Allow port 5432 from the app tier's security group" is the AWS version of an Azure ASG rule.
- A **network ACL (NACL)** is attached to a **subnet**. It is **stateless**, so you must allow the return traffic yourself, and it supports **allow and deny** rules.
- NACL rules have a **rule number**, and the lowest number that matches wins. The last rule, `*`, denies everything.
- The default NACL of a VPC allows all traffic. A NACL you create yourself denies all traffic until you add rules.
- Because NACLs are stateless, return traffic uses **ephemeral ports** (commonly 1024 to 65535), and the outbound rule must allow them.
- Use security groups first. Add a NACL when you need an explicit deny, for example to block one hostile address range for a whole subnet.

| | Azure NSG | AWS security group | AWS NACL |
|---|---|---|---|
| Applied to | Subnet or NIC | Network interface | Subnet |
| Stateful | Yes | Yes | No |
| Deny rules | Yes | No | Yes |
| Rule order | By priority | All rules evaluated | By rule number |

### In practice
- Allow SSH from the office range into a security group:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 --protocol tcp --port 22 --cidr 203.0.113.0/24
```

- Let the database group accept connections only from the app group:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0db0000000000000a --protocol tcp --port 5432 --source-group sg-0app000000000000b
```

- Remove an overly wide rule:

```bash
aws ec2 revoke-security-group-ingress --group-id sg-0123456789abcdef0 --protocol tcp --port 22 --cidr 0.0.0.0/0
```

- Add a NACL rule that denies one range on inbound traffic:

```bash
aws ec2 create-network-acl-entry --network-acl-id acl-0123456789abcdef0 --ingress --rule-number 90 \
  --protocol tcp --port-range From=0,To=65535 --cidr-block 198.51.100.0/24 --rule-action deny
```

### Common mistakes
- Looking for a deny rule in a security group. There is none; you remove the allow.
- Adding an inbound NACL rule and forgetting the outbound rule for the ephemeral return ports, so connections hang.
- Leaving `0.0.0.0/0` on port 22 or 3389 because the instance "needed to be reached".
- Using the default security group for everything. It allows traffic between all members, which is wider than most designs want.

### Key terms
- **Security group:** a stateful, allow-only firewall attached to a network interface.
- **Network ACL (NACL):** a stateless allow-and-deny filter attached to a subnet.
- **Ephemeral port:** a temporary high port a client uses for its end of a connection.
- **Prefix list:** a named set of CIDR ranges you can reuse in rules.

## Lesson 5: Cloud firewalls

NSGs and security groups look at addresses and ports. A cloud firewall is a managed service that inspects more, can filter by name, and gives you one central place for the rules.

### Key ideas
- **Azure Firewall** is a managed, stateful firewall service. Microsoft runs and scales it. You give it a subnet and write the rules.
- It sits in a dedicated subnet named `AzureFirewallSubnet`. Traffic reaches it because you send it there with a route (module 32).
- Its rules are grouped in **rule collections**. **Network rules** filter on IP, port and protocol. **Application rules** filter on **fully qualified domain names (FQDNs)**, for example allowing `*.microsoft.com` and nothing else. **DNAT rules** translate inbound traffic to a private address.
- It comes in tiers (Basic, Standard and Premium). Premium adds features such as TLS inspection and intrusion detection and prevention. Check current tiers and pricing on the Azure Firewall page before you recommend one, as a firewall is a significant fixed monthly cost.
- The AWS equivalent is **AWS Network Firewall**, with **AWS WAF** filtering web requests at layer 7 for load balancers and similar services.
- A firewall does not replace NSGs. Use them together: the firewall is the central control and egress filter, and NSGs are the close-in, per-subnet control.
- **Azure Bastion** is the managed answer to remote admin access. It lets you reach a VM's RDP or SSH session from the portal over TLS on port 443, so the VM itself needs **no public IP and no open management port**. AWS offers **Systems Manager Session Manager**, which does the same without an open port.
- Azure also has **just-in-time VM access** (in Microsoft Defender for Cloud), which opens a management port for one approved IP address for a limited time, then closes it.
- Log what the controls decide. Turn on virtual network flow logs (in Network Watcher) or the firewall's logs so you can see what was blocked. NSG flow logs are being retired in favour of virtual network flow logs.

### In practice
- Create an Azure Bastion host for a virtual network. It needs a subnet named `AzureBastionSubnet`, and a public IP address for the Bastion itself:

```bash
az network vnet subnet create --resource-group rg-net --vnet-name vnet-orders --name AzureBastionSubnet --address-prefixes 10.30.250.0/26
az network public-ip create --resource-group rg-net --name pip-bastion --sku Standard
az network bastion create --resource-group rg-net --name bas-orders --vnet-name vnet-orders --public-ip-address pip-bastion --location westeurope
```

- Find management ports that are open to the whole internet in an NSG:

```bash
az network nsg rule list --resource-group rg-net --nsg-name nsg-web \
  --query "[?access=='Allow' && direction=='Inbound' && (sourceAddressPrefix=='*' || sourceAddressPrefix=='Internet')].{name:name, port:destinationPortRange, priority:priority}" --output table
```

- For AWS, start a shell on an instance with no open port, through Systems Manager:

```bash
aws ssm start-session --target i-0123456789abcdef0
```

### Common mistakes
- Buying a firewall and leaving every subnet's NSG as `Allow` any. One layer failing then exposes everything.
- Forgetting the route that sends traffic through the firewall, so it never sees the traffic.
- Removing the public management port rule before Bastion or Session Manager is working, and locking out the admins.
- Not turning on logs, so nobody can say what was blocked.

### Key terms
- **Azure Firewall:** Azure's managed, stateful firewall with network, application and DNAT rules.
- **FQDN rule:** a rule that allows or denies traffic by domain name.
- **Azure Bastion:** a managed service for browser-based RDP and SSH with no public IP on the VM.
- **Just-in-time access:** opening a management port for a named address for a short, approved period.
- **Session Manager:** the AWS Systems Manager feature for shell access without inbound ports.


## Lesson 6: Azure Firewall Policy and rule collections

Lesson 5 introduced Azure Firewall and its rule types. In practice you rarely write rules on the firewall itself. You write them in a **Firewall Policy**, a separate resource that holds the rules and is then attached to one or more firewalls.

### Key ideas
- A **Firewall Policy** is the recommended way to manage Azure Firewall rules. Because it is its own resource, one policy can be associated with many firewalls, across regions and subscriptions, so the rules stay the same everywhere.
- Policies can **inherit**. A central security team owns a **parent (base) policy** with rules every firewall must have. Each team's **child policy** inherits those rules and adds its own, but cannot override or remove what the parent set.
- Inside a policy the rules are organised in three levels. **Rule collection groups** contain **rule collections**, and rule collections contain **rules**.
- A rule collection has one type: **DNAT**, **Network** or **Application**, and one action: Allow or Deny (DNAT collections translate and allow). All the rules in a collection share its action.
- Every group and every collection has a **priority** number, from 100 to 65,000. A lower number is processed first.
- Processing order is: rule collection groups by priority, then within them DNAT collections first, then network collections, then application collections. Within each, by collection priority.
- The first rule that matches decides, and processing stops. A network rule that matches a connection means application rules are never evaluated for it.
- Anything that no rule allows is **denied by default**. There is no deny rule to write for the general case.
- A policy has a tier (Basic, Standard or Premium) that must match the firewall it is attached to. Premium policies add TLS inspection, intrusion detection and prevention (IDPS) and URL filtering.
- **IP groups** let you name a set of addresses once and use it in many rules. **FQDN tags**, such as the one for Windows Update, stand for a set of Microsoft-maintained destinations.
- The policy decides what the firewall does, but traffic only reaches the firewall if your route tables send it there (module 32).

### In practice
- Create a policy and a rule collection group, then add a network rule collection that allows DNS to an internal resolver:

```bash
az network firewall policy create --resource-group rg-net --name fwp-hub --sku Standard

az network firewall policy rule-collection-group create --resource-group rg-net \
  --policy-name fwp-hub --name rcg-platform --priority 200

az network firewall policy rule-collection-group collection add-filter-collection \
  --resource-group rg-net --policy-name fwp-hub --rule-collection-group-name rcg-platform \
  --name nrc-dns --collection-priority 100 --action Allow --rule-type NetworkRule \
  --rule-name allow-dns --ip-protocols UDP TCP --source-addresses 10.30.0.0/16 \
  --destination-addresses 10.0.0.4 --destination-ports 53
```

- Attach the policy to the firewall in the portal or with the firewall's `--firewall-policy` setting, and turn on diagnostic logs so you can see which rule matched.
- When a connection is blocked, search the firewall logs for it and read the rule name. If no rule is named, nothing allowed it.
- Plan priorities with gaps, such as 100, 200 and 300, so you can insert a collection later without renumbering.

### Common mistakes
- Writing rules on a firewall that uses a policy, or mixing the old classic rules with a policy and not knowing which applies.
- Expecting an application rule to fire after a network rule already matched.
- Using consecutive priority numbers, so a later rule has to be squeezed in by renumbering everything.
- Putting a child team's exception in the parent policy, where it applies to every firewall.
- Attaching a Premium policy to a Standard firewall, or turning on TLS inspection without distributing the certificate to clients.

### Key terms
- **Firewall Policy:** a separate resource holding Azure Firewall rules and settings, attached to one or more firewalls.
- **Rule collection group:** the top-level container of rule collections in a policy, with a priority.
- **Rule collection:** a set of rules of one type (DNAT, network or application) sharing an action and priority.
- **Parent policy:** a policy whose rules child policies inherit and cannot override.
- **IP group:** a named set of addresses reusable across rules.
