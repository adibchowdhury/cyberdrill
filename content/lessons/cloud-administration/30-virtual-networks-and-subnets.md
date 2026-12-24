# Module 30: Virtual Networks and Subnets

Every cloud server lives on a network you define. This module covers virtual networks (Azure) and VPCs (AWS), how to plan an address space with CIDR, how to carve it into subnets, how private and public addresses differ, and how to avoid ranges that overlap with your office or other networks. One example runs through it: a company called Contoso that is moving its orders application to the cloud and has an office network that already uses `10.20.0.0/16`.

## Lesson 1: Virtual networks and VPCs

When Contoso puts its first servers in the cloud, they need to talk to each other, and only to the people and systems that should reach them. On a physical network, someone buys switches and routers, cables them together and chooses addresses. In the cloud you get the same thing as software. By the end of this lesson you should be able to explain what a virtual network is, what the platform does for you inside it, and what you must decide before creating one.

### A private network made of software

A **virtual network** is your own private, software-defined network inside the cloud. In Azure it is called a **virtual network**, or **VNet**. In AWS it is a **Virtual Private Cloud**, or **VPC**. The idea is the same in both: an isolated network with an address range you choose. Resources that you place inside it, such as virtual machines, can talk to each other using private addresses, and nothing outside can reach them unless you allow it.

The word "isolated" has a precise meaning. If Contoso creates one VNet for the orders application and another for a different project, the two cannot talk to each other. Their traffic does not mix, even though the physical servers underneath may be shared with other customers. To let them communicate you must connect them deliberately, using features such as peering that later modules cover. Isolation is the starting point, and every connection is something you add.

### What the platform provides for you

Inside the network you do not build the basics. The platform hands out private IP addresses to your servers automatically, using DHCP, a standard way for a network to assign addresses. It provides name resolution, so servers can find each other by name. And it provides routing between the parts of the network, so you never configure a router just to let one subnet reach another. You describe the network you want, and the platform does the wiring.

You pay for very little of this. Creating a virtual network is free in both clouds. What you pay for are the things you attach to it, such as VPN gateways, public IP addresses and data that moves between regions.

### What happens when you create a server in it

Follow one server through. A Contoso administrator creates a VM called `vm-web01` and chooses the network `vnet-orders` and a subnet in it. The platform creates a **network interface**, the virtual equivalent of a network card, connects it to that subnet and gives it the next free private address, say `10.30.1.4`. The VM is attached to the interface. A second server created in another subnet gets an address from that subnet's range, such as `10.30.2.4`. When `vm-web01` sends a packet to `10.30.2.4`, the platform's routing delivers it between the two subnets with no router you configured. If both VMs were instead in two different networks, the packet would go nowhere, because isolation is the default. The same pattern holds in AWS, where the interface is called an elastic network interface.

### Regions and address spaces

A virtual network belongs to one region. A VNet or VPC created in West Europe cannot also cover North Europe. If Contoso later runs the application in two regions, it will have two networks and will connect them, which is another reason to plan addresses carefully.

Each network owns an **address space**, which is the range of IP addresses it may hand out. A VNet in Azure can hold one or more address spaces, and you can add or resize them later, although doing so affects anything connected to the network. An AWS VPC has a primary IPv4 range, called a CIDR block, and can have additional blocks. How to write such a range is the subject of the next lesson.

### Subnets and the case for planning first

The address space is not used as one big pool. It is divided into **subnets**, smaller ranges that each hold a group of resources. Servers, network interfaces and many managed services are placed in a subnet and receive their address from it. Lesson 3 covers subnets in detail.

Why plan before you build? Because the address range is hard to change once servers are using it. The address of each server, the firewall rules that mention it and the connections to other networks all depend on the range. Changing the range afterwards usually means moving or rebuilding what is inside. A few minutes with a pencil, before the first server is created, is far cheaper.

### In practice

- Create a VNet with the Azure CLI. `--address-prefixes` sets the address space:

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

