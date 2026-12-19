# Module 36: VPN and Private Connectivity

Sooner or later the office has to talk to the cloud: staff open file shares on a cloud server, a cloud application queries a database that stayed on site, or an administrator connects from home. Doing that over open internet addresses is risky, so cloud providers offer private ways in. This module explains the options, how a site-to-site VPN and a point-to-site VPN work, what dedicated circuits such as ExpressRoute and Direct Connect add, and how to choose and size a connection.

## Lesson 1: Connecting the office to the cloud

A virtual network (module 30) is private by design, but it is not automatically joined to your office network. Connecting them is a deliberate design step.

### Key ideas
- There are two families of connection. A **VPN** builds an encrypted tunnel across the public internet. A **dedicated circuit** is a private line from a network provider that never touches the public internet.
- The three common scenarios are **site-to-site** (a whole office network joined to a virtual network), **point-to-site** (one user's device joined to a virtual network) and **dedicated circuit** (a private line for heavy or sensitive traffic).
- A VPN is quick and cheap to set up and uses the internet connection you already pay for. Its speed and delay depend on the internet path, which nobody controls.
- A dedicated circuit gives steadier speed and delay and a service agreement from the provider, but takes weeks to order and costs more.
- The address ranges on both sides **must not overlap** (module 30). If the office uses `10.0.0.0/16` and the virtual network also uses `10.0.0.0/16`, the router cannot tell which side an address belongs to. Plan this before you build anything.
- Names matter too. A server in the virtual network must be reachable by name from the office, which means DNS between the two sides (module 33).
- Azure calls these services **VPN Gateway** and **ExpressRoute**. AWS calls them **Site-to-Site VPN**, **Client VPN** and **Direct Connect**.

### In practice
- Before choosing, list the address ranges on both sides and check for overlap. In this example the office uses `192.168.0.0/16` and the cloud uses `10.20.0.0/16`, so there is no overlap.
- Ask four questions: how many users or sites, how much data per day, how sensitive is it, and what happens if the link goes down.
- Check what the office firewall or router can do. A site-to-site VPN needs a device at the office that supports IPsec, and it needs a public IP address.

```bash
# Look at the address space of the virtual network you plan to connect
az network vnet show --resource-group rg-hub --name vnet-hub \
  --query addressSpace.addressPrefixes
```

### Common mistakes
- Choosing overlapping address ranges and finding out when the first tunnel will not route.
- Picking a dedicated circuit for a small office that a VPN would serve well.
- Forgetting DNS: the tunnel is up, but staff still cannot find servers by name.
- Building a single link with no plan for what happens when it fails.

### Key terms
- **VPN**: an encrypted tunnel carried over the public internet.
- **Dedicated circuit**: a private connection from a network provider into the cloud.
- **Site-to-site**: a connection between two whole networks.
- **Point-to-site**: a connection from a single device to a network.
- **Address overlap**: two networks using the same address range, which breaks routing between them.

## Lesson 2: Site-to-site VPN

A site-to-site VPN joins the office network to a virtual network through two gateways that agree on an encrypted tunnel.

### Key ideas
- One gateway sits in the cloud (the **VPN gateway**) and one sits at the office (an on-premises firewall or router). The tunnel uses **IPsec**, with **IKE** to negotiate keys.
- In Azure, the cloud side needs a **gateway subnet** named exactly `GatewaySubnet`, a **VPN gateway** with a public IP, a **local network gateway** that describes the office (its public IP and address ranges) and a **connection** that links the two with a **shared key**.
- Create a gateway subnet of `/27` or larger so the gateway has room, and put nothing else in it.
- The shared key is a secret. Both sides must hold the identical value, and it must be long and random. Keep it in a secret store, never in a ticket or a script.
- Creating a VPN gateway is slow: it commonly takes 30 minutes or more. Start it early.
- A gateway **SKU** sets throughput and the number of tunnels. Choose from the provider's current SKU table; you can usually resize within the same family.
- **Route-based** VPNs (routes decide what goes through the tunnel) are the normal choice for new designs. **Policy-based** VPNs (a fixed list of address pairs) are for old devices.
- In AWS, the cloud side is a **virtual private gateway** or a **transit gateway**, the office side is described as a **customer gateway**, and each **Site-to-Site VPN connection** has **two tunnels** for resilience.

### In practice
- Add the gateway subnet and a public IP, then create the gateway (this runs for a long time):

```bash
az network vnet subnet create --resource-group rg-hub --vnet-name vnet-hub \
  --name GatewaySubnet --address-prefixes 10.20.255.0/27
az network public-ip create --resource-group rg-hub --name pip-vpngw \
  --sku Standard --allocation-method Static
az network vnet-gateway create --resource-group rg-hub --name vpngw-hub \
  --vnet vnet-hub --public-ip-addresses pip-vpngw \
  --gateway-type Vpn --vpn-type RouteBased --sku VpnGw1 --no-wait
```

- Describe the office, then connect. `203.0.113.10` is a documentation address standing in for the office's public IP:

```bash
az network local-gateway create --resource-group rg-hub --name lgw-office \
  --gateway-ip-address 203.0.113.10 --local-address-prefixes 192.168.0.0/16

az network vpn-connection create --resource-group rg-hub --name cn-office \
  --vnet-gateway1 vpngw-hub --local-gateway2 lgw-office \
  --shared-key "$VPN_SHARED_KEY"
```

- Check the tunnel:

```bash
az network vpn-connection show --resource-group rg-hub --name cn-office \
  --query connectionStatus
```

- The AWS equivalent starts by describing the office and creating the connection:

```bash
aws ec2 create-customer-gateway --type ipsec.1 --public-ip 203.0.113.10 --bgp-asn 65000
aws ec2 create-vpn-connection --type ipsec.1 --customer-gateway-id cgw-0example \
  --vpn-gateway-id vgw-0example --options StaticRoutesOnly=true
```

### Common mistakes
- Naming the gateway subnet anything other than `GatewaySubnet`, which Azure refuses.
- Typing different shared keys on each side, so the tunnel never comes up.
- Setting the local network gateway's address ranges wrong, so traffic for the office has no route back.
- Configuring only one side and forgetting the office device's own settings, or its firewall rules for IPsec.

### Key terms
- **VPN gateway**: the cloud-side device that ends the tunnel.
- **Local network gateway**: Azure's description of the office side of the tunnel.
- **IPsec / IKE**: the protocols that encrypt the tunnel and negotiate its keys.
- **Shared key**: the secret both ends use to prove who they are.
- **Gateway subnet**: the reserved subnet that holds the gateway.

## Lesson 3: Point-to-site VPN for remote users

A point-to-site VPN lets one person's laptop join the virtual network from anywhere, without a device at their location.

### Key ideas
- It uses the same VPN gateway as site-to-site, plus a **client address pool**: a range from which each connected device is given an address. This range must not overlap the virtual network, the office or other pools.
- Supported **tunnel types** in Azure include **OpenVPN**, **IKEv2** and **SSTP**. OpenVPN works on most platforms, including macOS, Linux and phones. SSTP is Windows only.
- Users can sign in with **certificates**, with **Microsoft Entra ID** (the best fit for a company with Entra accounts, because conditional access and multifactor authentication apply, module 13) or with a **RADIUS** server.
- Entra ID authentication uses the OpenVPN tunnel type. Check Microsoft Learn for the current client and setup requirements.
- **Split tunnelling** means only traffic for the cloud network goes through the VPN and the rest goes straight to the internet. It saves bandwidth but means the user's other traffic is not inspected. **Full tunnelling** sends everything through.
- In AWS, the matching service is **AWS Client VPN**, a managed OpenVPN-based service that joins a client to a VPC.
- A point-to-site VPN suits administrators and a few remote staff. For many users all day, consider a dedicated remote access design.

### In practice
- Set the client address pool and tunnel type on an existing gateway:

```bash
az network vnet-gateway update --resource-group rg-hub --name vpngw-hub \
  --address-prefixes 172.16.201.0/24 --client-protocol OpenVPN
```

- Users then download the VPN client profile from the portal, import it into the VPN client and connect. Confirm they receive an address from the pool:

```powershell
# On the user's Windows laptop, after connecting
Get-NetIPAddress -AddressFamily IPv4 | Where-Object IPAddress -like "172.16.201.*"
Test-NetConnection -ComputerName 10.20.1.4 -Port 3389
```

- When a user leaves or loses a laptop, remove their access: revoke the certificate or disable the Entra account.

### Common mistakes
- Choosing a client address pool that overlaps the virtual network or the office.
- Giving every employee VPN access when only administrators need it.
- Using shared certificates for several people, which makes revoking one person impossible.
- Not re-issuing the client profile after the gateway settings change.

### Key terms
- **Client address pool**: the addresses handed to connecting devices.
- **OpenVPN, IKEv2, SSTP**: tunnel types a client can use.
- **Split tunnelling**: sending only cloud-bound traffic through the VPN.
- **VPN client profile**: the settings file a user imports into the VPN client.

## Lesson 4: ExpressRoute and Direct Connect

When a VPN is not fast, steady or private enough, a provider can carry traffic to the cloud on a private line.

### Key ideas
- **Azure ExpressRoute** and **AWS Direct Connect** connect your network to the provider's network through a **connectivity provider** or a colocation facility, not over the public internet.
- Benefits: more predictable delay and throughput, higher bandwidth than a typical VPN, and traffic that never crosses the internet.
- Costs: a monthly circuit fee, port and data charges, a contract with the provider and a lead time of days to weeks. Check the current pricing pages.
- Private does not automatically mean encrypted. By default these circuits are not encrypted by the cloud. If your policy requires encryption, add it: a VPN over the circuit, or link encryption options (such as MACsec) where the service offers them.
- A circuit has **peerings** or **virtual interfaces**: a **private** one reaches your virtual networks and a **public** or **Microsoft** one reaches public provider services. The exact names and options differ by provider, so read the documentation.
- A single circuit is a single point of failure. Production designs use **two circuits** (or at least two connections at different locations) and often keep a **VPN as backup**.
- Routes are exchanged with **BGP**, a routing protocol where each side announces the address ranges it can reach. Each network has an **autonomous system number (ASN)**. If the primary path fails, BGP withdraws its routes and traffic moves to the backup.
- In Azure, VPN Gateway also supports BGP, so a VPN can use the same method and fail over automatically between two tunnels.

### In practice
- An approach many teams take: a primary ExpressRoute or Direct Connect circuit, with a site-to-site VPN as a backup that costs little while idle.
- Read BGP status on a VPN connection to confirm routes are being learned:

```bash
az network vnet-gateway list-learned-routes --resource-group rg-hub --name vpngw-hub \
  --output table
```

- List the circuits you have in Azure, and the Direct Connect connections in AWS:

```bash
az network express-route list --output table
aws directconnect describe-connections
```

### Common mistakes
- Assuming a private circuit is encrypted.
- Buying one circuit and treating it as highly available.
- Overlapping BGP route announcements that make traffic take an unexpected path.
- Ordering the circuit late, when the project deadline needs it in days.

### Key terms
- **ExpressRoute / Direct Connect**: private circuits into Azure and AWS.
- **Connectivity provider**: the carrier that supplies the private line.
- **BGP**: the routing protocol used to exchange address ranges.
- **ASN**: the number that identifies a network in BGP.
- **Peering / virtual interface**: a logical link on a circuit to a set of cloud services.

## Lesson 5: Choosing and sizing a connection

The right connection is the cheapest one that meets the requirements for speed, privacy and availability.

### Key ideas
- Start from the **requirements**, not the product: users and sites, data volume, delay tolerance, sensitivity, and how long an outage can last.
- A reasonable first choice for a small office: a **site-to-site VPN** with a firewall you already own. For a few administrators: **point-to-site**. For large data transfers, strict privacy or consistent delay: a **dedicated circuit**, with a VPN as backup.
- **Size** from the provider's published figures. A VPN gateway SKU states its throughput and tunnel count; a circuit comes in set bandwidths. Real throughput is lower than the figure, because encryption has overhead and the internet path limits it.
- **Plan for failure**: use a zone-redundant gateway SKU where available, run the gateway in **active-active** mode (two public IPs and two tunnels) and keep a second path.
- **Estimate cost** from the pricing pages: gateway hours, data transfer out of the cloud, circuit fees and any partner charges. Data leaving the cloud is usually charged, and data entering it usually is not.
- **Document** the design: address ranges, gateway names, tunnel type, the shared-key location (not the key), BGP ASNs, the failure plan and who to call at the provider.
- **Test** before announcing: bring the tunnel up, ping a server by IP, resolve it by name, copy a file, then pull the primary link and watch the backup take over.

### In practice
- A short design note for the ticket might read:

```text
Requirement: office (192.168.0.0/16) to cloud (10.20.0.0/16), about 20 users.
Choice: site-to-site IPsec VPN, route-based, active-active gateway.
Backup: second tunnel from the same office firewall.
DNS: conditional forwarder on the office DNS server for cloud.internal.
Cost: gateway hours + outbound data (see pricing calculator).
Risk: single office firewall; revisit if the office grows.
```

- Test the finished design:

```powershell
Test-NetConnection -ComputerName 10.20.1.4 -Port 445
Resolve-DnsName fileserver.cloud.internal
```

### Common mistakes
- Sizing from the headline throughput figure and promising speeds the tunnel cannot reach.
- Forgetting the cost of data leaving the cloud.
- Declaring the project done after the tunnel comes up, without testing failure.
- Writing the shared key into the design document.

### Key terms
- **Active-active**: two gateway instances working at once, so one can fail without an outage.
- **Throughput**: the real data rate a link carries.
- **Zone-redundant**: spread across availability zones so one zone failing does not stop the service.
- **Failover**: switching traffic to the backup path automatically.

## Lesson 6: BGP route propagation and active-active gateways

A single tunnel and a hand-typed list of address ranges work for a small office. Once there are two tunnels or several sites, the gateways need to learn routes from each other automatically, and a second gateway instance keeps one failure from cutting the link.

{{visual:vpn-bgp-failover}}

### Key ideas
- **BGP** (Border Gateway Protocol) lets the office device and the cloud gateway tell each other which address ranges they can reach. Add a new subnet on either side and the other side learns it without anyone editing a route table.
- Each side has an **ASN** (autonomous system number). The two sides must use different ASNs. Azure VPN gateways use 65515 unless you set your own, and a few ASNs are reserved, so check the Azure documentation before choosing one.
- BGP on an Azure VPN gateway needs a **route-based** VPN and a SKU above Basic. On AWS, BGP is used with dynamic routing on a Site-to-Site VPN connection.
- **Active-active** means both gateway instances are in use. In Azure the gateway has two instances with a public IP address each, and the office device builds a tunnel to both. AWS gives every VPN connection two tunnel endpoints, in different Availability Zones, for the same reason. Configure both tunnels on the office device, or you have no redundancy.
- **Route propagation** is how learned routes reach your subnets. In Azure, a route table has a setting to propagate gateway routes. If it is turned off, the subnet does not learn the on-premises ranges. In AWS, you enable route propagation on a route table for the virtual private gateway.
- When routes overlap, the **longest prefix wins**. If prefixes are equal, Azure prefers a user-defined route, then a BGP route, then a system route. Know this order before a firewall route and a BGP route fight over the same range.
- To prefer one tunnel over another, change what you advertise (for example, make the backup path's AS path longer) rather than deleting routes.

### In practice
- Look at what the Azure gateway has learned from the office, and what it is advertising back:

```bash
az network vnet-gateway list-bgp-peer-status --name vpngw-hub --resource-group rg-network --output table
az network vnet-gateway list-learned-routes --name vpngw-hub --resource-group rg-network --output table
az network vnet-gateway list-advertised-routes --name vpngw-hub --resource-group rg-network --peer 192.168.255.1 --output table
```

- Check that a route table is not blocking propagated routes (the value should be `false`):

```bash
az network route-table show --name rt-workload --resource-group rg-network --query disableBgpRoutePropagation
```

- On AWS, turn on propagation and check both tunnels:

```bash
aws ec2 enable-vgw-route-propagation --route-table-id rtb-0abc1234 --gateway-id vgw-0abc1234
aws ec2 describe-vpn-connections --query "VpnConnections[0].VgwTelemetry[].[OutsideIpAddress,Status]" --output table
```

- Test failover during a quiet window: stop one tunnel on the office device, confirm traffic carries on through the other, and then restore it.

### Common mistakes
- Building an active-active gateway but configuring only one tunnel on the office device.
- Using the same ASN on both sides, so the BGP session never forms.
- Turning off route propagation on a subnet and wondering why the office ranges are missing.
- Advertising a default route (0.0.0.0/0) from the office by accident and pulling all internet traffic through the VPN.
- Testing only when everything is healthy.

### Key terms
- **BGP**: the routing protocol that exchanges address ranges between networks.
- **ASN**: the number identifying one network in BGP.
- **Route propagation**: copying routes learned by a gateway into subnet route tables.
- **Active-active**: two gateway instances carrying traffic at the same time.
- **Longest prefix match**: the rule that the most specific matching route is used.
