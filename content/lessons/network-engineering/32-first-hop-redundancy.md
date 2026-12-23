# Module 32: First Hop Redundancy

Every host sends traffic for other networks to one default gateway. If that single router fails, every host on the VLAN loses everything beyond its own subnet, even when a second router is sitting right next to it. A first hop redundancy protocol (FHRP) lets two or more routers share one virtual gateway address, so hosts keep working when one router fails. This module covers why gateways need redundancy, HSRP, VRRP, priority, preemption and tracking, and how to test a failover. Examples use Cisco IOS and IOS XE; the ideas apply to every vendor.

## Lesson 1: Why gateway redundancy matters

You can build a network with two of everything and still lose it to one failed router, because the computers on the network are not designed to use the second one. This lesson explains what a default gateway is, why a single gateway undoes redundancy elsewhere in the network, and how a first hop redundancy protocol (FHRP) hides two routers behind one address. By the end you should be able to explain what hosts do when a gateway dies, and what to look for on a host to confirm it is using a redundant gateway.

### What a default gateway does

A computer decides where to send each packet with a very short rule set. If the destination is in its own subnet, it sends the packet directly to that device. If the destination is anywhere else, it sends the packet to its **default gateway**, a router on the same subnet, and the router carries it on. The computer does not know or care what lies beyond. It is given one gateway address, by DHCP or by hand, and every off-subnet packet goes there.

Follow a concrete case. PC1 at `10.10.10.50` in VLAN 10 (subnet `10.10.10.0/24`) wants to reach a server at `198.51.100.10`. Its gateway is `10.10.10.2`, router R1. PC1 first uses ARP, the protocol that finds the MAC address belonging to an IP address on the local network, to learn R1's MAC address, and then addresses the Ethernet frame to R1. R1 reads the destination IP address and forwards the packet toward the server.

### The single point of failure

Now put a second router, R2 at `10.10.10.3`, on the same VLAN, and make the network behind them fully redundant. If R1 fails, you would expect traffic to flow through R2. It does not. PC1 still sends everything to `10.10.10.2`, nobody answers, and PC1 cannot leave its subnet, even though R2 is sitting on the same switch with a perfectly good path out. A component whose failure stops a service is a **single point of failure**, and here it is the one address the hosts were told to use.

Routing protocols such as OSPF, which you have already met, do solve failures between routers, since the routers update one another. But hosts do not take part in routing protocols. Most cannot be told to switch gateways quickly, and the two obvious fixes are poor. Changing the gateway on every host by hand takes hours for a large VLAN. Changing the DHCP scope helps only when hosts renew their leases, which can take days.

### One virtual gateway shared by two routers

A first hop redundancy protocol solves the problem by taking the gateway address away from any single router. The routers in a group share a **virtual IP address**, for example `10.10.10.1`, and a **virtual MAC address**. Hosts are told that `10.10.10.1` is their default gateway. At any moment, exactly one router in the group, called the **active** router in HSRP and the **master** in VRRP, answers ARP requests for the virtual IP and forwards the traffic. The others wait as **standby** or **backup** routers and listen for the active router to show signs of life.

Say R1 is active. PC1 asks, "Who has `10.10.10.1`?", R1 answers with the virtual MAC, and PC1 sends its frames to that MAC. When R1 fails, R2 notices that the active router has gone quiet and takes over the same virtual IP and virtual MAC. PC1's ARP cache still holds the correct entry, because the IP address and MAC address have not changed, so PC1 does not even need to relearn anything. The host sees only a short pause in its traffic.

The three common protocols are **HSRP** (Hot Standby Router Protocol, Cisco proprietary), **VRRP** (Virtual Router Redundancy Protocol, an open standard in RFC 5798) and **GLBP** (Gateway Load Balancing Protocol, Cisco proprietary, which can also share traffic between routers). This module teaches HSRP and VRRP, because they work the same way and cover nearly every case.

