# Module 55: Voice and Video Networks

Phone calls and video meetings now run over the same network as email and web pages. Unlike a web page, a call is judged by how it sounds while it happens: a half-second pause or a burst of missing packets is heard at once. This module covers how voice over IP (VoIP) turns speech into packets, how SIP sets up calls, which network conditions damage quality, how voice VLANs and Power over Ethernet (PoE) are used for phones, and how to troubleshoot a bad call. Addresses and extension numbers are invented examples from private and documentation ranges. Settings differ by vendor, so check your phone system's documentation.

## Lesson 1: How VoIP works

VoIP sends speech as a stream of small packets. The network does not know the packets are a call, so the design has to protect them.

### Key ideas
- **Digitising voice.** A codec (coder-decoder) turns sound into digital samples and back. G.711 uses 64 kbps of audio payload. G.729 compresses to about 8 kbps at some cost in sound quality and processing.
- **Small packets, often.** Phones usually put 20 ms of audio in each packet, so a call sends about 50 packets per second in each direction. With G.711, each packet carries 160 bytes of audio.
- **RTP over UDP.** Audio travels in the Real-time Transport Protocol (RTP), carried inside UDP. UDP is used because a late packet is useless and a retransmission would arrive too late. RTP adds a sequence number and a timestamp so the receiver can order packets and measure timing.
- **Overhead is large.** Each packet adds a 12-byte RTP header, an 8-byte UDP header and a 20-byte IPv4 header, which is 40 bytes on top of the audio. A G.711 call at 20 ms is therefore about 80 kbps at the IP layer and a little more once Ethernet framing is added. Plan capacity with the full figure, not the codec rate.
- **Two streams.** A call is two one-way RTP streams, one in each direction.
- **Video is heavier and variable.** A video stream uses far more bandwidth than audio, and its rate changes with the picture, so it is harder to plan.

### In practice
To size a branch for ten simultaneous G.711 calls, multiply: about 80 kbps per call per direction at the IP layer gives about 800 kbps each way, plus headroom for signaling and Ethernet or WAN framing. That fits easily on most links, so the danger is rarely the voice traffic itself. It is other traffic filling the link and delaying the voice packets.

You can see the cost of a call on a switch or router interface by watching counters during a test call:

```text
show interfaces GigabitEthernet0/1 | include rate
```

### Common mistakes
- Planning with the codec rate alone and forgetting header overhead.
- Assuming a link with low average use is safe. Voice needs steady, timely delivery, not only spare capacity.
- Mixing up the call setup traffic (signaling) with the audio itself. They use different protocols and ports.
- Choosing a compressed codec without checking that endpoints and trunks support it.

### Key terms
- **VoIP**: voice over IP, speech carried as packets.
- **Codec**: software or hardware that converts audio to digital data and back.
- **RTP**: the protocol that carries real-time audio and video, usually over UDP.
- **Packetisation interval**: how much audio goes into each packet, commonly 20 ms.
- **Payload**: the data a packet carries, not counting headers.

## Lesson 2: SIP and call signaling

Before audio flows, the two ends must find each other and agree how to talk. This is signaling, and the most common signaling protocol for IP telephony is the Session Initiation Protocol (SIP).

### Key ideas
- **SIP sets up, changes and ends sessions.** It does not carry the audio. RTP carries that.
- **Text messages.** SIP resembles HTTP: requests such as `REGISTER`, `INVITE`, `ACK` and `BYE`, and numbered responses such as `100 Trying`, `180 Ringing` and `200 OK`.
- **Registration.** A phone sends `REGISTER` to a SIP server to say where it can be reached. The server keeps this record so it can route calls to it.
- **A basic call.** The caller sends `INVITE`. The callee replies `180 Ringing`, then `200 OK` when answered, and the caller sends `ACK`. Audio then flows. Either side sends `BYE` to end the call.
- **SDP.** Session Description Protocol data inside the `INVITE` and `200 OK` lists the codecs each side supports and the IP addresses and UDP ports where each wants to receive audio.
- **Ports.** SIP commonly uses port 5060 for UDP or TCP and 5061 for TLS. RTP uses a range of UDP ports chosen by the phone system, so firewalls must allow the range your system is set to use.
- **Other protocols exist.** Some systems use H.323 or vendor protocols. SIP is the most widespread, and many video systems use it as well.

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

