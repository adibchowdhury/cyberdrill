# Module 55: Voice and Video Networks

Phone calls and video meetings now run over the same network as email and web pages. Unlike a web page, a call is judged by how it sounds while it happens: a half-second pause or a burst of missing packets is heard at once. This module follows an invented company, Brightwater Insurance, as it moves its headquarters to IP phones. It covers how voice over IP (VoIP) turns speech into packets, how SIP sets up calls, which network conditions damage quality, how voice VLANs and Power over Ethernet (PoE) are used for phones, and how to troubleshoot a bad call. Addresses and extension numbers are invented examples from private and documentation ranges. Settings differ by vendor, so check your phone system's documentation.

## Lesson 1: How VoIP works

Brightwater's old phones ran on their own wiring and their own phone system, and nobody on the network team had to think about them. Now the company is replacing them with IP phones that plug into the ordinary network, and the network team is asked a question it has not faced before: how much capacity do twenty simultaneous calls need, and what will make them sound bad? To answer, you need to know what a call looks like on the wire. By the end of this lesson you should be able to explain how speech becomes packets, why the packets are small and frequent, why they travel over UDP, and how to work out the bandwidth of a call.

### From sound to packets

Your voice is a continuous wave, and a network carries only numbers. A **codec**, short for coder-decoder, measures the sound wave thousands of times a second, turns each measurement into a number and sends the numbers. At the other end, the codec rebuilds a sound wave from them. Different codecs trade quality against bandwidth. **G.711**, the classic telephone codec, produces 64 kbps (kilobits per second) of audio data and sounds clear. **G.729** compresses the same speech to about 8 kbps, which saves bandwidth on slow links but costs some sound quality and needs more processing. Both ends of a call must use a codec they both support, and they agree on it when the call is set up (lesson 2).

The phone does not wait to finish a sentence and then send it. It collects a short slice of audio, typically 20 milliseconds (ms) worth, puts it in a packet and sends it, then does it again. This slice length is the **packetisation interval**. Twenty milliseconds means 50 packets every second in each direction, and with G.711 each packet carries 160 bytes of audio (64,000 bits per second divided by 8 bits per byte divided by 50 packets). Small packets keep the delay low, because the phone never holds audio for long, but they make the headers a large share of what is sent.

### Why audio rides on UDP

Web pages use TCP, which numbers every byte, waits for acknowledgements and resends anything lost. That is the right choice for a page, where every byte must arrive. For a live call it is the wrong choice. If a packet carrying 20 ms of speech is lost, resending it takes at least a round trip, by which time the listener has already heard the next sentence, so the late packet is useless. It is better to skip the gap and carry on. So audio travels in the **Real-time Transport Protocol (RTP)** over **UDP**, which does not resend. RTP (RFC 3550) adds a 12-byte header with a sequence number, so the receiver can put packets back in order and notice gaps, and a timestamp, so it can play them at the right pace and measure timing variation.

### The real bandwidth of a call

Each packet carries more than the audio. The RTP header is 12 bytes, the UDP header is 8 bytes and the IPv4 header is 20 bytes, which is 40 bytes of overhead per packet. For G.711 at 20 ms, each IP packet is 160 + 40 = 200 bytes, sent 50 times a second, which is 200 x 8 x 50 = 80,000 bits per second, or 80 kbps. Ethernet framing adds a little more, and a WAN link adds its own. So a G.711 call needs about 80 kbps at the IP layer, not 64 kbps, in each direction. A call is two one-way RTP streams, one each way, so a full-duplex link carries 80 kbps in each direction at the same time. You do not add the two directions together, because they use opposite halves of the link.

Planning with this figure: Brightwater expects 20 simultaneous calls at its busiest time, so 20 x 80 kbps is about 1.6 Mbps in each direction, plus a margin for signaling and framing. That is far from a full gigabit link. The danger is almost never that the voice itself fills the link. It is that other traffic does, and voice packets queue behind it. The rest of this module is mostly about protecting the voice packets from that.

### Video is a different load

