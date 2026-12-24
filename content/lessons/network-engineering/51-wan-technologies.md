# Module 51: WAN Technologies

A branch office is only useful if it can reach the applications and people at head office. The wide area network (WAN) is how it does that. Unlike a LAN, you do not own the cable: you rent a service from a provider, and its price, speed, delay and guarantees differ a lot from one link type to the next. This module covers the main WAN connection types, MPLS, broadband and cellular links, how to build in redundancy, and how to compare links on cost, performance and reliability. Figures and addresses are invented examples from documentation ranges. Real prices, speeds and contract terms vary by provider and country, so check with the providers before you decide.

The examples follow an invented retailer, Marlow Outfitters, with a head office, a few large branches, small shops and one remote depot. Its WAN engineer has to connect them all, keep them connected when something breaks, and justify the cost of each choice.

## Lesson 1: WAN connection types

Inside a building, a network engineer owns the cables and can pull a new one when needed. Between cities nobody can do that, because the ground belongs to other people and crossing a road needs permits. So a company rents a connection from a provider that already has cables, fibre and equipment in place. This lesson explains the main kinds of service you can rent, the words that describe them, and the questions to ask before you choose. By the end you should be able to tell a leased line from a shared service, read a simple WAN interface configuration and know where your responsibility ends.

### What a WAN is

A **WAN**, or wide area network, connects sites that are far apart, usually using a provider's network. The provider owns the cables and the equipment between your sites, and it sells you a service with agreed terms. You own the routers at each site, and the provider owns everything in between. This is the central difference from a LAN: you cannot see most of the path, you cannot fix most of it, and its quality depends on what you bought.

Marlow Outfitters has a head office with 200 staff and the company's servers, and branches that need to reach those servers for stock, payments and email. Each branch needs a link to head office, and the kind of link decides what the branch can do.

### Dedicated lines

A **leased line**, also called a dedicated circuit, is a point-to-point connection reserved for one customer. An Ethernet private line is a common example. Marlow rents a circuit that runs from the branch to head office and carries only its traffic, at a fixed speed that is the same in both directions. Nobody else uses it, so the performance is steady and predictable, and it normally comes with a written guarantee. The cost is the highest of the options, and the price grows with the distance. Companies choose it for the sites that must work all the time.

### Shared provider services

A cheaper idea is for many customers to share the provider's network while their traffic is kept separate. MPLS VPN services, covered in the next lesson, and Ethernet services such as VPLS work this way. From the customer's side it looks like a private network, with a single link from each site into the provider. The provider carries the traffic between the sites and keeps one customer's packets apart from another's. The big advantage is growth: when Marlow opens a new shop, it orders one link from that shop into the provider's network, and the provider's network already reaches every other site, so no new line to head office has to be built.

### Internet-based links

The third kind uses the public internet. Business broadband, cable, DSL, fibre to the premises and cellular all give a site access to the internet, and traffic between Marlow's sites is carried across it, usually inside an encrypted tunnel called a VPN. These links are cheap and fast to order. The trade-off is that nobody guarantees the path across the internet, so quality can vary from hour to hour. The lessons that follow cover them in more detail. For now, remember the pattern: the less the provider promises, the less the link costs, and the more of the risk you carry yourself.

### Words you will see in every quote

A link's advertised speed is only one of its properties. Four more shape a decision.

First, **symmetric and asymmetric**. A symmetric link has the same upload and download speed. Many broadband plans are asymmetric, with a much slower upload, which hurts a branch that sends backups or video calls out of the site. Second, the **SLA**, or service level agreement, is a written promise about availability, delay, loss or repair time. A business service usually includes one, and a consumer service usually does not. Third, an "up to" speed is a ceiling and not a promise, and a link described as "unlimited" may still be capped or slowed after heavy use.

Fourth, the **demarcation point**, shortened to demarc, is the place where the provider's responsibility ends and yours begins, usually a socket or a small box on the wall where the provider's equipment connects to yours. When something breaks, the demarc tells you who must fix it. If your router sees the link as down and the provider's own box at the demarc shows no signal, the fault is on their side of the line.

### Choosing by the question, not the product

