# Module 54: Quality of Service

A network link has a fixed capacity, and when more traffic arrives than the link can send, packets wait in a queue or are dropped. Without any policy, a large file transfer and a voice call are treated the same, and the call suffers. Quality of Service (QoS) is the set of tools that decide which traffic waits, which goes first and which is dropped when a link is busy. This module covers why QoS matters, how traffic is classified and marked, how queues are served, how shaping and policing control rates, and how to design a policy from end to end. Command examples use Cisco IOS style syntax, and other vendors use different commands for the same ideas. Addresses and names are invented examples.

## Lesson 1: Why QoS matters

Imagine a branch office with twenty staff and a 20 Mbps link to the head office. Most of the day the link is quiet and everything works. Then at 3 p.m. someone starts uploading a large backup, and every phone call on the floor turns choppy. The link is up, nobody changed any setting, and no device is faulty. The network is simply asked to send more than it can, and it has no rule for who goes first. Quality of Service (QoS) is the set of tools that supplies that rule. After this lesson you should be able to explain when QoS helps, what it measures, and why different traffic needs different treatment.

### What happens when a link is full

A router or switch sends packets out of an interface at the speed of that interface. If packets arrive faster than they can be sent, the extra ones wait in a **queue**, which is a block of memory that holds packets in line. The queue is finite. When it fills up, new packets are discarded, which is called a **drop**. This situation, where more traffic arrives than a link can send, is **congestion**.

Congestion usually appears where a fast network meets a slower one. Inside the office, the switches may run at 1 Gbps. The link to the head office runs at 20 Mbps. Traffic arriving from the LAN at up to 1 Gbps has to squeeze through the 20 Mbps exit, so that exit is where the queue builds. On a link that is idle, a packet leaves the moment it arrives and QoS changes nothing. This is why QoS is a tool for specific bottlenecks, not a setting you switch on everywhere for speed.

QoS also does not create bandwidth. If a link is too small for the traffic that must cross it all day, no policy can fix that. What QoS does is decide who waits and who loses packets when there is not enough for everyone, so that the traffic the business cares about suffers least.

### Four measures of quality

Network quality is described with four numbers. **Bandwidth** is how many bits per second the link can carry. **Delay**, also called **latency**, is how long a packet takes to get from sender to receiver. **Jitter** is how much that delay varies from one packet to the next. **Packet loss** is the share of packets that never arrive.

Jitter is easy to overlook, so consider voice. A phone sends a small packet about every 20 milliseconds. If every packet takes exactly 40 ms, the listener hears smooth speech with a short, constant lag. If one packet takes 40 ms and the next takes 120 ms, the receiving phone has nothing to play for a moment and the call breaks up. The average delay can look fine while the variation ruins the call. When a queue fills and empties unevenly, that variation is exactly what it produces, which is why queuing and voice quality are so closely linked.

### Why different traffic needs different treatment

Applications react to these four measures in very different ways. A file transfer uses TCP, which resends lost packets and adjusts its speed to the link. A drop costs it a small delay, and nobody notices if a backup takes eleven minutes instead of ten. Web browsing and email are similar: they tolerate delay and recover from loss.

Voice and live video are different. They send data in real time over UDP, which does not resend anything, and a resent packet would arrive too late to be useful anyway. A packet that is late or lost becomes a gap, a robotic sound or a frozen picture. Cisco's design guidance for voice gives targets of about 150 ms or less of one-way delay, about 30 ms or less of jitter, and under 1% packet loss. Treat these as design targets, and check your vendor's current guidance for exact values.

So the same queue serves two kinds of traffic with opposite needs. The backup wants as much bandwidth as it can get and does not mind waiting. The call wants almost no waiting and only a little bandwidth, about 100 kbps or less per call depending on the codec. A policy can give the call first place in line and let the backup take whatever is left, and both are satisfied.

### QoS as a written policy

QoS is not a switch that you turn on. It is a policy, and the first step is a business decision: which traffic matters most, which matters little, and what may be slowed down when the link is full. Only then do you configure devices to apply that decision. The usual sequence, which the rest of this module follows, is to **classify** traffic into groups, **mark** it so every device can recognise the group, **queue** it so the important groups are sent first, and **shape or police** it to keep rates within what the link can carry.

If you leave out the policy and simply prioritise everything, nothing is prioritised. A useful policy names a small number of classes and says plainly why each one is in its place.

### In practice

Back at the branch, an administrator checks the router's WAN interface during the 3 p.m. complaints:

```text
show interfaces GigabitEthernet0/0/1
```

The output includes a line for queue statistics, such as `Total output drops: 4821`, and the current queue depth. If the drop counter climbs during busy hours and stays still when the link is quiet, the problem is congestion and not a cable or hardware fault. A faulty cable would typically show input errors and CRC counters, not output drops from a full queue.

