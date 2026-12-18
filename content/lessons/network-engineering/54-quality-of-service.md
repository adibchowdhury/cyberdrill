# Module 54: Quality of Service

A network link has a fixed capacity, and when more traffic arrives than the link can send, packets wait in a queue or are dropped. Without any policy, a large file transfer and a voice call are treated the same, and the call suffers. Quality of Service (QoS) is the set of tools that decide which traffic waits, which goes first and which is dropped when a link is busy. This module covers why QoS matters, how traffic is classified and marked, how queues are served, how shaping and policing control rates, and how to design a policy from end to end. Command examples use Cisco IOS style syntax, and other vendors use different commands for the same ideas. Addresses and names are invented examples.

## Lesson 1: Why QoS matters

QoS does not create bandwidth. It decides who gets the bandwidth that exists when there is not enough for everyone.

### Key ideas
- **Congestion is the trigger.** On an idle link, every packet is sent at once and QoS changes nothing. QoS matters only when a queue builds up, usually at a point where a fast network meets a slower one, such as a LAN-to-WAN edge.
- **Four measures of quality.** *Bandwidth* is how much can be sent per second. *Delay* (latency) is how long a packet takes to cross the network. *Jitter* is the variation in that delay. *Packet loss* is the share of packets that never arrive.
- **Different traffic, different needs.** A file transfer tolerates delay and retransmits lost packets. Voice and live video cannot wait for a retransmission, so late or missing packets become gaps and distortion.
- **Rules of thumb for voice.** Cisco's design guidance for voice is about 150 ms or less of one-way delay, about 30 ms or less of jitter and under 1% packet loss. Treat these as targets to design toward, and check your vendor's current guidance.
- **QoS is a policy, not a switch.** You decide which traffic matters, write that down, and then configure devices to enforce it consistently.

### In practice
A branch has a 20 Mbps WAN link. When a staff member uploads a large backup, the upload fills the link, the router's queue grows, and voice packets sit behind the backup packets. Callers hear choppy audio even though the link is "up". Adding bandwidth may help for a while, but backups tend to grow to use whatever exists. A QoS policy that sends voice first and limits the backup is usually cheaper and more lasting.

You can see drops on a congested interface with a command such as:

```text
show interfaces GigabitEthernet0/0/1
```

Look for output drops and a growing queue. A rising drop counter on the WAN interface during busy hours is evidence that congestion, not a fault, is the problem.

### Common mistakes
- Treating QoS as a fix for a link that is simply too small all day.
- Applying QoS only at one device. Quality is limited by the weakest point on the path.
- Measuring only average usage. Short bursts can cause drops while the five-minute average looks calm.
- Prioritising everything. If every application is "high priority", none is.

### Key terms
- **QoS**: tools that treat different traffic differently when a link is congested.
- **Congestion**: more traffic arriving than a link can send.
- **Latency**: the time a packet takes to cross the network.
- **Jitter**: variation in latency between packets.
- **Packet loss**: packets that are dropped and never arrive.

## Lesson 2: Classification and marking

Before a device can treat traffic differently, it has to recognise which traffic is which. That is classification. Marking writes the result into the packet so that later devices do not have to work it out again.

### Key ideas
- **Classification** sorts packets into classes by what is in them: source or destination address, protocol and port, an existing marking, or, on some devices, the application.
- **Marking** sets a value in the packet header. At layer 2, an 802.1Q VLAN tag carries a 3-bit Class of Service (CoS) value from 0 to 7, defined by 802.1p. At layer 3, the IP header carries a 6-bit Differentiated Services Code Point (DSCP) value from 0 to 63 (RFC 2474).
- **Well-known DSCP values.** Expedited Forwarding (EF, value 46) is used for voice media (RFC 3246). Assured Forwarding classes such as AF41 (34) are commonly used for interactive video, and AF21 (18) for transactional data (RFC 2597). Class Selector CS3 (24) is commonly used for call signaling. Default Forwarding (0) is ordinary best-effort traffic. Common practice varies by organisation, so follow your own written policy.
- **Per-hop behaviour.** DSCP does nothing by itself. Each device along the path must be configured to give that marking the treatment you intend.
- **The trust boundary.** A device trusts markings from a source it controls, such as a managed IP phone, and re-marks traffic from sources it does not, such as a user's laptop. Without a boundary, anyone could mark their own traffic as high priority.
- **Layer 2 markings are lost at routers.** A CoS value lives in the VLAN tag, which a router removes when it routes the packet. Map CoS to DSCP at the edge so the intent survives.

