# Module 59: VXLAN EVPN Fabrics

Data centers need Layer 2 networks that stretch across many racks, without the spanning tree limits of a big switched network. A VXLAN EVPN fabric does this with a routed underlay, a tunnel overlay and BGP to carry the host information. This module covers the underlay, the EVPN route types, the distributed anycast gateway, routing between networks with symmetric IRB, and multihoming. Examples use Cisco NX-OS style syntax and invented networks with private addresses. Other vendors use different commands for the same ideas, so check your platform's documentation before typing anything on a real device.

## Lesson 1: Underlay design with eBGP or OSPF, ECMP and MTU

A VXLAN fabric has two layers. The underlay is a plain routed IP network that carries packets between switches. The overlay is the virtual networks built on top. If the underlay is wrong, nothing above it works.

### Key ideas
- **Leaf-spine layout.** Every leaf switch (where servers connect) links to every spine switch. Leaves do not link to each other, and spines do not link to each other. Any two leaves are two hops apart.
- **The underlay is routed, not switched.** Every link is a Layer 3 link, often a point-to-point /31 (RFC 3021) or an unnumbered link. There is no spanning tree and no loop to block.
- **Choose one routing protocol.** OSPF is simple and common in smaller fabrics. eBGP scales well and is common in large ones, with each leaf or each rack in its own autonomous system (AS) number, as RFC 7938 describes for large data centers.
- **Loopbacks matter.** Each leaf has a loopback address that acts as its VXLAN tunnel endpoint, called the VTEP. The underlay's main job is to make every VTEP loopback reachable from every other.
- **ECMP spreads the load.** Equal-cost multipath means a leaf has an equal route to each spine and sends different flows over different links. You add capacity by adding spines.
- **MTU must grow.** VXLAN adds about 50 bytes of outer headers to each frame. If servers use a 1500-byte MTU, the underlay needs at least 1550. Most fabrics set the fabric links to 9216 so servers can use jumbo frames as well.
- **Keep the underlay boring.** It carries only loopbacks and link addresses. Server networks belong in the overlay.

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

Check it with `show ip route 10.0.0.12`. A healthy leaf shows two equal-cost next hops, one per spine. Then test the MTU end to end with a large ping that cannot be fragmented, for example `ping 10.0.0.12 packet-size 9000 df-bit source-interface loopback0` (check the exact options for your platform).

### Common mistakes
- Leaving the default 1500-byte MTU on fabric links, so large frames are dropped and only small pings work.
- Mixing server VLANs into the underlay routing protocol.
- Using the same AS number on every leaf with eBGP without allowing for the loop-prevention rule.
- Forgetting to advertise the loopback, so the VTEPs cannot reach each other.
- Connecting leaves to each other and breaking the simple two-hop design.

### Key terms
- **Underlay**: the routed IP network that carries VXLAN packets between switches.
- **Leaf-spine**: a design where every leaf connects to every spine.
- **VTEP**: VXLAN tunnel endpoint, the device that adds and removes the VXLAN header.
- **ECMP**: equal-cost multipath, sharing traffic across equal routes.
- **VXLAN**: a tunnel format (RFC 7348) that carries Layer 2 frames inside UDP packets.

## Lesson 2: EVPN route types 2, 3 and 5

VXLAN alone needs a way to learn which VTEP holds which host. Early designs flooded traffic to find out. EVPN (RFC 7432, with VXLAN use described in RFC 8365) uses BGP to carry that information, so leaves learn hosts from routes and flooding is mostly avoided.

### Key ideas
- **MP-BGP carries EVPN routes.** Leaves usually peer with the spines, which act as route reflectors (iBGP) or route servers (eBGP). The address family is `l2vpn evpn`.
- **Each Layer 2 network has a VNI.** The VXLAN network identifier is a 24-bit number that says which virtual network a frame belongs to. A VLAN on a leaf is mapped to a VNI.
- **Type 2 routes advertise hosts.** A MAC/IP advertisement says "this MAC address, and optionally this IP address, is behind this VTEP". When a leaf learns a local host, it sends a type 2 route and the other leaves install the MAC in their tables.
- **Type 3 routes build the flood list.** An inclusive multicast route says "I am a VTEP in this VNI". Other leaves use it to know where to send broadcast, unknown unicast and multicast traffic (BUM) when ingress replication is used.
- **Type 5 routes advertise IP prefixes.** An IP prefix route carries a subnet, for example a route to the outside world from a border leaf, or a host network behind a firewall.
- **Route targets control import.** Each VNI has route targets so only leaves with that network install its routes. Route distinguishers keep identical prefixes from different tenants apart.
- **ARP suppression reduces flooding.** Because leaves already know the IP-to-MAC bindings from type 2 routes, they can answer ARP requests locally.