The best way to start is to ask what the site needs. How many people use it? Do they make voice or video calls? Does it take card payments, so that an hour offline costs money? Does it host a service others must reach? The answers lead to a type of link, and the later lessons of this module show how to weigh them. A shop that only sends sales totals once a day can live with a slow link, while a branch that runs voice calls to head office all day cannot. Writing the needs down first also protects you from a salesperson's favourite product, because you can check every offer against the same list.

### In practice

A WAN edge router normally has one interface facing the LAN and one or more facing providers. Always describe the provider-facing interface so the next engineer knows whose circuit it is:

```text
interface GigabitEthernet0/0/0
 description WAN-PRIMARY-ISP-A circuit ID ABC123
 ip address 203.0.113.2 255.255.255.252
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 203.0.113.1
```

The `description` records the provider and circuit ID that you will need on a fault call. The address with the mask `255.255.255.252`, which is a `/30`, gives exactly two usable addresses: yours (`203.0.113.2`) and the provider's router (`203.0.113.1`). The last line is a **default route**, which tells the router to send everything it has no better route for to the provider's router.

When a circuit fails, check your interface first with `show interfaces GigabitEthernet0/0/0`, which tells you whether the line is up and whether the protocol on it is up. Then ping the provider's address:

```text
ping 203.0.113.1
```

If the interface is up and the ping works, the circuit is healthy. If the interface is down, check the cable and the demarc box. If the interface is up and the ping fails, open a ticket with the provider and quote the circuit ID.

### Common mistakes

- Choosing a link on advertised speed alone and ignoring upload speed, delay and the SLA.
- Not recording circuit IDs and provider support numbers, which slows every fault call.
- Assuming "unlimited" or "up to" speeds are guaranteed. "Up to" is a ceiling, not a promise.
- Forgetting that some links are metered or capped, so heavy backups can cost extra.

### Key ideas

- A WAN connects distant sites over a provider's network, and you rent the service.
- A leased line is dedicated, steady and expensive. Shared services keep customers apart on one provider network. Internet links are cheap with no path guarantee.
- Upload speed, delay and the SLA matter as much as advertised bandwidth.
- The demarc is where the provider's responsibility ends and yours begins.
- Label the WAN interface with the circuit ID so fault calls are quick.

### Key terms

- **WAN**: a network that connects sites over a long distance using a provider's services.
- **Leased line**: a dedicated point-to-point circuit rented from a provider.
- **SLA**: the provider's written commitment on availability and repair.
- **Demarcation point**: the boundary between provider equipment and customer equipment.
- **Symmetric link**: a link with equal upload and download speed.

## Lesson 2: MPLS

Marlow Outfitters has thirteen sites. Joining each pair of sites with its own leased line would need dozens of circuits, and every new shop would need a new line to every other site. Joining them all to one provider network is far simpler. MPLS is the technology most providers use to make that work, and it is behind the "MPLS VPN" service that many businesses buy. This lesson explains what MPLS does inside the provider's network, what each side's router is called, how your routes cross the provider, and what MPLS does not do.

### The problem MPLS solves

An ordinary router looks at the full destination address of every packet and searches its routing table for the longest match. In a large provider network with hundreds of thousands of routes, that lookup is done at every router along the path. **Multiprotocol Label Switching (MPLS)** makes the core of the network faster and more flexible by doing the expensive lookup once, at the edge.

When a packet enters the provider's network, the first provider router decides where the packet is going and attaches a short fixed-size **label** to it. Routers inside the network then forward the packet by looking only at the label, replacing it with a new label at each hop. A table lookup on a short label is simple. Near the far edge the label is removed, often by the second-to-last router, and the packet is forwarded as normal IP. The label also lets the provider send traffic along paths it has chosen on purpose, and attach different treatment to different traffic.

### The cast of routers

An MPLS service has three kinds of router, and learning their names makes any provider diagram readable. The **customer edge** router, or **CE**, is yours, at the branch or the head office. The **provider edge** router, or **PE**, belongs to the provider and is the one your link plugs into. The **provider** routers, or **P**, sit in the middle of the provider's network. They only move labelled packets between PE routers, and they do not hold your routes or look at your addresses to forward.

