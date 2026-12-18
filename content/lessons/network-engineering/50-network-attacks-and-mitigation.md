# Module 50: Network Attacks and Mitigation

Most network attacks do not break clever cryptography. They abuse trust that protocols give away for free: any host may claim any address, any switch port may be told to trunk, and any source may send as much traffic as the link carries. Knowing how each attack works tells you which feature stops it and which log entry shows it. This module covers spoofing, man-in-the-middle attacks, VLAN hopping, denial of service, and how to detect and reduce all of them. Examples use Cisco IOS and IOS XE syntax with invented values from private and documentation ranges. Options vary by software version and vendor, so check your device's documentation before changing a production device. Only test attacks on equipment you own or have written permission to test.

## Lesson 1: Spoofing attacks

Spoofing means sending traffic that claims to be something it is not: a different MAC address, IP address or DNS answer. Many core protocols were designed for trusted networks and do not check these claims.

### Key ideas
- **MAC spoofing.** A host sets its network card to use another device's MAC address. Switches learn MAC addresses from source addresses, so the switch may start sending that device's frames to the attacker's port.
- **ARP spoofing (poisoning).** ARP replies are accepted without proof. A host can send replies saying "the gateway's IP address is at my MAC address", and neighbours update their ARP caches.
- **IP spoofing.** An attacker sets a false source IP address. It works best when replies do not matter, such as in floods. Replies go to the forged address, not to the attacker.
- **DHCP spoofing.** A rogue DHCP server answers client requests faster than the real one and hands out a false gateway or DNS server.
- **DNS spoofing (cache poisoning).** False answers are placed in a resolver's cache, so names resolve to the attacker's address.
- **Layer 2 spoofing stays on the local network.** MAC, ARP and DHCP attacks need the attacker to be on the same VLAN or broadcast domain. That makes access ports the place to defend.
- **Defences by layer.** Port security limits MAC addresses per port. DHCP snooping and Dynamic ARP Inspection (DAI) check DHCP and ARP messages. IP Source Guard checks source addresses against known bindings. DNSSEC lets a resolver verify DNS answers.

### In practice
DHCP snooping builds a table of which MAC and IP address belong on which port, from legitimate DHCP exchanges. Dynamic ARP Inspection and IP Source Guard use that table:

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

Only ports toward the real DHCP server or the rest of the network are trusted. Access ports stay untrusted, so a rogue DHCP offer from a user port is dropped. Check the result with `show ip dhcp snooping binding` and `show ip arp inspection`. Hosts with static IP addresses have no DHCP binding, so they need a static ARP inspection entry or a trusted port, or DAI will drop their ARP.

### Common mistakes
- Trusting every port, including user ports, when turning on DHCP snooping.
- Turning on DAI before DHCP snooping has built its table, which drops legitimate traffic.
- Forgetting printers and servers with static addresses.
- Assuming a firewall at the edge stops attacks that never leave the local VLAN.
- Treating port security alone as protection against ARP spoofing. It limits MAC addresses, not what ARP says.

### Key terms
- **Spoofing**: forging an address or identity in a packet or message.
- **ARP poisoning**: filling a host's ARP cache with false mappings.
- **Rogue DHCP server**: an unauthorised server that gives out addresses and settings.
- **Trusted port**: a switch port allowed to carry DHCP server replies and trusted ARP.
- **DHCP snooping binding table**: the switch's record of which address belongs to which port.

## Lesson 2: Man-in-the-middle attacks

In a man-in-the-middle (MITM) attack the attacker sits between two parties, reads or changes traffic, and forwards it so both sides keep working. Users often notice only a certificate warning or a slow connection.

