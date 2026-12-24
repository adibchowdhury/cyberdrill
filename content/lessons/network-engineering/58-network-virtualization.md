# Module 58: Network Virtualization

Virtual machines and containers need networks too, and they move between hosts far more often than physical servers do. Network virtualization gives them switching, addressing and isolation in software, and lets a network span racks or data centers without recabling. This module covers virtual switches inside a host, overlay networks, VXLAN, network functions virtualization and the core ideas of software-defined networking. Names and features vary by platform, so check your vendor's documentation for details. Addresses and names are invented examples.

## Lesson 1: Virtual switches

A single physical server can run dozens of virtual machines, and every one of them expects to have a network card, an IP address and a way to reach the rest of the network. The server only has two or four real network ports. This lesson explains how a **virtual switch** solves that: a switch made of software, living inside the host, that connects the virtual machines to each other and to the physical network. By the end you should be able to follow a frame from one virtual machine to another, explain why the physical switch port next to the host is usually a trunk, and name the first things to check when a virtual machine cannot reach the network.

Throughout this module we follow an invented company, Harbor Foods, which runs two data centers, DC-East and DC-West. In DC-East a host called `kvm-east-01` runs three virtual machines: `web01` and `web02` in VLAN 10, and `db01` in VLAN 20. A **virtual machine** (VM) is a complete computer simulated by software, and the software that runs VMs on a physical server is the **hypervisor**.

### The problem: many computers, few cables

In a physical server room, every computer has its own cable to a switch port, and the switch learns which MAC address sits behind which port. Inside a hypervisor host there are no cables, yet the VMs still need to behave as if they were separate computers plugged into a network. Each VM is given one or more **virtual network interface cards**, or vNICs. A vNIC looks to the guest operating system like an ordinary Ethernet card with its own MAC address, but it is only a piece of software.

Something has to connect those vNICs together and to the real world. That something is the virtual switch. It has virtual ports, one for each vNIC, and it has one or more **uplinks**, which are the host's physical network cards connected to a real switch. Everything a VM sends goes out of its vNIC into a virtual switch port, and the virtual switch decides where to forward it, exactly as a physical switch would.

### How a virtual switch forwards a frame

Take `web01` sending a frame to `web02`, both on `kvm-east-01`. The frame leaves `web01`'s vNIC and arrives at the virtual switch. The switch looks at the destination MAC address. Because `web02` is plugged into another port of the same switch, the switch delivers the frame straight to that port. The frame never touches a physical network card and never appears on the cable to the physical switch. This is **local switching**, and it is fast because it is just memory being copied inside one machine.

Now `web01` sends a frame to the default gateway, a router somewhere in the data center. The virtual switch does not have the gateway's MAC address on any of its VM ports, so it sends the frame out of an uplink. The physical switch receives it on the port connected to that uplink and treats it as any other frame. Replies come back in through the same uplink and the virtual switch delivers them to `web01`'s port.

A virtual switch differs from a physical one in how it learns addresses. A hypervisor already knows every vNIC MAC address, because it created them, so it does not need to discover local VMs by watching traffic. It only needs to treat everything else as "somewhere out of the uplink". That also explains how many virtual switches avoid loops without Spanning Tree Protocol, the loop-prevention protocol from the switching modules. They follow a simple rule: a frame that arrives from an uplink is never sent back out of another uplink. Not every implementation works this way: the Linux bridge, for example, has a Spanning Tree option you can switch on, so check how the platform you use behaves. Frames only travel between a VM and the outside, or between two VMs, so a loop cannot form through the host. If you cable two uplinks of one host into two physical switches, the physical switches still need to run their own loop protection between themselves.

### VLANs and why the physical port is a trunk

Harbor Foods keeps web servers and databases in different VLANs. A **VLAN** is a logical group of ports that behave like a separate switch, and the **802.1Q** standard marks frames with a 12-bit VLAN ID so several VLANs can share one cable. A cable that carries tagged frames for several VLANs is a **trunk**.

