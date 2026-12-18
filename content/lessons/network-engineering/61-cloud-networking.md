# Module 61: Cloud Networking

A cloud provider gives you a private network you build with software instead of cables and switches. The ideas are the ones you already know: address ranges, subnets, routing tables, firewalls and gateways. The names and some defaults differ by provider. This module uses AWS and Azure for examples and notes where Google Cloud differs. Always check the current provider documentation, because limits and behaviour change. Addresses and names are invented examples.

## Lesson 1: Cloud virtual networks

A cloud virtual network is a private, isolated network that only your account can use until you connect it to something else.

### Key ideas
- **VPC and VNet.** AWS and Google Cloud call it a Virtual Private Cloud (VPC). Azure calls it a virtual network (VNet). It is your private address space inside the provider.
- **You choose the address range.** You give the network one or more private CIDR blocks, such as 10.20.0.0/16. Use RFC 1918 ranges.
- **Scope differs.** An AWS VPC and an Azure VNet belong to one region. A Google Cloud VPC network is global, and its subnets are regional.
- **Isolation by default.** Nothing outside the network can reach resources in it, and different customers' networks never mix, even when they use the same address range.
- **Plan addresses first.** The range cannot overlap any network you later want to connect to, including your office and other cloud networks. Overlapping ranges cannot be peered or routed between.
- **Shared responsibility.** The provider runs the physical network. You design the address plan, routes and firewall rules.

### In practice
Create a network for a new application. The /16 gives room for many /24 subnets.

```bash
# AWS CLI
aws ec2 create-vpc --cidr-block 10.20.0.0/16 \
  --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=app-prod}]'

# Azure CLI
az network vnet create --name app-prod --resource-group rg-app \
  --address-prefixes 10.20.0.0/16
```

Before you choose 10.20.0.0/16, check that no other site, cloud network or VPN uses it. Changing the range later is painful, so leave room to grow.

### Common mistakes
- Choosing 10.0.0.0/16 because it is the default in a wizard, then finding the office already uses it.
- Making the network too small and running out of addresses when the app grows.
- Assuming a network in one region reaches another region automatically.
- Assuming the cloud network behaves exactly like a physical LAN. Some things, such as broadcast and multicast, are limited or not supported.

### Key terms
- **VPC**: a private virtual network in AWS or Google Cloud.
- **VNet**: a private virtual network in Azure.
- **CIDR block**: the address range given to a network.
- **Region**: a geographic area where a provider runs data centres.

## Lesson 2: Cloud subnets and routing

You divide the network into subnets, and route tables decide where traffic from each subnet goes.

{{visual:cloud-route-table}}

### Key ideas
- **Subnets.** A subnet is a slice of the network's range, such as 10.20.1.0/24. In AWS a subnet lives in one availability zone. In Azure a subnet can span all zones in the region.
- **Reserved addresses.** Providers keep a few addresses in every subnet. AWS and Azure reserve five. A /24 gives 251 usable addresses, not 254.
- **Route tables.** Each subnet uses a route table. A local route for the network's own range is always present, so resources in the same network can reach each other.
- **Public and private subnets.** In AWS, a public subnet has a route to an internet gateway for 0.0.0.0/0, and its instances have public addresses. A private subnet has no such route.
- **Outbound only.** A private subnet can reach the internet through a NAT gateway, which sits in a public subnet. Replies come back, but nobody on the internet can start a connection in.
- **Longest prefix wins.** As with any router, the most specific matching route is used.

### In practice
This builds a public subnet in AWS. The IDs are placeholders.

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

The route to the internet gateway is what makes the subnet public. For a typical application, put web servers or load balancers in public subnets, and application servers and databases in private ones. Create a pair in a second zone so one zone failing does not take the app down.

### Common mistakes
- Calling a subnet private without checking its route table.
- Putting a database in a public subnet because it was quicker.
- Putting every subnet in one availability zone.
- Forgetting that a NAT gateway needs a public subnet and a route from the private subnet to reach it.

### Key terms
- **Route table**: the list of routes a subnet uses.
- **Internet gateway**: the connection between a network and the internet.
- **NAT gateway**: a managed service that gives private subnets outbound-only internet access.
- **Availability zone**: an isolated data centre location within a region.

## Lesson 3: Security groups and network ACLs

Cloud networks filter traffic in two places: at the resource, and at the subnet.

