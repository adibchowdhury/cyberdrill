# Module 50: Network Attacks and Mitigation

Most network attacks do not break clever cryptography. They abuse trust that protocols give away for free: any host may claim any address, any switch port may be told to trunk, and any source may send as much traffic as the link carries. Knowing how each attack works tells you which feature stops it and which log entry shows it. This module covers spoofing, man-in-the-middle attacks, VLAN hopping, denial of service, and how to detect and reduce all of them. Examples use Cisco IOS and IOS XE syntax with invented values from private and documentation ranges. Options vary by software version and vendor, so check your device's documentation before changing a production device. Only test attacks on equipment you own or have written permission to test.

## Lesson 1: Spoofing attacks

Jamal runs the network for a small firm. On Monday, three people on the second floor report that the internet is slow and a sign-in page looks odd. Nothing is broken on the router, the link is healthy, and yet traffic for those users is going somewhere it should not. The cause turns out to be a laptop on a spare desk that is answering questions it has no right to answer. This is spoofing: sending traffic that claims to be something it is not. By the end of this lesson you will know how forged MAC addresses, ARP replies, IP addresses, DHCP offers and DNS answers work, why the network believes them, and which switch features stop each one.

### Why networks believe false claims

Early network protocols were designed for places where everyone was trusted. A host that wants to reach another host on the same network needs the other host's MAC address, so it sends a broadcast ARP request: "who has 192.168.10.1?". The owner replies, and the asker stores the answer in its ARP cache. No step checks that the reply is true, and a host will even accept an ARP reply it never asked for. A switch learns which MAC address lives behind which port by reading the source address of each frame, and it believes that too. The same weakness appears elsewhere: any device may answer a DHCP request, any sender may write any source IP address in a packet, and a resolver may accept an answer that arrives with the right numbers in it. Every spoofing attack takes advantage of one of these gaps.

### MAC and ARP spoofing

In **MAC spoofing**, a host sets its network card to use another device's MAC address. The switch sees frames from that address arrive on a new port and updates its table, so frames meant for the real device start flowing toward the attacker's port. In **ARP spoofing**, also called ARP poisoning, the attacker sends ARP replies that say "192.168.10.1, the default gateway, is at my MAC address". The neighbors update their caches and begin sending their traffic for the outside world to the attacker's machine, which can read it, change it or pass it on. This is the most common way to put an attacker between users and their gateway, a position lesson 2 looks at in detail.

### IP, DHCP and DNS spoofing

**IP spoofing** means writing a false source address in a packet. The reply goes to the forged address, not to the attacker, so it is useless for a conversation but effective for floods, where the attacker does not care about replies and wants the victim to be unable to trace the source. **DHCP spoofing** uses a rogue DHCP server: when a new device asks for an address, the first answer wins, and a rogue server that responds quickly can hand out a false default gateway or DNS server, which sends the device's traffic through the attacker. **DNS spoofing**, or cache poisoning, places false answers in a resolver's cache, so that a name such as `bank.example.com` resolves to the attacker's address for everyone who uses that resolver.

The MAC, ARP and DHCP attacks have one important limit. They work by broadcast messages, which stay inside one VLAN. The attacker has to be on the same broadcast domain as the victim, which means a plugged-in cable or a wireless connection. That tells you where to defend: on the access ports where users and visitors connect.

### The switch features that stop them

The defence is a set of switch features that build on one another. **Port security** limits how many MAC addresses may appear on a port and what happens when the limit is broken. It does not look at what ARP says, so it does not stop ARP spoofing. **DHCP snooping** divides ports into trusted and untrusted. DHCP server replies are allowed only on trusted ports, which are the ones that lead toward the real server. A reply that arrives on an untrusted user port is dropped. While it runs, the switch also builds a **binding table** of which MAC address, IP address, VLAN and port belong together, taken from legitimate DHCP exchanges.

**Dynamic ARP Inspection (DAI)** uses that table. It checks each ARP message on an untrusted port against the bindings and drops any message that claims an IP address belonging to another port. **IP Source Guard** goes further and drops IP packets whose source address does not match the binding for the port, which blocks simple IP spoofing from the access layer. Finally, **DNSSEC** lets a resolver check that an answer was signed by the owner of the domain, which protects against forged DNS answers but not against a rogue DNS server that a client has been told to use.

### In practice

DHCP snooping builds a table of which MAC and IP address belong on which port. Dynamic ARP Inspection and IP Source Guard use that table:

