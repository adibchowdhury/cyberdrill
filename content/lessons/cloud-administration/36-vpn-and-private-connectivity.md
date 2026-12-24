# Module 36: VPN and Private Connectivity

Sooner or later the office has to talk to the cloud: staff open file shares on a cloud server, a cloud application queries a database that stayed on site, or an administrator connects from home. Doing that over open internet addresses is risky, so cloud providers offer private ways in. This module explains the options, how a site-to-site VPN and a point-to-site VPN work, what dedicated circuits such as ExpressRoute and Direct Connect add, and how to choose and size a connection.

## Lesson 1: Connecting the office to the cloud

A virtual network (module 30) is private by design, which also means it is cut off from everything else, including the office. Yet sooner or later the two must talk. Staff at Fabrikam Accounting open a file share that now runs on a cloud server, a cloud application queries a payroll database that stayed on site, and an administrator needs to reach a server from home. Sending that traffic over public addresses would expose it, so the cloud providers offer private ways in. By the end of this lesson you should be able to name the connection options, say what separates a VPN from a dedicated circuit, and run the planning checks that prevent the most common failure before anything is built.

### Two ways to cross the gap

There are two families of connection. A **VPN** (virtual private network) builds an encrypted tunnel across the public internet. The traffic travels over the same internet as everyone else's, but each packet is wrapped and scrambled, so anyone watching along the way sees only meaningless data. A **dedicated circuit** is different: a network provider lays a private line from your premises, or from a facility where you rent space, into the cloud provider's network, and your traffic never touches the public internet.

The two differ in what you get and what you pay. A VPN is quick to set up, often within hours, and uses the internet connection you already have. In exchange, its speed and delay depend on the internet path, which nobody controls, so the connection can be fast at nine in the morning and sluggish at noon. A dedicated circuit gives steady speed and delay, higher bandwidth and a service agreement, but it is ordered from a carrier, takes days or weeks to deliver, and has a monthly fee.

### Three common scenarios

Fabrikam's needs fall into three scenarios, and each has a name.

A **site-to-site** connection joins two whole networks, here the office network and the cloud virtual network. A device at the office and a gateway in the cloud keep a tunnel open, and every computer in the office can then reach the cloud servers as if they were on the local network, with no software installed on each machine.

A **point-to-site** connection joins one device to the network. The administrator working from home starts a VPN program on a laptop, signs in, and that laptop alone is then connected to the virtual network (lesson 3).

A **dedicated circuit** suits heavy or sensitive traffic, such as nightly transfers of large databases or a regulated workload that must not use the internet (lesson 4).

In Azure these services are called **VPN Gateway** for both VPN kinds and **ExpressRoute** for the dedicated circuit. AWS calls them **Site-to-Site VPN**, **Client VPN** and **Direct Connect**.

### The first check: addresses must not overlap

Every connection joins two networks, and routing only works when each address belongs to exactly one side. Suppose the Fabrikam office uses `192.168.0.0/16` and the virtual network also uses `192.168.0.0/16`. A computer at the office sending a packet to `192.168.1.10` cannot tell whether that is a printer down the corridor or a server in the cloud. The router sends it to the nearest match, which is the local one, and the cloud server is unreachable. The same rule you met with peering in module 32 applies here, and it is hard to fix once servers are running, because it means changing addresses.

So the first planning step is to write down the address ranges on every side, including any other networks that will connect later, and check that no two overlap. In this module's example the office uses `192.168.0.0/16`, the cloud uses `10.20.0.0/16`, and remote users will get addresses from `172.16.201.0/24`, so there is no overlap.

### The second check: names

An address works for a test, but people use names. The file server should be reachable as `fileserver.cloud.internal` from an office computer, which means the office DNS server must know how to ask the cloud's DNS, or the other way round (module 33). Many a "working" tunnel has been reported as broken because users could reach the server by address and not by name. Decide in advance which side answers for which names: usually the office DNS server forwards the cloud's domain to a DNS server or private resolver in the virtual network, and the virtual network's servers forward the office's domain back. Test it with a name lookup from each side before you tell anyone the connection is ready.

### The third check: what the office can do

A site-to-site VPN needs a VPN device at the office, usually the firewall or router, that supports the **IPsec** standard (the set of protocols that encrypts the tunnel) and has a public address that the cloud can reach. Check that the model supports what the cloud service needs before you promise a date. A small office with a consumer router may need to buy a firewall first. Also find out who administers the device, because someone must enter the shared key, the Azure gateway's public address and the cloud's address ranges into it, and that person may be at an outside support company with its own lead time. Ask for their availability on the day you plan to bring the tunnel up.

