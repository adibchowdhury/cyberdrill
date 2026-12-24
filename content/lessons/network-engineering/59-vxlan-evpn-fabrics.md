# Module 59: VXLAN EVPN Fabrics

Data centers need Layer 2 networks that stretch across many racks, without the spanning tree limits of a big switched network. A VXLAN EVPN fabric does this with a routed underlay, a tunnel overlay and BGP to carry the host information. This module covers the underlay, the EVPN route types, the distributed anycast gateway, routing between networks with symmetric IRB, and multihoming. Examples use Cisco NX-OS style syntax and invented networks with private addresses. Other vendors use different commands for the same ideas, so check your platform's documentation before typing anything on a real device.

## Lesson 1: Underlay design with eBGP or OSPF, ECMP and MTU

A data center often has hundreds of servers spread over dozens of racks, and some applications expect their servers to share one Layer 2 network, the same VLAN, wherever the servers sit. A traditional switched network can stretch a VLAN like that, but it needs spanning tree to block redundant links, so half of the cabling does nothing and a single mistake can loop traffic across the whole building. A VXLAN fabric solves this by splitting the job in two. A plain routed network, the underlay, only moves IP packets between switches. The virtual networks that servers see, the overlay, are built on top of it. This lesson covers the underlay, because if it is wrong nothing above it works. By the end you should be able to describe the layout, choose a routing protocol for it, and explain why the MTU must be raised.

### The leaf-spine layout

Picture a fabric of four leaf switches and two spine switches. A **leaf** is the switch at the top of a rack, where servers plug in. A **spine** is a switch that exists only to connect leaves together. Every leaf has one uplink to every spine, so each leaf in our example has two uplinks. Leaves never connect to each other and spines never connect to each other, and servers never plug into spines.

This gives a very regular property: any server on one leaf reaches any server on another leaf by going up to a spine and down again. That is always exactly two switch-to-switch hops, whichever two leaves are involved, so delay is predictable. Capacity is easy to grow too. If the uplinks are getting full, you add a third spine and connect every leaf to it. If you run out of server ports, you add a leaf and connect it to every spine. Nothing already in place has to be redesigned.

### Why the underlay is routed

Every link between a leaf and a spine is a Layer 3 link, meaning it has its own IP address and the switches forward packets by routing, not by learning MAC addresses. This removes spanning tree from the fabric entirely. With routing there is nothing to block, because a routing protocol is happy to use every link at once. A common choice for these links is a point-to-point /31 subnet, which holds exactly two addresses, one for each end. RFC 3021 allows this use of /31 on point-to-point links, and it saves address space compared with the older /30. Some platforms can also run unnumbered links that borrow the loopback address.

Each leaf also has a **loopback** interface, a virtual interface that is always up and carries a /32 address such as 10.0.0.11. This address is important. The leaf uses it as the address of its **VTEP** (VXLAN tunnel endpoint), the part of the switch that wraps server frames inside tunnel packets and unwraps them at the other end. The main job of the underlay is therefore simple to state: make every VTEP loopback reachable from every other VTEP loopback. Nothing else belongs in it. Server subnets travel inside the overlay, and keeping them out of the underlay routing table keeps that table small and stable.

### Choosing OSPF or eBGP

Two routing protocols are common for the underlay. **OSPF** is a link-state protocol you may already know. In a small fabric it is quick to set up: put all links and loopbacks in area 0, mark the links point-to-point, and every switch learns every loopback. **eBGP**, BGP between different autonomous systems (AS, a group of networks under one administration identified by a number), scales better in large fabrics. RFC 7938 describes how large data centers use it: each rack, or each leaf, gets its own private AS number from the 64512 to 65534 range, and the spines share another one. Policy is easy to apply because BGP lets you filter and tag every route.

One detail catches people out with eBGP. BGP rejects any route whose AS path already contains its own AS number, which is its loop prevention. If every leaf used the same AS number, a route learned from one leaf through a spine would be rejected by another leaf, so the leaves would not learn each other's loopbacks. RFC 7938 gives the design reason for giving each leaf or rack a distinct number. Some vendors offer a setting that relaxes the check, but distinct numbers are cleaner. For a first fabric with fewer than about a dozen switches, OSPF is perfectly reasonable. Whichever you choose, use one protocol for the underlay and do not mix them.

### Equal-cost multipath

