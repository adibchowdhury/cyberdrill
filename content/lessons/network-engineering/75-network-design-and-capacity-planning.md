# Module 75: Network Design and Capacity Planning

A good network is designed before it is built. Design turns what the business needs into a structure that can grow, survive failures and carry its traffic, and records the reasons so others can follow them. This module covers requirements, hierarchical design, redundancy, capacity planning and the design document. Addresses and figures are invented examples from private ranges. Commands are Cisco IOS unless marked otherwise.

## Lesson 1: Gather requirements

A company is moving 120 staff to a new floor and asks you to "build the network". It is tempting to start by choosing switches, but you cannot yet say whether eight ports or eighty are needed, whether voice calls matter more than file transfers, or what an outage costs. Design starts with questions, not equipment. A network that is technically excellent but does not match what the business does is a failure. This lesson shows how to turn a vague request into a short, numbered list of requirements that the design can be checked against, and that stakeholders have agreed to.

### Three kinds of requirement

Ask about three things, because each one shapes the design differently. **Business requirements** say what the organisation must achieve: which services it sells or runs on the network, the budget, the deadline, and any rules it must obey. **Technical requirements** describe what the network must carry: how many users and devices, which applications, in which locations, at what speed, and with what security. **Operational requirements** describe life after the build: who runs the network, what skills they have, and what support hours are needed. A design that needs a specialist on call at night is a poor fit for two part-time staff, however good it looks on paper.

A quick way to remember the difference is to picture three questions. The business asks "what do we need this for, and what can we spend?" The technical side asks "what must it carry, and how well?" The operations side asks "who will keep it running on a bad night?" A requirement that is only technical, such as "10 Gbps uplinks", is incomplete until you know the business reason for it, because without the reason nobody can say whether a cheaper option would do.

The people you ask are **stakeholders**, anyone with an interest in the network: managers, department heads, the security team, the people who will support it, and sometimes customers. Different stakeholders know different parts of the answer, so talk to several of them.

### Turn adjectives into numbers

People describe needs with words such as "fast", "reliable" and "secure". Those words cannot be designed to or tested. Your job is to turn each one into a number by asking follow-up questions. How many people, and how many devices each? Which applications, and when are they busiest? How many video meetings run at once? How large are the files on the shared server? How long can the office be without the network before the business is hurt, and how much recent work can it afford to lose?

Suppose a manager says the new floor needs a fast network. You ask what people will do on it, and learn that 20 people will be on video calls at the same time while the rest use cloud email. A group video call typically needs a few megabits per second each way, so 20 calls need tens of megabits, which a modest uplink carries easily. That answer changes the design: you now know the real risk is the internet link and the Wi-Fi, not the cabling. Without the question you would have bought the biggest switch.

The answers feed straight into later lessons. User and device counts size the switches and the address plan. Application peaks size the uplinks. The tolerable outage sets how much redundancy you need.

### Availability as a target

**Availability** is the share of time a service works as required. It is usually quoted as a percentage, and small differences hide big gaps. Over a year, 99.9% allows about 8.8 hours of downtime, 99.99% about 53 minutes and 99.999% about 5 minutes. Each extra "nine" typically costs far more than the one before, because it needs more redundancy, better power, tested failover and staff who can respond quickly. So do not accept "it must never go down". Ask what an hour of outage costs and when it hurts most, and agree a target the business is willing to pay for, perhaps "99.9% during working hours, restored within one hour of a failure".

### Constraints and priorities

Every design lives inside **constraints**, limits you cannot change. Examples are the cabling already in the walls, the space and power in the comms room, the budget, the deadline, the skills of the support staff and rules such as payment-card or health-data regulations. Write them down early, because a design that ignores a constraint has to be redone.

A worked example shows why ranking helps. Suppose the budget cannot cover redundant internet circuits and redundant core switches together. If "must have: restore within one hour" was agreed, a spare switch kept on the shelf may satisfy it at lower cost than a full second switch. If the stakeholders had never ranked their needs, you would be negotiating this under pressure in the middle of the project, instead of applying a decision they already made.

Money is rarely enough for everything, so rank each requirement as must have, should have or nice to have. When the budget shrinks, you then know what to cut without a debate, and the stakeholders have already agreed to the order.

### Assumptions, growth and sign-off

