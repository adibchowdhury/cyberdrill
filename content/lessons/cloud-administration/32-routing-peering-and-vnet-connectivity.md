# Module 32: Routing, Peering and Network Connectivity

Subnets and security rules decide who may talk. Routing decides where traffic goes, and peering decides which networks can reach each other at all. This module explains how Azure picks a path for each packet, how to override it with user-defined routes, how to connect virtual networks with peering, and how to lay out many networks as a hub and spokes. It ends with the skill that saves the most time at work: finding out why a packet does not arrive.

## Lesson 1: How routing works in a virtual network

Every subnet has a route table that tells it the next hop for each destination. In Azure you get one automatically, without creating anything.

### Key ideas
- A **route** has an address prefix (a destination range in CIDR form) and a **next hop type**: where to send traffic that matches.
- Azure adds **system routes** to every subnet. They send traffic within the virtual network's own address space to the virtual network, send `0.0.0.0/0` (everything else) to the internet, and drop traffic for private ranges that are not in use (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` and `100.64.0.0/10`) by sending it to `None`.
- More system routes appear when you add features: a peering adds a route to the peered network, and a virtual network gateway adds routes for the on-premises network.
- When several routes match a packet, the **most specific** one wins. This is **longest prefix match**: a `/24` beats a `/16`, which beats `/0`.
- If two routes have the same prefix, a user-defined route beats a route learned through BGP, which beats a system route.
- Routes are chosen per packet by the sending side. A route says where to send the packet next; it does not say the destination will accept it. Security rules (module 31) still apply.
- In AWS, each subnet is associated with a **route table**. Every table has a `local` route for the VPC's own range, and you add routes for the internet gateway, NAT gateway, peering connections and so on. AWS also uses longest prefix match.

### In practice
- See the routes a network interface is actually using, which is the first thing to check when traffic goes the wrong way:

```bash
az network nic show-effective-route-table --resource-group rg-net --name nic-web01 --output table
```

- The same in PowerShell:

```powershell
Get-AzEffectiveRouteTable -ResourceGroupName rg-net -NetworkInterfaceName nic-web01 | Format-Table
```

- Ask Azure where a packet from a VM would go next:

```bash
az network watcher show-next-hop --resource-group rg-net --vm vm-web01 \
  --source-ip 10.20.1.4 --dest-ip 10.30.1.4
```

- In AWS, list the route tables in a VPC:

```bash
aws ec2 describe-route-tables --filters Name=vpc-id,Values=vpc-0abc1234 --output table
```

### Common mistakes
- Assuming nothing is configured. Every subnet already has routes, and they decide what is reachable by default.
- Looking at the route table resource in the portal instead of the **effective** routes. The effective routes include system routes and peering routes that the table resource does not show.
- Forgetting that the most specific route wins, then wondering why a broad route is ignored.
- Treating a working route as proof of access. A security rule can still block the traffic.

### Key terms
- **Route:** an address prefix paired with a next hop.
- **Next hop:** where the packet is sent next, such as the virtual network, a gateway, an appliance or the internet.
- **System route:** a route Azure creates by default.
- **Longest prefix match:** the rule that the most specific matching route is chosen.
- **Effective routes:** the routes a network interface really uses, after all sources are combined.

## Lesson 2: User-defined routes

A user-defined route (UDR) lets you override a system route, usually to send traffic through a firewall instead of straight to its destination.

### Key ideas
- You create a **route table** resource, add routes to it, and **associate it with one or more subnets**. A subnet can have only one route table. One table can serve many subnets.
- Each route has a next hop type: **Virtual appliance** (you give the private IP address of a firewall or router VM), **Virtual network gateway**, **Virtual network**, **Internet**, or **None**. `None` drops the traffic.
- The classic use is a **default route**: `0.0.0.0/0` with next hop Virtual appliance, so all outbound traffic from a subnet passes through a firewall for inspection.
- A route to a virtual appliance only works if that appliance is set up to forward traffic. On a VM this means IP forwarding enabled on its network interface in Azure, and forwarding turned on inside the operating system.
- Use **None** to block a destination at the routing layer, for example to stop a subnet reaching a range it should never use.
- The route table has a setting for **propagating gateway routes**. Leave it enabled unless you have a reason; disabling it stops routes learned from a VPN or ExpressRoute gateway from reaching those subnets.
- UDRs apply to traffic leaving a subnet. They do not change what the destination network accepts.
- In AWS you edit the subnet's route table directly, for example pointing `0.0.0.0/0` at a NAT gateway or a firewall endpoint.

### In practice
- Create a route table, add a default route to a firewall at `10.20.0.4`, and associate it with a subnet:

