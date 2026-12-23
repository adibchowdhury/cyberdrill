# Module 18: Inter-VLAN Routing

VLANs split a network into separate broadcast domains, and that separation is the point. It also means a PC in VLAN 10 cannot reach a server in VLAN 30 on its own. Every VLAN is its own IP subnet, and traffic between subnets needs a router. This module covers why VLANs need routing, the two common designs (router on a stick and a Layer 3 switch with SVIs), how each VLAN gets its default gateway, and how to troubleshoot the result.

## Lesson 1: Why VLANs need routing

You have split a company network into VLANs so that Finance, Sales and the servers each live in their own broadcast domain. Then someone in Finance opens a shared folder on the file server and nothing happens. The split worked exactly as designed: the switch will not move a frame from one VLAN to another. This lesson explains why that is, what has to be added so that traffic can cross between VLANs, and why that crossing point is also the best place to control who may talk to whom. By the end you should be able to follow one packet from a PC in one VLAN to a server in another and say what each device does to it.

### Two VLANs are two networks

Throughout this module we use one small company. VLAN 10 is Finance and uses the subnet `10.10.10.0/24`. VLAN 30 is Servers and uses `10.10.30.0/24`. A Finance PC has the address `10.10.10.21` and the file server has `10.10.30.5`. Both are plugged into the same physical switch.

A switch makes forwarding decisions with MAC addresses, and it keeps a separate MAC address table for each VLAN. A frame that arrives on a port in VLAN 10 can only leave through ports in VLAN 10. That rule is what makes a VLAN a separate broadcast domain, and it is the same rule that blocks the Finance PC from the file server. Sharing the same hardware does not matter. Logically, VLAN 10 and VLAN 30 are as separate as two switches in two different buildings.

By convention each VLAN also gets its own IP subnet (Module 16). That is not forced by the technology, but it is what makes the design clean: one VLAN, one broadcast domain, one subnet. It also means the question "can these two hosts talk?" turns into a question you already know how to answer from Module 5: are they in the same subnet, or not?

### What a host does with a destination in another subnet

Before a host sends anything, it compares the destination address with its own address and subnet mask. If the destination is inside its own subnet, the host assumes it can reach it directly on the local network. It sends an ARP request, which is a broadcast asking "who has this IP address?", gets back a MAC address, and sends the frame straight to that MAC address.

If the destination is outside its own subnet, the host does not try to find it. It cannot: the broadcast would never leave the VLAN. Instead it sends the packet to its **default gateway**, the address of a router on its own subnet that has been configured as the way out. The host ARPs for the gateway's IP address, learns the gateway's MAC address, and puts that MAC address in the frame's destination field. The IP destination inside the packet still says `10.10.30.5`. This detail is worth holding on to: the frame is addressed to the router, but the packet is addressed to the final server.

So the Finance PC does this. It compares `10.10.30.5` with its own `10.10.10.21/24`, sees that they differ in the third octet, and decides the server is on another network. It ARPs for its gateway, `10.10.10.1`, and sends the frame to that MAC address inside VLAN 10.

### What the routing device does

The gateway is a **Layer 3 device**, meaning it forwards packets using IP addresses rather than MAC addresses. It has an interface, real or virtual, in each VLAN it serves. When the frame from the PC arrives on its VLAN 10 interface, the device does the following.

1. It removes the Ethernet header and reads the IP header. The destination is `10.10.30.5`.
2. It looks in its routing table for the best match. Because the device has an interface in `10.10.30.0/24`, there is a **connected route** for that subnet, which the device creates automatically for any subnet on an interface that is up.
3. It lowers the packet's time-to-live (TTL) value by one. TTL is a counter that stops packets from circling forever.
4. It ARPs for `10.10.30.5` inside VLAN 30 if it does not already know the MAC address, then builds a brand-new Ethernet header. The source MAC is now the router's VLAN 30 interface, and the destination MAC is the file server.
5. It sends the frame out through its VLAN 30 interface.

The server replies the same way in reverse: it sends to its own default gateway, which routes the reply back into VLAN 10. Notice that the Layer 2 header is replaced at every routing hop, while the source and destination IP addresses stay the same from end to end. The PC and the server never learn each other's MAC addresses at all. Each only ever knows the MAC address of its own gateway.