A virtual switch supports VLANs too. Most platforms group the ports with the same settings into a **port group** (VMware's name) or assign a VLAN ID directly to a VM's adapter (Hyper-V's approach). When `web01`'s port is set to VLAN 10, the virtual switch adds an 802.1Q tag with ID 10 to every frame leaving through the uplink, and it removes the tag for frames arriving from the uplink with ID 10. The VM itself never sees a tag.

This explains the most common fault in virtual networking. The uplink carries frames for VLANs 10 and 20 at the same time, so the physical switch port it plugs into must be a trunk that allows both. If the physical port is an access port, which accepts untagged frames for one VLAN only, the tagged frames are dropped or placed in the wrong VLAN. The VM looks perfectly configured and still cannot reach anything. The reverse mistake is allowing the VLAN on the virtual switch but forgetting to add it to the trunk's allowed list.

Two VMs in the same VLAN on the same host never meet the physical network, so a physical firewall or access list cannot see their traffic. Two VMs in different VLANs must go through a router, which is normally the physical network, so that traffic leaves through the uplink and returns on the same cable. Security rules that depend on inspecting traffic between VMs on one host need a virtual firewall or a rule inside the hypervisor's own switch features.

### Uplinks, teaming and the common implementations

A single uplink is a single point of failure, so hosts normally have at least two. Grouping uplinks is called **NIC teaming** (Windows) or a bond (Linux). The virtual switch then spreads VM traffic across the uplinks and carries on if one fails. Each VM's traffic is usually kept on one uplink at a time, so one VM does not automatically get the combined bandwidth.

You will meet several implementations of the same idea. On Linux, a **bridge** connects interfaces, and **Open vSwitch** is a more feature-rich virtual switch used by many cloud and virtualization platforms. VMware vSphere offers a standard switch that is configured one host at a time and a distributed switch that is managed centrally for many hosts. Hyper-V on Windows Server calls its own version a virtual switch and can bind it to a physical adapter as an external switch, to the host only as an internal switch, or to nothing outside as a private switch.

### In practice

- On a Linux host you can build a bridge by hand. These commands create a bridge named `br0`, attach the physical interface `eth1` as its uplink, turn on VLAN filtering and show the result:

```bash
ip link add name br0 type bridge vlan_filtering 1
ip link set dev eth1 master br0
ip link set dev br0 up
bridge vlan add dev eth1 vid 10
bridge vlan add dev eth1 vid 20
bridge link show
bridge vlan show
```

`bridge link show` lists each interface that belongs to a bridge and its state, so you can confirm `eth1` is attached and forwarding. `bridge vlan show` lists the VLAN IDs each port allows. If VLAN 20 is missing from the uplink's list, frames for `db01` will not leave the host.

- On Hyper-V, this PowerShell creates an external switch on a physical adapter and puts a VM in VLAN 10. `-AllowManagementOS $false` stops the host itself from sharing that adapter:

```text
New-VMSwitch -Name "External-East" -NetAdapterName "Ethernet 2" -AllowManagementOS $false
Set-VMNetworkAdapterVlan -VMName web01 -Access -VlanId 10
Get-VMNetworkAdapterVlan -VMName web01
```

`-Access` means the VM sends untagged frames and the switch tags them. The last command shows the mode and VLAN ID so you can check it against the physical trunk.

- When a VM cannot reach its gateway, work from the inside out: is the vNIC connected to a virtual switch, is it in the right VLAN, does the uplink carry that VLAN, and does the physical port allow it?

### Common mistakes

- Setting a VLAN on the virtual switch but not allowing it on the physical trunk.
- Plugging a host uplink into an access port when the virtual switch sends tagged frames.
- Assuming traffic between two VMs on the same host and VLAN passes through the physical firewall. It does not.
- Cloning a VM and leaving the same MAC address on both copies, which causes intermittent connectivity.
- Assuming every virtual switch handles loops the same way. Many do not run Spanning Tree, while the Linux bridge can.

### Key ideas

- A virtual switch connects the vNICs of VMs to each other and, through uplinks, to the physical network.
- Frames between VMs on the same host and VLAN are switched in memory and never leave the host.
- The hypervisor knows its VMs' MAC addresses, and many virtual switches avoid loops by never forwarding a frame from one uplink to another.
- VLAN tags are added and removed at the virtual switch, so the physical switch port must be a trunk that allows the same VLANs.
- Troubleshoot from the VM outward: vNIC, virtual switch VLAN, uplink, physical port.

### Key terms

- **Virtual switch**: software that switches frames between virtual machines and the physical network.
- **vNIC**: a virtual machine's virtual network interface card.
- **Uplink**: a physical NIC that connects a virtual switch to the physical network.
- **Trunk**: a link that carries traffic for several VLANs using 802.1Q tags.
- **Port group**: a named set of virtual switch ports that share settings such as the VLAN ID.
- **Hypervisor**: software that runs virtual machines on a physical host.

## Lesson 2: Overlay networks

Harbor Foods has a problem. The application behind `web01` and `web02` must be able to move from DC-East to DC-West when DC-East has maintenance, and it must keep the same IP addresses, because other systems have those addresses written into their configuration. But DC-East and DC-West are separate sites joined by routers. A VLAN stops at the nearest router, so the same subnet cannot simply exist in both buildings. This lesson introduces the **overlay network**, the idea that lets a network seem to stretch across routed infrastructure. By the end you should be able to explain what an overlay and an underlay are, follow a packet through encapsulation, and say what the technique costs.

### Why VLANs run out of road

Ordinary VLANs are a layer 2 technique. A frame stays in its VLAN only as far as switches share a layer 2 network, and a good data center design deliberately breaks layer 2 up into small pieces joined by routers, because large flat layer 2 networks are fragile. A broadcast storm or a loop spreads to every switch in the VLAN. Layer 3 links are more stable and can use all links at once.

That design has a cost for virtualization. A VM that moves to a host in another rack or site would normally land in a different subnet and need a new address. VLANs also have a hard ceiling: the 802.1Q tag has 12 bits for the VLAN ID, and two values are reserved, which leaves 4,094 usable VLANs. A provider hosting thousands of customers, each wanting a few networks, runs out.

### The idea: a network inside a network

An overlay solves both problems by building a virtual network on top of another network instead of changing the physical one. The physical network that carries everything is the **underlay**. All it has to do is deliver ordinary IP packets from one device to another. The **overlay** is the virtual network the VMs see, with its own subnets and its own addresses.

The trick is **encapsulation**, meaning wrapping one packet or frame inside another, like putting a letter in a second envelope. Special devices at the edge of the overlay, the **tunnel endpoints**, do the wrapping and unwrapping. A tunnel endpoint can be a hypervisor's virtual switch or a physical switch that connects servers. Everything in between, the routers of the underlay, only reads the outer envelope. They never look at the overlay addresses inside, so they need no knowledge of the overlay networks at all.

You already know overlays in simpler forms. A GRE tunnel or an IPsec VPN carries one network's packets inside another's. Data center overlays work on the same principle but are designed to connect thousands of endpoints and to carry layer 2 frames.

### Following one packet through an overlay

Harbor Foods puts the underlay addresses in `10.0.0.0/16`. The hypervisor on `kvm-east-01` has underlay address `10.0.0.1`, and a hypervisor in DC-West, `kvm-west-01`, has `10.0.1.1`. The VMs use an overlay subnet, `192.168.50.0/24`. `web01` is `192.168.50.10` on `kvm-east-01`, and `web02` has been moved to `kvm-west-01`, keeping its address `192.168.50.20`.

When `web01` sends a frame to `web02`, it behaves as though `web02` were on the same switch. Its frame, addressed from `web01`'s MAC address to `web02`'s MAC address, reaches the tunnel endpoint on `kvm-east-01`. That endpoint knows `web02`'s MAC address is reachable at the endpoint `10.0.1.1`. It wraps the whole frame in a new packet whose source is `10.0.0.1` and whose destination is `10.0.1.1`, with a label saying which overlay network the frame belongs to. The underlay routers forward this packet by looking only at those outer addresses. On arrival the endpoint on `kvm-west-01` removes the outer packet, reads the label, and delivers the original frame to `web02`.

Neither VM has any idea that this happened. The address `192.168.50.20` was never rerouted or changed.

### What the underlay must provide

The overlay depends on the underlay completely. If `10.0.0.1` cannot reach `10.0.1.1`, the overlay is broken, however perfect the VM settings are. That is why troubleshooting starts at the underlay: ping the tunnel endpoint addresses and check routing before you examine anything inside the tunnel.

Encapsulation also makes every packet bigger. The extra outer headers are added on top of the original frame, so a full-size 1,500-byte packet from a VM no longer fits on a link with a 1,500-byte **maximum transmission unit** (MTU), the largest packet a link carries without splitting it. The underlay must have a larger MTU, or large packets will be fragmented or dropped. A classic symptom is that pings and small web pages work, while large file transfers stall.

### What overlays do not do

An overlay hides the VMs' addresses from the underlay, but hiding is not encrypting. Anyone who can capture packets on the underlay can still read the contents of the inner frames unless a separate technique such as IPsec or MACsec protects the traffic. Overlays also make troubleshooting harder, because there are now two networks to inspect. A problem can be in the overlay mapping, in the underlay routing or in the MTU. Engineers need monitoring that sees both.

Several overlay protocols exist. VXLAN is the most widespread in data centers and is the subject of the next lesson. Geneve, defined in RFC 8926, is a newer, more flexible format that carries optional extra information and is used by some cloud and container networking products.

### In practice

- Before blaming an overlay fault, prove the underlay path between two tunnel endpoints, with a don't-fragment test to prove the MTU too. On a Linux host this sends a ping that must not be split, using a payload sized so the whole packet is 1,550 bytes (1,522 bytes of data plus 28 bytes of ICMP and IP headers):

```bash
ping -c 3 10.0.1.1
ping -c 3 -M do -s 1522 10.0.1.1
```

`-M do` forbids fragmentation and `-s` sets the payload size. If the first command works and the second reports "message too long" or gets no answer, the underlay MTU is too small for full-size overlay packets.

- When the owner of an application says "the VMs are fine but cannot reach each other across sites", ask: can the two endpoints ping each other, do both ends agree on the overlay network, and does the MTU allow full-size packets?

### Common mistakes

- Debugging only the overlay when the underlay path is broken.
- Forgetting the extra header bytes, so large packets are dropped or fragmented.
- Mixing up overlay and underlay addresses in routing and firewall rules.
- Treating an overlay as secure because its addresses are hidden. It is not encrypted.

### Key ideas

- An overlay is a virtual network whose packets are wrapped inside the packets of a physical network, the underlay.
- Tunnel endpoints add and remove the wrapping. Underlay routers see only the outer addresses.
- Overlays let the same subnet exist in several places and escape the 4,094 VLAN limit.
- The cost is bigger packets, so the underlay MTU must be raised, and two layers to troubleshoot.
- Encapsulation does not encrypt.

### Key terms

- **Overlay**: a virtual network carried inside another network's packets.
- **Underlay**: the physical network that carries the encapsulated traffic.
- **Encapsulation**: wrapping one packet or frame inside another.
- **Tunnel endpoint**: a device that adds or removes the overlay wrapping.
- **MTU**: the largest packet a link carries without fragmenting it.
- **Geneve**: a flexible overlay protocol defined in RFC 8926.

## Lesson 3: VXLAN basics

Of the overlay protocols, **Virtual Extensible LAN** (VXLAN) is the one you will meet most often in data centers. It is defined in RFC 7348. This lesson opens up a VXLAN packet and explains how a tunnel endpoint decides where to send a frame, so you can configure and troubleshoot the connection between Harbor Foods' two data centers. By the end you should be able to name each part of the encapsulation, calculate the overhead, and say what to check when VMs in the same VXLAN segment cannot talk.

### What a VXLAN packet looks like

VXLAN carries a complete Ethernet frame from a VM inside a UDP packet. Follow the layers in the diagram from the inside out: the original frame, then a VXLAN header, then an outer UDP header, an outer IP header and an outer Ethernet header.

{{visual:vxlan-encapsulation}}

The **VXLAN header** is eight bytes long. Its important part is a 24-bit number, the **VXLAN Network Identifier** (VNI), which says which virtual network the inner frame belongs to. Twenty-four bits allow about 16 million VNIs, against 4,094 usable VLAN IDs. Each VNI is its own isolated segment. Two VMs in different VNIs cannot exchange frames even if they have the same MAC address, because the VNI keeps them apart.

The outer **UDP header** has destination port 4789, the number IANA assigned to VXLAN. The source port is calculated by the sending endpoint from the contents of the inner frame, so different conversations get different source ports. Equal-cost multipath routing in the underlay spreads traffic across links by hashing port numbers, and varying the source port is what lets one tunnel use several paths. The outer IP header carries the source and destination of the two endpoints, and the outer Ethernet header is whatever the next hop in the underlay needs.

The device that adds and removes all of this is the **VXLAN tunnel endpoint**, or **VTEP**. A VTEP might be the virtual switch in a hypervisor or a physical leaf switch connecting servers to the fabric. It has an IP address in the underlay and takes part in the overlay as a member of one or more VNIs.

### Counting the overhead

The added headers are the outer Ethernet (14 bytes), outer IPv4 (20 bytes), UDP (8 bytes) and VXLAN (8 bytes), which is 50 bytes. The layout is slightly bigger if the outer frame is tagged with a VLAN (54 bytes) or uses IPv6 (70 bytes).

A VM sending a normal 1,500-byte IP packet creates an inner frame of 1,514 bytes with its Ethernet header. Adding 36 bytes for the VXLAN, UDP and outer IP headers makes the underlay IP packet 1,550 bytes. So the underlay links need an IP MTU of at least 1,550. RFC 7348 requires a VTEP not to fragment the packets it creates and recommends raising the MTU across the physical network. Many data centers go straight to jumbo frames of 9,000 bytes so that nothing is close to the limit. The alternative is to lower the MTU inside the VMs to about 1,450, which works but has to be done on every VM.

### How a VTEP finds the far end

When `web01` sends a frame to `web02`, the VTEP on `kvm-east-01` needs to know the underlay address of the VTEP that has `web02`, much as a switch needs to know which port holds a MAC address. In the simplest design, VXLAN learns this the way a switch does. The VTEP keeps a table of inner MAC addresses and the remote VTEP behind each one. It fills the table by watching traffic: when a frame arrives from `10.0.1.1` carrying `web02`'s source MAC address, the VTEP records "web02 is behind 10.0.1.1".

The problem is the first frame. Broadcasts such as ARP, and frames for MAC addresses not yet in the table, must reach every VTEP in the segment. RFC 7348 solves this by assigning each VNI an underlay **multicast** group. A multicast group delivers one packet to every member that joined it, so a flooded frame is sent once to the group address and the underlay copies it to all VTEPs. This needs multicast routing in the underlay. Many networks avoid that by using **head-end replication**, where the sending VTEP makes a separate unicast copy for each other VTEP in the segment.

Flooding and learning work for small networks but scale poorly. Modern data centers instead use a control plane, a protocol that distributes the mappings in advance. The most common is BGP with EVPN, described in RFC 7432 and, for use with overlays, RFC 8365. VTEPs advertise the MAC and IP addresses they hold as BGP routes, so the others know where everything is without flooding. A later module covers EVPN fabrics in detail. For now, remember that VXLAN is only the packet format, and something else, flooding, learning or EVPN, fills the tables.

### Mapping VLANs to VNIs

Servers usually still speak VLANs on the access side. The VTEP, often a leaf switch, therefore maps a local VLAN to a VNI. In the Harbor Foods design VLAN 10 on both data centers' leaf switches maps to VNI 10010. A frame arriving from `web01` in VLAN 10 is wrapped with VNI 10010, and the far leaf switch maps VNI 10010 back to its VLAN 10 and delivers the frame. The VLAN number only has meaning on each switch, while the VNI means the same thing across the whole fabric. Both ends must agree on the VNI, and a mismatch is a common cause of silent failure.

### In practice

- A Linux host can act as a VTEP, which is a good way to see a tunnel work. This creates a VXLAN interface for VNI 100 with an explicit destination port, bound to the host's own underlay address, and then adds a forwarding entry that points the far VM's MAC address at the remote VTEP:

```bash
ip link add vxlan100 type vxlan id 100 dstport 4789 local 10.0.0.1 dev eth0
ip link set vxlan100 up
bridge fdb add 52:54:00:aa:bb:20 dst 10.0.1.1 dev vxlan100
bridge fdb show dev vxlan100
```

`id 100` is the VNI. `dstport 4789` is set deliberately, because the Linux implementation predates the IANA assignment and uses a different default port. `bridge fdb show` lists the MAC-to-VTEP mappings, which is the table a VTEP uses to decide where to send a frame.

- On a Cisco Nexus switch, `show nve peers` lists the remote VTEPs the switch has found and `show nve vni` lists the VNIs configured with their state. If a peer is missing, check underlay reachability. If the peer is present but the VNI is down, check that both ends use the same VNI.
- When large transfers stall while small pings work, test the underlay path MTU as in the previous lesson.

### Common mistakes

- Leaving the underlay MTU at 1,500 so full-size packets are dropped.
- Mapping the same VLAN to different VNIs on the two ends.
- Blocking UDP 4789 with a firewall in the underlay.
- Assuming VXLAN adds encryption. It does not.
- Forgetting that flooding needs multicast support or head-end replication.

### Key ideas

- VXLAN wraps an Ethernet frame in a VXLAN header, UDP, IP and Ethernet headers, adding about 50 bytes.
- A 24-bit VNI identifies each segment, allowing about 16 million segments.
- A VTEP adds and removes the wrapping and keeps a table of inner MAC addresses and the remote VTEP behind each.
- Unknown and broadcast frames are flooded using multicast or head-end replication, unless a control plane such as BGP EVPN supplies the mappings.
- The underlay must allow the larger packets and carry UDP 4789.

### Key terms

- **VXLAN**: an overlay that carries Ethernet frames in UDP packets.
- **VNI**: the 24-bit identifier of a VXLAN segment.
- **VTEP**: the device that adds and removes VXLAN encapsulation.
- **Head-end replication**: sending a unicast copy of a broadcast or unknown frame to each remote VTEP.
- **BGP EVPN**: a BGP-based control plane that distributes MAC and IP reachability for VXLAN.
- **Multicast group**: an address that delivers one packet to every device that joined it.

## Lesson 4: Network functions virtualization

When Harbor Foods opened a small office in a third city, the old way of connecting it meant ordering a router, a firewall and a load balancer, waiting weeks for delivery and sending a technician to install them. **Network functions virtualization** (NFV) offers another way: run those functions as software on ordinary servers. This lesson explains what a network function is, what it means to virtualize one, where this works well and where it does not, and how traffic is steered through several functions in a row. By the end you should be able to judge when a virtual appliance is a good choice.

### What a network function is

Every network device does a job. A router forwards packets between networks. A firewall allows or blocks traffic by rule. A load balancer spreads requests over several servers. Others translate addresses (NAT), inspect traffic for attacks, or compress traffic on slow links. Each job is a **network function**.

Traditionally each function came in a dedicated box, a **hardware appliance**, built around custom chips for speed and sold with its software as a package. This is reliable and fast, but it has drawbacks: lead times, one box per function, a fixed capacity, and an upgrade means buying new hardware.

### What virtualizing a function means

NFV takes the software out of the box. A **virtual network function** (VNF) is the same job packaged as software that runs on a standard server, usually inside a virtual machine. You can have a virtual router, a virtual firewall or a virtual load balancer from the same vendors that sold the hardware versions. A cloud-native variant runs as a container instead of a full VM. The body that standardized the architecture and vocabulary is ETSI, and its terms, VNF and service chaining, appear throughout the industry.

The practical effects are clear. A function can be deployed from a template in minutes rather than weeks. If more capacity is needed, you start another instance. A second copy can stand by for failover. One physical server can host many functions for many customers, which is how cloud providers sell virtual firewalls and routers. Harbor Foods can start a virtual router and firewall in its new city on a small server, or even in a cloud region, without shipping hardware.

### The performance trade-off

Software forwarding is generally slower than custom hardware. A hardware appliance forwards packets in dedicated chips. A VNF processes each packet in the server's general-purpose CPU, and the packet first passes through the hypervisor's virtual switch, which adds work. For modest branch traffic this is more than enough, and for very high throughput it can be the limit.

Two techniques narrow the gap. **SR-IOV** lets a physical network card present itself as several virtual cards, and gives a VM direct access to one of them so packets skip the virtual switch. **DPDK** is a library that lets software read packets from the network card directly and process them in user space, avoiding much of the operating system's overhead. Both give higher speed in exchange for some flexibility: a VM using SR-IOV, for example, cannot easily use the hypervisor's virtual switch features, and live migration to another host is harder.

Vendors publish the throughput a virtual appliance supports, usually per instance size or licence. Always read that figure for your size and with the features you will turn on, since encryption or deep inspection reduces it. A test with realistic traffic is better than trusting any figure.

### Service chaining

Real traffic often needs several functions in order. A request from a user might pass a firewall, then a load balancer, then reach a web server. Connecting functions in a defined order is **service chaining**. In a physical network, the chain is created by cabling and routing. In a virtual network it is defined in software: the controller or the virtual switch is told to steer matching traffic first to the firewall VNF, then to the load balancer VNF, and then to the destination.

This flexibility is a strength, but it also creates a danger. If a virtual firewall sits on one network and two VMs share a virtual switch on another, the VMs' traffic may never pass through the firewall at all, since the virtual switch delivers it directly. Whenever you add a VNF, trace the path actual packets take and prove they pass through it.

### Virtual does not mean free of work

A VNF is still a system. It runs an operating system that needs patches, it has configuration that must be backed up, it needs monitoring, and it usually needs a licence. It also depends on the host: if the host's CPU is overcommitted or its network card is saturated, every VNF on it suffers. Plan capacity for the traffic the functions process, not just the number of VMs. Finally, a virtual appliance can be copied, so keep track of how many instances exist and which licence each one uses, or old test copies will linger with out-of-date software.

### In practice

- Harbor Foods compares two options for the new office. A hardware firewall takes six weeks to arrive and supports 5 Gbps. A virtual firewall can start tomorrow on the existing server, and the vendor publishes a limit of 1 Gbps for the licence they would buy. The office has 50 users and uses about 100 Mbps at its busiest, so the virtual firewall has plenty of room, and a second instance can be added later for failover.
- To confirm the traffic really goes through a virtual firewall, run a traceroute from a VM and check that the firewall's address appears as a hop, or look at the firewall's session table for the connection you just made:

```text
traceroute 203.0.113.10
```

If the firewall is a routed hop, its address appears in the output. If it is not listed, the traffic is bypassing it.

### Common mistakes

- Expecting a virtual appliance on a busy shared host to match a hardware appliance's speed without testing.
- Placing a virtual firewall where traffic can bypass it, such as between VMs on the same virtual switch.
- Sizing the host for the number of VMs but not for the traffic.
- Leaving a VNF unpatched or unbacked up because it is "just a VM".

### Key ideas

- A network function is a job such as routing, firewalling or load balancing. NFV runs it as software on standard servers.
- NFV gives fast deployment, easy scaling and failover, in exchange for lower raw speed than custom hardware.
- SR-IOV and DPDK increase the speed of software packet handling and limit some flexibility.
- Service chaining steers traffic through several functions in order, and you must verify traffic actually follows the chain.
- A VNF needs patching, monitoring, backup and licensing like any other system.

### Key terms

- **NFV**: running network functions as software on standard servers.
- **VNF**: a network function delivered as software.
- **Hardware appliance**: a dedicated device that performs one network function.
- **Service chaining**: sending traffic through an ordered series of network functions.
- **SR-IOV**: a technique that lets a VM use a slice of a physical NIC directly.
- **DPDK**: a library for fast packet processing in user space.

## Lesson 5: Software-defined networking concepts

By now Harbor Foods has virtual switches in every host, overlays between data centers and virtual appliances. Configuring all of them by logging in to each one is slow and error-prone. **Software-defined networking** (SDN) is the approach of managing the network as one system through software rather than device by device. This lesson explains the idea in terms of the three planes of a network device, how a controller talks to devices and applications, what changes for the engineer, and the risks of centralizing control. By the end you should be able to explain SDN accurately and without hype.

### The three planes

Every network device does three kinds of work. The **data plane** forwards packets: it reads the destination of each one and sends it out the right port, quickly and with little thought. The **control plane** decides how: it runs routing protocols, learns MAC addresses and builds the tables the data plane uses. The **management plane** is how humans and tools configure and monitor the device, through SSH, SNMP or an API.

In a traditional network, every device has all three planes. Each router runs its own routing protocol and builds its own view of the network from what its neighbors tell it. The network works because the devices cooperate, but changing something means touching many devices, and each device decides on its own.

### What SDN changes

SDN separates the control plane from the data plane and moves the decision-making into software on a **controller**. The controller holds a view of the whole network and programs the forwarding devices, which are left with the simple job of forwarding according to the instructions they are given. RFC 7426 describes this layering.

Compare how a change is made. To create a new isolated network in the traditional way, you configure VLANs on several switches, routing on one or two routers, and firewall rules on another device. With an SDN controller you ask for a new network once, and the controller works out and sends the configuration each device needs. The tidy picture of a single controller replacing all control logic is rare in practice. Most products centralize some functions and leave others, such as basic routing between neighbors, on the devices.

### Talking to devices and to applications

A controller needs interfaces in two directions. **Southbound interfaces** connect the controller to the devices below it. OpenFlow is the best-known early example, where a controller sends flow rules to switches. Today, NETCONF (RFC 6241) with YANG data models, and gNMI, a protocol for configuration and streaming data, are common, along with vendor APIs and plain SSH commands. **Northbound interfaces** connect applications and people to the controller, most often as a REST API: a web interface in which your tools send HTTP requests to create, read, change and delete networks and policies.

The controller therefore becomes the single place to ask "what exists" and "make this so". Automation tools, ticketing systems and self-service portals all use the northbound API instead of logging into devices.

### Intent and policy

Many controllers accept **intent**: a statement of what you want rather than how to do it. "The web servers may talk to the database on TCP 5432, and nothing else may" is an intent. The controller turns it into the access lists, VLANs or VXLAN settings that make it true, and keeps checking that the network still matches. Harbor Foods' two data centers use this: the same policy applies to the VMs whichever site they run in.

Where you meet SDN depends on the setting. Data center fabrics use controllers to create overlays and policies. Campus networks use them for wireless and wired access. SD-WAN uses a central controller to manage branch routers. Cloud virtual networks are SDN at the provider's scale: when you create a network in a cloud console, you call a northbound API.

### Risks and limits

Centralization brings new risks. The controller becomes a critical component: if it is down, you may lose the ability to change anything, and in some designs to forward new flows. Devices generally keep forwarding with the last instructions they received when the controller is lost, but this varies by product, so confirm how yours behaves before relying on it. Run controllers as a redundant cluster, restrict access to them tightly, because whoever controls the controller controls the network, and back up their configuration.

A second risk is drift. If an engineer logs in to a managed device and changes it by hand, the controller may overwrite the change later, or the device may disagree with the controller's records. The rule for a managed network is that changes go through the controller.

Finally, SDN does not remove the need for fundamentals. Routing, addressing and the underlay still have to work. The controller automates the configuration, so a wrong command is now applied everywhere at once.

### In practice

- An automation script asks the controller for the list of networks and then creates one. The exact URL and fields depend on the product, so use its API documentation. A generic request looks like this:

```bash
curl -s -H "Authorization: Bearer $TOKEN" https://controller.example.net/api/networks
```

`curl` sends the request, `-s` hides its progress output, and `-H` adds a header. The access token is read from the environment variable `TOKEN` so that it is never typed into the command or saved in a script. The hostname uses the reserved `example.net` domain, so it is an example only.

- Before a planned controller upgrade, the Harbor Foods engineers take a backup, confirm the standby controller is healthy, and check the vendor's guidance on what happens to forwarding during the upgrade.
- If a device's configuration looks different from what the controller says it should be, find out who changed it by hand and put the change through the controller.

### Common mistakes

- Believing SDN removes the need to understand routing and switching. The underlay still has to work.
- Changing managed devices by hand, so the configuration drifts from the controller's.
- Running a single controller with no backup or standby.
- Putting API tokens in scripts or shared files.
- Assuming forwarding continues without the controller, without checking the product's documentation.

### Key ideas

- A device has a data plane that forwards, a control plane that decides and a management plane for configuration.
- SDN moves control decisions into a controller that programs the forwarding devices.
- Southbound interfaces such as NETCONF, gNMI and OpenFlow reach devices. Northbound interfaces, usually REST APIs, serve applications and people.
- Intent lets you state what you want and have the controller work out the configuration.
- The controller must be redundant, protected and backed up, and changes should go through it.

### Key terms

- **SDN**: networking in which a controller programs the forwarding devices.
- **Control plane**: the part that decides how traffic is forwarded.
- **Data plane**: the part that forwards packets.
- **Management plane**: the way administrators configure and monitor a device.
- **Controller**: software that holds the network view and configures devices.
- **Southbound interface**: the interface between a controller and the devices it manages.
- **Northbound interface**: the interface applications use to talk to the controller.
- **Intent**: a statement of the desired network behavior, left to the controller to implement.