```bash
az network route-table create --resource-group rg-net --name rt-spoke --location westeurope

az network route-table route create --resource-group rg-net --route-table-name rt-spoke \
  --name default-via-firewall --address-prefix 0.0.0.0/0 \
  --next-hop-type VirtualAppliance --next-hop-ip-address 10.20.0.4

az network vnet subnet update --resource-group rg-net --vnet-name vnet-spoke \
  --name snet-app --route-table rt-spoke
```

- Check the result by reading the effective routes of a VM in that subnet (lesson 1). The `0.0.0.0/0` route should now show the appliance as next hop and the source as `User`.
- In AWS, send a private subnet's internet traffic through a NAT gateway:

```bash
aws ec2 create-route --route-table-id rtb-0abc1234 \
  --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-0abc1234
```

### Common mistakes
- Sending traffic to an appliance that is not forwarding. Packets arrive and are dropped, which looks like an outage.
- Creating a default route through a firewall and forgetting the firewall's own subnet. Never associate that route with the firewall's subnet, or its traffic loops.
- Forgetting the return path. If traffic goes out through the firewall but replies come back another way, the firewall sees half a conversation and drops it.
- Creating the route table and never associating it with a subnet.

### Key terms
- **User-defined route (UDR):** a route you write to override the defaults.
- **Route table:** the resource that holds routes and is associated with subnets.
- **Virtual appliance:** a firewall or router running as a VM that you route traffic through.
- **IP forwarding:** the setting that lets a VM pass on traffic that is not addressed to itself.
- **Default route:** `0.0.0.0/0`, the route used when nothing more specific matches.

## Lesson 3: Peering two networks

Peering connects two virtual networks so resources in each can reach the other by private IP address, as if they were one network.

### Key ideas
- Peering traffic uses the provider's private backbone network. It does not cross the public internet, and you need no gateway or VPN.
- The two address spaces **must not overlap**. This is why the plan for IP ranges from module 30 matters: you cannot peer two networks that both use `10.0.0.0/16`.
- A peering is a **link in each direction**. Each side has its own peering object, and traffic flows only when both are in the `Connected` state. The Azure portal creates both for you; the CLI and PowerShell need one command per side.
- Peering works across subscriptions and across regions (global peering), as long as both sides agree.
- **Peering is not transitive.** If A is peered with B and B is peered with C, A cannot reach C. You must peer A and C directly, or route through something in the middle.
- Each peering has options: allow access to the remote network (on by default), allow forwarded traffic (off by default), and gateway transit settings (off by default). Forwarded traffic is traffic that did not start in the peered network, which matters for firewalls (lesson 4).
- Peering does not remove security rules. NSGs on each side still decide what is allowed.
- AWS has the same idea as a **VPC peering connection**. One side requests, the other accepts, and you **add routes in both VPCs' route tables** that point at the connection. It is also non-transitive, and the CIDR ranges must not overlap.

### In practice
- Peer a finance network with a shared services network in Azure, one command per direction:

```bash
az network vnet peering create --resource-group rg-fin --name fin-to-shared \
  --vnet-name vnet-fin --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-shared/providers/Microsoft.Network/virtualNetworks/vnet-shared \
  --allow-vnet-access

az network vnet peering create --resource-group rg-shared --name shared-to-fin \
  --vnet-name vnet-shared --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-fin/providers/Microsoft.Network/virtualNetworks/vnet-fin \
  --allow-vnet-access
```

- Check that both sides are connected:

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

- In AWS, request and accept a peering, then add the routes:

```bash
aws ec2 create-vpc-peering-connection --vpc-id vpc-0aaa1111 --peer-vpc-id vpc-0bbb2222
aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id pcx-0abc1234
aws ec2 create-route --route-table-id rtb-0aaa1111 \
  --destination-cidr-block 10.30.0.0/16 --vpc-peering-connection-id pcx-0abc1234
```

### Common mistakes
- Creating the peering on one side only. It stays `Initiated` and nothing works.
- Planning overlapping ranges and discovering it only when you try to peer.
- Expecting transitive access. Peering A to B and B to C does not connect A to C.
- In AWS, creating and accepting the peering but forgetting the routes in the route tables.
- Assuming peering opens everything. Security rules still apply on both sides.

### Key terms
- **Peering:** a private link between two virtual networks.
- **Connected:** the state of a peering when both directions exist and are ready.
- **Non-transitive:** peering does not pass traffic on from one peer to another.
- **Overlapping address space:** two networks using the same addresses, which prevents peering.
- **Global peering:** peering across regions.

## Lesson 4: Hub-and-spoke design

When a company has many networks, peering them all to each other becomes unmanageable. Hub-and-spoke gives them one shared centre.

{{visual:hub-firewall-routing}}