### Where the routing happens

Something with a Layer 3 interface in every VLAN has to do the job above. In practice there are two choices, and the next two lessons cover them in detail. An external router can connect to the switch and handle all VLANs over one cable (**router on a stick**), or a **Layer 3 switch** can do the routing inside itself using a virtual interface per VLAN. Small networks and labs often use the first. Most campus networks use the second, because it is faster and needs no extra box.

Whichever you choose, the logic is the same, and so is the troubleshooting. The gateway must have an address in each VLAN, the hosts must point at the right gateway for their own VLAN, and a route to each subnet must exist.

### Routing is also a control point

Routing between VLANs looks like a cost: more configuration, one more thing that can fail. It is also a benefit. Because every packet that moves between VLANs passes through the routing device, that device is a single place where you can decide what is allowed.

An **access control list** (ACL) is an ordered set of permit and deny rules that a router or Layer 3 switch checks against packets. Applied to a VLAN's routed interface, it can say that Finance may reach the file server on the file-sharing port, that guests may reach the internet but nothing internal, and that everything else is dropped (ACLs are covered in Module 41). Without routing there is nothing to filter, because nothing crosses. With a flat network and no VLANs there is nothing to filter either, because every host can already reach every other host.

This is why you decide the policy first. Switching on routing between every pair of VLANs undoes some of the isolation you created them for. A guest VLAN should usually never be routed to the server VLAN at all, and the Finance VLAN should reach only what its staff need. Write down which VLANs may talk to which, then configure routing and filters to match.

### In practice

- A Finance PC at `10.10.10.21` wants the file server at `10.10.30.5`. The PC sees that the server is not in its own subnet, so it sends the frame to its gateway's MAC address. The router or Layer 3 switch receives it in VLAN 10, finds the connected route for `10.10.30.0/24`, builds a new frame and sends it into VLAN 30.
- The same packet crosses the routing point once on the way in and once on the way out. That is why the capacity of the routing point matters (Lessons 2 and 3).
- A new request arrives: "Can the Sales team print to the printer in the Servers VLAN?" Before you touch any configuration, check that Sales has its own VLAN and subnet and that a gateway for it exists. Then add only the permit rule that allows the print port.

### Common mistakes

- Assuming that two VLANs on the same switch can talk because they share hardware. They cannot without a Layer 3 device.
- Putting two VLANs in the same subnet. The hosts would then ARP for each other and never use the gateway, but the broadcasts would not cross the VLAN boundary, so the traffic fails.
- Routing everything and forgetting that routing between VLANs removes the isolation you built them for. Decide which VLANs may talk to which before you configure anything.

### Key ideas

- A switch never forwards a frame from one VLAN into another, so each VLAN needs a Layer 3 device to move traffic out of it.
- A host sends traffic for another subnet to its default gateway, addressing the frame to the gateway's MAC address and the packet to the final destination's IP address.
- The routing device replaces the Layer 2 header at each hop and lowers the TTL, while the IP addresses stay the same.
- The routing point is also where an ACL can allow some traffic between VLANs and block the rest.

### Key terms

- **Inter-VLAN routing**: forwarding packets between VLANs at Layer 3.
- **Default gateway**: the router address a host sends non-local traffic to.
- **Layer 3 device**: a router or switch that makes forwarding decisions using IP addresses.
- **Connected route**: a route the device creates automatically for a subnet on one of its own up interfaces.
- **ACL**: an access control list, a set of permit and deny rules applied to traffic.

## Lesson 2: Router on a stick

The first and simplest way to give VLANs a gateway needs only one router and one cable. This design is called router on a stick, and it is common in labs, small offices and branch sites where a Layer 3 switch is not available. By the end of this lesson you should be able to explain how one cable carries traffic for several VLANs to a router, configure the router on Cisco IOS, and say when this design stops being a good idea.

### How one cable serves many VLANs

Think about the problem first. The router has to be in every VLAN, but connecting a separate router port and a separate cable to each VLAN would use up ports quickly. It would also mean a new cable every time a VLAN was added.

