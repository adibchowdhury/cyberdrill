# Module 31: Network Security Groups and Cloud Firewalls

A subnet gives servers an address; it does not decide who may talk to them. This module covers the filters that do: Azure network security groups, AWS security groups and network ACLs, and the managed firewalls that sit above them. It ends with the most common cloud finding in practice, management ports open to the internet, and how to close it without locking yourself out.

## Lesson 1: Network security groups and rules

Imagine a company called Northwind that has moved its orders system into Azure. The virtual network `vnet-orders` has a web subnet, an application subnet and a database subnet. Every server in it has a private address and can, by default, talk to every other server. That is convenient on day one and dangerous on day two, because a single compromised web server can then try to reach the database directly. Something has to decide which conversations are allowed. In Azure, the basic tool for that is the network security group, and by the end of this lesson you should be able to read one, write one and attach it to the right place.

### What a network security group is

A **network security group (NSG)** is a list of allow and deny rules that filters network traffic to and from resources in an Azure virtual network. Think of it as the guard at a door who holds a written list. Each time a connection tries to pass, the guard walks down the list, finds the first entry that matches, and does what it says.

An NSG is a separate resource. You create it in a resource group, give it rules, and then **associate** it with something. Until you do, it filters nothing at all, which is the first thing to check when a freshly written rule seems to have no effect.

### Anatomy of a rule

Every rule describes a kind of traffic and says what to do with it. The description is made of five parts, which together are called the five-tuple: the **source** address, the **source port**, the **destination** address, the **destination port** and the **protocol**. The protocol is TCP, UDP, ICMP or Any (ESP and AH, two protocols used by IPsec VPNs, can also be chosen in templates, though not in the portal). The source and destination can be a single IP address, a range written in CIDR notation such as `10.30.1.0/24`, or the word Any. In later lessons you will meet two friendlier alternatives, service tags and application security groups.

Then come three more settings. The **direction** is Inbound (traffic arriving at the resource) or Outbound (traffic leaving it). The **action** is Allow or Deny. The **priority** is a number that decides which rule is checked first, which the next lesson covers in detail.

Port numbers deserve a short explanation if they are new to you. An IP address identifies a machine; a port identifies a program on it. Web servers answer on port 80 for plain HTTP and 443 for HTTPS, SSH listens on 22, and Windows Remote Desktop (RDP) on 3389. The client's own end of a connection uses a random high port, which is why rules for client traffic usually set the source port to `*` (any) and only restrict the destination port.

### Stateful filtering

Suppose a customer's browser connects to the Northwind web server on port 443. The connection is two-way: the browser sends a request and the server sends the page back. If the NSG had to be told about both directions, you would write an inbound rule for the request and an outbound rule for the reply, and the reply rule would have to match a random high port. NSGs avoid that because they are **stateful**. When a connection is allowed, Azure records it, and the reply traffic that belongs to that connection is allowed automatically. You write one rule, for the direction in which the connection starts.

The same applies the other way round: if a server is allowed to start an outbound connection to port 443, the replies come back in without an inbound rule. One consequence is worth remembering. Rules apply to new connections only. If you delete the rule that allowed an SSH session, the session that is already open keeps working; the next attempt to connect will be refused.

### Where the NSG is attached

You can associate an NSG with a **subnet**, with a **network interface (NIC)**, or with both. A NIC is the virtual network card that connects a virtual machine to the subnet. Attaching to a subnet is usually simpler to manage, because one NSG protects every machine in it. Attaching to a NIC lets you treat a single machine differently.

If both have an NSG, both must allow the traffic. Inbound traffic meets the subnet's NSG first and then the NIC's. Outbound traffic is the reverse: the NIC's NSG first, then the subnet's. A connection is only as open as the stricter of the two, which explains the common puzzle of a rule that is clearly present in one NSG while traffic is still blocked by the other. For that reason Microsoft advises choosing one level, the subnet or the NIC, rather than attaching NSGs at both, unless you have a clear reason.

### What an NSG cannot do

An NSG works with addresses, ports and protocols, which are layers 3 and 4 of the network model. It cannot read the contents of a web request, so it cannot allow one website and block another on the same server, and it does not know a domain name. Those jobs belong to a firewall, which lesson 5 covers. It also has no idea who the user is: two people connecting from the same address look identical to it, so identity checks such as passwords and multi-factor authentication stay the job of the server or the identity service. AWS has the same idea under a different name, the security group, which lesson 4 compares with the Azure version.

### In practice

Create an NSG for Northwind's web subnet with one rule that allows HTTPS from the internet:

