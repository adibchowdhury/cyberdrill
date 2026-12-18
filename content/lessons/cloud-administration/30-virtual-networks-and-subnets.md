# Module 30: Virtual Networks and Subnets

Every cloud server lives on a network you define. This module covers virtual networks (Azure) and VPCs (AWS), how to plan an address space with CIDR, how to carve it into subnets, how private and public addresses differ, and how to avoid ranges that overlap with your office or other networks.

## Lesson 1: Virtual networks and VPCs

A virtual network is your own private, software-defined network inside the cloud. Resources placed in it can talk to each other by private address, and nothing outside can reach them unless you allow it.

### Key ideas
- In Azure it is a **virtual network (VNet)**. In AWS it is a **Virtual Private Cloud (VPC)**. The idea is the same: an isolated network with an address range you choose.
- Both are **regional**. A VNet or VPC belongs to one region and cannot span two. To connect networks in different regions you peer or link them (later modules).
- A virtual network is **isolated by default**. Two VNets, or two VPCs, cannot talk to each other until you connect them.
- A VNet holds one or more **address spaces** (Azure lets you add more later). A VPC has a primary IPv4 CIDR block and can have additional blocks.
- The network is divided into **subnets**. Servers, network interfaces and many managed services are placed in a subnet and get their address from it.
- The network is free to create in both clouds. You pay for what you attach to it, such as gateways, public IP addresses and data moving between regions.
- Inside the network, the platform provides the basics for you: DHCP for private addresses, DNS, and routing between subnets. You do not run a router.
- Plan the network **before** you deploy servers. Changing an address range later means moving or rebuilding what is in it.

### In practice
- Create a VNet with the Azure CLI:

```bash
az group create --name rg-net --location westeurope
az network vnet create --name vnet-orders --resource-group rg-net --location westeurope --address-prefixes 10.30.0.0/16
```

- The same in PowerShell:

```powershell
New-AzVirtualNetwork -Name vnet-orders -ResourceGroupName rg-net -Location westeurope -AddressPrefix 10.30.0.0/16
```

- The AWS equivalent:

```bash
aws ec2 create-vpc --cidr-block 10.30.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=vpc-orders}]'
```

- List what already exists before you add anything, so you can see which ranges are taken:

```bash
az network vnet list --query "[].{name:name, space:addressSpace.addressPrefixes}" --output table
```

### Common mistakes
- Accepting the portal's default address range (often 10.0.0.0/16) in every project. Many networks then use the same range and cannot be connected later.
- Assuming one VNet spans regions.
- Putting every environment (development, test, production) in one network with no separation.

### Key terms
- **Virtual network (VNet):** Azure's private network inside one region.
- **VPC:** AWS's equivalent, a virtual private cloud inside one region.
- **Address space:** the range of IP addresses a virtual network owns.
- **Isolation:** a virtual network cannot be reached from other networks unless you connect it.

## Lesson 2: Planning address spaces with CIDR

You choose the address range yourself, so you must choose it well. CIDR notation (covered in Module 5) writes a range as an address and a prefix length.