A leaf has one route to each other leaf's loopback through each spine, and all of them have the same cost. **ECMP** (equal-cost multipath) lets the leaf use all of them together instead of picking one. The leaf computes a hash over fields such as the source and destination address and ports of each packet, and uses the hash to choose a spine. Every packet of one conversation produces the same hash, so it stays on one path and arrives in order, while different conversations spread across all the spines.

VXLAN is designed to work well with this. The outer packet is UDP, and RFC 7348 recommends that the sending VTEP set the outer UDP source port from a hash of the inner frame's headers. Without that, all traffic between two VTEPs would look like one flow and take one path. With it, the underlay sees many different flows even between the same pair of loopbacks. The practical rule is that you gain bandwidth by adding spines and uplinks, and a failed spine only removes one of the equal paths.

### Why the MTU must grow

The MTU, maximum transmission unit, is the largest packet a link will carry without splitting it. Servers normally use 1500 bytes. To tunnel a server frame, the VTEP adds an outer Ethernet header, an outer IP header, a UDP header and an 8-byte VXLAN header, about 50 bytes in total (RFC 7348 describes the extra headers). A full 1500-byte server packet therefore becomes about 1550 bytes on the fabric links. If those links are still at 1500, the oversized packets are dropped or fragmented. RFC 7348 says a VTEP must not fragment VXLAN packets, and it allows the destination VTEP to discard fragments that routers create, so you should plan the MTU instead of relying on fragmentation.

The symptom is confusing. Small pings and DNS lookups work because they are small, but file transfers and web pages stall. Fabric links are normally set to 9216 bytes, the largest value many switches allow, which leaves plenty of room and lets servers use jumbo frames too. Set it on every fabric interface, because the smallest value along any path is the one that counts.

### In practice

A small fabric has two spines and four leaves. Each leaf has two uplinks, one to each spine. An OSPF example on a leaf, with the router ID matching its loopback:

```text
feature ospf
router ospf UNDERLAY
 router-id 10.0.0.11

interface loopback0
 ip address 10.0.0.11/32
 ip router ospf UNDERLAY area 0.0.0.0

interface Ethernet1/49
 no switchport
 mtu 9216
 ip address 10.1.1.1/31
 ip ospf network point-to-point
 ip router ospf UNDERLAY area 0.0.0.0
 no shutdown
```

`no switchport` turns the port into a routed port, `mtu 9216` raises the packet size, and the OSPF lines put the link and the loopback into the routing process. Check the result with `show ip route 10.0.0.12`. A healthy leaf shows two equal-cost next hops, one per spine. Then test the MTU end to end with a large ping that cannot be fragmented, for example `ping 10.0.0.12 packet-size 9000 df-bit source-interface loopback0` (check the exact options for your platform). If small pings work and the large one fails, some link on the path still has the default MTU.

### Common mistakes

- Leaving the default 1500-byte MTU on fabric links, so large frames are dropped and only small pings work.
- Mixing server VLANs into the underlay routing protocol.
- Using the same AS number on every leaf with eBGP without allowing for the loop-prevention rule.
- Forgetting to advertise the loopback, so the VTEPs cannot reach each other.
- Connecting leaves to each other and breaking the simple two-hop design.

### Key ideas

- A leaf-spine fabric connects every leaf to every spine, so any two leaves are two hops apart and capacity grows by adding switches.
- The underlay is a routed network with no spanning tree. Its only job is to make every VTEP loopback reachable.
- OSPF is simple for small fabrics. eBGP scales to large ones, with a distinct AS number per leaf or rack.
- ECMP spreads different flows over all equal paths, helped by the hashed UDP source port in VXLAN.
- VXLAN adds about 50 bytes, so fabric links need an MTU of at least 1550, and usually 9216.

### Key terms

- **Underlay**: the routed IP network that carries VXLAN packets between switches.
- **Leaf-spine**: a design where every leaf connects to every spine.
- **VTEP**: VXLAN tunnel endpoint, the device that adds and removes the VXLAN header.
- **ECMP**: equal-cost multipath, sharing traffic across equal routes.
- **VXLAN**: a tunnel format (RFC 7348) that carries Layer 2 frames inside UDP packets.

## Lesson 2: EVPN route types 2, 3 and 5