Some answers will be guesses, such as "about 300 devices". Record each as an **assumption** and note who confirmed it. Ask about growth too: new staff, new sites, cloud moves and new applications over the next three to five years. A network that is full on opening day is already out of date. Finally, have the stakeholders read and agree to the requirements before design starts. Agreement on paper protects everyone when someone later says "I expected that to be included".

### In practice

A requirements summary for the 120-person office:

| Requirement | Detail |
|---|---|
| Users and devices | 120 staff, about 300 devices including phones and printers |
| Applications | Cloud email and storage, video meetings, an on-premises file server, VoIP |
| Availability | 99.9% in working hours; one hour to restore after a failure |
| Security | Guest Wi-Fi separate from staff; staff network access controlled by role |
| Growth | 30% more staff within three years |
| Constraints | Cat6A cabling already installed; budget fixed; two part-time network staff |

Ask follow-up questions of each owner. For video meetings: how many at once, and at what quality? For the file server: how large are the files and when are the peaks? The answers become numbers in the design, and this table is carried through the rest of the module.

### Common mistakes

- Choosing products before the requirements are known.
- Accepting vague goals such as "it must never go down".
- Ignoring the people who will run the network.
- Forgetting growth, so the design is full on the day it opens.

### Key ideas

- **Separate business, technical and operational requirements.**
- **Ask for numbers**, not adjectives.
- **Define availability as a target** that the business agrees to pay for.
- **Identify constraints and rank requirements** as must, should or nice to have.
- **Record assumptions, plan for growth and get sign-off.**

### Key terms

- **Requirement**: a stated need the design must meet.
- **Constraint**: a limit on the design, such as budget or space.
- **Availability**: the share of time a service works as required.
- **Stakeholder**: a person or group with an interest in the network.
- **Assumption**: something taken to be true that has not been confirmed.

## Lesson 2: Hierarchical network design

Picture the office network as it often starts: a few switches joined together as they were needed, a server plugged into whichever one had a free port, and the internet router hanging off another. It works for a while. Then a switch is added and something far away slows down, a fault is hard to trace because nothing is where you expect it, and growing means redesigning. A hierarchical design avoids this by splitting the network into layers with clear jobs. Each layer is simple, so the whole network is easier to build, grow and fix. After this lesson you will be able to name the layers, say what belongs in each, and choose between two tiers and three.

### The three layers

The classic model has three layers. The **access layer** is where end devices connect: switch ports for computers, phones and printers, and wireless access points. Its jobs are local: giving each port a VLAN, limiting what can plug in with port security, and supplying PoE (power over Ethernet) to phones and access points.

Consider one packet to see the layers at work. A user on the second floor opens a file on the server in the comms room. The packet enters an access switch, which looks up the VLAN and forwards it up to the distribution layer. The distribution switch is the default gateway, so it routes the packet between VLANs and applies any access list, then sends it on towards the server. In a small design the packet never goes anywhere that could be called a separate core. In a large campus it would cross the core to reach another building. At each step the device does one simple job, so when something is wrong, you can ask which layer the packet last passed through.

The **distribution layer** joins the access switches together. It is the boundary between the many small access segments and the rest of the network, so it is where policy is applied. It often holds the default gateways for the VLANs, summarises routes towards the core and enforces access lists.

The **core layer** is the fast backbone that moves traffic between distribution blocks. Its only task is to forward packets quickly, so keep policy work such as heavy filtering out of it. Anything that slows the core slows everyone.

The benefit of the split is that each layer has a predictable configuration. Every access switch is built the same way, and when something fails you know which layer to look at.

### Two tiers or three

A large campus with many buildings needs all three layers, because the core ties the distribution blocks together. A small or medium site usually does not. In a **collapsed core** (a two-tier design) the core and distribution layers are the same pair of switches. Our 120-person office is a clear case: two powerful switches act as both core and distribution, and one access switch per floor connects to both. Use three tiers only when the size justifies the extra hardware and cost. Adding a layer you do not need adds failure points and money.

The decision comes down to counting. If you would have only two or three distribution switches, they can link directly to each other, and a core layer would just add devices that forward traffic between them. Once you have many distribution blocks, such as six buildings, linking each to every other becomes a tangle of cables, and a core that each block connects to once is simpler and cheaper. Whichever you choose, write down the reason, because a growing site may need to add a core later, and the document should say when.

### Spine-leaf for data centres

