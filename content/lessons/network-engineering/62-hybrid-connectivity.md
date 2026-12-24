# Module 62: Hybrid Connectivity

A hybrid network joins an on-premises network, such as an office or data centre, to one or more cloud networks so they work as one. This module follows one example company, Harbor Logistics, through the whole job: choosing a design, building an encrypted VPN to the cloud, ordering a dedicated circuit, getting the routing right so traffic flows in both directions, and finding the fault when it does not. Provider product names, limits and defaults change, so confirm them in the current AWS and Azure documentation before you build anything. Addresses, names and AS numbers are invented examples from private and documentation ranges.

## Lesson 1: Hybrid network designs

Harbor Logistics has a warehouse office, a small data centre that runs its stock database, and a new cloud network in AWS where its web shop will live. The web shop must read stock levels from the database, and staff in the office must reach the web shop's admin pages. None of this traffic should cross the public internet unprotected. This lesson explains how to join the three networks, which kinds of link exist, and what to decide before ordering any of them. By the end you should be able to choose a design for a company like Harbor and explain why.

### Why networks end up hybrid

A hybrid network exists because few companies move everything to the cloud at once. Some systems stay on premises because the data must remain on site, because the software is old and cannot move, or because the hardware is already paid for. Others move to the cloud because they need to grow quickly. Even during a planned migration, the old and new systems must talk to each other for months. Shared services make the link permanent: users sign in against an on-premises Active Directory, and both sides need DNS (the system that turns names into addresses) to work for each other's hosts. The link is therefore a piece of production infrastructure, not a temporary convenience.

### The two kinds of link

There are two ways to connect an on-premises network to a cloud network, and the rest of the module compares them. A **site-to-site VPN** (virtual private network) is an encrypted tunnel that runs across the public internet. You need no new cabling: you configure your firewall or router at one end and the provider's VPN gateway at the other. It can be working within an hour and costs little. The drawback is that your traffic shares the internet with everyone else's. Delay and speed change from minute to minute, and a congested provider upstream is not something you can fix.

A **dedicated connection** is a private circuit from your site, or from a facility where you rent space, to the cloud provider's own network. The traffic never touches the public internet, so delay is steady and the speed is whatever you bought, for example 1 Gbps. The drawbacks are lead time and cost. Telecom providers need days or weeks to deliver a circuit, and you pay for it every month whether it is busy or not. AWS calls its product Direct Connect, Azure calls it ExpressRoute, and Google Cloud calls it Cloud Interconnect.

| | Site-to-site VPN | Dedicated connection |
| --- | --- | --- |
| Path | Public internet, encrypted | Private circuit to the provider |
| Time to set up | Minutes to hours | Days to weeks |
| Speed and delay | Varies with the internet | Steady and predictable |
| Encryption | Always (IPsec) | Not by default |
| Typical use | Small sites, backup, quick start | Large data flows, strict latency |

### How Harbor decides

Harbor's office has a few dozen staff and light traffic, so a VPN is enough for it. The data centre moves nightly copies of the whole stock database and answers live queries from the web shop. It needs steady delay and enough bandwidth that the copy finishes before morning, so it justifies a dedicated 1 Gbps circuit. A single link of either type is a single point of failure, so Harbor also keeps a VPN from the data centre as a backup path that carries traffic only if the circuit fails. This pairing, a dedicated link as the main path and a VPN as the spare, is the most common hybrid design because it joins the strengths of both: the steady circuit for normal days, and a cheap, quickly built tunnel for the bad day.

### Hubs and spokes

With one cloud network, you connect straight to it. When a company has ten cloud networks, connecting every site to every network needs dozens of links, each with its own routes to maintain. The usual answer is a **hub**: one central cloud component, such as an AWS transit gateway or an Azure virtual WAN hub, that each site and each cloud network attaches to once. Traffic between any two attachments passes through the hub. Harbor starts with one cloud network but builds the link to a hub, so adding a second network later means one new attachment, not a new circuit.

### Plan the addresses before anything else

