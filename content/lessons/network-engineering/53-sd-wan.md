# Module 53: SD-WAN

A traditional WAN is configured one router at a time, and its paths are chosen by routing protocols that know nothing about applications. Software-defined WAN (SD-WAN) adds a central controller and a policy layer, so a company can describe what each application needs and let the edge devices pick the best available link. This module covers the problem SD-WAN solves, how its parts fit together, application-aware routing, overlays and underlays, how to move a network to it, and how to troubleshoot it. Vendors build SD-WAN differently and use different names for similar parts, so the terms here are general. Check your vendor's documentation for exact names and settings. Addresses are invented examples from private and documentation ranges.

## Lesson 1: What SD-WAN solves

A wide area network (WAN) is the set of links that joins an organisation's sites: head office, branches and data centres. Picture a company called Example Retail with a head office, a data centre and 40 shops. Every shop needs to reach the stock system in the data centre, the card payment service, and more and more often, cloud services such as email and video meetings. This lesson explains why the traditional way of building that WAN became expensive and slow, and what SD-WAN changes. By the end you should be able to explain the problem in plain words and say what SD-WAN does and does not fix.

### The traditional branch WAN

In the older design, each shop has one router and one private circuit, often MPLS, which you met in the module on provider networks. A provider sells you that circuit as a private path between your sites, with a service quality promise. All shops connect to the head office or data centre, and that central site is also where the company's internet connection and firewalls live. This is called a hub-and-spoke design: the hub is the central site and the spokes are the branches.

The design is predictable, and that was its strength. But it has three weaknesses. Private circuits cost far more per megabit than ordinary business broadband. They also take weeks to order and install, because a provider has to deliver them to each building. And every router is configured separately, usually by an engineer typing commands, so a change across 40 shops means 40 configurations, and mistakes creep in.

### Why cloud traffic made it worse

When the applications lived in the data centre, sending everything there made sense. Today a shop assistant may open a web-based email or join a video meeting, and that service lives on the internet, not in the data centre. In the old design the traffic follows a long route: from the shop over the private circuit to head office, through the central firewall, out to the internet, and back the same way. Sending traffic to a central site only so that it can leave for the internet is called **backhauling**.

Backhauling adds delay, because the packet travels a detour. It also loads the central links, which must carry every shop's internet traffic as well as the business traffic they were bought for. Upgrading those central links costs money, and the shops notice the slowness first, usually as a choppy video call.

### What SD-WAN changes

SD-WAN keeps the idea of a company-wide WAN but changes how it is built and run. Instead of one private circuit per site, each branch can have several links at once, for example business broadband, a second broadband line from a different provider and a cellular backup. These are the **transports**, the underlying links the SD-WAN device can use. A device at the branch builds encrypted tunnels over each of them, and software decides which tunnel each kind of traffic should use.

Three things follow from that design. First, a branch can send trusted cloud traffic straight to the internet, which is called **direct internet breakout** or local breakout, while business traffic still goes to the data centre. The detour disappears. Second, links that used to sit idle as backups can carry real traffic, so the company needs fewer expensive circuits. Third, the settings are written once, as a **policy** (a rule that says how traffic is to be handled), in a central system and sent to every site. Adding shop number 41 can be as simple as posting a pre-configured device and plugging it in.

The key difference from traditional routing is what triggers a change. A static route or a routing protocol reacts to a link being up or down. If the shop's main link is up but dropping 5% of packets, a traditional router keeps using it, and users suffer. SD-WAN devices measure how well each link is working and can move a video call to the cellular link while the main link is still technically up. The old design asked "is the link alive?"; SD-WAN asks "is the link good enough for this application?".

### What SD-WAN does not fix

SD-WAN is an architecture, not a single protocol, and each vendor implements it in its own way. It chooses among the links you have; it cannot make a bad link good. If a shop's only broadband line has constant faults, SD-WAN will show you the faults clearly, but the answer is a better circuit. A second link is what gives it something to choose between.