Servers talk to other servers far more than a campus does, and a three-layer tree can force that traffic up and down several hops. Data centres therefore often use **spine-leaf**: every leaf switch (where servers connect) connects to every spine switch. A server-to-server path crosses at most one spine, so all paths are short and equal in length, and routing shares traffic across them with **ECMP**, equal-cost multipath. To add capacity you add leaves for more ports or spines for more bandwidth. Module 56 covers this in detail.

### Modular blocks and where layer 2 ends

Repeat a standard access-distribution block for each building or floor. Growth then means adding another block, not redesigning the network. Keep each layer 2 domain small. A layer 2 domain is the area where broadcasts travel, and a fault such as a loop in a large one takes everything in it down. Route between blocks instead, and summarise addresses at the distribution layer so a change or failure in one block does not make every other router recalculate.

A concrete picture helps. If every floor is its own block with its own VLANs and its own gateway on the distribution pair, then a loop or a broadcast storm caused by someone plugging two cables into the same hub is limited to that floor. Compare that with one VLAN stretched across all floors, where the same mistake on floor 3 slows every user in the building. This is the main reason experienced designers prefer small layer 2 domains with routing between them.

### In practice

A two-tier design for the office: two distribution/core switches, with an access switch per floor wired to both:

```text
                +---------+      +---------+
                |  CORE-1 |======|  CORE-2 |
                +----+----+      +----+----+
                     |  \        /   |
                     |   \      /    |
                +----+----+  +--+-----+--+
                | SW-F1   |  |  SW-F2    |
                +---------+  +-----------+
```

Each access switch has a link to each core switch, and the core pair are linked to each other. On an access switch, the access ports get a standard template:

```text
interface range GigabitEthernet1/0/1 - 24
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
 spanning-tree bpduguard enable
```

`switchport mode access` makes the ports carry one VLAN, `switchport access vlan 20` chooses it, `spanning-tree portfast` lets a port come up without waiting, and `spanning-tree bpduguard enable` shuts a port down if a switch is plugged in where only computers should be. Giving each layer a standard configuration is what makes the network repeatable.

### Common mistakes

- Plugging servers or the internet edge into access switches because there was a free port.
- Putting policy work on the core.
- Building one large layer 2 domain across the whole site.
- Building three tiers for a network that needs two.

### Key ideas

- **Access, distribution and core** each have one job.
- **A collapsed core** merges two layers for small and medium sites.
- **Spine-leaf** gives equal short paths in data centres and uses ECMP.
- **Repeat standard blocks** to grow without redesign.
- **Keep layer 2 domains small** and route between blocks.

### Key terms

- **Access, distribution and core layers**: the three roles in a hierarchical design.
- **Collapsed core**: a design that merges core and distribution.
- **Spine-leaf**: a data centre design where every leaf connects to every spine.
- **ECMP**: equal-cost multipath, sharing traffic across several routes of equal cost.
- **PoE**: power over Ethernet, supplying power to a device over its network cable.

## Lesson 3: Redundancy and high availability

The requirements for the office say 99.9% availability and a one-hour restore. Now ask what happens if the switch that every floor depends on loses power on a Tuesday morning. If the answer is "everyone stops working until someone replaces it", the design does not meet the requirement. Redundancy means having a second path or device ready, so that one failure does not stop the service. It removes single points of failure, but only if it is designed, tested and monitored. This lesson shows how to find the weak points and which tools remove them.

### Find the single points of failure

A **single point of failure** is a component whose failure stops the service because there is no alternative. Walk through the design and ask, for each device, link, power feed and provider: "if this fails, what happens?" Common answers are one firewall, one internet circuit, one DHCP server, one power feed, and one uplink between two switches. You do not remove every single point, because each removal costs money. You remove the ones that the availability target cannot accept.

In the office design the list might read: one firewall (SPOF), one internet circuit (SPOF), two core switches (no SPOF), one power feed to the comms room (SPOF), one DHCP server (SPOF). For each SPOF the next question is cost against consequence: a spare firewall on a shelf may be enough if the requirement allows an hour to restore, while an hour of outage for the internet circuit may justify a second provider.

### Redundant links and loops

Connect each access switch to two upstream switches, so either one can fail. Parallel links between two switches can be bundled with **LACP** (Link Aggregation Control Protocol, defined in IEEE 802.1AX) into one logical link. Traffic is shared across the members, and the bundle keeps working at reduced speed if one member fails.