### Key ideas
- **MITM is a result, not a single technique.** ARP spoofing, a rogue DHCP server, DNS spoofing, a rogue wireless access point (an "evil twin") or a compromised router can each put an attacker in the path.
- **The attacker must forward traffic.** If packets are not passed on, the user loses connectivity and notices at once. A good attacker relays everything, so the network seems normal.
- **Encryption with verification defeats it.** TLS authenticates the server with a certificate. An attacker cannot present a valid certificate for the real name unless a trusted certificate authority is compromised or the client is tricked into trusting a false one.
- **Certificate warnings are evidence.** Users who click through warnings remove the protection. A sudden wave of warnings for sites that worked yesterday is a sign of interception.
- **Downgrade and stripping attacks.** An attacker may try to push a connection from HTTPS back to HTTP. HTTP Strict Transport Security (HSTS) tells browsers to refuse plain HTTP for a site.
- **Signs on the network.** Two IP addresses with the same MAC address in an ARP table, the gateway's MAC address changing, duplicate-address warnings, an unexpected DHCP server and slower traffic can all point to a MITM.
- **Defences.** The Layer 2 controls from Lesson 1, encrypted protocols such as SSH, HTTPS and VPNs, 802.1X on wired and wireless networks, wireless authentication that checks the access point, and monitoring.

### In practice
On a Windows or Linux host, the ARP table shows what the host believes. Compare the gateway's MAC address with the one on the router:

```text
arp -a
```

```text
ip neighbour show
```

If two different IP addresses show the same MAC address, and one of them is the gateway, the host's ARP cache is probably poisoned. On the switch, find which port that MAC address is on:

```text
show mac address-table address 0050.56aa.bb01
show ip arp inspection log
```

A MAC address on an access port that should only hold a laptop, while also claiming the gateway's IP address, is the attacker. Shut that port down (`shutdown`) to stop the attack, then collect evidence and follow your incident process. Clear the ARP caches on affected hosts afterwards (`arp -d *` on Windows from an administrator prompt, or `ip neighbour flush all` on Linux) so they relearn the correct addresses.

### Common mistakes
- Telling users to ignore a certificate warning "because it is probably nothing".
- Shutting down the port and not checking whether the attacker moved to another port.
- Assuming a switched network cannot be intercepted. Switches limit accidental sharing, not deliberate ARP attacks.
- Using unencrypted management protocols such as Telnet and HTTP, which a MITM can read and change.
- Fixing the symptom, such as clearing the cache, and leaving the cause in place.

### Key terms
- **Man-in-the-middle (MITM)**: an attacker relaying traffic between two parties without their knowledge.
- **Evil twin**: a rogue wireless access point that copies a real network's name.
- **TLS certificate**: a signed statement that a public key belongs to a named server.
- **HSTS**: a header telling browsers to use only HTTPS for a site.
- **Gateway**: the router address hosts use to reach other networks.

## Lesson 3: VLAN hopping

VLANs keep traffic separated on shared switches. VLAN hopping is an attack that lets a host reach a VLAN it was never assigned to. It depends on switch ports that are configured or left at defaults that allow it.

### Key ideas
- **Switch spoofing.** Some switch ports negotiate trunking with Dynamic Trunking Protocol (DTP). An attacker's device pretends to be a switch and negotiates a trunk, then receives traffic for every VLAN allowed on it.
- **Double tagging.** The attacker sends a frame with two 802.1Q tags. The first switch removes the outer tag, which matches the native VLAN of the trunk, and forwards the frame with the inner tag still in place. The next switch then delivers it into the VLAN named by the inner tag. Traffic goes one way only, because replies cannot come back the same way.
- **Double tagging needs two conditions.** The attacker's access port must be in the trunk's native VLAN, and the trunk must carry that native VLAN untagged.
- **The fixes are simple settings.** Set user ports to `switchport mode access` and turn DTP off with `switchport nonegotiate` on trunks. Do not use VLAN 1 for users, and give each trunk an unused native VLAN. Allow only the VLANs needed on each trunk. Shut down unused ports.
- **Private VLANs and port-based ACLs** add more control but are not needed to stop these two attacks.
- **Verify the result.** `show interfaces trunk` and `show interfaces <int> switchport` show what each port really is.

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

VLANs 998 and 999 here are unused VLANs created only for parking ports and for the native VLAN. The `switchport trunk encapsulation dot1q` line is needed on some Cisco platforms and rejected on others, so check the model. Verify with:

```text
show interfaces GigabitEthernet1/0/10 switchport
show interfaces trunk
```

The first should show an operational mode of `static access` and negotiation of trunking `Off`. The second should list only the VLANs you allowed.