So when a branch user in Marlow's shop sends a packet to a head-office server, it goes from the user's computer to the shop's CE router, across the link to the PE, through the P routers inside the provider's network using labels, out of the far PE to head office's CE, and then to the server. At each end, the provider's edge takes the labels off, so your equipment never has to understand MPLS. To the CE routers, the provider looks like one big router.

### Keeping customers apart

Many companies share the same provider, and many use the same private address ranges such as `10.20.0.0/16`. In an **MPLS Layer 3 VPN**, each customer gets its own virtual routing table on the PE router, so Marlow's `10.20.0.0/16` and another company's `10.20.0.0/16` live in separate tables and never meet. The provider uses labels to carry each customer's traffic through the core and to deliver it to the right customer's table at the other side. For you this means the provider can sell the same service to thousands of companies on one network without anyone needing to renumber, and you can use any private range you like without asking whether a neighbour already uses it. The caution is that your own sites must still use different ranges from each other.

### How your routes cross the provider

For the other side to know about your networks, routes must be exchanged. The CE and its PE trade routes, commonly with BGP, OSPF or static routes, and the provider carries your routes across its network to your other sites' PEs. As a result, the branch learns how to reach head office without any direct connection between the two CE routers. In practice, providers usually offer a choice of routing method when you order. Static routes are simplest and fine for a tiny site, and a routing protocol is better when sites come and go, because the routes update themselves.

### Quality of service

Because the provider controls the whole path, it can offer different treatment for different classes of traffic: voice and video get priority and protection from bulk transfers, and ordinary data uses what is left. You normally buy this as classes of service, mark your packets so the provider can recognise them, and agree how much traffic each class may carry. Quality of service has its own module later in the path. What matters here is that a shared network can still treat important traffic as important, which a plain internet connection cannot promise.

### What MPLS does not do

MPLS keeps customers separate, and it does not encrypt anything. The provider can see your traffic inside its network, and a mistake in its configuration could leak one customer's routes to another. A private network is not the same as a secure one. If the data is sensitive, encrypt it as well, for example with IPsec, covered in the VPN module. Card payment data and patient records are typical cases where a company's own rules, or the rules of the card industry, require encryption on every link that leaves the building, whoever owns the cable.

### In practice

From the customer side, an MPLS WAN looks like a router at each site with one link to the provider. A simple static setup on the head-office CE router could be:

```text
interface GigabitEthernet0/0/1
 description MPLS-TO-PROVIDER-PE
 ip address 198.51.100.2 255.255.255.252
!
ip route 10.20.0.0 255.255.0.0 198.51.100.1
ip route 10.30.0.0 255.255.0.0 198.51.100.1
```

The interface joins the provider's PE router, whose address is `198.51.100.1`. The two `ip route` lines say that the branch networks `10.20.0.0/16` and `10.30.0.0/16` are reached through the PE. In practice a routing protocol is usually better than static routes, because it removes the need to edit every router when a site is added. Check what the router has learned with:

```text
show ip route
```

Routes learned from the provider appear with the code of the protocol used. Troubleshooting inside the provider's cloud is theirs to do. You can prove that your side works, for example by pinging the PE address, and show that traffic stops somewhere beyond it. A traceroute through an MPLS service often shows only a few provider hops or hides them, so a short or odd-looking result is normal.

### Common mistakes

- Treating MPLS as encrypted or as secure on its own.
- Overlapping your own site subnets, which breaks routing even though the provider keeps customers apart.
- Expecting to see the provider's internal hops in a traceroute. They are often hidden or show provider addresses.
- Ordering MPLS for every site without checking the cost against internet-based options.

### Key ideas

- MPLS forwards by short labels inside the provider's network, after one lookup at the edge.
- CE is your router, PE is the provider's router that you connect to, and P routers are in the core.
- In a Layer 3 VPN each customer has a separate routing table on the PE, so address ranges can overlap between customers.
- The CE and PE exchange routes, and the provider carries them between your sites.
- Classes of service protect voice and video. MPLS does not encrypt, so add encryption for sensitive data.

### Key terms

- **MPLS**: forwarding traffic by label across a provider network.
- **CE router**: the customer edge router at your site.
- **PE router**: the provider edge router that your link connects to.
- **Label**: a short value used to forward a packet inside the MPLS network.
- **MPLS VPN**: a provider service that joins a customer's sites into one private network.