```text
ip dhcp snooping
ip dhcp snooping vlan 10,20
!
interface GigabitEthernet1/0/1
 description UPLINK-TO-DISTRIBUTION
 ip dhcp snooping trust
 ip arp inspection trust
!
interface range GigabitEthernet1/0/2 - 24
 switchport mode access
 ip dhcp snooping limit rate 15
 ip verify source
!
ip arp inspection vlan 10,20
```

The first two lines turn snooping on globally and for VLANs 10 and 20. Only the uplink is trusted. The access ports stay untrusted, `limit rate 15` caps DHCP messages at 15 per second per port so a flood cannot overwhelm the switch, and `ip verify source` turns on IP Source Guard. A rogue DHCP offer from a user port is dropped. Check the result with `show ip dhcp snooping binding` and `show ip arp inspection`. Hosts with static IP addresses have no DHCP binding, so they need a static ARP inspection entry or a trusted port, or DAI will drop their ARP.

Back to Jamal: `show ip arp inspection log` on the second-floor switch would show ARP messages dropped on one access port, and the port's MAC address entry would identify the device to remove.

### Common mistakes

- Trusting every port, including user ports, when turning on DHCP snooping.
- Turning on DAI before DHCP snooping has built its table, which drops legitimate traffic.
- Forgetting printers and servers with static addresses.
- Assuming a firewall at the edge stops attacks that never leave the local VLAN.
- Treating port security alone as protection against ARP spoofing. It limits MAC addresses, not what ARP says.

### Key ideas

- Core protocols accept claims without proof, so any host can claim a MAC, an IP address, a DHCP role or a DNS answer.
- MAC, ARP and DHCP attacks need the attacker on the same VLAN, so access ports are where to defend.
- DHCP snooping blocks rogue servers on untrusted ports and builds the binding table.
- DAI and IP Source Guard check ARP messages and source addresses against that table.
- DNSSEC verifies DNS answers. Port security alone does not stop ARP spoofing.

### Key terms

- **Spoofing**: forging an address or identity in a packet or message.
- **ARP poisoning**: filling a host's ARP cache with false mappings.
- **Rogue DHCP server**: an unauthorised server that gives out addresses and settings.
- **Trusted port**: a switch port allowed to carry DHCP server replies and trusted ARP.
- **DHCP snooping binding table**: the switch's record of which address belongs to which port.

## Lesson 2: Man-in-the-middle attacks

Suppose Amira, an accountant, opens her bank's website on the office network. The page loads, the padlock may even look normal, and everything works. But between her laptop and the bank sits another machine that receives every request, copies what it wants and forwards the rest. This is a man-in-the-middle (MITM) attack: the attacker relays traffic between two parties, reading or changing it, without either party knowing. By the end of this lesson you will understand how an attacker gets into that position, why encryption with verification defeats most of it, and how to spot and stop one on your network.

### MITM is a result, not a technique

There is no single "MITM attack". It is the result of several different weaknesses, each of which can put an attacker in the path. ARP spoofing, from lesson 1, makes hosts send their traffic for the gateway to the attacker. A rogue DHCP server gives clients the attacker as their default gateway or DNS server. DNS spoofing sends a name to the attacker's address. On wireless, an **evil twin** is an access point set up with the same network name as a real one, so that devices connect to it by mistake. A compromised router or switch can also copy or redirect traffic. Defending against MITM therefore means closing each of these routes, not one setting.

### Why the attacker must forward

A careless attacker who receives the traffic and does nothing with it breaks the connection, and users complain within minutes. A careful attacker passes everything on. Amira's request goes to the attacker, then to the bank. The answer comes back to the attacker, then to Amira. Both ends see a working connection and, at most, a little extra delay. This is why a MITM can run for a long time without anyone noticing, and why detection depends on small signs rather than outages.

### What stops it: encryption that is verified

If the traffic is encrypted and the client checks who it is talking to, a relay learns nothing. With TLS, the protocol under HTTPS, the server proves its identity with a **TLS certificate**: a signed statement from a certificate authority that a public key belongs to a particular name. An attacker in the middle can forward the encrypted bytes but cannot read them, and cannot present a valid certificate for the bank's name, because no trusted authority would sign one for them. The attack succeeds only if the user's device is tricked into trusting a false certificate, or a trusted authority is compromised.

That is why a certificate warning is evidence, not a nuisance. When a browser says a certificate does not match or is not trusted, it may be telling you that someone is in the middle, and a user who clicks through gives the protection away. A sudden wave of warnings across several sites that worked yesterday points at interception. Attackers also try to **downgrade** a connection, quietly pushing the user from HTTPS back to plain HTTP. **HSTS** (HTTP Strict Transport Security), a header from the site, tells the browser to refuse plain HTTP for that site for a set time, which closes that door after the first visit. Management protocols matter here too: Telnet and plain HTTP to a switch can be read and changed by a MITM, so use SSH and HTTPS.