Redundant paths at layer 2 create loops, and a loop of switching traffic can bring a network down within seconds. Spanning tree solves this by blocking some links until they are needed; use **Rapid Spanning Tree** (IEEE 802.1w) so a blocked link takes over in about a second instead of tens of seconds. Alternatively, avoid layer 2 loops altogether by routing between switches, as the spine-leaf design does.

### Keeping the default gateway alive

A computer has one default gateway address, and it does not know the router behind it has failed. **First-hop redundancy protocols** fix this by letting two routers share one virtual gateway address. If the active router fails, the other starts answering for the same address, and the computer notices nothing. The common protocols are HSRP (Cisco), VRRP (an open standard, RFC 5798) and GLBP (Cisco, which also shares load).

Here is the failure it prevents. Without a first-hop protocol, computers on VLAN 20 use the address of CORE-1 as their gateway. If CORE-1 dies, the computers keep sending traffic to an address that no longer answers, even though CORE-2 is perfectly healthy, and users stay offline until someone changes the gateway on every computer or the DHCP scope. With a shared virtual address, the standby takes over the address within seconds, and the computers never change anything.

### Power, paths and providers

Hardware redundancy is wasted if both halves share something. Use two power supplies in each important device, plug them into separate circuits, and ideally separate UPS units. Make sure the two cable routes between buildings do not run through one conduit. For the internet or WAN, use two providers, ideally entering the building by different physical routes, with routing or SD-WAN that switches between them.

Check redundancy at every level, from the power socket to the street. Two internet providers that both lease their fibre from the same carrier and enter the building through one duct will fail together when that duct is dug up, so ask each provider about its route. Likewise, two power supplies in a switch protect against a failed supply but not against a failed circuit if both are plugged into the same one. The question to ask at each point is always the same: what do these two things share?

### Detecting failure fast

Redundancy only helps once the network notices the failure. A routing protocol may wait for timers measured in seconds before it decides a neighbour is dead. **BFD** (bidirectional forwarding detection, RFC 5880) sends tiny, frequent packets between neighbours so a dead link is noticed in milliseconds, and routing protocols can use it to react at once.

The value is easy to see with numbers. If a routing protocol uses its default timers, it may take 40 seconds or more to decide a neighbour is gone, and during that time traffic is sent into a dead link. With BFD configured, the same failure can be detected in well under a second. That difference decides whether a user on a video call sees a glitch or a dropped call. The cost is some extra CPU and a little traffic on each monitored link, so use it where fast convergence matters rather than everywhere.

### Test it, and count the cost

An untested failover is a guess. Test in a maintenance window by pulling a cable or powering off a device, measure how long recovery takes and compare it with the requirement. Repeat after significant changes. Also remember that redundancy costs: every extra component adds money and complexity, and complexity itself causes outages. Match the amount of redundancy to the availability target and not beyond it.

When you test, decide the pass mark beforehand. For example, "unplugging the uplink from SW-F1 to CORE-1 must cause no more than two seconds of lost traffic". Then run a continuous ping from a user computer to the file server while you pull the cable, and read how many replies were lost. If the result misses the target, you have found the problem on your terms, not during a real outage. Also note the cost of keeping the design simple: each extra feature is another thing the part-time staff must understand at three in the morning.

### In practice

A basic VRRP setup on the distribution pair for VLAN 20 (IOS, address range `10.20.20.0/24`):

```text
! CORE-1
interface Vlan20
 ip address 10.20.20.2 255.255.255.0
 vrrp 20 ip 10.20.20.1
 vrrp 20 priority 110
 vrrp 20 preempt

! CORE-2
interface Vlan20
 ip address 10.20.20.3 255.255.255.0
 vrrp 20 ip 10.20.20.1
 vrrp 20 priority 100
```

Each switch has its own real address (`.2` and `.3`). The `vrrp 20 ip 10.20.20.1` line gives both the shared gateway address, and the higher priority (110 against 100) makes CORE-1 the one that answers while it is healthy. `preempt` makes CORE-1 take the role back after it recovers; the VRRP standard (RFC 5798) already allows preemption by default, so this line states the intent rather than switching on something new. Hosts use `10.20.20.1` as the gateway. Check with `show vrrp brief`. The exact commands vary by platform and software version, so check your device's documentation. To check the bundle of two uplinks and the spanning tree:

```text
show etherchannel summary
show spanning-tree vlan 20
```

Then pull one cable and watch that traffic recovers within the time the requirements allow.

### Common mistakes