Breakout also changes security. In the old design, the central firewall inspected all shop traffic on its way out. When each shop sends traffic to the internet directly, each shop needs its own protection, such as a firewall built into the SD-WAN device or a cloud security service. Finally, the central controller becomes something the whole network depends on, so you must understand what happens when it cannot be reached. The next lesson covers that.

### In practice

Consider a shop with fibre broadband and a cellular link. Without SD-WAN, a static route sends everything over fibre and uses cellular only if fibre fails completely. With SD-WAN, a video call can move to cellular when fibre starts losing packets, even though fibre is still "up". When you meet an SD-WAN proposal at work, ask three questions. What problem is it meant to solve: cost, cloud access, speed of opening branches or visibility? Which links will each site have? And how will branch internet traffic be protected once it leaves locally?

### Common mistakes

- Believing SD-WAN replaces the need for good circuits.
- Sending all branch traffic to the internet without adding branch security controls.
- Describing SD-WAN as a single protocol. It is an architecture that vendors implement in their own ways.
- Ignoring the fact that the central controller becomes a service you depend on.

### Key ideas

- Traditional WANs send all branch traffic to a central site over costly private circuits, and each router is configured by hand.
- Cloud applications make that backhauling slow and expensive.
- SD-WAN uses several links per site, builds tunnels over them, and picks paths by policy written centrally.
- It reacts to link quality, not only to a link being up or down.
- It does not repair weak circuits, and local breakout needs local security.

### Key terms

- **SD-WAN**: a WAN managed from a central controller that chooses paths using policy.
- **Direct internet breakout**: sending internet-bound branch traffic out locally instead of through head office.
- **Transport**: any underlying link an SD-WAN device can use, such as broadband or MPLS.
- **Policy**: a rule that says how traffic is to be handled.
- **Backhauling**: carrying branch internet traffic to a central site before sending it out.

## Lesson 2: SD-WAN architecture

Lesson 1 described what SD-WAN does for Example Retail. This lesson looks inside it. Almost every SD-WAN product follows one plan: separate the devices that move traffic from the system that decides how traffic should move. Knowing the parts and what each one does lets you read any vendor's documentation, because the names change but the roles do not. By the end you should be able to name the main parts, explain how a new branch comes online, and say what happens if the central system disappears.

### Three jobs, three layers

Networking people describe the work of a network device in "planes". The **data plane** is the part that forwards packets: it takes a packet in and sends it out of the right interface. The **control plane** is the part that works out where packets should go, by exchanging routing information with other devices. The **management plane** is how administrators configure the device and see its status.

In a traditional router all three live inside one box, which is why you configure each box by hand. SD-WAN pulls them apart. The edge devices at the sites keep the data plane. Control and management move to central systems. Vendors give these systems their own names, and some combine them into a single service, so look for the roles rather than the labels.

### The edge device

An **edge device** is the SD-WAN router or appliance at each site. It is the box that the shop's internet and cellular lines plug into. It can also be a virtual machine running in a cloud network, so that cloud workloads join the same overlay. The edge device terminates the links, builds the encrypted tunnels to other sites, applies the policy, and forwards the traffic. If you imagine the whole system as a road network, the edge devices are the junctions where vehicles are directed.

### The controller and the control plane

The **controller** is the central system where administrators define templates and policies and see how every site is doing. In most products it is a cloud service run by the vendor or a set of servers you host yourself. The control plane part distributes information between the edge devices, such as which site owns which subnet and the keys needed to encrypt traffic. Edge devices normally open secure sessions to this central system, so a branch does not need to be configured with details of every other branch. Those sessions are called control connections.

This is a big change from older VPN designs, where adding a site meant touching the configuration of many other sites. In SD-WAN, a new site tells the control plane what subnets it owns, and the control plane tells the others.

### How a new branch comes online

Imagine the 41st shop opens. The administrator adds the site in the controller, picks a **template**, which is a reusable configuration pattern for a type of site, such as "small shop with broadband and cellular", and assigns the new device to it. The device is sent to the shop already knowing a single public address or name to call. When someone at the shop powers it on and plugs in a link that gives it an internet address, the device contacts that known service and proves its identity, usually with a certificate or a serial number the vendor already recorded. The service then points it to the controller, which sends the device its full configuration. This is called **zero-touch provisioning**: nobody types commands at the shop.

