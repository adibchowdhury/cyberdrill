# Module 53: SD-WAN

A traditional WAN is configured one router at a time, and its paths are chosen by routing protocols that know nothing about applications. Software-defined WAN (SD-WAN) adds a central controller and a policy layer, so a company can describe what each application needs and let the edge devices pick the best available link. This module covers the problem SD-WAN solves, how its parts fit together, application-aware routing, overlays and underlays, and how to move a network to it. Vendors build SD-WAN differently and use different names for similar parts, so the terms here are general. Check your vendor's documentation for exact names and settings. Addresses are invented examples from private and documentation ranges.

## Lesson 1: What SD-WAN solves

SD-WAN grew out of two pressures: branches that need to reach cloud applications directly, and the high cost and slow delivery of private circuits.

### Key ideas
- **The old model.** Each branch has a router that sends all traffic over a private link to head office. Traffic for cloud services goes to the head office first and then out to the internet. This adds delay and loads the central links.
- **Direct internet breakout.** SD-WAN lets a branch send trusted cloud traffic straight to the internet while other traffic still goes to head office or the data center.
- **Use cheap links well.** Instead of leaving a backup link idle, SD-WAN can use several links at once, such as business broadband and cellular next to MPLS, and move traffic between them based on how each link is performing.
- **Central management.** Policies are written once and pushed to every site. Adding a branch can be as simple as connecting a pre-configured device that downloads its settings.
- **Visibility.** The controller shows which applications use which links and how each link performs.
- **What it does not fix.** SD-WAN does not make a poor link good. It chooses among the links you have, so it still depends on sensible underlying circuits.

### In practice
A simple example: a branch has fibre broadband and a cellular link. Without SD-WAN, a static route sends everything over fibre and uses cellular only if fibre fails completely. With SD-WAN, a video call can move to cellular when fibre starts losing packets, even though fibre is still "up". This is the key difference: traditional routing reacts to a link being up or down, while SD-WAN reacts to how well the link is working.

### Common mistakes
- Believing SD-WAN replaces the need for good circuits.
- Sending all branch traffic to the internet without adding branch security controls.
- Describing SD-WAN as a single protocol. It is an architecture that vendors implement in their own ways.
- Ignoring the fact that the central controller becomes a service you depend on.

### Key terms
- **SD-WAN**: a WAN managed from a central controller that chooses paths using policy.
- **Direct internet breakout**: sending internet-bound branch traffic out locally instead of through head office.
- **Transport**: any underlying link an SD-WAN device can use, such as broadband or MPLS.
- **Policy**: a rule that says how traffic is to be handled.
- **Backhauling**: carrying branch internet traffic to a central site before sending it out.

## Lesson 2: SD-WAN architecture

Most SD-WAN products share the same plan: separate the devices that move traffic from the system that decides how.

### Key ideas
- **Edge devices.** A router or appliance at each site, sometimes a virtual machine in a cloud. It terminates the links, builds tunnels and forwards traffic.
- **Controller (management plane).** The central system where administrators define templates and policies, and see status. It is usually a cloud service or a set of servers.
- **Control plane.** The part that distributes routes and keys between edge devices. Edge devices usually connect to it over secure sessions and do not need to be configured with every other site.
- **Orchestration and onboarding.** A new device contacts a known service, proves its identity, and receives its configuration. This is often called zero-touch provisioning.
- **Templates.** A template describes a type of site, for example "small branch with two links". Applying it to many sites keeps them consistent.
- **Data plane keeps working.** If the controller is unreachable, edge devices normally keep forwarding with their last known settings, though new changes cannot be pushed. Check how your product behaves.

### In practice
An administrator's work happens in the controller, not on each router. Typical steps are to add a site, attach a template, and assign the device. On the device itself you still verify the result with local commands, which vary by vendor. What stays the same is the method: check the device has contacted the controller, check its tunnels are up, then check the policy applied. If a new branch does not come up, test the basics first, such as whether its internet link has an address and can reach the controller's public name:

```text
ping controller.example.com
```

The name `controller.example.com` is a placeholder. A device that cannot resolve or reach the controller cannot be onboarded, whatever the template says.

### Common mistakes
- Making manual changes on a device that the controller then overwrites.
- Skipping a design for templates and creating a unique setup for each site.
- Forgetting that onboarding needs working DNS, time and internet access at the new site.
- Not planning what happens if the controller is unreachable.

### Key terms
- **Edge device**: the SD-WAN router or appliance at a site.
- **Controller**: the central system that holds policy and pushes it to devices.
- **Control plane**: the part that shares routes and keys between devices.
- **Zero-touch provisioning**: a device configuring itself from the controller after it connects.
- **Template**: a reusable configuration pattern for a type of site.

## Lesson 3: Application-aware routing

Application-aware routing means choosing a path for each application, using what the application needs and how each link is performing right now.