### Common mistakes
- Leaving ports on the default `dynamic auto` mode, which accepts a trunk if the other side asks.
- Using VLAN 1 as the native VLAN and as a user VLAN.
- Changing the native VLAN on one end of a trunk only. A mismatch produces warnings and broken traffic.
- Allowing all VLANs on every trunk.
- Believing VLANs alone are a security boundary. They are separation, and a firewall or ACL should control traffic between them.

### Key terms
- **VLAN hopping**: reaching a VLAN other than the one a port is assigned to.
- **DTP**: a Cisco protocol that negotiates whether a link becomes a trunk.
- **Native VLAN**: the VLAN whose frames cross an 802.1Q trunk without a tag.
- **Double tagging**: stacking two 802.1Q tags to get past the first switch.
- **Switch spoofing**: a host pretending to be a switch to form a trunk.

## Lesson 4: Denial of service and DDoS

A denial of service (DoS) attack tries to make a service unavailable by using up something it needs: bandwidth, connections, memory or processing. A distributed denial of service (DDoS) attack comes from many sources at once, so blocking one address does not help.

### Key ideas
- **Volumetric attacks** fill the link with traffic. The target may be fine, but the connection to it is full. Only upstream help, such as the internet provider or a scrubbing service, can remove traffic before it reaches your link.
- **Protocol attacks** abuse how a protocol uses resources. A SYN flood sends many TCP connection requests and never completes them, filling the server's table of half-open connections.
- **Application-layer attacks** send requests that look valid, such as thousands of expensive searches, so a web server runs out of capacity. They need less traffic and are harder to tell from real users.
- **Reflection and amplification.** The attacker sends small requests with the victim's spoofed address as the source to servers that reply with much larger answers, such as misconfigured DNS or NTP servers. The victim receives the large replies.
- **Botnets** are groups of compromised devices that attackers control. They supply the many sources in a DDoS.
- **Defences are layered.** Filter spoofed source addresses at the network edge (BCP 38, RFC 2827, ingress filtering). Use rate limiting and SYN cookies on servers and firewalls. Put services behind a content delivery network or DDoS protection service. Keep spare capacity. Make sure your own DNS and NTP servers are not open resolvers or amplifiers.
- **Plan before it happens.** Agree who contacts the provider, what gets turned off first and how users are told.

### In practice
A router can limit how much of a certain traffic type reaches a service. This example uses Cisco modular QoS to rate-limit ICMP echo to a documentation address:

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

On a Linux server, SYN cookies are turned on with the kernel setting `net.ipv4.tcp_syncookies=1`, which many distributions already enable by default. To watch half-open connections during a suspected SYN flood:

```bash
ss -tan state syn-recv | wc -l
```

A very large count of `SYN-RECV` entries from many addresses supports a SYN flood. A flood of traffic that fills the internet link cannot be fixed on your own router, because the packets have already used the bandwidth by the time they reach it. Call the provider.

### Common mistakes
- Blocking one source address during a distributed attack.
- Having no contact route to the internet provider until the attack starts.
- Running open DNS resolvers or NTP servers that can be used for amplification.
- Confusing a genuine traffic spike, such as a marketing campaign, with an attack.
- Doing nothing about egress filtering, so your own network can send spoofed traffic.

### Key terms
- **DoS and DDoS**: making a service unavailable from one source or from many.
- **SYN flood**: sending many TCP connection starts without completing them.
- **Amplification**: using a service that sends large replies to small requests.
- **Botnet**: a group of compromised devices under one attacker's control.
- **Ingress filtering (BCP 38)**: dropping packets whose source address could not come from the network they arrive on.

## Lesson 5: Detection and mitigation

Prevention settings reduce risk, but you also need to notice an attack and respond in an orderly way. Good detection compares what you see now with a known normal.

### Key ideas
- **Know your baseline.** Normal bandwidth, connection counts, ARP and DHCP activity and common destinations make unusual activity stand out. Record them when the network is healthy.
- **Collect from several places.** Syslog from switches and firewalls, NetFlow or IPFIX records, SNMP counters, IDS/IPS alerts and endpoint logs each show different parts of an attack. Send them to a central system with synchronised time.
- **Useful switch alerts.** DHCP snooping and DAI violations, port security violations, BPDU guard events, unexpected MAC moves and interface error spikes.
- **Contain first, then investigate.** Shut down or isolate the affected port or segment, keep logs and records of the original state, and then work out how far it went. Use a ticket to record steps and times.
- **Fix the cause.** After the attacker is out, close the gap that allowed it: a missing control, a default setting or an unpatched device.
- **Test your controls.** Check in a lab or maintenance window that DHCP snooping really drops a rogue server and that unused ports are really shut.
- **Review.** Update the baseline, the checklist and the runbook with what you learned. Never test attacks on production without written approval.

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