A video call sends a picture as well as sound, and the picture needs much more bandwidth: from several hundred kilobits to several megabits per second, depending on resolution. Unlike audio it is also variable, because a still picture compresses to almost nothing and a moving one does not. This makes video harder to plan for. Plan for the peak rate of each stream, and remember that audio and video are separate streams that must stay in step. When a video call looks bad but the sound is fine, the cause is often the video stream alone being squeezed by a queue, because the audio stream sits in a better class. Check both streams' loss and jitter separately.

### In practice
To size a branch for ten simultaneous G.711 calls, multiply: about 80 kbps per call per direction at the IP layer gives about 800 kbps each way, plus headroom for signaling and Ethernet or WAN framing. That fits easily on most links, so the danger is rarely the voice traffic itself. It is other traffic filling the link and delaying the voice packets.

You can see the cost of a call on a switch or router interface by watching counters during a test call:

```text
show interfaces GigabitEthernet0/1 | include rate
```

The output includes the input and output rate in bits per second, averaged over a window set by the interface's load interval, so a very short call may barely move the figure. Make a test call that lasts a few minutes on an otherwise quiet port, and the rate should rise by roughly 80 kbps in each direction for G.711. Check your platform's documentation for its default load interval.

### Common mistakes
- Planning with the codec rate alone and forgetting header overhead.
- Assuming a link with low average use is safe. Voice needs steady, timely delivery, not only spare capacity.
- Mixing up the call setup traffic (signaling) with the audio itself. They use different protocols and ports.
- Choosing a compressed codec without checking that endpoints and trunks support it.

### Key ideas
- A codec turns sound into numbers and back. G.711 uses 64 kbps of audio and G.729 about 8 kbps.
- Phones send a packet every 20 ms, so 50 packets per second per direction.
- Audio uses RTP over UDP because a late packet is useless. RTP supplies order and timing.
- Headers add 40 bytes per packet, so a G.711 call is about 80 kbps at the IP layer in each direction.
- Video uses much more bandwidth and varies with the picture.

### Key terms
- **VoIP**: voice over IP, speech carried as packets.
- **Codec**: software or hardware that converts audio to digital data and back.
- **RTP**: the protocol that carries real-time audio and video, usually over UDP.
- **Packetisation interval**: how much audio goes into each packet, commonly 20 ms.
- **Payload**: the data a packet carries, not counting headers.

## Lesson 2: SIP and call signaling

Before audio can flow, two things must happen. The phone system must know where each phone is, so that dialling extension 1002 reaches the right desk. And the two phones must agree on how to talk: which codec, and which address and port each will send audio to. Brightwater's phone system, a **PBX** (private branch exchange, a system that connects and routes calls) at 10.20.30.5, does this using the Session Initiation Protocol (SIP). After this lesson you should be able to read a SIP call setup, say which part carries what, and explain why a call can connect while one person hears nothing.

### Signaling and media are separate

A call has two kinds of traffic. **Signaling** sets the call up, changes it and ends it: who is calling whom, whether it is ringing, whether it was answered. **Media** is the audio itself, carried by RTP as lesson 1 described. SIP is a signaling protocol. It does not carry any audio. This separation is the single most useful fact for troubleshooting voice: signaling can work perfectly while the media is blocked, and the call will connect and stay silent.

SIP looks like HTTP, which many people find helpful. It is text-based, with requests and numbered responses (RFC 3261). The main requests are `REGISTER`, `INVITE`, `ACK` and `BYE`. The responses use the same style of codes as web pages: `100 Trying`, `180 Ringing`, `200 OK`.

### Registration and a basic call

When an IP phone starts, it sends a `REGISTER` request to the PBX to say "extension 1002 can be reached at this address". The PBX stores that record, so it knows where to send calls for 1002. The phone repeats the registration regularly, because the record expires.

To place a call, the calling phone sends an `INVITE` to the PBX naming the destination. The PBX answers `100 Trying` and forwards the `INVITE` to the destination phone. That phone rings and sends back `180 Ringing`, and when the user answers, `200 OK`. The caller replies with `ACK`, which completes the three-way exchange, and from that point the two phones send RTP audio directly to each other, or through the PBX, depending on the design. When either person hangs up, their phone sends `BYE` and the other answers `200 OK`.

### SDP: agreeing on codec, address and port