### What redundancy still needs from the rest of the network

An FHRP protects only the first hop. It does nothing if the two routers share one uplink, one power feed or the single switch they both plug into. A design is redundant only when the whole path behind the gateway is, so check the uplinks and the switches too. Redundancy also depends on the hosts really using the virtual address, which is the first thing to confirm. Think of it as a chain: the host, the switch port, the gateway pair, the uplinks and the routers beyond. The weakest link decides how the network behaves when something breaks, so the FHRP is one part of the design and not a replacement for the others.

### In practice

Imagine two routers (or Layer 3 switches) with interfaces in VLAN 10. Their real addresses are `10.10.10.2` and `10.10.10.3`, and the shared virtual address is `10.10.10.1`. To see what gateway a Windows computer uses, run this PowerShell command. It lists each network interface with its IPv4 default gateway:

```powershell
Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4DefaultGateway
```

On Linux the same information comes from the routing table:

```bash
ip route show default
```

The line it prints starts with `default via` and names the gateway. That address must be the virtual IP, `10.10.10.1`. If it shows a real address such as `10.10.10.2`, the host will not follow a failover, so the DHCP scope or the host's static configuration needs correcting.

### Common mistakes

- Setting the default gateway on hosts or in the DHCP scope to one router's real address instead of the virtual address.
- Believing that two routers on a VLAN are redundant without an FHRP. Hosts will not move on their own.
- Giving the virtual IP to a host or another device by accident, causing an address conflict.
- Forgetting that redundancy needs the network behind the routers to be redundant too, including the uplinks and the switch between them.

### Key ideas

- A host has one default gateway, so one gateway failure cuts it off even when another router is available.
- An FHRP gives a group of routers one virtual IP and one virtual MAC, and one router answers for them at a time.
- The standby router takes over the same addresses, so hosts need no change and keep their ARP entry.
- HSRP and GLBP are Cisco proprietary; VRRP is an open standard.
- Hosts must be configured with the virtual IP, never a real router address.

### Key terms

- **FHRP**: first hop redundancy protocol; lets several routers share one gateway address.
- **Virtual IP**: the shared gateway address that hosts use.
- **Virtual MAC**: the MAC address that answers ARP for the virtual IP.
- **Single point of failure**: one component whose failure stops a service.

## Lesson 2: HSRP

HSRP, the Hot Standby Router Protocol, is the FHRP that Cisco created, and it is the one you will meet most often on Cisco switches and routers. Learning one FHRP well makes the others easy, because they follow the same plan. This lesson explains how HSRP elects its active router, how routers detect a failure, what the timers are, and how to configure and check a group. By the end you should be able to set up a two-router HSRP group and read its status.

### How a group is formed

Two routers become an HSRP group when they share three settings: a **group number**, a **virtual IP address**, and an HSRP version. Both routers are configured with the same values. Return to the network from lesson 1: R1 at `10.10.10.2` and R2 at `10.10.10.3` are both configured for group 10 with virtual IP `10.10.10.1`.

Inside the group, one router is **active**. It owns the virtual IP, answers ARP requests for it with the virtual MAC, and forwards the hosts' traffic. A second router is the **standby**, which is ready to take over. Any further routers in the group stay in a **listen** state: they know the virtual IP and watch, but do not compete to be standby.

### Who becomes active

The routers choose by **priority**, a number from 0 to 255. The default is 100, and the router with the highest priority becomes active. If two routers tie, the one with the highest real IP address on that interface wins. So with R1 at priority 110 and R2 at the default 100, R1 is active and R2 is standby, and the real addresses never matter. The standby is chosen the same way from the routers left: the one with the next-highest priority.

To decide, routers send each other **hello** messages. These carry the sender's priority and state. HSRP version 1 sends hellos to the multicast address `224.0.0.2`, and version 2 to `224.0.0.102`, both over UDP port 1985. Because the hellos are multicast and use a fixed port, an access list that blocks them will split the group.