- Two links that share one switch, one power circuit or one cable path.
- Redundancy that is never tested, so the first failure is also the first test.
- Both gateway routers claiming the same role, or mismatched priorities that make the wrong router active.
- Forgetting that the redundant path needs enough capacity to carry the whole load alone.

### Key ideas

- **Find single points of failure** and remove the ones the target cannot accept.
- **Use two upstream links, LACP bundles and Rapid Spanning Tree** or routing.
- **Share a virtual gateway** with HSRP or VRRP.
- **Make power, cable paths and providers independent.**
- **Detect failure fast** with BFD.
- **Test failover on purpose**, and match redundancy to the requirement.

### Key terms

- **Single point of failure**: one component whose failure stops the service.
- **LACP**: a standard protocol for bundling links into one logical link.
- **First-hop redundancy**: sharing a gateway address between routers (HSRP, VRRP).
- **BFD**: a fast protocol that detects a dead link between neighbours.
- **Failover**: switching to the standby path or device after a failure.

## Lesson 4: Capacity planning

The office is open and everyone is happy, until the first Monday when 60 people join the same video meeting and the internet link crawls. Capacity planning prevents this by making sure the network has enough bandwidth and device capability, today and as it grows. It relies on measurements and forecasts, not guesses. By the end of this lesson you will be able to size a link from measured data, explain why peaks and failures matter more than averages, and recognise the limits other than bandwidth.

### Start from measurements

You cannot plan from opinions. Use the monitoring described in module 64: interface utilisation read over **SNMP** counters, and **flow data** (NetFlow or IPFIX) that shows which hosts and applications produce the traffic. Collect it over weeks so it includes the busy days, month-end and any seasonal peak. The normal measured behaviour is your **baseline**, and growth is measured against it.

In practice this means setting up polling of the uplinks before the design is finished, or in a design for a new office, using measurements from the old one. If the old office had 60 staff and peaked at 190 Mbps, and the new office has 120 staff, you have a reasoned starting point and not a guess. State where each number came from in the plan, and say how old it is, since a measurement taken during a holiday week will mislead.

### Plan for the peak, not the average

A link that averages 20% busy over a day can still be saturated for ten minutes every morning when everyone logs in, and those ten minutes are what users complain about. So look at the peaks. A common method is to take the 95th percentile of the samples in the busy period, which ignores a few freak spikes but still reflects real peaks. **Utilisation** is the share of a link's capacity in use at a moment.

An example makes the percentile idea concrete. Suppose you sample the uplink every five minutes during working hours and get 96 samples a day. Sorting them from lowest to highest, the 95th percentile is the value that 95% of samples fall below, here around the 91st sample. If the highest sample is a 600 Mbps spike from a one-off backup, but the 95th percentile is 380 Mbps, planning for 380 Mbps is sensible, while planning for the spike would mean spending money on a once-a-month event.

### Keep headroom, and remember failures

**Headroom** is spare capacity kept for bursts, growth and failures. A common rule is to plan an upgrade when sustained peak utilisation reaches about 70%, but the exact threshold is a policy choice, so agree it with the stakeholders. Headroom matters most in the failure case. If two uplinks share the load and one fails, the other must carry everything. If the service must survive a failure, size each link for the whole load.

Work through the failure case with figures. Two 1 Gbps uplinks each run at 45% at the busy period, which looks healthy and leaves plenty of room. If one fails, the other must carry both loads, which is 90% of its capacity. At that level, bursts will be dropped and voice calls will suffer. The design is only truly sized if the surviving link can carry the whole load below your threshold, so either each link stays below about 35% or you accept degraded service during a failure and write that down as a decision.

### Oversubscription

At the access layer, the ports add up to more bandwidth than the uplink, because users rarely all transmit at full speed together. That ratio is **oversubscription**. A switch with 48 ports at 1 Gbps (48 Gbps) and two 10 Gbps uplinks (20 Gbps) is oversubscribed 48:20, about 2.4:1. That is usually fine for office users. A server or storage network, which does transmit heavily, needs a ratio closer to 1:1. Choose the ratio from how heavily users really send.

### Forecast and check every resource

Apply a growth rate to the baseline, from the requirements ("30% more staff in three years") or from the trend in your measurements. Then check the result against more than bandwidth, because each of these runs out separately: switch ports, the PoE power budget, IP address space, wireless airtime, device limits such as MAC address and route table sizes and ACL entries, firewall CPU when inspection is switched on, and licences. Review the plan every year and after any large change in how people work.