### Key ideas
- The **hub** is a virtual network holding shared services: a firewall, a VPN or ExpressRoute gateway, DNS, domain controllers and management tools. Each **spoke** is a network for one workload or department, peered to the hub.
- With non-transitive peering, **spokes cannot reach each other by default**. They reach the hub, and the hub reaches them. That is often exactly what you want: Finance and Sales can both use shared services but not each other.
- To allow spoke-to-spoke traffic in a controlled way, put a firewall in the hub, add a UDR on each spoke sending the other spokes' ranges (or `0.0.0.0/0`) to the firewall's private IP, and turn on **allow forwarded traffic** on the peerings. The firewall then decides what is permitted.
- To share one VPN or ExpressRoute connection with all spokes, enable **gateway transit** on the hub side of each peering and **use remote gateways** on the spoke side.
- The design reduces cost and mistakes: one place for the firewall, one place for the connection to the office, and the same pattern for every new spoke.
- In AWS the matching service is a **Transit Gateway**, a managed router that many VPCs and VPN connections attach to. Azure offers **Virtual WAN** and **Azure Virtual Network Manager** for the same job at larger scale.
- Plan address ranges so that each spoke has a distinct block, and leave room for more spokes.

### In practice
- A small design for the ticket in this module, with documentation-style ranges:

```text
Hub    vnet-shared   10.10.0.0/16   shared services (DNS, tools)
Spoke  vnet-fin      10.20.0.0/16   finance
Spoke  vnet-sales    10.30.0.0/16   sales

Peerings: fin <-> shared, sales <-> shared
No peering between fin and sales, and no routes through the hub for them.
```

- Prove the rule with a test from a VM in the finance network to a VM in sales. It should time out, while a test to shared services should succeed. Test results are part of the deliverable.
- List the virtual networks and their address ranges to check the ranges do not overlap:

```bash
az network vnet list --query "[].{name:name, rg:resourceGroup, space:addressSpace.addressPrefixes[0]}" --output table
```

### Common mistakes
- Peering every network to every other one (a full mesh) because it is quick, then losing track of who can reach what.
- Putting a firewall in the hub but not adding UDRs on the spokes, so the firewall never sees spoke traffic.
- Turning on gateway transit on only one side of the peering.
- Using one big shared range for all spokes so there is no room to grow.

### Key terms
- **Hub-and-spoke:** a design with one central network and several peered workload networks.
- **Spoke:** a workload network peered to the hub.
- **Gateway transit:** letting peered networks use the hub's VPN or ExpressRoute gateway.
- **Transit Gateway:** the AWS service that connects many VPCs and networks through one router.
- **Full mesh:** every network peered to every other, which does not scale.

## Lesson 5: Troubleshooting a route

When a connection fails, work through the layers in order instead of guessing. Most routing problems are found in a few minutes with the right tools.

### Key ideas
- Start with the question: from which source IP to which destination IP and port, and what does the error look like? A timeout points to routing or a security rule. An immediate refusal points to the destination, where nothing is listening.
- Check in this order: both resources running; addresses correct; **effective routes** on the source; **peering state** on both sides; **security rules** on both subnets and NICs; the guest firewall inside the operating system; the application itself.
- Azure Network Watcher gives you the tools: **next hop** shows where a packet from a VM would go, **IP flow verify** tells you which NSG rule would allow or deny a given packet, and **connection troubleshoot** tests a path between two resources.
- In AWS, **VPC Reachability Analyzer** checks a path between two endpoints and names the component that blocks it, and VPC flow logs show accepted and rejected traffic.
- A next hop of `None` means a route is dropping the traffic. For a private address, that is either a route you added (a user-defined route to `None`) or the default system route for unused private ranges: no virtual network and no peering covers the address. `Internet` is the next hop for public addresses, or for traffic a user-defined route sends there.
- Change one thing at a time and retest, and write down what you tried. The notes become the record in the ticket.

### In practice
- Test the route from a finance VM to a shared services VM:

```bash
az network watcher show-next-hop --resource-group rg-fin --vm vm-fin01 \
  --source-ip 10.20.1.4 --dest-ip 10.10.1.4
```

- Test whether a security rule allows the traffic:

```bash
az network watcher test-ip-flow --resource-group rg-fin --vm vm-fin01 \
  --direction Outbound --protocol TCP --local 10.20.1.4:50000 --remote 10.10.1.4:443
```

- A simple record to keep in the ticket:

```text
Test: vm-fin01 (10.20.1.4) -> vm-shared01 (10.10.1.4) port 443
Result: success. Next hop: the peered virtual network (not Internet or None)
Test: vm-fin01 (10.20.1.4) -> vm-sales01 (10.30.1.4) port 443
Result: timeout, as designed. No peering between the networks.
```

### Common mistakes
- Changing several settings at once, so it is not clear which one fixed the problem.
- Checking the route but not the security rules, or the other way round.
- Testing with `ping` and concluding the network is broken. ICMP is often blocked on purpose; test the real port.
- Not recording the results, so the next person repeats the work.