### What Amira would see

If Amira's laptop is behind a poisoned gateway entry and she opens her bank's site, her browser receives a certificate that the attacker made up, since the attacker cannot get a valid one for the bank's name. The browser stops with a full-page warning and does not show the site. Had she been on plain HTTP, there would be no warning at all, which is why a site that still serves HTTP is a risk and why staff should be taught to treat any new warning on a familiar site as a report to the help desk rather than a hurdle to click through. On wireless the same reasoning applies to the evil twin: a network that asks the user to accept a certificate they have never seen, or that uses no authentication, gives the attacker the same opportunity, so use WPA2 or WPA3 Enterprise where the client checks the authentication server's certificate.

### Signs on the network

You usually find a MITM by comparing what a device believes with what is true. An ARP table that lists two different IP addresses with the same MAC address, particularly if one is the gateway, is a strong sign. So is the gateway's MAC address changing, duplicate-address warnings in the logs, a DHCP server you do not recognize, or traffic that suddenly takes longer. On the switch, DAI and DHCP snooping logs name the port and the addresses involved.

Defences combine the controls from lesson 1, encrypted protocols everywhere (SSH, HTTPS, VPNs), 802.1X to check who may connect to a wired or wireless network, wireless authentication that proves the access point's identity, and monitoring that someone actually reads.

### In practice

On a Windows or Linux host, the ARP table shows what the host believes. Compare the gateway's MAC address with the one on the router:

```text
arp -a
```

```text
ip neighbour show
```

`arp -a` lists the cache on Windows and many other systems, and `ip neighbour show` does it on Linux. If two different IP addresses show the same MAC address, and one of them is the gateway, the host's ARP cache is probably poisoned. On the switch, find which port that MAC address is on:

```text
show mac address-table address 0050.56aa.bb01
show ip arp inspection log
```

A MAC address on an access port that should only hold a laptop, while also claiming the gateway's IP address, is the attacker. Shut that port down (`shutdown`) to stop the attack, then collect evidence and follow your incident process. Clear the ARP caches on affected hosts afterwards (`arp -d *` on Windows from an administrator prompt, or `ip neighbour flush dev eth0` on Linux, using your interface name) so they relearn the correct addresses.

### Common mistakes

- Telling users to ignore a certificate warning "because it is probably nothing".
- Shutting down the port and not checking whether the attacker moved to another port.
- Assuming a switched network cannot be intercepted. Switches limit accidental sharing, not deliberate ARP attacks.
- Using unencrypted management protocols such as Telnet and HTTP, which a MITM can read and change.
- Fixing the symptom, such as clearing the cache, and leaving the cause in place.

### Key ideas

- MITM is the outcome of ARP, DHCP or DNS spoofing, rogue access points or a compromised device.
- The attacker forwards traffic so that everything looks normal.
- TLS with certificate checking means a relay cannot read or alter the traffic without a certificate warning.
- HSTS stops downgrade to plain HTTP. Telnet and plain HTTP management can be read.
- Evidence includes a gateway MAC that changes or two IP addresses with one MAC.

### Key terms

- **Man-in-the-middle (MITM)**: an attacker relaying traffic between two parties without their knowledge.
- **Evil twin**: a rogue wireless access point that copies a real network's name.
- **TLS certificate**: a signed statement that a public key belongs to a named server.
- **HSTS**: a header telling browsers to use only HTTPS for a site.
- **Gateway**: the router address hosts use to reach other networks.

## Lesson 3: VLAN hopping

A company puts its finance team on VLAN 30 and its guests on VLAN 10, on the same switches, so that a guest's laptop should never see a finance server. A VLAN is a separate broadcast domain inside a switch, and the switch keeps frames of different VLANs apart. VLAN hopping is a way for a device to break that separation and reach a VLAN it was never assigned to. It does not exploit a flaw in the VLAN idea. It exploits ports that were left at their defaults or configured loosely. By the end of this lesson you will understand the two ways it is done and the few settings that prevent both.

### How VLANs share links

A switch port is normally either an **access port**, which belongs to one VLAN and sends ordinary frames, or a **trunk**, which carries many VLANs between switches over a single cable. To tell the VLANs apart on a trunk, each frame gets an 802.1Q tag that names its VLAN. One VLAN on each trunk, the **native VLAN**, is sent without a tag, so a frame that arrives untagged on a trunk is treated as belonging to the native VLAN. Both attacks below depend on these two facts, trunks and the untagged native VLAN.