### Detecting a failure

The active router sends a hello every **3 seconds** by default. The standby router starts a **hold timer**, 10 seconds by default, and resets it each time a hello arrives. If the timer expires without a hello, the standby router assumes the active router is dead and becomes active itself. That is why default HSRP failover can take about 10 seconds. You can shorten both timers (version 2 even accepts millisecond values), but very short timers cause false failovers when a busy router delays one hello. RFC 2281 says the hold time should be at least three times the hello time.

A router moves through states as it joins: Initial, Learn (it does not yet know the virtual IP), Listen, Speak (it takes part in the election), Standby and Active. You will mostly meet the last two.

### What happens when the active router fails

Walk through R1 failing. At the moment it stops, PC1 keeps sending frames to the virtual MAC, and nothing answers them. R2, as standby, waits for the hold timer to run out. When it does, R2 becomes active and starts answering for the virtual IP. It also sends a frame sourced from the virtual MAC, which lets the switches in the VLAN update their MAC address tables, so frames for that MAC now go out of R2's port instead of R1's. PC1's own tables never change. Its traffic resumes as soon as the switches learn the new location, and PC1 only experienced a pause. Packets sent during the pause are lost, and applications that retry, such as TCP, recover by themselves.

### Versions 1 and 2

HSRP has two versions. Version 1 allows groups 0 to 255, and its virtual MAC is `0000.0C07.ACxx`, where `xx` is the group number in hexadecimal. Version 2 allows groups 0 to 4095, supports IPv6, and uses a virtual MAC of `0000.0C9F.Fxxx`. For a group, both routers must use the same version, because they use different multicast addresses and packet formats, and mixed versions never see each other. Use version 2 on new designs, mostly because of the larger group range and IPv6. Because the version decides the multicast address and the MAC address, change it on both routers in the same maintenance window, and expect a short disruption while the group re-forms.

### In practice

Configure R1, which you want to be active, on its VLAN 10 interface. `standby version 2` selects the version, `standby 10 ip` sets the group and virtual IP, and the priority is raised above the default. The `preempt` line is explained in lesson 4:

```text
interface Vlan10
 ip address 10.10.10.2 255.255.255.0
 standby version 2
 standby 10 ip 10.10.10.1
 standby 10 priority 110
 standby 10 preempt
```

R2 uses its own real address and the default priority:

```text
interface Vlan10
 ip address 10.10.10.3 255.255.255.0
 standby version 2
 standby 10 ip 10.10.10.1
```

Check the result with `show standby brief`. Read it left to right: the interface, the group, the priority, whether `P` (preempt) is configured, this router's state, the address of the active router, the address of the standby router, and the virtual IP:

```text
R1# show standby brief
                     P indicates configured to preempt.
Interface   Grp  Pri P State   Active          Standby         Virtual IP
Vl10        10   110 P Active  local           10.10.10.3      10.10.10.1
```

For the timers and the virtual MAC, use `show standby`.

### Common mistakes

- Using different HSRP versions on the two routers. They use different multicast addresses and packet formats, so the routers can fail to see each other's hellos and each decide it is active.
- Using different group numbers or a different virtual IP on each router.
- Leaving out `preempt` and then wondering why the intended router does not become active again after a reboot (see lesson 4).
- Blocking UDP 1985 or the multicast address with an access list.
- Setting a hello or hold timer on one router only.

### Key ideas

- An HSRP group shares a group number and a virtual IP; one router is active and one is standby.
- The highest priority wins, 100 by default, and the highest real IP breaks a tie.
- Hellos go every 3 seconds with a 10-second hold time by default, so failover takes up to about 10 seconds.
- Version 1 and version 2 use different multicast addresses and MACs and cannot be mixed in a group.

### Key terms