### Key ideas
- **Security group.** A stateful firewall attached to a resource's network interface. AWS security groups only have allow rules. Anything not allowed is denied. A new group denies all inbound traffic and allows all outbound.
- **Stateful.** If an inbound request is allowed, the reply is allowed automatically, whatever the outbound rules say.
- **Network ACL (NACL).** An AWS filter on a subnet. It is stateless, has numbered allow and deny rules, and checks them from the lowest number up, stopping at the first match. You must allow return traffic yourself, including the high-numbered ephemeral ports clients use.
- **Azure network security groups (NSG).** An NSG is stateful like a security group, but has priority numbers from 100 to 4096 and both allow and deny rules. It can attach to a subnet or an interface.
- **Reference groups, not addresses.** An AWS rule can name another security group as its source. Then "the app tier may reach the database on port 5432" keeps working as instances come and go.
- **Least privilege.** Open only the ports and sources a tier needs. Avoid 0.0.0.0/0 except for public web ports.

### In practice
Allow HTTPS to a web tier from anywhere, and PostgreSQL to the database tier only from the app tier:

```bash
aws ec2 create-security-group --group-name web-sg \
  --description "Web tier" --vpc-id vpc-0abc
aws ec2 authorize-security-group-ingress --group-id sg-0web \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id sg-0db \
  --protocol tcp --port 5432 --source-group sg-0app
```

Most designs use security groups for everything and leave the default NACL, which allows all traffic, alone. Add custom NACLs only for a clear reason, such as a subnet-wide explicit deny of a bad address range.

### Common mistakes
- Opening SSH (22) or RDP (3389) to 0.0.0.0/0. Use a bastion, a VPN, or the provider's session-based access.
- Writing a NACL that allows port 443 inbound but forgets the return traffic, so connections hang.
- Expecting a security group to have a deny rule. It does not in AWS; use a NACL or NSG for that.
- Leaving old rules in place after the app changes.

### Key terms
- **Security group**: a stateful, resource-level firewall.
- **Network ACL**: a stateless, subnet-level filter with ordered rules.
- **Stateful**: return traffic for an allowed flow is allowed automatically.
- **Ephemeral port**: a temporary high port a client uses for its side of a connection.

## Lesson 4: Peering and transit

Separate cloud networks often need to talk to each other: a shared services network, another team's application, or another region.

### Key ideas
- **Peering.** A direct private link between two networks. Traffic stays on the provider's backbone and does not cross the public internet. You create the connection, then add routes on both sides.
- **No overlap.** Peered networks must have non-overlapping address ranges.
- **Not transitive.** If A peers with B and B peers with C, A cannot reach C through B. You would peer A and C too.
- **Full mesh grows fast.** Peering n networks to each other needs n(n-1)/2 connections. Ten networks need 45.
- **Transit hub.** A hub service connects many networks through one point and does allow traffic to pass between them. AWS calls it Transit Gateway. Azure uses a hub-and-spoke design with Virtual WAN or a hub VNet and firewall. Google Cloud offers Network Connectivity Center.
- **Private service access.** Services such as AWS PrivateLink and Azure Private Link expose one service privately into your network without opening the whole network.
- **Security rules still apply.** A peering does not skip security groups or NSGs. Allow the other network's range explicitly.

### In practice
Peer two Azure VNets. Peering in Azure is created from each side. Because the VNets sit in different resource groups, each command passes the remote VNet as a full resource ID (a bare name is looked up in the local resource group):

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

In AWS, one side requests with `aws ec2 create-vpc-peering-connection --vpc-id vpc-0aaa --peer-vpc-id vpc-0bbb`, the other accepts with `aws ec2 accept-vpc-peering-connection`, and then both route tables need a route to the other range. Use peering for a few networks and a transit hub when the count grows or you need central inspection.

### Common mistakes
- Creating the peering and forgetting the routes.
- Expecting traffic to pass through a peered network to a third one.
- Peering networks whose ranges overlap, which fails or is unusable.
- Forgetting to allow the peer's range in security rules.

### Key terms
- **Peering**: a private link between two cloud networks.
- **Transitive routing**: traffic passing through one network to reach another.
- **Hub and spoke**: a central network connected to many others.
- **Private endpoint**: a private address in your network for a provider service.

## Lesson 5: Cloud load balancers and gateways

Gateways connect a cloud network to the outside, and load balancers spread traffic across resources inside it. Module 57 covers load balancing in general.