Whatever link you choose, routers deliver a packet by finding the destination address in a routing table. If the office and the cloud network both use 10.10.0.0/16, a router cannot tell whether 10.10.5.20 is the local server or the cloud server, and traffic goes to the wrong place or nowhere. For this reason the address ranges of every connected network must be different. Harbor uses 192.168.0.0/16 for the office, 10.10.0.0/16 for the data centre and 10.20.0.0/16 for the cloud. None overlap, so all three can be routed. Azure's documentation states plainly that overlapping address spaces between connected virtual networks and on-premises sites are not allowed, and AWS's transit gateway documentation notes that the address ranges of attached VPCs cannot overlap. Fixing an overlap after the cloud network is built often means rebuilding it, so check your ranges against everything you might ever connect, before you create the network.

### In practice

- Before ordering anything, list every range in use. A quick check from a router shows what the data centre already carries: `show ip route` lists every route in the table, and its destinations are the ranges you must avoid. Compare them against the range you plan for the cloud.
- To plan the backup, write down for each failure what happens: if the circuit fails, traffic moves to the VPN and runs slower; if the VPN fails, nothing changes. If you cannot write that sentence, the design has a gap.
- Test DNS early. From an on-premises host, run `nslookup shop-db.cloud.example.com`. If it fails while pinging the IP address works, the link is fine and name resolution is the missing piece.

### Common mistakes

- Finding an address overlap after the cloud network is built.
- Treating a VPN as if it had the speed and consistency of a private circuit.
- Having one connection and no backup.
- Forgetting that DNS must work across the link in both directions.

### Key ideas

- A hybrid network joins on-premises and cloud networks so systems on both sides can talk privately.
- A site-to-site VPN is quick, cheap and encrypted but depends on the internet. A dedicated connection is steady but slower to order and costs more.
- A dedicated link with a VPN as backup is the common pattern.
- A hub lets many networks share one connection instead of each needing its own.
- Address ranges must not overlap between any connected networks.

### Key terms

- **Hybrid network**: on-premises and cloud networks joined so they work as one.
- **Site-to-site VPN**: an encrypted tunnel between two networks across the internet.
- **Dedicated connection**: a private circuit to a cloud provider, such as Direct Connect or ExpressRoute.
- **Hub**: a central cloud gateway that other networks attach to.

## Lesson 2: VPN to the cloud

Harbor's first job is the office link. The IT team has a firewall in the office and an empty cloud network, and wants staff to reach the cloud servers by their private addresses within the day. This lesson explains what a site-to-site VPN does, what both ends must agree on before a tunnel comes up, why AWS gives you two tunnels, and the one setting that causes the most confusing faults: packet size. By the end you should be able to read a tunnel's configuration and explain why it is down or why only some traffic works.

### What a tunnel is and what IPsec does

A VPN tunnel wraps each packet in an encrypted outer packet, sends it across the internet between two public addresses, and unwraps it at the far end. A user at 192.168.5.20 sends a packet to 10.20.11.15. The office firewall encrypts the whole packet, addresses the result to the cloud gateway's public IP, and sends it. The gateway decrypts it and delivers the original into the cloud network. Anyone watching the internet path sees only the encrypted outer packets between the two gateways.

The standard way of doing this is **IPsec**, a set of protocols. Two parts matter to you. **IKE** (Internet Key Exchange) is the conversation at the start in which the two ends prove who they are and agree on keys and settings. **ESP** (Encapsulating Security Payload) is the protocol, IP protocol number 50, that carries the encrypted traffic afterwards. IKE has two versions. AWS recommends IKEv2 because it is simpler and more robust, and says to use IKEv1 only if your device cannot do IKEv2.

### What both ends must agree on

A tunnel comes up only if both ends use matching settings. The ends must agree on the IKE version, the encryption algorithm (for example AES), the integrity or hash algorithm (for example SHA-256), the Diffie-Hellman group used to create the shared key, and the authentication, which is usually a **pre-shared key**, a password both sides know. Each end must also point at the other's public IP address. If one value differs, IKE fails at the first exchange and the tunnel stays down, usually with a log line that says the proposals did not match. In AWS you download a configuration file for your device model that already lists the correct values. In Azure, the VPN gateway has defaults and you can set a custom policy. Match them, rather than guessing.

### Names for the two ends

Each provider models the tunnel with two objects. In AWS, the **virtual private gateway** (or a transit gateway) is the cloud end, and the **customer gateway** is a record that describes your device and its public IP. In Azure, the **VPN gateway** is the cloud end, and the **local network gateway** is the record that describes your site: its public IP and the address ranges behind it. These objects do not configure your firewall. They tell the cloud what to expect, and you separately configure your firewall to match.