The fix is a policy that sends voice first and limits the backup, not a bigger link. A larger link might help for a while, but backups grow to use whatever exists, and the next congestion arrives later. The remaining lessons show how to build that policy.

### Common mistakes

- Treating QoS as a fix for a link that is simply too small all day. Measure utilisation first. If the link is nearly full around the clock, buy more bandwidth.
- Applying QoS on only one device. Quality is limited by the weakest congested point on the path, so every bottleneck needs its own policy.
- Looking only at average usage. A five-minute average can show 40% while short bursts fill the queue for a second at a time and cause drops.
- Prioritising everything. If every application is marked "high priority", none of them is.

### Key ideas

- QoS decides who waits and who is dropped when a link is congested. It does not create bandwidth.
- Congestion builds a queue, and it usually happens where a fast network meets a slower one, such as the edge of a WAN link.
- Quality is measured by bandwidth, delay, jitter and packet loss.
- File transfers tolerate delay and loss. Voice and live video do not, because they cannot wait for a resend.
- A QoS policy starts as a written business decision, then is classified, marked, queued and rate-controlled on devices.

### Key terms

- **QoS**: tools that treat different traffic differently when a link is congested.
- **Queue**: memory on a device that holds packets waiting to be sent.
- **Congestion**: more traffic arriving than a link can send.
- **Latency**: the time a packet takes to cross the network.
- **Jitter**: variation in latency between packets.
- **Packet loss**: packets that are dropped and never arrive.

## Lesson 2: Classification and marking

A router cannot give voice priority if it cannot tell which packets are voice. The first job of any QoS policy is therefore to recognise traffic, and the second is to label it so that every later device recognises it without repeating the work. Recognising is **classification**. Labelling is **marking**. By the end of this lesson you should be able to explain how a device classifies traffic, which header fields carry the label, which values are in common use, and why a network needs a trust boundary.

### Classification: sorting traffic into classes

Classification looks at a packet and decides which **class** it belongs to. A class is a group of traffic that will get the same treatment. A device can look at several things: the source or destination IP address, the protocol and port number (for example UDP ports used by a phone system), the marking the packet already carries, or on some platforms the application itself, recognised from patterns in the traffic.

Take the branch from the last lesson. The phone system sits at 10.1.50.10 and its phones are on VLAN 50. An administrator could classify as voice every packet that comes from the phone VLAN. A packet from a laptop to a backup server at 10.9.0.20 could be classified as bulk. Everything that matches no rule falls into a default class. Rules are checked in order, and the first match wins, so more specific rules go first.

Classifying by port number alone is fragile. Many applications share ports, and some choose random ones. Classifying by the interface or VLAN a packet arrives on, or by a marking set earlier by a device you control, is more dependable.

### Marking: writing the class into the packet

Classification takes work, and doing it on every device would be slow. So the first device, close to the source, classifies the packet and then **marks** it: it writes a small number into a header field that the packet carries on its journey. Later devices read that number and act on it without inspecting ports or addresses again.

Two fields are used. At layer 2, an 802.1Q VLAN tag (the tag you met in the VLAN module) contains a 3-bit **Class of Service (CoS)** value from 0 to 7. IEEE 802.1Q calls this field the Priority Code Point (PCP), and it is commonly known by the older name 802.1p. At layer 3, the IP header has a 6-bit field called the **Differentiated Services Code Point (DSCP)**, a value from 0 to 63, defined in RFC 2474. The DSCP shares a byte with two bits used for congestion notification, which this lesson ignores.

The two fields suit different places. CoS exists only on tagged Ethernet frames, and a router removes the layer 2 header when it forwards a packet, so a CoS value does not cross a routed hop. DSCP sits in the IP header, which stays with the packet from end to end. For this reason, DSCP is the marking that matters across a routed network, and switches commonly map CoS to DSCP at the edge so that the intent survives.

### Common DSCP values

A DSCP number means only what your devices are configured to make of it, but the industry has settled on conventions. The most important one is **Expedited Forwarding (EF)**, value 46, defined in RFC 3246 for low-delay, low-jitter, low-loss traffic. Voice media is marked EF. **Assured Forwarding (AF)** values come in classes with a drop precedence, defined in RFC 2597. AF41 (34) is commonly used for interactive video and AF21 (18) for transactional business data. **Class Selector (CS)** values such as CS1 (8) are used for lower-priority traffic, and CS0 or **Default Forwarding** (0) is ordinary best-effort traffic.

For signaling, which is the traffic that sets up and ends calls, practice differs. RFC 4594, the IETF's configuration guidance for DiffServ classes, recommends CS5 for signaling. Many Cisco voice designs use CS3 instead. Neither is wrong. What matters is that your written policy picks one and every device agrees. The table below shows one common set, and your own policy may differ.