### In practice
On Cisco IOS devices, the Modular QoS CLI describes classification with a class map:

```text
class-map match-any VOICE
 match dscp ef
class-map match-any SIGNALING
 match dscp cs3
class-map match-any BULK
 match access-group name BACKUP-TRAFFIC
```

The names `VOICE`, `SIGNALING`, `BULK` and `BACKUP-TRAFFIC` are examples. A class map only sorts traffic. Nothing happens to the packets until a policy map uses the classes.

On a switch, you place the trust boundary on the port where the phone connects. The exact commands depend on the platform, so check its documentation. The principle is to trust the phone's marking and re-mark or ignore what the laptop behind it sends.

### Common mistakes
- Trusting markings from every device, which lets users promote their own traffic.
- Marking traffic as EF that is not voice, which crowds out the real voice.
- Forgetting that markings can be cleared or changed by an ISP. Many providers re-mark traffic at their edge, so ask what they honour.
- Classifying only by port number when applications share ports or use random ones.

### Key terms
- **Classification**: sorting traffic into groups so each can be treated differently.
- **Marking**: setting a value in a packet header that records its class.
- **DSCP**: the 6-bit value in the IP header used to mark traffic.
- **CoS**: the 3-bit value in an 802.1Q tag used to mark traffic at layer 2.
- **Trust boundary**: the point where markings from a device are accepted or replaced.

## Lesson 3: Queuing

When a link is busy, packets wait in a queue. Queuing is the rule for which waiting packet is sent next.

{{visual:qos-priority-queue}}

### Key ideas
- **FIFO (first in, first out)** sends packets in arrival order. It is simple, and it makes voice wait behind whatever came first.
- **Several queues.** A QoS policy puts each class in its own queue. A scheduler then decides which queue to serve next.
- **Priority queuing.** A priority queue is always served first, so its traffic sees little delay. This is how voice is usually protected. Because a priority queue could starve everything else, it is normally limited to a set share of the link.
- **Class-based weighted fair queuing (CBWFQ).** Each class is guaranteed a minimum share of bandwidth during congestion. Unused bandwidth can be borrowed by other classes.
- **Low latency queuing (LLQ).** Cisco's name for CBWFQ plus a strict priority queue. Voice goes in the priority queue, and other classes get guaranteed shares.
- **Tail drop and early drop.** When a queue is full, new packets are dropped (tail drop). Weighted random early detection (WRED) drops a few packets earlier, with a higher chance for lower-priority traffic, so that TCP senders slow down before the queue overflows.
- **Queues only matter at congestion.** Queuing policy is applied on the outbound interface where the bottleneck is.

### In practice
This policy map gives voice a priority queue, guarantees bandwidth to signaling and business data, and leaves the rest as best effort:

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

The `priority percent 20` line limits voice to 20% of the link even when it is congested, so voice cannot starve other traffic. The percentages are examples. Size them from the measured voice call count and your own needs, and keep the total within what the platform allows.

Attach it to the interface in the outbound direction:

```text
interface GigabitEthernet0/0/1
 service-policy output WAN-OUT
```

Then confirm that traffic matches the classes:

```text
show policy-map interface GigabitEthernet0/0/1
```

The output lists each class with packet counts and drops. If the voice class shows zero packets during a call, the classification or marking is wrong, not the queue.

### Common mistakes
- Giving the priority queue too large a share, or putting non-voice traffic in it.
- Applying the policy in the wrong direction. Queuing acts on traffic leaving the interface.
- Configuring queues on interfaces that never congest, while ignoring the one that does.
- Not checking counters after a change.

### Key terms
- **Queue**: a waiting line of packets for an interface.
- **Scheduler**: the logic that picks the next queue to send from.
- **LLQ**: a strict priority queue combined with class-based guaranteed bandwidth.
- **CBWFQ**: class-based weighted fair queuing, which guarantees a bandwidth share to each class.
- **WRED**: dropping some packets early, favouring higher-priority classes, to avoid a full queue.

## Lesson 4: Shaping and policing

Queuing handles a busy link. Shaping and policing control how fast traffic is allowed to go, which matters when a link's real limit is lower than its physical speed.