### Why there are two tunnels

An AWS Site-to-Site VPN connection always contains two tunnels, each with its own public IP address on the AWS side. AWS documents that each tunnel ends in a different Availability Zone, and that you should configure both. When one is unavailable, for example during maintenance, traffic moves to the other. If you configure only one, a maintenance event breaks the link. Traffic from AWS to your site prefers one tunnel but can fail over, while your device can send over both. Azure takes a similar approach with an active-active gateway option, which gives two gateway instances and two tunnels. Treat the second tunnel as part of the job, not an extra.

### Static or dynamic routing over the tunnel

The tunnel only carries packets. Something must tell each side which ranges live at the other end. With **static routing** you type the remote ranges by hand on each side. It is simple, but if the tunnel dies the static routes stay in place, so nothing reroutes automatically. With **dynamic routing** the two ends run BGP (Border Gateway Protocol, the routing protocol used between organisations) inside the tunnel, so each end advertises its ranges and withdraws them if the tunnel fails. Azure's VPN gateways have a default BGP AS number of 65515, which you can change. The next lessons cover routing in more detail.

### Ports and NAT

IKE uses UDP port 500. If your firewall sits behind NAT (a device that rewrites addresses), the two ends detect it and switch to **NAT traversal**, which wraps ESP in UDP and uses UDP port 4500. Azure's documentation for IKEv2 VPN connections lists outbound UDP 500 and 4500 plus IP protocol 50, and AWS's firewall rules for a customer gateway device list UDP 500, IP protocol 50 (ESP) and, with NAT traversal, UDP 4500. A firewall that blocks any of these stops the tunnel from forming or carrying data. This is a common cause of a tunnel that is up on paper but passes no traffic: the IKE exchange on UDP 500 succeeds, then the firewall drops the UDP 4500 or ESP packets that carry the data. When you open the rules for a new tunnel, allow the cloud gateway's public IP address specifically, rather than opening those ports to the whole internet.

### Packet size: MTU and MSS

Every link has an **MTU** (maximum transmission unit), the largest packet it carries, usually 1500 bytes on Ethernet. Encryption adds headers, so a full 1500-byte packet no longer fits once wrapped. AWS states that its Site-to-Site VPN supports an MTU of up to 1446 bytes and a TCP **MSS** (maximum segment size, the largest amount of TCP data in one packet) of up to 1406 bytes, and that the exact best values depend on the algorithms in use. Its table gives, for example, an MTU of 1438 and an MSS of 1398 for AES-CBC with SHA-256 when NAT traversal is off, and 1422 and 1382 when it is on. Set your device to match, and your large transfers avoid fragmentation. When this is wrong, the symptom is distinctive: pings and small web requests work, but file copies and large pages stall, because only full-sized packets are dropped.

### In practice

On a Cisco IOS router, the tunnel's IKEv2 settings look like this. The values must match what the provider shows for your connection.

```text
crypto ikev2 proposal CLOUD-PROP
 encryption aes-cbc-256
 integrity sha256
 group 14
crypto ikev2 policy CLOUD-POL
 proposal CLOUD-PROP
```

The `proposal` lists what this end offers: AES-256 encryption, SHA-256 integrity and Diffie-Hellman group 14. The `policy` makes the router use that proposal. The command names and options differ between vendors, so check your device's documentation. To see whether the tunnel formed, run:

```text
show crypto ikev2 sa
show crypto ipsec sa
```

The first shows the IKE conversation and whether it reached the READY state. The second shows the encrypted traffic counters, so you can see whether packets are being encrypted and decrypted. In the AWS console, the VPN connection lists each tunnel as UP or DOWN. A tunnel that stays DOWN almost always means a mismatch of settings, a blocked port, or a wrong public IP.

### Common mistakes

- Mismatched IKE or IPsec settings, which keep the tunnel down.
- Configuring only one of the two tunnels, so a maintenance event drops the connection.
- Letting a firewall block UDP 500, UDP 4500 or ESP.
- Never setting the MSS, so large transfers stall while pings work.

### Key ideas