### In practice
Host A at `192.168.10.11` connects to Leaf 1 in VLAN 10, which is mapped to VNI 10010. When it sends its first frame, Leaf 1 learns its MAC, and advertises a type 2 route to the spines. On Leaf 2 you can check the result:

```text
show bgp l2vpn evpn route-type 2
show l2route evpn mac all
show nve peers
```

You should see the MAC with the next hop set to Leaf 1's VTEP loopback and VNI 10010. If a leaf never receives type 2 routes for a VNI, check that the VNI is configured on that leaf, that the route targets match and that the BGP session sends the extended community attributes (`send-community extended`).

### Common mistakes
- Forgetting `send-community extended`, so route targets are stripped and no route is imported.
- Configuring a VLAN-to-VNI mapping on one leaf but not another.
- Mismatching route targets between leaves for the same VNI.
- Reading a type 3 route as a host route. It only announces a VTEP's membership.
- Assuming the BGP session being up means EVPN is working. Check the address family and the routes.

### Key terms
- **EVPN**: a BGP address family that carries Layer 2 and Layer 3 reachability for overlays.
- **VNI**: the 24-bit ID of a VXLAN network.
- **Route type 2**: a MAC/IP advertisement for a host.
- **Route type 3**: an inclusive multicast route that builds the flood list.
- **Route type 5**: an IP prefix route.
- **BUM**: broadcast, unknown unicast and multicast traffic.

## Lesson 3: Distributed anycast gateway

Hosts need a default gateway. In a fabric where every leaf may hold part of a VLAN, a single gateway on one device would send traffic on a detour and become a single point of failure. The distributed anycast gateway puts the same gateway address on every leaf.

### Key ideas
- **Every leaf is the gateway.** Each leaf has the same gateway IP and the same virtual MAC address for the subnet, so a host always finds its gateway on the local leaf.
- **Hosts keep their gateway when they move.** A virtual machine that moves to another rack still sees the same gateway IP and MAC, so its ARP entry stays valid and no reconfiguration is needed.
- **No first-hop redundancy protocol.** HSRP or VRRP are not needed, because there is no active and standby device. If a leaf fails, hosts behind it lose their connection, and hosts elsewhere are unaffected.
- **A switch virtual interface holds the gateway.** The gateway address sits on an SVI for the VLAN, put into fabric forwarding mode.
- **The virtual MAC is set once for the fabric.** It must be the same on every leaf.
- **Routing is done at the first leaf.** Traffic between two subnets is routed on the ingress leaf, then sent across the fabric.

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

From a host in rack 4 and a host in rack 9 on the same subnet, both ping `192.168.10.1` and each gets an answer from its local leaf. The command `show ip arp vrf TENANT-A` on a leaf shows the learned hosts and the gateway address. Each host's ARP table shows the same MAC for the gateway wherever it is.

### Common mistakes
- Using different anycast gateway MAC addresses on different leaves.
- Giving the SVI a different IP on each leaf, which defeats the idea.
- Forgetting `fabric forwarding mode anycast-gateway` on one leaf, so that leaf does not answer.
- Adding HSRP on top, which causes conflicting answers.
- Putting the gateway on only some leaves while hosts of that VLAN exist on others.

### Key terms
- **Anycast gateway**: the same gateway IP and MAC on every leaf.
- **SVI**: a switch virtual interface, the Layer 3 interface of a VLAN.
- **VRF**: a separate routing table, used here per tenant.
- **First-hop redundancy protocol**: HSRP, VRRP or similar protocols that share a gateway between two devices.
- **Host mobility**: a host moving to another leaf and keeping its addresses.

## Lesson 4: Symmetric IRB and L3VNIs

Routing between two subnets in a fabric is called integrated routing and bridging (IRB). The symmetric design routes at both the ingress and the egress leaf, and uses one extra VNI per tenant to carry routed traffic.