The underlay now delivers packets between VTEPs, but a VTEP still has a question to answer for every frame: which other VTEP is the destination host behind? The first VXLAN designs answered it by flooding, sending unknown traffic to every VTEP and learning from the replies, the same way an ordinary switch learns MAC addresses. That works, but it wastes bandwidth and does not scale well. EVPN (Ethernet VPN, defined in RFC 7432, with its use for VXLAN described in RFC 8365) replaces flooding with announcements. The leaves tell each other what they know using BGP. This lesson explains the network identifiers, the three route types you will meet most often, and how to read them on a switch.

### Where EVPN fits

BGP can carry more than IPv4 routes. Multiprotocol BGP (MP-BGP) lets one session carry several kinds of information, each in its own **address family**. EVPN is one of them, called `l2vpn evpn` in the configuration. The leaves form BGP sessions with the spines, and the spines relay what they hear. With iBGP, where all switches share one AS, the spines act as route reflectors, which pass routes between peers that do not peer directly. With eBGP, the spines pass routes along and on some platforms they are configured so that they pass routes on without changing the next hop. Check your vendor's guide for the exact settings. Either way, a leaf only needs sessions with the spines, not with every other leaf.

Each virtual Layer 2 network in the fabric has a **VNI** (VXLAN network identifier), a 24-bit number written into every tunnel packet so the receiving VTEP knows which network the frame belongs to. Twenty-four bits give about 16 million networks, far more than the 4,094 usable VLAN IDs. On each leaf a local VLAN is mapped to a VNI. In our running example VLAN 10 is mapped to VNI 10010 on every leaf that has servers in that network. The VLAN number matters only on that switch, while the VNI is the fabric-wide name.

### Type 2: where a host lives

Host A has MAC address 0050.56aa.0011 and IP address 192.168.10.11, and connects to Leaf 1 in VLAN 10. When it sends its first frame, Leaf 1 learns the MAC address on that port in the normal way. Leaf 1 then sends a **type 2 route**, the MAC/IP advertisement, into BGP. It says: this MAC address, and optionally this IP address, in VNI 10010, can be reached through the VTEP at Leaf 1's loopback address. The spines relay it, and every other leaf with VNI 10010 installs the MAC address in its table with Leaf 1's loopback as the next hop.

When Host B on Leaf 3 later sends a frame to Host A, Leaf 3 already knows where to send it. It wraps the frame in a VXLAN packet addressed to Leaf 1's loopback and sends it into the underlay. No flooding took place. The IP address in the route lets leaves do something else useful: **ARP suppression**. Normally Host B would broadcast "who has 192.168.10.11?" to every switch in the VLAN. Because Leaf 3 already holds the IP-to-MAC pair from the type 2 route, it answers on behalf of the host and the broadcast never leaves the leaf.

### Type 3: who takes part in a network

Some traffic cannot be addressed to one known host: broadcasts, unknown unicast and multicast, together called **BUM** traffic. The fabric still needs a way to deliver it to every VTEP that has the VNI. **Type 3 routes**, the inclusive multicast routes, handle this. Each leaf sends one per VNI saying "I am a VTEP for this network". Other leaves use these announcements to build a flood list for the VNI. With **ingress replication**, the sending leaf makes one copy of a BUM frame for each VTEP on the list and sends each as ordinary unicast, so the underlay needs no multicast routing. The alternative is underlay multicast, where the fabric replicates packets, but that adds an extra protocol to run.

A type 3 route is not a host route, and reading it that way is a common error. It only announces that a VTEP belongs to a network. Hosts appear in type 2 routes.

### Type 5: whole subnets

A type 2 route describes a single host. Sometimes you need to announce a whole IP prefix instead: a default route that a border leaf learned from a firewall, or a subnet that sits behind a router outside the fabric. The **type 5 route**, the IP prefix route, carries a prefix and its next hop (RFC 9136 defines it). Sending one route for a /24 is far better than sending 250 host routes. It also means the border leaf does not need to know anything about the hosts behind the firewall, only that the prefix exists and which device to forward to. Type 5 routes are also what let one tenant's fabric reach a data center in another city: each side announces its prefixes and the other imports them.

### Keeping tenants and networks apart

Two further labels control who sees what. A **route distinguisher** (RD) is a value stuck onto each route so that identical prefixes from different tenants, such as two customers both using 192.168.10.0/24, stay different in BGP. A **route target** (RT) is an extended community, a tag attached to the route, that says which networks should import it. A leaf imports a route only if the route carries a target configured for one of its networks. This is how a leaf with no servers in VNI 10010 avoids storing its MAC addresses.