The `INVITE` and the `200 OK` also carry a block written in the **Session Description Protocol (SDP)**. In it, each side lists the codecs it supports, and the IP address and UDP port where it wants to receive audio. The caller offers, the callee picks a codec both support and answers, and now each phone knows exactly where to send its RTP. This is why an address in the SDP matters so much. If it is an address the other side cannot reach, such as a private address behind NAT, the call connects but one direction, or both, will be silent.

### Ports and firewalls

SIP uses port 5060 for UDP and TCP, and port 5061 for SIP over TLS, which encrypts the signaling (RFC 3261). RTP uses a range of UDP ports that the phone system chooses and you can usually configure. Brightwater's PBX uses 16384 to 16482. A firewall must permit the signaling ports and the whole RTP range between phones and PBX. Opening only 5060 is the classic mistake: phones register, calls ring and connect, and the audio is blocked.

Other signaling protocols exist, for example H.323 and vendor-specific ones. SIP is the most widespread, and many video systems use it too.

### NAT, SIP ALG and keeping signaling private

Two problems appear as soon as a call crosses a firewall or a NAT device, a router that rewrites private addresses to public ones. First, the SDP inside the SIP message contains the phone's private address, and the NAT device does not change what is inside the message by default, so the far end is told to send audio to an address that is unreachable. Some firewalls try to fix this with a feature that inspects and rewrites SIP, often called **SIP ALG** (application layer gateway). Sometimes it helps, and often it corrupts messages and breaks calls, so a vendor may tell you to turn it off. Know whether it is on, and test a call both ways before and after you change it.

Second, ordinary SIP is plain text. Anyone who can capture the traffic can read who called whom, and an attacker who can send SIP to your system can try to register a phone or place calls on your account. Use SIP over TLS (port 5061), and secure RTP (SRTP) for the audio where the system supports it, and never leave a SIP service open to the whole internet without authentication and limits.

### In practice
A short signaling exchange looks like this, written as a sequence:

```text
Phone A  ->  Server   INVITE sip:1002@pbx.example.com
Server   ->  Phone A  100 Trying
Server   ->  Phone B  INVITE
Phone B  ->  Server   180 Ringing
Phone B  ->  Server   200 OK  (SDP: codec G.711, 10.20.30.42 port 16384)
Phone A  ->  Phone B  ACK
Phone A <->  Phone B  RTP audio
```

`pbx.example.com` and the addresses are placeholders. The sequence shows why signaling can succeed while audio fails: the two are separate flows. If a call connects but one person hears nothing, the SDP may contain an address that the other side cannot reach, a classic problem when NAT or a firewall sits between them. Check the firewall log: signaling on 5060 permitted and RTP in the 16384 to 16482 range denied is exactly the pattern of a call with no sound.

### Common mistakes
- Opening only the SIP port on a firewall and forgetting the RTP range.
- Leaving a firewall or router feature that rewrites SIP messages turned on without knowing it. These features, often called SIP ALG, can break calls. Check your vendor's advice before leaving them on.
- Sending SIP across the internet without encryption or authentication.
- Treating a registered phone as proof that audio will work.

### Key ideas
- SIP sets up, changes and ends calls. RTP carries the audio. They are separate flows.
- A phone registers with `REGISTER`. A call is `INVITE`, `180 Ringing`, `200 OK`, `ACK`, then audio, then `BYE`.
- SDP inside the messages lists codecs and the address and port for audio.
- SIP uses 5060 (UDP or TCP) and 5061 (TLS). RTP uses a UDP range the phone system sets.
- A connected call with no sound points to RTP being blocked or a wrong address in the SDP.

### Key terms
- **SIP**: Session Initiation Protocol, used to set up and end calls.
- **INVITE**: the SIP request that starts a call.
- **SDP**: the format that describes codecs, addresses and ports for a session.
- **Registration**: a phone telling a server where it can be reached.
- **PBX**: a phone system that connects and routes calls.

## Lesson 3: Latency, jitter and packet loss

Brightwater's pilot calls connect, and the firewall is fixed. But some users on floor 3 report choppy audio at lunchtime, and the branch office says calls sound slow, with people interrupting each other. These are different complaints with different causes. Three network measures decide how a call sounds: latency, jitter and packet loss. After this lesson you should be able to define each, say what a listener hears when each is too high, name where each comes from, and measure them.

### Latency: the delay