`pbx.example.com` and the addresses are placeholders. The sequence shows why signaling can succeed while audio fails: the two are separate flows. If a call connects but one person hears nothing, the SDP may contain an address that the other side cannot reach, a classic problem when NAT or a firewall sits between them.

### Common mistakes
- Opening only the SIP port on a firewall and forgetting the RTP range.
- Leaving a firewall or router feature that rewrites SIP messages turned on without knowing it. These features, often called SIP ALG, can break calls. Check your vendor's advice before leaving them on.
- Sending SIP across the internet without encryption or authentication.
- Treating a registered phone as proof that audio will work.

### Key terms
- **SIP**: Session Initiation Protocol, used to set up and end calls.
- **INVITE**: the SIP request that starts a call.
- **SDP**: the format that describes codecs, addresses and ports for a session.
- **Registration**: a phone telling a server where it can be reached.
- **PBX**: a phone system that connects and routes calls.

## Lesson 3: Latency, jitter and packet loss

Three network measures decide how a call sounds, and each causes a different kind of fault.

### Key ideas
- **Latency** is the one-way delay. Past roughly 150 ms, conversation becomes awkward, with people talking over each other. Cisco's design guidance uses about 150 ms as a target for one-way delay, and ITU-T G.114 gives similar advice.
- **Jitter** is variation in delay. Packets sent 20 ms apart may arrive at uneven gaps. A jitter buffer in the receiver holds packets briefly and plays them at an even pace. A bigger buffer hides more jitter but adds delay.
- **Packet loss** leaves gaps. Codecs can hide very small losses, but around 1% or more is noticeable as clipped words or robotic sound. A common design target is under 1%.
- **Late equals lost.** A packet that arrives after the jitter buffer has moved on is thrown away.
- **Sources of each.** Latency comes from distance, slow links and queues. Jitter comes mostly from queues of varying length. Loss comes from congestion, bad cables, wireless interference and overloaded devices.
- **MOS.** The Mean Opinion Score rates call quality from 1 (bad) to 5 (excellent). Phone systems often estimate it. Values around 4 and above are generally regarded as good.

### In practice
Measure the path between two sites with ping to get a rough view of latency and loss:

```text
ping 192.0.2.10 repeat 100 size 200
```

The syntax shown is Cisco IOS. On Windows, `ping -n 100 -l 200 192.0.2.10` is similar, and on Linux, `ping -c 100 -s 200 192.0.2.10`. Ping tests the path with ICMP, which is not treated like voice on every network, so it is a first check, not proof. Many phone systems and monitoring tools report jitter and loss for real calls, which is better evidence.

Wireless adds its own risks. A phone moving between access points must roam quickly, and crowded channels cause retries that appear as jitter.

### Common mistakes
- Judging quality from bandwidth tests alone.
- Looking only at averages. Voice is damaged by the worst moments.
- Enlarging jitter buffers to hide a congestion problem that needs fixing.
- Ignoring Wi-Fi coverage when mobile phones or softphones are used.

### Key terms
- **Latency**: the time a packet takes to travel from sender to receiver.
- **Jitter**: variation in packet arrival times.
- **Jitter buffer**: a short buffer that smooths out uneven arrival of packets.
- **Packet loss**: packets that never arrive, or arrive too late to use.
- **MOS**: a 1 to 5 score of perceived call quality.

## Lesson 4: Voice VLANs and PoE

IP phones are usually connected to the same wall port as the desk computer. Two features make this work cleanly: a separate voice VLAN and power delivered over the cable.