Route targets travel as BGP extended communities. By default some platforms send only standard communities to a neighbor, so the neighbor never receives the tags, and nothing is imported. That is why the BGP neighbor configuration needs `send-community extended` on platforms that require it.

### In practice

Host A at `192.168.10.11` connects to Leaf 1 in VLAN 10, which is mapped to VNI 10010. When it sends its first frame, Leaf 1 learns its MAC, and advertises a type 2 route to the spines. On Leaf 2 you can check the result:

```text
show bgp l2vpn evpn route-type 2
show l2route evpn mac all
show nve peers
```

The first command lists the type 2 routes in the BGP table, the second shows the MAC addresses the leaf has installed from them, and the third shows the remote VTEPs this leaf has built tunnels to. You should see the MAC with the next hop set to Leaf 1's VTEP loopback and VNI 10010. If a leaf never receives type 2 routes for a VNI, check that the VNI is configured on that leaf, that the route targets match and that the BGP session sends the extended community attributes (`send-community extended`).

### Common mistakes

- Forgetting `send-community extended`, so route targets are stripped and no route is imported.
- Configuring a VLAN-to-VNI mapping on one leaf but not another.
- Mismatching route targets between leaves for the same VNI.
- Reading a type 3 route as a host route. It only announces a VTEP's membership.
- Assuming the BGP session being up means EVPN is working. Check the address family and the routes.

### Key ideas

- EVPN is a BGP address family (`l2vpn evpn`) that replaces flood-and-learn with announcements.
- A VNI is the 24-bit fabric-wide ID of a virtual network, mapped to a local VLAN on each leaf.
- Type 2 routes tell leaves where a MAC address and IP address live, which also allows ARP suppression.
- Type 3 routes list the VTEPs in a VNI, so BUM traffic knows where to go.
- Type 5 routes advertise whole IP prefixes.
- Route targets decide which leaves import a route, and they only work if extended communities are sent.

### Key terms

- **EVPN**: a BGP address family that carries Layer 2 and Layer 3 reachability for overlays.
- **VNI**: the 24-bit ID of a VXLAN network.
- **Route type 2**: a MAC/IP advertisement for a host.
- **Route type 3**: an inclusive multicast route that builds the flood list.
- **Route type 5**: an IP prefix route.
- **BUM**: broadcast, unknown unicast and multicast traffic.
- **Route target**: a BGP extended community that controls which routes a network imports.

## Lesson 3: Distributed anycast gateway

A host can talk to its own VLAN without help, but to reach any other subnet it sends packets to a **default gateway**, a router interface with an IP address in its own subnet. In a classic network that gateway is a pair of core switches, and every packet that needs routing travels to them. In a fabric where a VLAN may have servers on every one of fifty leaves, that creates a problem. A server in rack 4 that wants to talk to a server in rack 9 on a different subnet would first cross the fabric to the gateway, be routed, and then cross the fabric back. And if the gateway device fails, every host in the VLAN loses its way out. The distributed anycast gateway removes both problems.

### One gateway address, present everywhere

The idea is easy to state. Every leaf that has hosts in VLAN 10 is given the same gateway IP address, 192.168.10.1, and the same virtual MAC address. A host sends an ARP request for 192.168.10.1, and the leaf it is plugged into answers. The host does not know or care that fifty other leaves hold the identical address. The name comes from **anycast**, an address that exists in many places at once where each sender reaches the nearest one.

The gateway lives on a **switch virtual interface** (SVI), the Layer 3 interface that belongs to a VLAN. On NX-OS it is `interface Vlan10`, and it is put into a special mode, `fabric forwarding mode anycast-gateway`, which tells the leaf to answer for the shared address. The virtual MAC address is configured once for the whole fabric, and it must be the same on every leaf. If two leaves answered with different MACs, a host that moved between them would hold a stale entry.

### What this removes

First, traffic takes a short path. A packet from a host in 192.168.10.0/24 to a host in 192.168.20.0/24 is routed on the first leaf it reaches, then sent across the fabric straight to the destination leaf. It never detours to a central gateway.