### Switch spoofing

Cisco switches can negotiate whether a link is a trunk using the **Dynamic Trunking Protocol (DTP)**. On many switches a port left at its default mode, `dynamic auto`, will become a trunk if the device at the other end asks it to. An attacker plugs a device into a user port and has it send DTP messages, pretending to be a switch. If the port agrees, it becomes a trunk, and the attacker's machine can send and receive frames for every VLAN allowed on it, including the finance VLAN. This is **switch spoofing**.

### Double tagging

The second method needs no negotiation. The attacker sends a frame carrying two 802.1Q tags: an outer tag for the native VLAN and an inner tag for the target VLAN. The first switch receives it on an access port in the native VLAN, and because it sends native-VLAN frames across the trunk untagged, it removes the outer tag and forwards the frame with the inner tag still in place. The next switch reads the remaining tag and delivers the frame into the target VLAN. It works in one direction only: the target's replies cannot come back the same way, so it can send traffic into a VLAN but not hold a conversation. It also needs two conditions: the attacker's port must be in the same VLAN as the trunk's native VLAN, and the trunk must send that native VLAN untagged.

### Why the defaults are the problem

Hopping succeeds mostly where nobody chose a setting. A new switch often leaves every port in `dynamic auto`, keeps all VLANs allowed on trunks, and puts every unconfigured port in VLAN 1, which is also the default native VLAN. Each of these is harmless alone, but together they give an attacker a free trunk, a native VLAN with real users in it and no filtering. Auditing a switch is therefore mostly reading the output of a few commands and asking, port by port, whether it should be doing what it is doing. Any port that shows as trunking and is not an uplink, any user port with negotiation turned on and any trunk that carries VLANs it does not need is a finding.

### Closing the doors

Both attacks are stopped by ordinary configuration. Set every user port to `switchport mode access`, so it can never become a trunk, and turn off DTP with `switchport nonegotiate` on trunk ports so they do not answer negotiation either. Never use VLAN 1 for users, and give each trunk a native VLAN that no user port belongs to, for example 999. With no access port in the native VLAN, double tagging has nothing to start from. Allow only the VLANs each trunk needs with `switchport trunk allowed vlan`, so that a stray trunk would carry little. Put unused ports in an unused VLAN and shut them down, so nobody can plug in and gain access.

Remember what these controls are for. A VLAN separates traffic, but it is not a firewall. Traffic between VLANs should pass through a router or firewall with rules, so that a mistake in the separation is not the only thing between guests and finance.

### In practice

A hardened access port and trunk might look like this:

```text
interface GigabitEthernet1/0/10
 description USER-PORT
 switchport mode access
 switchport access vlan 10
 switchport nonegotiate
 spanning-tree portfast
 spanning-tree bpduguard enable
!
interface GigabitEthernet1/0/48
 description TRUNK-TO-CORE
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport nonegotiate
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,30
!
interface range GigabitEthernet1/0/20 - 24
 switchport mode access
 switchport access vlan 998
 shutdown
```

VLANs 998 and 999 here are unused VLANs created only for parking ports and for the native VLAN. The `bpduguard` line shuts the port if it receives spanning tree messages, which a user port should never see. The `switchport trunk encapsulation dot1q` line is needed on some Cisco platforms and rejected on others, so check the model. Verify with:

```text
show interfaces GigabitEthernet1/0/10 switchport
show interfaces trunk
```

The first should show an operational mode of `static access` and negotiation of trunking `Off`. The second should list only the VLANs you allowed, and show native VLAN 999.

### Common mistakes

- Leaving ports on the default `dynamic auto` mode, which accepts a trunk if the other side asks.
- Using VLAN 1 as the native VLAN and as a user VLAN.
- Changing the native VLAN on one end of a trunk only. A mismatch produces warnings and broken traffic.
- Allowing all VLANs on every trunk.
- Believing VLANs alone are a security boundary. They are separation, and a firewall or ACL should control traffic between them.

### Key ideas

- Access ports carry one VLAN. Trunks carry many, with the native VLAN untagged.
- Switch spoofing abuses DTP negotiation on ports that can become trunks.
- Double tagging uses a native-VLAN access port and untagged native VLAN to push a frame into another VLAN, one way only.
- Fixes: `switchport mode access` on user ports, `nonegotiate`, an unused native VLAN, a trimmed allowed list and shut unused ports.
- VLANs separate traffic. A firewall or ACL still controls what passes between them.

### Key terms