### Key ideas
- **Voice VLAN.** The switch port carries two VLANs: the computer's data VLAN untagged, and a voice VLAN used by the phone with 802.1Q tags. This keeps voice in its own broadcast domain and subnet, and makes it simple to apply QoS and security rules to it.
- **Discovery.** The phone learns its voice VLAN from the switch using LLDP-MED (an IEEE standard extension) or Cisco Discovery Protocol on Cisco gear, or it is set by DHCP or by hand.
- **The phone's built-in switch.** Most desk phones have a second port. The computer plugs into the phone and the phone plugs into the wall, so one cable serves both.
- **QoS and trust.** The switch port trusts the phone's markings, and the phone re-marks or ignores what the computer sends.
- **PoE.** Power over Ethernet sends power over the same twisted pair as data. IEEE 802.3af (PoE) provides up to 15.4 W per port, 802.3at (PoE+) up to 30 W and 802.3bt (PoE++) up to 60 W or 90 W and more. The power available at the device is lower because of cable loss.
- **Power budget.** A switch has a total power budget. Ports can be refused power if the budget is used up, so add up the phones, cameras and wireless access points on it.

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

VLAN 10 is the data VLAN and 150 is the voice VLAN. Both numbers are examples. To check what the switch is doing:

```text
show interfaces GigabitEthernet1/0/12 switchport
show power inline
```

`show power inline` lists the power supplied to each port and the total budget used.

### Common mistakes
- Putting phones and computers in the same VLAN and subnet, so broadcasts and security rules are shared.
- Running out of PoE budget when more devices are added to a switch.
- Forgetting that the voice VLAN needs its own DHCP scope and a route to the phone system.
- Connecting a device that needs more power than the port class supplies.

### Key terms
- **Voice VLAN**: a VLAN used for IP phone traffic on a port that also carries data.
- **LLDP-MED**: an IEEE-based protocol extension that tells phones their VLAN and QoS settings.
- **PoE**: Power over Ethernet, power delivered over a data cable.
- **PSE**: power sourcing equipment, such as a PoE switch.
- **Power budget**: the total power a switch can supply across all ports.

## Lesson 5: Troubleshoot call quality

Voice problems are reported in the user's words: choppy, echo, one-way audio, dropped calls. Match the symptom to the likely cause, then confirm with evidence.

### Key ideas
- **Collect details first.** Which phones, which destination, what time, one call or many, inside the building or across a WAN, wired or wireless.
- **Choppy or robotic audio.** Usually packet loss or heavy jitter. Look for congestion, a duplex or cable fault, a failing wireless link, or traffic not matched by QoS.
- **Delay and talking over each other.** Usually high latency, such as a long path, a satellite link, or a queue. Also check whether calls are going through an unexpected route.
- **One-way audio or no audio.** Signaling worked but RTP does not flow in one direction. Suspect NAT, a firewall blocking the RTP range, a wrong address in the SDP, or asymmetric routing.
- **Calls drop after a fixed time.** Often a firewall or NAT session timing out, or a missing `ACK` or re-registration problem.
- **Echo.** Often from a device in the path, such as an analogue gateway or a speakerphone. It is not usually a pure IP issue.
- **Work along the path.** Check the phone, the switch port, the uplinks, the WAN edge, the provider and the far end, and find where quality first degrades.

### In practice
A sensible order: confirm the phone is on the right VLAN and has an address, then ping its gateway and the phone system.

```text
show interfaces GigabitEthernet1/0/12 | include errors|drops
show policy-map interface GigabitEthernet0/0/1
```

Look for input errors and CRC counts on the access port, and drops in the voice class on the WAN interface. Then capture traffic during a test call. In Wireshark, the Telephony menu can list VoIP calls and show RTP streams, with loss and jitter for each stream. A capture also shows the DSCP value on the packets, which tells you whether QoS markings survive.

Write down what you changed and re-test after each change. If one fix improves a call and another does not, you know where the fault was.

### Common mistakes
- Changing several things at once and not knowing which one helped.
- Blaming the provider before checking the local access port and WAN queue.
- Testing from a wired PC when the complaint comes from wireless phones.
- Closing the ticket without a test call during the busy period.

### Key terms
- **One-way audio**: a call in which only one side can be heard.
- **Packet capture**: a recording of packets on a network, used to inspect traffic.
- **RTP stream analysis**: a view of loss and jitter in a call, available in tools such as Wireshark.
- **Asymmetric routing**: traffic taking different paths in each direction.
- **Baseline**: normal measurements, used for comparison when a fault appears.
