# Module 18: Inter-VLAN Routing

VLANs split a network into separate broadcast domains, and that separation is the point. It also means a PC in VLAN 10 cannot reach a server in VLAN 30 on its own. Every VLAN is its own IP subnet, and traffic between subnets needs a router. This module covers why VLANs need routing, the two common designs (router on a stick and a Layer 3 switch with SVIs), how each VLAN gets its default gateway, and how to troubleshoot the result.

## Lesson 1: Why VLANs need routing

A switch forwards frames inside one VLAN. It never moves a frame from one VLAN to another on its own, so a different device has to do it at Layer 3.

### Key ideas
- Each VLAN is one broadcast domain and, by convention, one IP subnet (Module 16). For example, VLAN 10 uses `10.10.10.0/24` and VLAN 30 uses `10.10.30.0/24`.
- A host sends traffic to another subnet through its **default gateway** (Module 5). The gateway must have an interface in the host's own VLAN.
- Moving a packet between VLANs is **inter-VLAN routing**. Something with a Layer 3 interface in each VLAN must do the routing: an external router or a Layer 3 switch.
- Routing is also a chance to apply policy. Because every packet between VLANs passes through one routing point, you can filter it with an access control list (ACL, Module 41) instead of letting every department reach everything.
- Without routing, the VLANs are completely isolated from each other. That is what you want between a guest network and a server network, and not what you want between Finance and the file server.

### In practice
- A Finance PC at `10.10.10.21` wants the file server at `10.10.30.5`. The PC sees that `10.10.30.5` is not in its own subnet, so it sends the frame to its default gateway's MAC address. The router or Layer 3 switch receives it in VLAN 10, looks up `10.10.30.0/24` in its routing table, rewrites the frame, and sends it out into VLAN 30.
- The same packet crosses the routing point once on the way in and once on the way out. That is why the routing point's capacity matters (Lesson 2 and Lesson 3).

### Common mistakes
- Assuming that two VLANs on the same switch can talk to each other because they share hardware. They cannot without a Layer 3 device.
- Putting two VLANs in the same subnet. A VLAN is a broadcast domain, so two VLANs cannot share one subnet and still route correctly.
- Routing everything and forgetting that routing between VLANs removes the isolation you built them for. Decide which VLANs may talk to which before you configure anything.

### Key terms
- **Inter-VLAN routing**: forwarding packets between VLANs at Layer 3.
- **Default gateway**: the router address a host sends non-local traffic to.
- **Layer 3 device**: a router or switch that makes forwarding decisions using IP addresses.
- **ACL**: an access control list, a set of permit and deny rules applied to traffic.

## Lesson 2: Router on a stick

The simplest design uses one router and one cable. The cable is a trunk (Module 17), and the router carries one virtual interface for each VLAN on it.

### Key ideas
- In a **router on a stick** design, one physical router interface connects to a switch trunk port. The router splits that interface into **subinterfaces**, one per VLAN.
- Each subinterface has an 802.1Q tag setting and an IP address. That address is the default gateway for the VLAN.
- The switch port must be a trunk that allows every VLAN the router serves. The physical router interface itself carries no IP address and must be up.
- All inter-VLAN traffic goes up the trunk to the router and back down the same cable. The single link is shared by both directions, so it can become a bottleneck on a busy network.
- This design suits small networks, labs, and places where only a router is available. Larger networks usually route on a Layer 3 switch instead (Lesson 3).
- Name subinterfaces after the VLAN ID, such as `Gi0/0/1.10` for VLAN 10. This is a habit, not a requirement, but it makes the configuration easy to read.

### In practice
- A Cisco IOS router with VLANs 10 and 30, and a switch trunk on the other end:

```
R1(config)# interface GigabitEthernet0/0/1
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface GigabitEthernet0/0/1.10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 10.10.10.1 255.255.255.0
R1(config-subif)# exit
R1(config)# interface GigabitEthernet0/0/1.30
R1(config-subif)# encapsulation dot1Q 30
R1(config-subif)# ip address 10.10.30.1 255.255.255.0
R1(config-subif)# end
```

- If the switch trunk uses a native VLAN other than 1, add the `native` keyword on the matching subinterface so untagged frames are handled correctly, for example `encapsulation dot1Q 99 native`. The native VLAN must match on both ends of the trunk (Module 17).
- Check with `show ip interface brief` (each subinterface should be up/up) and `show ip route` (each VLAN subnet appears as a connected route, marked `C`).