- **VLAN hopping**: reaching a VLAN other than the one a port is assigned to.
- **DTP**: a Cisco protocol that negotiates whether a link becomes a trunk.
- **Native VLAN**: the VLAN whose frames cross an 802.1Q trunk without a tag.
- **Double tagging**: stacking two 802.1Q tags to get past the first switch.
- **Switch spoofing**: a host pretending to be a switch to form a trunk.

## Lesson 4: Denial of service and DDoS

An online shop is quiet on Tuesday morning, and then its website stops answering. The servers are healthy, but nothing is getting through. A denial of service (DoS) attack tries to make a service unavailable by using up something it needs: bandwidth, connection slots, memory or processing time. When the traffic comes from many machines at once, it is a distributed denial of service (DDoS) attack. By the end of this lesson you will understand the main kinds, why blocking one address does not help against a DDoS, and which defences work at which level.

### Three ways to use something up

The first kind is the **volumetric attack**. It simply fills the link with traffic. The shop's servers may be fine, but the connection from the internet to them is full, and real customers cannot squeeze through. Because the packets have already used the bandwidth by the time they reach your router, nothing you configure there can fix it. Only someone upstream of the full link can drop the traffic before it arrives: the internet provider, or a scrubbing service that cleans traffic and passes on the rest.

The second is the **protocol attack**, which abuses how a protocol uses memory. A TCP connection starts with a three-step handshake: the client sends a SYN, the server replies with a SYN-ACK and keeps a record of the half-open connection, and the client completes it with an ACK. In a **SYN flood**, the attacker sends large numbers of SYN packets and never answers the SYN-ACK. Each leaves a half-open entry, the table fills, and genuine clients cannot start connections. RFC 4987 describes the attack and its common mitigations.

The third is the **application-layer attack**. Here each request looks legitimate: for example thousands of searches or login attempts per second, aimed at the most expensive page on the site. The traffic is small enough to fit through the link, yet the web server or database runs out of capacity. They are the hardest to tell from a busy day.

### Reflection and amplification

Attackers can increase their power by using other people's servers. In a **reflection** attack the attacker sends requests to a public server with the victim's address forged as the source, so the server sends its replies to the victim. In **amplification**, the service used gives a reply much larger than the request, such as a misconfigured DNS or NTP server, so a small stream of requests becomes a large stream of replies. The victim sees traffic from legitimate servers all over the internet, which makes simple blocking harder. This works only because the attacker can forge the source address, which brings us to the defences.

### Botnets and why you cannot just block one address

A **botnet** is a group of compromised devices, from home routers to cameras, that an attacker controls and can order to send traffic together. A DDoS from a botnet arrives from thousands of different addresses, many of them ordinary home connections, so blocking one source achieves nothing and blocking them all would take longer than the attack lasts. The traffic has to be handled in aggregate: dropped upstream, spread across a larger network or absorbed by a service with more capacity than the attack. Your own devices can be part of a botnet too, which is one more reason to patch cameras and routers and to watch outbound traffic from them.

### Telling an attack from a busy day

Not every spike is an attack. A promotion email, a news mention or a new software release can multiply traffic in minutes, and treating customers as attackers is costly. Compare the traffic with your baseline from lesson 5 and look at its shape. Real customers come from a spread of countries and networks, use normal browsers, load pages and images and then stop, and buy things. A flood tends to come from unexpected places, repeats the same request, ignores images and cookies, or fills one resource such as the half-open connection table. If you are unsure, ask the business whether anything was launched, and compare with the provider's view of the link.

### Defences in layers

Start with your own good behavior. **Ingress filtering**, described in BCP 38 (RFC 2827), has networks drop packets whose source addresses could not legitimately come from where they arrived. If every network did this, spoofed floods and most reflection would be impossible. Make sure your own DNS and NTP servers are not open to the world so that they cannot be used for amplification.

Then protect your services. Use rate limiting on routers and firewalls to cap abusive traffic types, and turn on SYN cookies on servers, a technique where the server does not store half-open connections but encodes the information in the SYN-ACK it sends. Put public services behind a content delivery network or a DDoS protection service with more capacity than any attack is likely to bring, and keep spare capacity of your own. Finally, plan: agree who calls the provider, who decides what to turn off first, and how users are told, before it happens. During an attack is the wrong time to find the provider's phone number.

### In practice

A router can limit how much of a certain traffic type passes through it. This example uses Cisco modular QoS to rate-limit ICMP echo requests:

```text
ip access-list extended ICMP-ECHO
 permit icmp any any echo
!
class-map match-all ICMP-CLASS
 match access-group name ICMP-ECHO
!
policy-map LIMIT-ICMP
 class ICMP-CLASS
  police 128000 conform-action transmit exceed-action drop
!
interface GigabitEthernet0/0
 service-policy input LIMIT-ICMP
```