Second, hosts keep their gateway when they move. Imagine a virtual machine, a software-based server, moved by the hypervisor from rack 4 to rack 9 while it keeps running. It keeps its IP address and its ARP entry for 192.168.10.1 and the gateway MAC. Because the leaf in rack 9 answers with the same IP and MAC, the VM's entry is still correct and its connections carry on. EVPN helps here too: when the VM appears behind the new leaf, that leaf announces a type 2 route for it, and the other leaves update.

Third, there is no first-hop redundancy protocol. HSRP and VRRP share a gateway address between two devices, one active and one standby. Here every leaf is the gateway for its own hosts, so there is no standby to elect. If a leaf fails, only the servers connected to it are affected. A server connected to two leaves, covered in lesson 5, keeps working through the other.

### The VRF and the gateway

The SVI is usually placed in a **VRF** (virtual routing and forwarding instance), a separate routing table. Giving each tenant a VRF means tenant A's 192.168.10.0/24 and tenant B's identical subnet never meet. The leaf routes between the SVIs of one VRF and consults only that VRF's table. Lesson 4 explains how those routes then cross the fabric.

You can see why the design suits a data center better than a pair of central routers. The central pair needs enough capacity for all inter-subnet traffic in the building and is a bottleneck by design. With the anycast gateway the routing work is shared among all the leaves, each of which handles only the traffic of its own servers, and the capacity of the routing function grows every time a leaf is added.

A leaf only needs the gateway for VLANs that have hosts attached to it, but the address and the virtual MAC must be identical wherever the VLAN appears. If a VLAN is configured on a leaf without the gateway, that leaf's hosts get no answer to ARP for the gateway, and they cannot leave their subnet.

### When a host moves

What happens to the fabric's knowledge when a virtual machine moves? The VM keeps its MAC and IP, and appears behind the new leaf, which learns it and sends a new type 2 route. Now two leaves have announced the same MAC. EVPN resolves this with a **MAC mobility** sequence number (RFC 7432 describes it) carried inside the route. The new announcement carries a higher number than the old one, so every leaf prefers it and updates its table, and the old leaf withdraws its entry. The anycast gateway makes this painless for the VM, because nothing about its gateway changes. If the same MAC keeps jumping between two leaves in quick succession, which usually points to a loop or a duplicate address, platforms detect the repeated moves and can freeze the entry, so look for such messages when a host seems to flap between racks.

### In practice

The same configuration goes on every leaf that serves VLAN 10:

```text
feature fabric forwarding
fabric forwarding anycast-gateway-mac 0000.2222.3333

interface Vlan10
 no shutdown
 vrf member TENANT-A
 ip address 192.168.10.1/24
 fabric forwarding mode anycast-gateway
```

The first two lines enable the feature and set the shared virtual MAC address. The interface lines create the gateway in VRF TENANT-A. From a host in rack 4 and a host in rack 9 on the same subnet, both ping `192.168.10.1` and each gets an answer from its local leaf. The command `show ip arp vrf TENANT-A` on a leaf shows the learned hosts and the gateway address. Each host's ARP table shows the same MAC for the gateway wherever it is, which is the quickest way to confirm the anycast MAC is consistent.

### Common mistakes

- Using different anycast gateway MAC addresses on different leaves.
- Giving the SVI a different IP on each leaf, which defeats the idea.
- Forgetting `fabric forwarding mode anycast-gateway` on one leaf, so that leaf does not answer.
- Adding HSRP on top, which causes conflicting answers.
- Putting the gateway on only some leaves while hosts of that VLAN exist on others.

### Key ideas

- Every leaf serving a VLAN holds the same gateway IP and virtual MAC, so each host's gateway is its local leaf.
- Inter-subnet traffic is routed on the first leaf, with no detour to a central gateway.
- A moving virtual machine keeps its gateway entry, because every leaf answers identically.
- No HSRP or VRRP is needed, and a leaf failure affects only its own hosts.
- The SVI sits in a tenant VRF, and the virtual MAC is configured once and must match everywhere.

### Key terms

- **Anycast gateway**: the same gateway IP and MAC on every leaf.
- **SVI**: a switch virtual interface, the Layer 3 interface of a VLAN.
- **VRF**: a separate routing table, used here per tenant.
- **First-hop redundancy protocol**: HSRP, VRRP or similar protocols that share a gateway between two devices.
- **Host mobility**: a host moving to another leaf and keeping its addresses.