```bash
az network nsg create --resource-group rg-net --name nsg-web --location westeurope
az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name allow-https-in \
  --priority 200 --direction Inbound --access Allow --protocol Tcp \
  --source-address-prefixes Internet --source-port-ranges '*' \
  --destination-address-prefixes '*' --destination-port-ranges 443
```

The first command creates the empty NSG. The second adds a rule named `allow-https-in`: inbound, allow, TCP, from the `Internet` service tag on any source port, to any destination on port 443. Priority 200 is explained in the next lesson. Now attach it to the subnet, which is the step people forget:

```bash
az network vnet subnet update --resource-group rg-net --vnet-name vnet-orders --name snet-web --network-security-group nsg-web
```

The same rule in PowerShell uses a rule object that is passed in when the NSG is created:

```powershell
$rule = New-AzNetworkSecurityRuleConfig -Name allow-https-in -Priority 200 -Direction Inbound -Access Allow `
  -Protocol Tcp -SourceAddressPrefix Internet -SourcePortRange * -DestinationAddressPrefix * -DestinationPortRange 443
New-AzNetworkSecurityGroup -Name nsg-web -ResourceGroupName rg-net -Location westeurope -SecurityRules $rule
```

To review what an NSG currently contains, list its rules as a table:

```bash
az network nsg rule list --resource-group rg-net --nsg-name nsg-web --output table
```

### Common mistakes

- Creating an NSG and forgetting to associate it. The rules exist, but nothing is filtered.
- Writing a rule for the reply traffic. NSGs are stateful, so it is not needed and only widens access.
- Allowing source `*` or `Internet` on a management port "just for now". It is rarely removed later.
- Expecting an NSG to filter by website name or URL. That needs a firewall (lesson 5).

### Key ideas

- An NSG is a separate resource holding allow and deny rules, and it only works once it is associated with a subnet, a NIC or both.
- A rule matches on source, source port, destination, destination port and protocol, and adds a direction, an action and a priority.
- NSGs are stateful: you write a rule for the direction in which a connection starts, and the replies are allowed automatically.
- When both the subnet and the NIC have an NSG, both must allow the traffic.
- NSGs filter on addresses, ports and protocols only, not on web content or domain names.

### Key terms

- **Network security group (NSG)**: an Azure resource holding allow and deny rules for network traffic.
- **Association**: attaching an NSG to a subnet or NIC so its rules apply.
- **Stateful**: reply traffic for an allowed connection is allowed automatically.
- **Inbound and outbound**: the direction of a rule, from the point of view of the resource.
- **Network interface (NIC)**: the virtual network card that connects a virtual machine to a subnet.

## Lesson 2: Priority and default rules

Lesson 1 left one question open. Northwind's NSG will soon hold dozens of rules, and a single connection can match several of them. One rule may allow RDP from anywhere while another denies it from the internet. Which one wins? And what happens to traffic that matches none of your rules? Azure answers both with a priority number and a set of built-in default rules. Understanding them lets you read any NSG and predict what it will do, which is exactly what you need when a connection is mysteriously blocked or, worse, mysteriously open.

### First match wins

Every rule has a **priority**, a number between 100 and 4096. Azure checks the rules in order from the lowest number to the highest, and as soon as one matches, it applies that rule's action and stops reading. Rules further down the list are never consulted for that connection. A lower number therefore means a higher priority, which feels backwards until you think of it as a position in a queue: 100 is at the front.

Because the first match decides, the order of rules is part of their meaning. Imagine two rules for RDP (TCP port 3389). Rule `allow-rdp-office` allows the office range `203.0.113.0/24` at priority 300. Rule `deny-rdp-any` denies everyone at priority 310. A connection from the office meets the allow first and succeeds; a connection from anywhere else skips the allow, meets the deny and fails. Swap the numbers and nobody can ever connect, because every connection, the office's included, hits the deny first. The two rules are identical apart from their numbers, yet they produce opposite behaviour.

Two rules in the same direction cannot share a priority, so you always have a definite order. It is wise to leave gaps: number rules 100, 200, 300 instead of 100, 101, 102. When you later need a rule between two others, you can slot it in without renumbering everything.

### The default rules

Every NSG you create comes with six rules you did not write, three inbound and three outbound. They have the lowest priority numbers in the system, 65000 and above, so any rule of yours with a smaller number is processed first and can override them. You cannot delete or edit the defaults.

The inbound defaults are `AllowVnetInBound` (65000), which allows traffic whose source and destination are both inside the virtual network, `AllowAzureLoadBalancerInBound` (65001), which allows the health probes sent by Azure's load balancer, and `DenyAllInBound` (65500), which denies everything else. The outbound defaults are `AllowVnetOutBound` (65000), `AllowInternetOutBound` (65001) and `DenyAllOutBound` (65500).

Read together, the defaults say: machines in the same virtual network may talk to each other, machines may reach the internet, and nobody on the internet may start a connection inwards unless you write a rule that allows it. That last point corrects a common belief. Giving a virtual machine a public IP address does not by itself expose it. The traffic still has to pass the NSG, and without an inbound Allow rule, `DenyAllInBound` stops it.

### The default that surprises people

`AllowVnetInBound` is generous. The "virtual network" it refers to includes the whole address space of the network and everything connected to it by peering or a VPN. So by default the web server can open a connection to the database server, and so can any other machine anywhere in that space. If Northwind wants its database subnet reachable only from the application subnet, it has to say so with its own rules: an Allow for the application subnet at a low priority number, and a Deny for the rest of the virtual network at a slightly higher number, both ahead of 65000. Azure's own documentation uses exactly this pattern for its application security group example.

### Finding out what really applies

When a subnet and a NIC both have NSGs, the rules that actually affect a machine come from both lists. You do not have to merge them in your head. Azure can show the **effective security rules** for a NIC, which combine every NSG that applies, and **Network Watcher**, Azure's set of network diagnostic tools, includes an IP flow verify test. You give it a virtual machine, a direction, a protocol and the two addresses and ports, and it tells you whether the packet would be allowed or denied and names the rule responsible. This turns "why can't I connect?" from guesswork into a lookup.

### In practice

Allow RDP from the office range only, then deny it from everywhere else. The allow must have the smaller priority number:

```bash
az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name allow-rdp-office \
  --priority 300 --direction Inbound --access Allow --protocol Tcp \
  --source-address-prefixes 203.0.113.0/24 --destination-port-ranges 3389

