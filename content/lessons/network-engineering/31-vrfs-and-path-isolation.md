# Module 31: VRFs and Path Isolation

Sometimes one router has to behave like several. A company may need guest traffic, the finance network, a building-control network and an acquired business all crossing the same hardware, with none of them able to reach the others by accident. VLANs separate traffic at layer 2. A **VRF** (virtual routing and forwarding instance) does the same job at layer 3: each VRF has its own routing table, so the same prefix can exist in two of them without conflict. This module covers VRF-lite and per-VRF routing tables, route leaking between VRFs, the management VRF, services that must be told which VRF to use, and troubleshooting a ping that uses the wrong table. Examples use Cisco IOS-style syntax with documentation and private addresses; the commands on other platforms differ, so check your vendor's documentation.

## Lesson 1: VRF-lite and per-VRF routing tables

Northwind Logistics has just bought a smaller company, and the first week of the merger exposes a problem nobody planned for. Both companies numbered their offices from the same private block, `10.20.0.0/16`. A branch router now has to carry the old Northwind network and the acquired company's network, and both contain a subnet `10.20.1.0/24`. A normal router cannot do this: it has one routing table, and one table can hold only one route to `10.20.1.0/24`. By the end of this lesson you should be able to explain how a VRF solves that, create VRFs on a router, put interfaces into them and look at each table.

### One router, several routing tables

A router normally keeps a single **routing table**, the list of prefixes it consults to decide where each packet goes next. When you have not configured any VRFs, that is the only table, and it is called the **global routing table**.

A **VRF** is an additional, completely separate routing table, together with the interfaces and routing-protocol instances that belong to it. Every interface on the router belongs to exactly one table. When a packet arrives on an interface, the router does not search all its tables: it searches only the table of the VRF that interface belongs to. A packet arriving on an interface in the VRF called ACQ is looked up in the ACQ table and nowhere else, and it leaves through an interface of that same VRF.

Because the tables never see each other, two of them can contain the same prefix pointing to different places, with no conflict. That is exactly Northwind's problem solved: `10.20.1.0/24` can be a Northwind office in one table and an acquired-company office in another. It is the layer 3 equivalent of what a VLAN does at layer 2, where the same MAC address can appear in two VLANs without clashing.

### VRF-lite and provider-style VRFs

Service providers use VRFs on a much larger scale. They combine them with MPLS and BGP so that hundreds of customers share one backbone, and a customer's routes travel between cities inside a tunnel. That setup needs **route distinguishers** and **route targets**. A route distinguisher (RD) is a label added to each prefix, so that two customers' identical `10.20.1.0/24` routes remain different inside the provider's BGP. A route target is a tag that controls which VRFs import or export a route.

Inside a company you rarely need that. **VRF-lite** means VRFs used without MPLS: the router itself keeps the tables apart, and you connect VRFs to the rest of the network over separate links or VLAN subinterfaces. Cisco documents VRF-lite as extending limited provider-edge functionality to a customer-edge device, so that the device keeps separate VRF tables, and its VRF documentation states that overlapping IP addresses are allowed in different VRFs. Route distinguishers and route targets still exist in the configuration syntax of some platforms, but in VRF-lite they rarely do real work, so you can usually ignore them until you meet MPLS.

### Building a VRF step by step

On IOS and IOS XE, the current syntax is `vrf definition`. Creating the VRFs for Northwind is the first step; the second is putting interfaces into them:

1. Define the VRF and enable the IPv4 address family inside it.
2. Enter the interface and apply the VRF with `vrf forwarding`.
3. Only then give the interface its IP address.

The order in step 2 and 3 matters. Applying a VRF to an interface removes any IP address already configured on it, because the address belonged to the global table and is not valid in the new one. The router prints a notice that the interface's IPv4 address was removed, and you must configure the address again. So always apply the VRF first.

### Giving each VRF its routes

An empty VRF knows only its connected networks. To reach anything else, it needs a route source of its own: static routes entered with the VRF's name, or a routing protocol instance that runs inside the VRF, such as an OSPF process or a BGP address family tied to that VRF. A routing protocol that is running in the global table does not automatically work in a VRF, and a neighbor will not form until the protocol is told which VRF to use.

