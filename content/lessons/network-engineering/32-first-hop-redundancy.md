# Module 32: First Hop Redundancy

Every host sends traffic for other networks to one default gateway. If that single router fails, every host on the VLAN loses everything beyond its own subnet, even when a second router is sitting right next to it. A first hop redundancy protocol (FHRP) lets two or more routers share one virtual gateway address, so hosts keep working when one router fails. This module covers why gateways need redundancy, HSRP, VRRP, priority, preemption and tracking, and how to test a failover. Examples use Cisco IOS and IOS XE; the ideas apply to every vendor.

## Lesson 1: Why gateway redundancy matters

Hosts do not run routing protocols. A host is given one default gateway address, by DHCP or by hand, and sends everything off-subnet there.

### Key ideas
- A host with a single default gateway has a **single point of failure**. If that router goes down, the host cannot leave its subnet, no matter how many other paths the network has.
- Routing protocols such as OSPF fix this between routers, but they do not help hosts. Most hosts cannot be told to switch gateways quickly, and you do not want to touch every host or rewrite DHCP scopes when a router fails.
- An FHRP solves it by giving the group of routers a **virtual IP address** and a **virtual MAC address**. Hosts use the virtual IP as their default gateway. One router at a time answers for it. If that router fails, another takes over the same addresses.
- Because the virtual IP and MAC do not change, the host's ARP cache stays valid. The host notices only a short pause.
- One router in the group is **active** (HSRP) or **master** (VRRP) and forwards traffic for the virtual address. The others wait as standby or backup.
- The main protocols are **HSRP** (Cisco proprietary), **VRRP** (an open standard, RFC 5798) and **GLBP** (Cisco proprietary, which also shares load between routers). This module focuses on HSRP and VRRP.

### In practice
- Two distribution switches or routers both have an interface in VLAN 10. Their real addresses are `10.10.10.2` and `10.10.10.3`. Hosts use the virtual address `10.10.10.1` as their default gateway.
- Check what a host believes its gateway is. On Windows:

```powershell
Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4DefaultGateway
```

- On Linux:

```bash
ip route show default
```

- The gateway shown must be the virtual IP, never one router's real address. If it is a real address, the redundancy does nothing for that host.

### Common mistakes
- Setting the default gateway on hosts or in the DHCP scope to one router's real address instead of the virtual address.
- Believing that two routers on a VLAN are redundant without an FHRP. Hosts will not move on their own.
- Giving the virtual IP to a host or to another device by accident, causing an address conflict.
- Forgetting that redundancy needs the network behind the routers to be redundant too, including the uplinks and the switch between them.

### Key terms
- **FHRP**: first hop redundancy protocol; lets several routers share one gateway address.
- **Virtual IP**: the shared gateway address that hosts use.
- **Virtual MAC**: the MAC address that answers ARP for the virtual IP.
- **Single point of failure**: one component whose failure stops a service.

## Lesson 2: HSRP

Hot Standby Router Protocol is Cisco's FHRP. It is defined informationally in RFC 2281 for version 1.

### Key ideas
- An HSRP group has one **active** router, which forwards traffic and answers ARP for the virtual IP, and one **standby** router, which is ready to take over. Other routers in the group are in the **listen** state.
- Routers exchange **hello** messages to elect the active router and to detect failure. HSRP version 1 sends hellos to multicast `224.0.0.2` and version 2 to `224.0.0.102`, both over UDP port 1985.
- Default timers: hello every **3 seconds**, hold time **10 seconds**. If the standby router hears nothing from the active router for the hold time, it becomes active.
- The router with the highest **priority** becomes active. The default priority is **100**. A tie is broken by the highest real IP address on the interface.
- The virtual MAC for version 1 is `0000.0C07.ACxx`, where `xx` is the group number in hexadecimal. Version 2 uses `0000.0C9F.Fxxx`.
- **Version 2** supports group numbers 0 to 4095 (version 1 allows 0 to 255), supports IPv6, and has millisecond timers. Both routers in a group must use the same version.
- States, in order: Initial, Learn, Listen, Speak, Standby, Active.

### In practice
- Configure the group on each router's VLAN interface. Router R1 (the one you want as active):