## Lesson 3: Broadband and cellular WAN

A shop with five staff does not need a private circuit with a guaranteed repair time, and the owner will not pay for one. Cheaper links exist, and most can be ordered and installed in days. They come with a trade-off that you must understand before you rely on them. This lesson explains what the common internet-based links are, how each behaves, and the traps that catch engineers who treat them as if they were leased lines.

### Why "best effort" matters

When you buy an internet service, the provider carries your traffic to its own network edge and then hands it on. After that, the traffic crosses networks the provider does not control. The service is **best effort**: the network tries to deliver every packet, but promises nothing about speed, delay or whether a packet arrives. In practice, internet links work well most of the time. The problem is that "most of the time" is not a guarantee, and the evening hours, when many neighbours are online, may be slower.

For Marlow's shop, that is acceptable: a little slowness at 8 p.m. is no disaster. For a clinic that holds video consultations, it may not be.

### Wired broadband

**Broadband** is a general word for always-on internet access. The wired kinds are cable, DSL and fibre to the premises, shortened to FTTP. Fibre is usually the fastest and the steadiest, and its upload speed is often equal to its download speed. Cable and DSL are older. Cable shares its capacity with neighbours, so speeds can drop at busy hours, and both are often asymmetric, with slower upload.

Business-grade internet is sold as **dedicated internet access**, or **DIA**. It is usually delivered on fibre, with an agreed speed, the same in both directions, and an SLA with repair times. It still uses the internet to reach other sites, but the first stretch is yours alone, and the support is quicker. It costs more than ordinary broadband and less than a private circuit.

### Cellular, fixed wireless and satellite

Where no cable is available, or as a backup, a site can use mobile data. An **LTE** or **5G** router takes a SIM card and connects to the cellular network. Speed and delay depend on the signal strength at the site, the distance to the tower and how many people use the same cell, so a link that works in the car park may not work in a basement stockroom. Test at the actual place the router will sit.

Fixed wireless uses radio between a tower and an antenna on the building, and serves some rural areas. Satellite serves remote sites. Traditional geostationary satellites sit very high above the earth, so the signal travels tens of thousands of kilometres up and down each way, and the delay is around half a second before any processing. That is fine for email and unpleasant for voice calls. Low-orbit satellite services are closer to the ground and have much lower delay, but their speeds can vary. Marlow's remote depot, with three staff and no cable in the area, is a typical customer for cellular.

### Address sharing and inbound connections

A large mobile provider often has fewer public IPv4 addresses than customers, so many customers share one public address. This is **carrier-grade NAT**, and some broadband providers do it too. A device behind it can open connections outward without trouble, but outside systems cannot start a connection inward, because the public address is shared and the provider's equipment has no way to know which customer the connection is for. A branch that must accept connections from outside, such as a security camera that head office must view, will not work behind it. The fixes are to ask for a public address, or to have the device connect out to a service that relays the connection.

A common sign that you are behind carrier-grade NAT is that the router's WAN address is in the range `100.64.0.0/10`, which is reserved for provider address sharing, or in a private range.

### Joining sites over the internet

Internet links reach the internet, not the other sites. To join Marlow's shop to head office across the internet in a private way, the two routers or firewalls build an encrypted tunnel between them, a **site-to-site VPN**, often using IPsec. Traffic for head office goes into the tunnel, and anyone watching the internet sees only encrypted packets. The VPN module covers it in detail. The cost of this arrangement is that the tunnel adds a little overhead to each packet and depends on the internet link underneath it, so a poor link gives a poor VPN. The benefit is that Marlow can use any internet link at a shop, including a cheap one, and still reach head office privately.

### In practice

A common design uses fibre broadband as the main link and a cellular router as backup. Check the quality of a link before you rely on it, by measuring from a computer at the site:

```text
C:\> ping -n 20 198.51.100.1
C:\> tracert 198.51.100.1
```

`ping -n 20` sends twenty probes on Windows. Look at how many replies come back and how much the reply time changes: many lost replies, or times that jump around, suggest an unstable link. `tracert` lists each router on the way to the target, with the time to reach it, and shows where the delay starts. On a Cisco router, the equivalent is:

```text
ping 198.51.100.1 repeat 100
```