Notice what this needs. The device must get an IP address from the provider, resolve a name through DNS, reach the internet, and have a reasonably correct clock, because certificate checks depend on time. These plain basics are the usual reason a new site fails to come up.

### Templates keep sites consistent

Without templates, each site becomes a special case, and special cases are hard to troubleshoot at 2 a.m. A template describes the standard shop: its links, its local network ranges, its security settings and which application policy applies. You apply it to many sites and change only the values that differ, such as the shop's subnet. Changes made to the template reach all sites that use it. This is the practical value of "write the policy once".

The flip side is that the controller is the source of truth. If an engineer logs in to a device and changes something by hand, the controller may overwrite it at the next push, or the device may drift away from its template. Change things in the controller.

### When the controller is unreachable

Because traffic forwarding stays in the edge devices, an unreachable controller does not usually stop the network. In most products, edge devices keep forwarding with their last known settings and tunnels. What you lose is the ability to push changes, onboard new sites and sometimes to learn about new routes. How long devices carry on, and what exactly degrades, differs by product, so read the documentation and test it. Plan for it as you would plan for any other important service being down.

### In practice

An administrator's work happens in the controller, not on each router. Typical steps are to add a site, attach a template, and assign the device. On the device itself you still verify the result with local commands, which vary by vendor. What stays the same is the method: check the device has contacted the controller, check its tunnels are up, then check the policy applied. If a new branch does not come up, test the basics first, such as whether its internet link has an address and can reach the controller's public name:

```text
ping controller.example.com
```

The name `controller.example.com` is a placeholder. `ping` sends small test packets to a name or address and reports whether replies come back and how long they take. If the name does not resolve, DNS is the first suspect. If it resolves but gets no reply, check the link and any firewall in the path, although some networks block ping, so a silent reply is a clue and not proof. A device that cannot resolve or reach the controller cannot be onboarded, whatever the template says.

### Common mistakes

- Making manual changes on a device that the controller then overwrites.
- Skipping a design for templates and creating a unique setup for each site.
- Forgetting that onboarding needs working DNS, time and internet access at the new site.
- Not planning what happens if the controller is unreachable.

### Key ideas

- SD-WAN separates forwarding (edge devices) from decision-making and management (central systems).
- Edge devices hold the data plane and build the tunnels.
- The controller and control plane hold policy, share routes and keys, and show status.
- Zero-touch provisioning lets a device configure itself after it contacts a known service.
- Templates keep sites uniform; the controller, not the device, is where changes are made.
- Edge devices normally keep forwarding if the controller is unreachable, but changes cannot be pushed.

### Key terms

- **Edge device**: the SD-WAN router or appliance at a site.
- **Controller**: the central system that holds policy and pushes it to devices.
- **Control plane**: the part that shares routes and keys between devices.
- **Zero-touch provisioning**: a device configuring itself from the controller after it connects.
- **Template**: a reusable configuration pattern for a type of site.

## Lesson 3: Application-aware routing

Routing protocols such as OSPF and BGP choose a path by looking at the destination address and a metric such as cost or hop count. They do not know whether a packet belongs to a phone call or to a nightly backup. Application-aware routing adds that knowledge: it chooses a path for each application, using what the application needs and how each link is performing right now. In this lesson you learn how a device recognises an application, how it measures a path, how it decides, and why the settings need tuning. We keep following Example Retail's shop, which has fibre broadband, a second broadband line and a cellular link.

### Recognising the application

Before a device can treat a video call differently from a backup, it must tell them apart. It does this in several ways, often together. The simplest is to match the **port** and address: web traffic uses TCP port 443, and a company's backup server has a known address. A device can also match the DNS name that the traffic was looked up under, or use a built-in library of signatures that recognise well-known applications by looking deeper into the traffic. Deeper inspection is harder as more traffic is encrypted, because the device can see less. This is why products combine methods, and why a new or unusual application may be classified wrongly and fall into the default policy.