## Lesson 4: Symmetric IRB and L3VNIs

With the anycast gateway, a leaf can route between the subnets of one tenant. The remaining question is what happens next. Host A, 192.168.10.11 on Leaf 1 in VLAN 10, wants to reach Host C, 192.168.20.21 on Leaf 3 in VLAN 20. Both subnets belong to tenant A. Leaf 1 routes the packet out of VLAN 10, but it must deliver it to a host that is in VLAN 20 behind a different switch. **Integrated routing and bridging** (IRB) is the name for a leaf doing both jobs, routing between subnets and bridging inside them. There are two ways to do it, and the difference decides how well the fabric scales.

### The asymmetric model and why it scales badly

In the **asymmetric** model, the ingress leaf, the one the sender is plugged into, does all the work. It routes the packet from VLAN 10 into VLAN 20 and then bridges it across the fabric inside VNI 20020, the VNI of the destination subnet. The egress leaf only bridges the frame onward to the host. The return packet takes a different route, because Host C's leaf routes it into VNI 10010 and bridges it back. The paths in the two directions are asymmetric.

The catch is that the ingress leaf needs to know about the destination's VLAN and VNI. Every leaf must therefore be configured with every subnet of every tenant it might send to, even if it has no local hosts there. In a large fabric that means huge tables and long configurations. RFC 9135 describes both models.

### The symmetric model and the L3VNI

The **symmetric** model avoids this by adding one more VNI per tenant. A VNI that carries bridged traffic of one subnet is an **L2VNI**, like 10010 and 20020. A VNI that carries routed traffic between leaves for a whole VRF is an **L3VNI**, here 50001 for tenant A. The packet takes these steps:

1. Host A sends its packet to the gateway, which is Leaf 1.
2. Leaf 1 looks up 192.168.20.21 in the VRF's routing table. The type 2 route for Host C, with its IP address, says the next hop is Leaf 3.
3. Leaf 1 routes the packet and wraps it in VXLAN using the L3VNI 50001, addressed to Leaf 3's VTEP. The inner Ethernet header uses Leaf 3's router MAC address, which was advertised along with the route.
4. Leaf 3 receives the packet, sees VNI 50001 and knows to look in the tenant A routing table.
5. Leaf 3 routes it again and bridges it to Host C in VLAN 20.

Routing happens at both ends, and the return path does the same in reverse, which is why it is called symmetric. The great advantage is that each leaf only needs the subnets of its own attached hosts, plus the tenant's L3VNI. It reaches every remote host through the VRF's routing table, filled from type 2 routes with IP addresses and type 5 routes with prefixes.

### Type 5 routes and the border

Type 5 routes play an important part here. A border leaf learns a default route 0.0.0.0/0 from the firewall and advertises it as a type 5 route in tenant A. Every other leaf in that VRF installs it, so hosts can reach the outside through the border without any per-subnet configuration. The same applies to a subnet that sits behind an external router.

Follow what this means for a packet from Host A to the internet. Leaf 1 looks up the destination in tenant A's table and finds only the default route, whose next hop is the border leaf's VTEP. It routes the packet into L3VNI 50001 toward the border leaf, which routes it again, this time out of the fabric toward the firewall. Notice that Leaf 1 needed no knowledge of the firewall, the internet, or any subnet outside its own hosts.

### The first ping, step by step

It helps to walk through what a leaf does the very first time Host A pings Host C, because this is where beginners get lost. Host A does not know Host C's MAC address, but it does not need it: C is in another subnet, so A ARPs for its gateway 192.168.10.1 and Leaf 1 answers with the shared virtual MAC. A sends its packet to that MAC. Leaf 1 sees an ordinary routed packet and looks up 192.168.20.21 in the VRF. If Host C has already sent any traffic, a type 2 route with its IP exists and the lookup finds a host route pointing at Leaf 3. If Host C has been silent, the leaf may have only the subnet route and must first discover the host, which is why the first ping can lose a packet and the following ones succeed. After that every packet follows the same path, and the tables on both leaves stay current through the BGP routes, not through flooding.

### The pieces you configure

On NX-OS the L3VNI needs a few things. A dedicated VLAN, such as 2001, is mapped to the VNI with `vn-segment 50001`. The VRF is given `vni 50001`, plus route targets. An SVI for that VLAN is placed in the VRF with `ip forward`, which enables routing on the interface without an address, and it carries no hosts. Finally the VTEP interface, `interface nve1`, lists the VNI with the keyword `associate-vrf`, which links it to the tenant. Platforms from other vendors use different words but need the same pieces.