### Four questions to ask

Before choosing, ask how many users or sites will connect, how much data moves each day, how sensitive that data is, and what happens to the business if the link is down for an hour. The answers point to a VPN for a small office with modest traffic and a short tolerance for outages measured in minutes, or to a dedicated circuit with a backup for heavy, sensitive or critical traffic. Lesson 5 turns these answers into a design. Write the answers down, because they become the requirements you test against at the end, and because the same questions will come back when the office grows or a second site is added.

### In practice

- Before choosing, list the address ranges on both sides and check for overlap. Here the office uses `192.168.0.0/16` and the cloud uses `10.20.0.0/16`, so there is no overlap.
- Look at the address space of the virtual network you plan to connect. The output shows each range of the network:

```bash
az network vnet show --resource-group rg-hub --name vnet-hub \
  --query addressSpace.addressPrefixes
```

- Check what the office firewall or router can do: whether it supports IPsec, and its public IP address, which the cloud side will need.

### Common mistakes

- Choosing overlapping address ranges and finding out when the first tunnel will not route.
- Picking a dedicated circuit for a small office that a VPN would serve well.
- Forgetting DNS: the tunnel is up, but staff still cannot find servers by name.
- Building a single link with no plan for what happens when it fails.

### Key ideas

- A VPN is an encrypted tunnel over the public internet. A dedicated circuit is a private line that never touches it.
- A VPN is quick and cheap but varies with the internet. A circuit is steadier and faster but slower to order and more expensive.
- Site-to-site joins two networks, point-to-site joins one device, and a dedicated circuit suits heavy or sensitive traffic.
- Address ranges on all sides must not overlap, and DNS must work across the connection.
- Azure calls the services VPN Gateway and ExpressRoute. AWS calls them Site-to-Site VPN, Client VPN and Direct Connect.

### Key terms

- **VPN**: an encrypted tunnel carried over the public internet.
- **Dedicated circuit**: a private connection from a network provider into the cloud.
- **Site-to-site**: a connection between two whole networks.
- **Point-to-site**: a connection from a single device to a network.
- **IPsec**: the set of protocols that encrypts a VPN tunnel.
- **Address overlap**: two networks using the same address range, which breaks routing between them.

## Lesson 2: Site-to-site VPN

Fabrikam Accounting has decided that a VPN suits its office of about twenty people. This lesson follows the build of a site-to-site VPN in Azure from the first resource to a working tunnel. By the end you should be able to name each piece, say what it is for, put the commands in order, and explain the usual reasons a tunnel does not come up.

### The two ends and what each is

A site-to-site VPN has two ends, and each end has a device that holds the tunnel. In the cloud, the end is a **VPN gateway**: a pair of managed virtual machines that Azure runs for you inside your virtual network, which you cannot log in to. At the office, it is a firewall or router that you own. The two devices use **IPsec** to encrypt the traffic, and a negotiation called **IKE** (Internet Key Exchange) to agree on the keys, so that both ends can prove who they are and then scramble and unscramble packets in the same way.

### The Azure resources, and why there are four

Azure needs four resources, because it separates the parts you might change independently.

First, a **gateway subnet**: a subnet in your virtual network that must be named exactly `GatewaySubnet`. The gateway's machines live here, and Azure rejects any other name. Make it `/27` or larger so the gateway has room, and put nothing else in it.

Second, the **VPN gateway** itself, with a public IP address so the office device can find it. Creating it is slow, usually thirty to forty-five minutes, so start it early and let it run (the `--no-wait` option returns your shell immediately).

Third, a **local network gateway**. This is Azure's description of the office end, not a real device: it records the office's public IP address and the address ranges that live behind it. Azure uses those ranges to decide which traffic goes into the tunnel, so a wrong range here is a common cause of "up but useless".

Fourth, a **connection** that links the gateway to the local network gateway and holds the **shared key**. This is a secret string, and the same value must be entered on both sides, because the two ends use it to prove their identity to each other. Make it long and random, and keep it in a secret store such as Key Vault, never in a ticket, a script or the design document.

### Route-based or policy-based

A VPN can be defined two ways. With a **route-based** VPN, ordinary routing decides which traffic enters the tunnel, which is flexible and works with BGP (lesson 6). With a **policy-based** VPN, you list fixed pairs of source and destination ranges, and only those pairs go through. Policy-based is meant for old devices that cannot do anything else. For a new design, choose route-based. Azure documents that it supports both kinds for site-to-site, but point-to-site and BGP need route-based, so choosing it now also keeps those options open. Changing the type later normally means rebuilding the gateway, which is a long and disruptive job, so it is worth deciding early.