To keep the separation going from one device to the next, the link between devices must also be separate. You either use one physical link per VRF, or one trunk with a subinterface for each VRF, each tagged with its own VLAN and placed in its own table. Hosts do not know any of this. A host sees only its default gateway, and which VRF that gateway interface belongs to is the router's concern.

### In practice

Create two VRFs on the branch router, one for the Northwind network (HQ) and one for the acquired company (ACQ), then place an interface in each. Both interfaces use the same address, which works because they sit in different tables:

```
vrf definition HQ
 address-family ipv4
 exit-address-family
!
vrf definition ACQ
 address-family ipv4
 exit-address-family
!
interface GigabitEthernet0/0
 vrf forwarding HQ
 ip address 10.20.1.1 255.255.255.0
!
interface GigabitEthernet0/1
 vrf forwarding ACQ
 ip address 10.20.1.1 255.255.255.0
```

Check each table separately, and list which interfaces belong to which VRF:

```
R1# show ip route vrf HQ
R1# show ip route vrf ACQ
R1# show ip vrf interfaces
```

Add a static default route inside one VRF only:

```
ip route vrf HQ 0.0.0.0 0.0.0.0 192.0.2.1
```

If a route does not appear in plain `show ip route`, check whether it is in a VRF instead. The global table never shows VRF routes.

### Common mistakes

- Putting the IP address on the interface first and then applying the VRF, which silently removes the address.
- Reading `show ip route` and concluding a route is missing when it exists in a VRF.
- Assuming two VRFs can talk to each other because they are on the same router. By default they cannot.
- Forgetting to run the routing protocol inside the VRF, so the neighbor never forms.
- Mixing VRF-lite with MPLS terms and expecting a route distinguisher to do work it does not do in VRF-lite.

### Key ideas

- A VRF is a separate routing table plus the interfaces and routing-protocol instances that use it. A packet is looked up only in the table of the interface it arrived on.
- The ordinary table is the global routing table.
- Two VRFs can hold the same prefix without conflict, which is why VRFs solve overlapping addresses.
- VRF-lite is VRFs without MPLS, with separate links or subinterfaces keeping the separation between devices.
- Apply the VRF to an interface before giving it an address, and give each VRF its own route source.

### Key terms

- **VRF**: a separate routing table with its own interfaces on one router.
- **Global routing table**: the ordinary table that does not belong to any VRF.
- **VRF-lite**: VRFs used without MPLS.
- **Route distinguisher (RD)**: a value that makes a prefix unique across VRFs in provider-style designs.

## Lesson 2: Route leaking between VRFs

The acquired company's staff now sit in their own VRF, isolated from Northwind's network, which is exactly what was wanted. On Monday, though, someone notices they cannot resolve names, because the DNS servers are on the Northwind side. VRFs keep traffic apart by default, and sometimes you need a controlled exception: a shared service such as DNS, or a firewall that sits between two networks. Route leaking is how you make that exception. By the end of this lesson you should be able to explain what a leak is, build a safe one in both directions, and say when not to leak.

### What route leaking means

**Route leaking** means copying a route from one routing table into another, so that traffic can cross between them. Without it, the ACQ table has no entry for a DNS server in the global table, so a packet to that server is simply dropped: the ACQ table has no matching route and no default. With a leak, the ACQ table gets one extra entry that points toward the server.

Leaking is always a deliberate choice, never a default. Every leak is a hole in the isolation that the VRFs were meant to provide, which is why this lesson spends as much time on restraint as on technique.

### Leaks must work in both directions

A packet needs a route to get there and the reply needs a route to get back. If the ACQ table can reach the DNS server but the global table has no route to the ACQ clients, the query arrives, the server answers, and the reply is discarded by the router. From the client's side this looks like a server that never responds, and from the router's side everything looks configured.

So whenever you build a leak, build both halves and test both. This is the most common mistake in the whole topic.

### Leaking with static routes

The simplest method is a **static route that names the other VRF**. A route in one VRF is allowed to point at a next hop or an interface that lives in a different table. On Cisco IOS the `global` keyword at the end of a VRF static route says the next hop is in the global table:

```
ip route vrf ACQ 10.50.10.0 255.255.255.0 GigabitEthernet0/2 192.0.2.10 global
```

Here the ACQ table sends traffic for `10.50.10.0/24` out an interface that belongs to the global table. The exact syntax is platform-specific, so check your vendor's documentation for the version you run.

Follow one packet through the example in the Practice section below. A client at `10.60.0.50` in ACQ asks the DNS server at `192.0.2.53` for a name. The packet arrives on an ACQ interface, so the router searches the ACQ table and finds the host route that was leaked; that route points out an interface in the global table, so the packet leaves toward the server. The server's reply returns to the router on a global-table interface, so the router now searches the global table, where it must find a route to `10.60.0.0/24` that points back into the ACQ interface. Each direction is a separate lookup in a different table, which is why each needs its own entry.

### Leaking with route targets

Static leaks are simple and also manual: each one is typed by hand and can drift out of date. On larger platforms the scalable method uses **route targets**. A VRF exports its routes with a tag, and other VRFs import the routes that carry the tag they want. Nobody lists individual prefixes; the tags decide. This is the same machinery that MPLS VPNs and EVPN designs use, which makes it worth recognizing even if you only meet it on larger platforms.

### Keeping leaks small and safe

Leak the **smallest set** of prefixes that you need. Leaking a default route or a large summary gives the other VRF far more reach than you intended, and a single host route to the DNS server gives it exactly one thing.

Overlapping addresses limit what you can do. When two VRFs both use `10.20.1.0/24`, you cannot leak that range, because a table can hold only one route for one prefix. You must first translate one side, for example with NAT, or renumber it.

Translating is worth a moment of thought, because it is not a clean fix: the translated side now appears under different addresses, so logs and firewall rules on the far side show addresses that the original users do not have. Renumbering is more work now and much less confusing later.

Routes also say nothing about what is allowed: a leak lets packets cross, but it cannot say "DNS only". A common safe design is a **shared-services VRF**, or a firewall between VRFs, so that policy is applied to what crosses. Finally, document every leak. Each one is an exception somebody must remember when they review the design, or when the service it supports is retired.

### In practice

The acquired company in VRF ACQ needs to reach a shared DNS server at `192.0.2.53` that lives in the global table. Leak in both directions, with only that host:

```
! ACQ -> global: reach only the DNS server
ip route vrf ACQ 192.0.2.53 255.255.255.255 GigabitEthernet0/2 192.0.2.1 global
! global -> ACQ: return path for the ACQ client range
ip route 10.60.0.0 255.255.255.0 GigabitEthernet0/1 10.60.0.2
```

Test from inside the VRF, and confirm each table has its entry:

```
R1# ping vrf ACQ 192.0.2.53 source 10.60.0.1
R1# show ip route vrf ACQ 192.0.2.53
R1# show ip route 10.60.0.0
```

If the ping fails, check both directions before changing anything: is there a route to the target in the source VRF, and is there a route back to the source in the target's table?

### Common mistakes

- Building a one-way leak and then wondering why replies never arrive.
- Leaking a default route or a wide prefix when one host route would do.
- Trying to leak between VRFs that use the same prefix without translating one side first.
- Skipping a firewall where policy is needed, and relying on routes alone for security.
- Leaving an old leak in place after the service it supported was retired.

### Key ideas

- Route leaking copies routes between tables so traffic can cross. It is always deliberate.
- A leak must work both ways, or replies are lost.
- Static routes that name the other VRF are the simplest method; route targets with import and export scale better.
- Leak the smallest set of prefixes, never leak overlapping ranges without translating, and use a firewall where policy is needed.
- Document every leak.

### Key terms

- **Route leaking**: deliberately copying routes between routing tables.
- **Route target**: a tag used by some platforms to control which VRFs import or export routes.
- **Shared-services VRF**: a VRF holding services, such as DNS, that several other VRFs may reach.
- **Return path**: the route that lets a reply travel back to the original sender.

## Lesson 3: Management VRF