The VLAN number is local to a leaf, but the L3VNI number must be identical across the fabric, since the receiving leaf uses it to choose the routing table.

### In practice

Part of a leaf configuration for tenant A, with L3VNI 50001:

```text
vlan 2001
 vn-segment 50001

vrf context TENANT-A
 vni 50001
 rd auto
 address-family ipv4 unicast
  route-target both auto evpn

interface Vlan2001
 no shutdown
 vrf member TENANT-A
 ip forward

interface nve1
 no shutdown
 host-reachability protocol bgp
 source-interface loopback0
 member vni 10010
  suppress-arp
  ingress-replication protocol bgp
 member vni 50001 associate-vrf
```

Under `nve1`, `host-reachability protocol bgp` tells the leaf to learn hosts from EVPN, `source-interface loopback0` sets the VTEP address, `member vni 10010` joins the L2VNI with ARP suppression and ingress replication, and `member vni 50001 associate-vrf` joins the L3VNI. A host at `192.168.10.11` in VLAN 10 pings a host at `192.168.20.21` in VLAN 20 on another leaf. The ingress leaf routes inside TENANT-A and sends the packet to the egress VTEP in VNI 50001. The egress leaf routes it into VLAN 20. Confirm with `show ip route vrf TENANT-A`, which should show the remote host reachable via the egress VTEP, and `show nve vni`, which lists each VNI and whether it is up.

### Common mistakes

- Forgetting to associate the L3VNI with the VRF under the NVE interface.
- Giving the L3VNI a different number on different leaves.
- Missing `ip forward` on the L3VNI SVI.
- Leaking routes between tenants by reusing route targets.
- Mixing up a VLAN ID and a VNI. The VLAN is local to a leaf, and the VNI is fabric-wide.

### Key ideas

- IRB means a leaf both routes between subnets and bridges within them.
- Asymmetric IRB needs every subnet on every leaf, so it scales poorly.
- Symmetric IRB routes at the ingress and the egress leaf and carries routed traffic in one L3VNI per VRF.
- Each leaf then needs only its own subnets plus the tenant's L3VNI.
- Type 2 routes with IP addresses and type 5 routes fill the VRF routing table.

### Key terms

- **IRB**: integrated routing and bridging, routing between subnets inside the fabric.
- **L2VNI**: a VNI that carries one bridged subnet.
- **L3VNI**: a VNI that carries routed traffic for a VRF.
- **Symmetric IRB**: routing at both the ingress and the egress leaf.
- **NVE**: the network virtualization edge, the VXLAN interface of a leaf.

## Lesson 5: Multihoming with ESI and border leafs

A server with one cable to one leaf has a single point of failure: lose the cable or the leaf and the server is offline. Important servers connect to two leaves instead, using **link aggregation**, a bundle of links that the server treats as one logical connection, usually negotiated with LACP (Link Aggregation Control Protocol). Connecting one device to two or more switches is called **multihoming**. In an ordinary network that needs both switches to look like one device to the server. This lesson covers how a VXLAN EVPN fabric does that, and how the fabric connects to the world outside it.

### The older answer: vPC

Cisco's vPC (virtual port channel) pairs two switches. They are joined by a dedicated peer link and a keepalive, and they present themselves to the server as one switch. In a VXLAN fabric the pair also shares one VTEP address, so the rest of the fabric sees them as one tunnel endpoint. vPC works and is widespread, but it is a vendor-specific feature, and the two switches must be paired and wired in a fixed way. The peer link uses ports and bandwidth that could have served servers, and the design cannot extend beyond two switches. You will meet it often on existing networks, and some designs combine vPC pairs inside an EVPN fabric, so know which method each server connection uses before you change anything.

### The standard answer: Ethernet segments

EVPN multihoming, defined in RFC 7432, needs no pairing. Server S1 connects to Leaf 3 and Leaf 4. Both leaves give their bundle the same 10-byte **Ethernet segment identifier** (ESI). That number tells the fabric these two ports are one connection to one server. The leaves tell the others using EVPN routes of type 1 (Ethernet auto-discovery) and type 4 (Ethernet segment). Each leaf is its own VTEP with its own address.