### Key ideas
- **Managed load balancers.** The provider runs them, scales them and spreads them over zones. You configure listeners, rules and targets.
- **Layer 7 and layer 4.** AWS Application Load Balancer and Azure Application Gateway work at layer 7 and route by host name or path. AWS Network Load Balancer and Azure Load Balancer work at layer 4 using addresses and ports.
- **Health checks.** Targets that fail their checks stop receiving traffic. The check must be allowed by the targets' security rules.
- **Internet-facing or internal.** Public balancers get addresses reachable from the internet. Internal ones have only private addresses and serve other tiers.
- **Gateways.** An internet gateway gives public access. A NAT gateway gives outbound-only access. A VPN gateway or a dedicated link connects to an office (module 62 covers this).
- **TLS at the balancer.** Many balancers hold the certificate and end TLS, then forward to the targets. Decide whether the back end should be encrypted too.

### In practice
A common three-tier layout in a network of 10.20.0.0/16:

- Public subnets 10.20.1.0/24 and 10.20.2.0/24, in two zones, hold the internet-facing load balancer and NAT gateways.
- Private subnets 10.20.11.0/24 and 10.20.12.0/24 hold the application servers.
- Private subnets 10.20.21.0/24 and 10.20.22.0/24 hold the database.

Only the load balancer accepts traffic from the internet. The application tier accepts traffic only from the load balancer's security group, and the database accepts only from the application tier. Check the layout by listing the subnets:

```bash
aws ec2 describe-subnets --filters Name=vpc-id,Values=vpc-0abc \
  --query 'Subnets[].[SubnetId,CidrBlock,AvailabilityZone]' --output table
```

### Common mistakes
- Putting the application servers in public subnets so they can be reached directly.
- Using one balancer or one NAT gateway in one zone and calling the design highly available.
- Health checks failing because the targets block the balancer.
- Forgetting that NAT gateways and balancers cost money for every hour they exist and for the data they process. Remove test resources.

### Key terms
- **Application load balancer**: a layer 7 balancer that routes by request content.
- **Network load balancer**: a layer 4 balancer that routes by address and port.
- **Internal load balancer**: a balancer with only private addresses.
- **Listener**: the port and protocol a balancer accepts traffic on.

## Lesson 6: Cloud route tables and effective routes

Every cloud subnet uses a route table that decides where its traffic goes next. Most cloud connectivity problems are a route that is missing, or a different route winning than you expected.

### Key ideas
- **Routes are per subnet or per network.** A route table is attached to a subnet, or in some clouds to the whole network. Each route pairs a destination prefix with a next hop.
- **Typical next hops.** Common targets are the local network, an internet gateway, a NAT gateway, a peering connection, a transit gateway or virtual network gateway, a VPN, and a virtual appliance such as a firewall.
- **Longest prefix match.** As on any router, the most specific matching prefix wins. A /24 route beats a /16 route, which beats the default route 0.0.0.0/0.
- **Local routes are automatic.** Traffic inside the virtual network is routed by a built-in route you usually cannot delete.
- **System routes and your own routes.** Clouds add default routes, and routes learned from gateways. You add static routes. When prefixes tie, each cloud has its own rule for which source wins, so check the provider's documentation.
- **Effective routes.** The route list a network interface or subnet actually uses is the merge of system, propagated and custom routes. Cloud portals and command line tools can display it, and it is the first thing to check when traffic goes the wrong way.
- **Routing is not permission.** A route can exist while a security group or network ACL still blocks the traffic, and return traffic needs a route back too.
- **Asymmetric paths.** Forcing outbound traffic through a firewall appliance with a custom route also requires the return path to come back through it, or the firewall drops the traffic.

### In practice
In AWS, you can list the routes in a subnet's route table with the CLI:

```bash
aws ec2 describe-route-tables --filters Name=association.subnet-id,Values=subnet-0123456789abcdef0
```

In Azure, you can view the effective routes of a network interface:

```bash
az network nic show-effective-route-table --resource-group lab-rg --name vm1-nic --output table
```

Read the output for the destination you care about, find the most specific prefix that matches, and check its next hop. If the next hop is `None` or a blackhole entry, traffic to that prefix is dropped.

### Common mistakes
- Adding a route in one subnet's table and forgetting the table used by the other end.
- Overlapping address ranges between networks, which makes peering or VPN routes impossible to use.
- Sending 0.0.0.0/0 to a firewall appliance without a return route, causing asymmetric traffic.
- Assuming peering is transitive when most clouds require a transit service to connect more than two networks.
- Debugging security groups first when the effective routes show the traffic never reaches the destination.

### Key terms
- **Route table**: the list of prefixes and next hops used by a subnet.
- **Effective routes**: the final merged routes a resource actually uses.
- **Longest prefix match**: the most specific route wins.
- **Blackhole route**: a route whose traffic is dropped.