### Key terms
- **Next hop (test):** a Network Watcher check that shows where a packet would be sent.
- **IP flow verify:** a check of which security rule allows or denies a packet.
- **Reachability Analyzer:** the AWS tool that analyses a path between two endpoints.
- **Flow logs:** records of the traffic that was accepted or rejected.
- **Timeout:** no reply at all, which usually means routing or filtering rather than the application.

## Lesson 6: Asymmetric routing and network virtual appliances

A network virtual appliance (NVA) is a VM that runs a vendor's firewall, router or inspection software. Sending traffic through one is the usual way to add features that Azure Firewall does not cover, or to reuse a product the company already knows. It also introduces one of the most confusing routing problems: traffic that goes out through one path and comes back by another.

### Key ideas
- A route with the next hop type **Virtual appliance** sends traffic to the NVA's private IP address (lesson 2). The NVA's network interface needs **IP forwarding** enabled in Azure, and forwarding enabled inside the guest operating system.
- Traffic that reaches the NVA from a peered network is "forwarded" traffic, so the peering on the side that receives it needs **allow forwarded traffic** turned on (lessons 3 and 4).
- **Asymmetric routing** means the request and the reply take different paths. For example, a spoke VM reaches a server in another spoke through the hub firewall, but the server's reply goes straight back through a direct peering or a more specific route and never visits the firewall.
- A stateful firewall remembers each connection from the first packet it sees. If it sees a reply without having seen the request, there is no connection to match, and it drops the packet. The symptom is a TCP connection that hangs after the first packet or fails to complete, while the route tests look fine in one direction.
- The cause is almost always a route in one direction and not the other. Typical causes are a user-defined route on one subnet only, a peering or gateway route that is more specific than your `0.0.0.0/0` route, and a gateway that learns a route by BGP and wins over your route (lesson 1).
- Fixes, from simplest to most involved: add the matching route in the return direction so both directions pass through the NVA; make the NVA change the source address of traffic (**source NAT**) so replies must come back to it; or remove the shortcut that bypasses it, such as a direct peering between spokes.
- A single NVA is a single point of failure. For high availability, put two or more behind an **internal Standard Load Balancer** and use a **high availability ports** rule, which balances all ports and protocols, so the route's next hop is the load balancer's frontend IP. Run the NVAs in different availability zones (module 22).
- The load balancer picks the same NVA for both directions of one flow if its health probe passes and the hashing is the same, but that is only guaranteed when traffic enters and leaves through the same frontend. Source NAT on the NVA is the simpler way to keep the flow on one instance. Follow the vendor's reference design.
- **Azure Firewall** is a managed alternative with built-in high availability and no routing to set up on the appliance itself (module 31). Choose an NVA when you need a specific vendor feature, not because it looks familiar.
- AWS has the same ideas. An appliance instance must have the **source/destination check** turned off to forward traffic, route tables send traffic to the instance or its network interface, and a **Gateway Load Balancer** distributes flows across a fleet of appliances while keeping both directions of a flow on the same one.

### In practice
- Turn on IP forwarding on the NVA's network interface and send a spoke's traffic to it:

```bash
az network nic update --resource-group rg-hub --name nic-nva01 --ip-forwarding true

az network route-table route create --resource-group rg-spoke-a \
  --route-table-name rt-spoke-a --name to-spoke-b \
  --address-prefix 10.30.0.0/16 \
  --next-hop-type VirtualAppliance --next-hop-ip-address 10.0.1.4
```

- Inside a Linux NVA, check that forwarding is on:

```bash
sysctl net.ipv4.ip_forward
```

- Prove a return path by checking both sides. Use effective routes on each source and next hop in each direction:

```bash
az network nic show-effective-route-table --resource-group rg-spoke-a --name nic-vm-a01 --output table
az network nic show-effective-route-table --resource-group rg-spoke-b --name nic-vm-b01 --output table
az network watcher show-next-hop --resource-group rg-spoke-b --vm vm-b01 \
  --source-ip 10.30.1.4 --dest-ip 10.20.1.4
```

If the first shows the NVA as the next hop and the last shows `VNetPeering` or a gateway instead of the NVA, the return path bypasses the firewall.

- Write a record for the ticket:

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
- Testing only with `ping` or only from one side, which hides the half-open connections.

### Key terms
- **Network virtual appliance (NVA):** a VM that runs firewall, routing or inspection software.
- **IP forwarding:** the setting that lets a VM pass on traffic not addressed to it.
- **Asymmetric routing:** a request and its reply taking different paths.
- **High availability ports:** a load balancer rule that balances all ports and protocols, used in front of NVAs.
- **Source NAT:** changing the source address of traffic so replies return to the device that changed it.