### Choosing the gateway size

The **SKU** decides throughput, the number of tunnels and features such as BGP. Azure's gateway table gives each SKU's tunnel count and an aggregate throughput benchmark. For new gateways Microsoft recommends the SKUs ending in `AZ`, such as `VpnGw1AZ`, which spread across availability zones, while the older `VpnGw1` to `VpnGw5` SKUs are being migrated and should not be used for new gateways. The Basic SKU is limited: it does not support BGP and has a low tunnel limit. Real speed is below the benchmark figure, because encryption costs time and the internet path limits it, so size with room to spare, and resize later if you need to. A gateway can usually be moved up within the same generation.

### When the tunnel will not come up

Almost every first failure falls into one of four causes. The shared keys differ on the two ends, usually because of a typo or a trailing space. The IPsec settings differ, because the office device is configured for options that Azure does not accept. The office device's firewall blocks the IPsec traffic, or its public address is not the one you entered. Or the tunnel is up, but the local network gateway's ranges are wrong, so traffic for the office is never sent into it, or replies have no route back. Check the connection status first, then the logs on both ends, then the ranges.

### The AWS version

AWS builds the same thing with different names. The cloud end is a **virtual private gateway** attached to one VPC, or a **transit gateway** that serves many (module 32). You describe the office device as a **customer gateway**, giving its public address. Each **Site-to-Site VPN connection** then has **two tunnels**, each ending in a different AWS endpoint, so one can fail without cutting the link. You must configure both on your office device, or you have lost the redundancy that AWS built in.

### In practice

- Add the gateway subnet and a public IP, then start the gateway. The gateway takes a long time, so `--no-wait` returns at once. The `AZ` SKU needs a zone-redundant public address:

```bash
az network vnet subnet create --resource-group rg-hub --vnet-name vnet-hub \
  --name GatewaySubnet --address-prefixes 10.20.255.0/27
az network public-ip create --resource-group rg-hub --name pip-vpngw \
  --sku Standard --allocation-method Static --zone 1 2 3
az network vnet-gateway create --resource-group rg-hub --name vpngw-hub \
  --vnet vnet-hub --public-ip-addresses pip-vpngw \
  --gateway-type Vpn --vpn-type RouteBased --sku VpnGw1AZ --no-wait
```

- Describe the office, then connect. `203.0.113.10` is a documentation address standing in for the office's public IP, and the key is read from an environment variable instead of being typed into the command:

```bash
az network local-gateway create --resource-group rg-hub --name lgw-office \
  --gateway-ip-address 203.0.113.10 --local-address-prefixes 192.168.0.0/16

az network vpn-connection create --resource-group rg-hub --name cn-office \
  --vnet-gateway1 vpngw-hub --local-gateway2 lgw-office \
  --shared-key "$VPN_SHARED_KEY"
```

- Check the tunnel. `Connected` means it is up; `Connecting` or `NotConnected` points to the causes above:

```bash
az network vpn-connection show --resource-group rg-hub --name cn-office \
  --query connectionStatus
```

- The AWS equivalent describes the office and creates the connection. `StaticRoutesOnly=true` means you list the office ranges by hand instead of using BGP:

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

### Key ideas

- A site-to-site VPN has a gateway in the cloud and a device at the office, using IPsec for encryption and IKE to agree on keys.
- Azure needs a `GatewaySubnet`, a VPN gateway with a public IP, a local network gateway for the office, and a connection holding the shared key.
- The shared key is a secret that must match on both ends and live in a secret store.
- Choose route-based for new designs and a current zone-redundant SKU, and expect the gateway to take about half an hour to create.
- AWS uses a virtual private gateway or transit gateway, a customer gateway, and two tunnels per connection that you must configure both.

### Key terms

- **VPN gateway**: the cloud-side device that ends the tunnel.
- **Local network gateway**: Azure's description of the office side of the tunnel.
- **IPsec / IKE**: the protocols that encrypt the tunnel and negotiate its keys.
- **Shared key**: the secret both ends use to prove who they are.
- **Gateway subnet**: the reserved subnet that holds the gateway.
- **Route-based VPN**: a VPN where routing decides which traffic enters the tunnel.

## Lesson 3: Point-to-site VPN for remote users

A site-to-site VPN connects an office. It does nothing for the administrator who is on a train, at a customer's site or at home, because there is no office device there to hold a tunnel. For that person, the answer is a **point-to-site (P2S)** VPN: one laptop, running VPN software, joins the virtual network from anywhere. By the end of this lesson you should be able to explain how it works, choose a protocol and a way of signing in, and describe which traffic should go through it.