### Key ideas

- A virtual network is a private, software-defined network in one region. It is a VNet in Azure and a VPC in AWS.
- It is isolated by default. Connections to other networks are things you add.
- The platform provides DHCP addressing, DNS and routing between subnets. Creating the network is free, and you pay for what you attach.
- The network is divided into subnets. Plan the address range before you deploy, because changing it later means disruption.

### Key terms

- **Virtual network (VNet):** Azure's private network inside one region.
- **VPC:** AWS's equivalent, a virtual private cloud inside one region.
- **Address space:** the range of IP addresses a virtual network owns.
- **Isolation:** a virtual network cannot be reached from other networks unless you connect it.
- **DHCP:** the service that hands out addresses to devices on a network automatically.

## Lesson 2: Planning address spaces with CIDR

You choose the address range of a virtual network yourself, so you must choose it well. Contoso needs room for a web tier, an application tier and a database tier now, a few managed services soon, and growth later, and the range must not clash with its office. To size a range you need to be able to read and write it, and this lesson covers the notation, the ranges you may use and a method for turning requirements into a plan.

### Reading a CIDR range

An IPv4 address is 32 bits, written as four numbers such as `10.30.4.17`. **CIDR** notation describes a range of addresses as a starting address, a slash and a number: `10.30.0.0/16`. The number after the slash is the **prefix length**, which is how many of the 32 bits are fixed. All addresses that share those first bits belong to the range. Module 5 explained this in depth, and this lesson uses it.

The remaining bits are free, and they decide the size. A `/16` fixes 16 bits and leaves 16 free, so it holds 2 to the power of 16, which is 65,536 addresses: everything from `10.30.0.0` to `10.30.255.255`. A `/24` leaves 8 free bits and holds 256 addresses, and a `/28` leaves 4 and holds 16. Each step of one in the prefix halves or doubles the size, and a smaller number after the slash means a bigger range.

### Finding where a range starts and ends

Subnet blocks must start at the right place for their size. A /24 always begins at a multiple of 256 in the last two numbers, which is why `10.30.1.0/24` is a valid block and `10.30.1.128/24` is not: that address belongs inside the block that starts at `10.30.1.0`. A /23 holds two /24 blocks, so `10.30.4.0/23` covers `10.30.4.0` to `10.30.5.255`, and a /22 holds four, so `10.30.4.0/22` covers `10.30.4.0` to `10.30.7.255`. That is how the growth row in the table below can be a single block of 1,024 addresses. If you are unsure, a subnet calculator, or the platform itself, will refuse a block that does not line up, and the error message tells you the nearest valid one.

### Which ranges to use

Use **private ranges**, which are blocks reserved for use inside organisations and never routed on the public internet. RFC 1918, the standard that defines them, reserves three: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Azure also allows `100.64.0.0/10`, the shared address space of RFC 6598, which it treats as private.

Do not invent a range because it is easy to remember. If someone builds a network on `8.8.0.0/16`, those addresses belong to real hosts on the internet, and your servers could never reach them, because traffic for that range would stay inside your network. Azure also refuses some ranges outright inside a virtual network, including `224.0.0.0/4` (multicast), `255.255.255.255/32`, `127.0.0.0/8` (loopback) and `169.254.0.0/16` (link-local), as well as `168.63.129.16/32`, which Azure uses internally. Check the current Azure and AWS documentation for the full rules before you choose.

### Sizing a network

Sizing is a matter of estimating and then leaving room. Imagine Contoso counts what it needs: roughly 60 servers across three tiers, plus a few managed services that want their own subnets. A `/24` would hold 256 addresses, and would look sufficient. It would not leave space to add tiers, split environments or place a gateway, and a network that is too small is painful to fix.

A network that is too large costs nothing extra, because you pay for what you attach and not for the addresses. That is why a `/16` is a common choice for a virtual network, divided into smaller subnets. Contoso takes `10.30.0.0/16`, which gives 65,536 addresses.