You already know the tool that fixes this. A trunk (Module 17) is a link that carries frames for many VLANs at once, each frame carrying an 802.1Q tag that names its VLAN. If a router can read those tags, one cable between a switch trunk port and one router interface is enough. The router splits its single physical interface into **subinterfaces**, which are virtual interfaces that share the one physical port. Each subinterface is tied to one VLAN, and each has its own IP address. The IP address on the VLAN 10 subinterface is the default gateway for VLAN 10.

The name comes from the shape of the drawing: the router sits at the end of one line, like a stick, and the traffic goes up the stick to it and comes back down.

### What happens to a packet

Follow the Finance PC again. It sends a frame for the file server to the gateway MAC address. The switch receives it on an access port in VLAN 10 and, because the destination is the router's VLAN 10 subinterface behind the trunk, sends it out the trunk with a VLAN 10 tag. The router reads the tag, hands the frame to the subinterface for VLAN 10, and routes the packet. The destination `10.10.30.5` belongs to the VLAN 30 subinterface, so the router sends the packet out through that subinterface, now tagged for VLAN 30, over the same physical cable. The switch removes the tag and delivers the frame through the access port of the file server.

Count the crossings. The packet went up the trunk to the router and then down the same trunk again. This is the main drawback. A trunk is full duplex, so each direction has the full link speed, but every inter-VLAN packet uses both directions of the one link, and all VLANs share it. On a busy network that link becomes the bottleneck, and the router itself has to forward everything in software or in a limited number of hardware paths. For a small office this is fine. For a campus with hundreds of users and a file server, it is not. That is the reason Lesson 3 exists.

### Configuring it on Cisco IOS

There are three parts. The switch port must be a trunk that allows the VLANs. The router's physical interface must be turned on but must not carry an address. Each VLAN then gets a subinterface with two commands: `encapsulation dot1Q <vlan-id>`, which tells the subinterface which VLAN tag to match, and `ip address`, which gives the gateway address.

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

The number after the dot in `GigabitEthernet0/0/1.10` is the subinterface number. It does not have to match the VLAN ID, because the `encapsulation` line does the real work. Matching it to the VLAN ID anyway is a good habit, because a reader can tell which VLAN a subinterface serves at a glance.

The native VLAN needs one extra thought. On a trunk, frames of the native VLAN travel untagged (Module 17). If the switch trunk uses a native VLAN other than 1, the matching subinterface needs the `native` keyword, for example `encapsulation dot1Q 99 native`, so the router treats untagged frames as belonging to that VLAN. The native VLAN setting must match on both ends of the trunk. Many designs avoid the issue by not carrying any user traffic in the native VLAN.

### Checking that it works

Two commands tell you most of what you need. `show ip interface brief` lists every interface with its address and status, and each subinterface should show `up` and `up`. `show ip route` should list each VLAN subnet as a connected route, marked with `C`, together with a local route marked `L` for the router's own address:

```
R1# show ip route
C        10.10.10.0/24 is directly connected, GigabitEthernet0/0/1.10
L        10.10.10.1/32 is directly connected, GigabitEthernet0/0/1.10
C        10.10.30.0/24 is directly connected, GigabitEthernet0/0/1.30
L        10.10.30.1/32 is directly connected, GigabitEthernet0/0/1.30
```

If a subnet is missing from this list, the router does not know it is attached, so no host will be able to use that gateway. On the switch side, `show interfaces trunk` confirms that the router-facing port is trunking and that both VLANs are in its allowed list.

### When to use it, and when not to

Router on a stick suits a lab, a small office with a handful of VLANs, or a place where you have a router and a basic switch and nothing more. It costs nothing extra and every concept in it carries over to larger designs. Do not choose it when inter-VLAN traffic is heavy, such as users reaching a file server in another VLAN all day, because the one link caps all of it. It is also a single point of failure: if the router or its cable fails, all inter-VLAN traffic stops, although hosts can still talk inside their own VLANs.

### In practice