**Latency** is the time a packet takes to get from sender to receiver. For a call, the figure that matters is one-way delay: how long after you speak the other person hears it. Up to about 150 ms one way, most people hold a normal conversation without noticing. Beyond that, people begin to talk over each other, because each waits for a pause that has not yet arrived. ITU-T recommendation G.114, which covers one-way transmission time, is the usual source of the 150 ms figure. Latency comes from distance (signals travel at a fixed speed), from slow links where a packet takes time to be sent, from each device along the way and from queues. A call that routes over a satellite link or takes an unexpected long path, for example through another continent, is the classic case.

### Jitter: uneven delay

Phones send packets exactly 20 ms apart, but they do not arrive that evenly. Each packet may wait a different time in the queues along the path, so some arrive early and some late. This variation in delay is **jitter**. The receiving phone cannot play the audio as it arrives, or it would sound stuttered, so it uses a **jitter buffer**: it holds each packet briefly and plays them out at an even pace. A larger buffer hides more jitter, but it adds delay, because every packet waits in it. If a packet arrives after the buffer has already played past its slot, the phone throws it away, which is the same as losing it. So "late equals lost".

### Packet loss: the gaps

**Packet loss** means packets that never arrive, or arrive too late to use. Each lost packet is a 20 ms gap in the speech. The receiving codec can hide a very small number of gaps by guessing, but once loss reaches about 1 percent or more, listeners notice clipped words or a robotic sound. A common design target is under 1 percent. Loss comes from congested queues that overflow, bad cables and duplex mismatches that produce errors, wireless interference and overloaded devices.

| Symptom the user reports | Likely measure | Typical causes |
| --- | --- | --- |
| Talking over each other, long pauses | High latency | Long path, slow link, big queues |
| Choppy, stuttering, robotic | Jitter or loss | Congestion, Wi-Fi retries, errors |
| Missing words | Packet loss | Overflowing queue, bad cable, interference |

### Why averages mislead

Voice is damaged by the worst moments, not by the average. A link that is 30 percent used on average but reaches 100 percent for two minutes at lunchtime will spoil calls for exactly those two minutes. This is why the floor 3 users complain only at lunchtime. When you look at a graph, ask what the peak was and when. Enlarging jitter buffers to hide the problem is the wrong answer to congestion: it adds delay and leaves the cause in place. The right answer is to find the congestion and give voice its own protected queue, which module 54 on quality of service covered.

### A worked example: floor 3 at lunchtime

Brightwater's floor 3 users complain of choppy audio between 12:00 and 13:00 only. Calls from floor 1 are fine at the same time, and floor 3 is fine in the morning. That timing says the cause is load that rises at lunchtime and is shared by floor 3 and not floor 1. The floor 3 users use wireless softphones, and the lunchtime crowd streams video over the same access points and channel. The airtime on that channel is shared, so each frame waits longer, and the retries show up as jitter and loss. Graphs of the access point's channel use confirm it. The answer is not a bigger jitter buffer. It is fewer devices per access point, a cleaner channel, and giving voice priority on the wireless network, then measuring the same hour the next day.

### A single score

Phone systems often summarise call quality as a **Mean Opinion Score (MOS)**, a rating from 1 (bad) to 5 (excellent) that estimates what listeners would say. Scores around 4 and above are generally regarded as good. The system calculates it from the codec, latency, jitter and loss it measures. It is a convenient number to track and alert on, but when it drops you still need the three measures to find out why. A MOS that drops only for calls through one site tells you where to look first, and a MOS that is low for every call, whatever the path, usually points at the codec choice or at the phone system itself.

### In practice
Measure the path between two sites with ping to get a rough view of latency and loss:

```text
ping 192.0.2.10 repeat 100 size 200
```

The syntax shown is Cisco IOS. On Windows, `ping -n 100 -l 200 192.0.2.10` is similar, and on Linux, `ping -c 100 -s 200 192.0.2.10`. The summary reports the minimum, average and maximum round-trip time, and the success rate. Half the round-trip time is a rough one-way estimate. A maximum far above the average points to jitter. Ping tests the path with ICMP, which is not treated like voice on every network, so it is a first check, not proof. Many phone systems and monitoring tools report jitter and loss for real calls, which is better evidence.