az network nsg rule create --resource-group rg-net --nsg-name nsg-web --name deny-rdp-any \
  --priority 310 --direction Inbound --access Deny --protocol Tcp \
  --source-address-prefixes '*' --destination-port-ranges 3389
```

Show the combined rules that apply to one virtual machine's NIC:

```bash
az network nic list-effective-nsg --resource-group rg-net --name nic-web01
```

Ask Network Watcher whether a specific connection would be allowed. The output names the rule that decides it, such as `deny-rdp-any`:

```bash
az network watcher test-ip-flow --resource-group rg-net --vm vm-web01 --direction Inbound \
  --protocol TCP --local 10.30.1.4:3389 --remote 203.0.113.50:50000
```

Network Watcher must be enabled in the virtual machine's region for this to work. Here `--local` is the machine being protected and `--remote` is the machine trying to reach it. If the result is Allow, the rule named is the one you should look at before anything else.

### Common mistakes

- Putting a Deny with a lower number than the Allow it was meant to follow, so the Allow never matches.
- Reading only the subnet NSG when the NIC has one too, and wondering why traffic is still blocked.
- Using priorities 100, 101, 102 with no spare numbers, then renumbering every rule to add one.
- Assuming the default `AllowVnetInBound` rule is safe everywhere. It lets every machine in the network, and every connected network, reach every other machine. Add your own Deny where tiers should be separate.

### Key ideas

- Priority runs from 100 to 4096, the lowest number is checked first, and the first matching rule decides.
- The order of rules is part of their meaning: the same two rules with their numbers swapped behave in opposite ways.
- Default rules at 65000 and above allow traffic inside the virtual network and outbound to the internet, and deny other inbound traffic. You can override them but not delete them.
- A public IP address alone does not expose a server; an inbound Allow rule is also needed.
- Effective security rules and Network Watcher's IP flow verify show what really applies to a NIC.

### Key terms

- **Priority**: the number that sets the order of rules; lower is checked first.
- **Default rules**: the built-in rules at 65000 and above that every NSG has.
- **Effective security rules**: the combined result of all NSGs that apply to a NIC.
- **Network Watcher**: the Azure service with network diagnostic tools, such as IP flow verify.

## Lesson 3: Application security groups and service tags

Northwind adds a fourth web server. If its rules name the web servers by IP address, someone must now edit the database rule to add the new address, and the next time a server is rebuilt with a different address the rule is quietly wrong. Servers in the cloud are created and replaced constantly, so addresses are a poor thing to write rules about. What you really mean is "the web servers may reach the database", a statement about roles. Azure offers two features that let you write exactly that: service tags for Microsoft's own services, and application security groups for yours.

### Service tags: names for Microsoft's addresses

A **service tag** is a name that stands for a group of IP address ranges belonging to an Azure service. You use it in the source or destination of a rule instead of typing the ranges. Microsoft maintains the lists and updates them as the service changes, so the rule stays correct without you touching it.

You have already met two. `Internet` means the public address space outside the virtual network, including Azure's own public IP addresses, and `VirtualNetwork` means the network's address space plus everything connected to it. Others include `AzureLoadBalancer`, `Storage` and `Sql`. A rule that allows outbound HTTPS to the `Storage` tag lets a server reach Azure Storage without listing the many ranges Storage uses, and without breaking when Microsoft adds one.

Two cautions. `Internet` does not mean "hostile addresses"; it simply means public ones, so allowing it on port 3389 invites the whole world. And a service tag names ranges, not identities: another customer's storage account sits inside the `Storage` ranges too, so the tag narrows traffic to a service, not to your instance of it.

### Application security groups: names for your own servers

An **application security group (ASG)** is a label that you create and attach to network interfaces. Northwind creates `asg-web` and `asg-db`, puts the web servers' NICs in the first and the database server's NIC in the second, and then writes a rule whose source is `asg-web` and whose destination is `asg-db`. The rule describes the application's structure instead of its addresses.

The benefit shows up when things change. A new web server joins `asg-web` when its NIC is added to the group, and every rule that names `asg-web` immediately applies to it. A rebuilt server with a new IP address keeps its NIC's membership, so no rule needs editing. This is how you express a three-tier design cleanly: the internet may reach the web tier, the web tier may reach the application tier, the application tier may reach the database tier, and nothing else is allowed. Microsoft's own example does it with `AsgWeb`, `AsgLogic` and `AsgDb`.

An ASG has limits that follow from how it works. All NICs in one ASG must be in the same virtual network, and when a rule uses ASGs as both source and destination, both must be in that same network. A NIC can belong to more than one ASG. An ASG has no effect by itself: it is only a label, and it matters when an NSG rule refers to it.

### Fewer rules with lists

Rules would multiply quickly if each address or port needed its own line. **Augmented security rules** let one rule hold several individual IP addresses and ranges, and several ports or port ranges, for example `80, 443, 8000-8010`. Northwind can therefore allow its three office ranges in one rule instead of three. There is one limit worth knowing: a single rule can name only one service tag or one application security group in a source or destination field, so rules about several tags or groups need several rules.

### Putting the pieces together

A good tiered rule set uses all three ideas. An NSG on the subnets contains a rule that allows `Internet` to `asg-web` on port 443, a rule that allows `asg-web` to `asg-db` on port 1433 (the default SQL Server port), and a Deny from the whole `VirtualNetwork` tag to `asg-db`. The Allow gets the smaller priority number, so web servers get through and everything else is stopped before the permissive default `AllowVnetInBound` can let it in. Notice that no IP address appears anywhere.

AWS reaches the same goal differently. A security group rule there can name another security group as its source, which lesson 4 shows.

### In practice

Create the two groups, and a rule that lets only the web tier reach SQL Server:

```bash
az network asg create --resource-group rg-net --name asg-web --location westeurope
az network asg create --resource-group rg-net --name asg-db --location westeurope