### How it works

A point-to-site VPN uses the same VPN gateway as site-to-site (lesson 2), which must be route-based. The user starts the connection from their device, the gateway checks who they are, and the device receives a private address from a range you set aside, the **client address pool**. From then on it behaves as if it were plugged into the virtual network, and it can reach servers by their private addresses, subject to the usual security rules.

That pool needs the same care as any other range. It must not overlap the virtual network, the office or any other pool. In this module's example it is `172.16.201.0/24`, which is clear of `10.20.0.0/16` and `192.168.0.0/16`.

### Choosing the tunnel type

The **tunnel type** is the protocol the laptop uses to talk to the gateway. Azure supports three. **OpenVPN** is based on TLS, the same technology as secure web pages, and it runs over TCP port 443, which almost every network allows out, so it works from hotels and airports. It is supported on Windows, macOS, Linux, Android and iOS clients. **SSTP** is a Microsoft protocol, also over TLS and also firewall-friendly, but it runs on Windows only. **IKEv2** is an IPsec standard that fits macOS devices well. A gateway can offer several, and each user's client uses one that it supports. For a mixed fleet of devices, OpenVPN is the safe default.

### Choosing how people sign in

The tunnel type does not decide who may connect. Authentication does, and Azure offers three ways.

With **certificates**, you upload the public part of a root certificate to the gateway, and each user's device holds a certificate issued from it. It needs no directory, but every device needs a certificate installed, and revoking one person means revoking that certificate. Never share one certificate between several people, because then you cannot remove one of them without removing all.

With **Microsoft Entra ID**, users sign in with the same work account they use for everything else. This is the best fit for a company that already has Entra accounts, because conditional access and multifactor authentication (module 13) apply to the VPN as well, and leaving staff lose access when their account is disabled. It works only with the OpenVPN tunnel type and the **Azure VPN Client**, which Microsoft provides for Windows and macOS. Microsoft retired its Linux preview of that client on 31 August 2026, so Linux users need certificate or RADIUS sign-in instead.

With **RADIUS**, the gateway passes the sign-in to a RADIUS server, often connected to Active Directory, in your network. It reuses a directory you already run, but the gateway must be able to reach that server.

### What goes through the tunnel

Once connected, should all the laptop's traffic use the VPN, or only traffic for the cloud? **Split tunnelling** sends only traffic for the virtual network through the VPN, and the rest, such as video calls and web browsing, goes straight to the internet. It saves gateway bandwidth and keeps the user's other traffic fast, but that other traffic is not inspected by your firewall. **Full tunnelling** sends everything through the VPN, which lets you inspect and control it but loads the gateway and slows personal browsing. Choose by policy: administrators reaching servers usually get split tunnelling, while a strict security team may require full tunnelling.

### Joining and leaving

Users get their settings from a **VPN client profile**, a package of configuration files that you generate from the gateway and give to them. They import it into the VPN client and connect. When the gateway's settings change, for example a new tunnel type or a rotated certificate, the old profile may stop working, so regenerate and redistribute it. When someone leaves or loses a laptop, remove access at once: revoke their certificate or disable their Entra account. Keep a list of who has access and review it regularly, because a remote-access door that nobody checks tends to stay open for people who no longer need it.

### When point-to-site is the right tool

It suits administrators and a small number of remote staff. For hundreds of users who work remotely all day, a gateway sized for that, or a dedicated remote-access design, is the better answer, because every connected user shares the gateway's bandwidth. The gateway SKU also sets a maximum number of simultaneous point-to-site connections, so a company that doubles its remote staff can find that the new people are refused with no change on their side. Compare the expected number of simultaneous users with the SKU table before you roll the VPN out to a whole department, and keep a record of how many are actually connected.

### The same in AWS

The matching AWS service is **AWS Client VPN**, a managed VPN service based on OpenVPN. You create a Client VPN endpoint, associate it with subnets of a VPC, and choose how users sign in, for example with Active Directory or certificates. Users connect with an OpenVPN-compatible client. As with Azure, the address range assigned to connected clients must not overlap your VPC or the office, and you control what a client can reach by authorization rules on the endpoint and by security groups. The same advice applies as in Azure: give access to the people who need it, and remove it when they leave.

### In practice

- Set the client address pool and the tunnel type on an existing gateway:

```bash
az network vnet-gateway update --resource-group rg-hub --name vpngw-hub \
  --address-prefixes 172.16.201.0/24 --client-protocol OpenVPN
```