Wireless adds its own risks. A phone moving between access points must roam quickly, and crowded channels cause retries that appear as jitter. Vendors typically ask for a signal of about -67 dBm or better and a signal-to-noise ratio of 25 dB or more where voice is used. These are vendor guidelines, so check your own vendor's.

### Common mistakes
- Judging quality from bandwidth tests alone.
- Looking only at averages. Voice is damaged by the worst moments.
- Enlarging jitter buffers to hide a congestion problem that needs fixing.
- Ignoring Wi-Fi coverage when mobile phones or softphones are used.

### Key ideas
- Latency is delay. About 150 ms one way is the usual limit before conversation suffers.
- Jitter is uneven delay. A jitter buffer smooths it at the cost of added delay, and a late packet counts as lost.
- Packet loss makes gaps. About 1 percent or more is noticeable.
- Check peaks and busy periods, not averages. Fix congestion instead of enlarging buffers.
- MOS summarises quality from 1 to 5, but the three measures find the cause.

### Key terms
- **Latency**: the time a packet takes to travel from sender to receiver.
- **Jitter**: variation in packet arrival times.
- **Jitter buffer**: a short buffer that smooths out uneven arrival of packets.
- **Packet loss**: packets that never arrive, or arrive too late to use.
- **MOS**: a 1 to 5 score of perceived call quality.

## Lesson 4: Voice VLANs and PoE

At Brightwater, each desk has one wall socket, one computer and now one IP phone. Running two cables to every desk would be expensive, and the phone also needs power. Two features solve this: a separate voice VLAN that shares the wall port with the computer, and power delivered over the same cable. By the end of this lesson you should be able to explain how one port serves a phone and a computer, configure such a port, and check whether a switch has enough power for its phones.

### One cable, two VLANs

Most desk phones have two network ports. One plugs into the wall, and the other connects to the computer, so the phone contains a small three-port switch. The cable from the wall carries two kinds of traffic: the computer's data and the phone's voice. The switch port is configured so that the computer's frames travel untagged in the **data VLAN** (VLAN 10 in our example), and the phone's frames carry an 802.1Q tag for the **voice VLAN** (VLAN 150). Earlier modules explained that a VLAN is a separate broadcast domain. Putting voice in its own VLAN, with its own subnet, keeps phone traffic apart from computer broadcasts, lets you apply quality of service and firewall rules to it as a group, and makes capacity easier to see.

The phone has to learn which VLAN to use. The switch tells it, using **LLDP-MED**, an extension of the Link Layer Discovery Protocol (LLDP, IEEE 802.1AB) defined by the TIA, or the Cisco Discovery Protocol (CDP) on Cisco equipment. Alternatively it is set by DHCP or by hand. The phone then tags its own frames, while the computer behind it knows nothing about it.

### Trust and markings

A phone marks its voice packets with the DSCP value **EF** (Expedited Forwarding, decimal 46), which tells the network to treat the packets as voice (RFC 4594). The switch should trust those markings from the phone, and should not trust whatever the computer behind the phone sends, since a user could mark a download as EF to jump the queue. Most switches can be set to trust the phone's marking only when a phone is detected on the port. The quality of service module covers the details.

### Power over Ethernet

A phone needs power, and a power socket at every desk is inconvenient. **Power over Ethernet (PoE)** sends power over the same twisted pairs as the data. The switch is the **power sourcing equipment (PSE)** and the phone is the **powered device (PD)**. The IEEE standards are:

| Standard | Common name | Power at the switch port |
| --- | --- | --- |
| 802.3af | PoE | up to 15.4 W |
| 802.3at | PoE+ | up to 30 W |
| 802.3bt | PoE++ | up to 60 W or 90 W |

The device receives less than the port sends, because some power is lost in the cable. A basic phone needs only a few watts, but video phones, wireless access points and cameras need more, and they must be matched to the class the port provides.

### The power budget

A switch's power supply can only supply so much in total. Its **power budget** is the sum of power it can give across all ports, for example 370 W. If the connected devices together want more, some ports will be refused power. To check, add up what each device may draw, not what it draws on an average day. Twenty phones that can each draw 15.4 W need 308 W by themselves, and adding access points and cameras to the same switch can push the total above 370 W. The usual fixes are a switch with a larger budget, a second switch, or measuring the real draw instead of the class maximum. Do the sums before you add the phones, not after.