### Measuring the paths

Knowing what the traffic needs is only half the job; the device must also know how each path is doing. For this it sends small test packets, called **probes**, through every tunnel at a regular interval and records three values. **Delay**, or latency, is how long a packet takes to cross the path. **Loss** is the share of packets that never arrive. **Jitter** is the variation in delay from one packet to the next. Jitter matters because a voice call needs packets to arrive evenly spaced: if the gaps vary a lot, the sound stutters even when the average delay is low. The real-time transport protocol standard, RFC 3550, defines jitter as a statistical estimate of the variation in packet arrival times, and SD-WAN products calculate something similar.

The device keeps a short history of these measurements for each tunnel, so one lost probe does not trigger a change. Probes use bandwidth, a small amount on a normal link, but worth remembering on a small or metered cellular plan. Also note that probes measure the tunnel, not the application: a path can look perfect while the application's own server is slow, so a good measurement does not prove the application is healthy.

### Matching needs to paths

Now the two halves meet. A policy states, for each application or group of applications, what the path must achieve and which links are preferred. The thresholds are limits such as "delay under 150 ms and loss under 1%". Voice and video suffer from delay, jitter and loss, so their policy asks for a link that meets tight limits. Backups need a lot of bandwidth but tolerate delay, so their policy might simply say to use the cheapest link. Cloud office applications may be sent out through the local internet link because that is the shortest way to them.

When the preferred link stops meeting the thresholds, the device moves the application to another link that does, often within seconds. When the first link recovers, traffic may move back, depending on settings. The decision is usually made per **flow**, meaning per connection, and not per packet. Spreading one conversation's packets across two links would deliver them out of order, since the links have different delays.

{{visual:sdwan-failover}}

Follow the diagram from a healthy link to a degraded one: the application stays on its path until the measurements cross the threshold, and then it moves.

### Thresholds need tuning

The numbers in a policy are not magic. If you set the limits too tight, ordinary small variations push traffic back and forth between links all day, which can itself disturb calls, and the links never settle. If you set them too loose, a poor path keeps carrying traffic that it should not. Good starting values come from the application's vendor guidance and from the baseline you measure on your own links, and then you adjust them with real observation.

### In practice

A policy in plain words might read:

| Application | Preferred link | Needs | If it fails |
|---|---|---|---|
| Voice and video | MPLS or fibre | Delay under 150 ms, loss under 1% | Best remaining link |
| Cloud office apps | Local internet breakout | Low delay | Head office path |
| Backups | Cheapest link | High bandwidth | Any link |

The numbers are examples. Real thresholds depend on the application and its vendor's guidance. After applying a policy, test it by adding delay or loss to one link in a lab, and watch the traffic move. A policy that has not been tested under fault is a guess. In production, check from time to time which policy a given application actually matched; the application list in the controller usually shows this.

### Common mistakes

- Copying thresholds without testing them on the real links.
- Treating every application as equally important.
- Forgetting that probes use bandwidth, which matters on small or metered links.
- Assuming encrypted traffic is always classified correctly.

### Key ideas

- Application-aware routing chooses paths using the application's needs and the live quality of each link.
- Devices identify applications by ports, addresses, names and signatures.
- Probes measure delay, loss and jitter on every tunnel.
- A policy links applications to preferred links and thresholds, and the device moves traffic when a link fails them.
- Decisions are per flow, and thresholds need testing and tuning.

### Key terms

- **Application-aware routing**: choosing a path using the application and current link quality.
- **Probe**: a small test packet used to measure a path.
- **Jitter**: variation in delay between packets.
- **Threshold**: the limit a path must meet to be used for a given application.
- **Flow**: the packets of a single connection between two endpoints.

## Lesson 4: Overlays and underlays

When people first meet SD-WAN they find that the same traffic seems to have two sets of addresses and two kinds of "network". That is because SD-WAN builds a virtual network, the overlay, on top of the real links, the underlay. Understanding the two layers is the single most useful idea for designing and troubleshooting SD-WAN, because every fault belongs to one of them. This lesson explains both layers with one example, shows how a packet moves between them, and covers topology, segmentation, packet size and address translation.

