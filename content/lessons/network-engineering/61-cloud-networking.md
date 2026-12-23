# Module 61: Cloud Networking

A cloud provider gives you a private network you build with software instead of cables and switches. The ideas are the ones you already know: address ranges, subnets, routing tables, firewalls and gateways. The names and some defaults differ by provider. This module uses AWS and Azure for examples and notes where Google Cloud differs. Always check the current provider documentation, because limits and behaviour change. Addresses and names are invented examples.

## Lesson 1: Cloud virtual networks

Imagine a team that is about to launch an orders application in the cloud. It needs web servers, application servers and a database, and it wants them reachable by customers in some ways and completely hidden in others. In an office you would answer this with switches, routers and a firewall. In the cloud, the first thing you create is a **virtual network**: a private, isolated network that only your account can use until you connect it to something else. By the end of this lesson you should be able to explain what a virtual network is, choose its address range, and say why that choice is hard to undo.

### What a virtual network is

A cloud provider runs one enormous physical network shared by thousands of customers. It does not give you a slice of cable. It uses software, the overlay and SDN techniques from the virtualization module, to make each customer's network behave as if it were alone. Your virtual machines send frames that look to them like ordinary Ethernet, and the provider's software delivers them only to other resources in your network. A different customer's network can use exactly the same addresses, and the two never mix.

The name differs by provider. AWS and Google Cloud call it a **Virtual Private Cloud** (VPC). Azure calls it a **virtual network** (VNet). In this module we use "virtual network" for the general idea and the provider's name when we show its commands. In each case it is your own private address space inside the provider, which you split into subnets, attach firewalls to and connect to the outside through gateways.

### Choosing the address range

When you create the network you give it one or more **CIDR blocks**, ranges written like `10.20.0.0/16`. The /16 means the first 16 bits are the network part, which leaves room for 65,536 addresses. Use private ranges from RFC 1918, the three blocks reserved for private networks: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. You will cut the range into subnets in the next lesson, so a /16 leaves room for hundreds of them.

Now the rule that causes the most regret: the range must not overlap any network you will ever want to connect to. That includes the office, a partner's network, another cloud account and every other virtual network. Two networks that both use `10.20.0.0/16` cannot be joined by peering or a VPN, because a router cannot tell which `10.20.5.7` a packet means. Many wizards offer `10.0.0.0/16` as the default, and so many companies keep that default that it often collides with something. Pick ranges from an address plan the whole organization shares.

Changing a range later is possible in some clouds, in the sense that you can add another block, but moving running resources is slow and disruptive. Leave generous room at the start, and write the plan down.

### Scope: what one network covers

How far a network reaches depends on the provider. An AWS VPC and an Azure VNet each belong to a single **region**, a geographic area where the provider operates data centres. If you want an application in two regions, you create two networks and connect them. A Google Cloud VPC network is global, and its subnets are regional, so one network can span the world. Pay attention to this when you plan, because "the network" does not mean the same thing everywhere.

Within a region, providers also divide capacity into **availability zones**, separate data centre locations with their own power and cooling. You place subnets and resources in zones to survive a failure of one. The next lesson shows how.

### Isolation and responsibility

A new network is isolated by default. Nothing on the internet can reach resources in it, and resources cannot reach out until you add a gateway. Traffic between two resources inside the same network is allowed by default at the routing level, though firewall rules can still limit it.

The shared responsibility split matters here. The provider runs the physical network and the software that isolates customers. You are responsible for the design: the address plan, the routes, the firewall rules and who can change them. A network is easy to make wrong because the console makes it so quick to create.

Cloud networks also differ from the physical LANs you know. Broadcast and multicast are limited or not supported in most clouds, so protocols that depend on them, such as some clustering and discovery tools, may not work. ARP still works for the VMs, but the provider answers it for you. Do not assume a cloud network behaves exactly like a switch.

### In practice

- Create the network for the orders application. The /16 gives room for many /24 subnets:

```bash
# AWS CLI
aws ec2 create-vpc --cidr-block 10.20.0.0/16 \
  --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=app-prod}]'

# Azure CLI
az network vnet create --name app-prod --resource-group rg-app \
  --address-prefixes 10.20.0.0/16
```