### Common mistakes
- Forgetting `no shutdown` on the physical interface. The subinterfaces stay down while it is down.
- Typing the wrong VLAN ID in `encapsulation dot1Q`. The IDs must match the VLANs on the switch.
- Leaving the VLAN off the switch trunk's allowed list (Module 17), so the tagged frames never reach the router.
- Putting an IP address on the physical interface while also using subinterfaces.

### Key terms
- **Router on a stick**: inter-VLAN routing over one trunk link to a router.
- **Subinterface**: a virtual interface carved out of one physical interface, such as `Gi0/0/1.10`.
- **`encapsulation dot1Q`**: the subinterface command that ties it to a VLAN ID.
- **Connected route**: a route the router creates automatically for a subnet on one of its own up interfaces.

## Lesson 3: Layer 3 switches and SVIs

A Layer 3 switch does the routing inside the switch itself, in hardware, so traffic between VLANs does not have to leave the box.

{{visual:inter-vlan-routing}}

### Key ideas
- A **Layer 3 switch** can switch frames at Layer 2 and route packets at Layer 3. Most enterprise campus networks route between VLANs this way.
- An **SVI** (switched virtual interface) is a virtual Layer 3 interface for one VLAN. On Cisco IOS it is `interface vlan 10`. Its IP address is the default gateway for VLAN 10.
- Routing must be turned on. On a Layer 3 Cisco switch, the global command `ip routing` enables it. Without it the switch only switches, even if the SVIs have addresses.
- An SVI comes up only when its VLAN exists on the switch and at least one port in that VLAN is up (an access port with a device, or a trunk that carries the VLAN). An SVI that stays down is usually a missing VLAN or no active port.
- Traffic between VLANs on the same Layer 3 switch never crosses a trunk. This is faster than router on a stick, and the switch's backplane limits it instead of a single link.
- A **routed port** is the other Layer 3 option. `no switchport` turns a physical port into a router interface with an IP address, with no VLAN. It is typically used for an uplink to a router or firewall.
- Other platforms use different names for the same idea. Junos calls the virtual interface an **IRB** (integrated routing and bridging) interface.

### In practice
- Cisco IOS Layer 3 switch with the same two VLANs:

```
SW1(config)# ip routing
SW1(config)# vlan 10
SW1(config-vlan)# name Finance
SW1(config-vlan)# vlan 30
SW1(config-vlan)# name Servers
SW1(config-vlan)# exit
SW1(config)# interface vlan 10
SW1(config-if)# ip address 10.10.10.1 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# interface vlan 30
SW1(config-if)# ip address 10.10.30.1 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# end
```

- The same idea on Junos, using an IRB interface:

```
set vlans FINANCE vlan-id 10
set vlans FINANCE l3-interface irb.10
set interfaces irb unit 10 family inet address 10.10.10.1/24
```

- Verify with `show ip interface brief` (look for `Vlan10` and `Vlan30` as up/up), `show ip route`, and `show vlan brief`.
- To limit which VLANs can reach the server VLAN, apply an ACL to the SVI with `ip access-group <name> in` (Module 41). Place filters close to the traffic they control.

### Common mistakes
- Forgetting `ip routing`. The SVIs have addresses, but nothing is routed.
- Creating `interface vlan 30` without creating VLAN 30, or with no active port in it, so the SVI shows `down/down`.
- Forgetting `no shutdown` on the SVI.
- Using an SVI on a Layer 2 only switch. A Layer 2 switch may carry one management SVI (Module 15), but it cannot route between VLANs.

### Key terms
- **Layer 3 switch**: a switch that can also route IP packets.
- **SVI**: a virtual interface that represents a VLAN at Layer 3.
- **`ip routing`**: the IOS command that enables IP routing on a Layer 3 switch.
- **Routed port**: a physical switch port set to Layer 3 with `no switchport`.
- **IRB**: Junos integrated routing and bridging interface, the equivalent of an SVI.

## Lesson 4: Default gateways per VLAN

Routing only works if every host points at the right gateway for its own VLAN. A wrong gateway is one of the most common reasons a host can reach its neighbours but nothing else.