### The underlay: the real links

The **underlay** is the actual transport: internet broadband, MPLS, cellular. It knows nothing about your company's private networks. The provider delivers packets between public or provider-assigned addresses. In our example the shop's edge device has address 192.0.2.10 on broadband and 198.51.100.10 on the second link, and the head office device has public addresses of its own. (These are documentation addresses reserved for examples; real ones will differ.) The underlay's only job is to get a packet from one of these addresses to another.

### The overlay: your private network

The **overlay** is a set of tunnels between edge devices, and the private network that runs inside them. A **tunnel** is a way of carrying one packet inside another. In SD-WAN the tunnels are usually encrypted, commonly with IPsec, the standard suite for protecting IP traffic described in RFC 4301, or a similar protocol. The shop's LAN is 10.20.0.0/24, and the head office LAN is 10.10.0.0/24. Those private addresses exist only inside the overlay; the internet does not route them.

Follow a single packet. A shop PC at 10.20.0.15 sends a packet to the stock server at 10.10.0.50. The edge device looks up its overlay routes and finds that 10.10.0.0/24 is reachable through the head office device. It encrypts the original packet, wraps it in a new packet addressed from 192.0.2.10 to the head office device's public address, and sends it over whichever link the policy has chosen. The internet carries only the outer packet. At the far end, the head office device removes the wrapper, decrypts, and delivers the inner packet to 10.10.0.50.

### One overlay, many underlays

Each edge device builds tunnels over each of its links. The overlay stays the same if one underlay link fails, because the traffic simply moves to another tunnel, while the private addresses do not change. This is why a cellular failover can be invisible to the shop's staff. It also explains the application-aware routing of the previous lesson: the policy is choosing between tunnels, and each tunnel rides a different underlay. The one thing that does change is the speed: cellular is usually slower and more expensive per gigabyte than fibre, so a good policy keeps only the important traffic on it during a failure and holds back bulk transfers.

### Topology: who connects to whom

In **hub-and-spoke**, every branch builds tunnels only to a central site, and branch-to-branch traffic passes through the hub. It is simple and uses few tunnels. In a **full mesh**, every site has a tunnel to every other site. It gives the shortest paths, but the number of tunnels grows quickly: 40 sites need 780 pairs of sites, and each pair may have a tunnel per link. Many SD-WAN products offer a middle path in which branches build a direct tunnel to another branch only when traffic between them appears. Whichever you choose, check the device limits for the number of tunnels.

### Segmentation

Companies often need separate networks, for example one for staff, one for card payments and one for guests. SD-WAN lets these run across the same overlay as separate virtual networks, each with its own routing, so that guest traffic can never reach the payment network. You may recognise this from the earlier module on VRFs, which does the same job on a single router. Segments must match at both ends, which is a common source of missing routes: if the shop's card terminals are in the payment segment, the head office device must also carry that segment, or the shop's routes never appear there. Plan segments before you build templates, because adding one later touches every site.

### Packet size and MTU

Wrapping a packet in a tunnel adds headers, which makes it bigger. Every link has a **maximum transmission unit (MTU)**, the largest packet it carries in one piece, commonly 1,500 bytes on Ethernet. If a full-size inner packet gets 50 or more extra bytes of tunnel overhead, it no longer fits. The packet is either split into fragments, which costs performance, or dropped. When the dropped packets do not trigger a clear error message back to the sender, connections can hang: small packets such as a login work, while a large download stalls. RFC 4821 describes this "black hole" problem. The usual fix is to lower the MTU, or the TCP **maximum segment size (MSS)**, on the tunnel so that packets fit after wrapping.

### Crossing NAT

Edge devices often sit behind a router that does NAT, which rewrites addresses, as you learned in the earlier NAT module. Plain IPsec ESP packets do not carry ports, so NAT struggles with them. The standard answer, defined in RFC 3948, is to wrap ESP in UDP, using port 4500. SD-WAN products generally build their tunnels this way or use their own UDP-based tunnels, so they work through NAT. Make sure firewalls in front of the device allow the UDP ports your vendor documents.