| Traffic | DSCP name | Value |
| --- | --- | --- |
| Voice media | EF | 46 |
| Interactive video | AF41 | 34 |
| Call signaling | CS3 (or CS5) | 24 (or 40) |
| Business applications | AF21 | 18 |
| Low-priority bulk | CS1 | 8 |
| Everything else | Default | 0 |

### Per-hop behaviour and the trust boundary

A marking by itself does nothing. It is a request. What each device does with a marked packet is called its **per-hop behaviour**, and it exists only if the device is configured for it: EF means "send first" only where a priority queue for EF traffic has been built.

This raises a security point. If a device believed every marking it received, any user could set DSCP 46 on a file download and jump the queue, or crowd out real voice. So you choose a **trust boundary**: the place where markings are accepted or replaced. Markings from devices you control, such as managed IP phones, are trusted. Traffic from devices you do not control, such as a staff laptop or a guest phone, is re-marked or reset to 0 on entry. Everything beyond the boundary can then trust what it sees.

### In practice

On Cisco IOS devices, the Modular QoS CLI expresses classification with a **class map**. Here, traffic is matched by existing marking and by an access list:

```text
class-map match-any VOICE
 match dscp ef
class-map match-any SIGNALING
 match dscp cs3
class-map match-any BULK
 match access-group name BACKUP-TRAFFIC
```

The `match-any` keyword means a packet joins the class if it matches any one line. The names `VOICE`, `SIGNALING`, `BULK` and `BACKUP-TRAFFIC` are examples you choose. `BACKUP-TRAFFIC` would be an access list, which you met in the ACL module, listing the backup server's address. A class map only sorts traffic. Nothing happens to a packet until a **policy map** refers to the class, which the next lessons cover.

To mark traffic at the edge, a policy map uses a `set` action. This one re-marks everything from the laptop VLAN to default and marks the backup class as low priority:

```text
policy-map EDGE-IN
 class BULK
  set dscp cs1
 class class-default
  set dscp default
```

It is applied to the inbound direction of the access port with `service-policy input EDGE-IN`. For an IP phone port, the usual approach on a switch is to trust the phone's markings and not the PC plugged into it. The exact commands depend on the switch platform and software, so check its documentation. To verify, capture traffic from a test call and check that the DSCP field in the IP header reads 46.

### Common mistakes

- Trusting markings from every device, which lets users promote their own traffic.
- Marking traffic as EF that is not voice. The priority queue fills with the wrong packets and real voice suffers.
- Forgetting that a service provider may re-mark or clear DSCP at its edge. Ask what it honours before relying on markings across its network.
- Classifying only by port number when applications share ports or use random ones.
- Relying on CoS across routers, where the VLAN tag is removed.

### Key ideas

- Classification sorts packets into classes. Marking writes the class into the packet so later devices need not repeat the work.
- CoS is a 3-bit value in the 802.1Q tag and lives only on a layer 2 link. DSCP is a 6-bit value in the IP header and travels end to end.
- Common values: EF 46 for voice, AF41 34 for interactive video, AF21 18 for business data, CS1 8 for low priority, 0 for default. Signaling uses CS3 or CS5 depending on the design.
- A marking is a request. Each device must be configured to give it the treatment you intend.
- A trust boundary keeps users from marking their own traffic as important.

### Key terms

- **Classification**: sorting traffic into groups so each can be treated differently.
- **Marking**: setting a value in a packet header that records its class.
- **DSCP**: the 6-bit value in the IP header used to mark traffic.
- **CoS**: the 3-bit value in an 802.1Q tag used to mark traffic at layer 2.
- **Class map**: a Cisco IOS object that defines which packets belong to a class.
- **Trust boundary**: the point where markings from a device are accepted or replaced.

## Lesson 3: Queuing

Once traffic is classified and marked, something has to act on it. That something is the queuing policy on the interface where congestion happens. When packets arrive faster than the interface can send them, they wait in line, and the **queuing** rule decides which waiting packet goes next. This lesson explains why a single line is a problem, how several queues and a scheduler solve it, and how to read and build a Cisco policy that protects voice.

### The problem with one line

The simplest queue is **FIFO**, first in, first out: packets leave in the order they arrived. It is fair in a trivial sense and wrong for mixed traffic. Suppose the WAN interface of our branch router has a backup upload filling the queue with large 1,500-byte packets. A voice packet, only about 200 bytes, arrives and waits behind perhaps fifty of them. On a 20 Mbps link, sending 1,500 bytes takes about 0.6 ms, so fifty packets take around 30 ms. That delay is not constant: if the queue holds ten packets one moment and fifty the next, the voice packet's wait changes with it. FIFO has therefore added both delay and jitter to the call.