- Users then download the VPN client profile from the portal, import it into the VPN client and connect. Confirm that a user received an address from the pool and can reach a server:

```powershell
# On the user's Windows laptop, after connecting
Get-NetIPAddress -AddressFamily IPv4 | Where-Object IPAddress -like "172.16.201.*"
Test-NetConnection -ComputerName 10.20.1.4 -Port 3389
```

The first command lists addresses from the pool, and the second tests whether Remote Desktop's port is reachable on a server in the virtual network.

- When a user leaves or loses a laptop, revoke the certificate or disable the Entra account.

### Common mistakes

- Choosing a client address pool that overlaps the virtual network or the office.
- Giving every employee VPN access when only administrators need it.
- Using shared certificates for several people, which makes revoking one person impossible.
- Not re-issuing the client profile after the gateway settings change.

### Key ideas

- A point-to-site VPN joins one device to the virtual network through the VPN gateway, giving it an address from a client pool that must not overlap anything else.
- OpenVPN works on most devices and passes through most firewalls. SSTP is Windows only.
- Sign-in uses certificates, Microsoft Entra ID (OpenVPN only, so conditional access and MFA apply) or RADIUS.
- Split tunnelling sends only cloud traffic through the VPN. Full tunnelling sends everything.
- AWS Client VPN is the managed equivalent.

### Key terms

- **Client address pool**: the addresses handed to connecting devices.
- **OpenVPN, IKEv2, SSTP**: tunnel types a client can use.
- **Split tunnelling**: sending only cloud-bound traffic through the VPN.
- **Full tunnelling**: sending all of a device's traffic through the VPN.
- **VPN client profile**: the settings file a user imports into the VPN client.

## Lesson 4: ExpressRoute and Direct Connect

Fabrikam Accounting grows. It now copies several hundred gigabytes of backups to the cloud every night, and the VPN over the office's internet line sometimes takes until noon to finish, and sometimes fails. A compliance rule also says the client records must not travel over the public internet. A VPN, however well configured, cannot promise either. A **dedicated circuit** can. By the end of this lesson you should be able to explain what ExpressRoute and Direct Connect are, what they cost you and what they give you, why private does not mean encrypted, and how designs avoid a single point of failure.

### What a dedicated circuit is

**Azure ExpressRoute** and **AWS Direct Connect** connect your network to the cloud provider's network over a private line. The line is supplied by a **connectivity provider**, a carrier that already has a presence at the cloud provider's access points, or you place your own equipment in a facility where the cloud provider is present. In either case the traffic goes from your site, along a private path, to the cloud provider, and does not cross the public internet.

That gives you the three things the Fabrikam backups need: steadier speed and delay, because the path is the carrier's own and is not shared with the whole internet, higher bandwidth than a typical internet line (ExpressRoute circuits come in sizes from 50 Mbps to 10 Gbps), and traffic that stays off public routes.

### What it costs

The price is not only money, though there is a monthly circuit fee and data charges. ExpressRoute offers a metered plan, in which outbound data is charged per gigabyte and inbound is free, and an unlimited plan, where data transfer is included in a higher monthly fee. Direct Connect also charges for the port you use. There is a contract with the carrier. And there is lead time: a circuit is provisioned by a third party, so it takes days to weeks, not hours. Order early, long before the project deadline needs it. While you wait, a VPN can carry the traffic, which is another reason the two often exist together, and it lets the team test applications over the cloud connection before the circuit arrives.

### Private is not the same as encrypted

A common misunderstanding is that a private circuit protects the data. It does not, by default. The line is private in the sense that it is not shared with the internet, but nothing on it is encrypted by the cloud. Anyone with access to the carrier's equipment could in principle see the traffic. If your policy requires encryption, add it yourself: run a site-to-site VPN across the circuit, or use link-level encryption such as MACsec on services that offer it. Compliance rules often ask exactly this, so ask what the rule says before assuming a private line is enough.

### Circuits and peerings

A circuit by itself is just a pipe. Over it you create logical links, called **peerings** in ExpressRoute and **virtual interfaces** in Direct Connect. A private one reaches your own virtual networks, using private addresses. A public or Microsoft one reaches the provider's public services, such as storage. Which links exist and what they are called depends on the provider, so read the current documentation before you design. The important point for planning is that one circuit can carry several of these logical links at once, each with its own routing session, so the same physical line can serve your private networks and, where you want it, public services, without a second order. Ask the provider which of them are included in the price.

### Routing with BGP

