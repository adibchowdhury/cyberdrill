# Module 51: WAN Technologies

A branch office is only useful if it can reach the applications and people at head office. The wide area network (WAN) is how it does that. Unlike a LAN, you do not own the cable: you rent a service from a provider, and its price, speed, delay and guarantees differ a lot from one link type to the next. This module covers the main WAN connection types, MPLS, broadband and cellular links, how to build in redundancy, and how to compare links on cost, performance and reliability. Figures and addresses are invented examples from documentation ranges. Real prices, speeds and contract terms vary by provider and country, so check with the providers before you decide.

## Lesson 1: WAN connection types

A WAN connects sites that are far apart, usually over a provider's network. The provider owns the cables and equipment between your sites and sells you a service with agreed terms.

### Key ideas
- **Dedicated (leased) line.** A point-to-point circuit reserved for one customer, such as an Ethernet private line. Bandwidth is fixed and the same in both directions. It is predictable and often has a guaranteed service level, but it is usually the most expensive option.
- **Shared provider services.** Many customers share the provider's network, but their traffic is kept separate. MPLS VPN and Ethernet services such as VPLS work this way.
- **Internet-based links.** Business broadband, cable, DSL, fibre to the premises and cellular reach the internet, and traffic to other sites is carried over it, often inside a VPN.
- **Symmetric and asymmetric.** A symmetric link has the same upload and download speed. Many consumer-grade broadband plans have much slower upload than download, which matters for backups and video calls leaving the site.
- **Service level agreement (SLA).** A written promise about availability, delay, loss or repair time. A business-grade service usually has one. A consumer service usually does not.
- **Demarcation point (demarc).** The place where the provider's responsibility ends and yours begins. Faults on the provider side are theirs to fix.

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

The `/30` between your router and the provider's router is a typical point-to-point link. When a circuit fails, check your interface first with `show interfaces GigabitEthernet0/0/0`, then ping the provider's address (here 203.0.113.1). If both work on your side, open a ticket with the provider and quote the circuit ID.

### Common mistakes
- Choosing a link on advertised speed alone and ignoring upload speed, delay and the SLA.
- Not recording circuit IDs and provider support numbers, which slows every fault call.
- Assuming "unlimited" or "up to" speeds are guaranteed. "Up to" is a ceiling, not a promise.
- Forgetting that some links are metered or capped, so heavy backups can cost extra.

### Key terms
- **WAN**: a network that connects sites over a long distance using a provider's services.
- **Leased line**: a dedicated point-to-point circuit rented from a provider.
- **SLA**: the provider's written commitment on availability and repair.
- **Demarcation point**: the boundary between provider equipment and customer equipment.
- **Symmetric link**: a link with equal upload and download speed.

## Lesson 2: MPLS

Multiprotocol Label Switching (MPLS) is a way for a provider to forward traffic across its own network using short labels instead of looking up the full destination address at every router. Businesses meet it mostly as an MPLS VPN service, where the provider joins all of a company's sites into one private network.

### Key ideas
- **Labels, not routing lookups.** A router at the edge of the provider network adds a label to an incoming packet. Routers inside the network forward on the label and swap it at each hop. The last router removes it.
- **Provider roles.** The customer edge (CE) router is yours. The provider edge (PE) router is theirs and connects to it. Provider (P) routers sit in the core and never see your routes.
- **Separate customers.** In an MPLS Layer 3 VPN, each customer gets its own virtual routing table on the PE router, so customers can even use the same private addresses without clashing.
- **Routing with the provider.** The CE and PE routers exchange routes, commonly with BGP, OSPF or static routes. The provider carries your routes between sites.
- **Traffic classes.** Providers can offer different treatment for voice, video and data, so important traffic is protected from bulk traffic. Quality of service is covered in a later module.
- **Not encrypted by default.** MPLS keeps customers separate, but it does not encrypt traffic. If the data is sensitive, encrypt it as well, for example with IPsec.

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