When the queue completely fills, a new packet has nowhere to wait and is discarded. This is **tail drop**, and it does not care whether the packet was a voice packet or a piece of a backup.

### Several queues and a scheduler

The fix is to give each traffic class its own queue and place a **scheduler** in front of the interface. The scheduler is the logic that picks which queue to take the next packet from. Voice packets then wait only behind other voice packets, and the backup can fill its own queue without harming anyone else. The classification you built in the last lesson decides which queue each packet joins, which is why a policy that uses the markings has to come before the queue.

Different schedulers make different promises. The two you need to know are priority and guaranteed bandwidth. Think of a supermarket with an express till for customers with few items and ordinary tills for everyone else: the express till serves its short line first, but the shop limits who may use it so the other tills are not left idle.

**Priority queuing** serves one queue first, always. If a voice packet is waiting, it is sent next, regardless of what the other queues hold. Voice therefore waits only for the packet that is already being transmitted and for any voice packets ahead of it, which keeps delay and jitter very low. The danger is starvation: if the priority queue never emptied, the other queues would never be served. To prevent this, a priority queue is limited to a fixed share of the link, and traffic above that share is dropped while the link is congested.

**Class-based weighted fair queuing (CBWFQ)** gives each class a guaranteed minimum share of the bandwidth. During congestion, the scheduler serves the queues in proportion to their shares. A class that is not using its share lets others borrow it, so no bandwidth is wasted. CBWFQ protects the middle classes, such as business applications, but by itself offers no strict low-delay treatment.

Cisco's **low latency queuing (LLQ)** combines both: one strict priority queue for voice, plus CBWFQ classes with guaranteed shares for the rest. It is the standard design for a link that carries voice.

### Dropping smartly before the queue is full

Tail drop has a side effect. When a queue overflows, many TCP flows lose packets at the same moment, all slow down together, and the link goes quiet, and then they all speed up and overflow it again. **Weighted random early detection (WRED)** avoids this. As a queue starts to fill, WRED begins to drop a few packets at random, with a higher chance for lower-priority traffic, such as AF drop precedence 3 before drop precedence 1. Individual TCP senders notice the loss and slow down gradually, so the queue never reaches the point of overflow. WRED is used on queues of TCP traffic. It does not belong on a voice priority queue, and RFC 4594 says active queue management should not be applied to EF flows, because voice does not slow down when it loses a packet.

### Where queuing is applied

Queuing acts on traffic that is leaving an interface, because that is where packets wait. The policy is attached to the outbound direction of the congested interface, usually the WAN-facing one. Putting a queuing policy on an interface that never congests does nothing, and putting it on the inbound side does not help, since the packets have already crossed the bottleneck by then. A router with a LAN port and a WAN port may need the policy only on the WAN port, and only in the outbound direction. If the return traffic from the head office is also congested, the head office router needs its own outbound policy, because each direction of a link is queued separately.

### In practice

This policy map gives voice a priority queue, guarantees bandwidth to signaling and business data, and leaves the rest as best effort. It uses the class maps from lesson 2, plus a class for business data:

```text
policy-map WAN-OUT
 class VOICE
  priority percent 20
 class SIGNALING
  bandwidth percent 5
 class BUSINESS-DATA
  bandwidth percent 40
 class class-default
  fair-queue
```

The `priority percent 20` line creates the strict priority queue and limits voice to 20% of the link under congestion. At 20 Mbps that is 4 Mbps, enough for about forty calls at roughly 100 kbps each, which is more than a twenty-person branch needs. Size the share from the number of calls you expect, not from a habit. The `bandwidth percent` lines set the guaranteed minimums, and `fair-queue` shares what remains evenly among the flows in the default class. The total of priority and bandwidth percentages must stay within what the platform allows, and on many Cisco IOS releases the default limit is 75% of the interface bandwidth, with the rest kept for unclassified and routing traffic, and some newer releases allow more. Check the documentation for your platform and release.

Attach the policy to the interface in the outbound direction, then check it:

```text
interface GigabitEthernet0/0/1
 service-policy output WAN-OUT
!
show policy-map interface GigabitEthernet0/0/1
```

The show command lists each class with the number of packets that matched it, how many were dropped, and the offered and sent rates. If the VOICE class shows zero matched packets during a call, the problem is in classification or marking, and the queue is not at fault. If it shows drops, the voice share is too small or something other than voice is in it.

{{visual:qos-priority-queue}}

The diagram shows several classes waiting at one interface. Follow a voice packet and watch it move ahead of a bulk packet that arrived earlier, then notice the cap that stops the priority queue from taking the whole link.

### Common mistakes