- A VPN tunnel encrypts packets between two gateways across the internet using IPsec.
- IKE negotiates the keys and settings. Both ends must match on version, algorithms, group and key.
- Always configure both AWS tunnels. Azure offers active-active gateways for the same reason.
- Static routes are manual. BGP adds and removes routes as the tunnel changes.
- Encryption shrinks the usable packet size, so set MTU and MSS to the provider's values.

### Key terms

- **IPsec**: a set of protocols that encrypts IP traffic.
- **IKE**: the protocol that negotiates IPsec keys and settings.
- **Customer gateway**: AWS's record of your on-premises VPN device.
- **Local network gateway**: Azure's record of your on-premises site.
- **MSS**: the largest amount of TCP data in one packet.

## Lesson 3: Dedicated cloud connections

The VPN carries Harbor's office traffic well, but the nightly database copy is slow and sometimes stalls when the internet is busy. The data centre needs a private circuit. This lesson explains how a dedicated connection physically reaches the cloud, what the logical connections on top of it are, why it is private but not encrypted, and how to make it resilient. By the end you should be able to describe how Harbor's data centre reaches AWS or Azure and what to order.

### Where the cable ends

A cloud provider does not run a cable to your building. It has routers inside **colocation facilities**, shared data centres where many networks meet, and you reach it there. AWS describes a Direct Connect connection as a standard Ethernet fibre cable between your router and a Direct Connect router in one of these locations, so traffic bypasses internet providers on its way in. If your own equipment is not in that facility, you have two options: a telecom provider carries a circuit from your site to the facility, or you buy a connection from a partner who already has equipment there. Harbor's data centre is two hundred kilometres from the nearest facility, so it orders a circuit from a telecom provider to carry its traffic that distance. That is why ordering takes weeks: someone has to deliver fibre.

### One cable, several logical connections

A single physical link can carry several separate logical connections, kept apart by **VLAN tags** (a small label added to every Ethernet frame, defined by 802.1Q). AWS calls each one a **virtual interface**. A **private** virtual interface reaches your private networks in a VPC using private addresses. A **public** virtual interface reaches AWS public services, such as storage, using public addresses. A **transit** virtual interface reaches transit gateways. Azure's ExpressRoute uses the same idea with two **peerings**: private peering reaches virtual networks over private addresses, and Microsoft peering reaches Microsoft online services over public addresses. Harbor needs only the private kind, because its database copy goes to servers in its own cloud network.

### BGP carries the routes

Each logical connection runs a BGP session between your router and the provider's. You advertise your on-premises ranges, such as 10.10.0.0/16, and the provider advertises the cloud ranges, such as 10.20.0.0/16. AWS requires your device to support BGP and BGP MD5 authentication on Direct Connect, and Azure states that it uses BGP to exchange routes. You choose a private AS number for your side from 64512 to 65534, and the provider tells you the other number. The session needs a small point-to-point address range for the two ends. AWS's sample configurations use addresses such as 169.254.10.1 for this. Always check the provider's own instructions for the exact addressing.

### Private does not mean encrypted

A dedicated circuit does not cross the public internet, but nothing encrypts it either. The AWS documentation says Direct Connect is not encrypted by default. If your policy requires encryption, AWS offers two options. **MACsec** encrypts at layer 2 between your router and the AWS device at the facility, and AWS supports it only on dedicated connections at 10 Gbps, 100 Gbps and 400 Gbps, at selected locations. It protects that one hop, not the whole path. **IPsec VPN over Direct Connect** builds an encrypted tunnel across the link end to end, and it works at any speed. It costs some performance because of the tunnel overhead. Harbor's stock data is not sensitive, but its payroll exports are, so it adds an IPsec tunnel over the circuit for those flows.

### Resilience

One circuit is one cable, and a cable can be cut. Microsoft states that each ExpressRoute circuit already has two connections to two of its edge routers, but for maximum resiliency recommends two circuits in two different peering locations. It is worth understanding why the locations matter: two circuits that enter the same building share its power, its meet-me room and its roof, so a single event can take both down. The cheaper alternative, which Harbor uses, is a VPN as backup. When the circuit fails, BGP routes withdraw from the circuit and traffic moves to the VPN. It will be slower, but it works.

### Choosing a size