- You set up a branch office with two VLANs and one router. The switch port to the router is configured as a trunk allowing VLANs 10 and 30, and the router gets the two subinterfaces above. A PC in VLAN 10 now pings `10.10.30.5`.
- A Cisco IOS router with a native VLAN 99 on the trunk adds the native keyword on that subinterface: `encapsulation dot1Q 99 native`.
- A user in VLAN 30 can reach the internet but not VLAN 10. You run `show ip route` and find the VLAN 10 route missing. The subinterface was left shut down, so you enter `no shutdown` on the physical interface.

### Common mistakes

- Forgetting `no shutdown` on the physical interface. The subinterfaces stay down while it is down.
- Typing the wrong VLAN ID in `encapsulation dot1Q`. The IDs must match the VLANs on the switch.
- Leaving the VLAN off the switch trunk's allowed list (Module 17), so the tagged frames never reach the router.
- Putting an IP address on the physical interface while also using subinterfaces for the VLANs.

### Key ideas

- Router on a stick uses one trunk link between a switch and one router interface that is split into one subinterface per VLAN.
- Each subinterface has an `encapsulation dot1Q` setting that picks its VLAN and an IP address that becomes that VLAN's default gateway.
- Every inter-VLAN packet goes up the trunk and back down it, so the single link is a bottleneck and a single point of failure.
- It suits small networks and labs. Larger networks route on a Layer 3 switch.

### Key terms

- **Router on a stick**: inter-VLAN routing over one trunk link to a router.
- **Subinterface**: a virtual interface carved out of one physical interface, such as `Gi0/0/1.10`.
- **`encapsulation dot1Q`**: the subinterface command that ties it to a VLAN ID.
- **Connected route**: a route the router creates automatically for a subnet on one of its own up interfaces.
- **Native VLAN**: the VLAN whose frames cross a trunk untagged.

## Lesson 3: Layer 3 switches and SVIs

Router on a stick sends every inter-VLAN packet up one cable and back down it. A Layer 3 switch removes that detour by doing the routing inside the switch itself. This is how most enterprise campus networks connect their VLANs. By the end of this lesson you should be able to explain how a Layer 3 switch routes between VLANs, configure SVIs and turn routing on, and work out why an SVI stays down.

### Switching and routing in one box

A **Layer 3 switch** has two jobs. Inside a VLAN it behaves like any switch: it forwards frames by MAC address. Between VLANs it behaves like a router: it reads the IP header, looks in a routing table and forwards the packet. The routing is done by dedicated hardware in the switch, so it runs at close to the same speed as ordinary switching, and the limit is the switch's internal capacity instead of the speed of one cable.

The key difference from router on a stick is that nothing leaves the box. A packet from the Finance PC to the file server arrives on an access port in VLAN 10, is routed inside the switch and leaves through the access port of the file server in VLAN 30. There is no trunk to a router, no tag, and no second trip over the cable.

### The SVI: a VLAN's address inside the switch

In Lesson 1 we said the routing device needs a Layer 3 interface in each VLAN. A router has physical ports for this. A switch has ports that are all busy being Layer 2 ports, so it uses virtual interfaces instead. A **switched virtual interface** (SVI) is a virtual Layer 3 interface that represents one whole VLAN inside the switch. On Cisco IOS you create one with `interface vlan 10`, where 10 is the VLAN ID. The IP address you give the SVI is the default gateway for every host in that VLAN.

You can picture the SVI as a router port that happens to be plugged into the VLAN from the inside. When a host sends a frame to the gateway MAC address, the switch recognises that address as its own, passes the packet up to the routing logic, and the routing logic sends it down into the other VLAN through that VLAN's SVI.

Follow the diagram below. Find the two SVIs inside the switch, one for each VLAN, and trace the packet from a host in one VLAN to a host in the other without it ever leaving the switch.

{{visual:inter-vlan-routing}}

### Turning on routing

Giving SVIs addresses is not enough. On many Layer 3 Cisco switches routing is switched off until you enable it with the global command `ip routing`. Without it the switch still switches perfectly well, and each SVI answers pings to its own address, but it will not move packets between subnets. This is a classic reason for "the gateway answers but nothing else works".

The SVIs also need the VLANs to exist. A VLAN must be created on the switch (Module 16) before its SVI can work. Here is the complete setup for our two VLANs:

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