The AWS command prints the new VPC's ID, which later commands need. In Azure, a resource group is a container that holds related resources, so every network lives in one. The `--address-prefixes` option is where the range goes.

- Before you run either command, check the address plan. Ask the network team whether `10.20.0.0/16` is used at any office, by a VPN or in any other cloud account.

### Common mistakes

- Choosing `10.0.0.0/16` because it is the wizard default, then finding the office already uses it.
- Making the range too small and running out of addresses as the application grows.
- Assuming a network in one region reaches another region automatically.
- Assuming the cloud network behaves exactly like a physical LAN.

### Key ideas

- A virtual network is a private, software-defined network inside the provider's infrastructure.
- It is called a VPC in AWS and Google Cloud and a VNet in Azure.
- You pick a private CIDR block, and it must not overlap any network you may connect to later.
- AWS and Azure networks belong to one region, while a Google Cloud VPC network is global.
- You own the design and the firewall rules, and the provider owns the physical network.

### Key terms

- **VPC**: a private virtual network in AWS or Google Cloud.
- **VNet**: a private virtual network in Azure.
- **CIDR block**: the address range given to a network, written as an address and prefix length.
- **Region**: a geographic area where a provider runs data centres.
- **Availability zone**: an isolated data centre location within a region.
- **Resource group**: an Azure container that holds related resources.

## Lesson 2: Cloud subnets and routing

A virtual network on its own is one large range. To build a real design you divide it into **subnets** and decide, for each, where its traffic goes. This lesson explains how subnets work in the cloud, what makes a subnet public or private, and how the route table that controls it is read. By the end you should be able to look at a subnet and say whether it can be reached from the internet and whether it can reach out.

### Carving the network into subnets

A subnet is a slice of the network's range, for example `10.20.1.0/24` out of `10.20.0.0/16`. You place resources into subnets, and each resource receives an address from its subnet. The orders application will have web servers, application servers and a database, and it is wise to give each tier its own subnet so rules can be applied to each separately.

In AWS a subnet lives in exactly one availability zone, so a design that survives a zone failure needs a subnet in each of at least two zones. In Azure a subnet belongs to the whole network and can span all the zones in the region. When you draw the design, the two providers therefore look different even though the thinking is the same.