Azure sells circuits in fixed bandwidths, from 50 Mbps up to 10 Gbps, and can raise a circuit's bandwidth without tearing it down. AWS dedicated connections use fixed port speeds, with 1, 10, 100 and 400 Gbps among the Ethernet types its documentation lists, and smaller sizes come through partners as hosted connections. Check current options and prices in the provider's documentation, because they change. A good method is to measure the real peak traffic for a month, add room to grow, and pick the size above that.

### In practice

Harbor's data centre router sets up BGP for a private virtual interface:

```text
router bgp 65010
 neighbor 169.254.10.1 remote-as 64512
 neighbor 169.254.10.1 description CLOUD-PRIVATE-VIF
 address-family ipv4
  network 10.10.0.0 mask 255.255.0.0
  neighbor 169.254.10.1 activate
```

The `router bgp 65010` line is Harbor's own AS number. The `neighbor` lines name the provider's end and its AS number, and `network` advertises the data centre range. Check the session with:

```text
show ip bgp summary
```

In the output, a number in the final column means the session is established and shows how many prefixes were received. The words Idle or Active mean it has not come up, which usually points to a physical, VLAN or addressing problem on the circuit.

### Common mistakes

- Assuming a dedicated link is encrypted.
- Having a single circuit and no backup.
- Ordering a circuit without checking how far the facility is from the site.
- Advertising more routes than needed, or accepting any route the provider sends.

### Key ideas

- A dedicated circuit ends at a colocation facility where the provider has equipment.
- One physical link carries several logical connections, separated by VLAN tags.
- BGP exchanges routes between your router and the provider.
- The circuit is private but not encrypted. Add MACsec or IPsec if you need encryption.
- Plan for failure with a second circuit or a VPN backup.

### Key terms

- **Direct Connect and ExpressRoute**: the AWS and Azure dedicated connection products.
- **Colocation facility**: a shared data centre where networks meet.
- **Virtual interface**: a logical connection carried over a physical link.
- **MACsec**: layer 2 encryption between directly connected devices.

## Lesson 4: Routing between on-premises and cloud

Both Harbor links are up, but a server in the data centre still cannot reach a server in the cloud. The tunnel is established and the BGP session is up, yet traffic goes nowhere. This lesson explains how routes must exist on both sides, how to make the dedicated link the preferred path over the VPN, and why a route in one direction is not enough. By the end you should be able to check each routing table on the path and explain which one is missing a route.

### Traffic needs a route in each direction

A packet from the data centre server 10.10.5.20 to the cloud server 10.20.11.15 passes through several routing tables, and each needs an entry for the destination. The data centre router needs to know that 10.20.0.0/16 is reached through the circuit or tunnel. The cloud network's **route table**, a list the provider uses to decide where packets leaving a subnet go, needs to know that 10.10.0.0/16 is reached through the gateway. The reply makes the journey in reverse and needs the same entries. If any one is missing, the first packet may arrive but the reply never returns, and the connection starts and then times out.

### Cloud side: route tables and propagation

On AWS you add a route to the subnet's route table with the remote range as the destination and the gateway as the target. You can instead enable **route propagation**, which lets the virtual private gateway insert the routes it learns, over BGP or static entries, into the table for you. AWS's documentation explains that the most specific matching route wins (longest prefix match), and that if a propagated route has the same destination as a static route in the table, the static route is preferred. One more rule surprises people: a propagated route never overrides the local route for your own VPC range, even if the propagated route is more specific.

### Static or BGP

Static routes are easy to read and need nothing beyond the router. Their weakness is that they know nothing about the link. If the circuit fails, the route stays in the table and traffic is sent into a hole. BGP removes a route when its session drops, so traffic can move to the next-best path without a human. For Harbor, with a circuit and a backup VPN, BGP on both is the right choice. Static routes still have a place: a small office with one tunnel and one remote range gains little from BGP, and a static route is one less thing to break.

### Choosing which link carries traffic

With two paths to the same destination, the routers must be told which one to prefer. On AWS, a virtual private gateway has a built-in order for identical prefixes: routes learned from Direct Connect are preferred over static routes on the VPN, which are preferred over BGP routes from the VPN. So Harbor's circuit wins without extra work, and the VPN carries traffic only when the circuit's routes disappear. Your own router must make the same choice on the way out. A common way is to give routes learned from the circuit a higher **local preference**, a BGP value that is compared first and decides which exit a router uses, so the circuit is chosen. AS path length comes next: **AS path prepending** adds your own AS number to a route's path several times on the backup link, which makes it look longer and so less attractive to the other side. For Direct Connect private interfaces, AWS also supports community tags such as 7224:7300 for high preference and 7224:7100 for low, which tell AWS which of your links to use for returning traffic.