- Giving the priority queue too large a share, or putting anything but voice in it.
- Attaching the policy in the wrong direction. Queuing acts on traffic leaving the interface.
- Configuring queues on interfaces that never congest while ignoring the one that does.
- Forgetting to check counters after a change. A policy that matches nothing looks fine in the configuration and does nothing.
- Using WRED on a voice queue, where dropping a packet early only damages the call.

### Key ideas

- A single FIFO queue makes small, urgent packets wait behind large bulk packets, which adds delay and jitter.
- Each class gets its own queue, and a scheduler decides which to serve.
- A priority queue is served first and is capped so it cannot starve other traffic. CBWFQ guarantees each class a minimum share. LLQ combines the two.
- WRED drops some packets early so TCP senders slow down before the queue overflows.
- Apply queuing on the outbound side of the congested interface, and verify with the per-class counters.

### Key terms

- **FIFO**: first in, first out, one queue served in arrival order.
- **Scheduler**: the logic that picks the next queue to send from.
- **LLQ**: a strict priority queue combined with class-based guaranteed bandwidth.
- **CBWFQ**: class-based weighted fair queuing, which guarantees a bandwidth share to each class.
- **Tail drop**: discarding new packets because a queue is full.
- **WRED**: dropping some packets early, favouring higher-priority classes, to avoid a full queue.

## Lesson 4: Shaping and policing

Queuing decides the order in which packets leave a busy interface. It cannot help when the link's real limit is lower than the speed of the interface. Suppose a provider sells your branch a 100 Mbps service but connects it to a 1 Gbps Ethernet port. Your router happily sends at 1 Gbps, the provider's equipment accepts 100 Mbps and drops the rest, and it drops without caring that some of those packets were voice. **Shaping** and **policing** are the two tools that control the rate of traffic so that this does not happen. This lesson explains how each works, how they differ, and when to use which.

### Why a rate must be controlled

Rate limits turn up in several places. A carrier sells you a contracted rate lower than the port speed. A department's guest Wi-Fi should never take more than 5 Mbps. A branch should not let one noisy class use the whole link. In each case there is a number, and traffic above it must either wait or go away. The question is which, and who decides.

If your router does not control the rate, the next device does, and it knows nothing about your classes. A provider's policer sees a stream of packets with no sense of which are phone calls, so it drops voice and backup packets in equal proportion. That is the outcome QoS exists to avoid. Controlling the rate yourself means the decision is made where your QoS policy lives.

### How the token bucket measures a rate

Both tools measure traffic with a **token bucket**. Picture a bucket that receives tokens at a steady speed equal to the allowed rate, the **committed information rate (CIR)**. The bucket can hold only a limited number of tokens, which sets the **burst** size. Each packet must take tokens equal to its size before it can be sent. If the bucket holds enough, the packet **conforms** and is sent. If it does not, the packet **exceeds** the rate and something has to be decided.

The bucket explains why short bursts are allowed. After a quiet period the bucket is full, so a burst of packets can pass at line speed until the tokens run out. Over a longer time, the average cannot exceed the token rate. A larger burst size means more tolerance for bursts and a looser limit over short times.

### Policing: act immediately

A **policer** checks each packet against the bucket and acts at once. Conforming packets are sent. Exceeding packets are dropped, or re-marked with a lower-priority DSCP and then sent. A policer has no buffer, so it adds no delay. The cost is that it drops packets abruptly, and a TCP sender sees those losses as congestion, slows down sharply, and then ramps up again, which gives a sawtooth throughput.

Providers use policers to enforce a contract: traffic above what you bought is discarded or demoted. For example, if you buy 100 Mbps and send 130 Mbps for a few seconds, the policer lets the first 100 Mbps worth of tokens through and drops roughly the surplus 30 Mbps, whichever classes those packets belong to. You use a policer when you want a hard cap, for example on guest traffic or on a class such as bulk, or when you accept a re-mark instead of a drop.

### Shaping: hold and send later

A **shaper** uses the same bucket, but when a packet exceeds the rate it is placed in a queue and sent later, when tokens are available. The output is smoothed to the configured rate. Shaping therefore adds delay to the excess traffic, but drops far fewer packets, and TCP flows adapt more gently. On routers, shaping is configured on traffic leaving an interface, which is where a device can hold packets back, and the examples in this lesson apply it outbound only.

The valuable property of shaping is that it moves the queue. When your router shapes to 100 Mbps, the queue builds inside your router, where you have a queuing policy that puts voice first. When it does not, the queue builds inside the provider's equipment, where your policy does not apply.

### Shape first, then queue

These ideas combine into a design used on nearly every WAN edge: a **parent** policy shapes all traffic to the contracted rate, and a **child** policy inside it does the class-based queuing from the last lesson. The shaper makes the router believe the link is 100 Mbps, so the queue forms in the router, and the queuing policy decides what leaves first. The shaper rate should be set at or slightly below the real rate, because anything above it goes into the provider's policer.