Imagine the branch router at Northwind is under a flood of unwanted traffic from a misbehaving device in the guest network. The router's routing table churns and its links are busy. You try to log in to fix it, and your SSH session shares the same congested network, so you cannot. Device management should not share a table with user traffic. A management VRF puts SSH, SNMP and other administration traffic in its own network, so a fault on the user side cannot cut you off from the device. By the end of this lesson you should be able to explain what belongs in the management VRF, configure one, and understand why commands fail when you forget to name it.

### Separating the control path from the data path

A router does two jobs. The **data plane** forwards the users' packets. The **control plane** is the part that talks to people and to other devices about the router itself: the SSH login, the SNMP polling, the syslog messages it sends out, and the routing protocols it speaks. In a normal setup both jobs use the same network and the same routing table, so a problem with one can break the other.

A **management VRF** is a VRF set aside for the traffic that manages the device: SSH, SNMP, syslog, NTP, file transfers with TFTP or SCP, and the AAA (authentication, authorization and accounting) servers that check your login. A routing change or a flood in the production table does not affect the management table, and the reverse is also true: an attack on the management network cannot easily reach user traffic.

### Where the management interface lives

Many switches and some routers have a dedicated management port, separate from the forwarding ports, which is already placed in a built-in VRF. The name varies by platform; on many switches it is `Mgmt-vrf`. On a platform without that, you create a VRF yourself and place an ordinary interface in it, as you did in lesson 1. Either way, the idea is the same: this interface connects to an **out-of-band** network, a separate network built just to reach devices. Because it is separate, it still works when the production network is down, which is exactly when you need it.

The management VRF needs its own route source, just like any other VRF. Think of Northwind's branch: the management port connects to a small switch that links every device's management port to a jump host in the head office. The VRF has one default route toward that switch's gateway, and nothing else, so the table stays tiny and easy to check. If the production WAN is down, that switch still reaches the head office over a separate connection, so you can still log in and repair it. It usually has one default route toward the management network's gateway, and nothing else.

### Why commands fail without the VRF name

This is the part that surprises most people. Moving an interface into a VRF does not make the router's own services use it. When you type `ping` or `ssh` or `copy` on the router, the command looks up its destination in the **global** table unless you tell it otherwise. A ping to a management host without `vrf MGMT` goes out through the global table, finds no route, and fails, even though the management network is perfectly healthy.

That is why a typical ticket reads: "I can SSH to the router, but `ping 192.0.2.50` fails." The ping used the global table. The fix is to add the VRF to the command, which is a test mistake and not a network fault. The same applies to every service the router starts itself, which lesson 4 covers.

### Securing management access

A management network is valuable, so treat it as sensitive. Allow only the administrators' network to reach management addresses, apply access lists on the management interface and the VTY lines (the virtual terminals that SSH logs in to), and do not let management services listen on user-facing interfaces as well. Some platforms offer features that restrict which interfaces accept SSH or SNMP. These are extra layers, not replacements for the VRF.

Plan for the access lists to apply to the right traffic. On IOS, an `access-class` on the VTY lines assumes that connections arrive only through the global table. Cisco's documentation shows that a Telnet attempt arriving through a VRF interface is refused unless the command ends in `vrf-also`, as in `access-class 8 in vrf-also`. Newer releases also offer a per-VRF form of the command, so check your platform's documentation for the exact behavior, because it is easy to believe a login is restricted when it is not.

Two traps are worth knowing. If the only route to your AAA server lives in a VRF that the device does not use for authentication, nobody can log in, including you. And reusing user-network addresses in the management VRF makes later route leaking harder, so give management its own range.

### In practice

Place the management interface in a VRF and give that VRF a default route:

```
vrf definition MGMT
 address-family ipv4
 exit-address-family
!
interface GigabitEthernet0/0
 vrf forwarding MGMT
 ip address 192.0.2.10 255.255.255.0
 no shutdown
!
ip route vrf MGMT 0.0.0.0 0.0.0.0 192.0.2.1
```

From the device, reach another host through that VRF by naming it in the command:

```
R1# ping vrf MGMT 192.0.2.50
R1# ssh -l admin -vrf MGMT 192.0.2.50
```

To see what the router is actually listening on and which VRFs exist:

```
R1# show ip sockets
R1# show vrf
```

### Common mistakes

- Using `ping` without `vrf` and concluding the management network is down.
- Placing the management interface in a VRF and forgetting its default route.
- Letting management services listen on user-facing interfaces as well.
- Putting the only route to the AAA server in a VRF the device cannot use for authentication, which locks admins out.
- Reusing user-facing addressing in the management VRF, which makes later route leaking harder.

### Key ideas

- A management VRF keeps administration traffic, such as SSH, SNMP, syslog, NTP, file transfers and AAA, in its own table, separate from user traffic.
- It separates the control path to the device from the data path it forwards, and it should stay reachable when production is down.
- Commands and services on the router use the global table unless you name the VRF.
- Management addresses are sensitive: restrict who can reach them.

### Key terms

- **Management VRF**: a VRF reserved for device administration traffic.
- **Out-of-band management**: administration over a separate network that works even when production does not.
- **Control plane**: the part of a device that handles its own protocols and management.
- **Data plane**: the part of a device that forwards user traffic.

## Lesson 4: VRF-aware services such as DHCP relay, NTP and syslog

Northwind's branch router is not only a router. It asks a time server for the time, sends log messages to a logging server, reports to a monitoring system, and passes DHCP requests from the acquired company's offices to a DHCP server. Each of these is a service the router runs, and each one has to be told which VRF to use. If it is not told, it uses the global table, and the service silently fails. By the end of this lesson you should be able to explain why a service ignores the VRF of the interface it runs on, configure common services to use a VRF, and test them in the right order.

### A service chooses its own table

Lesson 3 showed that the `ping` command uses the global table by default. The same is true of services the router starts on its own. A service sending packets from the router does not inherit the VRF of any interface. Each one has its own setting, usually the keyword `vrf` on its configuration line. A service that has no such setting uses the global table, and a service that was never built to use VRFs cannot be told to at all.

That last point matters for design. Not every feature on every platform is **VRF-aware**, meaning able to be told which VRF to use. Check your vendor's documentation before you build a design that depends on a service working inside a VRF.

### DHCP relay across VRFs

Hosts that need an address send a broadcast request, and a broadcast does not cross a router. A **DHCP relay** solves this: the router receives the broadcast on the client's interface and forwards it as a unicast to a DHCP server on another network. In the configuration, the address of that server is called the helper address.

In a VRF setup, two extra questions arise. First, in which table does the server live? On a VRF interface, the relay must be told which VRF to use for reaching it, or `global` if the server is in the global table. Second, how does the server know which subnet the request came from? The relay adds its own gateway address, `giaddr`, to the request, and the server uses it to choose the matching pool of addresses. When VRFs overlap, `giaddr` alone may be ambiguous, because two VRFs can have the same gateway address. The server then needs extra information, such as relay information (option 82) or a VRF-aware address pool, to tell the two apart. If you cannot provide that, give each VRF distinct client ranges.

Walk through one request to see how the pieces fit. A laptop in the acquired office sends a broadcast. The router receives it on the ACQ interface, fills in `giaddr` with that interface's address, and sends it as a unicast to the server, using the table named in the helper address. The server picks the pool whose subnet contains `giaddr`, offers an address, and replies to `giaddr`. The reply must find its way back to that interface, so the server side needs a route to the relay's address, which is the leak lesson 2 described.

### NTP, syslog, SNMP, AAA and DNS

The other services follow a simple pattern: each lets you name the VRF used for the traffic it originates. **NTP** synchronizes the router's clock from a time server. **Syslog** sends log messages to a logging host. **SNMP** traps report events to a monitoring system. **TACACS+** and **RADIUS** check administrator logins and permissions. DNS resolves names, and TFTP and SCP move files. Each has its own `vrf` option, in a slightly different place on each command line.

The reason this matters is that the faults are quiet. A service pointed at the wrong table does not print an error that says so. NTP simply never synchronizes, or the logging server stays empty, and the configuration looks right when you read it. The first test is always a ping with the same VRF, because it separates a path problem from a service problem.