A related rule applies to the longest prefix. If the VPN advertises 10.10.0.0/16 and the circuit advertises the more specific 10.10.5.0/24, traffic for that /24 uses the circuit, whatever the other attributes say. AWS recommends advertising more specific routes when you want to steer traffic.

### Keep the route count small

Providers limit how many routes you can advertise. Azure documents 4,000 routes on private peering by default, and 10,000 with the ExpressRoute Premium add-on, and exceeding the limit ends the BGP session. Advertise summary routes: one 10.10.0.0/16 instead of two hundred /24s. Summarising also keeps the routing tables small and stable. Summaries also hide small changes: if one /24 inside the /16 is added or removed, the summary stays the same and the provider's table does not churn. Take care not to advertise a default route (0.0.0.0/0) by accident, because the cloud side would then send all its internet traffic through your site.

### Firewall rules and DNS are part of the path

Even with perfect routes, a packet can be dropped by a rule. Cloud security groups and network security groups, and your on-premises firewalls, must allow the other side's range for the ports in use. And names must resolve: on-premises hosts need a way to ask the cloud's DNS about cloud names, and the reverse, usually by setting up a conditional forwarder or a resolver endpoint. Without it, an application configured with a name such as shop-db.cloud.example.com fails even though the network path is perfect, and people blame the link for a naming gap. Test names and addresses separately so you know which one is missing.

### In practice

On the data centre router, check that the cloud range was learned and that you advertise yours:

```text
show ip route 10.20.0.0
show ip bgp neighbors 169.254.10.1 advertised-routes
```

The first shows which next hop the router uses for the cloud range, so you can confirm the circuit is the path. The second lists what you send to the provider. In AWS, enable propagation on a route table for the virtual private gateway:

```bash
aws ec2 enable-vgw-route-propagation --route-table-id rtb-0abc --gateway-id vgw-0abc
```

The `--route-table-id` is the table that will receive the learned routes, and `--gateway-id` names the gateway to learn them from.

### Common mistakes

- Adding a route on one side only.
- Letting the backup VPN carry traffic while the circuit is healthy because the preferences are equal.
- Advertising 0.0.0.0/0 by accident and pulling internet traffic through the link.
- Forgetting DNS forwarding, so hosts cannot resolve names on the other side.

### Key ideas

- Every table on the path, in both directions, needs a route to the other side.
- Cloud route tables can learn routes automatically through route propagation.
- BGP withdraws routes when a link fails. Static routes stay in place.
- Prefer one path with local preference, AS path length, or a more specific prefix.
- Summarise routes, and check firewall rules and DNS as well.

### Key terms

- **Route table**: the list a router or cloud network uses to choose where packets go.
- **Route propagation**: a gateway adding learned routes to route tables automatically.
- **Local preference**: a BGP value that sets which exit is preferred.
- **AS path prepending**: adding AS numbers to a route to make it less preferred.
- **Summary route**: one prefix that covers several smaller ones.

## Lesson 5: Troubleshoot hybrid connectivity

It is Monday morning and a Harbor warehouse manager reports that the stock screen cannot load data from the cloud. The data centre server 10.10.5.20 cannot reach the cloud server 10.20.11.15. There are many places the fault could be: a cable, a tunnel, BGP, a route table, a firewall rule, a name, a packet size. This lesson gives you an order for checking them so you find the fault instead of guessing. By the end you should be able to work down the path, test each part and say which part is broken.

### Start by asking what is actually broken

Before touching anything, find out the scope. Does the fault affect one server or all of them? Does it affect one direction? Did it ever work, and what changed? One server failing while others work points at that server or its rules. Everything failing at once points at the link. A recent change, such as a new firewall rule, a renewed certificate or a provider maintenance notice, is the best clue you can get, so ask for it. Resist changing settings until you know which layer is failing, because every change hides evidence.

### Work from the bottom up