- **Active router**: the HSRP router that forwards traffic for the virtual IP.
- **Standby router**: the HSRP router that takes over if the active router fails.
- **Hello message**: the periodic HSRP packet that shows a router is alive.
- **Hold time**: how long to wait without hellos before declaring the active router down.

## Lesson 3: VRRP

HSRP belongs to Cisco, so it is no help when the routers in a group come from different vendors, or when a Linux server needs a shared address. VRRP, the Virtual Router Redundancy Protocol, does the same job as an open standard that many vendors implement. This lesson explains how VRRP differs from HSRP in its roles, its timers and its defaults, and where you will meet it. By the end you should be able to explain how a VRRP group elects its master and why VRRP failover is usually faster than HSRP with default timers.

### The same idea with different names

The plan is the one from the previous lesson. A group of routers shares a virtual IP address and a virtual MAC address, and one of them forwards the traffic. VRRP calls the forwarding router the **master** and the others **backup** routers. The group number is called the **VRID**, the virtual router ID. The current version, VRRPv3, is defined in RFC 5798 and works for both IPv4 and IPv6. The virtual MAC for IPv4 is `0000.5E00.01xx`, where `xx` is the VRID in hexadecimal.

### How a master is chosen and how failure is noticed

VRRP priority runs from 1 to 254 and the default is 100. One special case exists: a router that owns the virtual IP, because the virtual address is the same as its own real interface address, is the **owner**, has priority 255, and always becomes master while it is up. You can instead give the group a spare address that no router owns, as in HSRP, and then the highest priority wins.

The master sends **advertisements** to the multicast address `224.0.0.18` (for IPv6, `FF02::12`). VRRP is not carried in TCP or UDP. It has its own IP protocol number, **112**. The default advertisement interval is 1 second. A backup router starts a timer called the **master down interval**, and if it hears nothing for that long, it takes over. The RFC calculates the interval as three times the advertisement interval plus a small **skew time**, which depends on priority so that the backup with the highest priority takes over first and the backups do not all announce themselves at once. With the defaults, failover takes a little over 3 seconds, compared with about 10 for HSRP defaults. Here is a worked example: the skew time is (256 − priority) divided by 256 of a second. A backup with priority 100 waits 3 seconds plus about 0.61 of a second, so it declares the master dead after roughly 3.6 seconds. A backup with priority 200 waits 3 plus about 0.22 seconds. The better-ranked backup therefore moves first and the others, on hearing its advertisements, stay quiet.

### Preemption is on by default

The behavior to remember is preemption. In VRRP, if a router with a higher priority than the current master comes up, it takes over as master automatically. In HSRP you have to ask for that. We examine the effect in the next lesson, but remember the difference now, because moving a design from HSRP to VRRP changes what happens after a reboot: a router that used to wait quietly as standby will now take the role back at once. It is a setting that you can turn off, but the default is the one you get if you say nothing.

The table sums up the differences you will meet most.

| | HSRP | VRRP |
| --- | --- | --- |
| Standard | Cisco proprietary | Open (RFC 5798) |
| Forwarding router | Active | Master |
| Waiting router | Standby | Backup |
| Default priority | 100 | 100 |
| Default timers | hello 3 s, hold 10 s | advertisement 1 s, takes over after about 3 s |
| Preemption by default | Off | On |

### Where VRRP appears

VRRP is the right choice whenever the routers are not all Cisco, or when the devices are not routers at all. A company that runs two different brands of firewall at its edge can give them one gateway address with VRRP. A pair of Linux servers can share one address for a service, so that clients keep using the same name and IP address after one server fails. And if you are choosing for a new network, and every device supports both, the open standard avoids lock-in to a single vendor.

On Cisco IOS XE and many other vendors' switches and routers, VRRP gives the same gateway redundancy as HSRP. On Linux, the `keepalived` service implements VRRP, and it is widely used to give servers or load balancers a shared service address, such as a virtual IP in front of two web servers. The protocol is standard, but the commands are not: each vendor has its own syntax, so you must check the documentation of the platform in front of you.