Each SVI gets the gateway address of its subnet. Once routing is on, the switch builds connected routes for `10.10.10.0/24` and `10.10.30.0/24` exactly as the router did in Lesson 2, and the Finance PC can reach the file server.

### Why an SVI stays down

An SVI does not simply come up because you ran `no shutdown`. For the SVI to be up/up, the VLAN must exist on the switch, and at least one port in that VLAN must be up. That port can be an access port with a device plugged in, or a trunk that carries the VLAN. This is sometimes called autostate: the SVI follows the health of its VLAN, because an interface for a VLAN that nothing can reach would be pointless.

So when `interface vlan 30` shows `down/down`, read it as a question: does VLAN 30 exist (`show vlan brief`), and is anything active in it? A freshly built switch with no server plugged in yet, or a trunk that does not allow VLAN 30, is a typical cause. The fix is to create the VLAN, connect a device or enable the trunk, and the SVI comes up on its own.

### Routed ports and other platforms

There is a second kind of Layer 3 interface on a switch. A physical port normally acts as a Layer 2 switchport, but the command `no switchport` turns it into a **routed port**: a port that works like a router interface, has an IP address, and belongs to no VLAN. Routed ports are typically used for uplinks, for example the link from a distribution switch to a router or firewall, where you want a plain point-to-point routed connection with no VLAN involved.

Other vendors build the same idea with different names. Junos, the operating system of Juniper devices, calls the virtual interface an **IRB** interface (integrated routing and bridging) and attaches it to a VLAN with `l3-interface`:

```
set vlans FINANCE vlan-id 10
set vlans FINANCE l3-interface irb.10
set interfaces irb unit 10 family inet address 10.10.10.1/24
```

What you learn about SVIs applies to IRB and to the equivalent interfaces on other makers' switches.

### Filtering between VLANs

Because the SVI is where traffic leaves a VLAN, it is also where you attach an ACL (Module 41). `ip access-group <name> in` applies an ACL to traffic arriving at the SVI from its own VLAN. The direction is named from the point of view of the interface, so `in` on `interface vlan 10` means "packets coming from VLAN 10 hosts". An ACL on an SVI affects only packets that are routed through it. Two hosts in the same VLAN talk by ordinary switching and never touch the SVI, so this ACL does not filter that traffic.

### In practice

- You are replacing a router on a stick with a Layer 3 switch. You enable `ip routing`, create the SVIs with the same gateway addresses the router had, and shut down the router's subinterfaces. Hosts keep their configuration, because the gateway addresses did not change.
- Check the result with `show ip interface brief`, where `Vlan10` and `Vlan30` should be up/up, then `show ip route` for connected routes, and `show vlan brief` to see which ports belong to each VLAN.
- The Servers VLAN must only be reached on specific ports. You write an ACL that permits those ports and deny everything else, and apply it with `ip access-group SERVERS-IN in` on the SVI of the VLAN that should be filtered.

### Common mistakes

- Forgetting `ip routing`. The SVIs have addresses, but nothing is routed.
- Creating `interface vlan 30` without creating VLAN 30, or with no active port in it, so the SVI shows `down/down`.
- Forgetting `no shutdown` on the SVI.
- Using an SVI on a Layer 2 only switch. A Layer 2 switch may carry one management SVI (Module 15), but it cannot route between VLANs.

### Key ideas

- A Layer 3 switch switches frames inside a VLAN and routes packets between VLANs, in hardware and without leaving the box.
- An SVI is a virtual interface for one VLAN. Its IP address is the default gateway for that VLAN.
- On Cisco IOS the global command `ip routing` must be enabled, or the switch will not route.
- An SVI comes up only when its VLAN exists and at least one port in that VLAN is up.
- A routed port (`no switchport`) is a physical port made into a router interface, usually for uplinks.

### Key terms

- **Layer 3 switch**: a switch that can also route IP packets.
- **SVI**: a virtual interface that represents a VLAN at Layer 3.
- **`ip routing`**: the IOS command that enables IP routing on a Layer 3 switch.
- **Routed port**: a physical switch port set to Layer 3 with `no switchport`.
- **IRB**: Junos integrated routing and bridging interface, the equivalent of an SVI.