### A worked example: will twenty phones fit?

The floor 1 switch at Brightwater has a 370 W PoE budget and 20 phones that can each draw up to 15.4 W, which is 308 W. That looks safe until the facilities team adds four wireless access points at 30 W each (120 W). The maximum becomes 428 W, which is above the budget. In practice phones rarely draw their class maximum, and the switch's `show power inline` output shows the real draw, but a design that works only if the devices are idle fails on the day they are all busy. The honest answer is to count the maximum, compare it with the budget, and either spread the devices across switches or buy a larger power supply.

### Order of work

When adding voice to a floor, work in this order. Add up the phones against the PoE budget. Create the voice VLAN with its own subnet, DHCP scope and a route to the phone system, because the phones will fetch their addresses and reach the PBX in that subnet. Configure the access ports. Verify with the show commands. Then make a test call and confirm audio both ways. The order matters because each step depends on the last: configuring ports before the VLAN exists leaves phones without an address, and testing before the budget check can pass on one phone and fail when the others are plugged in. Keep a record of the VLAN number, the subnet and the DHCP scope, so the next floor is a copy of this one.

### In practice
A Cisco IOS access port for a phone and a PC might look like this:

```text
interface GigabitEthernet1/0/12
 description Desk 12 phone and PC
 switchport mode access
 switchport access vlan 10
 switchport voice vlan 150
 spanning-tree portfast
 power inline auto
```

VLAN 10 is the data VLAN and 150 is the voice VLAN. Both numbers are examples. `power inline auto` lets the switch detect a powered device and supply power. If it said `power inline never`, the port would give no power and the phone would stay dead. To check what the switch is doing:

```text
show interfaces GigabitEthernet1/0/12 switchport
show power inline
```

`show interfaces ... switchport` shows the access VLAN and the voice VLAN, and `show power inline` lists the power supplied to each port and the total budget used.

### Common mistakes
- Putting phones and computers in the same VLAN and subnet, so broadcasts and security rules are shared.
- Running out of PoE budget when more devices are added to a switch.
- Forgetting that the voice VLAN needs its own DHCP scope and a route to the phone system.
- Connecting a device that needs more power than the port class supplies.

### Key ideas
- A phone's built-in switch lets one wall port serve phone and computer.
- Data travels untagged in the data VLAN, and the phone tags voice in the voice VLAN, learned through LLDP-MED, CDP, DHCP or by hand.
- Phones mark voice with DSCP EF. The switch trusts the phone's marking, not the computer's.
- PoE (802.3af, at, bt) sends power over the data cable. The device gets slightly less than the port sends.
- Add up the maximum power of every device against the switch's budget.

### Key terms
- **Voice VLAN**: a VLAN used for IP phone traffic on a port that also carries data.
- **LLDP-MED**: a TIA extension of LLDP that tells phones their VLAN and QoS settings.
- **PoE**: Power over Ethernet, power delivered over a data cable.
- **PSE**: power sourcing equipment, such as a PoE switch.
- **Power budget**: the total power a switch can supply across all ports.

## Lesson 5: Troubleshoot call quality

A user at Brightwater says: "My calls sound terrible." That sentence tells you almost nothing. Voice problems are reported in the user's words, such as choppy, echo, one-way audio or dropped calls, and the same words can come from different faults. This lesson teaches you to turn the words into a symptom, a likely cause and a test, and to work along the path until you find where the quality first falls apart. By the end you should be able to match the common symptoms to their causes, and use counters and a packet capture to confirm.

### Start with the details

Before you touch anything, collect facts. Which phones, and which destination? One call or many? What time of day? Inside the building or across a WAN? On a wired desk phone or on wireless? A fault that affects every call to one branch at lunchtime points at a congested WAN link. A fault that affects one phone points at its port, cable or Wi-Fi. A fault that affects every call to external numbers points at the trunk to the provider. Good questions save hours.

### Matching the symptom to the cause