Measure at different times of day, because shared links often slow down in the evening. A single speed test at ten in the morning tells you little. Also check the provider's data cap, since a cellular plan with a small cap can run out within days if it carries a full branch.

### Common mistakes

- Using consumer-grade broadband for a site that needs reliable voice or video.
- Trusting a single speed test as proof of quality. Delay, loss and jitter matter as much as speed.
- Using cellular as the main link without checking the data cap and signal at the actual site.
- Hosting a service at a branch behind carrier-grade NAT and wondering why no one can reach it.

### Key ideas

- Internet links are best effort: cheap and quick, with no guarantee on the path.
- Fibre is usually the best broadband. Cable and DSL are often asymmetric and slow at busy hours. DIA adds an agreed speed and an SLA.
- Cellular, fixed wireless and satellite serve places without cable or act as backup, and their quality depends on the site.
- Carrier-grade NAT blocks inbound connections, so plan around it.
- A site-to-site VPN makes an internet link private. Test links over time, and check data caps.

### Key terms

- **Broadband**: a general term for always-on internet access over cable, DSL, fibre or wireless.
- **DIA**: dedicated internet access, a business internet service with an SLA.
- **LTE/5G**: cellular data technologies, used as a main or backup link.
- **Carrier-grade NAT**: provider-side address sharing that prevents inbound connections.
- **Best effort**: a service with no guarantee of speed, delay or delivery.

## Lesson 4: WAN redundancy

Links fail. A digger cuts a cable, a provider upgrades its equipment on the wrong night, or a power fault takes down a street. When that happens at one of Marlow's shops, the tills cannot take card payments until the link is back. Redundancy means the site stays connected when one link fails, and the real question is how much downtime each site can afford. This lesson explains how to find weak points, how to build a second path that is really separate, and how the router notices the failure and switches.

### Find the single points of failure

A **single point of failure** is one thing whose failure takes the whole site offline: one link, one router, one power supply or one provider. Walk through the path from a computer at the site to head office and ask at each step "what if this broke?". At a small shop, every item on the path may be a single point of failure, and the owner must decide which are worth fixing. The list usually includes the link, the provider, the router, the switch that connects the tills and the power outlet they all share. Fixing everything is expensive, so rank the items by how likely each is to fail and how much an outage costs.

### A second link that is really different

The simplest improvement is a second link. But two links protect you only if they do not fail together. Two links from the same provider may share the same street cable, the same cabinet or the same equipment upstream, so one dig or one fault breaks both. Two links from different providers help against a provider outage, but they can still share a cable in the same trench into the building. Ask providers whether the routes are **physically diverse**, meaning that they take different paths into the building. A common compromise for shops is a wired main link with a cellular backup, since the cellular path shares nothing with the cable.

### How the two links are used

In an **active/standby** design, the backup carries nothing until the main link fails. It is simple and predictable, but you pay for a link that sits idle. In an **active/active** design, both links carry traffic, which uses what you pay for. It needs care: if one link fails, the other must still carry everything, so each link should be sized for the full load, or the site must be able to drop unimportant traffic when it falls back to one.

### How the router notices

A router can only switch if it knows the main path is down. If the cable is pulled out, the interface goes down and the router notices straight away. Many failures are more subtle. The provider's equipment at your door is fine, but a fault further away stops traffic, so the interface stays up while nothing gets through. A router relying on the interface state would keep sending traffic into a dead path.

To catch these faults, the router checks the path itself. On Cisco routers, **IP SLA** sends a probe at regular intervals to a target beyond the link, and the router tracks whether the target answers. With a routing protocol, short timers or fast detection features achieve a similar result.

### The floating static route

A backup route needs to exist without being used. A **floating static route** is a static route given a higher **administrative distance**, the number a router uses to prefer one source of routes over another. A normal static route has a distance of 1. If the backup route has a distance of 200, the router ignores it while the main route exists. When the main route disappears, because the probe fails and the route is removed, the router installs the backup route and traffic moves. When the probe succeeds again, the main route returns and takes over.

### Redundant equipment and power