az network nsg rule create --resource-group rg-net --nsg-name nsg-data --name allow-web-to-db \
  --priority 200 --direction Inbound --access Allow --protocol Tcp \
  --source-asgs asg-web --destination-asgs asg-db --destination-port-ranges 1433
```

Creating the groups does nothing until NICs join them. Put the web server's NIC into `asg-web`:

```bash
az network nic ip-config update --resource-group rg-net --nic-name nic-web01 --name ipconfig1 --application-security-groups asg-web
```

Allow outbound traffic to Azure Storage only, using a service tag in place of a list of addresses:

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

### Key ideas

- Rules should describe roles, not addresses, because servers are created and replaced all the time.
- A service tag is a Microsoft-maintained name for a service's address ranges, so rules stay correct as the ranges change.
- An ASG is a label you attach to NICs; rules name the label, and new members are covered automatically.
- All NICs in an ASG must be in one virtual network.
- ASGs plus a Deny ahead of the permissive default give a clean web, application and database design.

### Key terms

- **Service tag**: a Microsoft-maintained name for a set of IP ranges, used in rules.
- **Application security group (ASG)**: a label on NICs used as a source or destination in NSG rules.
- **Tier**: a layer of an application, such as web, application or database.

## Lesson 4: AWS security groups and NACLs

Northwind's cloud team is told that a second project will run in AWS, and the first question is how the filtering they just learned maps across. AWS has the same need, deciding which traffic may reach which server, but splits it into two tools that work at different levels. **Security groups** protect individual resources, and **network ACLs** protect whole subnets. Knowing how they differ in four places (what they attach to, whether they remember connections, whether they can deny, and how they order rules) is what lets you move between the two clouds without confusion.

### Security groups: the main tool

A security group is attached to a network interface, which in practice means an EC2 instance, a database, a load balancer and similar resources. A resource can have several security groups, and the rules of all of them are combined. Security groups are stateful, like Azure NSGs: if inbound traffic is allowed, the reply goes out regardless of the outbound rules.

Two features make them different from NSGs. First, they contain **allow rules only**. There is no way to write a deny. A new security group allows no inbound traffic at all and allows all outbound traffic, so everything you do not allow is denied by default, and "blocking" something means removing or narrowing an allow.

Second, there is no priority. AWS gathers every rule from every security group attached to the resource and allows the traffic if any rule matches. Order is irrelevant, which removes the whole class of mistakes in Lesson 2, but it also means one overly wide rule can never be overruled by a stricter one.

A rule's source can be a CIDR range, a prefix list (a named, reusable set of ranges), or another security group. That last option is the AWS answer to Azure's application security groups. Northwind gives its application servers a group `sg-app` and its database a group `sg-db`, and the database's inbound rule says "allow port 5432 from `sg-app`". Any instance that joins `sg-app` can reach the database; nothing else can, whatever its address.

### Network ACLs: the subnet-level check

A **network ACL (NACL)** is attached to a subnet, and every subnet has exactly one. It filters traffic as it enters and leaves the subnet. The differences from a security group are the point of having one.

A NACL is **stateless**. It does not remember connections, so allowing a request in does not allow the reply out. You must write the return rule yourself. The reply from a server goes to the client's **ephemeral port**, a temporary high-numbered port the client's operating system picked for that connection. Ephemeral ranges differ by system, so the usual advice is to allow 1024 to 65535 for return traffic.

A NACL supports both **allow and deny** rules, each with a **rule number** from 1 to 32766. AWS checks the rules from the lowest number upward and applies the first match, exactly like Azure priorities. Every NACL ends with a rule numbered `*` that denies anything unmatched, and you cannot delete it. The default NACL that comes with a VPC allows all traffic in both directions. A NACL you create yourself denies everything until you add rules.

### Using them together

Security groups should be your first tool because they are simple, stateful and follow the resource. A NACL is an extra, coarser layer. Its best use is the explicit deny, which security groups cannot do: blocking one hostile address range from an entire subnet with a single rule. If you add custom NACLs without a good reason, you create a second place where connections can be silently dropped, and the stateless rule is a classic cause of connections that hang.

| | Azure NSG | AWS security group | AWS NACL |
| --- | --- | --- | --- |
| Applied to | Subnet or NIC | Network interface | Subnet |
| Stateful | Yes | Yes | No |
| Deny rules | Yes | No | Yes |
| Rule order | By priority | All rules evaluated | By rule number |

### Following one request through both layers

Walk one connection through the two layers. A customer in the outside world connects to a web instance on port 443. The request first reaches the subnet's NACL, which checks the inbound rules by number: suppose rule 100 allows TCP 443 from anywhere, so it passes. Next the instance's security group looks for any rule allowing 443 inbound and finds one, so the request arrives. The instance answers. The security group remembers the connection, so the reply leaves without any outbound rule. On the way out of the subnet, though, the NACL has no memory of the request, so it checks its outbound rules for a rule that allows TCP to the customer's ephemeral port, and the connection only works if an outbound rule allows it.

This is why a NACL change can break an application that the security groups allow, and why troubleshooting should always check both layers. When a connection fails, ask three questions in order. Does the security group allow it inbound? Does the subnet's NACL allow it in both directions? Does the route table send it the right way, which module 32 covers?

### In practice

Allow SSH from the office range into a security group:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 --protocol tcp --port 22 --cidr 203.0.113.0/24
```