### In practice

A classic VRRP configuration on a Cisco IOS XE interface looks like this. `vrrp 20 ip` creates group 20 with the virtual IP, and the second line raises the priority above the default:

```text
interface GigabitEthernet0/1
 ip address 10.10.20.2 255.255.255.0
 vrrp 20 ip 10.10.20.1
 vrrp 20 priority 110
```

Newer IOS XE releases also support the VRRPv3 framework, which you enable with `fhrp version vrrp v3` and configure with `vrrp 20 address-family ipv4`. Which one you use depends on your software release, so check before copying configuration.

Check the state with `show vrrp brief`, which lists each interface, its group, its priority, its state (Master or Backup) and the virtual IP:

```text
R1# show vrrp brief
```

### Common mistakes

- Assuming HSRP commands work on non-Cisco devices. HSRP is Cisco proprietary; use VRRP for a mixed-vendor network.
- Mismatched VRID or virtual IP between the routers.
- Mixing VRRP versions 2 and 3 in one group.
- Expecting VRRP to be configured the same way on every vendor. The protocol is standard, but the commands are not.

### Key ideas

- VRRP is the open-standard FHRP: one master, one or more backups, identified by a VRID.
- Priority is 1 to 254 with a default of 100; the owner of the virtual IP has 255 and is always master.
- Advertisements go to `224.0.0.18` as IP protocol 112 every second, and failover takes a little over 3 seconds by default.
- Preemption is on by default in VRRP, unlike in HSRP.

### Key terms

- **Master**: the VRRP router that forwards traffic for the virtual IP.
- **Backup**: a VRRP router waiting to take over.
- **VRID**: the virtual router ID; the VRRP group number.
- **Advertisement**: the periodic VRRP packet sent by the master.

## Lesson 4: Priority, preemption and tracking

A redundancy group that picks the right router when everything is healthy, but keeps the wrong one when conditions change, is a bad design. Three settings control this: priority, preemption and tracking. This lesson explains what each does and how they depend on each other, using the VLAN 10 example. By the end you should be able to configure a router to give up the active role when its uplink fails, and explain why it sometimes does not.

### Priority chooses the preferred router

Priority is the number that decides which router should be active, and you set it to express a preference. Choose the router with the better path to the rest of the network, such as the one closer to the data center or with the faster uplink. In the example, R1 gets priority 110 and R2 keeps the default of 100, so R1 is the preferred active router. The numbers only matter relative to each other, so a small gap is enough, but leave room: if you later add tracking with a decrement, the gap has to be bigger than that decrement to behave as you expect. It also helps to write down why one router is preferred, because the reason changes over time and the configuration will not remind you.

### Preemption: taking the role back

Suppose R1 reboots for a software upgrade. R2 becomes active while R1 is down. When R1 comes back with priority 110, does it take the role back? That depends on **preemption**, which lets a higher-priority router take over from a lower-priority active one.

In HSRP, preemption is **off** by default. R1 returns, sees that R2 is active, and stays standby even though its priority is higher. The active role stays put until that router fails. This avoids needless switches, but it means traffic can sit on the less preferred router for weeks without anyone noticing. You turn preemption on with `standby 10 preempt`. In VRRP, preemption is **on** by default, so R1 takes the role back automatically unless you turn it off.

Preemption has a risk. A router that has just booted may start taking over before its routing table is complete, and then it drops traffic because it does not yet know the way. To avoid this, add a delay, for example `standby 10 preempt delay minimum 60`, which makes it wait 60 seconds first.

### Tracking: giving up the role when the uplink dies

Priority and preemption do not cover a common failure. Suppose R1's link to the LAN works but its uplink to the rest of the network fails. R1 still sends hellos on the VLAN, so R2 sees nothing wrong and R1 stays active. PC1's traffic goes to R1, which has no way onward, and the traffic is lost. From the hosts' side the network is down, though a perfectly good router sits idle.