Here 10.20.0.0/16 and 10.30.0.0/16 are branch networks reached through the provider. In practice a routing protocol is usually better than static routes, because it removes the need to edit every router when a site is added. Check what the router has learned with `show ip route`. Troubleshooting inside the provider's cloud is theirs to do. You can only prove that your side works and that traffic stops somewhere beyond the PE.

### Common mistakes
- Treating MPLS as encrypted or as secure on its own.
- Overlapping your own site subnets, which breaks routing even though the provider keeps customers apart.
- Expecting to see the provider's internal hops in a traceroute. They are often hidden or show provider addresses.
- Ordering MPLS for every site without checking the cost against internet-based options.

### Key terms
- **MPLS**: forwarding traffic by label across a provider network.
- **CE router**: the customer edge router at your site.
- **PE router**: the provider edge router that your link connects to.
- **Label**: a short value used to forward a packet inside the MPLS network.
- **MPLS VPN**: a provider service that joins a customer's sites into one private network.

## Lesson 3: Broadband and cellular WAN

Internet-based links cost much less than private circuits and are quick to order. The trade-off is that the service is "best effort": the provider does not control the path your traffic takes across the internet.

### Key ideas
- **Broadband types.** Cable, DSL and fibre to the premises (FTTP) are common. Fibre is usually fastest and most stable. Cable and DSL are often asymmetric and may slow down when many neighbours are online.
- **Dedicated internet access (DIA).** A business-grade internet service with an agreed speed and an SLA, usually on fibre. It costs more than ordinary broadband.
- **LTE and 5G.** Cellular networks provide a link where no cable is available, or a backup when the cable fails. Speed and delay vary with signal strength, distance to the tower and how busy the cell is.
- **Fixed wireless and satellite.** These serve remote sites. Geostationary satellite adds noticeable delay. Low-orbit satellite services have lower delay, but speeds vary.
- **Carrier-grade NAT.** Many cellular and some broadband providers share one public address among many customers. That can block inbound connections, so a site that must accept connections from outside needs a public address, or its devices must connect out to a service.
- **Site-to-site VPN.** To join sites over the internet, build an encrypted tunnel between the routers or firewalls, often with IPsec. VPNs are covered in a later module.

### In practice
A common design uses fibre broadband as the main link and a cellular router as backup. Check the signal and the link before you rely on it:

```text
C:\> ping -n 20 198.51.100.1
C:\> tracert 198.51.100.1
```

Run these on a Windows test machine at the site. Many replies lost or large changes in reply time suggest an unstable link. On a router, the equivalent is `ping 198.51.100.1 repeat 100`. Measure at different times of day, because shared links often slow down in the evening. Also check the provider's data cap, since a cellular plan with a small cap can run out within days if it carries a full branch.

### Common mistakes
- Using consumer-grade broadband for a site that needs reliable voice or video.
- Trusting a single speed test as proof of quality. Delay, loss and jitter matter as much as speed.
- Using cellular as the main link without checking the data cap and signal at the actual site.
- Hosting a service at a branch behind carrier-grade NAT and wondering why no one can reach it.

### Key terms
- **Broadband**: a general term for always-on internet access over cable, DSL, fibre or wireless.
- **DIA**: dedicated internet access, a business internet service with an SLA.
- **LTE/5G**: cellular data technologies, used as a main or backup link.
- **Carrier-grade NAT**: provider-side address sharing that prevents inbound connections.
- **Best effort**: a service with no guarantee of speed, delay or delivery.

## Lesson 4: WAN redundancy

Redundancy means the site stays connected when one link fails. It costs extra, so the question is how much downtime the site can afford.

### Key ideas
- **Single point of failure.** One link, one router or one provider can take the whole site offline. Find these first.
- **Dual links.** Two links from different providers protect against a provider outage. Two links from the same provider may share the same street cable or the same upstream equipment, so one dig or one fault can break both. Ask providers about physically diverse routes.
- **Active/standby or active/active.** In active/standby, a backup link is used only when the main one fails. In active/active, both carry traffic, which uses what you pay for but needs care so one link can still carry everything if the other fails.
- **Failover detection.** The router must notice that the main path is down. A cable pulled out is easy to see. A fault further away leaves the interface up, so the router needs a check such as IP SLA tracking, or a routing protocol with fast timers.
- **Floating static route.** A backup route with a higher administrative distance sits unused until the main route disappears.
- **Equipment redundancy.** For important sites, use two routers with a first hop redundancy protocol, so a router fault does not stop the site.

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

