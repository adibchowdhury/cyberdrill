# Module 32: Routing, Peering and Network Connectivity

Subnets and security rules decide who may talk. Routing decides where traffic goes, and peering decides which networks can reach each other at all. This module explains how Azure picks a path for each packet, how to override it with user-defined routes, how to connect virtual networks with peering, and how to lay out many networks as a hub and spokes. It ends with the skill that saves the most time at work: finding out why a packet does not arrive.

## Lesson 1: How routing works in a virtual network

When a virtual machine sends a packet, something has to decide where that packet goes next. Is the destination in the same network, in another network you own, at the office, or somewhere on the internet? In a virtual network that decision is made by a **route table**, and Azure builds a working one for you before you create anything yourself. This lesson explains what a route is, which routes exist by default, how Azure chooses between several that match, and how to see the result. By the end you should be able to look at a destination address and predict where Azure will send traffic for it.

### The problem routing solves

Imagine a company, Contoso Finance, with a virtual network called `vnet-fin` that uses the address range `10.20.0.0/16`. A web server at `10.20.1.4` needs to talk to a database at `10.20.2.4`, to a licensing service on the internet, and later to a shared network at `10.10.0.0/16`. The web server has one network connection, and every packet leaves through it. Something outside the server must know that the database is "inside", the licensing service is "out" and the shared network is "over there".

That knowledge is a list of rules of the form "traffic for this range goes to that place". Each rule is a **route**. A route has two parts: an **address prefix**, which is a range of addresses written in CIDR form such as `10.20.0.0/16`, and a **next hop type**, which says where to hand the packet. The "next hop" is only the next stop. The packet is handed over, and whatever receives it decides what happens after that. Azure applies the rules where the packet leaves the subnet, and each subnet has its own route table, which is why two subnets in one network can behave differently.

### The routes you get without asking

Azure creates **system routes** in every subnet. You cannot delete them, although you can override some of them. For `vnet-fin` the important ones are these:

| Address prefix | Next hop type | Meaning |
| --- | --- | --- |
| `10.20.0.0/16` (the network's own range) | Virtual network | Deliver inside the network. This is why subnets reach each other with no setup. |
| `0.0.0.0/0` | Internet | Everything not matched by a longer rule goes to the internet. |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` | None | Private ranges you are not using are dropped. |

The first row is created for each address range in the network's address space. The second row, `0.0.0.0/0`, is called the **default route**: it matches every address, so it is used only when nothing more specific does. Traffic to an Azure service's public address still stays on Microsoft's own backbone rather than crossing the public internet, even though the next hop says Internet.

The third group is the surprise. Azure also drops traffic for the big private ranges, so a packet to `10.50.0.9` goes nowhere if nothing in your setup covers it. The next hop type **None** means "discard". When you add a range such as `10.20.0.0/16` to your network, it gets its own Virtual network route, which is longer than the `10.0.0.0/8` drop rule and so wins for your addresses. The drop rule stays in place for every other address in `10.0.0.0/8`. Only if your range is exactly one of the reserved ranges does Azure change that rule to Virtual network, and if your range contains a reserved one, Azure removes the drop rule and adds yours. Azure also drops a few other special ranges, such as `127.0.0.0/8`, in the same way.

More system routes appear when you use a feature. Peering a network (lesson 3) adds a route for each address range of the other network, with next hop type **Virtual network peering**. Adding a VPN or ExpressRoute gateway adds routes toward the on-premises network, with next hop type **Virtual network gateway**. A service endpoint adds routes for a service's public addresses to the subnets that enable it.

### Choosing between routes that overlap

A destination can match several routes at once. The address `10.20.1.4` matches `10.20.0.0/16`, but it also matches `0.0.0.0/0` and `10.0.0.0/8`, because every address matches those. Azure settles this with **longest prefix match**: the route with the longest prefix, meaning the most specific range, wins. Here the `/16` route beats `/8`, which beats `/0`, so the packet stays in the virtual network.

Longest prefix match is how a small exception can sit inside a big rule. If a route says `10.0.0.0/24` goes to a firewall and another says `10.0.0.0/16` goes to the virtual network, then `10.0.0.5` goes to the firewall and `10.0.1.5` goes to the virtual network. Neither rule is wrong. The longer one is simply more specific, and routers always trust the more specific rule.

Sometimes two routes have exactly the same prefix. Azure then breaks the tie by where the route came from: a **user-defined route** that you wrote beats a route learned from on-premises through **BGP** (Border Gateway Protocol, the way routers share routes), and both beat a system route. One exception is worth remembering. Azure treats system routes for the virtual network, peerings and service endpoints as preferred even if a BGP route is more specific, so a learned route cannot quietly pull traffic away from your own network.

### Seeing what a network interface really uses

A subnet's routes are a combination of system routes, your own routes and routes learned over gateways, so the route table resource in the portal shows only part of the picture. The full list is the **effective routes** of a network interface (the virtual network card of a VM). Each entry shows its source (`Default`, `User` or a gateway), its state (`Active` or `Invalid`, where `Invalid` means another route has replaced it), the prefix and the next hop. When something is unreachable, this list is the first place to look, because it shows what Azure will do rather than what you intended.

The sender decides the route and only the sender. A route says where to send a packet next. It does not promise that the destination will accept it. Security rules from module 31 still apply on both ends, and a perfect route to a server that blocks the port still fails.

### How AWS does it

AWS uses the same idea with different names. Each subnet is associated with a **route table**. Every table has a `local` route covering the VPC's own range, which you cannot remove, and you add routes whose targets are an internet gateway, a NAT gateway, a peering connection and so on. A subnet with a route to an internet gateway is called public. AWS also uses longest prefix match. Unlike Azure, a VPC you create yourself has no default route to the internet: until you add one, nothing leaves.

### In practice

- Contoso's web server cannot reach the shared network. See the routes its network interface is using, which is the first check when traffic goes the wrong way:

```bash
az network nic show-effective-route-table --resource-group rg-net --name nic-web01 --output table
```

Read the output for the prefix covering `10.10.0.0/16`. If it is missing, no peering or gateway route exists. If it shows next hop type `None`, a rule is dropping the traffic.

- The same in PowerShell:

```powershell
Get-AzEffectiveRouteTable -ResourceGroupName rg-net -NetworkInterfaceName nic-web01 | Format-Table
```

- Ask Network Watcher where one packet would go next. Network Watcher must be enabled in the VM's region, which happens automatically when you create or update a virtual network there. The answer names the next hop type, its address and the route table involved:

```bash
az network watcher show-next-hop --resource-group rg-net --vm vm-web01 \
  --source-ip 10.20.1.4 --dest-ip 10.10.1.4
```

- In AWS, list the route tables of a VPC:

```bash
aws ec2 describe-route-tables --filters Name=vpc-id,Values=vpc-0abc1234 --output table
```

### Common mistakes

- Assuming nothing is configured. Every subnet already has routes, and they decide what is reachable by default.
- Looking at the route table resource in the portal instead of the **effective** routes, which include system and peering routes the resource does not show.
- Forgetting that the most specific route wins, then wondering why a broad route is ignored.
- Treating a working route as proof of access. A security rule can still block the traffic.

### Key ideas

- A route pairs an address prefix with a next hop type, and Azure applies the routes of a subnet to traffic leaving it.
- System routes send the network's own ranges to the virtual network, everything else to the internet, and unused private ranges to None.
- Peering, gateways and service endpoints add system routes automatically.
- The longest matching prefix wins. For identical prefixes a user-defined route beats BGP, and BGP beats a system route.
- Effective routes show what a network interface really uses. AWS has the same model with route tables and a `local` route.

### Key terms

- **Route**: an address prefix paired with a next hop.
- **Next hop**: where the packet is sent next, such as the virtual network, a gateway, an appliance or the internet.
- **System route**: a route Azure creates by default or when you enable a feature.
- **Default route**: `0.0.0.0/0`, used when nothing more specific matches.
- **Longest prefix match**: the rule that the most specific matching route is chosen.
- **Effective routes**: the routes a network interface really uses, after all sources are combined.

## Lesson 2: User-defined routes

The system routes are fine until the company wants control. Contoso Finance now has a firewall virtual machine at `10.20.0.4`, and its policy says that everything leaving the application subnet must pass through it so it can be inspected and logged. The system routes send internet traffic straight out, so the firewall never sees it. A **user-defined route (UDR)** is how you change that. By the end of this lesson you should be able to create a route table, add a route that sends traffic through a firewall, attach it to a subnet, and explain why the firewall also needs forwarding turned on.

### Route tables you create yourself

A UDR lives in a **route table**, which is a separate resource that you create. A route table does nothing until you **associate** it with a subnet. One table can be associated with many subnets, but a subnet can have only one. When a table is associated, its routes are combined with the subnet's system routes. Where they conflict, yours win, because the tie-break in lesson 1 puts a user-defined route above a system route of the same prefix. The route table only affects traffic leaving the subnets it is attached to. It does not change what arrives.

Each route you add has an address prefix and one of these next hop types:

| Next hop type | Where the packet goes |
| --- | --- |
| Virtual appliance | To a firewall or router VM at a private IP address you give |
| Virtual network gateway | To the VPN gateway of the network |
| Virtual network | Inside the virtual network, even if a broader rule says otherwise |
| Internet | Out to the internet |
| None | Nowhere: the packet is dropped |

You cannot choose the peering or service endpoint types yourself. Azure adds those only when you configure the feature.

### Sending everything through a firewall

The usual use is a default route. Contoso creates a route table `rt-spoke` with one route: prefix `0.0.0.0/0`, next hop type Virtual appliance, next hop address `10.20.0.4`. After the table is associated with the application subnet, the system default route for `0.0.0.0/0` is replaced for that subnet, and any packet without a more specific route goes to the firewall. In the effective routes the old route now shows as `Invalid` and the new one as `Active` with source `User`.

A default route changes more than you might expect. Traffic to an Azure service's public address no longer takes the shortcut over Microsoft's backbone, because it too goes to your appliance. Resources in the subnet can no longer be reached from the internet directly, because replies and new connections must pass through the appliance, which needs a public address and the right rules. Azure also removes the system `None` routes for the private ranges from that subnet. Plan for these effects before you attach the table.

The more specific routes still win. If Contoso wants traffic inside the application subnet to stay local and not bounce off the firewall, it adds a route for the subnet's own prefix with next hop Virtual network. A longer prefix beats the default route.

### Making the appliance forward traffic

Sending packets to a firewall is only half of the job. A VM normally accepts only traffic addressed to itself, and Azure enforces that on its network interface by checking source and destination. For the firewall to pass on packets that are meant for someone else, you must turn on **IP forwarding** on its network interface in Azure. Inside the operating system, forwarding must also be switched on (on Linux with `net.ipv4.ip_forward=1`, on Windows by enabling IP routing). Finally, the firewall software needs a rule that allows the traffic. If any one of the three is missing, packets arrive at the appliance and disappear, which looks exactly like an outage.

Put the appliance in its own subnet and never attach the default route to that subnet. If the firewall's subnet is told to send everything to the firewall, its own packets loop. The same warning applies to the `GatewaySubnet` of a VPN gateway: a route table with `0.0.0.0/0` there can stop the gateway working.

### Dropping traffic with None

Next hop type **None** blocks at the routing layer. Suppose the finance network must never contact the lab range `10.99.0.0/16`. A route for that prefix with next hop None makes the packet vanish before any security rule is consulted. It is a blunt tool compared with a network security group, because it cannot allow one port and deny another, but it is useful when a whole range must be unreachable regardless of rules. It also protects against mistakes: if someone later opens a security rule toward that range by accident, the route still stops the packet. Remember that it only affects traffic leaving the subnets the table is attached to, so the destination range can still send traffic the other way unless it has its own rules.

### Gateway routes and propagation

A route table has a setting called **propagate gateway routes**. When it is on, routes learned from a VPN or ExpressRoute gateway are added to the subnets using the table. When you turn it off, those routes are no longer added to those subnets. Leave it on unless you want to force traffic for on-premises ranges to a different next hop, such as a firewall, and you intend to write those routes yourself. For example, if the office network `192.168.50.0/24` is learned over a VPN gateway, the subnet normally sends it straight to the gateway. A company that wants every packet to the office inspected first turns propagation off, or writes a more specific user-defined route for that range pointing at the firewall. The one place you should never turn it off is the `GatewaySubnet`, because the gateway stops working.

### What AWS does

In AWS you edit the route table of the subnet directly, and a route targets a gateway, an instance or a network interface. A private subnet sends `0.0.0.0/0` to a NAT gateway so instances can reach the internet without being reachable from it. To use an instance as a firewall you must also turn off its **source/destination check**, which is the AWS counterpart of IP forwarding. Normally an EC2 instance drops any packet that is not addressed to it or sent from it, and the check is what makes that happen. A NAT gateway is different: it is a managed service, so you do not turn anything off, and you only add a route that points at it. Whichever target you choose, the route does nothing until it is in the route table that the subnet is associated with, so check the association first when a change seems to be ignored.

### In practice

- Create the table, add the default route to the firewall, and attach it to the subnet:

```bash
az network route-table create --resource-group rg-net --name rt-spoke --location westeurope

az network route-table route create --resource-group rg-net --route-table-name rt-spoke \
  --name default-via-firewall --address-prefix 0.0.0.0/0 \
  --next-hop-type VirtualAppliance --next-hop-ip-address 10.20.0.4

az network vnet subnet update --resource-group rg-net --vnet-name vnet-spoke \
  --name snet-app --route-table rt-spoke
```

The first command creates an empty table. The second adds the route, and the third associates the table with the subnet, which is when it starts to work.

- Check the result in the effective routes of a VM in that subnet (lesson 1). The `0.0.0.0/0` route should show the appliance as the next hop with source `User`.
- Turn on forwarding on the firewall's network interface:

```bash
az network nic update --resource-group rg-net --name nic-fw01 --ip-forwarding true
```

- In AWS, send a private subnet's internet traffic through a NAT gateway:

```bash
aws ec2 create-route --route-table-id rtb-0abc1234 \
  --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-0abc1234
```

### Common mistakes

- Sending traffic to an appliance that is not forwarding. Packets arrive and are dropped, which looks like an outage.
- Attaching a default route to the firewall's own subnet, so its traffic loops.
- Forgetting the return path. If traffic goes out through the firewall but replies come back another way, the firewall sees half a conversation and drops it (lesson 6).
- Creating the route table and never associating it with a subnet.

### Key ideas

- A user-defined route is a route you write in a route table. The table works only after you associate it with a subnet, and a subnet has at most one.
- Your routes override system routes with the same prefix, and longer prefixes still beat shorter ones.
- A default route to a virtual appliance sends all other traffic through it, but also changes how Azure services and the internet reach the subnet.
- An appliance needs IP forwarding on its network interface, forwarding in its operating system, and a rule allowing the traffic.
- None drops traffic at the routing layer. Route tables affect only traffic leaving the subnet.

### Key terms

- **User-defined route (UDR)**: a route you write to override the defaults.
- **Route table**: the resource that holds routes and is associated with subnets.
- **Virtual appliance**: a firewall or router running as a VM that you route traffic through.
- **IP forwarding**: the setting that lets a VM pass on traffic that is not addressed to itself.
- **Propagate gateway routes**: the route table setting that controls whether VPN or ExpressRoute routes are added to the subnet.

## Lesson 3: Peering two networks

Virtual networks are isolated from each other. A VM in `vnet-fin` cannot reach a VM in `vnet-shared` even when both are in the same subscription, because no route leads there. Contoso Finance now needs its finance servers to use a DNS server and a management tool that live in `vnet-shared`. **Peering** is the standard answer: it links two virtual networks so resources in each reach the other by private IP address, as if the two were one network. By the end of this lesson you should be able to explain how peering works, create one in both directions, say why two peered networks cannot overlap, and say why peering does not pass traffic on to a third network.

### What a peering does

When you peer two networks, Azure adds a system route in each one for the other's address ranges, with next hop type Virtual network peering (lesson 1). From then on a packet from `10.20.1.4` to `10.10.1.4` is delivered over Microsoft's private backbone. It does not cross the public internet, and you need no gateway, VPN or extra appliance. Latency between VMs in peered networks in one region is the same as inside a single network, and creating a peering causes no downtime for either network.

Peering works across subscriptions, across Microsoft Entra tenants and, as **global peering**, across regions. The networks do not need to belong to the same team, which is why large companies use it to connect networks owned by different departments.

### The address ranges must not overlap

Routing needs every address to mean one place. If `vnet-fin` and `vnet-shared` both used `10.0.0.0/16`, a packet for `10.0.1.4` could mean a VM in either network, and Azure refuses to create the peering. This is why the address planning from module 30 matters so much. Fixing an overlap later means re-addressing one network, which is slow and risky, while a clear plan avoids it. You may resize a peered network's address space without downtime, but each peer then has to be synced to learn the new range.

### Two links, one in each direction

A peering is not one object but a pair. Each network has its own peering object that points at the other. Traffic flows only when both objects exist and the state of each is **Connected**. The portal creates both when you ask for a peering and fills in both. With the CLI or PowerShell you run one command per side, and the first side waits in the state **Initiated** until the second exists. Anyone who sees `Initiated` knows one side is still missing. In the portal, deleting a peering from one network also deletes the one in the remote network. With the CLI or PowerShell you remove each side with its own command.

Each side also has options. **Allow access to the remote network** is on by default and is what makes the networks reach each other. **Allow forwarded traffic** is off by default. Forwarded traffic is traffic that did not start in the peered network, for example a packet that a firewall in the other network passes on. You need it where an appliance relays traffic (lessons 4 and 6). Gateway transit settings, covered in lesson 4, are off by default.

### Peering is not transitive

Suppose `vnet-shared` is peered with `vnet-fin` and also with `vnet-sales`. It feels natural that finance could now reach sales through shared, but it cannot. **Non-transitive** means a peering passes traffic only between the two networks it joins. Traffic that arrives from one peer is not handed to another peer. To connect finance and sales you peer them directly, or you route their traffic through a firewall in the middle (lesson 4).

This is often helpful. Two departments can share a hub network without being able to see each other, and the lack of a link is the control.

### What peering does not do

Peering is only reachability. Network security groups from module 31 still apply on both sides, and nothing is opened that a rule blocks. Peering also costs a small per-gigabyte fee for traffic that passes through it, which matters for heavy data transfers between networks. Finally, a peering links address spaces and nothing else: it does not merge the two networks into one for management. Each network keeps its own subnets, security groups and route tables, and an administrator who changes the rules in one network does not change the other. That separation is useful, but it means a connectivity problem can sit on either side, so you always check both.

### The same idea in AWS

AWS calls it a **VPC peering connection**. It has a request-and-accept flow: one VPC requests the connection and the owner of the other accepts it. Unlike Azure, AWS does not add routes for you. You must add a route in each VPC's route table that points the other VPC's range at the peering connection (its id starts with `pcx-`). AWS peering is also non-transitive and requires non-overlapping CIDR ranges. A peering can join VPCs in different accounts and different regions, as Azure does, and the security groups in one VPC can then name the other's ranges. The missing routes are the usual reason a new AWS peering seems dead even though its status reads active.

### In practice

- Peer finance with shared services in Azure, one command per direction. The remote network is given by its full resource ID:

```bash
az network vnet peering create --resource-group rg-fin --name fin-to-shared \
  --vnet-name vnet-fin --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-shared/providers/Microsoft.Network/virtualNetworks/vnet-shared \
  --allow-vnet-access

az network vnet peering create --resource-group rg-shared --name shared-to-fin \
  --vnet-name vnet-shared --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-fin/providers/Microsoft.Network/virtualNetworks/vnet-fin \
  --allow-vnet-access
```

- Check that both sides are connected. After the first command alone, the state reads `Initiated`; after both, `Connected`:

```bash
az network vnet peering list --resource-group rg-fin --vnet-name vnet-fin \
  --query "[].{name:name, state:peeringState}" --output table
```

- The same in PowerShell:

```powershell
$fin = Get-AzVirtualNetwork -Name vnet-fin -ResourceGroupName rg-fin
$shared = Get-AzVirtualNetwork -Name vnet-shared -ResourceGroupName rg-shared
Add-AzVirtualNetworkPeering -Name fin-to-shared -VirtualNetwork $fin -RemoteVirtualNetworkId $shared.Id
Add-AzVirtualNetworkPeering -Name shared-to-fin -VirtualNetwork $shared -RemoteVirtualNetworkId $fin.Id
```

- In AWS, request and accept a peering, then add a route on this side (repeat on the other side with its own route table and destination):

```bash
aws ec2 create-vpc-peering-connection --vpc-id vpc-0aaa1111 --peer-vpc-id vpc-0bbb2222
aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id pcx-0abc1234
aws ec2 create-route --route-table-id rtb-0aaa1111 \
  --destination-cidr-block 10.30.0.0/16 --vpc-peering-connection-id pcx-0abc1234
```

### Common mistakes

- Creating the peering on one side only. It stays `Initiated` and nothing works.
- Planning overlapping ranges and finding out only when the peering is created.
- Expecting transitive access. Peering A to B and B to C does not connect A to C.
- In AWS, creating and accepting the peering but forgetting the routes in the route tables.
- Assuming peering opens everything. Security rules still apply on both sides.

### Key ideas

- Peering links two virtual networks over the provider's private backbone, so no gateway or internet path is needed.
- The address spaces must not overlap.
- A peering is a pair of objects, one per network, and works only when both are Connected.
- Peering is not transitive. Each pair of networks that must talk needs its own peering, or a router between them.
- Security rules still apply. In AWS you must also add routes to the peering connection.

### Key terms

- **Peering**: a private link between two virtual networks.
- **Connected**: the state of a peering when both directions exist and are ready.
- **Initiated**: the state of a peering whose other side does not exist yet.
- **Non-transitive**: peering does not pass traffic on from one peer to another.
- **Global peering**: peering across regions.
- **Forwarded traffic**: traffic that did not start in the peered network but was relayed into it.

## Lesson 4: Hub-and-spoke design

With two networks, one peering is easy. With ten, the problem changes. If every network is peered with every other, ten networks need 45 peerings, each with its own security question: who can reach whom? Add an eleventh and you create ten more. The common answer is **hub-and-spoke**: one central network holds what everyone shares, and every workload network links only to it. By the end of this lesson you should be able to draw a hub-and-spoke design, explain who can reach whom by default, and describe what you add so that spokes can talk through a firewall or share one connection to the office.

### The shape of the design

The **hub** is a virtual network for shared services: a firewall, a VPN or ExpressRoute gateway, DNS servers, domain controllers and management tools. Each **spoke** is a virtual network for one workload or department, and its only peering is with the hub. Contoso Finance's version has three networks, using ranges from the planning in module 30:

- The hub `vnet-shared` uses `10.10.0.0/16` and holds DNS and management tools.
- The spoke `vnet-fin` uses `10.20.0.0/16` for finance.
- The spoke `vnet-sales` uses `10.30.0.0/16` for sales.

Follow the diagram below. Traffic from a spoke goes to the hub through the peering, the firewall in the hub inspects it, and only then does it continue to its destination.

{{visual:hub-firewall-routing}}

### Who can reach whom by default

Peering is not transitive (lesson 3), so with only the two peerings fin-to-shared and sales-to-shared, finance reaches shared services, sales reaches shared services, and finance cannot reach sales. In many companies that is exactly the policy: both departments use DNS and the management tools, but their data stays apart. The design enforces the policy by the absence of a path, which is simpler to audit than a long list of rules.

Each new workload follows the same pattern, and the pattern is easy to check. Pick a range that does not overlap, create the network, peer it to the hub and you are done. The firewall, the connection to the office and the DNS servers exist once instead of in every network.

### Letting spokes talk through the hub firewall

Sometimes finance does need to reach one sales service, and you want a firewall to decide what is allowed. Three things make that work, and all three are needed.

First, put a firewall (Azure Firewall or another appliance, as in lesson 6) in the hub. Second, add a user-defined route in each spoke that sends the other spoke's range, or `0.0.0.0/0`, to the firewall's private address. Third, turn on **allow forwarded traffic** on the peerings, because the packets arriving from the firewall did not start in the hub. With these three, a packet from finance to sales goes to the hub, is judged by the firewall rules, and is forwarded on to sales, and the reply returns the same way (lesson 6 explains why the same way matters).

Without the routes, the firewall never sees the traffic, because the system routes would not lead to it. Without the forwarded traffic setting, the peering drops what the firewall relays.

### Sharing one gateway

A company usually has one VPN or ExpressRoute connection to the office. Building a gateway in every spoke would multiply cost and complexity. Instead, put the gateway in the hub and let the spokes use it. On the peering side in the hub, enable **gateway transit**, which offers the gateway to the peer. On the spoke side, enable **use remote gateways**, which tells the spoke to use it. A virtual network can have only one gateway, so a spoke that uses a remote gateway cannot have its own. Each setting alone achieves nothing, so check both sides. Gateway traffic that flows to the spokes also incurs the normal peering charge on the spoke. Check the result in the effective routes of a spoke VM: the on-premises ranges should appear with next hop type Virtual network gateway, even though the gateway is in another network.

### The same design in AWS and at larger scale

In AWS the matching service is a **Transit Gateway**: a managed router that many VPCs and VPN connections attach to. Each attachment gets routes in a Transit Gateway route table, so unlike peering, VPCs can reach one another through it when you allow it. In Azure, **Virtual WAN** and **Azure Virtual Network Manager** do similar jobs for larger estates, for instance by managing the peerings of many spokes together. The hub-and-spoke you build by hand is the pattern these services automate, so it is worth understanding first.

### In practice

- Contoso's ticket asks for a design with documentation-style ranges:

```text
Hub    vnet-shared   10.10.0.0/16   shared services (DNS, tools)
Spoke  vnet-fin      10.20.0.0/16   finance
Spoke  vnet-sales    10.30.0.0/16   sales

Peerings: fin <-> shared, sales <-> shared
No peering between fin and sales, and no routes through the hub for them.
```

- Prove the rule with a test from a VM in finance to a VM in sales. It should time out, while a test to shared services should succeed. Keep the results with the design.
- List the networks and their first address range to check that they do not overlap:

```bash
az network vnet list --query "[].{name:name, rg:resourceGroup, space:addressSpace.addressPrefixes[0]}" --output table
```

### Common mistakes

- Peering every network to every other (a full mesh) because it is quick, then losing track of who can reach what.
- Putting a firewall in the hub but adding no routes in the spokes, so the firewall never sees spoke traffic.
- Turning on gateway transit on only one side of the peering.
- Using one big range for all spokes so there is no room to grow.

### Key ideas

- Hub-and-spoke puts shared services in one hub network and links each workload spoke only to it.
- Because peering is not transitive, spokes cannot reach each other unless you add a path.
- Spoke-to-spoke traffic through a hub firewall needs the firewall, routes in the spokes, and allow forwarded traffic on the peerings.
- Gateway transit on the hub side and use remote gateways on the spoke side share one VPN or ExpressRoute connection.
- AWS uses a Transit Gateway for the same job, and Azure offers Virtual WAN and Virtual Network Manager at larger scale.

### Key terms

- **Hub-and-spoke**: a design with one central network and several peered workload networks.
- **Hub**: the central network that holds shared services.
- **Spoke**: a workload network peered to the hub.
- **Gateway transit**: letting peered networks use the hub's VPN or ExpressRoute gateway.
- **Transit Gateway**: the AWS service that connects many VPCs and networks through one router.
- **Full mesh**: every network peered to every other, which does not scale.

## Lesson 5: Troubleshooting a route

"I cannot connect" is the most common network ticket and the least precise. The skill that saves the most time is not knowing every setting but checking the layers in a fixed order and recording what you find. By the end of this lesson you should be able to turn a vague complaint into a source, destination and port, use Azure Network Watcher to test routing and security rules, read what a failure looks like, and write results another person can trust.

### Start with a precise question

A good test names a source address, a destination address, a protocol and a port, plus what the failure looks like. Compare these two reports. "Finance cannot see the shared server" is a feeling. "From `10.20.1.4`, TCP port 443 to `10.10.1.4` hangs for 30 seconds and then fails" is something you can test.

The failure's look is already a clue. A **timeout**, where nothing comes back, usually means the packet was lost on the way: a missing route, a route to None, a peering that is not connected or a security rule that drops traffic. An **immediate refusal** means the packet arrived and the destination answered that nothing listens on that port, so the network is fine and the problem is the application or the guest firewall. Telling these apart decides where you look next.

### The order of checks

Work from the source to the destination and from the cheapest check to the most expensive. First confirm that both machines are running and that the addresses you were given are the real ones. Then follow the path the packet takes:

1. The **effective routes** of the source network interface (lesson 1): is there a route that covers the destination, and where does it point?
2. The **peering state** on both sides (lesson 3): both must be Connected.
3. The **security rules** on both ends: the network security groups on the source and destination subnets and network interfaces (module 31).
4. The **guest firewall** inside the operating system, such as Windows Firewall or `ufw`.
5. The **application** itself: is it running and listening on that port?

A common error is to jump to the last step because it is the part people understand best. Routing and rules are checked first because they are quick to rule out, and because they are the part most often changed by other teams without telling you. If every check up to the guest firewall passes and the packet still does not arrive, you have narrowed the problem to the destination machine, which is a far better ticket to hand over than "the network is broken".

### The Network Watcher tools

Azure Network Watcher is a set of diagnostic tools for network problems, and it is turned on automatically in a region when you create a virtual network there. Three of its tools match the checks above.

**Next hop** asks where a packet from a VM to a given destination would be sent. It tells you the next hop type, the next hop address and the route table that produced the answer. This is the routing check.

**IP flow verify** asks whether the security rules would allow or deny a described packet, and names the rule that decides. This is the filtering check.

**Connection troubleshoot** tests a path between a source (such as a VM) and a destination (such as another VM, a name or an address) at that moment, and shows where it fails. Use it when you want one test that covers several layers. Network Watcher also has **effective security rules**, which lists every rule that applies to a network interface after combining the subnet's and the interface's groups. For traffic that has already gone, **flow logs** record what the network accepted or rejected. Microsoft is retiring network security group flow logs on 30 September 2027 and asks you to use virtual network flow logs instead.

### Reading a next hop

The next hop result is where most routing mysteries end. A next hop of **Virtual network** means the destination is inside this network. A next hop of **Virtual network peering** means the packet will cross a peering. **Virtual appliance** means it goes to a firewall or router you configured. **Internet** is expected for public addresses, and suspicious for a private one, because it means no route covers the private address and a broader rule caught it. **None** means the packet is dropped. For a private address there are two possible reasons: someone created a route to None on purpose, or no network and no peering covers the address, so the default drop rule for the private ranges is catching it. The effective routes show the source of that route, so you can tell which.

### The AWS equivalent

AWS has **VPC Reachability Analyzer**, which analyses a path between two endpoints in your VPCs and names the component that blocks it, such as a missing route or a security group rule. It checks the configuration without sending real packets, so you can ask "would a packet from this instance reach that database on port 5432?" before anything is deployed, and read the answer as a list of the hops it examined. If it says the path is not reachable, it points at the component, such as a route table with no route or a security group with no matching rule, where you should start. It does not know about the application, so a reachable path with a stopped service still fails. For traffic that actually happened, **VPC flow logs** show accepted and rejected packets.

### Change one thing at a time

When a test fails, the temptation is to fix three things at once. If it then works, you do not know which fix mattered, and you may have loosened a security rule for no reason. Change one thing, test again, and note the result. The notes become the ticket's evidence, and the next engineer starts from them instead of repeating your work. Write down the time, the source and destination, the tool you used, the exact result and what you changed. Keep a note of the original state before any change as well, so that you can put it back if the change turns out to be wrong. This habit also protects you in a review: you can show that the fix is the cause, and not a coincidence with something else that changed at the same time.

### In practice

- Test the route from a finance VM to a shared services VM:

```bash
az network watcher show-next-hop --resource-group rg-fin --vm vm-fin01 \
  --source-ip 10.20.1.4 --dest-ip 10.10.1.4
```

The result should name the peering as next hop type. If it names Internet or None, go back to the peering and effective routes.

- Test whether security rules allow the traffic. The local port is an example of a client port; any value in the usual high range works:

```bash
az network watcher test-ip-flow --resource-group rg-fin --vm vm-fin01 \
  --direction Outbound --protocol TCP --local 10.20.1.4:50000 --remote 10.10.1.4:443
```

The answer is `Allow` or `Deny` and names the rule responsible.

- A record to keep in the ticket:

```text
Test: vm-fin01 (10.20.1.4) -> vm-shared01 (10.10.1.4) port 443
Result: success. Next hop: peering (not Internet or None)
Test: vm-fin01 (10.20.1.4) -> vm-sales01 (10.30.1.4) port 443
Result: timeout, as designed. No peering between the networks.
```

### Common mistakes

- Changing several settings at once, so it is not clear which one fixed the problem.
- Checking the route but not the security rules, or the other way round.
- Testing with `ping` and concluding the network is broken. ICMP is often blocked on purpose, so test the real port.
- Not recording the results, so the next person repeats the work.

### Key ideas

- Turn a complaint into source, destination, protocol and port before testing.
- A timeout points to routing or filtering. An immediate refusal points to the destination.
- Check in order: machines running, effective routes, peering state, security rules, guest firewall, application.
- Network Watcher's next hop, IP flow verify and connection troubleshoot test the route, the rules and the whole path. AWS offers Reachability Analyzer and flow logs.
- Change one thing at a time and record each result.

### Key terms

- **Next hop (test)**: a Network Watcher check that shows where a packet would be sent.
- **IP flow verify**: a check of which security rule allows or denies a packet.
- **Connection troubleshoot**: a point-in-time test of the path between two endpoints.
- **Reachability Analyzer**: the AWS tool that analyses a path between two endpoints.
- **Flow logs**: records of the traffic that was accepted or rejected.
- **Timeout**: no reply at all, which usually means routing or filtering rather than the application.

## Lesson 6: Asymmetric routing and network virtual appliances

A **network virtual appliance (NVA)** is a VM that runs a vendor's firewall, router or inspection software. Companies use one when they need features Azure Firewall does not offer, or when they already know a product from their own data centre. Sending traffic through an NVA is also the source of one of the most confusing routing faults: a request that goes out one way and a reply that comes back another. By the end of this lesson you should be able to set up the routes an NVA needs, explain what asymmetric routing is and why a firewall breaks it, and find and fix the missing return route.

### What an appliance needs

Earlier lessons covered the pieces. A route with next hop type Virtual appliance sends traffic to the NVA's private address (lesson 2). The NVA's network interface needs **IP forwarding** turned on in Azure, and forwarding must also be enabled inside its operating system (on Linux, `net.ipv4.ip_forward` set to 1). The NVA belongs in its own subnet, away from the traffic it inspects, to avoid loops. When it receives packets that came across a peering, that peering needs **allow forwarded traffic** (lessons 3 and 4), because those packets did not start in the NVA's own network. Miss any one of these and packets reach the NVA and die.

### What asymmetric routing is

Take Contoso's hub-and-spoke network. Spoke A holds `vm-a01` at `10.20.1.4`, spoke B holds `vm-b01` at `10.30.1.4`, and the NVA in the hub is at `10.0.1.4`. A route on spoke A sends `10.30.0.0/16` to the NVA, so `vm-a01` opens a connection to `vm-b01` through the firewall. The firewall inspects the first packet and passes it to B.

Now `vm-b01` replies. B has no route sending `10.20.0.0/16` to the NVA, so B's system routes decide: if the two spokes are also peered directly, the reply goes straight across that peering to A and never touches the NVA. The request went A, NVA, B. The reply went B, A. This is **asymmetric routing**: the two directions of one conversation take different paths.

### Why a stateful firewall drops it

Most firewalls are **stateful**. When the first packet of a connection passes, the firewall writes a note, a connection record, so that it can recognise the rest of the exchange and let it through. In the example the NVA sees the opening packet (the TCP SYN) from A and records it, but the reply (the SYN-ACK) skips the NVA and goes straight to A. A then sends its final handshake packet through the NVA, which has never seen the connection get accepted. Many firewalls check the sequence of a handshake and drop a packet that does not fit it, so the connection never completes.

The symptom is hard to read. The TCP handshake stalls, or a connection opens and then hangs. A route test from A to B shows the NVA correctly and looks fine, and only checking B back to A shows the shortcut. Log entries on the NVA tell the story: a SYN seen, but no SYN-ACK.

### Where asymmetry comes from

It is nearly always a route in one direction and not in the other. Common causes are a route table associated with one spoke and not the other, a more specific route that beats your `0.0.0.0/0` (for example a peering route, as in lesson 1), and a gateway route learned through BGP that wins over what you configured. A direct peering between the spokes is a standing temptation for traffic to bypass the hub, so remove it when you rely on the firewall.

### Fixing it

There are three ways, from simplest to most involved. The first is to add the matching route on the return side, so both directions go through the NVA. For example, on spoke B send `10.20.0.0/16` to `10.0.1.4`. The second is **source NAT** on the NVA: it replaces the source address of the traffic with its own, so the destination replies to the NVA, which then relays the reply back. This guarantees symmetry but hides the original client address from the server's logs. The third is to remove the shortcut, such as the direct peering between spokes.

After the fix, prove it from both ends instead of assuming. Check the effective routes and next hop on each side, as in the next section.

### Avoiding a single point of failure

One NVA is a single machine, and when it fails, every route through it fails. For availability, run two or more NVAs in different availability zones (module 22) behind an **internal Standard Load Balancer** with a **high availability ports** rule, which balances all ports and protocols. The route's next hop is then the load balancer's frontend address. Keeping both directions of a flow on the same NVA is not automatic, so the simplest approach is source NAT on the NVAs. The vendor's reference design says what to do for each product.

**Azure Firewall** is the managed alternative: it has built-in availability and you do not maintain an appliance. Choose an NVA when you need a specific vendor feature, not because the product looks familiar.

### The AWS version

The ideas carry over. An instance that forwards traffic must have the **source/destination check** turned off. Route tables send traffic to the instance or its network interface. A **Gateway Load Balancer** spreads flows over a fleet of appliances and keeps both directions of a flow on the same one, which solves the problem that the load balancer in Azure leaves to your design. Traffic is sent to the appliances by encapsulating it, so the appliances see the original packets and send them back through the same service. The route tables in AWS still decide which traffic enters the load balancer, so a missing route on one side produces the same one-directional symptom you have just learned to find, and the same checks apply: read the route tables on both ends before changing the appliance.

### In practice

- Turn on IP forwarding on the NVA's network interface and send spoke A's traffic for spoke B to it:

```bash
az network nic update --resource-group rg-hub --name nic-nva01 --ip-forwarding true

az network route-table route create --resource-group rg-spoke-a \
  --route-table-name rt-spoke-a --name to-spoke-b \
  --address-prefix 10.30.0.0/16 \
  --next-hop-type VirtualAppliance --next-hop-ip-address 10.0.1.4
```

- Inside a Linux NVA, check that forwarding is on. The value 1 means on:

```bash
sysctl net.ipv4.ip_forward
```

- Prove the return path by checking both sides:

```bash
az network nic show-effective-route-table --resource-group rg-spoke-a --name nic-vm-a01 --output table
az network nic show-effective-route-table --resource-group rg-spoke-b --name nic-vm-b01 --output table
az network watcher show-next-hop --resource-group rg-spoke-b --vm vm-b01 \
  --source-ip 10.30.1.4 --dest-ip 10.20.1.4
```

If the first shows the NVA as the next hop and the last shows a peering or gateway instead of the NVA, the return path bypasses the firewall.

- A record for the ticket:

```text
Request path:  vm-a01 -> NVA (10.0.1.4) -> vm-b01   (UDR rt-spoke-a)
Return path:   vm-b01 -> vm-a01 directly (peering)   <- asymmetric
Evidence:      NVA logs show SYN, no SYN-ACK; effective routes on spoke B
Fix:           add UDR on spoke B for 10.20.0.0/16 via 10.0.1.4; retest; keep the old state for rollback
```

### Common mistakes

- Forgetting IP forwarding in Azure or in the guest operating system.
- Creating a route to the NVA on one spoke only and expecting symmetrical traffic.
- Leaving a direct peering between spokes after adding a firewall in the hub, so traffic can bypass it.
- Using a single NVA for production and discovering the failure during an outage.
- Testing only with `ping` or only from one side, which hides half-open connections.

### Key ideas

- An NVA needs a route to it, IP forwarding in Azure and in its operating system, and allow forwarded traffic on peerings that deliver traffic to it.
- Asymmetric routing means a request and its reply take different paths.
- A stateful firewall that sees only one direction has no connection record and drops the traffic.
- Fix it with a matching return route, source NAT, or by removing the bypass, and verify both directions.
- One NVA is a single point of failure: use several behind a load balancer, or use Azure Firewall.

### Key terms

- **Network virtual appliance (NVA)**: a VM that runs firewall, routing or inspection software.
- **Stateful firewall**: a firewall that remembers each connection so it can match replies to requests.
- **Asymmetric routing**: a request and its reply taking different paths.
- **High availability ports**: a load balancer rule that balances all ports and protocols, used in front of NVAs.
- **Source NAT**: changing the source address of traffic so replies return to the device that changed it.