**Tracking** fixes this. You tell the router to watch something it depends on, such as the line protocol of its uplink interface, and to reduce its own priority by a set amount when that thing fails. If R1 has priority 110 and a decrement of 20, a failed uplink drops it to 90. Now R2's 100 is higher. For R2 to actually take over, **preemption must be enabled on R2**, because taking the role from an active router is preemption. Two conditions must hold: the decrement must be large enough to put the active router below the standby, and the standby must be allowed to preempt. The default decrement is 10 in HSRP tracking. With priorities of 110 and 100, a decrement of 10 leaves both routers at 100, which is a tie, and the real IP address then decides, so set the value deliberately rather than relying on the default.

### Sharing the load

Only one router is active per group, so the other forwards nothing. A common design uses two VLANs and two groups. R1 is active for VLAN 10 and standby for VLAN 20, and R2 is the reverse. Both routers carry traffic, and either can carry everything if the other fails. This only works if each router can handle the whole load by itself, because after a failure one router carries both VLANs. If each router is already running at 70 percent, a failure overloads the survivor, so plan the capacity for the failed state, not only for the normal one.

### In practice

R1 should be active for VLAN 10, but hand over if its uplink fails. First, create a tracked object for the uplink's line protocol, then attach it to the group with a decrement:

```text
track 1 interface GigabitEthernet0/0 line-protocol
!
interface Vlan10
 standby 10 priority 110
 standby 10 preempt
 standby 10 track 1 decrement 20
```

R1 starts at 110. When the uplink fails, it drops to 90, below R2's default of 100, and R2 becomes active if R2 has `preempt` configured. Note that tracking the line protocol only shows that the interface is up. A link can be up while the path beyond it is broken. Tracking a route or an IP SLA probe tests the path itself, but needs more configuration.

To split the load, make R1 active for VLAN 10 and R2 active for VLAN 20, each with the higher priority and `preempt` for its own VLAN.

### Common mistakes

- Configuring tracking with a decrement too small to drop below the standby's priority.
- Forgetting `preempt` on the router that should take over, so tracking changes the priority and nothing happens.
- Tracking only the line protocol of an interface when the real problem is further away.
- Making the preferred router active for the FHRP while spanning tree or the routing protocol sends traffic through the other one, so traffic crosses the link between them.

### Key ideas

- Priority expresses which router you prefer, and preemption lets that router take the active role back.
- Preemption is off by default in HSRP and on by default in VRRP.
- A preempt delay stops a freshly booted router from taking over before it is ready.
- Tracking lowers priority when something the router depends on fails; the drop must go below the standby's priority, and the standby must preempt.
- Splitting VLANs between two routers puts both to use.

### Key terms

- **Priority**: the number that decides which router is active or master.
- **Preemption**: letting a higher-priority router take over from a lower one.
- **Tracking**: lowering priority automatically when a tracked object fails.
- **Decrement**: the amount subtracted from priority when a tracked object goes down.

## Lesson 5: Test failover

A redundancy design that has never failed in front of you is an assumption. Configuration can look right in `show` output and still fail when a router really goes down, because of a missing `preempt`, a tracking decrement that is too small, or a host with the wrong gateway. This lesson shows how to test an FHRP properly, what to measure, and how to confirm that everything returned to normal. By the end you should be able to run a failover test in a maintenance window and record what it showed.

### Plan the test before you start

Treat the test as a small experiment with a fixed order. First verify the starting state, then cause one failure, then watch the takeover, then restore, then check the final state. Do one failure at a time so you know which change caused which result. If you change two things at once and the result is wrong, you cannot tell which change broke it, and you will have to repeat the whole test. Do it in a maintenance window, because users will see a pause.

Decide which failures to test, based on what you designed for. A router losing power or being reloaded proves the standby takes over. A LAN interface going down tests the same from another angle. Shutting down only the **uplink**, with the LAN interface still up, tests tracking, which is the case people forget.