For LACP to work, the server must see the same system identity from both leaves. That is why the configuration sets a shared LACP system MAC on the bundle. The server sees one partner switch and forms one bundle. Nothing has to change on the server beyond turning on LACP, which is a large part of why this approach is popular: the server team needs no knowledge of the fabric.

### Three problems the protocol solves

First, **duplicate delivery**. A BUM frame, such as a broadcast, reaches both Leaf 3 and Leaf 4, and if both sent it to S1, the server would receive two copies. EVPN elects one leaf per segment as the **designated forwarder** (DF), and only the DF delivers BUM traffic to the server. The type 4 route is what the leaves use to find each other for this election.

Second, **load balancing**. Remote Leaf 1 learned S1's MAC address from a type 2 route that came from just one of the two leaves, perhaps Leaf 3. Without help it would send everything for S1 to Leaf 3 only, wasting the second path. With **aliasing**, the type 1 route per Ethernet segment tells other leaves that both leaves reach the segment, so they treat both as valid next hops and balance across them.

Third, **fast failure**. Suppose the cable from S1 to Leaf 3 is unplugged. If every MAC address on that port had to be withdrawn separately, a server with thousands of virtual machines would take a long time to recover. Instead Leaf 3 withdraws a single per-segment route, and **mass withdrawal** lets every other leaf immediately stop using Leaf 3 for everything behind that segment and switch to Leaf 4. Recovery is much faster than withdrawing every MAC address one by one.

### Border leafs

A **border leaf** is an ordinary leaf with a special role: it connects the fabric to everything outside, such as firewalls, WAN routers and the internet. It learns external routes and injects them into the fabric as type 5 routes, as in lesson 4, and it announces the fabric's prefixes to the outside. Because every tenant and every route passes through it, you normally use a pair of border leafs so one failure does not cut the fabric off. Leaves that attach servers have a simple job, while the border leaf carries the policy, so many teams keep the two roles on separate switches, and keep the border configuration as small and as well documented as they can.

A common way to connect a tenant to a firewall or router is to run a routing protocol, or static routes, per tenant between the border leaf's VRF and the external device, with one subinterface or VLAN for each tenant (often called VRF-lite). Keep this boundary tidy. Filter what you advertise outward, ideally to a summary instead of every internal route, and filter what you accept, so a mistake outside cannot flood the fabric with unexpected prefixes.

### In practice

Server S1 connects to Leaf 3 and Leaf 4 with a two-port bundle. On both leaves, the bundle has the same ESI:

```text
interface port-channel10
 switchport mode trunk
 switchport trunk allowed vlan 10
 ethernet-segment 1
  system-mac 0000.aaaa.bbbb
```

`ethernet-segment 1` creates the segment and `system-mac` sets the shared identity from which the ESI is built, so it must match on both leaves. On a remote leaf, `show bgp l2vpn evpn route-type 1` shows the segment advertised by both Leaf 3 and Leaf 4. When the cable from S1 to Leaf 3 is unplugged, the type 1 route is withdrawn and other leaves send traffic for S1 only to Leaf 4, quickly. The exact syntax varies by platform, so check it before use.

### Common mistakes

- Using different ESI values on the two leaves, so the fabric treats the ports as two separate servers.
- Mismatched LACP settings between the server and the leaves.
- Forgetting the border leaf pair, so one failed device cuts off the outside world.
- Advertising every internal route to the firewall instead of a summary.
- Mixing vPC and EVPN multihoming on the same server connection.

### Key ideas

- A multihomed server uses a link bundle with one port on each of two leaves, so one failure leaves it connected.
- EVPN multihoming gives both ports the same ESI and needs no peer link, while vPC is the older vendor-specific method.
- A designated forwarder prevents duplicate BUM traffic, aliasing spreads load over both leaves, and mass withdrawal speeds failover.
- Border leafs join the fabric to firewalls, WAN routers and the internet, and are deployed as a pair with filtered routing.

### Key terms

- **ESI**: Ethernet segment identifier, which names a multihomed connection.
- **Multihoming**: connecting one device to two or more leaves.
- **Designated forwarder**: the leaf chosen to send BUM traffic to a segment.
- **Aliasing**: other leaves using all leaves of a segment as next hops.
- **Border leaf**: a leaf that connects the fabric to outside networks.