### In practice

Sizing the office internet uplink. Measurements show a peak of 380 Mbps outbound, and the requirements expect 30% growth over three years:

```text
peak now          = 380 Mbps
after growth      = 380 x 1.3 = 494 Mbps
planning target   = 494 / 0.70 = about 706 Mbps
```

Dividing by 0.70 keeps utilisation at or below 70% at the forecast peak. A 1 Gbps internet connection meets the target and 500 Mbps does not. Interface and PoE figures can be read from the device:

```text
show interfaces TenGigabitEthernet1/1/1 | include rate
show interfaces counters errors
show power inline
```

The first shows the recent input and output rates on a link, the second lists interface errors (a sign of a faulty cable or a mismatched setting that wastes capacity) and the third shows PoE power use. 24 phones at 7 W and 6 access points at 15.4 W need about 260 W, so a switch with a 370 W budget has room but not for much more. Record the figures and the date, so next year's review has something to compare with.

### Common mistakes

- Planning from averages and missing the peak.
- Sizing for normal operation, so a single failure causes an overload.
- Ignoring non-bandwidth limits such as PoE budget or table sizes.
- Planning once and never reviewing.

### Key ideas

- **Start from measurements** over weeks.
- **Plan for the peak**, using a high percentile.
- **Keep headroom**, and size for the failure case.
- **Oversubscription** is acceptable for users and not for storage.
- **Forecast growth** and check every resource that can run out.
- **Review regularly.**

### Key terms

- **Utilisation**: the share of a link's capacity in use.
- **Headroom**: spare capacity kept for bursts, growth and failures.
- **Oversubscription**: more access bandwidth than uplink bandwidth.
- **Baseline**: normal measured behaviour, used to spot change.
- **Flow data**: records of who talked to whom and how much, such as NetFlow or IPFIX.

## Lesson 5: Write a network design document

A design that lives only in the designer's head fails when that person goes on holiday, leaves, or is simply asked "why did we do it this way?" three years later. A design document records what was decided and why. It lets reviewers check the design, builders implement it and future staff understand it. This lesson explains what goes into a useful document, in what order, and how to keep it short enough to be read and honest enough to be trusted.

### Start with a summary

Open with a single page: the purpose of the project, its scope, the main decisions and the cost. Many readers, such as managers who approve the money, will read nothing else, so it must stand alone. Put anything they need to act on, such as a decision you need from them, on this page.

A good summary reads like this: "This document proposes a two-tier network for the new second floor. It supports 120 staff and 300 devices, meets a 99.9% availability target during working hours, and costs an estimated amount agreed with finance. Decision needed from the IT manager by Friday: approve the second internet circuit." Notice that it states the purpose, scope, key decision and next step without any jargon a manager would need to look up.

### Tie decisions to requirements

Next, state the requirements and assumptions from lesson 1. Then link each design decision to the requirement that caused it. "Two core switches on separate power circuits, because of the 99.9% availability requirement" is a sentence a reviewer can check. A decision with no requirement behind it is either unnecessary or hides a requirement nobody wrote down.

One practical method is to number the requirements in section 2 (R1, R2 and so on) and cite the number beside each decision: "Two distribution switches on separate power circuits (R3, availability)". Reviewers can then scan the design and check that each requirement is met by something, and each design element answers some requirement. Any requirement with nothing next to it is a gap, and any element with no number beside it deserves a question.

### Describe the design in layers

Organise the body by topic so each reader finds their part: topology (physical and logical diagrams, see module 70), addressing and VLANs, routing and switching, security, wireless, services such as DNS and DHCP, and management and monitoring. Use diagrams and tables, because a table of VLANs is far quicker to read than three paragraphs describing them.

Write each section for the person who will use it. The person configuring the switches needs the VLAN table and port standards. The security reviewer needs the access rules and the zones. The person who will run the network needs to know what to monitor and who to call. If one section tries to serve everybody, it ends up serving nobody, so keep each part focused and refer to other sections by number instead of repeating the same facts.

### Give reasons and alternatives

For each important choice, say what else was considered and why it was rejected. This is the part most documents leave out, and it is the most valuable. Without it, the same argument returns each time someone new reads the design. A short **decision record** does the job: the decision, the reason, the alternative you rejected and the consequence.