Choose one design and repeat it on every device, for example sending NTP, syslog and SNMP through the management VRF everywhere. When every router follows the same pattern, a fault is easy to find, and the next engineer is not surprised.

### The source interface

A VRF is not the only setting a service needs. Servers often accept traffic only from known addresses, through an access list or a firewall rule. If the router sends its logs from whichever interface address it picks, the server sees an unexpected address and drops them. Set the **source interface**, the interface whose address the service uses as its source, so the server sees one predictable address. For services in the management VRF, that is normally the management interface.

### In practice

Typical VRF-aware settings on a Cisco IOS-style device (check the syntax for your software version):

```
! DHCP relay on an ACQ interface, helper address in the global table
interface GigabitEthernet0/1
 vrf forwarding ACQ
 ip address 10.60.0.1 255.255.255.0
 ip helper-address global 192.0.2.67
!
! NTP, syslog and SNMP traps through the MGMT VRF
ntp server vrf MGMT 192.0.2.123
logging host 192.0.2.99 vrf MGMT
logging source-interface GigabitEthernet0/0 vrf MGMT
snmp-server host 192.0.2.99 vrf MGMT version 2c EXAMPLE-COMMUNITY
```

Test the path first with the same VRF, then check the service's own status:

```
R1# ping vrf MGMT 192.0.2.123
R1# show ntp associations
R1# show logging | include host
```

If NTP stays unsynchronized, a successful `ping vrf MGMT` proves the path, so check next that the NTP source address is one the server allows.

### Common mistakes

- Adding `vrf` to a ping that works and forgetting to add it to the service itself.
- Pointing a relay at a DHCP server in a VRF that has no route to the relay's source address.
- Overlapping address ranges on different VRFs with one shared DHCP pool and no way to tell the clients apart.
- Not setting a source interface, so the server rejects traffic from an unexpected address.
- Assuming every feature is VRF-aware without checking the documentation.

### Key ideas

- A service does not inherit the VRF of an interface. Each service has its own VRF setting, and without it the service uses the global table.
- A DHCP relay needs to know which VRF the server is in, and the server uses `giaddr` and sometimes option 82 to pick the right pool.
- NTP, syslog, SNMP, AAA, DNS and file transfers each allow a VRF to be named.
- Set the source interface so servers see a predictable address.
- Test with a ping in the same VRF first, and check VRF support in the documentation.

### Key terms

- **DHCP relay**: forwarding a client's broadcast DHCP request to a server on another network.
- **giaddr**: the DHCP relay's gateway address, which tells the server which subnet the client is on.
- **Source interface**: the interface whose address a service uses as the source of its packets.
- **VRF-aware**: able to be told which VRF to use.

## Lesson 5: Troubleshoot a ping that uses the wrong table

The most common VRF fault is not a fault in the network at all, but a test that looks in the wrong routing table. A device can be perfectly healthy and still fail a ping because the ping went to the wrong table. This lesson gives you a fixed order of questions that finds the real problem quickly. By the end you should be able to work out which table a command used, interpret the result, and trace a failed connection across a leak.

### Three questions for every failed test

A command with no VRF named uses the **global table**. A ping typed on the router to a host inside a VRF fails until you add the VRF, however healthy that host is. So before changing anything, answer three questions. Which VRF is the **source** in? Which VRF is the **destination** in? And which table did the command **actually use**? If the third answer does not match the first, you tested the wrong table, and nothing needs fixing.

A good test names both the VRF and the source address: `ping vrf ACQ 10.60.0.50 source 10.60.0.1`. Without `source`, the router picks an address of its own, which may not be one the target can reply to.

### Checking the route in each table

A packet is looked up again on every router and at every VRF boundary, so one table is never the whole story. Check the route to the destination in the source table, and the route back to the source in the destination's table. A router with a perfectly good forward route but no return route looks, from the outside, exactly like one that has no route at all.

Hosts are not VRF-aware. A host sees a default gateway and nothing else. If a host can ping its gateway but not beyond it, the fault is on the router or further along, not on the host.

### The usual suspects