### Writing the plan down

A plan on paper is the difference between a network that grows tidily and one that is a puzzle. The plan lists the whole range, the block given to each subnet, and what is held back. Do not allocate every block on day one. Leave gaps, because some services need their own dedicated subnet later, such as a gateway or a firewall (lesson 3), and a new tier may appear.

A tidy habit is to give each environment its own second number, for example `10.30` for production and `10.31` for testing, so that a glance at any address tells you which environment it belongs to.

### One plan for the whole company

Finally, remember that the address plan is not yours alone. Your company has one address plan across the office, the data centre and every cloud, and ranges must stay distinct everywhere. Before choosing, find out what the office and other networks already use. Contoso's office uses `10.20.0.0/16`, so `10.30.0.0/16` for the cloud is safe, and the choice is written in a shared document. Lesson 5 returns to what happens if you skip this step. The cost of asking is one message to the network team, and the cost of not asking is a connection that can never be built.

### In practice

- Plan a /16 and split it into /24 subnets:

| Purpose | Range | Addresses |
| --- | --- | --- |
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

### Key ideas

- CIDR writes a range as an address and a prefix length. A /16 holds 65,536 addresses, a /24 holds 256 and a /28 holds 16, and a smaller prefix number means a bigger range.
- Use private ranges only: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`.
- A larger network costs nothing extra, so size for growth. A /16 split into subnets is a common choice.
- Write the plan down, leave gaps, and agree it with everything else your company runs.

### Key terms

- **CIDR:** an address followed by a slash and the number of fixed bits, such as `10.30.0.0/16`.
- **RFC 1918:** the standard that reserves the three private IPv4 ranges.
- **Prefix length:** the number after the slash. A smaller number means a bigger range.
- **Address plan:** the written record of which range is used for what.

## Lesson 3: Creating subnets

A subnet is a slice of the network's address space, and it is where servers actually get their addresses. Contoso's network, `10.30.0.0/16`, is only a pool until it is cut up. This lesson explains the rules for cutting it, how many addresses you really get, how Azure and AWS differ, and the special subnets that some services insist on.

### The rules for a subnet

Every subnet range must sit inside the virtual network's address space, and subnets in the same network must not overlap each other. Contoso's web subnet `10.30.1.0/24` is inside `10.30.0.0/16`, and the app subnet `10.30.2.0/24` does not share any address with it, so both are valid. Putting a subnet at `10.40.1.0/24` would be refused, because it falls outside the network.

A common design is one subnet per tier: web, application and database. The reason is control. Security rules, which Module 31 covers, can be applied per subnet, so the database subnet can accept traffic only from the application subnet. Without separate subnets you would have to write the rules by individual server.

### The five addresses you do not get

A /24 holds 256 addresses, but you cannot use all of them. Both Azure and AWS reserve **five addresses in every subnet**: the first four and the last one. In a `10.30.1.0/24` subnet, `10.30.1.0` is the network address, `.1` is the default gateway or router, and `10.30.1.255` is the broadcast address. The two in between differ a little: Azure uses both `.2` and `.3` to map its DNS service into the network, while AWS uses `.2` for its DNS server and keeps `.3` for future use. That leaves 251 usable addresses.

This matters most for small subnets. Azure's smallest IPv4 subnet is a /29, which has 8 addresses and therefore only 3 usable. The smallest AWS subnet is a /28, which has 16 addresses and 11 usable. A subnet sized to exactly the number of servers you have today has no room to grow, so for real workloads use a /24 or larger.

### A worked example of the arithmetic

Take the web subnet `10.30.1.0/24` again. Its 256 addresses run from `10.30.1.0` to `10.30.1.255`. Remove the five reserved ones, and the first address a server can receive is `10.30.1.4`, and the last is `10.30.1.254`. That is 251 addresses. Now take a small subnet for a gateway, a /27, which has 32 addresses and therefore 27 usable. A /28 in Azure would have only 11 usable, and a /29 only 3. The numbers show why teams that size a subnet "to fit exactly" get caught out: adding a fourth server to a /29 simply fails because the subnet is full, and the only fix is to create a bigger subnet and move the servers, since Azure lets you expand or shrink a subnet only while no VMs or services are deployed in it. Allow generously the first time, and check the platform's current rules on changing a subnet before you promise anyone a quick fix.

### Zones and where the subnet lives

Here Azure and AWS differ. In Azure, a subnet spans all the availability zones of the region, so one subnet can contain servers in several zones. In AWS, a subnet lives in a single availability zone. For a workload that must survive the loss of a zone, you create one subnet per zone, such as `10.30.1.0/24` in `eu-west-1a` and `10.30.11.0/24` in `eu-west-1b`, and spread servers across them. If all of an AWS workload's subnets are in one zone, a failure of that zone takes the workload down.

A second difference is the idea of a public subnet. In AWS, a **public subnet** is one whose route table sends internet-bound traffic to an internet gateway, and a private subnet has no such route. Azure does not label subnets public or private that way. What makes an Azure server reachable from the internet is a public IP address on it or in front of it, together with the network security rules. Lesson 4 covers the addresses.

### Dedicated subnets for platform services

Some Azure services must be deployed into a subnet of their own with a fixed name. A VPN gateway needs a subnet called `GatewaySubnet`. Azure Firewall needs `AzureFirewallSubnet`, and Azure Bastion, a service for connecting to VMs without public addresses, needs `AzureBastionSubnet`. If the name is wrong, the service refuses to deploy. Check the documentation for each service's minimum size too: Azure Firewall asks for a `/26`, and a VPN gateway asks for a `/27` or larger (only the Basic gateway SKU can use a `/29`). Planning room for these in the address plan early is why you leave gaps. In Contoso's plan, `10.30.4.0/24` is held back for this reason, so when the office VPN is added there is a block ready and nothing needs renumbering.

### In practice

- Add the three tier subnets in Azure. `--address-prefixes` gives the range of each:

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

### Key ideas

- A subnet must lie inside the network's address space and must not overlap other subnets.
- Five addresses per subnet are reserved in both clouds, so a /24 gives 251 usable addresses. Smallest subnets are a /29 in Azure and a /28 in AWS.
- An Azure subnet spans the zones of its region. An AWS subnet lives in one zone, so use one per zone.
- A common design is one subnet per tier. Some Azure services need a dedicated subnet with a fixed name, and in AWS a public subnet has a route to an internet gateway.

### Key terms

- **Subnet:** a smaller range of addresses inside a virtual network.
- **Reserved addresses:** the five addresses per subnet that the platform keeps for itself.
- **Gateway subnet:** a dedicated subnet that a gateway service must be deployed into.
- **Public subnet (AWS):** a subnet with a route to an internet gateway.

## Lesson 4: Private and public IP addresses

The servers in Contoso's subnets now have addresses, but those addresses only work inside the network. Customers on the internet need to reach the web tier, and the web servers need to download updates. This lesson explains the two kinds of address, how a server can reach the internet without being reachable from it, and why keeping public addresses to a minimum is also a security decision.

### The private address every interface has

Every network interface has a **private IP address**. It comes from the subnet and is used inside the virtual network and across connections to it, such as a VPN to the office. It cannot be reached directly from the internet. When you create a VM in `snet-web`, the platform picks the next free address from `10.30.1.0/24` and assigns it using DHCP.

A private address can be **dynamic**, which means it is picked by the platform and normally stays with the machine as long as it exists, or **static**, which means you choose it. Use static addresses for things other systems point at by number, such as a domain controller or a DNS server. Set the static choice in the cloud platform, not inside the operating system, so the platform and the machine agree. If you set it only inside the guest, the platform does not know, and may hand the same address to another machine.

### The public address that is its own resource

A **public IP address** is routable on the internet. It is a separate resource from the VM: you create it and then attach it to a network interface or to a service such as a load balancer. This is what lets customers reach `203.0.113.10`, an example address, and be forwarded to your web tier.

In Azure, a public IP address has a **SKU**, meaning a tier of features. Use the **Standard** SKU. It is static, and it is secure by default: inbound traffic is blocked until you allow it with a network security group, a set of firewall rules covered in Module 31. The Basic SKU was retired on 30 September 2025. In AWS, a public address is either an auto-assigned public IPv4 address, which can change when an instance is stopped and started, or an **Elastic IP**, an address you keep until you release it. A static address is the right choice when something depends on the number: a DNS record, a partner's firewall rule or a certificate tied to an address. Both clouds charge for public IPv4 addresses, so check the current pricing, and do not collect them.

### Outbound access without exposure

Reaching the internet from a server and being reachable from the internet are separate questions. A database server with only a private address may still need to reach the internet for operating system updates. The usual answer is a **NAT gateway**, a service that sits in front of private servers and lets them start connections to the internet using its own public address, while refusing connections that start from the internet. Both Azure and AWS offer one. Azure has also been moving new virtual networks away from the older "default outbound access", where a VM with no public address was given a hidden one, so plan an explicit outbound path and check the current documentation for your region and date.

### Following one customer request

Put the pieces together for a customer who opens the shop's website. Their browser looks up the site name, and DNS answers with the public address `203.0.113.10`, which belongs to a load balancer in front of Contoso's web tier. The load balancer picks a healthy web server, say `10.30.1.4`, and forwards the request to its private address. That server calls the application tier at `10.30.2.4`, which queries the database at `10.30.3.4`. Only the first hop used a public address. The reply travels back the same way. If the web server also needs to download a security update, its outbound request leaves through the NAT gateway and returns to the NAT gateway's address, and no one on the internet can start a connection to the server itself.

### Fewer public addresses, smaller attack surface

Each public address is a door an attacker can try. A good design exposes only what must be public. Contoso puts a load balancer or application gateway in front of the web tier, and that is the only thing with a public address that customers see. The application and database servers stay private. Administrators do not log in over a public address either: they connect with a VPN, or with Azure Bastion, and Module 31 returns to this. The result is that the number of public addresses is small enough to list and review.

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

### Key ideas

- A private address comes from the subnet and is reachable only inside the network and its connected networks. A public address is a separate resource that is reachable from the internet.
- Private addresses can be dynamic or static. Use static for things others point at, and set them in the platform.
- In Azure use the Standard SKU, static and blocked inbound until a network security group allows traffic. In AWS use an Elastic IP when the address must not change.
- A NAT gateway gives private servers outbound access without making them reachable. Keep public addresses few, put web servers behind a load balancer and connect administrators by VPN or Bastion.

### Key terms

- **Private IP address:** an address from the subnet, reachable only inside the network and connected networks.
- **Public IP address:** an address reachable from the internet.
- **Elastic IP:** a static public IPv4 address in AWS that you keep until you release it.
- **NAT Gateway:** a service that lets private resources reach the internet without being reachable from it.
- **SKU:** the tier of an Azure resource, which decides its features.

## Lesson 5: Avoiding overlapping ranges

Contoso's cloud network works, and next month the company wants a VPN from its office to the cloud, and later a second cloud network for another project. Whether those connections can be made depends on a decision taken in lesson 2: the address ranges must not overlap. The mistake is cheap to avoid at the start and very expensive to fix later. This lesson explains what an overlap is, why it breaks connections, and how to keep it from happening.

### What an overlap is

Two ranges **overlap** if any address is in both. This is easy to miss with CIDR. `10.20.0.0/16` covers `10.20.0.0` to `10.20.255.255`. A range `10.20.5.0/24`, which covers `10.20.5.0` to `10.20.5.255`, sits entirely inside it, so the two overlap even though they look different. `10.20.0.0/16` and `10.30.0.0/16` do not overlap, because one covers every address that starts with `10.20.` and the other every address that starts with `10.30.`. To check, convert each range to its first and last address and see whether the spans touch.

### Why overlap breaks things

A router decides where to send a packet by looking up the destination address in its table. If two connected networks both claim `10.20.5.9`, the router has no way to know which one is meant. Traffic goes to the wrong place or nowhere. This is why the connection features refuse to work. Azure does not allow virtual network peering when address spaces overlap, and AWS does not allow VPC peering with overlapping ranges either. Overlap also causes trouble for the other ways of joining networks: VPN gateways, and the private lines from the office to the cloud, ExpressRoute in Azure and Direct Connect in AWS. Azure's documentation says networks you link to each other or to an on-premises network must not overlap.

### A failed connection, step by step

Suppose Contoso's team builds `10.20.0.0/16` for a test VPC in the cloud without checking, because it was "free". Later someone tries to connect the test network to the office, which uses the very same range. A server in the office wants to reach `10.20.5.9`. The office router sees that address as one of its own and tries to deliver it locally, so the packet never leaves the building. In the opposite direction, the cloud server's reply to `10.20.7.3` stays inside the cloud network. Nothing is broken, and nothing works. Cloud platforms prevent this confusion by checking at setup time: asking Azure to peer two networks with overlapping address spaces simply fails with an error, which is far better than a connection that appears to work.

### Which networks count

Every network you might ever connect to counts: the office, other offices, the data centre, other cloud subscriptions and accounts, and partners and customers if you connect to them. Contoso's office uses `10.20.0.0/16`. The cloud network `10.30.0.0/16` does not overlap with it, and the future test network `10.31.0.0/16` does not either.

The trouble comes from the defaults. Portals often suggest `10.0.0.0/16`, and home routers and many offices use `192.168.1.0/24` or `192.168.0.0/24`. If every project accepts the default, then every project overlaps with every other, and none can be connected. Remote workers' home networks matter too, because a VPN client whose home network uses the same range as the cloud cannot route correctly.

### Keeping a register

At small scale the answer is a shared table kept by one person or team, listing each range, what it is for and who owns it. Before any new network is created, check it against the table and add the new range. At larger scale, tools such as Azure Virtual Network Manager and Amazon VPC IP Address Manager (IPAM) help track and allocate ranges. The practice is what counts: one source of truth, consulted before every network is built. Record a few details with each range, namely the owner, the purpose, the cloud and region, and the date, so that in two years someone can tell whether a block is still needed or can be reused.

### If you find an overlap afterwards

Sometimes you inherit one. There are two ways out. You can re-address one of the networks, changing every server's address, firewall rule and DNS entry in it, which is disruptive and needs a maintenance window. Or you can put NAT between the two networks so that one of them appears to the other under a different range. That avoids renumbering, but it is complex, it hides real addresses, which makes troubleshooting and logging harder, and some protocols break. Neither is pleasant, which is the best argument for checking first.

### In practice

- The office uses `10.20.0.0/16`. Check a proposed cloud range against it:

| Proposed range | Overlaps 10.20.0.0/16? | Why |
| --- | --- | --- |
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

### Key ideas

- Two ranges overlap if they share any address. A range inside another one overlaps it.
- A router cannot tell which network owns an address that two networks claim, so peering, VPNs and private lines to the office cannot be set up between overlapping networks.
- Check against every network you may connect to, including the office, other clouds, partners and home networks, and avoid the common defaults.
- Keep a central register of ranges. An overlap found later means re-addressing or NAT, and both are painful.

### Key terms

- **Overlap:** two ranges that share at least one address.
- **Peering:** a direct private link between two virtual networks.
- **IPAM:** IP address management, the practice and tooling for tracking who uses which ranges.
- **NAT:** translating addresses so two networks with the same range can exchange traffic.