**Choppy or robotic audio** usually means packet loss or heavy jitter (lesson 3). Look for congestion, a duplex mismatch or cable fault, a weak wireless link, or voice traffic that is not matched by the quality of service policy and so shares a queue with large transfers. **Delay, with people talking over each other**, means high latency: a long path, a slow link or a deep queue, or calls taking an unexpected route. **One-way audio or no audio** means signaling worked but the RTP stream is not flowing in one direction, as lesson 2 explained. Suspect NAT, a firewall blocking the RTP range, a wrong address in the SDP, or asymmetric routing, where traffic takes different paths in each direction and one path is blocked. **Calls that drop after a fixed time** are often a firewall or NAT session timing out, or an `ACK` that never arrives, so that the call is torn down after a timer. **Echo** usually comes from a device in the path, such as an analogue gateway or a speakerphone, and is rarely a pure IP fault.

### Work along the path

The path of a call has many parts: the phone, its cable and switch port, the uplinks, the WAN edge, the provider and the far end. Quality is good at one end and bad at the other, so the fault lies somewhere between. Test from the middle of the path and halve the distance each time. A call between two phones on the same switch that sounds fine rules out those phones and that switch. The same call across the WAN that sounds bad points at the WAN. The aim is to find the first place where quality degrades.

### Evidence from counters and captures

Counters give you the first evidence. On an access port, input errors and CRC counts indicate a bad cable or duplex mismatch. On the WAN interface, drops in the voice class of the QoS policy show that voice is being discarded. A **packet capture**, a recording of the packets on a link made with a tool such as Wireshark, shows the calls themselves. Wireshark's telephony menu lists the VoIP calls and the RTP streams, with the loss and jitter measured on each stream. A capture also shows the DSCP value in the packets, which tells you whether your markings survive the whole path.

### Change one thing at a time

Write down what you change, and re-test after each change. If you change three things and the call improves, you do not know which one helped, and you cannot tell the next person what the fix was. Finally, test again during the busy period. A fault that appears only at lunchtime will not be fixed by a quiet-hour test call, and a ticket closed after a quiet-hour test will reopen the next day. When the fix works, record the symptom, the cause and the change in the ticket, so the next engineer who sees the same words from a user can start from your finding instead of starting over.

### A worked example: no sound from the branch

A Brightwater branch user calls headquarters. The phone rings, the other person answers, and the branch user hears nothing while headquarters hears them clearly. Signaling worked, so the setup is fine. Audio flows in one direction only, from the branch to headquarters, so look at the opposite direction: the stream from headquarters to the branch. A capture at the branch shows the branch phone sending RTP, and nothing arriving. The firewall log at the branch edge shows the audio from the headquarters phone system, UDP packets inside the configured RTP range, being denied by a rule that permits only the signaling ports. Signaling passed on 5060, so the call connected, but the audio in that direction never arrived. The fix is to allow the RTP range between the phone system and the branch, and then to test calls in both directions.

### In practice
A sensible order: confirm the phone is on the right VLAN and has an address, then ping its gateway and the phone system.

```text
show interfaces GigabitEthernet1/0/12 | include errors|drops
show policy-map interface GigabitEthernet0/0/1
```

The first shows input errors, CRC counts and drops on the access port. The second shows each class of the QoS policy on the WAN interface, with its packet and drop counts, so you can see whether the voice class is dropping. Then capture traffic during a test call, and look at the stream analysis for loss and jitter.

Write down what you changed and re-test after each change. If one fix improves a call and another does not, you know where the fault was.

### Common mistakes
- Changing several things at once and not knowing which one helped.
- Blaming the provider before checking the local access port and WAN queue.
- Testing from a wired PC when the complaint comes from wireless phones.
- Closing the ticket without a test call during the busy period.

### Key ideas
- Collect details first: who, where, when, wired or wireless, one call or many.
- Choppy sound is loss or jitter, delay is latency, one-way audio is blocked or misaddressed RTP, and fixed-time drops are timers.
- Work along the path and find where quality first falls.
- Use interface errors, QoS drop counters and a packet capture for evidence.
- Change one thing at a time and test again at the busy time.

### Key terms
- **One-way audio**: a call in which only one side can be heard.
- **Packet capture**: a recording of packets on a network, used to inspect traffic.
- **RTP stream analysis**: a view of loss and jitter in a call, available in tools such as Wireshark.
- **Asymmetric routing**: traffic taking different paths in each direction.
- **Baseline**: normal measurements, used for comparison when a fault appears.