### In practice

The branch has a 100 Mbps service on a 1 Gbps port. The parent policy shapes to 100 Mbps and nests the `WAN-OUT` policy from lesson 3:

```text
policy-map SHAPE-100M
 class class-default
  shape average 100000000
  service-policy WAN-OUT
!
interface GigabitEthernet0/0/1
 service-policy output SHAPE-100M
```

`shape average 100000000` sets the shaping rate in bits per second, so this is 100 Mbps. The `service-policy WAN-OUT` line inside the class attaches the child. After applying it, `show policy-map interface GigabitEthernet0/0/1` shows the shaper's rate, how many packets were delayed, and the queue counters for each child class.

A policer capping guest traffic could look like this, with a rate chosen as an example:

```text
policy-map GUEST-LIMIT
 class GUEST
  police cir 5000000 conform-action transmit exceed-action drop
```

Here `cir 5000000` is 5 Mbps, and packets above it are dropped. Syntax, defaults and burst-size settings vary by platform and software version, so check the documentation for your device before using these lines.

Remember that providers may measure the rate differently. Some count the layer 2 header and some do not, so a link shaped at exactly the contracted rate can still be policed. Ask the provider how it measures, and leave a small margin.

### Common mistakes

- Shaping to the port speed instead of the contracted service rate, so the provider does the dropping.
- Using a policer on loss-sensitive traffic when a shaper would do.
- Trying to shape inbound traffic on a router. The shaping in this lesson is applied on the way out.
- Setting the rate without allowing for layer 2 overhead or for how the provider counts.
- Setting a very small burst size, so normal traffic that arrives in bursts is dropped even though the average is well below the limit.

### Key ideas

- A link's real limit is often lower than its port speed. Without rate control, the provider's device drops traffic and ignores your priorities.
- Both tools use a token bucket: tokens arrive at the committed rate, packets spend them, and the bucket size sets the allowed burst.
- A policer drops or re-marks excess traffic at once and adds no delay. A shaper queues the excess and sends it later, adding delay and avoiding drops.
- The router shaping in this lesson is applied outbound and moves the queue into your own device.
- The standard WAN design is a shaper at the contracted rate with the queuing policy nested inside it.

### Key terms

- **Policing**: enforcing a rate by dropping or re-marking traffic above it.
- **Shaping**: smoothing traffic to a rate by buffering the excess.
- **CIR**: committed information rate, the rate a customer is promised or allowed.
- **Burst**: an amount of traffic allowed above the average rate for a short time.
- **Token bucket**: a counter model used to decide whether a packet conforms to a rate.
- **Parent and child policy**: a policy map nested inside another, such as a queuing policy inside a shaper.

## Lesson 5: Design an end-to-end QoS policy

Classification, marking, queuing and shaping are tools. A design decides which tools to use, where, and with what numbers. A QoS policy works only if every hop on the path agrees on what the markings mean, so the design has to be planned for the whole path and written down. This lesson walks through that process using our branch, which has IP phones, video meetings, business applications and nightly backups, and ends with how to prove the result.

### Start from the business, not the devices

Begin with a list of the applications that cross the network and a ranking by how much the business suffers when each is slow. A dropped phone call to a customer is costly. A backup that takes ten minutes longer costs nothing. Guest Wi-Fi may matter least. This ranking becomes your classes.

Keep the number of classes small. Every class is something the whole team must remember, configure on every device and troubleshoot. RFC 4594 suggests starting with three or four user classes and adding more only when a real need appears. A design with fifteen classes tends to end up with classes nobody can explain, and traffic marked into the wrong ones. When two applications would receive the same treatment, they belong in one class.

### Measure a baseline first

Before changing anything, record what the network does today: delay, jitter and loss for a test call, utilisation of the WAN link at its busiest, and the drop counters on the WAN interface. Without these numbers you cannot show that the policy helped, and you may not notice that it made something worse. Take the measurements during busy hours, not on a quiet morning. A simple way is to run a test call between two sites while the heaviest regular job, such as the nightly backup or a software update, is running, and record what the call sounds like and what the phone system's quality report shows. Keep the results with the date, because you will compare against them later.

### Mark at the edge, trust inside

Classify and mark as close to the source as possible, at the trust boundary you chose in lesson 2. For the branch, that is the access switch ports: the phones' markings are trusted, laptops are reset to default, and a policy marks the backup server's traffic as low priority. From there on, every router and switch only has to read the DSCP value, which is cheap and consistent.

Then each hop on the path needs a matching treatment. The access switches, the distribution layer, the WAN router and any cloud or provider edge each need to treat EF as voice, AF41 as video and so on. A single device that ignores the markings, or re-marks them to 0, breaks the chain from that point forward.