## Lesson 4: Default gateways per VLAN

Routing devices only do their part if the hosts send traffic to them. Each host depends on one setting, its default gateway, and a wrong gateway is one of the most common reasons a host can reach its neighbours but nothing else. By the end of this lesson you should be able to say which gateway belongs to which VLAN, how hosts receive it, and why a new VLAN often needs DHCP relay as well.

### One gateway per VLAN

A default gateway must be on the same subnet as the host, because the host reaches it directly by ARP, with no routing. That means every VLAN needs its own gateway, and the gateway's address is the address of the routing device's interface in that VLAN: the router subinterface in Lesson 2, or the SVI in Lesson 3.

In our company the three VLANs look like this.

| VLAN | Name | Subnet | Gateway |
| --- | --- | --- | --- |
| 10 | Finance | `10.10.10.0/24` | `10.10.10.1` |
| 20 | Sales | `10.10.20.0/24` | `10.10.20.1` |
| 30 | Servers | `10.10.30.0/24` | `10.10.30.1` |

The gateway is usually the first or the last usable address in the subnet, here `.1`. This is a habit, not a rule, but it makes the network predictable: an administrator who sees `10.10.20.x` can guess the gateway without looking it up.

A Windows host in VLAN 10 should show the VLAN 10 gateway:

```
PS C:\> ipconfig
IPv4 Address. . . . . . . . . . . : 10.10.10.21
Subnet Mask . . . . . . . . . . . : 255.255.255.0
Default Gateway . . . . . . . . . : 10.10.10.1
```

On Linux, `ip route` shows the same thing, and the line that starts with `default via` is the gateway. If you put the VLAN 30 gateway on a VLAN 10 host, the host cannot reach `10.10.30.1` by ARP, because that address is not on its own subnet, so everything outside VLAN 10 fails.

### How hosts get the gateway

A host learns its gateway in one of two ways. A static configuration means someone typed the address in. This is normal for servers and network equipment, and it is easy to get wrong, because the setting is copied from another machine in another VLAN. Most client devices use DHCP instead (Module 10). A DHCP server hands out an address, a mask, a gateway and other options in one lease.

For DHCP to give VLAN 10 hosts the VLAN 10 gateway, the server needs a separate scope for each VLAN, each with its own subnet and its own gateway option. A scope for VLAN 20 that was copied from the VLAN 10 scope with the gateway left unchanged is a very common mistake: the hosts get a valid address and a gateway that is not on their subnet, and nothing works beyond the VLAN.

### When the DHCP server is in another VLAN

DHCP depends on broadcast. A host that has no address yet sends a broadcast looking for a server, and a broadcast stops at the edge of its VLAN. If the DHCP server sits in VLAN 30 and the host in VLAN 10, the request never arrives.

The solution is a **DHCP relay**. The routing device that is the gateway for VLAN 10 listens for those broadcast requests and forwards them as ordinary directed packets to the DHCP server's address. It also writes its own address on the client's VLAN into the request (the gateway address field), so the server can pick the scope that matches that VLAN, and it carries the reply back to the host. On Cisco IOS you enable it on the interface facing the clients with `ip helper-address`:

```
SW1(config)# interface vlan 10
SW1(config-if)# ip helper-address 10.10.30.10
```

Now requests from VLAN 10 go to `10.10.30.10` in the Servers VLAN. Be aware that on Cisco IOS this command also forwards several other broadcast-based UDP services by default, not only DHCP, which is usually harmless but worth knowing. Without the relay, a host in a new VLAN gets no lease. A Windows host then falls back to an automatic address in the `169.254.x.x` range, which is the sign to look for (Module 10).

### The gateway of the switch itself

A switch also needs a gateway for its own traffic, for example so that you can manage it from another VLAN or send logs to a server. A Layer 2 switch with one management SVI uses `ip default-gateway <address>`, which was covered in Module 15. This setting is for the switch's own packets. It has nothing to do with the PCs connected to it, and it is ignored on a switch that has `ip routing` enabled, where a default route (`ip route 0.0.0.0 0.0.0.0 <next-hop>`) does the same job.