Here is why this pays off. Eighteen months later a new engineer asks why the network has only two layers when the vendor's guide recommends three. If the decision record says that three tiers were rejected because the site has 300 devices and no second building, the engineer can see the reasoning, check whether it still holds and, if the company has since opened a second building, make a better decision with that knowledge. Without the record, the engineer must either trust the design blindly or redo the analysis from the beginning.

### Show capacity, redundancy and the plan to build it

Include the capacity figures from lesson 4 and the failure scenarios from lesson 3, each with its expected result, so the reviewer can see the design meets the targets. Then add the implementation plan: the order of work, the change windows, the tests that prove it works, the **rollback plan** (the steps that restore the previous state if a change fails) and who does what. It should match the change process in module 71.

The failure table from lesson 6 and the sizing calculation from lesson 4 belong here, with the assumptions beside them. For the implementation plan, think about the order of the work: the new switches are installed and tested before any user moves, users move floor by floor, and the old equipment is removed only after a week with no problems. Each stage needs a test that proves it worked, such as "every port on floor 2 gets an address and reaches the file server", and a clear rollback, so that a failed stage can be undone within the change window.

### Be honest about risks, then keep it alive

List the risks and open questions, such as a supplier lead time or an assumption not yet confirmed. A document that claims no risks is not believed. Finally, put the document under version control, as module 73 describes, with an owner, a version number and a date, and have it reviewed before work starts. A design document that is not updated after changes becomes untrue, and an untrue document is worse than none.

Examples of honest risks are "the internet circuit has a six-week lead time and the move date is in five" or "the headcount forecast is the manager's estimate and has not been confirmed by HR". Each risk should have an owner and a next step. To keep the document alive, make updating it part of the change process from module 71, so that no change is closed until the document matches reality. Review it on a schedule too, perhaps yearly, along with the capacity plan.

### In practice

A skeleton for the office design document:

```text
1. Summary
2. Requirements and assumptions
3. Design overview and diagrams
4. Addressing and VLANs (10.20.0.0/16 plan)
5. Switching, routing and redundancy
6. Security and access control
7. Wireless
8. Capacity plan
9. Monitoring and management
10. Implementation, test and rollback plan
11. Risks, open questions and decisions needed
12. Document history (version, date, author, reviewer)
```

For each decision, a short record keeps the reasons: "Decision: two-tier design with a collapsed core. Reason: 300 devices on three floors, availability target 99.9%. Alternative rejected: three-tier, because of cost and no need for a separate core. Consequence: a larger site would need a core layer."

### Common mistakes

- Writing a document after the network is built, from memory.
- Leaving out the reasons, so nobody can tell a decision from an accident.
- Making it so long that nobody reads it. Use diagrams and tables.
- Never updating it after changes, so it becomes untrue.

### Key ideas

- **Open with a one-page summary.**
- **Link every decision to a requirement.**
- **Describe the design in layers**, with diagrams and tables.
- **Record reasons and rejected alternatives.**
- **Include capacity, redundancy, the build plan and the rollback.**
- **List risks, version the document and review it.**

### Key terms

- **Design document**: the record of requirements, design decisions and plans for a network.
- **Assumption**: something taken to be true that has not been confirmed.
- **Decision record**: a short note of what was decided, why, and what was rejected.
- **Rollback plan**: the steps that restore the previous state if a change fails.

## Lesson 6: Failure domain analysis

The office has two core switches, so the network is redundant, and then a single circuit breaker trips and both switches go dark, because both were plugged into the same power strip. Redundancy that shares something is not redundancy. A failure domain is the set of things that stop working when one component fails. Failure domain analysis asks, for every component in the design, "what breaks if this goes wrong, and how many users notice?" It turns the redundancy from lesson 3 into numbers a manager can read. By the end you will be able to build a failure table for a design, find hidden shared dependencies, and choose the size of each domain on purpose.

### Every component has a blast radius

The **blast radius** is the extent of the damage when one thing fails or one change goes wrong. A failed access port affects one device. A failed access switch affects everyone plugged into it. A failed core switch or firewall can affect a whole site. Start the analysis by listing every component and writing down the users, services and sites behind it. Looking at your own design this way, you often find that something small, such as the one DHCP server, has a surprisingly large radius.

### Single points and shared fate

A single point of failure, as lesson 3 explained, is a component with no working alternative. Common ones are one firewall, one internet circuit, one DHCP or DNS server, one power feed and one uplink between two switches.