Let the database group accept PostgreSQL connections only from the application group, naming the source group instead of an address:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0db0000000000000a --protocol tcp --port 5432 --source-group sg-0app000000000000b
```

Remove an overly wide rule that allowed SSH from everywhere. This is how you "deny" in a security group:

```bash
aws ec2 revoke-security-group-ingress --group-id sg-0123456789abcdef0 --protocol tcp --port 22 --cidr 0.0.0.0/0
```

Add a NACL rule that denies one hostile range on inbound traffic. Rule number 90 comes before any allow rules numbered 100 and above:

```bash
aws ec2 create-network-acl-entry --network-acl-id acl-0123456789abcdef0 --ingress --rule-number 90 \
  --protocol tcp --port-range From=0,To=65535 --cidr-block 198.51.100.0/24 --rule-action deny
```

### Common mistakes

- Looking for a deny rule in a security group. There is none; you remove the allow.
- Adding an inbound NACL rule and forgetting the outbound rule for the ephemeral return ports, so connections hang.
- Leaving `0.0.0.0/0` on port 22 or 3389 because the instance "needed to be reached".
- Using the default security group for everything. It allows traffic between all members, which is wider than most designs want.

### Key ideas

- A security group is stateful and allow-only, attached to a network interface; a new one allows no inbound and all outbound traffic.
- Security group rules have no order: if any rule allows the traffic, it passes.
- A rule's source can be another security group, which is the AWS counterpart of an ASG.
- A NACL is stateless, attached to a subnet, supports allow and deny, and is evaluated by rule number with a final deny.
- Use security groups first, and add a NACL when you need an explicit deny across a subnet.

### Key terms

- **Security group**: a stateful, allow-only firewall attached to a network interface.
- **Network ACL (NACL)**: a stateless allow-and-deny filter attached to a subnet.
- **Ephemeral port**: a temporary high port a client uses for its end of a connection.
- **Prefix list**: a named set of CIDR ranges you can reuse in rules.

## Lesson 5: Cloud firewalls

NSGs and security groups answer the question "which address may reach which port?" Northwind's security officer now asks something they cannot answer: "Can our servers reach only the websites we approve, and can we see every blocked attempt in one place?" Filtering by domain name, central rules for many networks and deep inspection need a different tool, a firewall run as a service. This lesson covers Azure Firewall, how it differs from NSGs, and the managed ways to reach servers without opening any management port at all.

### What a cloud firewall adds

**Azure Firewall** is a managed, stateful firewall. Microsoft runs and scales it, and you supply the rules. It is placed in its own subnet, which must be named `AzureFirewallSubnet` and be /26 or larger, usually in a central "hub" virtual network that other networks connect to. Traffic does not pass through it by magic: you create a route that sends traffic to the firewall's private address as the next hop, which module 32 teaches. A firewall that traffic never reaches filters nothing, and this missing route is the most common reason a new firewall seems to do nothing.

It has three kinds of rule. **Network rules** filter on source and destination IP address, port and protocol, much like an NSG. **Application rules** filter on **fully qualified domain names (FQDNs)** such as `*.microsoft.com`, so you can allow updates from one vendor and nothing else, something an NSG cannot do. **DNAT rules** translate an inbound public address to a private one, publishing an internal service. Anything that no rule allows is denied.

Azure Firewall comes in Basic, Standard and Premium tiers. All three tiers can use threat intelligence filtering, which acts on traffic to or from addresses and domains known to be malicious, using the Microsoft Threat Intelligence feed. Basic can only raise alerts; Standard and Premium can alert and deny. That matters because a compromised server's first move is often to contact such an address. Premium adds signature-based intrusion detection and prevention and TLS inspection. A firewall is a significant fixed monthly cost, so check the current tier descriptions and pricing before recommending one. The AWS counterparts are **AWS Network Firewall**, and **AWS WAF** for filtering web requests at layer 7 in front of load balancers and similar services.

### Layers, not replacements

A firewall does not replace NSGs. They do different jobs, and together they form layers, each one catching what the others miss. The firewall is the central control point and the filter for outbound internet access from many networks. NSGs are the close-in control on each subnet. If Northwind removes its NSGs because "the firewall handles it", one routing mistake exposes everything; if it keeps NSGs permissive because it bought a firewall, the same happens. Each layer should be useful on its own.

### Reaching servers without opening ports

Administrators need RDP or SSH to servers, and the classic mistake is to open port 3389 or 22 to the internet so they can. Attackers scan the internet continuously for those ports and try passwords against them. Cloud providers offer ways to avoid the exposure entirely.

**Azure Bastion** is a managed service in your virtual network. You open the virtual machine in the Azure portal, choose Connect, and the session is carried to the VM from Bastion over TLS on port 443. The VM needs no public IP and no open management port. Bastion lives in a subnet named `AzureBastionSubnet` and, in its dedicated Basic, Standard and Premium forms, has its own public IP address. AWS offers **Systems Manager Session Manager**, which opens a shell on an instance through the AWS service itself, with no inbound port at all. Azure also has a free Bastion Developer SKU on shared infrastructure for testing.

When a port must stay reachable, **just-in-time (JIT) VM access** in Microsoft Defender for Cloud keeps it closed by default. An administrator requests access, for a given port, source address and time, and the system adds an NSG rule for that window, then restores the NSG to its earlier state. It is a feature of Defender for Servers Plan 2.

### Seeing what was decided

Controls you cannot observe are controls you cannot trust, and a blocked connection with no log entry is a support ticket nobody can answer. Turn on logging. Azure Firewall writes its decisions to diagnostic logs, and Network Watcher offers **virtual network flow logs**, which record traffic that crosses the network. NSG flow logs are being retired in favour of them: Microsoft's documentation says no new NSG flow logs can be created and the feature ends on 30 September 2027, so use virtual network flow logs for new work.

### In practice

Create an Azure Bastion host. It needs the specially named subnet and a Standard-SKU public IP address:

```bash
az network vnet subnet create --resource-group rg-net --vnet-name vnet-orders --name AzureBastionSubnet --address-prefixes 10.30.250.0/26
az network public-ip create --resource-group rg-net --name pip-bastion --sku Standard
az network bastion create --resource-group rg-net --name bas-orders --vnet-name vnet-orders --public-ip-address pip-bastion --location westeurope
```

Find allow rules that open ports to the whole internet in an NSG. This is the audit that produces the "management ports open" finding:

```bash
az network nsg rule list --resource-group rg-net --nsg-name nsg-web \
  --query "[?access=='Allow' && direction=='Inbound' && (sourceAddressPrefix=='*' || sourceAddressPrefix=='Internet')].{name:name, port:destinationPortRange, priority:priority}" --output table