How does the cloud know which addresses live at your office, and how do you learn which ones live in the cloud? Both circuits use **BGP**, the Border Gateway Protocol, in which each side announces the address ranges it can reach. Every network in BGP has an **autonomous system number (ASN)**, an identifier for it. When you add a subnet, you announce it, and the other side learns it. When a path fails, its routes are withdrawn, and traffic moves to another path that announces the same ranges. Lesson 6 looks at this in detail.

### Designing for failure

A single circuit is a single point of failure: a cut cable, a fault at the carrier or a failed device ends the connection. ExpressRoute builds some redundancy into every circuit, which consists of two connections to two Microsoft routers, but both usually end at one location. Microsoft's guidance for maximum resiliency is two circuits at two different peering locations. Many companies add a cheaper safeguard: keep a **site-to-site VPN as a backup**, which costs little while idle and takes over if the circuit fails, because BGP prefers the circuit while it is healthy and moves to the VPN when its routes disappear.

### In practice

- A design many teams use: a primary circuit, with a site-to-site VPN as the backup.
- Check which routes a VPN gateway has learned, which shows whether BGP is working:

```bash
az network vnet-gateway list-learned-routes --resource-group rg-hub --name vpngw-hub \
  --output table
```

- List the circuits you have in Azure and the Direct Connect connections in AWS:

```bash
az network express-route list --output table
aws directconnect describe-connections
```

### Common mistakes

- Assuming a private circuit is encrypted.
- Buying one circuit and treating it as highly available.
- Overlapping BGP route announcements that make traffic take an unexpected path.
- Ordering the circuit late, when the project deadline needs it in days.

### Key ideas

- ExpressRoute and Direct Connect carry traffic over a private line from a connectivity provider, not the public internet.
- They give steadier speed and delay and more bandwidth, but cost more and take days to weeks to deliver.
- Private does not mean encrypted: add a VPN or link encryption if policy requires it.
- Circuits exchange routes with BGP, and each network has an ASN.
- Use two circuits in two locations, or a VPN as backup, because one circuit is a single point of failure.

### Key terms

- **ExpressRoute / Direct Connect**: private circuits into Azure and AWS.
- **Connectivity provider**: the carrier that supplies the private line.
- **BGP**: the routing protocol used to exchange address ranges.
- **ASN**: the number that identifies a network in BGP.
- **Peering / virtual interface**: a logical link on a circuit to a set of cloud services.

## Lesson 5: Choosing and sizing a connection

The previous lessons described the options. The skill that matters at work is choosing among them: the right connection is the cheapest one that meets the requirements for speed, privacy and availability, and no more. A company that buys a dedicated circuit for twenty people wastes money, and one that runs critical systems over a single hobby-grade VPN device takes a risk it did not choose. By the end of this lesson you should be able to turn requirements into a choice, size it from published figures, plan for failure, estimate the cost, document the design and test it.

### Start with requirements, not products

Begin with what the business needs, written as facts you can check. How many users or sites connect, and where are they? How much data moves, and when: a few megabytes of file access all day, or hundreds of gigabytes at night? How sensitive is it, and does a rule forbid the public internet? How long can the link be down: minutes, an hour, a working day? Which direction does the traffic mostly go?

Fabrikam's answers: about twenty users in one office, a modest amount of file and database traffic, client records that are confidential but not forbidden from encrypted internet use, and an outage tolerance of an hour. A few administrators also work from home.

### Matching requirements to a connection

A site-to-site VPN is the sensible first choice for a small office, because it uses a firewall the office already owns and costs only gateway hours and data. For a few administrators working remotely, add point-to-site. For large transfers, a rule against the public internet, or delay that must stay steady, a dedicated circuit is justified, ideally with a VPN as backup. These are starting points, not laws: the requirements decide. Fabrikam gets a site-to-site VPN and point-to-site for the administrators.

### Sizing from published figures

Every service publishes its limits. A VPN gateway SKU states its tunnel count and an aggregate throughput benchmark. A dedicated circuit comes in fixed bandwidths. Use the figures, but remember that the number on the page is the best case. Encryption adds overhead, the internet path between the office and the gateway limits you, and the gateway is shared by every tunnel and every point-to-site user connected to it. Choose a size comfortably above the expected peak, since resizing later is possible but may cause a brief interruption. An ExpressRoute circuit's bandwidth can be increased in place only if the physical port at that location has spare capacity, and it can never be reduced: you would create a new, smaller circuit and move to it. Choose the size with that in mind, and ask your provider whether it also needs to change its own limits.

### Planning for failure

Ask what breaks the link, and what you will do about it. A gateway running in only one availability zone fails when that zone does, so choose a zone-redundant SKU where the region offers one. A gateway with one instance carrying traffic fails over slowly, so use **active-active** mode, where two instances carry traffic at once, with a tunnel to each from the office device (lesson 6). The office device is itself a single point of failure, and so is one internet line. For critical links, keep a second path that does not share a cable, a device or a carrier with the first.