Write down what you expect before you begin, for example "R2 becomes active within 10 seconds and the ping loses fewer than ten replies", so the result can be judged as a pass or a fail rather than as a vague impression. Also decide how you will watch. If you test over a connection that passes through the router you are about to fail, you will lose your session and see nothing. Use the console or a separate management path.

### What to measure

Failover time is how long traffic is interrupted. With default HSRP timers it is up to about 10 seconds, and with default VRRP a little over 3. Shorter timers make this smaller but raise the risk of false failovers on a busy network. Measure it rather than trusting the numbers, because real results depend on timers, tracking and the switches in between.

The diagram shows an HSRP failover. Follow the active role as it moves from one router to the other, and note that the virtual address the hosts use never changes.

{{visual:hsrp-failover}}

Also check that the virtual MAC moved with the role. A host's ARP entry for the gateway should show the same MAC address before and after the failure, because both routers answer with the virtual MAC. If the MAC changes, the hosts are not using the virtual IP.

### Watching the failure from a host

The most honest measurement is real traffic. Start a continuous ping from a host to an address beyond the gateway, run the test, and count how many replies are lost. Each ping is sent about once a second, so five missing replies in a row means roughly five seconds of interruption, which is your failover time. For a finer measurement, use a faster ping interval or a monitoring tool. Run the test more than once, because the first result can be unusually slow when the standby router has to build its ARP entries and the switches have to relearn the MAC address. Keep the numbers, so the next change to timers or tracking has something to be compared with. Looking only at `show` output tells you what the router thinks, not what a user experiences.

### Checking the return to normal

After the failed router returns, check the role. With preemption configured, the preferred router should take the role back, ideally after the preempt delay you set. If the design says it should stay where it is, confirm that it does. A router that does not behave as expected after recovery is the sort of thing you want to discover in a maintenance window, not during the next outage. Finally, put the configuration back as it was and write down what you did, the timings, and the results. The same record is useful when something fails for real, because you can compare the real outage with what you measured. A short written record is what turns the test into evidence: it shows the next engineer what was proven, and what was not.

### In practice

Start a continuous ping from PC1 to the server behind the routers. On Windows:

```powershell
ping 198.51.100.10 -t
```

On Linux, `ping` runs until you stop it:

```bash
ping 198.51.100.10
```

Record the starting state on both routers with `show standby brief` (or `show vrrp brief`). Then shut down the LAN interface on the active router, or reload it in a lab, and watch the ping. A few lost replies is normal. Then check the new state on the other router:

```text
R2# show standby brief
R2# show standby
```

On the host, confirm that the gateway address and its MAC address are the same as before. `arp -a` with the virtual IP prints the entry:

```powershell
arp -a 10.10.10.1
```

To test tracking, leave the LAN interface up and shut down the tracked uplink instead. The active role should move even though the LAN side still works. Then bring everything back, confirm the final state, and write the results down.

### Common mistakes

- Testing only by looking at `show` output, without sending real traffic.
- Running the test over a connection that depends on the router you are about to fail, so you lose access and cannot see the result. Use the console or a separate management path.
- Never testing the return to the original state. A router that does not preempt as expected is found out during the next outage.
- Failing to restore the original configuration after the test.

### Key ideas

- Test in a fixed order: starting state, one failure, takeover, restore, final state.
- Test the router failing, the LAN interface failing, and the uplink failing, which proves tracking.
- Measure failover time with a continuous ping, not only with `show` commands.
- The virtual MAC the hosts see must stay the same across the failover.
- Check the return to the preferred router, and restore the configuration afterward.

### Key terms

- **Failover**: the move of the active role from a failed router to another.
- **Failover time**: how long traffic is interrupted during failover.
- **Fallback**: the return of the active role to the preferred router after recovery.
- **Continuous ping**: a ping that runs until stopped, used to measure the interruption.