The access list picks out ICMP echo, the class map names that traffic, and the policy map allows 128,000 bits per second of it and drops the rest. On a Linux server, SYN cookies are turned on with the kernel setting `net.ipv4.tcp_syncookies=1`, which many distributions already enable by default. To watch half-open connections during a suspected SYN flood:

```bash
ss -tan state syn-recv | wc -l
```

`ss` lists sockets, `-tan` selects TCP, all states and numeric addresses, and `state syn-recv` limits the list to half-open connections. A very large count from many addresses supports a SYN flood. A flood of traffic that fills the internet link cannot be fixed on your own router, as the packets have already used the bandwidth by the time they arrive. Call the provider.

### Common mistakes

- Blocking one source address during a distributed attack.
- Having no contact route to the internet provider until the attack starts.
- Running open DNS resolvers or NTP servers that can be used for amplification.
- Confusing a genuine traffic spike, such as a marketing campaign, with an attack.
- Doing nothing about egress filtering, so your own network can send spoofed traffic.

### Key ideas

- DoS exhausts bandwidth, connection tables or application capacity. DDoS does it from many sources.
- Volumetric floods must be stopped upstream. SYN floods fill the half-open connection table. Application attacks look like real users.
- Reflection and amplification use third-party servers and forged source addresses.
- Ingress filtering (BCP 38), closed resolvers, rate limits, SYN cookies, CDNs and protection services work together.
- Decide who calls the provider and what happens first before an attack.

### Key terms

- **DoS and DDoS**: making a service unavailable from one source or from many.
- **SYN flood**: sending many TCP connection starts without completing them.
- **Amplification**: using a service that sends large replies to small requests.
- **Botnet**: a group of compromised devices under one attacker's control.
- **Ingress filtering (BCP 38)**: dropping packets whose source address could not come from the network they arrive on.

## Lesson 5: Detection and mitigation

Prevention settings reduce risk, but none of them is perfect, and an unnoticed attack is worse than a blocked one. This lesson is about noticing an attack early and responding in an orderly way. Suppose users report certificate warnings and a gateway that behaves strangely. Without a plan, three engineers try three different things and overwrite each other's evidence. By the end of the lesson you will know what to measure in advance, what to collect, and what order to work in when something looks wrong.

### Know what normal looks like

You can only call something unusual if you know what usual is. A **baseline** is a record of normal behavior, taken while the network is healthy: how much bandwidth each link uses at each hour, how many connections the firewall carries, how many DHCP leases and ARP entries a VLAN normally has, which destinations are common. When a link is suddenly at 95 per cent at three in the morning, or a VLAN that has 40 devices reports 4,000 ARP requests a minute, the baseline tells you it is not normal. Without one, every alert is an argument about whether it matters. Take the baseline again after big changes, such as a new office or a new cloud service, because an old baseline raises false alarms.

### Collect from several places

No single source sees every attack, so collect from several and send them to one central system. **Syslog** carries log messages from switches, routers and firewalls to a central server. It records events such as DHCP snooping and DAI violations, port security violations, BPDU guard shutdowns, unexpected MAC address moves and spikes in interface errors, which are the useful switch alerts. **NetFlow and IPFIX** export records of traffic flows, who talked to whom over which port and how much, which is how you spot a flood or an odd data transfer. **SNMP** counters give interface and CPU trends. IDS and IPS alerts, covered in the next module, and endpoint logs add the view from the hosts.

Clocks matter. If one device is four minutes wrong, its events land in the wrong place in the timeline and you cannot tell what happened first. Synchronize every device with NTP before you rely on the logs.

### Reading what the switch tells you

Switch logs are terse, but each message answers the same questions: what rule fired, on which port and VLAN, and which addresses were involved. A DAI message says that an ARP packet on a named port in a named VLAN was dropped because the sender's MAC and IP did not match any binding. A DHCP snooping message says that a server reply arrived on an untrusted port. A port security message names the port and the extra MAC address that triggered it. Together they give you the three facts you need first: where the device is plugged in, which address it claims and when it started. An isolated message may be a printer that was moved, but the same port repeating the message every few seconds is a device to go and find. Set alerts on repeats, and on any violation from a port that carries a server or an uplink.

### Contain, investigate, fix, review

When an incident starts, work in a fixed order. **Containment** comes first: limit the spread. Shut down or isolate the affected port or segment. Before you change anything, write down what you see and keep copies of the relevant logs, since a fix may erase evidence. Then investigate how far it went: which hosts, which accounts, which period. Use the ticket to record what you did and when, so the timeline is clear later.