Links are not the only things that fail. A router, switch or power supply can fail, and for important sites you can use two routers with a first hop redundancy protocol, so that if one fails, the other takes over the shared gateway address. Think the same way about power: a router and switch on a small UPS, an uninterruptible power supply that runs the equipment from a battery, survive a brief power cut that would otherwise drop the site. A shop's tills may be dead in a power cut anyway, so match the protection to what the site can really do without mains power. Equipment redundancy costs a second router and its configuration, and it is justified for the head office and large branches more than for a five-person shop.

### Test, and keep the backup big enough

A backup that has never been used is a guess. Test by shutting the main link in a quiet period and confirming that traffic moves, then restore it and confirm that traffic moves back. Check that the backup can carry what the site needs. A cellular link with a small data allowance may keep the lights on for an hour and then run out. Also test the return: some failures only show when the main link comes back and traffic must move again, for instance if the router keeps using the backup because the probe is not configured to recover. Write the test down and repeat it after every change to the WAN configuration.

### In practice

This Cisco IOS example probes a main-provider address and removes the primary default route if it stops answering. Then the floating route takes over:

```text
ip sla 10
 icmp-echo 203.0.113.1 source-interface GigabitEthernet0/0/0
 frequency 10
ip sla schedule 10 life forever start-time now
!
track 10 ip sla 10 reachability
!
ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10
ip route 0.0.0.0 0.0.0.0 192.0.2.1 200
```

The first block defines probe number 10: it sends an ICMP echo every 10 seconds to `203.0.113.1`, starting now and running forever. `track 10` watches whether the probe is reachable. The first default route is used only while the track is up. The second has an administrative distance of 200, so it is used only if the first is removed. Test it by unplugging or shutting the primary link, and confirm with `show ip route` that traffic moves. Then restore the link and check that traffic moves back. You can also see the state of the probe with `show ip sla statistics` and `show track`.

### Common mistakes

- Buying two links and never testing failover.
- Choosing two providers that share the same underlying cable into the building.
- Sizing the backup link so small that the site is technically up but unusable.
- Detecting only a down interface, not a path that is broken further away.
- Forgetting that cellular backup may be behind carrier-grade NAT, so inbound services and some VPN types need extra planning.

### Key ideas

- Find single points of failure by walking the path and asking what happens if each part fails.
- A second link helps only if it is physically and logically separate from the first.
- Active/standby is simple. Active/active uses both links and needs each to cope with the whole load.
- The router must detect failure beyond its own interface, with IP SLA or a routing protocol.
- A floating static route has a higher administrative distance and stays unused until the main route disappears.
- Test failover and failback, and check that the backup can carry the essential traffic.

### Key terms

- **Redundancy**: extra capacity or equipment that takes over when something fails.
- **Failover**: the switch from a failed path to a backup.
- **Floating static route**: a static route with a higher distance that serves only as a backup.
- **IP SLA**: a Cisco feature that sends probes and tracks whether a target responds.
- **Diverse path**: a route that does not share cables or equipment with another route.

## Lesson 5: Compare cost, performance and reliability

By now Marlow's engineer has a list of links and their features. Each site still needs one decision, and the decision is about trade-offs. A faster link costs more, a more reliable one costs more again, and a site with five staff does not need what the head office needs. This lesson gives a method for weighing the three things against the needs of a site, and for writing the decision down so that it can be checked later.

### Cost is more than the monthly fee

The quote shows a monthly price, and the real cost is larger. Add the installation charge, any equipment you must buy or rent, taxes, charges for exceeding a data allowance, and the length of the contract. A link that needs a second device or a three-year commitment may cost more than a dearer link that does not. Ask also who pays when something goes wrong, such as engineer visits, moving the line inside the building or replacing the provider's router. The total of all these over the life of the service is the **total cost of ownership**. Compare services on that number.

### Performance has several parts

Speed is the easy figure to compare and often the wrong one to decide on. Look at upload and download speed separately, since a branch that sends backups upstream needs a good upload. Look at **delay**, the time a packet takes to cross, and at **jitter**, the variation in that delay, and at loss, the share of packets that never arrive. Voice and video suffer from delay, jitter and loss far more than from low bandwidth, and a call over a link with a wobbly delay sounds broken even if the link has plenty of capacity. File transfers and backups depend on **throughput**, the amount of data actually moved each second. When you test a link, measure all of them, and at different times of the day.