### Key ideas
- **Why rates need controlling.** An Ethernet port may run at 1 Gbps while the service you bought from a provider is 100 Mbps. Traffic above 100 Mbps is dropped by the provider, with no regard for your priorities, unless you slow it down first.
- **Policing** measures the rate and acts at once on traffic above it: it drops the excess or re-marks it to a lower class. It does not buffer, so it adds no delay, but it can cause drops and TCP retransmissions.
- **Shaping** buffers excess traffic and sends it later, smoothing the flow to the configured rate. It adds some delay but drops less. Shaping works only on outbound traffic.
- **Token bucket.** Both use a token bucket. Tokens arrive at the committed rate, a packet needs tokens to be sent, and a burst allowance lets short bursts through. Traffic that finds no tokens is dropped or re-marked (policing) or queued (shaping).
- **Where each is used.** A common use of shaping is on the customer side of a WAN link, so that the queue is in your device where your QoS policy applies, rather than in the provider's network where it does not. Policing is used by providers to enforce a contract, and by customers to cap a class such as guest traffic.
- **Shape first, then queue.** A common design is a parent shaper at the contracted rate with the queuing policy as a child. That way the queue builds in your router and the priority rules apply.

### In practice
A branch has a 100 Mbps service on a 1 Gbps port. The policy shapes to 100 Mbps and applies the queuing policy inside it:

```text
policy-map SHAPE-100M
 class class-default
  shape average 100000000
  service-policy WAN-OUT
!
interface GigabitEthernet0/0/1
 service-policy output SHAPE-100M
```

A policer on guest traffic might look like this, with a rate and action chosen as an example:

```text
policy-map GUEST-LIMIT
 class GUEST
  police cir 5000000 conform-action transmit exceed-action drop
```

Here `cir` is the committed information rate in bits per second. Syntax and defaults vary by platform and software version, so check the documentation for your device.

### Common mistakes
- Shaping to the port speed instead of the contracted service rate, so the provider does the dropping.
- Using a policer on traffic that is sensitive to loss when a shaper would do.
- Forgetting that shaping applies only on outbound traffic.
- Setting a rate without counting layer 2 overhead, or without checking how the provider measures the rate.

### Key terms
- **Policing**: enforcing a rate by dropping or re-marking traffic above it.
- **Shaping**: smoothing traffic to a rate by buffering the excess.
- **CIR**: committed information rate, the rate a customer is promised or allowed.
- **Burst**: an amount of traffic allowed above the average rate for a short time.
- **Token bucket**: a counter model used to decide whether a packet conforms to a rate.

## Lesson 5: Design an end-to-end QoS policy

A QoS design works only if every hop on the path agrees on what the markings mean. This lesson puts the parts together into a plan.

### Key ideas
- **Start with the business.** List the applications, rank them by how much the business suffers when they are slow, and decide how many classes you need. Fewer classes are easier to run. Many networks use between four and eight.
- **Measure before and after.** Record baseline delay, jitter, loss and utilisation, so you can show whether the policy helped.
- **Mark at the edge.** Classify and mark as close to the source as possible, at the trust boundary, then let the rest of the network trust those markings.
- **Treat each hop consistently.** Access switches, the distribution layer, the WAN router and any cloud or provider edge each need a matching treatment of the same markings.
- **Place the heavy work at bottlenecks.** Queuing, shaping and policing go where speed drops or links are shared, usually WAN edges and uplinks.
- **Check the provider.** If you use a carrier service such as MPLS, ask which classes it supports and how it maps your DSCP values into its own.
- **Write it down.** A table of class name, DSCP value, treatment and bandwidth share is the document the whole team works from.

### In practice
Here is a small policy table for a branch with voice, video, business applications and backups:

| Class | DSCP | Treatment |
|---|---|---|
| Voice | EF (46) | Priority queue, up to 20% of the link |
| Video | AF41 (34) | Guaranteed 20% |
| Signaling | CS3 (24) | Guaranteed 5% |
| Business data | AF21 (18) | Guaranteed 30% |
| Everything else | 0 | Fair queue with remaining bandwidth |
| Backups | CS1 (8) | Low-priority class, capped during business hours |

The shares are examples and need to match your real traffic.

To verify, place a test call while a large transfer runs and compare results with your baseline. Use `show policy-map interface` to check counters and drops per class, and a packet capture to confirm that voice packets leave with DSCP 46. If the capture shows DSCP 0, the marking is being lost before that point, so work backwards towards the source.