Next, fix the cause, not only the symptom. Clearing a poisoned ARP cache means little if the attacker's port is still active, and replacing a stolen laptop's password means little if the port that let it in still has no 802.1X. After the attacker is out, close the gap that let them in: a missing control, a default setting, an unpatched device. Then test the control. In a lab or a maintenance window, check that DHCP snooping really drops a rogue server and that unused ports really are shut. Only test on equipment you own, with written approval, and never attack production.

Finally, review. Update the baseline, the checklist and the **runbook**, the written steps for a known type of incident, with what you learned, so that the next person starts from a better place.

### In practice

A short triage order for "users report certificate warnings and the gateway acts strangely":

```text
1. On an affected host:   arp -a            (is the gateway MAC what you expect?)
2. On the router:         show interfaces <lan-int> | include address
3. On the switch:         show mac address-table address <suspect-mac>
4. On the switch:         show ip dhcp snooping binding
5. On the switch:         show logging | include ARP|DHCP|PORT_SECURITY
6. Contain:               interface <port> / shutdown
7. Record in the ticket:  who, which port, when, what you changed
```

Steps 1 and 2 compare what the host believes with the real MAC address of the router. Steps 3 to 5 locate the suspect port and show what the switch already logged. Syslog entries from DAI and DHCP snooping show the port, VLAN and addresses involved. Once the port is shut down, confirm that the gateway MAC in hosts' ARP tables is correct again, then review how the device got onto that VLAN: an unused port left open, a missing 802.1X policy or physical access.

### Common mistakes

- Turning on logging but never reading or alerting on it.
- Collecting logs from devices with different clocks, so events cannot be ordered.
- Shutting down a port and not writing down what you saw first.
- Treating an alert as fixed when the alert stops, not when the cause is removed.
- Skipping the baseline, so nothing looks unusual.

### Key ideas

- A baseline of normal traffic and device behavior makes attacks stand out.
- Collect syslog, flow records, SNMP counters and IDS alerts centrally, with clocks synchronized.
- Contain first and keep evidence, then investigate, fix the cause and close the gap that allowed it.
- Test controls in a safe window with written approval.
- Review afterwards and update the baseline and runbook.

### Key terms

- **Baseline**: a record of normal network behaviour used for comparison.
- **NetFlow/IPFIX**: records of traffic flows between addresses and ports.
- **Syslog**: a standard for sending log messages to a central server.
- **Containment**: limiting the spread of an attack before fixing its cause.
- **Runbook**: written steps for handling a known type of incident.

## Lesson 6: BGP hijacks and route leaks

The attacks so far happened inside one LAN. BGP, the protocol that joins thousands of independent networks into the internet, has a different weakness. A router that speaks BGP trusts what its neighbors tell it, so a wrong or malicious announcement can send traffic for someone else's addresses to the wrong place. By the end of this lesson you will understand how a hijack and a route leak happen, why they are hard to stop at the source, and which filters and checks protect your own prefixes and the networks around you.

### How BGP decides, and what it does not check

Each network that takes part is an **autonomous system (AS)** with its own AS number. It announces to its neighbors the address blocks (prefixes) it can reach, and passes on what it learns, adding its AS number to the path. Routers then choose among the routes they hear, mostly by longest matching prefix and then by shortest AS path. Look at what is missing: nothing in basic BGP checks that the AS announcing a prefix owns it. The system works on the assumption that every operator announces only what it should.

### Prefix hijacks

A **prefix hijack** happens when an AS announces address space it does not own. Neighbors accept it, pass it on, and traffic for that space starts flowing toward the hijacker, who can drop it, inspect it or impersonate the real destination. Some hijacks are attacks, and many are mistakes, such as a typo in a configuration.

The longest-prefix rule makes this worse. Suppose the owner announces `203.0.113.0/24`, and someone else announces `203.0.113.0/25`, a smaller block inside it. Routers prefer the more specific route, so the hijacker attracts the traffic for that half even though the owner's route is still there. In 2008 a Pakistani ISP announced a more specific prefix covering YouTube's addresses, intending to block the site inside its own network. The announcement leaked to other networks and made YouTube unreachable for many users for a time.

### Route leaks

A **route leak** is different. Nobody lies about ownership. A network passes routes beyond the scope they were meant for, for example a customer that learns routes from one provider and announces them to a second one. The second provider may then send traffic for the first provider's customers through the customer, whose small links cannot carry it. Leaks are normally caused by missing filters, not by attackers, but the effect on users is the same: slow or lost traffic.