The first default route is used while the probe succeeds. The second has an administrative distance of 200, so it is used only if the first is removed. Test it by unplugging or shutting the primary link, and confirm with `show ip route` that traffic moves. Then restore the link and check that traffic moves back. A backup that has never been tested is a guess.

### Common mistakes
- Buying two links and never testing failover.
- Choosing two providers that share the same underlying cable into the building.
- Sizing the backup link so small that the site is technically up but unusable.
- Detecting only a down interface, not a path that is broken further away.
- Forgetting that cellular backup may be behind carrier-grade NAT, so inbound services and some VPN types need extra planning.

### Key terms
- **Redundancy**: extra capacity or equipment that takes over when something fails.
- **Failover**: the switch from a failed path to a backup.
- **Floating static route**: a static route with a higher distance that serves only as a backup.
- **IP SLA**: a Cisco feature that sends probes and tracks whether a target responds.
- **Diverse path**: a route that does not share cables or equipment with another route.

## Lesson 5: Compare cost, performance and reliability

Choosing a WAN link means balancing three things against the needs of the site. There is rarely one best link, only the best fit for a given site and budget.

### Key ideas
- **Cost.** Compare the total monthly cost, not only the headline price: installation, equipment, taxes, overage fees and contract length. A cheap link that needs a second device or a long contract may cost more.
- **Performance.** Look at upload and download speed, delay, jitter and loss. Voice and video suffer from delay and jitter more than from low bandwidth. File transfers and backups depend more on throughput.
- **Reliability.** Look at the SLA, the provider's repair times, how the link is delivered (fibre, cable, wireless) and whether you can add a diverse backup.
- **Site needs.** Count the users, the applications they use (cloud services, voice, video, backups) and what an hour of downtime costs. A clinic or a shop that takes card payments needs stronger reliability than a small office that can work offline for a short time.
- **Typical fit.** Large or critical sites often get dedicated or business fibre with a backup. Medium sites often use DIA or business broadband with cellular backup. Small or remote sites often use broadband plus cellular, or cellular alone.
- **Plan for growth.** Contracts often last one to three years. Ask what upgrading the speed costs and how long it takes.

### In practice
A simple comparison table keeps the decision honest. These figures are invented and only show the method:

| Site | Needs | Main link | Backup | Why |
|---|---|---|---|---|
| Head office | 200 users, voice, cloud apps | Dedicated fibre, SLA | Second provider, diverse route | Critical, high traffic |
| Large branch | 40 users, voice | Business fibre (DIA) | Cellular | Voice needs low delay |
| Small shop | 5 users, card payments | Business broadband | Cellular | Payments need to stay up |
| Remote depot | 3 users, email | Cellular | None, accepted risk | No cable available, low need |

For each site, write down the accepted risk. If the depot is offline for a day, the owner should have agreed that is acceptable. Then check the plan: no site relies on a single link unless that risk was accepted, no two links share a path where diversity matters, and the backup can carry the site's essential traffic.

### Common mistakes
- Picking the fastest link when delay or reliability is the real need.
- Picking the cheapest link and leaving no backup for a site that cannot go offline.
- Copying one design to every branch without checking each site's needs.
- Ignoring contract terms, such as long lock-ins or high charges for early exit.
- Not recording the decision and its reasons, so the next engineer cannot tell what was accepted.

### Key terms
- **Total cost of ownership**: all costs of a service over its life, not only the monthly fee.
- **Jitter**: variation in packet delay, which harms voice and video.
- **Throughput**: the amount of data actually moved per second.
- **Accepted risk**: a known weakness that the owner has agreed to live with.
- **Contract term**: the length of time you commit to a service.