{{visual:sdwan-failover}}

### Key ideas
- **Identify the application.** The device recognises traffic by ports, addresses, names or deeper inspection. Encrypted traffic makes identification harder, so products often use a mix of methods.
- **Measure the paths.** Edge devices send small probes through each tunnel and measure delay, jitter and loss. They compare the results with the thresholds the policy sets.
- **Match needs to paths.** Voice might need delay under a set limit and low jitter. Backups need a lot of bandwidth but tolerate delay. A policy can say "use the best-performing link for voice, and the cheapest link for backups".
- **Fail over on quality.** If a link no longer meets the thresholds, the device moves the application to a link that does, often within seconds.
- **Per-flow decisions.** The choice is usually made per connection, not per packet, so a single conversation does not arrive out of order across two links.
- **Thresholds need tuning.** Thresholds set too tight cause constant switching. Thresholds set too loose let poor calls continue.

### In practice
A policy in plain words might read:

| Application | Preferred link | Needs | If it fails |
|---|---|---|---|
| Voice and video | MPLS or fibre | Delay under 150 ms, loss under 1% | Best remaining link |
| Cloud office apps | Local internet breakout | Low delay | Head office path |
| Backups | Cheapest link | High bandwidth | Any link |

The numbers are examples. Real thresholds depend on the application and its vendor's guidance. After applying a policy, test it by adding delay or loss to one link in a lab, and watch the traffic move. A policy that has not been tested under fault is a guess.

### Common mistakes
- Copying thresholds without testing them on the real links.
- Treating every application as equally important.
- Forgetting that probes use bandwidth, which matters on small or metered links.
- Assuming encrypted traffic is always classified correctly.

### Key terms
- **Application-aware routing**: choosing a path using the application and current link quality.
- **Probe**: a small test packet used to measure a path.
- **Jitter**: variation in delay between packets.
- **Threshold**: the limit a path must meet to be used for a given application.
- **Flow**: the packets of a single connection between two endpoints.

## Lesson 4: Overlays and underlays

SD-WAN works by building a virtual network, the overlay, on top of the real links, the underlay.

### Key ideas
- **Underlay.** The actual transports: internet broadband, MPLS, cellular. They carry packets between the public or provider addresses of the edge devices.
- **Overlay.** A set of encrypted tunnels between edge devices, typically using IPsec or a similar tunnel. Your private site addresses travel inside these tunnels.
- **One overlay, many underlays.** Each edge device builds tunnels over each of its links. The overlay stays the same if one underlay link fails, because traffic moves to another tunnel.
- **Topology.** A full mesh joins every site to every other site. A hub-and-spoke design sends branch traffic through a central site. Many products can build tunnels between branches only when they are needed.
- **Segmentation.** Separate virtual networks, such as one for staff and one for guests, can run across the same overlay.
- **Overhead and MTU.** Tunnel headers add bytes to each packet. If the maximum transmission unit (MTU) is not adjusted, large packets can be dropped or fragmented, and some applications seem slow or hang.
- **NAT.** Edge devices are often behind NAT. Tunnels must be able to cross it, which SD-WAN products normally handle with UDP-based tunnels.

### In practice
Think of two layers. In the underlay, the branch device has address 192.0.2.10 on broadband and 198.51.100.10 on MPLS. In the overlay, the branch LAN is 10.20.0.0/24 and the head office LAN is 10.10.0.0/24. A packet from a branch PC to the head office is encrypted by the edge device, wrapped in a packet addressed to the head office device's public address, and sent over whichever link policy chooses. When troubleshooting, ask which layer is broken. If a tunnel is down, check the underlay first: can the two devices reach each other's addresses? If the tunnel is up but one application fails, look at policy, MTU and the overlay routes.

### Common mistakes
- Troubleshooting the overlay when the underlay link is the problem.
- Ignoring MTU and then being puzzled by slow web pages or stuck transfers.
- Using overlapping site subnets, which breaks routing between sites.
- Allowing a full mesh at large scale without checking the device limits.

### Key terms
- **Underlay**: the physical or provider links that carry the traffic.
- **Overlay**: the virtual network of tunnels built on top of the underlay.
- **Tunnel**: an encrypted path between two edge devices.
- **Segmentation**: keeping groups of traffic separate on a shared network.
- **MTU**: the largest packet a link carries without fragmenting.

## Lesson 5: Migrate to SD-WAN

Moving a working WAN to SD-WAN is a project, and it should be done site by site with a way back.