### In practice

When troubleshooting, ask which layer is broken. If a tunnel is down, check the underlay first: can the two devices reach each other's addresses?

```text
ping 198.51.100.20
traceroute 198.51.100.20
```

`ping` shows whether the far device's public address answers. `traceroute` lists each router on the way and shows where packets stop. If the underlay is fine but the tunnel stays down, look at the tunnel settings, the keys, the clock and any firewall blocking the UDP ports. If the tunnel is up but one application fails, look at policy, MTU and the overlay routes. To test packet size, a ping with the "do not fragment" option and a chosen size shows what fits. On Windows the option is `ping -f -l 1400 10.10.0.50` and on Linux it is `ping -M do -s 1400 10.10.0.50`; the number is the data size in bytes, not counting the headers.

### Common mistakes

- Troubleshooting the overlay when the underlay link is the problem.
- Ignoring MTU and then being puzzled by slow web pages or stuck transfers.
- Using overlapping site subnets, which breaks routing between sites.
- Allowing a full mesh at large scale without checking the device limits.

### Key ideas

- The underlay is the real transport; the overlay is the encrypted tunnels and private network built on it.
- A packet is encrypted and wrapped by the edge device, carried across the underlay, then unwrapped at the far end.
- One overlay runs over many underlays, so failover does not change private addresses.
- Hub-and-spoke is simple, full mesh is direct but grows quickly, and on-demand tunnels sit between them.
- Segments keep groups of traffic separate over one overlay.
- Tunnel headers reduce the usable packet size, and UDP encapsulation lets tunnels cross NAT.

### Key terms

- **Underlay**: the physical or provider links that carry the traffic.
- **Overlay**: the virtual network of tunnels built on top of the underlay.
- **Tunnel**: an encrypted path between two edge devices.
- **Segmentation**: keeping groups of traffic separate on a shared network.
- **MTU**: the largest packet a link carries without fragmenting.

## Lesson 5: Migrate to SD-WAN

Buying SD-WAN equipment is the easy part. Moving a working WAN, with live shops, tills and phone calls, onto a new design is a project, and it goes wrong when it is rushed. This lesson follows the steps of a careful migration for Example Retail's 40 shops and head office: why you start with a reason, how you survey and design, how you pilot and cut over, and how you keep a way back. By the end you should be able to outline a staged plan and a success test for each site.

### Start with the reason

An SD-WAN project needs a reason that can be measured. Typical reasons are lower circuit cost, better cloud application performance, faster opening of new branches, or better visibility. Each shapes the design. If the aim is to cut cost, the project must end with circuits being cancelled, so the contracts matter. If the aim is better cloud access, local breakout and its security matter most. A written reason also gives you the test of success at the end; without it, people judge the result by feeling.

### Survey what exists

You cannot change what you have not listed. Collect, for every site, the links and their speeds, the provider and the contract end date, the router model, the local address range, the security devices, and the applications used. Look for **overlapping subnets**: if two shops both use 10.20.0.0/24, routing between them breaks inside an overlay, and one must be renumbered before migration. Also find applications tied to a fixed path, such as a payment terminal that the card provider only accepts from a known address. These are the ones that bite later.

Take baseline measurements before you change anything: delay, loss and the busiest-hour usage on each link, and a sample of user complaints. You will compare the new network against them.

### Design before you buy

Decide the building blocks on paper. Which templates do you need: perhaps small shop, large shop, head office? What application policies, and what thresholds? How does each branch reach the internet, and what protects it there? Which topology will you use, and does the hardware handle that many tunnels and the traffic volume? Where does the controller live, and what happens when it is unreachable? Answering these first prevents the common outcome in which each site ends up configured differently.

### Pilot, including a hard site

A **pilot** is a small first deployment that tests the design under real conditions. Pick a few sites, including head office or a data centre, one simple shop and at least one hard site, perhaps with poor local broadband or an unusual application. Convert them, measure the same things you measured in the baseline, and fix design faults while only a few sites are affected. Practise failover by unplugging the main link on purpose, at a quiet time, and watch the traffic move.