A short list explains most failures. Most come from the lesson on leaks and from the interface setup in lesson 1, so the list also works as a review. A wrong VRF on an interface is the quietest: the interface is up, the address is right, and `show ip vrf interfaces` shows it belongs to a different table than you assumed, so every route you check is in the wrong place. A route can exist in the right place but under the wrong name, for example added to the global table when it was meant for ACQ. One-way leaks and missing return routes fail the same way, with traffic going out and never coming back, so read the output of `traceroute` carefully: where the replies stop tells you which direction is broken. A firewall that permits only one direction behaves like a one-way leak, and an overlapping prefix is the most confusing, because the packet finds a valid local route and arrives somewhere real, just not where you meant.

- The interface is in the **wrong VRF**, or in none.
- The route exists, but in a different VRF or in the global table.
- A **leak is one-way**, or missing entirely.
- The **return route** is missing from the destination's table.
- A firewall or ACL permits one direction only.
- The command was run without `vrf`.
- An **overlapping prefix** makes the packet take a local connected route to the wrong place.

### A worked case

A technician reports that the acquired office cannot reach the DNS server at `192.0.2.53`. Start with the tests that tell you the most:

```
R1# ping 192.0.2.53
R1# ping vrf ACQ 192.0.2.53 source 10.60.0.1
R1# show ip route vrf ACQ 192.0.2.53
R1# show ip route 10.60.0.0
```

The first ping, with no VRF, works or fails for reasons unrelated to the acquired office, so it is not evidence. The second uses the right table and the right source, and it fails. The route to `192.0.2.53` is present in the ACQ table, so the forward path exists. But `show ip route 10.60.0.0` in the global table is empty: nothing tells the router how to send a reply back to the ACQ client range. The leak was built in one direction only, so queries arrive and replies are discarded. The fix is to add the return route and retest.

### Fixing it without weakening the isolation

Once you know which table is missing which route, the fix is usually one line, and the temptation is to make it bigger. Adding a default route or a wide prefix to the ACQ table would make the ping work, and it would also quietly give the acquired company a path to everything the global table reaches. Add exactly the missing entry, the host route or the return route, and then repeat the same test that failed. If it passes, check the opposite direction too, and confirm that something that should stay blocked, such as a ping from ACQ to an HQ server, still fails. A test that proves the isolation held is as useful as a test that proves the service works.

### In practice

Follow the same order each time, so you never skip a step:

```
R1# show vrf
R1# show ip vrf interfaces
R1# show ip route vrf ACQ 10.60.0.50
R1# ping vrf ACQ 10.60.0.50 source 10.60.0.1
R1# traceroute vrf ACQ 10.60.0.50
R1# show ip route vrf HQ 10.60.0.1
```

Read the results this way:

```text
Ping without vrf fails, ping with vrf works  -> you tested the wrong table
Route missing in the source VRF              -> add it or fix the leak
Route present, reply never arrives           -> check the return route and any firewall
Right route, wrong next hop                  -> overlapping prefix or wrong VRF on the interface
Works from the router, fails from a host     -> host gateway, ACL, or the source address
```

Write down the VRF names and prefixes involved when you finish, so the next engineer does not repeat your search.

### Common mistakes

- Testing from the router with no `vrf` and treating the failure as a network fault.
- Troubleshooting for an hour in one table when the problem is in the other.
- Pinging without `source`, so the reply goes to an address with no route back.
- Fixing the symptom by leaking more routes, and weakening the isolation.
- Not writing down which VRFs and prefixes were involved.

### Key ideas

- A command with no VRF named uses the global table.
- For each failure, identify the source VRF, the destination VRF and the table the command used.
- Test with `ping vrf <name> <target> source <address>`.
- Check the forward route and the return route in every table on the path.
- The usual faults are wrong VRF on an interface, a missing or one-way leak, a missing return route, a one-way firewall rule, and overlapping prefixes.
- Do not weaken isolation by leaking more routes to fix a symptom.

### Key terms

- **Source address**: the address a ping or traceroute is sent from, which the reply must be able to reach.
- **Return route**: the route that carries the reply back to the sender.
- **Wrong table**: a test or service that looked in a different routing table from the one the traffic needs.
- **Overlapping prefix**: the same prefix present in two networks, which is safe only while they stay in separate VRFs.