### Common mistakes
- Configuring only the WAN router and leaving the LAN unmarked.
- Letting the number of classes grow until no one can explain them.
- Copying a policy from another site without checking its link speeds and traffic mix.
- Declaring success without measuring, or testing only when the network is quiet.

### Key terms
- **End-to-end QoS**: a policy applied consistently at every hop on a path.
- **Baseline**: measurements taken before a change, used for comparison.
- **Traffic class**: a group of traffic that gets the same treatment.
- **Per-hop behaviour**: the treatment a device gives packets of a given class.
- **Policy table**: a document listing each class, its marking and its treatment.

## Lesson 6: QoS in the WAN and with providers

The WAN is where QoS matters most, because the link is slower and shared, and part of the path belongs to someone else. This lesson covers what changes when your traffic leaves your own network.

### Key ideas
- **The WAN edge is the bottleneck.** A LAN link may run at 1 Gbps or more, while a branch internet or carrier circuit may offer 50 Mbps. Queuing only has an effect where a link is congested, so the WAN edge is usually where your policy does its real work.
- **Shape to the contracted rate.** A carrier handoff may be a 1 Gbps port that carries only a 100 Mbps service. If the router sends at port speed, the provider drops the excess without regard to your classes. Shape outbound traffic to the contracted rate, and attach the queuing policy to that shaper, so your router decides what waits and what is dropped.
- **Markings may not survive.** A private carrier service such as MPLS usually has its own small set of classes. The provider maps your DSCP values into them, often by trusting or re-marking at the edge, and you must agree which of your values go to which class. Some providers re-mark or clear DSCP for traffic they do not recognise.
- **Provider classes are bought, not assumed.** A carrier typically sells each class with its own bandwidth share. Traffic above what you bought in a class may be dropped or demoted to a lower class.
- **The public internet gives no guarantee.** Across the internet, no one is bound to honour your DSCP values, and many networks ignore or clear them. You can still shape and prioritise on your own egress, which controls what enters the congested link, but you cannot control the path beyond it.
- **Inbound traffic is harder to control.** You queue what you send. Traffic arriving from the WAN has already crossed the bottleneck by the time your router sees it. Shaping inbound traffic to just under the link rate, or agreeing a policy with the provider, are the usual tools.
- **Overlays add a layer.** With IPsec or SD-WAN tunnels, the original DSCP value may be hidden inside the encrypted packet. Devices usually copy it into the outer header so the policy can still act on it. Check that your platform does this.

### In practice
A branch has a 1 Gbps handoff to a carrier but pays for a 100 Mbps service with three provider classes: real-time, business and best effort. A workable design looks like this:

| Your class | DSCP | Provider class |
|---|---|---|
| Voice and video | EF (46), AF41 (34) | Real-time |
| Signaling and business data | CS3 (24), AF21 (18) | Business |
| Everything else, backups | 0, CS1 (8) | Best effort |

On the branch router, shape outbound traffic to 100 Mbps and apply the queuing policy beneath the shaper. Voice gets priority treatment inside its share, business data a guaranteed share, and backups the leftover.

Verify the design in three steps:
1. Ask the provider for its class definitions and how it maps DSCP values, and confirm them in the contract.
2. Capture packets at the far site and check that voice still arrives as EF. If it arrives as 0, the provider is re-marking or clearing it, so the mapping needs fixing.
3. Run a test call during a large transfer, and compare it with your baseline. Check the per-class counters on the router for drops.

Review the policy when you change the circuit speed or the provider's class bandwidths, because the shaper rate and class shares depend on both.

### Common mistakes
- Sending at the port speed of the handoff instead of the contracted rate, so the provider drops traffic with no regard for class.
- Assuming the provider honours your DSCP values without asking for the mapping in writing.
- Sending more traffic into a provider class than was purchased, then wondering why it is dropped or demoted.
- Expecting DSCP markings to mean anything across the public internet.
- Forgetting to copy the DSCP value to the outer header of a tunnel, so the WAN never sees the marking.

### Key terms
- **Contracted rate**: the bandwidth a provider agrees to carry, which may be lower than the port speed.
- **Shaper**: a mechanism that holds traffic in a queue to send it at a set rate.
- **Provider class**: one of the traffic classes a carrier offers, each with its own treatment and bandwidth.
- **DSCP remarking**: changing a packet's DSCP value, here to match the provider's classes.
- **Tunnel (overlay)**: a virtual link such as IPsec or an SD-WAN tunnel that carries packets inside other packets.