### Run both networks side by side

SD-WAN edge devices can usually connect to the existing MPLS network while new internet links are added, so a site can move in stages. A common order is: install the device and connect it alongside the existing router, bring up the overlay and test it, move traffic over at an agreed time, and keep the old path available. The moment a site's traffic moves to the new network is the **cutover**. Choose a quiet time, such as early morning for a shop, and have someone available at the site or on the phone.

### Plan security and the exit

Local breakout changes the security model, as lesson 1 said. Decide how each branch is protected before a branch sends traffic directly out, whether with the firewall features of the SD-WAN device or a cloud security service, and how those controls are managed and logged. Then plan the exit from the old circuits: when contracts end, what notice is required, and which sites need the old circuit for a while longer. Cancelling too early is a risk; cancelling too late wastes the saving.

### Keep a rollback and train people

A **rollback** is returning to the previous working setup. Keep the old router configuration saved and the old link live until the new site has run well for an agreed period. Do not retire the old configuration on the day of cutover; write down who decides to roll back, and what result during the first hours would trigger it, such as failed card payments or a voice call quality complaint. Also prepare the support team. If the help desk cannot see which link an application is using, or does not know how to read tunnel statistics, the first fault will take hours. A short training session and a one-page troubleshooting guide are cheap compared with that.

### In practice

A staged plan for a 12-branch company could look like this:

1. Weeks 1 to 2: audit sites, links and applications, and choose a vendor.
2. Weeks 3 to 4: build the controller, templates and policies in a lab.
3. Weeks 5 to 6: convert two branches and the head office, keeping their MPLS links.
4. Weeks 7 to 12: convert the rest, a few each week, checking each before the next.
5. After agreed stable operation: reduce or cancel circuits that are no longer needed.

Write a simple success test for each site, for example "voice calls clear, cloud apps load, failover tested by unplugging the main link". A site is only done when the test passes, and the results go into the project record next to the baseline.

### Common mistakes

- Changing all sites at once.
- Removing the old circuit before the new one has been proven.
- Leaving out security for local breakout.
- Skipping staff training, so the support team cannot troubleshoot the new system.
- Judging success by feeling instead of measurements taken before and after.

### Key ideas

- Begin with a measurable reason; it drives design and defines success.
- Survey sites, links, contracts, addresses and applications, and record a baseline.
- Design templates, policies, security and topology before buying.
- Pilot a few sites including a hard one, then migrate in small batches, with the old network available.
- Plan security for local breakout, the exit from old circuits, rollback and training.

### Key terms

- **Pilot**: a small first deployment used to test a design.
- **Rollback**: returning to the previous working setup.
- **Cutover**: the moment a site moves from the old network to the new one.
- **Local breakout**: sending internet-bound traffic out at the branch.
- **Success criteria**: the measurable results that show a change worked.

## Lesson 6: SD-WAN troubleshooting

When an SD-WAN site misbehaves, the cause can sit in the underlay, the overlay, the controller, a policy or the application itself. Because the system has layers, the quickest way to fix a fault is to work through them in order and not to guess. This lesson gives you that order, explains what each check tells you, and ends with a worked case. Commands differ by vendor, so this lesson names the checks and not one product's syntax; use your vendor's documentation to find the matching screen or command.

### Start from the symptom

Different complaints point to different layers. "The site is down" suggests links or tunnels. "Voice is choppy" suggests path quality. "One application is slow" suggests policy, classification or packet size. Before opening any tool, write down who is affected (one user, one site, all sites), which application, since when, and what changed recently. Scope is the most useful single fact: one site points to a local cause such as its circuit, while all sites point to the controller, a policy push or the head office. Two sites on the same provider failing together points at the provider, and a fault limited to one application at every site points at policy or at the application's own service, not at any one circuit.

### Check the underlay first