The path can be checked layer by layer, as with any network fault. First is the link itself. For a dedicated circuit, look at the interface state on your router and, where the router reports it, the optical light levels. A circuit that is down is a fibre or provider problem, and no routing change will fix it. For a VPN, look at the tunnel status in the console and the output of `show crypto ikev2 sa`. A down tunnel means checking the settings, ports and public IPs from Lesson 2.

Second is routing. Is the BGP session established, with the expected number of prefixes received? Does the router have a route to the cloud range, and does the cloud route table have a route back? A session that is up with zero prefixes received points to a filter or a missing advertisement on the other side. Third are the security rules: cloud security groups and network ACLs, which are the cloud equivalents of firewall rules, and your on-premises firewalls. Check the source address, destination address, protocol and port in both directions.

Last are names and packet size. If an IP address works but the name does not, the problem is DNS. If small packets work and large ones fail, suspect MTU or MSS, as described in Lesson 2.

### Test from both ends

The direction of the test matters. A ping from the cloud server to the data centre exercises the cloud route table, the gateway and the on-premises return route. A ping the other way exercises the opposite half. When one direction works and the other does not, the missing piece is nearly always a return route or a firewall rule on the side that is not answering. Remember also that a ping is only an ICMP test. Many servers block it, so a failed ping does not prove the path is broken, and a working ping does not prove the application's port is open. Test the real port, for example with `nc -zv 10.20.11.15 443`, where `-z` means test without sending data and `-v` prints the result.

### Use the provider's tools

Cloud providers can show you what happened to a packet inside their network. **Flow logs** record the traffic a cloud network allowed and rejected, so you can see whether your packet arrived and was dropped by a rule. A **reachability analyser**, such as AWS's Reachability Analyzer or Azure's Network Watcher connection troubleshoot, checks a path from a source to a destination and reports which component blocks it. These tools show only the cloud half of the journey, so you still check your own routers and firewalls, but they quickly rule the cloud side in or out. Make a habit of running one of them early in the investigation: if it reports the path as open, you have spent two minutes and can focus on your own side, and if it names a security group, you have your answer.

### Asymmetric routing

Sometimes traffic leaves by one path and comes back by another, for example out through the circuit and back through the VPN. Packets arrive, but a stateful firewall on the way sees only half of each conversation and drops it. If both links are up and traffic mysteriously fails, compare the path out with the path back using `traceroute` from each end, and make the preferences match, as in Lesson 4. This fault is easy to miss because each direction works when tested alone. A firewall that tracks connections keeps a record of each conversation it sees start, and it drops a reply that arrives on an interface where no matching conversation began. If you cannot make the paths identical, force both directions through the same firewall, or use a firewall pair that shares its connection records.

### In practice

Work through Harbor's fault from the data centre server:

```bash
ping 10.20.11.15
traceroute 10.20.11.15
ping -M do -s 1372 10.20.11.15
nc -zv 10.20.11.15 5432
```

The first command checks basic reachability. The second shows each router hop, and where the trace stops points to the failing device. The third sends a packet with the do-not-fragment flag set (`-M do`) and a 1372-byte payload, which is 1400 bytes once the 28 bytes of IP and ICMP headers are added. If it fails while a small ping works, some link on the path carries smaller packets than expected, so check the MTU and MSS settings. The last command tests the database port, 5432, to prove the application can connect, not just the network. Then check the router, the cloud route table and the security groups in that order. Check tunnel or BGP status first if everything is down at once, and last if only one server fails.

### Common mistakes

- Changing settings before finding which layer is failing.
- Testing from one direction only.
- Blaming the provider before checking your own routes and firewall rules.
- Ignoring MTU because ping works.

### Key ideas

- Scope the fault first, and ask what changed.
- Check in order: link, routing, security rules, then names and packet size.
- Test in both directions, and test the real port, not only ping.
- Flow logs and reachability analysers show what the cloud did with a packet.
- Asymmetric routing can break traffic even when both links are healthy.

### Key terms

- **Flow logs**: records of the traffic a cloud network allowed and dropped.
- **Reachability analyser**: a provider tool that checks whether a path is open.
- **Do not fragment (DF)**: a flag that stops a packet being split, used to test MTU.
- **Asymmetric routing**: traffic that leaves by one path and returns by another.