### One gateway, many routers

A single gateway is a single point of failure. If the router or switch holding `10.10.10.1` stops, every host in VLAN 10 loses its way out. Larger networks run two routing devices that share one gateway address through a **first-hop redundancy protocol** (Module 32), so the hosts keep the same gateway setting and a standby device takes over when the active one fails. The hosts never notice the change, because the gateway address they send to stays the same even though a different physical device now answers it. Until you reach that module, remember only that a single gateway device is a risk, and that the fix does not involve changing any host setting.

### In practice

- You add VLAN 20 for Sales. You create the VLAN, the SVI `interface vlan 20` with `10.10.20.1`, a new DHCP scope for `10.10.20.0/24` with gateway `10.10.20.1`, and `ip helper-address 10.10.30.10` on the SVI. A test PC in VLAN 20 now gets `10.10.20.x` with the right gateway.
- A user complains that the internet works but the file server does not. `ipconfig` shows a gateway from another VLAN. You fix the DHCP scope, run `ipconfig /release` and `ipconfig /renew` on the PC, and test again.
- A new PC gets `169.254.18.7`. It never received an answer from DHCP. You check the relay on the SVI.

### Common mistakes

- A static address with the wrong gateway, copied from another VLAN's configuration.
- A DHCP scope for a new VLAN with the old VLAN's gateway.
- Forgetting the DHCP relay, so hosts in a new VLAN get no address, or a `169.254.x.x` address on Windows (Module 10).
- Assuming that a ping to the gateway proves routing works. It only proves the host can reach its own VLAN's gateway.

### Key ideas

- Each VLAN has its own gateway, the router subinterface or SVI address in that VLAN, and a host's gateway must be in the host's own subnet.
- Hosts receive the gateway by static setting or from a DHCP scope that matches their VLAN.
- DHCP broadcasts stay inside the VLAN, so a server in another VLAN needs a DHCP relay (`ip helper-address`) on the gateway.
- A switch's own default gateway is separate from the gateways of the hosts attached to it.
- A first-hop redundancy protocol lets several devices share one gateway address.

### Key terms

- **Default gateway**: the address a host sends traffic to for any destination outside its subnet.
- **DHCP relay**: forwards a host's DHCP requests to a server in another subnet.
- **`ip helper-address`**: the IOS command that enables DHCP relay on an interface.
- **First-hop redundancy**: protocols that let several routers share one gateway address.

## Lesson 5: Troubleshoot inter-VLAN routing

When a host in one VLAN cannot reach a host in another, the cause could be in six places: the host, its VLAN, the gateway, the routing device, the path in between or the destination. Guessing wastes time. Working outwards from the host in a fixed order finds the fault in a few minutes, and it is the method in Module 67 applied to this design. By the end of this lesson you should be able to work through a failed inter-VLAN connection step by step and say what each result tells you.

### Work from the host outward

The method is simple: test the nearest thing first, and only move on when it works. A failure tells you exactly where to look. Our example: the Finance PC `10.10.10.21` cannot open the file server `10.10.30.5`.

**Step 1: the host's own settings.** Check the IP address, mask and default gateway with `ipconfig` or `ip addr` and `ip route`. They must belong to VLAN 10: an address in `10.10.10.0/24` and the gateway `10.10.10.1`. A `169.254.x.x` address means DHCP failed (Lesson 4). A wrong gateway explains the whole problem immediately.

**Step 2: the gateway.** Ping `10.10.10.1` from the PC. If this fails, the fault is inside VLAN 10: the PC's port may be in the wrong VLAN, a cable may be bad, or the gateway interface may be down. If it works, the host, its port and the gateway interface are fine, and the problem lies further on.

**Step 3: the routing device.** On a Layer 3 switch, check that `ip routing` is enabled and that each SVI is up/up. On router on a stick, check that the physical interface and each subinterface are up. A missing connected route for either subnet shows up in `show ip route`.

**Step 4: the path between the VLANs.** The trunk to a router must allow every VLAN (Module 17). With a Layer 3 switch, check that the destination VLAN has an active port, otherwise its SVI is down. The routing table needs a route to the destination subnet.