```
interface Vlan10
 ip address 10.10.10.2 255.255.255.0
 standby version 2
 standby 10 ip 10.10.10.1
 standby 10 priority 110
 standby 10 preempt
```

- Router R2 uses its own real address and the default priority:

```
interface Vlan10
 ip address 10.10.10.3 255.255.255.0
 standby version 2
 standby 10 ip 10.10.10.1
```

- Check the result:

```
R1# show standby brief
                     P indicates configured to preempt.
Interface   Grp  Pri P State   Active          Standby         Virtual IP
Vl10        10   110 P Active  local           10.10.10.3      10.10.10.1
```

- For detail, including timers and the virtual MAC, use `show standby`.

### Common mistakes
- Using different HSRP versions on the two routers. They then never see each other's hellos and both become active.
- Using different group numbers or a different virtual IP on each router.
- Leaving out `preempt` and then wondering why the intended router does not become active again after a reboot (see lesson 4).
- Blocking UDP 1985 or the multicast address with an access list.
- Setting a hello or hold timer on one router only.

### Key terms
- **Active router**: the HSRP router that forwards traffic for the virtual IP.
- **Standby router**: the HSRP router that takes over if the active router fails.
- **Hello message**: the periodic HSRP packet that shows a router is alive.
- **Hold time**: how long to wait without hellos before declaring the active router down.

## Lesson 3: VRRP

Virtual Router Redundancy Protocol does the same job as HSRP but is an open standard, so it works between different vendors. The current version is VRRPv3 (RFC 5798), which supports both IPv4 and IPv6.

### Key ideas
- A VRRP group has one **master** router and one or more **backup** routers. The master forwards traffic for the virtual IP.
- The master sends **advertisements** to multicast `224.0.0.18` (IPv6: `FF02::12`) using IP protocol number **112**, not TCP or UDP. The default interval is 1 second.
- A backup router waits for the **master down interval**, which is roughly three advertisement intervals plus a small skew based on priority, before taking over. With defaults, failover takes a little over 3 seconds.
- The VRRP priority range is 1 to 254, and the default is **100**. The router that owns the virtual IP as its real interface address has priority **255** and always becomes master.
- The virtual MAC is `0000.5E00.01xx` for IPv4, where `xx` is the group number (the VRID) in hexadecimal.
- Unlike HSRP, **preemption is on by default** in VRRP. A higher-priority router that comes back will take over as master.
- The virtual IP can be a spare address in the subnet, or the real interface address of one of the routers. In the second case that router is the **owner** and has priority 255.

### In practice
- Vendor syntax differs. A configuration for a Cisco IOS XE router running the classic VRRP syntax looks like this:

```
interface GigabitEthernet0/1
 ip address 10.10.20.2 255.255.255.0
 vrrp 20 ip 10.10.20.1
 vrrp 20 priority 110
```

- Newer IOS XE releases also support the VRRPv3 framework (`fhrp version vrrp v3`, then `vrrp 20 address-family ipv4`). Check which one your software release supports.
- Check the state:

```
R1# show vrrp brief
```

- On Linux, `keepalived` implements VRRP and is widely used to give servers and load balancers a shared address.

### Common mistakes
- Assuming HSRP commands work on non-Cisco devices. HSRP is Cisco proprietary; use VRRP for a mixed-vendor network.
- Mismatched VRID or virtual IP between the routers.
- Mixing VRRP versions 2 and 3 in one group.
- Expecting VRRP to be configured the same way on every vendor. The protocol is standard, but the commands are not.

### Key terms
- **Master**: the VRRP router that forwards traffic for the virtual IP.
- **Backup**: a VRRP router waiting to take over.
- **VRID**: the virtual router ID; the VRRP group number.
- **Advertisement**: the periodic VRRP packet sent by the master.

## Lesson 4: Priority, preemption and tracking

Both protocols choose the active router by priority. Preemption and tracking decide whether the choice stays correct as conditions change.