### Key ideas
- **Start with a reason.** Typical reasons are lower circuit cost, better cloud access, faster branch setup or better visibility. The reason shapes the design and tells you how to judge success.
- **Survey the current network.** List sites, links, speeds, contracts, applications, addressing and security controls. Find overlapping subnets and applications that depend on a fixed path.
- **Design before buying.** Decide on templates, application policies, how branches reach the internet and how they will be protected.
- **Pilot.** Convert a few sites first, including one hard site. Measure delay, loss and user experience before and after.
- **Run alongside the old network.** Edge devices can connect to the existing MPLS while internet links are added, so sites can be moved in stages.
- **Plan security.** Local internet breakout means each branch needs its own protection, such as a firewall or a cloud security service.
- **Plan the exit.** Know when you can cancel circuits, and check contract end dates before you commit.
- **Keep a rollback.** Keep the old router configuration and links until the new site has run well for an agreed time.

### In practice
A staged plan for a 12-branch company could look like this:

1. Weeks 1 to 2: audit sites, links and applications, and choose a vendor.
2. Weeks 3 to 4: build the controller, templates and policies in a lab.
3. Weeks 5 to 6: convert two branches and the head office, keeping their MPLS links.
4. Weeks 7 to 12: convert the rest, a few each week, checking each before the next.
5. After agreed stable operation: reduce or cancel circuits that are no longer needed.

Write a simple success test for each site, for example "voice calls clear, cloud apps load, failover tested by unplugging the main link". A site is only done when the test passes.

### Common mistakes
- Changing all sites at once.
- Removing the old circuit before the new one has been proven.
- Leaving out security for local breakout.
- Skipping staff training, so the support team cannot troubleshoot the new system.
- Judging success by feeling instead of measurements taken before and after.

### Key terms
- **Pilot**: a small first deployment used to test a design.
- **Rollback**: returning to the previous working setup.
- **Cutover**: the moment a site moves from the old network to the new one.
- **Local breakout**: sending internet-bound traffic out at the branch.
- **Success criteria**: the measurable results that show a change worked.

## Lesson 6: SD-WAN troubleshooting

When an SD-WAN site misbehaves, the cause can sit in the underlay, the overlay, the controller, a policy or the application. Good troubleshooting means working through those layers in order instead of guessing. Commands differ by vendor, so this lesson names the checks and not one product's syntax.

### Key ideas
- **Start from the symptom.** "Site down", "voice choppy" and "one app slow" point to different layers. Write down which users, which application, since when and what changed.
- **Check the underlay first.** Is each physical link up? Does the edge get an address, a default route and DNS from the provider? Can it ping the controller's address and the far edge's public address? An overlay cannot work over a broken underlay.
- **Check the control connections.** Edge devices keep secure connections to the controller. If they are down, the edge keeps forwarding with its last known configuration in most products, but it cannot receive new policy or routes. Look for clock errors, expired certificates and firewalls blocking the controller ports.
- **Check the tunnels.** Each edge builds tunnels over each link. Look at the state of each tunnel and the measured loss, delay and jitter. A tunnel that flaps often points at an unstable provider link.
- **Check the routing.** Overlay routes should show the remote branch subnets. Missing routes can come from a routing filter, an overlapping subnet or a segment (VPN) mismatch.
- **Check the policy.** If an application takes an unexpected path, find which policy matched it. Traffic that is classified wrongly, for example because of an encrypted or new application signature, falls into the default policy.
- **Check the thresholds.** A path-quality threshold set too tight can make traffic move between links constantly. One set too loose keeps traffic on a poor path.
- **Check MTU.** Tunnels add headers. If small packets work but large transfers stall, suspect a packet-size problem, as in the earlier MTU lessons.

### In practice
A branch reports that video calls are choppy, but email and web pages are fine. A sensible order:

1. Confirm the scope: is it one branch or all branches? One branch suggests a local cause.
2. Open the controller's view of that branch. Both its links show as up, but the internet link shows 4% loss and high jitter.
3. Run a ping and a traceroute from the edge out of that link. Loss starts at the provider's first hop, so the cause is the circuit and not the SD-WAN design.
4. Check the voice and video policy. It lists both links, and the 4% loss is above its threshold, so traffic should already be on the second link. If it is not, the policy is not matching the traffic. Find out why.
5. Open a provider ticket with the measurements, and note that traffic is moving to the other link in the meantime.

Keep the evidence: screenshots or exports of tunnel statistics, with times. The provider and the vendor will both ask for them.

### Common mistakes
- Changing policy before finding out whether the link itself is unhealthy.
- Blaming the overlay when the underlay circuit has loss.
- Ignoring the clock and certificates when an edge cannot reach the controller.
- Making several changes at once, so nobody knows which one fixed the problem.
- Not recording the baseline, so there is nothing to compare current loss and delay against.

### Key terms
- **Control connection**: the secure session between an edge device and the controller.
- **Path quality**: the measured loss, delay and jitter of a tunnel.
- **Threshold**: the quality limit that makes a policy move traffic to another path.
- **Baseline**: normal measurements recorded while the network is healthy.
- **Flapping**: a tunnel or link that keeps going up and down.