```

For AWS, start a shell on an instance with no inbound port, through Systems Manager (the instance needs the SSM agent and an instance role that allows it, and your computer needs the Session Manager plugin for the AWS CLI):

```bash
aws ssm start-session --target i-0123456789abcdef0
```

### Common mistakes

- Buying a firewall and leaving every subnet's NSG as `Allow` any. One layer failing then exposes everything.
- Forgetting the route that sends traffic through the firewall, so it never sees the traffic.
- Removing the public management port rule before Bastion or Session Manager is working, and locking out the admins.
- Not turning on logs, so nobody can say what was blocked.

### Key ideas

- A cloud firewall filters by domain name and gives central rules for many networks, which NSGs and security groups cannot.
- Azure Firewall has network, application (FQDN) and DNAT rules, denies anything not allowed, and only sees traffic that routes send to it.
- Firewalls and NSGs are layers; each should be useful alone.
- Azure Bastion, AWS Session Manager and just-in-time access remove the need for management ports open to the internet.
- Turn on logs; use virtual network flow logs, because NSG flow logs are retiring.

### Key terms

- **Azure Firewall**: Azure's managed, stateful firewall with network, application and DNAT rules.
- **FQDN rule**: a rule that allows or denies traffic by domain name.
- **Azure Bastion**: a managed service for browser-based RDP and SSH with no public IP on the VM.
- **Just-in-time access**: opening a management port for a named address for a short, approved period.
- **Session Manager**: the AWS Systems Manager feature for shell access without inbound ports.

## Lesson 6: Azure Firewall Policy and rule collections

Northwind now runs a firewall in each of two regions. If an administrator edits the rules on each firewall by hand, the two drift apart within weeks, and no one can say which one is correct. The answer is to write the rules once, in a separate object, and attach that object to both firewalls. In Azure that object is a Firewall Policy. This lesson explains how a policy is organised, in what order its rules run, and how a central team can set rules that other teams cannot remove.

### A policy is a separate resource

In lesson 5 you wrote rules as if they belonged to the firewall. In practice they belong to a **Firewall Policy**, a resource of its own that holds the rules and settings and is then associated with one or more firewalls, even across regions and subscriptions. Edit the policy and every firewall that uses it follows. Microsoft recommends policies over the older classic rules written directly on a firewall. Azure Firewall supports both, but keeping all your rules in one place makes it clear which are in force, so choose the policy.

A policy has a tier of Basic, Standard or Premium, and the tier limits which firewalls it can be attached to: a Basic policy goes with a Basic firewall, a Standard policy with a Standard or Premium firewall, and a Premium policy only with a Premium firewall. A Premium policy enables extras such as TLS inspection, IDPS and URL filtering, which only a Premium firewall can run.

### Groups, collections and rules

Rules inside a policy sit three levels deep. A **rule collection group** is the top container. It holds **rule collections**, and each collection holds the individual **rules**. A collection has a single type, DNAT, Network or Application, and a single action, Allow or Deny, which every rule in it shares. So "allow DNS" and "deny a bad range" must live in different collections.

Groups and collections each have a **priority** from 100 to 65,000, where a lower number is processed first. As in an NSG, the first rule that matches ends the processing for that connection, and anything matched by no rule is denied.

### The order is by type first

This is the part that surprises people who assume priority is all that matters. The firewall does not simply work through the groups from lowest number to highest. It makes three passes over the whole policy, one per rule type: first every DNAT collection, then every network collection, then every application collection. Within each pass it follows group priority, then collection priority.

A concrete case: a network rule that allows `10.30.0.0/16` to reach port 443 anywhere will match before any application rule is read, even when the application rule's collection has a smaller priority number. The application rule that was meant to restrict web access to one vendor's domains is never evaluated for that traffic. Network rules are broader than application rules, so a broad network rule can silently defeat a narrow application rule, and the fix is to narrow the network rule, not to renumber.

The firewall also applies threat intelligence filtering ahead of all of this when it is enabled, so known-bad destinations can be blocked before any of your rules is consulted.

### Parent and child policies

A policy can **inherit** from another. The central security team owns a **parent (base) policy** with the rules every firewall in the company must have, such as blocking known-bad ranges or allowing the identity service. Each regional or application team has a **child policy** that inherits the parent's rules and adds its own. Rule collection groups from the parent always take precedence over the child's, whatever priority numbers the child uses. A child team can add exceptions of its own but cannot override or remove what the parent set, and that is the guarantee a central team wants. One exception: DNAT rule collections are not inherited, because they belong to individual firewalls, so a child policy defines its own. The parent and child policies must be in the same region.

### Reusable building blocks

Two features keep rules short. An **IP group** is a named set of addresses that you define once and use in many rules, so "the office ranges" is a single name. When an office moves, you change the group once and every rule that uses it is correct again. This is the same idea as an application security group, applied to addresses that really are fixed. An **FQDN tag** stands for a set of Microsoft-maintained destinations, such as those needed by Windows Update, so you do not chase changing domain lists. Without one, a rule allowing Windows Update would need a long list of domains that Microsoft changes from time to time, and a missing entry would make servers silently stop patching.

### How to diagnose a blocked connection

Turn on diagnostic logs for the firewall and send them to a Log Analytics workspace. For a blocked connection, search the logs for the source and destination. The log entry names the rule that matched and its action. If no rule is named, nothing allowed the traffic and the default deny applied. Fix the problem by adding the narrowest rule that allows the traffic, not by widening an existing one. Remember the traffic only reaches the firewall if a route sends it there; no log entry at all points to routing, not to rules.

### In practice

Create a policy and a rule collection group, then add a network rule collection that allows DNS to an internal resolver:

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

These commands belong to the `azure-firewall` Azure CLI extension, which installs itself the first time you run one, and Microsoft marks them as preview. The first command makes the policy. The second creates a group with priority 200. The third adds a collection named `nrc-dns` with one rule, `allow-dns`, which lets the Northwind network reach the resolver at `10.0.0.4` on port 53 over UDP and TCP.

Attach the policy to the firewall in the portal, or by setting the firewall's policy when you create or update it, and turn on diagnostic logs. Plan priorities with gaps, such as 100, 200 and 300, so you can insert a collection later without renumbering. When a connection is blocked, read the matched rule name in the logs before changing anything.

### Common mistakes

- Writing rules on a firewall that uses a policy, or mixing the old classic rules with a policy and not knowing which applies.
- Expecting an application rule to fire after a network rule already matched.
- Using consecutive priority numbers, so a later rule has to be squeezed in by renumbering everything.
- Putting a child team's exception in the parent policy, where it applies to every firewall.
- Attaching a Premium policy to a Standard or Basic firewall, or turning on TLS inspection without distributing the certificate to clients.

### Key ideas

- A Firewall Policy is a separate resource holding the rules, attached to many firewalls so they stay identical.
- Rules are organised as rule collection groups, then collections of one type and action, then rules.
- Processing goes by type first (DNAT, then network, then application), then by group and collection priority; the first match decides and unmatched traffic is denied.
- Parent policy rules always win over a child's, so a central team can set rules others cannot remove.
- IP groups and FQDN tags keep rules short, and logs name the rule that matched.

### Key terms

- **Firewall Policy**: a separate resource holding Azure Firewall rules and settings, attached to one or more firewalls.
- **Rule collection group**: the top-level container of rule collections in a policy, with a priority.
- **Rule collection**: a set of rules of one type (DNAT, network or application) sharing an action and priority.
- **Parent policy**: a policy whose rules child policies inherit and cannot override.
- **IP group**: a named set of addresses reusable across rules.