### Put the heavy work at bottlenecks

Marking happens everywhere, but queuing, shaping and policing only matter where a link can congest. A 10 Gbps core link that runs at 5% load does not need an elaborate policy. The WAN edge, a slow uplink, an oversubscribed switch port, and any point where many fast links feed one slower one, do. Find those points from your utilisation measurements and configure them first.

If you use a carrier service such as MPLS, add one more task: ask what classes it supports, how it maps your DSCP values into them, and how much bandwidth each class gets. Lesson 6 covers this.

### Write the policy down

The document the whole team works from is a table: class name, DSCP marking, treatment and bandwidth share. It lets a new engineer configure a device correctly without guessing, and lets you compare any device's configuration against the intended design. When a user reports a problem six months later, the table tells you at once what treatment their traffic should be getting, so you know what to check.

| Class | DSCP | Treatment |
| --- | --- | --- |
| Voice | EF (46) | Priority queue, up to 20% of the link |
| Video | AF41 (34) | Guaranteed 20% |
| Signaling | CS3 (24) | Guaranteed 5% |
| Business data | AF21 (18) | Guaranteed 30% |
| Everything else | Default (0) | Fair queue with the remaining bandwidth |
| Backups | CS1 (8) | Low-priority class, capped during business hours |

The shares here are examples. They have to be sized from your real traffic and add up to no more than the link allows.

### Verify with the same measurements

When the policy is live, repeat the baseline measurements and compare. A good test is the one that started the problem: place a test call while a large backup is running, and check whether the call stays clean. Use `show policy-map interface` on the WAN router to see per-class counters and drops. A voice class with matched packets and no drops, and a backup class with drops, is the policy doing exactly what you designed.

To confirm that markings survive the path, capture packets at the far end. If voice packets arrive with DSCP 46, the chain is intact. If they arrive with DSCP 0, something along the way is clearing the marking, so work backwards hop by hop, comparing captures, until you find the device that does it.

### In practice

A small business with two sites follows these steps. It lists its applications and finds four that matter: phones, video meetings, an order-entry system and backups. It records baseline test-call results during the afternoon backup, which show voice jitter above 60 ms. It configures the access switches to trust the phones and mark the backup server's traffic as CS1. It builds the `WAN-OUT` queuing policy and nests it inside a shaper at the contracted rate on the WAN router at each site. Then it repeats the test call during a backup, and jitter falls below 10 ms. It saves the policy table and the test results with the network documentation, so the next engineer knows what was intended and what was achieved.

### Common mistakes

- Configuring only the WAN router and leaving the LAN unmarked, so the router has nothing to classify on.
- Letting the number of classes grow until no one can explain them.
- Copying a policy from another site without checking its link speeds and traffic mix.
- Declaring success without measuring, or testing only when the network is quiet.
- Forgetting to update the policy table when the policy changes, so the document and the devices disagree.

### Key ideas

- A QoS design starts from a ranking of applications by business impact and yields a small number of classes.
- Measure a baseline before the change and repeat the same measurements afterwards.
- Mark at the edge, trust the markings inside, and make every hop treat each marking in the same way.
- Queuing, shaping and policing belong at bottlenecks such as WAN edges and slow uplinks.
- Write the policy as a table of class, marking, treatment and share, and verify with counters and packet captures.

### Key terms

- **End-to-end QoS**: a policy applied consistently at every hop on a path.
- **Baseline**: measurements taken before a change, used for comparison.
- **Traffic class**: a group of traffic that gets the same treatment.
- **Per-hop behaviour**: the treatment a device gives packets of a given class.
- **Policy table**: a document listing each class, its marking and its treatment.

## Lesson 6: QoS in the WAN and with providers

Everything so far happened on equipment you own. The WAN is different: the link is slower and shared, and part of the path belongs to a service provider whose devices you do not configure. This is where QoS matters most and where plans most often fail. This lesson explains what changes when your traffic leaves your network, what to ask the provider, and how to keep the policy working across tunnels and the internet.

### The WAN edge is the bottleneck

A LAN link runs at 1 Gbps or more, while a branch circuit may carry 50 Mbps. Queuing only has an effect where a link is congested, so the WAN edge router is usually where your policy does its real work. Most of the design effort goes there, and the LAN mostly has to classify and mark correctly. Consider the numbers: if forty users on 1 Gbps ports each start a download, up to 40 Gbps of demand is aimed at a 50 Mbps exit, so the exit queue fills in a fraction of a second and whatever policy sits there decides who is served.

### Shape to the contracted rate

A carrier handoff is often a fast port carrying a slower service: a 1 Gbps Ethernet port with a 100 Mbps contract. If your router sends at port speed, the provider drops the excess without regard to your classes, as lesson 4 explained. So the WAN router shapes outbound traffic to the contracted rate and attaches the queuing policy beneath the shaper. The queue then forms in your router, where voice goes first, and the provider receives only what the contract allows.