An overlay cannot work over a broken underlay, so start at the bottom. Is each physical link up? Does the edge device have an IP address, a default route and DNS from the provider? Can it ping the controller and the far edge's public address? Use ping for reachability and traceroute to see where packets stop, as in lesson 4. If loss starts at the provider's first router, the circuit is the problem and no SD-WAN setting will fix it. Open a provider ticket and attach the measurements.

### Check the control connections

Edge devices keep secure connections to the controller. If they are down, the edge keeps forwarding with its last configuration in most products, but it cannot receive new policy or routes, so the site may look healthy yet drift from the rest. Typical causes are a wrong clock, an expired or untrusted certificate, a firewall blocking the controller's ports, or DNS failing to resolve the controller's name. Clock and certificate errors are common after a device has been in a box for months.

### Check the tunnels and routing

Look at each tunnel's state and its measured loss, delay and jitter. A tunnel that goes up and down repeatedly, called **flapping**, usually points to an unstable provider link or a firewall that times out connections. Then check overlay routes: do you see the remote subnets? Missing routes come from a routing filter, a subnet that overlaps with another site, or a segment mismatch in which the site belongs to a different virtual network at one end. Compare a working site with the broken one: if the same route appears at the working site, the difference between the two sites' templates is usually the answer.

### Check policy, thresholds and MTU

If an application takes an unexpected path, find which policy matched it. Traffic that is classified wrongly, for example because it is encrypted or new, falls into the default policy, which may send it somewhere you did not intend. Then check the thresholds. Limits set too tight make traffic switch links constantly; limits set too loose leave it on a poor path. Finally, suspect packet size if small packets work but large transfers stall, as lesson 4 explained: lower the tunnel MTU or MSS and test again.

### Change one thing at a time

Under pressure it is tempting to change policy, reboot a device and call the provider all at once. If the fault then goes away, nobody knows why, and if it gets worse, nobody knows which change did it. Make one change, observe, and note the result. Do not skip the least glamorous check either: ask whether anything changed. A policy push, a template edit, a provider maintenance window or a new device in the building explains a large share of faults, and the controller's audit log or change record often shows it in seconds. Keep records of what you saw with times: screenshots or exports of tunnel statistics. The provider and the vendor will ask for them, and you can compare them with the **baseline**, the normal measurements recorded while the network was healthy. Without a baseline, "4% loss" has nothing to be compared with.

### In practice

A shop reports that video calls are choppy, but email and web pages are fine. A sensible order:

1. Confirm the scope: is it one branch or all branches? One branch suggests a local cause.
2. Open the controller's view of that branch. Both its links show as up, but the internet link shows 4% loss and high jitter.
3. Run a ping and a traceroute from the edge out of that link. Loss starts at the provider's first hop, so the cause is the circuit and not the SD-WAN design.
4. Check the voice and video policy. It lists both links, and the 4% loss is above its threshold, so traffic should already be on the second link. If it is not, the policy is not matching the traffic. Find out why.
5. Open a provider ticket with the measurements, and note that traffic is moving to the other link in the meantime.

Notice that step 3 saved a long investigation of policy: the evidence showed the fault was below the SD-WAN layer.

### Common mistakes

- Changing policy before finding out whether the link itself is unhealthy.
- Blaming the overlay when the underlay circuit has loss.
- Ignoring the clock and certificates when an edge cannot reach the controller.
- Making several changes at once, so nobody knows which one fixed the problem.
- Not recording the baseline, so there is nothing to compare current loss and delay against.

### Key ideas

- Work through the layers in order: scope, underlay, control connections, tunnels and routes, policy and thresholds, MTU.
- Scope tells you whether the fault is local or central.
- A healthy-looking overlay can hide a failing underlay circuit.
- Clock, certificate, DNS and firewall problems are common reasons an edge cannot reach its controller.
- Change one thing at a time and keep time-stamped evidence and a baseline.

### Key terms

- **Control connection**: the secure session between an edge device and the controller.
- **Path quality**: the measured loss, delay and jitter of a tunnel.
- **Threshold**: the quality limit that makes a policy move traffic to another path.
- **Baseline**: normal measurements recorded while the network is healthy.
- **Flapping**: a tunnel or link that keeps going up and down.