### Key ideas
- **Priority** picks the preferred router. Raise the priority of the router you want as active, such as the one with the better path to the rest of the network.
- **Preemption** lets a router with a higher priority take over from a lower-priority active router. In **HSRP, preemption is off by default**: a router that boots later does not take over even with a higher priority. In **VRRP, it is on by default**.
- Without preemption, the active role stays where it is until that router fails. This avoids unneeded switches but can leave traffic on a less preferred router.
- When a router with preemption comes back after a failure, it may start taking over before its routing table is full. Use an HSRP preempt delay, for example `standby 10 preempt delay minimum 60`, so it waits.
- **Tracking** lowers a router's priority when something it depends on fails. If the active router's uplink goes down but its LAN interface is still up, it would stay active and black-hole traffic. Tracking reduces its priority so the other router takes over.
- For tracking to work, the priority decrease must be big enough to put the active router **below** the standby router, and preemption must be enabled on the standby router so it can take over.
- The default HSRP tracking decrement is **10**.
- A common design splits VLANs between the two routers. Each is active for half the VLANs and standby for the rest, so both are used and either can carry everything.

### In practice
- R1 should be active for VLAN 10, but should hand over if its uplink fails:

```
track 1 interface GigabitEthernet0/0 line-protocol
!
interface Vlan10
 standby 10 priority 110
 standby 10 preempt
 standby 10 track 1 decrement 20
```

- R1 is at 110. When the uplink fails, it drops to 90, below R2's default of 100, and R2 (with `preempt` configured) becomes active.
- Tracking an interface's line protocol only shows that the link is up. Tracking a route or an IP SLA probe tests that the path really works, but needs more configuration.
- To split the load, make R1 active for VLAN 10 and R2 active for VLAN 20, with higher priority and `preempt` on each router for its own VLAN.

### Common mistakes
- Configuring tracking but a decrement too small to drop below the standby's priority.
- Forgetting `preempt` on the router that should take over, so tracking changes the priority and nothing happens.
- Tracking only the line protocol of an interface when the real problem is further away.
- Making the preferred router active for the FHRP while spanning tree or the routing protocol sends traffic through the other one, so traffic crosses the link between them.

### Key terms
- **Priority**: the number that decides which router is active or master.
- **Preemption**: letting a higher-priority router take over from a lower one.
- **Tracking**: lowering priority automatically when a tracked object fails.
- **Decrement**: the amount subtracted from priority when a tracked object goes down.

## Lesson 5: Test failover

A redundancy design is not finished until you have watched it fail over and recover. Test during a maintenance window and record what you see.

{{visual:hsrp-failover}}

### Key ideas
- Follow a fixed order: verify the starting state, cause a failure, watch the takeover, restore, and check the final state.
- Measure the **failover time**. With default HSRP timers it is up to about 10 seconds; with default VRRP it is a little over 3 seconds. Shorter timers speed it up but make false failovers more likely on a busy network.
- Test the failures you designed for: the active router losing power, the LAN interface going down, and the uplink going down (to prove tracking).
- Confirm that the virtual MAC moved. A host's ARP cache for the gateway should keep the same MAC address before and after.
- Confirm the return to normal: after the failed router comes back, check whether it preempts the way you intended.

### In practice
- Start a continuous ping from a host to an address beyond the gateway:

```powershell
ping 198.51.100.10 -t
```

```bash
ping 198.51.100.10
```

- Record the starting state on both routers with `show standby brief` (or `show vrrp brief`).
- Shut down the LAN interface on the active router, or reload it in a lab, and watch the ping. A few lost replies is normal.
- Check the new state:

```
R2# show standby brief
R2# show standby
```

- On the host, check the gateway is the same virtual address and MAC:

```powershell
arp -a 10.10.10.1
```

- For tracking, leave the LAN interface up and shut down the tracked uplink instead. The active role should move even though the LAN side is still working.
- Bring everything back and confirm the final state, then write the results down: the times, the tests and the outcomes.

### Common mistakes
- Testing only by looking at `show` output, without sending real traffic.
- Running the test over a connection that depends on the router you are about to fail, so you lose access and cannot see the result. Use the console or a separate management path.
- Never testing the return to the original state. A router that does not preempt as expected is found out during the next outage.
- Failing to restore the original configuration after the test.

### Key terms
- **Failover**: the move of the active role from a failed router to another.
- **Failover time**: how long traffic is interrupted during failover.
- **Fallback**: the return of the active role to the preferred router after recovery.
- **Continuous ping**: a ping that runs until stopped, used to measure the interruption.