### Key ideas
- A **/16** has 65,536 addresses, a **/24** has 256, a **/28** has 16. Each step of one in the prefix halves or doubles the size.
- Use **private ranges** only (RFC 1918): `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. These are not routed on the public internet.
- Azure does not allow some ranges inside a VNet, including `224.0.0.0/4` (multicast), `255.255.255.255/32`, `127.0.0.0/8` (loopback) and `169.254.0.0/16` (link-local). Check the current Azure documentation for the full list.
- Size for growth. A network that is too small is hard to fix; a network that is too large costs nothing extra. A /16 for a VNet is a common choice, split into smaller subnets.
- Write the plan down before you build: which range, which subnet gets which block, and what is left in reserve. A spreadsheet or table is enough.
- A good plan leaves **gaps**. Do not use every block on day one; keep space for a gateway subnet, a firewall subnet or a new tier.
- Your **whole company** shares one address plan, even across clouds. Check what the office, other cloud networks and partners already use before choosing.

### In practice
- Plan a /16 and split it into /24 subnets:

| Purpose | Range | Addresses |
|---|---|---|
| Whole network | 10.30.0.0/16 | 65,536 |
| Web tier | 10.30.1.0/24 | 256 |
| App tier | 10.30.2.0/24 | 256 |
| Database tier | 10.30.3.0/24 | 256 |
| Reserved for growth | 10.30.4.0/22 and above | 1,024 and more |

- A quick way to check a size: a /24 leaves 8 host bits, and 2 to the power of 8 is 256.
- Keep different environments in different second octets (for example 10.30 for production, 10.31 for test) so a glance at an address tells you where it is.

### Common mistakes
- Choosing a /24 for the whole network "because it is enough", then running out when the first managed service asks for its own subnet.
- Using a public range, such as 8.8.0.0/16, because it was easy to remember. Traffic for that range can then never reach the real internet hosts.
- Keeping the plan only in someone's head.

### Key terms
- **CIDR:** an address followed by a slash and the number of fixed bits, such as `10.30.0.0/16`.
- **RFC 1918:** the standard that reserves the three private IPv4 ranges.
- **Prefix length:** the number after the slash. A smaller number means a bigger range.
- **Address plan:** the written record of which range is used for what.

## Lesson 3: Creating subnets

A subnet is a slice of the network's address space. It is where your servers actually get their addresses.

### Key ideas
- Every subnet range must sit **inside** the virtual network's address space, and subnets in the same network must **not overlap** each other.
- The platform **reserves five addresses in every subnet**, in both Azure and AWS: the first four and the last one. A /24 therefore gives **251** usable addresses, not 256. Azure uses them for the network address, the default gateway, two DNS mappings and the broadcast address.
- The smallest Azure subnet is a **/29** (8 addresses, 3 usable). The smallest AWS subnet is a **/28**. For real workloads use a /24 or larger.
- In Azure, a subnet **spans all availability zones** in the region. In AWS, a subnet lives in **one availability zone**, so you create one subnet per zone for high availability.
- A common design is **one subnet per tier** (web, app, database). It lets you apply different security rules to each (Module 31).
- Some services need a **dedicated subnet** with a fixed name, such as `GatewaySubnet` for a VPN gateway, `AzureFirewallSubnet` for Azure Firewall and `AzureBastionSubnet` for Azure Bastion. Plan space for them early.
- Azure is **not** "public" or "private" by subnet. In AWS, a **public subnet** is one whose route table sends internet traffic to an internet gateway; a private subnet has no such route.

### In practice
- Add the three tier subnets in Azure:

```bash
az network vnet subnet create --resource-group rg-net --vnet-name vnet-orders --name snet-web --address-prefixes 10.30.1.0/24
az network vnet subnet create --resource-group rg-net --vnet-name vnet-orders --name snet-app --address-prefixes 10.30.2.0/24
az network vnet subnet create --resource-group rg-net --vnet-name vnet-orders --name snet-db --address-prefixes 10.30.3.0/24
```

- The same, in PowerShell, with the subnet configurations created first and then added to the network:

```powershell
$web = New-AzVirtualNetworkSubnetConfig -Name snet-web -AddressPrefix 10.30.1.0/24
$app = New-AzVirtualNetworkSubnetConfig -Name snet-app -AddressPrefix 10.30.2.0/24
New-AzVirtualNetwork -Name vnet-orders -ResourceGroupName rg-net -Location westeurope -AddressPrefix 10.30.0.0/16 -Subnet $web, $app
```

- In AWS, a subnet is tied to a zone:

```bash
aws ec2 create-subnet --vpc-id vpc-0abc1234 --cidr-block 10.30.1.0/24 --availability-zone eu-west-1a
```

- Use a clear naming pattern such as `snet-<tier>` so a name tells you what the subnet is for.

### Common mistakes
- Forgetting the five reserved addresses when sizing a small subnet.
- Making the subnet exactly as big as the servers you have today.
- Creating the subnet for a gateway or firewall with the wrong name, so the service refuses to deploy.
- Creating all AWS subnets in one zone, so a zone failure takes the whole workload down.

### Key terms
- **Subnet:** a smaller range of addresses inside a virtual network.
- **Reserved addresses:** the five addresses per subnet that the platform keeps for itself.
- **Gateway subnet:** a dedicated subnet that a gateway service must be deployed into.
- **Public subnet (AWS):** a subnet with a route to an internet gateway.

## Lesson 4: Private and public IP addresses

Every network interface has a private address. A public address is optional and is a separate resource.

### Key ideas
- A **private IP address** comes from the subnet and is used inside the virtual network and over connections to it. It is never reachable from the internet directly.
- A **public IP address** is routable on the internet. It is attached to a network interface or to a service, such as a load balancer.
- A private address can be **dynamic** (assigned by DHCP from the subnet, and kept while the machine exists) or **static** (you choose it). Use static for things that other systems point at, such as a domain controller or a DNS server.
- In Azure, a public IP is its own resource with a **SKU**. Use the **Standard** SKU, which is static and secure by default: inbound traffic is blocked until you allow it with a network security group. The Basic SKU has been retired.
- In AWS, a public address is either an auto-assigned public IPv4 address (which changes when an instance is stopped and started) or an **Elastic IP**, which you keep until you release it. AWS now charges for every public IPv4 address, so check the current pricing and use them sparingly.
- **Outbound** access is a separate question. A server with only a private address can still need to reach the internet for updates, which is handled by a NAT service (a **NAT Gateway** in Azure and AWS). Microsoft is moving new virtual networks away from default outbound access, so plan an explicit outbound path and check the current documentation.
- The **fewer public IPs, the smaller the attack surface**. Put web servers behind a load balancer and keep application and database servers private. Administrators connect with a VPN or Azure Bastion instead of a public address (Module 31).

### In practice
- Create a static Standard public IP in Azure:

```bash
az network public-ip create --resource-group rg-net --name pip-web --sku Standard --allocation-method Static
```

- Show the private and public addresses of a VM:

```bash
az vm list-ip-addresses --resource-group rg-net --name vm-web01 --output table
```

- In AWS, allocate an Elastic IP and attach it to an instance:

```bash
aws ec2 allocate-address --domain vpc
aws ec2 associate-address --instance-id i-0abc1234567890def --allocation-id eipalloc-0abc1234
```

- List public IPs now and then. An unused public IP is a cost and a forgotten door.

### Common mistakes
- Giving every VM a public IP "so I can connect".
- Relying on a dynamic public address that changes, then having DNS point to an address that is no longer yours.
- Setting a static private address inside the operating system instead of in the platform. Set it in the cloud so the platform and the machine agree.
- Leaving Elastic IPs allocated but unattached after a project ends.

### Key terms
- **Private IP address:** an address from the subnet, reachable only inside the network and connected networks.
- **Public IP address:** an address reachable from the internet.
- **Elastic IP:** a static public IPv4 address in AWS that you keep until you release it.
- **NAT Gateway:** a service that lets private resources reach the internet without being reachable from it.

## Lesson 5: Avoiding overlapping ranges

Two networks can only be connected if their address ranges do not overlap. The mistake is cheap to avoid at the start and very expensive to fix later.

### Key ideas
- Two ranges **overlap** if any address is in both. `10.20.0.0/16` and `10.20.5.0/24` overlap, because the second sits inside the first. `10.20.0.0/16` and `10.30.0.0/16` do not.
- A router cannot tell which network an address belongs to if two networks both claim it. Connections between them fail or send traffic to the wrong place.
- Overlap blocks the connections you will need later: **VNet peering**, **VPC peering**, **VPN gateways** and **ExpressRoute or Direct Connect** to the office. Azure refuses to peer VNets with overlapping address spaces, and AWS does the same for VPC peering.
- Every network you may connect to counts: the office, other offices, other cloud subscriptions and accounts, and partners. Ask for their ranges before you choose yours.
- Keep a **central register** of ranges (an IPAM list). Azure Virtual Network Manager and Amazon VPC IP Address Manager can help at scale, but a shared table works for a small company.
- Check a plan by converting each range to its first and last address and comparing them, or use a subnet calculator.
- If you find an overlap after the fact, the options are to re-address one network (disruptive), or to put **NAT** between them (complex, and hides real addresses). Neither is pleasant.

### In practice
- The office uses `10.20.0.0/16`. Check a proposed cloud range against it:

| Proposed range | Overlaps 10.20.0.0/16? | Why |
|---|---|---|
| 10.20.8.0/24 | Yes | Inside the office range |
| 10.0.0.0/8 | Yes | Contains the office range |
| 10.30.0.0/16 | No | Different second octet |
| 192.168.0.0/16 | No | Different private block |

- List the ranges already used across your Azure subscriptions:

```bash
az network vnet list --query "[].{name:name, space:addressSpace.addressPrefixes[0]}" --output table
```

- And the VPCs in an AWS region:

```bash
aws ec2 describe-vpcs --query "Vpcs[].{id:VpcId, cidr:CidrBlock}" --output table
```

- Write the final plan to a shared document and note who owns each range.

### Common mistakes
- Using `10.0.0.0/16` or `192.168.1.0/24` because they are the defaults. Home routers, offices and VPN clients use them too.
- Checking only the office and forgetting a second cloud account or a partner's network.
- Choosing a range so large (such as `10.0.0.0/8`) that it overlaps almost everything.
- Assuming an overlap can be fixed later without downtime.

### Key terms
- **Overlap:** two ranges that share at least one address.
- **Peering:** a direct private link between two virtual networks.
- **IPAM:** IP address management, the practice and tooling for tracking who uses which ranges.
- **NAT:** translating addresses so two networks with the same range can exchange traffic.