### Estimating cost

Cost has several parts, and all of them are on the providers' public pricing pages. A VPN gateway charges per hour for its SKU, and an active-active setup costs the same as active-passive apart from the second public IP address it needs. Data sent out of the cloud is charged, while data coming in is usually free, which matters if the office pulls large files from the cloud every day. A circuit has a monthly fee, possibly metered data and possibly charges from the carrier. Use the providers' pricing calculators, write down the assumptions, and show the estimate with the design. Never print real prices in your documentation from memory, because they change.

### Document and test

A design that lives only in one engineer's head is a future outage. Write down the address ranges, the gateway names, the tunnel type, the ASNs, where the shared key is stored (never the key itself), the failure plan and who to call at the provider. Then test before you announce. Bring the tunnel up. Reach a server by address. Resolve it by name. Copy a real file and watch the speed. Then pull the primary link on purpose and check that the backup takes over, because a failover you have never seen working is only a hope.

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

- Test the finished design. The first command checks that the file share's port answers, and the second checks the name:

```powershell
Test-NetConnection -ComputerName 10.20.1.4 -Port 445
Resolve-DnsName fileserver.cloud.internal
```

### Common mistakes

- Sizing from the headline throughput figure and promising speeds the tunnel cannot reach.
- Forgetting the cost of data leaving the cloud.
- Declaring the project done after the tunnel comes up, without testing failure.
- Writing the shared key into the design document.

### Key ideas

- Choose from requirements: users and sites, data volume, sensitivity and tolerable downtime.
- Site-to-site VPN suits a small office, point-to-site suits a few remote administrators, and a dedicated circuit with a VPN backup suits heavy or restricted traffic.
- Size from published figures but expect less in practice, because of encryption and the internet path.
- Plan for failure with zone-redundant, active-active gateways and a second path.
- Estimate cost from the pricing pages, document the design without secrets, and test failover before announcing.

### Key terms

- **Active-active**: two gateway instances working at once, so one can fail without an outage.
- **Throughput**: the real data rate a link carries.
- **Zone-redundant**: spread across availability zones so one zone failing does not stop the service.
- **Failover**: switching traffic to the backup path automatically.
- **Requirement**: a checkable fact about what the business needs from the connection.

## Lesson 6: BGP route propagation and active-active gateways

A single tunnel and a hand-typed list of address ranges work for a small office. Fabrikam grows: it opens a second office, adds a second tunnel for resilience, and creates new subnets in the cloud every few weeks. Keeping every route table in step by hand does not scale, and a single gateway instance is a single point of failure. This lesson covers the two answers: BGP, which lets the networks tell each other what they can reach, and active-active gateways, which keep one failure from cutting the link. By the end you should be able to explain both, read what a gateway has learned, and test a failover.

### What BGP does

**BGP** (Border Gateway Protocol) is the standard way networks exchange routing information, the same protocol the internet itself relies on. In your setup, the Azure VPN gateway and the office device are **BGP peers**. Each tells the other, "I can reach these address ranges." When Fabrikam adds the subnet `10.20.5.0/24` in the cloud, the gateway announces it and the office learns it without anyone editing a route table. The same is true in the other direction for a new office subnet.

Without BGP you use static routes: you list the ranges yourself, on both sides, and every change means editing both. BGP is optional on Azure and needs a route-based gateway, a SKU above Basic, and an office device that supports it. It also gives you automatic failover between tunnels: if one tunnel goes down, the routes learned through it are withdrawn, and traffic shifts to the remaining tunnel. Azure rejects any announced range that is identical to one of your virtual network's own ranges, so an office cannot announce `10.20.0.0/16` to take it over.

### Autonomous system numbers

Each BGP network has an **autonomous system number (ASN)**. The two peers must have different ASNs, otherwise the session does not form. Azure assigns ASN `65515` to a VPN gateway by default, and Azure reserves that number, so the office device cannot reuse it. You may set your own ASN on the gateway, public or private, but Azure and IANA reserve some values, so check Microsoft's list of reserved ASNs before choosing. The office device uses its own number, `65000` in this module's AWS example, one of the private ASNs meant for internal use. Pick one number per site and write it into the design document, because a duplicated number on two devices that should peer, or on two sites that should not be confused, is a hard fault to find later.

### Active-active gateways