Syslog entries from DAI and DHCP snooping show the port, VLAN and addresses involved. Once the port is shut down, confirm that the gateway MAC in hosts' ARP tables is correct again, then review how the device got onto that VLAN: an unused port left open, a missing 802.1X policy or physical access.

### Common mistakes
- Turning on logging but never reading or alerting on it.
- Collecting logs from devices with different clocks, so events cannot be ordered.
- Shutting down a port and not writing down what you saw first.
- Treating an alert as fixed when the alert stops, not when the cause is removed.
- Skipping the baseline, so nothing looks unusual.

### Key terms
- **Baseline**: a record of normal network behaviour used for comparison.
- **NetFlow/IPFIX**: records of traffic flows between addresses and ports.
- **Syslog**: a standard for sending log messages to a central server.
- **Containment**: limiting the spread of an attack before fixing its cause.
- **Runbook**: written steps for handling a known type of incident.

## Lesson 6: BGP hijacks and route leaks

The attacks so far happened inside a LAN. BGP, the protocol that connects networks across the internet, has its own problems. By default a router trusts what its BGP neighbours tell it, so a wrong or malicious announcement can send traffic to the wrong place.

### Key ideas
- **BGP trusts its neighbours.** Each network (autonomous system, or AS) announces the prefixes it can reach. Routers then prefer routes using rules such as the most specific prefix and the shortest AS path. Nothing in basic BGP checks that the announcing network actually owns the prefix.
- **Prefix hijack.** A network announces address space it does not own. Traffic for that space flows toward the hijacker, who can drop it, inspect it or impersonate the real destination. A hijack can be a mistake or an attack.
- **More-specific announcements win.** Routers prefer the longest matching prefix, so a hijacker who announces a smaller block than the owner (for example a /24 inside the owner's /22) can attract the traffic even if the owner's route is still there.
- **Route leak.** A network passes on routes it should have kept to itself, for example a customer that learns routes from one provider and announces them to another. Traffic then flows through a network that cannot handle it. Leaks are usually caused by missing filters, not by an attacker.
- **A well-known example.** In 2008 a Pakistani ISP announced a more-specific prefix covering YouTube's address space, intending to block the site locally, and the announcement spread to other networks and made YouTube unreachable for many users for a while.
- **Prefix filters.** Filter what you accept from each neighbour and what you announce. A customer should announce only its own prefixes, and an enterprise with two ISPs should never announce one ISP's routes to the other.
- **Maximum-prefix limits.** Set a limit on how many prefixes a neighbour may send. If it is exceeded, the session is shut down or warned, which protects you from a leak that floods your table.
- **RPKI route origin validation.** The owner of address space publishes a signed Route Origin Authorization (ROA) stating which AS may originate the prefix and the longest prefix length allowed. Routers can check each received route and treat it as valid, invalid or not found. Dropping invalid routes stops many hijacks and mistakes.
- **IRR and community practice.** Many providers build customer filters from Internet Routing Registry records, and the MANRS initiative documents good routing hygiene for operators.
- **Monitoring.** Use alerts that warn when your prefixes appear to be originated by another AS, and public looking glasses or route collectors to see how the rest of the internet sees your announcements.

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

With this route map, the router sends only 203.0.113.0/24 to either ISP, so it cannot become a path between them. Check what you are announcing and receiving with:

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

### Key terms
- **Autonomous system (AS)**: a network under one administrative control that has an AS number.
- **BGP hijack**: announcing address space you do not own so traffic comes to you.
- **Route leak**: announcing routes beyond their intended scope.
- **ROA**: a signed record in the RPKI saying which AS may originate a prefix.
- **Route origin validation**: checking received routes against ROAs and treating mismatches as invalid.