Providers keep a few addresses in every subnet. AWS and Azure each reserve five: the network address, the next three addresses (used for the provider's router, DNS and future use) and the last address, which is the broadcast address even though broadcast is not really used. The AWS documentation states that the first four and the last IP address are not available. A /24 therefore has 251 usable addresses, not 254. This matters for small subnets: the smallest AWS subnet is a /28, which has 16 addresses and only 11 usable.

### Route tables: where traffic goes next

Each subnet is associated with a **route table**. A route table is a list of rules, each with a destination prefix and a **next hop**, the place to send matching traffic. Every route table has an automatic **local route** for the network's own range, so resources in the same network can reach each other without you adding anything. This route cannot normally be removed.

When a packet leaves a resource, the cloud router looks for the route whose prefix matches the destination. If several match, the most specific prefix, the longest, wins, exactly as on a physical router. A packet for `10.20.1.15` matches the local `10.20.0.0/16` route. A packet for `8.8.8.8` matches no local route, and only the default route `0.0.0.0/0`, if there is one, applies. With no default route the traffic has nowhere to go and is dropped.

{{visual:cloud-route-table}}

Follow the diagram's route table for each subnet. The only difference between the subnets that matters for exposure is the next hop of the default route.

### Public and private subnets

In AWS the words are strict definitions. A **public subnet** has a route sending `0.0.0.0/0` to an **internet gateway**, the component that connects the network to the internet. Its resources also need public IP addresses, because the internet gateway translates between a resource's private address and its public one. A **private subnet** has no route to an internet gateway, so nothing from the internet can start a connection to its resources.

Private resources often still need to reach out, to download updates for example. A **NAT gateway** solves this. It sits in a public subnet and has a public address. The private subnet's default route points to it. When a private server connects to a website, the NAT gateway replaces the server's private source address with its own public one, as NAT does in an office, and puts it back on the reply. Replies return, but because the server's address was never exposed, nobody on the internet can start a connection in. The NAT module covered the mechanism, and the cloud version is the same idea as a managed service.

Azure uses the same ideas with different parts. A subnet is not labelled public or private, and what matters is whether resources have public IPs and which route and firewall rules apply. Azure NAT Gateway is attached to a subnet, and you do not add a route for it.

### A design that survives a failure

A typical design puts load balancers in public subnets, application servers and databases in private ones, and repeats each in a second availability zone. If one zone fails, the other keeps the application up. The mistake to avoid is putting everything in one zone, which turns a data centre problem into an outage. Redundancy has to be complete to help: two web servers in zone A and none in zone B survive a server failure but not a zone failure, and a second zone's subnets are useless if their route tables lack the NAT gateway route the first zone has. When you review a design, ask what happens to each tier if one zone disappears, and trace it subnet by subnet.

### In practice

- This builds a public subnet in AWS. The IDs are placeholders that the earlier commands print:

```bash
aws ec2 create-subnet --vpc-id vpc-0abc --cidr-block 10.20.1.0/24 \
  --availability-zone us-east-1a
aws ec2 create-internet-gateway
aws ec2 attach-internet-gateway --internet-gateway-id igw-0abc --vpc-id vpc-0abc
aws ec2 create-route-table --vpc-id vpc-0abc
aws ec2 create-route --route-table-id rtb-0abc \
  --destination-cidr-block 0.0.0.0/0 --gateway-id igw-0abc
aws ec2 associate-route-table --route-table-id rtb-0abc --subnet-id subnet-0abc
```

The first command carves the subnet in zone `us-east-1a`. The next two create an internet gateway and attach it to the network. The last three create a route table, add the default route to the gateway and associate the table with the subnet. That route is what makes the subnet public.

- A colleague says a database server is private. Do not take their word for it. Open its subnet's route table and look for `0.0.0.0/0` pointing at an internet gateway.

### Common mistakes

- Calling a subnet private without checking its route table.
- Putting a database in a public subnet because it was quicker.
- Putting every subnet in one availability zone.
- Forgetting that a NAT gateway needs a public subnet and that the private subnet needs a route to reach it.
- Forgetting the reserved addresses when sizing small subnets.

### Key ideas

- A subnet is a slice of the network's range. AWS subnets live in one zone and Azure subnets can span zones.
- AWS and Azure reserve five addresses in every subnet.
- A route table pairs prefixes with next hops, and the longest matching prefix wins.
- A public subnet has a default route to an internet gateway. A private subnet reaches out only through a NAT gateway.
- Repeat subnets in a second zone so one failure does not stop the application.

### Key terms

- **Subnet**: a slice of a virtual network's address range.
- **Route table**: the list of routes a subnet uses.
- **Next hop**: where traffic matching a route is sent.
- **Internet gateway**: the connection between a network and the internet.
- **NAT gateway**: a managed service that gives private subnets outbound-only internet access.
- **Local route**: the automatic route for the network's own address range.

## Lesson 3: Security groups and network ACLs

Routes decide where traffic can go. Firewalls decide whether it may. Cloud networks filter traffic in two places: at the resource, and at the subnet. In this lesson you will see how each works, why one is called stateful and the other stateless, and how to write rules that let the orders application work while exposing as little as possible. By the end you should be able to read a set of rules and predict whether a connection is allowed.

### Security groups: a firewall on each resource

A **security group** in AWS is a firewall attached to a resource's network interface. You write rules saying which traffic is allowed in and out. AWS security groups only contain allow rules. Anything not allowed is denied, so there is no way to write a rule that blocks a specific source. A new security group allows no inbound traffic and allows all outbound traffic, so a server that only needs to make outbound connections works without any change, and one that must accept connections needs an inbound rule.

A security group is **stateful**: the firewall remembers each allowed connection. If a customer's request on port 443 is allowed in, the reply is allowed back out whatever the outbound rules say, and the same holds for outbound requests and their inbound replies. You write rules for who may start a connection and never for the replies.

An important feature is that a rule can name another security group as its source instead of an address range. The rule "the database group allows TCP 5432 from the app group" stays correct as app servers are added and removed, because membership of the group, not an address, grants access. Prefer this to listing IP addresses.

### Network ACLs: a filter on the subnet

An AWS **network ACL** (NACL) filters traffic where it enters and leaves a subnet. It differs from a security group in three ways. It is **stateless**, so it keeps no memory of connections and you must allow the return traffic with your own rule. It has both allow and deny rules. And its rules are numbered, from 1 to 32766, and are checked from the lowest number upward, stopping at the first match.

Return traffic is the part that catches people. A client connecting to your web server uses a temporary, high-numbered port of its own, called an **ephemeral port**, as the source. The reply goes back to that port. A NACL that allows inbound TCP 443 but has no outbound rule for ephemeral ports (commonly 1024 to 65535) will let requests in and block every reply, so connections hang.

The default NACL that comes with a network allows everything. A NACL you create yourself denies everything until you add rules. A worked example shows the difference. A customer at `203.0.113.40` connects to the web server on port 443, with ephemeral source port 52114. The security group checks the inbound rule and allows it, and remembers the connection, so the reply to port 52114 needs no outbound rule. A NACL on the same subnet checks inbound rule 100 (allow TCP 443) and lets the request in, then checks the reply against its outbound rules, where rule 110 must allow TCP ports 1024 to 65535 or the reply is dropped. Because of this complexity most designs rely on security groups for nearly all filtering and use a custom NACL only for a particular reason, such as blocking a known bad address range for a whole subnet, which a security group cannot do.

### Azure network security groups

Azure combines both ideas in the **network security group** (NSG). An NSG is stateful like an AWS security group, but its rules have a priority number from 100 to 4096, lowest first, and may allow or deny. It can attach to a subnet or to a network interface. Each NSG ends with built-in default rules at priorities 65000 and above, including one that allows traffic within the virtual network, one that allows Azure's load balancer, and one that denies all other inbound traffic. Your rules sit above these, so a rule at priority 100 is checked before them.

### Least privilege in practice

Open only the ports and sources a tier needs. The web tier accepts HTTPS from anywhere, because customers are anywhere. The application tier accepts traffic only from the web tier, and the database accepts traffic only from the application tier. That chain means a compromised web server can reach the application tier on its one port and nothing else.

Administration needs care. Opening SSH (TCP 22) or Remote Desktop (TCP 3389) to `0.0.0.0/0` exposes every server to constant guessing attacks from the internet. Reach servers through a VPN, a bastion host that you harden and monitor, or the provider's session-based remote access, and restrict the source range as far as you can.

### In practice

- Allow HTTPS to the web tier from anywhere, and PostgreSQL to the database tier only from the app tier:

```bash
aws ec2 create-security-group --group-name web-sg \
  --description "Web tier" --vpc-id vpc-0abc
aws ec2 authorize-security-group-ingress --group-id sg-0web \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id sg-0db \
  --protocol tcp --port 5432 --source-group sg-0app
```

The first command creates the group and prints its ID. The second adds an inbound rule for TCP 443 from any address. The third lets only members of the app group, `sg-0app`, reach the database group on TCP 5432, the PostgreSQL port.

- In Azure, the equivalent rule for the web tier is an NSG rule:

```bash
az network nsg rule create --resource-group rg-app --nsg-name web-nsg \
  --name allow-https --priority 100 --direction Inbound --access Allow \
  --protocol Tcp --destination-port-ranges 443 --source-address-prefixes Internet
```

- When a connection fails, work out which layer blocks it: is there a route, does the security group or NSG allow it, and does a NACL allow it both ways?

### Common mistakes

- Opening SSH or RDP to `0.0.0.0/0`.
- Writing a NACL that allows port 443 inbound but forgets the return traffic, so connections hang.
- Expecting a security group to have a deny rule. In AWS it does not. Use a NACL or an NSG.
- Using IP addresses in rules when a security group reference would keep working as servers change.
- Leaving old rules in place after the application changes.

### Key ideas

- A security group is a stateful, allow-only firewall on the resource.
- A network ACL is a stateless, ordered filter on the subnet with allow and deny rules, so return traffic needs its own rule.
- An Azure NSG is stateful, uses priorities from 100 to 4096 and supports allow and deny.
- Rules that name a security group stay correct as servers come and go.
- Give each tier only the access it needs and keep management ports closed to the internet.

### Key terms

- **Security group**: a stateful, resource-level firewall.
- **Network ACL**: a stateless, subnet-level filter with ordered rules.
- **Network security group**: Azure's stateful filter, attachable to a subnet or interface.
- **Stateful**: return traffic for an allowed flow is allowed automatically.
- **Ephemeral port**: a temporary high port a client uses for its side of a connection.
- **Bastion host**: a hardened server used as a controlled entry point for administration.

## Lesson 4: Peering and transit

The orders application is not alone. Another team runs a shared services network with logging and authentication, and a third team runs a reporting application in a different network. Separate cloud networks often need to talk to each other. This lesson covers the two main ways to connect them, **peering** and a **transit hub**, why one scales and the other does not, and how to expose a single service without opening a whole network. By the end you should be able to choose between them and avoid the classic reachability traps.

### Peering: a direct private link

**Peering** is a direct private connection between two virtual networks. Traffic travels over the provider's own backbone and does not cross the public internet. It behaves as if the two networks were adjacent: resources reach each other by private address, with no gateway and no extra bandwidth bottleneck.

Peering works only if the two ranges do not overlap, for the same reason as before: a router cannot send a packet to one of two identical addresses. You create the connection, and then you must add routes in each network pointing the other's range at the peering. Creating the peering without the routes is the most common mistake. Security rules apply as well: a peering does not bypass security groups or NSGs, so each side must allow the other's address range.

### Peering is not transitive

The rule that surprises newcomers is that peering is **not transitive**. If the orders network peers with the shared services network, and shared services peers with the reporting network, orders cannot reach reporting through shared services. Each peering carries traffic only between the two networks it joins. To connect orders and reporting you must peer them directly.

That has a cost as the number of networks grows. If every network must reach every other, you need a peering for each pair, which is n(n-1)/2 connections for n networks. Ten networks need 45. Each peering also needs routes and rules on both sides, and the configuration quickly becomes unmanageable.

### Transit hubs: one connection point

A **transit hub** is a service that connects many networks through one central point and does allow traffic to pass between them. Each network connects to the hub once, so ten networks need ten connections, not 45. This pattern is called **hub and spoke**: the hub is in the middle and each network is a spoke. AWS offers Transit Gateway. In Azure you build a hub virtual network, often with a firewall, or use Virtual WAN. Google Cloud offers Network Connectivity Center.

A hub also gives you a single place to inspect traffic. You can route everything between spokes through a firewall in the hub, and that design is common for organizations that must log and control all cross-network traffic. The same hub often terminates the VPN or private link to the office, covered in the next module.

The trade-off is cost and one more thing to plan: hubs usually charge for attachments and for data processed, and the hub's route tables decide which spokes may talk to which.

### Walking through a peering

Take the orders network `10.20.0.0/16` and the shared services network `10.50.0.0/16`. Once the peering shows as connected, nothing flows yet. On the orders side you add a route in the subnets' route table sending `10.50.0.0/16` to the peering connection, and on the shared services side a route sending `10.20.0.0/16` back to it. A server at `10.20.11.5` can now send a packet to the log server at `10.50.3.8`, and the peering carries it. The log server's security group must also allow the source range `10.20.0.0/16`, or the packet arrives and is dropped. If any of these four pieces is missing, the symptom is the same: a connection that times out. That is why you check them in order, peering status, routes on both sides, then security rules.

Traffic between peered networks is fast and needs no gateway to maintain, but providers commonly charge for data that crosses a peering, especially between regions. Check the provider's pricing before you design a chatty link across a region boundary.

### Exposing one service, not a whole network

Sometimes another team needs only one service from you, such as an API, and you do not want to open your network or worry about overlapping addresses. **Private endpoint** services solve this. AWS PrivateLink and Azure Private Link create a private address inside the consumer's network that connects to your service and nothing else. The consumer never gets a route into your network, and the ranges can even overlap. For a single-service need, this is safer than peering, because the other team can reach that one service and nothing else in your network.

### In practice

- Peer two Azure VNets. Azure creates peering from each side, and because the VNets are in different resource groups, each command passes the remote VNet as a full resource ID:

```bash
az network vnet peering create --name app-to-shared \
  --resource-group rg-app --vnet-name app-prod \
  --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-shared/providers/Microsoft.Network/virtualNetworks/shared-services \
  --allow-vnet-access
az network vnet peering create --name shared-to-app \
  --resource-group rg-shared --vnet-name shared-services \
  --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-app/providers/Microsoft.Network/virtualNetworks/app-prod \
  --allow-vnet-access
```

`<sub-id>` stands for your subscription ID. `--allow-vnet-access` lets the two networks' resources talk. The peering only becomes connected once both directions exist, so check both show the status Connected.

- In AWS the sequence is different. One side requests the connection, the other accepts it, and then both route tables need a route to the other range:

```bash
aws ec2 create-vpc-peering-connection --vpc-id vpc-0aaa --peer-vpc-id vpc-0bbb
aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id pcx-0abc
```

- Use peering for a few networks and a transit hub once the count grows or you need central inspection.

### Common mistakes

- Creating the peering and forgetting the routes.
- Expecting traffic to pass through a peered network to a third one.
- Peering networks whose ranges overlap.
- Forgetting to allow the peer's range in security rules.
- Opening a whole network to a team that needs only one service.

### Key ideas

- Peering is a private link between two virtual networks on the provider's backbone, and it needs routes and security rules on both sides.
- Peering is not transitive, so a mesh of n networks needs n(n-1)/2 peerings.
- A transit hub connects each network once and lets traffic pass between them, and it is the place to inspect traffic.
- Private endpoint services expose one service privately without opening the network.
- Address ranges must not overlap, except when using private endpoints.

### Key terms

- **Peering**: a private link between two cloud networks.
- **Transitive routing**: traffic passing through one network to reach another.
- **Hub and spoke**: a central network connected to many others.
- **Transit gateway**: a service that connects many networks through one hub.
- **Private endpoint**: a private address in your network for a provider service.

## Lesson 5: Cloud load balancers and gateways

The orders application now has networks, subnets, rules and a link to shared services. Two jobs remain: letting customers in without exposing the servers, and spreading their requests over several servers so that one failing does not take the site down. **Gateways** connect the cloud network to the outside, and **load balancers** spread traffic across resources inside it. Module 57 explained load balancing in general. This lesson shows how the cloud providers package it and how it fits into the layout. By the end you should be able to describe a standard three-tier design and say why each piece sits where it does.

### Managed load balancers

A cloud **load balancer** is a service the provider runs for you. You do not install software on a server. The provider scales it, spreads it across availability zones and replaces failed parts. You configure three things: a **listener**, which is the port and protocol it accepts traffic on, rules that decide where requests go, and **targets**, the servers that receive them.

There are two kinds, by layer. A **layer 7** balancer understands HTTP. It can route by host name or path, send `/api` to one group of servers and `/images` to another, and handle TLS. AWS calls this the Application Load Balancer, and Azure calls it Application Gateway. A **layer 4** balancer works only with addresses and ports, so it is faster and handles any protocol over TCP or UDP. AWS has the Network Load Balancer and Azure has Azure Load Balancer. Choose layer 7 for web applications that need path or host routing, and layer 4 for other protocols or extreme throughput.

### Health checks

A balancer must not send customers to a dead server. It therefore runs a **health check**, regularly requesting a page or opening a connection to each target. A target that fails the check stops receiving traffic until it passes again. The check itself is network traffic, so the targets' security rules must allow it. In AWS, allow the balancer's security group as a source. In Azure the default NSG rules already allow the health probes from the Azure load balancer tag. A frequent cause of "all targets unhealthy" is a firewall rule that blocks the checks. The check also has to ask a question the server answers correctly: if the balancer requests `/health` and the application only serves `/`, the target is marked unhealthy even though customers could use it. Make the check path, port and expected response match what the application really offers, and keep it cheap, because the balancer repeats it every few seconds for every target.

### Internet-facing and internal balancers

An **internet-facing** balancer has public addresses and accepts customers' traffic. An **internal** balancer has only private addresses and serves other tiers, for example spreading the web tier's calls across several application servers. Using an internal balancer between tiers keeps the application servers private while still giving them redundancy.

Many balancers also end TLS. The certificate is installed on the balancer, which decrypts the request, applies its rules and forwards it to the targets. That relieves the servers of the work and lets the balancer read the request for layer 7 rules. Decide whether traffic between the balancer and the servers should be encrypted too. For sensitive data it usually should.

### Putting the pieces together

A common three-tier layout in the network `10.20.0.0/16` looks like this:

| Tier | Subnets | Contains |
| --- | --- | --- |
| Public | 10.20.1.0/24, 10.20.2.0/24 | Internet-facing load balancer, NAT gateways |
| Application | 10.20.11.0/24, 10.20.12.0/24 | Application servers, private |
| Database | 10.20.21.0/24, 10.20.22.0/24 | Databases, private |

Each pair of subnets is in two zones. Only the load balancer accepts traffic from the internet. The application tier accepts traffic only from the load balancer's security group, and the database accepts traffic only from the application tier. Outbound updates leave through a NAT gateway in each public subnet. Following a customer request: it arrives at the load balancer's public address, the balancer picks a healthy application server, the server queries the database, and the answer returns along the same path.

### Gateways and high availability

Besides the internet and NAT gateways, a network can have a VPN gateway or a dedicated private link to an office, which the next module covers. A gateway that exists in only one zone is a single point of failure. To call a design highly available, put a NAT gateway in each zone and make each private subnet use the one in its own zone, so a zone failing does not remove outbound access for the other.

Remember cost. Load balancers and NAT gateways charge for each hour they exist and for the data they process, whether or not anyone uses them.

### In practice

- Check the layout by listing the subnets, with their ranges and zones:

```bash
aws ec2 describe-subnets --filters Name=vpc-id,Values=vpc-0abc \
  --query 'Subnets[].[SubnetId,CidrBlock,AvailabilityZone]' --output table
```

`--filters` limits the output to one network, and `--query` picks three fields. You should see two subnets in each tier, in different zones.

- If a balancer reports all targets unhealthy, look at the health check path and port, then at the targets' security group rules for the balancer.

### Common mistakes

- Putting application servers in public subnets so they can be reached directly.
- Using one balancer or one NAT gateway in one zone and calling the design highly available.
- Health checks failing because the targets block the balancer.
- Forgetting that NAT gateways and balancers cost money while they exist. Remove test resources.

### Key ideas

- A managed load balancer is configured with listeners, rules and targets, and the provider runs it.
- Layer 7 balancers route by host and path, and layer 4 balancers route by address and port.
- Health checks keep traffic away from failed targets, and the targets' firewall rules must allow them.
- Internet-facing balancers take customers' traffic, and internal ones link the tiers.
- A highly available design repeats balancers and NAT gateways in more than one zone.

### Key terms

- **Application load balancer**: a layer 7 balancer that routes by request content.
- **Network load balancer**: a layer 4 balancer that routes by address and port.
- **Internal load balancer**: a balancer with only private addresses.
- **Listener**: the port and protocol a balancer accepts traffic on.
- **Health check**: a regular test that decides whether a target receives traffic.
- **Target**: a server that a load balancer sends traffic to.

## Lesson 6: Cloud route tables and effective routes

Every cloud subnet uses a route table that decides where its traffic goes next. Most cloud connectivity problems come down to a route that is missing, or a different route winning than you expected. This lesson explains how routes combine, how to see the final list a resource uses and how to turn it into a quick diagnosis. By the end you should be able to find out why traffic from one server never reaches another, before you read a single firewall rule.

### What a route table contains

A route table is a list of routes, and each route pairs a **destination prefix** with a **next hop**. Depending on the cloud, a route table is attached to a subnet, or to the whole network. Typical next hops are the local network, an internet gateway, a NAT gateway, a peering connection, a transit gateway, a VPN, and a virtual appliance such as a firewall. A special case is a route whose target no longer exists: AWS shows the state `blackhole`, and Azure uses the next hop type `None`. Traffic matching a blackhole route is dropped.

In AWS, a subnet with no explicit route table association uses the network's main route table, so a subnet can quietly follow a table you did not choose for it.

### Where the routes come from

You add some routes yourself. These are **static** or custom routes, such as "send `10.30.0.0/16` to the peering connection". Others are added by the cloud: the local route, and default routes for private ranges and the internet. A third group is learned from gateways. When a VPN or transit gateway uses BGP, the routes it learns can be **propagated** into the route table automatically.

Because routes arrive from several sources, the list a resource actually uses is the merge of all of them. That merged list is the **effective routes**. It is the truth: what you typed into one table is only part of it, and the effective routes show what actually applies.

### Which route wins

The rule is the **longest prefix match** you know from physical routers. Given a destination, the router finds all routes whose prefix contains it and picks the most specific. For `10.30.5.9`, a route for `10.30.5.0/24` beats one for `10.30.0.0/16`, which beats the default `0.0.0.0/0`.

When two routes have the same prefix, the cloud applies its own tie-break, and the rules differ. AWS prefers a static route over a propagated one when they match. Azure picks by source: a user-defined route first, then a BGP route, then a system route. Some system routes, such as those for the virtual network and peerings, are preferred even over a more specific BGP route. Rules like these change, so read the provider's current page when a tie matters.

### Routes are only half the story

A route showing the right next hop does not mean traffic flows. Security groups, NSGs and NACLs can still block it. The reverse also matters: **return traffic needs a route back**. If the server at `10.30.5.9` has no route to the sender's range, replies are lost, and it looks as though the request was never answered.

This is especially important when you send traffic through a firewall appliance. A custom route sending `0.0.0.0/0` to the firewall makes outbound traffic pass through it, but if the reply returns by a different path, the firewall sees only half the conversation and drops it. This is an **asymmetric path**. The fix is to make sure the return route also goes through the firewall.

### Forcing traffic through an appliance

Sometimes you want traffic to take a detour on purpose, for example through a firewall in the hub. You add a custom route, in Azure called a user-defined route, whose next hop is the appliance's private address, such as a virtual appliance at `10.50.0.4`. Because it is a custom route, it wins ties against system routes in Azure. For `0.0.0.0/0` it replaces the default internet route for that subnet. The appliance must be set to forward packets that are not addressed to itself (IP forwarding), or it will drop everything, and the appliance needs a route to send the packets on to their destination. A forced path adds one more place for the mistakes in this lesson to hide, so test it with one subnet before you apply it everywhere.

### A diagnosis order that works

Start with the routes, because they are quick to read and cheap to rule out. First, find the effective routes of the source. Second, find the most specific route that matches the destination and look at its next hop. If it is missing or a blackhole, you have found the fault. Third, check the same from the other end for the return path. Only then look at security groups, NSGs and NACLs. Skipping straight to firewalls wastes time when the packets never leave the source.

### In practice

- In AWS, list the routes in a subnet's route table:

```bash
aws ec2 describe-route-tables --filters Name=association.subnet-id,Values=subnet-0123456789abcdef0
```

The filter selects the table associated with that subnet. If the output is empty, the subnet has no explicit association and uses the main table, so repeat the command filtering on `association.main`. Look at each route's destination and its target, and at the `State` field, where `blackhole` marks a dead route.

- In Azure, show the effective routes of a network interface:

```bash
az network nic show-effective-route-table --resource-group lab-rg --name vm1-nic --output table
```

The columns show the source (Default, User or a gateway), the state, the address prefix and the next hop type. Find the destination in the prefix column. If its next hop type is `None`, traffic is dropped.

- Example: `vm1` cannot reach `10.30.5.9`. The effective routes show `10.30.0.0/16` going to the peering, so routing is fine on that side. The peer's route table has no route back to `10.20.0.0/16`, so replies are lost. Adding the missing route fixes it.

### Common mistakes

- Adding a route to one subnet's table and forgetting the table used at the other end.
- Overlapping address ranges between networks, which make peering or VPN routes unusable.
- Sending `0.0.0.0/0` to a firewall appliance without a return route, causing asymmetric traffic.
- Assuming peering is transitive when most clouds require a transit service for more than two networks.
- Debugging security groups first when the effective routes show the traffic never reaches the destination.

### Key ideas

- A route table pairs prefixes with next hops, and routes come from you, from the cloud and from gateways.
- The effective routes are the merged list a resource actually uses.
- The longest prefix match wins, and each cloud has its own tie-break for equal prefixes.
- A blackhole route or a next hop of `None` drops traffic.
- Return traffic needs a route back, and forced firewall paths must be symmetric.

### Key terms

- **Route table**: the list of prefixes and next hops used by a subnet.
- **Effective routes**: the final merged routes a resource actually uses.
- **Longest prefix match**: the most specific route wins.
- **Blackhole route**: a route whose traffic is dropped.
- **Route propagation**: routes learned from a gateway being added to a route table automatically.
- **Asymmetric path**: a return path that differs from the outgoing one.