### Filters that protect you and others

The first defence is to filter what you announce and what you accept. A customer should announce only its own prefixes, and an enterprise connected to two ISPs should never pass one ISP's routes to the other, or it becomes a path between them. Use a prefix list for each neighbor, in both directions. Add a **maximum-prefix limit** to each session. If a neighbor sends more routes than expected, the router warns or shuts the session, which protects your routing table from a leak that floods it.

Operators build customer filters from records in the **Internet Routing Registry (IRR)**, where networks register which prefixes they may announce. The MANRS initiative gathers good practice for operators: filtering, anti-spoofing, coordination and validation.

### Checking origin with RPKI

Filters rely on trust in records. The **Resource Public Key Infrastructure (RPKI)**, described in RFC 6480, adds cryptographic proof. The owner of address space publishes a signed **Route Origin Authorization (ROA)**, which states which AS may originate a prefix and the longest prefix length that AS may announce. A router that does **route origin validation** (RFC 6811) compares each route it receives with the ROAs and marks it as valid, invalid or not found. Dropping invalid routes stops many hijacks and mistakes, including the more-specific trick above, if the ROA's maximum length is set tightly. RFC 9319 advises limiting the maxLength setting to what you really announce. A ROA with a loose maximum length would make the hijacker's smaller announcement valid.

RPKI checks the origin AS, not the whole path, so a route leak can still pass validation, and not everyone drops invalid routes yet. It is one layer among several.

### Watching your own prefixes

Finally, monitor, because you cannot rely on other networks to notice for you. Use alerting services that notify you when your prefix appears to be originated by another AS or when a new more-specific appears, and use public looking glasses and route collectors to see how the rest of the internet sees your announcements. Keep ROAs and registry records up to date when addresses change, and put your upstream providers' operations contacts in the runbook, because fixing a bad announcement in the end means asking another network to withdraw it.

### In practice

An enterprise connected to two ISPs should announce only its own prefix. A Cisco IOS sketch with a documentation prefix and AS numbers (syntax differs between platforms):

```text
ip prefix-list MY-PREFIXES seq 5 permit 203.0.113.0/24
!
route-map TO-ISPS permit 10
 match ip address prefix-list MY-PREFIXES
!
router bgp 64500
 neighbor 192.0.2.1 remote-as 64496
 neighbor 192.0.2.1 route-map TO-ISPS out
 neighbor 192.0.2.1 maximum-prefix 10000 80
 neighbor 198.51.100.1 remote-as 64497
 neighbor 198.51.100.1 route-map TO-ISPS out
 neighbor 198.51.100.1 maximum-prefix 10000 80
```

With this route map, the router sends only `203.0.113.0/24` to either ISP, so it cannot become a path between them. The `maximum-prefix 10000 80` line allows up to 10,000 received prefixes and logs a warning at 80 per cent of that. Check what you are announcing and receiving with:

```text
show ip bgp neighbors 192.0.2.1 advertised-routes
show ip bgp neighbors 192.0.2.1 received-routes
```

(`received-routes` needs `soft-reconfiguration inbound` on that neighbour; `show ip bgp neighbors <address> routes` shows accepted routes.)

If you find that someone else is announcing your prefix, contact your upstream providers and the other network's operations contact, and announce your own more-specific routes if you can, while you work with them to remove the false announcement.

### Common mistakes

- Announcing everything the router knows instead of using an outbound filter.
- Accepting the full internet table from a customer or peer without a filter or a maximum-prefix limit.
- Creating ROAs with a maximum length that is longer than needed, which makes hijacks with more-specific prefixes valid.
- Not keeping ROAs and registry records up to date after address changes.
- Having no contact details for your upstream providers in the incident runbook.
- Assuming the internet will fix a bad announcement quickly.

### Key ideas

- Basic BGP trusts announcements: nothing checks that an AS owns a prefix it announces.
- A hijack announces space the AS does not own. More-specific prefixes win, so they attract traffic.
- A route leak passes routes beyond their intended scope, usually from missing filters.
- Filter inbound and outbound, set maximum-prefix limits, and use IRR data for customer filters.
- RPKI ROAs with tight maximum lengths and route origin validation catch many hijacks. Monitor your prefixes.

### Key terms

- **Autonomous system (AS)**: a network under one administrative control that has an AS number.
- **BGP hijack**: announcing address space you do not own so traffic comes to you.
- **Route leak**: announcing routes beyond their intended scope.
- **ROA**: a signed record in the RPKI saying which AS may originate a prefix.
- **Route origin validation**: checking received routes against ROAs and treating mismatches as invalid.