### Reliability is a promise and a design

Reliability comes from two things. The first is what the provider promises: the SLA, the stated repair time and the way the link is delivered, whether on fibre, cable or wireless. A written four-hour repair commitment is different from "we will do our best". The second is what you build: a diverse backup, as in the last lesson, turns one unreliable link into a reliable site. Two ordinary links that fail independently are often more reliable than one expensive link, because the chance that both are down at once is small. The SLA matters mainly for how fast the provider fixes the link, so look at the repair time and at how the provider measures it, not only at the percentage of availability it advertises.

### Start from the site's needs

Count the users and list what they do: cloud services, voice, video, backups, payments. Then ask what an hour of downtime costs. A clinic or a shop that takes card payments needs more reliability than a small office that can work offline for a short time. Without this step, engineers drift to one of two mistakes: buying the best link everywhere, which wastes money, or the cheapest everywhere, which causes outages at the sites that mattered most.

A useful habit is to describe each site with one sentence before looking at products, such as "forty users who make voice calls all day and cannot be offline for more than an hour". The sentence points to the link type and the backup in a way that a price list cannot.

As a rough guide, large or critical sites often get dedicated or business fibre with a backup. Medium sites often use DIA or business broadband with a cellular backup. Small or remote sites often use broadband plus cellular, or cellular alone.

### Contracts and growth

Most contracts last one to three years, and leaving early can be costly. Before you sign, ask what it would cost and how long it would take to increase the speed if the site grows, and what happens at the end of the term. A short contract at a higher price can be better for a site whose future is uncertain. A shop that may close or move within a year should not sign for three. Equally, check what happens when a contract ends: many renew automatically, and some are only cheap for the first period.

### Write the decision down

For each site, record the choice, the reasons and the accepted risk. An **accepted risk** is a known weakness that the owner has agreed to live with: for example, that the remote depot has a single cellular link and will be offline during a mobile outage. Writing it down shows that the weakness was a decision and not an oversight, and it tells the next engineer what to revisit when the business changes. Keep the record with the circuit IDs and support numbers, review it when a contract comes up for renewal, and update it when a site grows, since a depot with three staff today may have thirty next year.

### In practice

A simple comparison table keeps the decision honest. These figures are invented and only show the method:

| Site | Needs | Main link | Backup | Why |
| --- | --- | --- | --- | --- |
| Head office | 200 users, voice, cloud apps | Dedicated fibre, SLA | Second provider, diverse route | Critical, high traffic |
| Large branch | 40 users, voice | Business fibre (DIA) | Cellular | Voice needs low delay |
| Small shop | 5 users, card payments | Business broadband | Cellular | Payments need to stay up |
| Remote depot | 3 users, email | Cellular | None, accepted risk | No cable available, low need |

For each site, write down the accepted risk. If the depot is offline for a day, the owner should have agreed that is acceptable. Then check the plan against four questions: does any site rely on a single link without that risk being accepted, do any two links share a path where diversity matters, can the backup carry the site's essential traffic, and does the contract length fit what you know about the site's future? A plan that answers all four is ready to take to the people who pay for it.

### Common mistakes

- Picking the fastest link when delay or reliability is the real need.
- Picking the cheapest link and leaving no backup for a site that cannot go offline.
- Copying one design to every branch without checking each site's needs.
- Ignoring contract terms, such as long lock-ins or high charges for early exit.
- Not recording the decision and its reasons, so the next engineer cannot tell what was accepted.

### Key ideas

- Compare total cost of ownership, not only the monthly fee.
- Performance means upload and download speed, delay, jitter and loss. Voice and video need low delay and jitter, and backups need throughput.
- Reliability combines the provider's SLA with your own redundant design.
- Start from what the site does and what an hour of downtime costs.
- Read the contract for length, upgrade cost and exit terms.
- Record the decision, the reasons and each accepted risk.

### Key terms

- **Total cost of ownership**: all costs of a service over its life, not only the monthly fee.
- **Jitter**: variation in packet delay, which harms voice and video.
- **Throughput**: the amount of data actually moved per second.
- **Accepted risk**: a known weakness that the owner has agreed to live with.
- **Contract term**: the length of time you commit to a service.