By default an Azure VPN gateway consists of two instances, but only one carries traffic, and the other takes over if it fails, which interrupts connections for a short time. In **active-active** mode, both instances carry traffic. The gateway has two public IP addresses, one for each instance, and the office device builds a tunnel to both. If an instance fails or is being updated, the other tunnel is already up and carrying traffic. The gateway costs the same as in active-passive mode, because you pay for the SKU either way, and you pay only for the extra public IP address.

The setting only works if you finish the job. You must configure **both** tunnels on the office device. A common error is to build an active-active gateway and then set up one tunnel, which leaves you with a single path and a false sense of safety.

AWS gives every Site-to-Site VPN connection two tunnels, ending in different endpoints in different Availability Zones, for the same reason, and the same rule applies: configure both.

### How learned routes reach subnets

A gateway learning a route is not enough. The route must reach the subnets whose servers need it. In Azure, a route table has a setting for **propagating gateway routes**. When it is on, routes learned by the gateway appear in the effective routes of the subnet, as lesson 1 of module 32 showed. If someone turned it off, those subnets lose the on-premises ranges, which is one of the first things to check when "the tunnel is up but this subnet cannot reach the office". In AWS you enable route propagation on the route table for the virtual private gateway.

### When two routes compete

Longest prefix match (module 32) still decides. If the BGP route for the office is `192.168.0.0/16` and a user-defined route sends `192.168.5.0/24` to a firewall, the firewall route wins for that range because it is longer. For identical prefixes, Azure prefers a user-defined route, then a BGP route, then a system route, so know this order before a firewall route and a BGP route compete for the same range. The effective routes of a network interface show both, with their sources, so when traffic goes through the firewall one day and around it the next, compare the two entries and look for a prefix that changed length, which is almost always the cause.

### Steering traffic between paths

Suppose Fabrikam has a primary and a backup path and wants traffic to prefer the primary. With BGP you do not delete routes. You make the backup path less attractive, for example by announcing it with a longer **AS path** (the list of networks a route passed through; shorter is preferred). When the primary fails, its routes vanish and the backup becomes the only path.

{{visual:vpn-bgp-failover}}

Follow the diagram: traffic uses the preferred tunnel, the route for it is withdrawn when that tunnel fails, and the same traffic then uses the other tunnel with no one touching a route table.

### In practice

- Look at what the Azure gateway has learned from the office, and what it is advertising back. The first command shows whether the BGP session is established:

```bash
az network vnet-gateway list-bgp-peer-status --name vpngw-hub --resource-group rg-network --output table
az network vnet-gateway list-learned-routes --name vpngw-hub --resource-group rg-network --output table
az network vnet-gateway list-advertised-routes --name vpngw-hub --resource-group rg-network --peer 192.168.255.1 --output table
```

- Check that a route table is not blocking propagated routes. The value should be `false`:

```bash
az network route-table show --name rt-workload --resource-group rg-network --query disableBgpRoutePropagation
```

- On AWS, turn on propagation and check the state of both tunnels, which should each show `UP`:

```bash
aws ec2 enable-vgw-route-propagation --route-table-id rtb-0abc1234 --gateway-id vgw-0abc1234
aws ec2 describe-vpn-connections --query "VpnConnections[0].VgwTelemetry[].[OutsideIpAddress,Status]" --output table
```

- Test failover in a quiet window: stop one tunnel on the office device, confirm traffic carries on through the other, and restore it.

### Common mistakes

- Building an active-active gateway but configuring only one tunnel on the office device.
- Using the same ASN on both sides, so the BGP session never forms.
- Turning off route propagation on a subnet and wondering why the office ranges are missing.
- Advertising a default route (0.0.0.0/0) from the office by accident and pulling all internet traffic through the VPN.
- Testing only when everything is healthy.

### Key ideas

- BGP lets the gateway and the office device announce the ranges they can reach, so new subnets are learned automatically and failed tunnels withdraw their routes.
- The two sides need different ASNs, and BGP on Azure needs a route-based gateway and a suitable SKU.
- Active-active runs both gateway instances at once, but only helps if the office device has a tunnel to each.
- Route propagation copies learned routes into subnet route tables, and turning it off hides them.
- Longest prefix wins, and at equal length a user-defined route beats BGP, which beats a system route.

### Key terms

- **BGP**: the routing protocol that exchanges address ranges between networks.
- **ASN**: the number identifying one network in BGP.
- **Route propagation**: copying routes learned by a gateway into subnet route tables.
- **Active-active**: two gateway instances carrying traffic at the same time.
- **AS path**: the list of networks a route has passed through, where a shorter path is preferred.
- **Longest prefix match**: the rule that the most specific matching route is used.