### Key ideas
- Each VLAN has its own gateway address, which is the router subinterface or SVI address for that VLAN.
- The gateway is by convention the first or last usable address in the subnet, such as `10.10.10.1` in `10.10.10.0/24`. This is a habit that makes networks predictable, not a rule.
- Hosts get their gateway from static settings or from DHCP (Module 10). A DHCP server gives out a different scope, with a different gateway, for each VLAN.
- If the DHCP server is in another VLAN, the routing device must relay requests with a **DHCP relay**, configured with `ip helper-address <server>` on the gateway interface (Module 10).
- The gateway must be in the same subnet and VLAN as the host. A host in VLAN 10 using the VLAN 30 gateway cannot reach it directly.
- A Layer 2 switch used only for management has its own default gateway too, set with `ip default-gateway` (Module 15). That is for the switch's own traffic, not for the PCs on it.
- When more than one router is possible, a first-hop redundancy protocol (Module 32) lets several devices share one gateway address.

### In practice
- A Windows host in VLAN 10 should show the VLAN 10 gateway:

```
PS C:\> ipconfig
IPv4 Address. . . . . . . . . . . : 10.10.10.21
Subnet Mask . . . . . . . . . . . : 255.255.255.0
Default Gateway . . . . . . . . . : 10.10.10.1
```

- A Linux host shows the same information with `ip route`; the line starting with `default via` is the gateway.
- To relay DHCP from VLAN 10 to a server in VLAN 30:

```
SW1(config)# interface vlan 10
SW1(config-if)# ip helper-address 10.10.30.10
```

### Common mistakes
- A static address with the wrong gateway, copied from another VLAN's configuration.
- A DHCP scope for a new VLAN with the old VLAN's gateway.
- Forgetting the DHCP relay, so hosts in a new VLAN get no address, or a 169.254.x.x address on Windows (Module 10).
- Assuming a ping to the gateway proves routing works. It only proves the host can reach its own VLAN's gateway.

### Key terms
- **Default gateway**: the address a host sends traffic to for any destination outside its subnet.
- **DHCP relay**: forwards a host's DHCP requests to a server in another subnet.
- **`ip helper-address`**: the IOS command that enables DHCP relay on an interface.
- **First-hop redundancy**: protocols that let several routers share one gateway address.

## Lesson 5: Troubleshoot inter-VLAN routing

Work from the host outward, one layer at a time, and test each step before moving to the next. The method is in Module 67.

### Key ideas
- Start at the host. Check its IP address, mask and default gateway are right for its VLAN.
- Then check the gateway is reachable. Ping the gateway from the host. If this fails, the problem is inside the VLAN (access port, VLAN membership) or on the gateway interface itself.
- Then check the routing device. On a Layer 3 switch, check that `ip routing` is enabled and that each SVI is up/up. On router on a stick, check the physical interface and every subinterface are up.
- Then check the path between VLANs: the trunk must carry each VLAN (Module 17), and the routing table must have a connected route for each subnet.
- Then check the destination. Does the server have a gateway that points back? Does its own firewall block pings from other subnets? A reply that cannot return looks exactly like a failed request.
- Finally check policy. An ACL on an SVI or subinterface can block traffic on purpose, and so can a firewall on the host.
- Change one thing at a time and retest.

### In practice
- The Finance PC cannot ping the file server. Walk through the steps:

```
PC> ping 10.10.10.1          (gateway: works)
PC> ping 10.10.30.5          (server: fails)
SW1# show ip interface brief | include Vlan
SW1# show ip route 10.10.30.0
SW1# show running-config interface vlan 30
SW1# show ip access-lists
```

- If `Vlan30` is `down/down`, check that VLAN 30 exists and an access port or trunk in VLAN 30 is up. If the route is missing, check `ip routing`. If the access list shows matches on a deny line, the policy is blocking it, which may be correct.
- To see where traffic stops, run `traceroute` (`tracert` on Windows) from the PC (Module 8). The last hop that answers is the last device that routed it.
- Router on a stick: `show interfaces trunk` on the switch confirms the VLANs are allowed, and `show ip interface brief` on the router confirms each subinterface is up/up.

### Common mistakes
- Testing only with ping, when a firewall on the server blocks ICMP. Test the real application port too (Module 8).
- Fixing the symptom, such as adding a static route, before finding the cause.
- Removing an ACL to make it work and leaving the network open. If policy was the cause, fix the rule, not the control.
- Changing several things at once and not knowing which fixed it.

### Key terms
- **Connected route**: a route for a subnet directly attached to an up interface.
- **Return path**: the route a reply takes back, which must also work.
- **Traceroute**: a tool that lists the routers a packet passes through.
- **ACL hit count**: the number of packets that matched a rule, shown in `show ip access-lists`.