**Step 5: the destination.** A packet that reaches the server still needs a reply to get back. Does the server have a default gateway that points back to the right subnet, `10.10.30.1`? Does the server's own firewall block ICMP or the port you are testing from other subnets? Windows Defender Firewall, for example, often blocks incoming ping until its ICMP echo rule is enabled for the network profile in use. A reply that cannot return looks exactly like a request that never arrived.

**Step 6: policy.** Finally check for an ACL on the SVI or subinterface, or a firewall between the VLANs. These block traffic on purpose, so before you remove one, find out whether the block is a mistake or a rule someone wanted.

Change one thing at a time and test again after each change. If you change three things and it works, you do not know which one fixed it, and you may have broken something else.

### Commands that show where it stops

Put the steps together as a short sequence of commands. The first two run on the PC and the others on the Layer 3 switch:

```
PC> ping 10.10.10.1          (gateway: works)
PC> ping 10.10.30.5          (server: fails)
SW1# show ip interface brief | include Vlan
SW1# show ip route 10.10.30.0
SW1# show running-config interface vlan 30
SW1# show ip access-lists
```

Read the results this way. If `Vlan30` is `down/down`, VLAN 30 does not exist or has no active port, so check `show vlan brief` and the port the server is plugged into. If the route is missing, check that `ip routing` is on and the SVI has an address. If the access list shows a growing match count on a deny line, the policy is dropping the traffic, which may be exactly right.

To see how far a packet gets, run `traceroute` from the PC (`tracert` on Windows, Module 8). Each line is a routing device on the way. The last hop that answers is the last device that routed the packet, and the failure lies just beyond it.

On router on a stick, `show interfaces trunk` on the switch confirms that the router port is trunking and that VLANs 10 and 30 are allowed, and `show ip interface brief` on the router confirms that each subinterface is up/up.

### What a failed ping really tells you

Ping sends an ICMP echo request and waits for a reply. A missing reply has many causes, and not all of them are routing. A server firewall that drops ICMP gives the same result as a broken route. So test the real application too: use a port test such as `Test-NetConnection 10.10.30.5 -Port 445` on Windows to try the file-sharing port, or open the share itself. If ping fails but the port test succeeds, routing is fine and ICMP is simply filtered. If both fail, continue down the steps.

The opposite also happens. Ping to the server works, but the application does not, which points at an ACL or firewall rule that permits ICMP and blocks the application's port, not at routing.

### In practice

- The Finance PC cannot ping the file server. It pings its gateway successfully, so you go to `SW1` and find `Vlan30` is down/down. No device in VLAN 30 had been connected since the server was moved to another switch. You enable the trunk that carries VLAN 30 to the switch where the server is, the SVI comes up, and the ping works.
- Ping works from the Finance PC, but the file share does not open. `show ip access-lists` shows the deny line for the SMB port counting up. The ACL was written for a different VLAN. You correct the rule so that Finance may reach the file server on its port, and keep the rest of the ACL as it was.
- A new Sales PC gets a `169.254.x.x` address. You check the DHCP relay on `interface vlan 20` and find `ip helper-address` was never added.

### Common mistakes

- Testing only with ping, when a firewall on the server blocks ICMP. Test the real application port too (Module 8).
- Fixing the symptom, such as adding a static route, before finding the cause.
- Removing an ACL to make it work and leaving the network open. If policy was the cause, fix the rule, not the control.
- Changing several things at once and not knowing which fixed it.

### Key ideas

- Work in order: host settings, gateway, routing device, path between VLANs, destination, policy. Each result tells you where to look next.
- A ping to the gateway proves only that the host and its own VLAN work.
- A reply must also be able to return, so check the destination's gateway and firewall.
- ICMP and application ports can be filtered separately, so test both ping and the real port.
- Change one thing at a time and test again.

### Key terms

- **Connected route**: a route for a subnet directly attached to an up interface.
- **Return path**: the route a reply takes back, which must also work.
- **Traceroute**: a tool that lists the routers a packet passes through.
- **ACL hit count**: the number of packets that matched a rule, shown in `show ip access-lists`.