### What the provider does with your markings

A private carrier service such as MPLS, which you met earlier in this path, usually offers a small set of provider classes, each with its own treatment. Your DSCP values must be mapped into them. Some providers trust your markings and use them directly. Others re-mark at their edge, based on a mapping agreed in the contract, or according to which class you bought. A provider may also clear DSCP for traffic it does not recognise, so voice leaves your router as EF and arrives as 0, which sends it into the best-effort class.

Each provider class is typically sold with its own bandwidth share. If you send more into a class than you bought, the excess may be dropped or demoted into a lower class. So the mapping, the class sizes and the behaviour above the limit are all things to get in writing, and to check by capture after the service is installed. Also ask whether the classes apply in both directions, since some services give the real-time class only on traffic sent toward the provider's core.

The mapping from your classes to the provider's might look like this for three provider classes:

| Your class | DSCP | Provider class |
| --- | --- | --- |
| Voice and video | EF (46), AF41 (34) | Real-time |
| Signaling and business data | CS3 (24), AF21 (18) | Business |
| Everything else, backups | 0, CS1 (8) | Best effort |

### The public internet makes no promises

Across the internet, nobody is bound to honour your DSCP values, and many networks clear or ignore them. Your markings are therefore useful only on your own side. You can still shape and prioritise on your own egress, which controls what enters the congested link and puts voice ahead of backups there, but you cannot control the path beyond it. Where voice quality matters across the internet, organisations often use an SD-WAN, which measures the real delay and loss of each path and steers voice onto the best one.

### Inbound traffic is harder

QoS acts on traffic you send. Traffic arriving from the WAN has already crossed the bottleneck by the time your router sees it, so a queue on your inbound interface cannot make room on the provider's side. The usual tools are an agreement with the provider about how it treats traffic heading to you, and, for internet circuits, shaping inbound traffic to slightly below the link rate so the queue forms on your device rather than upstream. The second approach is an approximation and works best for TCP.

### Tunnels hide the marking

When traffic is carried inside an IPsec tunnel or an SD-WAN overlay, the original packet is wrapped in a new one, and the network between the sites sees only the outer header. If the outer header does not carry the DSCP, the WAN cannot act on it. RFC 4301 has an IPsec tunnel copy the inner DS field into the outer header, but other overlays, including SD-WAN products, behave differently, so check the platform you use. Also, for IPsec, the router should classify before it encrypts, because afterwards the ports and addresses are no longer readable.

### In practice

The branch from lesson 5 has a 1 Gbps handoff to a carrier, and pays for a 100 Mbps service with three provider classes. The design has the router shape to 100 Mbps with the queuing policy beneath, and its DSCP mapping follows the table above. Then three steps check it.

1. Ask the provider for its class definitions and DSCP mapping, and confirm them against the contract.
2. Capture packets at the far site during a test call, and check that voice arrives as EF. If it arrives as 0, the provider is re-marking or clearing it, so the mapping needs fixing with them.
3. Run a test call during a large transfer, compare it with the baseline, and check the per-class counters on the router for drops.

Review the policy whenever the circuit speed or the provider's class bandwidths change, because both the shaper rate and the class shares depend on them.

### Common mistakes

- Sending at the port speed of the handoff instead of the contracted rate, so the provider drops traffic with no regard for class.
- Assuming the provider honours your DSCP values without asking for the mapping in writing.
- Sending more traffic into a provider class than was purchased, then wondering why it is dropped or demoted.
- Expecting DSCP markings to mean anything across the public internet.
- Forgetting to copy the DSCP value to the outer header of a tunnel, so the WAN never sees the marking.

### Key ideas

- The WAN edge is the bottleneck, so it is where most of the QoS policy is applied.
- Shape to the contracted rate and nest the queuing policy inside the shaper.
- Providers map your DSCP values into a few provider classes, each sold with its own bandwidth. Agree the mapping in writing and verify it with a capture.
- The public internet gives no guarantee about markings, and inbound traffic cannot be queued after it has crossed the bottleneck.
- Tunnels must copy the inner DSCP to the outer header, or the WAN cannot see the marking.

### Key terms

- **Contracted rate**: the bandwidth a provider agrees to carry, which may be lower than the port speed.
- **Shaper**: a mechanism that holds traffic in a queue to send it at a set rate.
- **Provider class**: one of the traffic classes a carrier offers, each with its own treatment and bandwidth.
- **DSCP remarking**: changing a packet's DSCP value, here to match the provider's classes.
- **Tunnel (overlay)**: a virtual link such as IPsec or an SD-WAN tunnel that carries packets inside other packets.