### Key ideas
- **Two kinds of VNI.** An L2VNI carries bridged traffic for one subnet. An L3VNI carries routed traffic for a whole VRF (tenant) between leaves.
- **Symmetric means routing happens twice.** The ingress leaf routes the packet into the L3VNI. The egress leaf receives it, routes it again and bridges it to the host. Return traffic uses the same path in reverse.
- **Only the needed subnets are configured.** In the symmetric model a leaf needs only the subnets of its local hosts, plus the tenant's L3VNI. Asymmetric IRB would need every subnet on every leaf, which scales poorly.
- **Type 2 and type 5 routes both help.** Host routes (type 2 with an IP) let the ingress leaf send directly to the right VTEP. Type 5 routes advertise prefixes, such as a default route from a border leaf.
- **A transit VLAN and SVI bind the L3VNI.** On many platforms a dedicated VLAN and SVI represent the L3VNI. They carry no hosts.
- **Route targets work per VRF.** The tenant's VRF imports and exports routes with route targets so tenants stay separate.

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

A host at `192.168.10.11` in VLAN 10 pings a host at `192.168.20.21` in VLAN 20 on another leaf. The ingress leaf routes inside TENANT-A and sends the packet to the egress VTEP in VNI 50001. The egress leaf routes it into VLAN 20. Confirm with `show ip route vrf TENANT-A` and `show nve vni`.

### Common mistakes
- Forgetting to associate the L3VNI with the VRF under the NVE interface.
- Giving the L3VNI a different number on different leaves.
- Missing `ip forward` on the L3VNI SVI.
- Leaking routes between tenants by reusing route targets.
- Mixing up a VLAN ID and a VNI. The VLAN is local to a leaf, and the VNI is fabric-wide.

### Key terms
- **IRB**: integrated routing and bridging, routing between subnets inside the fabric.
- **L2VNI**: a VNI that carries one bridged subnet.
- **L3VNI**: a VNI that carries routed traffic for a VRF.
- **Symmetric IRB**: routing at both the ingress and the egress leaf.
- **NVE**: the network virtualization edge, the VXLAN interface of a leaf.

## Lesson 5: Multihoming with ESI and border leafs

Servers should survive the failure of one leaf. Older designs used a vPC pair of switches with a special link between them. EVPN multihoming uses standards-based Ethernet segments instead. Border leafs connect the fabric to the outside world.

### Key ideas
- **A server connects to two leaves.** It uses a link aggregation bundle with a port on each leaf, so a leaf or link failure leaves the server connected.
- **The Ethernet segment identifier (ESI).** Both leaves give the bundle the same ESI, so the fabric knows the two ports belong to one server connection. This is carried in type 1 and type 4 EVPN routes (RFC 7432).
- **A designated forwarder avoids duplicates.** For BUM traffic, one of the leaves is elected to forward to the server, so the server does not get two copies.
- **Aliasing and mass withdrawal.** Other leaves can load-balance to both leaves of the segment. When a leaf loses its link to the server, it withdraws one route and the others switch at once.
- **vPC is the older, vendor-specific option.** Many fabrics still use it. It needs a peer link and a keepalive, and the two leaves present one VTEP address. Check which your platform supports.
- **Border leafs link to the rest of the network.** They connect to firewalls, WAN routers and the internet, and inject routes into the fabric as type 5 routes. A common design uses a pair for redundancy.
- **Keep the border simple.** Use a VRF-lite or an external routing protocol per tenant toward the firewall or router, and filter what is advertised.

### In practice
Server S1 connects to Leaf 3 and Leaf 4 with a two-port bundle. On both leaves, the bundle has the same ESI:

```text
interface port-channel10
 switchport mode trunk
 switchport trunk allowed vlan 10
 ethernet-segment 1
  system-mac 0000.aaaa.bbbb
```

On a remote leaf, `show bgp l2vpn evpn route-type 1` shows the segment advertised by both Leaf 3 and Leaf 4. When the cable from S1 to Leaf 3 is unplugged, the type 1 route is withdrawn and other leaves send traffic for S1 only to Leaf 4, usually within a second or so. The exact syntax varies by platform, so check it before use.

### Common mistakes
- Using different ESI values on the two leaves, so the fabric treats the ports as two separate servers.
- Mismatched LACP settings between the server and the leaves.
- Forgetting the border leaf pair, so one failed device cuts off the outside world.
- Advertising every internal route to the firewall instead of a summary.
- Mixing vPC and EVPN multihoming on the same server connection.

### Key terms
- **ESI**: Ethernet segment identifier, which names a multihomed connection.
- **Multihoming**: connecting one device to two or more leaves.
- **Designated forwarder**: the leaf chosen to send BUM traffic to a segment.
- **Aliasing**: other leaves using all leaves of a segment as next hops.
- **Border leaf**: a leaf that connects the fabric to outside networks.