The trickier problem is **shared fate**: two components that look independent but fail together because of something they share. Two links are not independent if they share a cable duct, a patch panel, a power circuit, a line card or the same provider's upstream. A digger cuts both. Two firewalls in one rack on one power strip share fate. When you review the design, do not count devices; count independent paths and ask of each pair "what do these two have in common?".

### Choosing the size of a domain

Failure domains can be made smaller on purpose. Separate VLANs and subnets contain broadcast storms. A routed access layer keeps spanning tree loops local to one switch pair. Separate sites keep an outage to one location. Smaller domains limit damage, but they cost more to build and manage, so the right size depends on the requirements. A flat network for a whole site is simple at first, and it gives the largest possible blast radius.

Think of the choice as a trade. A branch office with 30 users on one VLAN and one switch pair is a reasonable single domain: the cost of splitting it further would exceed the benefit. A 3,000-user campus with the same single domain would be a serious risk. Between them, the guide is how much damage you would accept from a single mistake. If the answer is "one floor", design domains of about one floor.

### Analyse the failure case

For each failure, ask four questions: what still works, what is degraded (for example, half the bandwidth), what is lost, and how long recovery takes. Recovery might be automatic failover in seconds, or a person with a spare in hours. Failures also come in more than one kind. Hardware and power fail, but so do software bugs, misconfiguration, a bad change, an expired certificate or licence and a flood of traffic. A configuration mistake pushed to both devices of a pair defeats the pair, which is why changes to redundant devices are made one at a time with a check in between.

### Rank, accept and test

You will not fix everything. Rank each weakness by impact and likelihood and fix the cheap, likely and damaging ones first. Accept the rest knowingly, and write the acceptance down with the owner's name, so it is a decision and not an oversight. Then test. A failover that has never been tried is a hope. Test in a maintenance window, record what happened and repeat after major changes.

A simple scoring method works well in a meeting. Give each weakness a score of 1 to 3 for impact and 1 to 3 for likelihood, multiply them and sort the list. A single firewall with no spare scores high on impact and moderate on likelihood, so it comes near the top, while a failed single access port scores low on both and is accepted. Writing "accepted by the IT manager, 12 January" next to a weakness converts a hidden risk into a visible decision.

### In practice

A table for the office design, one row per failure, kept in the design document from lesson 5:

```text
Failure                  Who is affected              Expected result            Recovery
Access switch (1 of 6)   Up to 48 devices on a floor  Those users offline        Replace from spare, about 30 min
One distribution uplink  Nobody                       Half bandwidth, no outage  Replace optic, next business day
Core switch A            Nobody (collapsed core pair) Failover in seconds        Replace, planned window
Both core switches       Whole site                   Full outage                Same power feed: SPOF, see below
Internet circuit         All internet users           Outage until backup circuit Automatic failover to LTE
Power feed A             Core switch A, firewall A    Pair B carries load        None needed
```

The table shows a problem: both core switches and both firewalls are on one power circuit, so a single failure still takes everything down. The fix is to put each device of a pair on a different circuit, ideally on different UPS units. Then confirm on the running network:

```text
show etherchannel summary
show spanning-tree summary
show standby brief
show ip route 0.0.0.0
```

These show, in order, the state of the link bundles, the spanning tree, the HSRP gateway state (use `show vrrp brief` if you run VRRP) and the default route. Shut down one uplink or pull one power cable in the maintenance window, run them again, and confirm the traffic moved and how long it took. Record the result next to the expected one in the table.

### Common mistakes

- Counting devices instead of independent paths, so "redundant" links share a conduit, a power circuit or a line card.
- Analysing only hardware failure and forgetting a bad configuration change that reaches both devices of a pair.
- Making the analysis once and never testing it, so the first real failover is the first test.
- Building very large failure domains, such as one flat network for a whole site, because it was simpler at the start.

### Key ideas

- **Every component has a blast radius.**
- **Look for single points of failure and for shared fate.**
- **Choose domain size on purpose**, trading damage against cost.
- **Analyse the failure case**: what works, what degrades, what is lost, how long recovery takes.
- **Rank by impact and likelihood**, accept knowingly and test.

### Key terms

- **Failure domain**: the set of components, users and services affected when one component fails.
- **Single point of failure (SPOF)**: a component whose failure stops a service because there is no alternative.
- **Blast radius**: the extent of the damage from one failure or one bad change.
- **Shared fate**: two components that look independent but fail together because of something they share.
