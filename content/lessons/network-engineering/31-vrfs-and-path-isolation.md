# Module 31: VRFs and Path Isolation

Sometimes one router has to behave like several. A company may need guest traffic, the finance network, a building-control network and an acquired business all crossing the same hardware, with none of them able to reach the others by accident. VLANs separate traffic at layer 2. A **VRF** (virtual routing and forwarding instance) does the same job at layer 3: each VRF has its own routing table, so the same prefix can exist in two of them without conflict. This module covers VRF-lite and per-VRF routing tables, route leaking between VRFs, the management VRF, services that must be told which VRF to use, and troubleshooting a ping that uses the wrong table. Examples use Cisco IOS-style syntax with documentation and private addresses; the commands on other platforms differ, so check your vendor's documentation.

## Lesson 1: VRF-lite and per-VRF routing tables

A router normally has one routing table. A VRF gives it several, and every interface belongs to exactly one of them.

### Key ideas
- A **VRF** is a separate routing table plus the interfaces and routing protocol instances that use it. Traffic that enters an interface in one VRF is looked up only in that VRF's table.
- The ordinary table, the one you use without configuring VRFs, is the **global routing table**.
- Two VRFs can contain the same prefix, for example `10.20.0.0/16`, pointing to different places. They never see each other, so there is no conflict. This is why VRFs help when two networks use overlapping addresses.
- **VRF-lite** means VRFs without MPLS. It is the form used inside a campus or data center, where the router itself keeps the tables apart. Service providers combine VRFs with MPLS and BGP to carry many customers over one backbone; that is a separate topic.
- An interface must be placed in a VRF **before** you give it an IP address. Applying the VRF to an interface removes any address already configured on it.
- Each VRF needs its own route source. That can be connected routes, static routes or a routing protocol instance that runs inside the VRF (for example an OSPF process or a BGP address family bound to that VRF).
- A **route distinguisher** (RD) is required by some platforms when you define a VRF. It is a label that makes a prefix unique in a provider-style setup. In VRF-lite it often does no real work, but IOS requires it with the older `ip vrf` syntax.
- Routers connecting VRFs over a trunk usually use **subinterfaces** or separate physical links, one per VRF, so the separation continues from device to device.

### In practice
Create two VRFs on a router, one for headquarters and one for the acquired company, then place an interface in each:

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

Both interfaces use the same address because they are in different tables. Check each table separately:

```
R1# show ip route vrf HQ
R1# show ip route vrf ACQ
R1# show ip vrf interfaces
```

Add a static default route inside one VRF:

```
ip route vrf HQ 0.0.0.0 0.0.0.0 192.0.2.1
```

If a route does not appear in `show ip route` with no VRF named, check whether it is in a VRF instead. The global table never shows VRF routes.

### Common mistakes
- Putting the IP address on the interface first and then applying the VRF, which silently removes the address.
- Reading `show ip route` and concluding a route is missing when it exists in a VRF.
- Assuming two VRFs can talk to each other because they are on the same router. By default they cannot.
- Forgetting to run the routing protocol inside the VRF, so the neighbor never forms.
- Mixing VRF-lite with MPLS terms and expecting a route distinguisher to do work it does not do in VRF-lite.

### Key terms
- **VRF**: a separate routing table with its own interfaces on one router.
- **Global routing table**: the ordinary table that does not belong to any VRF.
- **VRF-lite**: VRFs used without MPLS.
- **Route distinguisher (RD)**: a value that makes a prefix unique across VRFs in provider-style designs.

## Lesson 2: Route leaking between VRFs

VRFs keep traffic apart by default. Sometimes you want a controlled exception: a shared service such as DNS, or a firewall that sits between two networks. Route leaking is how you make that exception.

### Key ideas
- **Route leaking** means copying a route from one routing table into another so that traffic can cross between them. It is always a deliberate choice, never a default.
- Leaks must be **two-way**. If VRF A can reach a server in VRF B but B has no route back to A, the packets arrive and the replies are lost.
- The simplest method is a **static route that names the other VRF**. A route in VRF A can point to a next hop or interface that lives in VRF B (the exact syntax is platform-specific):

```
ip route vrf ACQ 10.50.10.0 255.255.255.0 GigabitEthernet0/2 192.0.2.10 global
```

  Here the ACQ table sends traffic for `10.50.10.0/24` out an interface that belongs to the global table.
- A more scalable method on larger platforms is **route targets** with import and export: a VRF exports its routes with a tag and other VRFs import routes carrying that tag. This is common with MPLS VPN and EVPN designs.
- Leak the **smallest set** of prefixes that you need, not whole tables. Leaking a default route or a large summary gives the other VRF far more reach than you intended.
- When two VRFs have **overlapping addresses**, leaking the overlapping range is impossible without translating one side first (for example with NAT) or renumbering. A table cannot hold two different routes for one prefix.
- A common safe pattern is a **shared-services VRF** or a firewall between VRFs. The firewall applies policy that route leaking alone cannot, such as allowing only DNS and denying everything else.
- Document every leak. Each one weakens the isolation the VRFs were meant to provide.

### In practice
An acquired company in VRF ACQ needs to reach a shared DNS server at `192.0.2.53` that lives in the global table. Leak in both directions, with only that host:

```
! ACQ -> global: reach only the DNS server
ip route vrf ACQ 192.0.2.53 255.255.255.255 GigabitEthernet0/2 192.0.2.1 global
! global -> ACQ: return path for the ACQ client range
ip route 10.60.0.0 255.255.255.0 GigabitEthernet0/1 10.60.0.2
```

Test from inside the VRF, and confirm each table has the entry:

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

### Key terms
- **Route leaking**: deliberately copying routes between routing tables.
- **Route target**: a tag used by some platforms to control which VRFs import or export routes.
- **Shared-services VRF**: a VRF holding services, such as DNS, that several other VRFs may reach.
- **Return path**: the route that lets a reply travel back to the original sender.

## Lesson 3: Management VRF

Device management should not share a table with user traffic. A management VRF puts SSH, SNMP and other admin access in its own network, so a fault or an attack on the user side cannot cut you off from the device.

### Key ideas
- A **management VRF** is a VRF reserved for the traffic that manages the device: SSH, SNMP, syslog, NTP, TFTP or SCP transfers and AAA (authentication) servers.
- It separates the **control path** to the device from the **data path** it forwards. A routing change or a flood in the production table does not affect your management route.
- Many switches have a dedicated out-of-band management port that already sits in a built-in VRF (the exact name differs, such as `Mgmt-vrf`). Plain interfaces can be placed in a VRF you create for the same purpose.
- Some platforms support **management plane protection**-style features, such as limiting which interfaces accept SSH. Treat these as extra layers, not replacements for the VRF.
- Services on the device do not automatically use the management VRF. By default, outbound commands such as `ping`, `ssh` and `copy` look in the **global** table. You must name the VRF.
- Management addresses are sensitive. Allow only the admin network to reach them, and keep ACLs on the management interface.
- Out-of-band management often uses its own switch or a console server. Keep the management VRF reachable even when the production network is down; that is the whole point.

### In practice
Place the dedicated management interface in a VRF and set a default route inside it:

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

From the device, reach another host through that VRF:

```
R1# ping vrf MGMT 192.0.2.50
R1# ssh -l admin -vrf MGMT 192.0.2.50
R1# copy running-config tftp: vrf MGMT
```

Limit SSH to the management VRF with an access class on the VTY lines, and verify what is actually listening:

```
R1# show ip sockets
R1# show vrf
```

A typical ticket: "I can SSH to the router but `ping 192.0.2.50` fails." The ping used the global table. Add `vrf MGMT` to the command.

### Common mistakes
- Using `ping` without `vrf` and concluding the management network is down.
- Placing the management interface in a VRF and forgetting its default route.
- Letting management services listen on user-facing interfaces as well.
- Putting the only route to the AAA server in a VRF the device cannot use for authentication, which locks admins out.
- Reusing user-facing addressing in the management VRF, which makes later route leaking harder.

### Key terms
- **Management VRF**: a VRF reserved for device administration traffic.
- **Out-of-band management**: administration over a separate network that works even when production does not.
- **Control plane**: the part of a device that handles its own protocols and management.
- **Data plane**: the part of a device that forwards user traffic.

## Lesson 4: VRF-aware services such as DHCP relay, NTP and syslog

A router can be a client, a relay or a server for many services. Each one has to be told which VRF to use. If it is not told, it uses the global table, and nothing works.

### Key ideas
- A service running on a VRF interface does not automatically use that VRF for its own outbound packets. Each service has its own setting, usually the keyword `vrf`.
- **DHCP relay** forwards a client's broadcast request as a unicast to a DHCP server. On a VRF interface, the relay needs to know **which VRF the server is in**, and the server must also learn which subnet the request came from. The relay adds the gateway address (`giaddr`) to the request. When VRFs overlap, the DHCP server also needs extra information (such as option 82 or VRF-aware pools) to pick the correct pool.
- **NTP**, **syslog**, **SNMP**, **TACACS+/RADIUS**, **DNS** and **TFTP/SCP** each allow you to name a VRF for the traffic they originate.
- The **source interface** matters as well as the VRF. A server that has an ACL or a firewall rule for one address will drop traffic arriving from another. Set the source interface so the server sees a predictable address.
- A missing VRF keyword is the most common cause of "the service is configured but never works." The first test is always a ping with the same VRF.
- Not every feature on every platform is VRF-aware. Check the vendor's documentation before building a design that depends on it.
- Reuse the same design across devices: all use the management VRF for NTP and syslog, for example. That makes faults easy to find.

### In practice
Common VRF-aware settings on a Cisco IOS-style device (check syntax on your software version):

```
! DHCP relay on an ACQ interface, helper address in the global table
interface GigabitEthernet0/1
 vrf forwarding ACQ
 ip address 10.60.0.1 255.255.255.0
 ip helper-address global 192.0.2.67
!
! NTP, syslog and SNMP trap source through the MGMT VRF
ntp server vrf MGMT 192.0.2.123
logging host 192.0.2.99 vrf MGMT
logging source-interface GigabitEthernet0/0 vrf MGMT
snmp-server host 192.0.2.99 vrf MGMT version 2c EXAMPLE-COMMUNITY
```

Verify with the service's own status commands, using the VRF where needed:

```
R1# show ntp associations
R1# show logging | include host
R1# ping vrf MGMT 192.0.2.123
```

If NTP stays unsynchronized, test the path first with `ping vrf MGMT`, then check the NTP source address matches what the server allows.

### Common mistakes
- Adding `vrf` to a ping that works and forgetting to add it to the service itself.
- Pointing a relay at a DHCP server in a VRF that has no route to the relay's source address.
- Overlapping address ranges on different VRFs with one shared DHCP pool and no way to tell the clients apart.
- Not setting a source interface, so the server rejects traffic from an unexpected address.
- Assuming every feature is VRF-aware without checking the documentation.

### Key terms
- **DHCP relay**: forwarding a client's broadcast DHCP request to a server on another network.
- **giaddr**: the DHCP relay's gateway address, which tells the server which subnet the client is on.
- **Source interface**: the interface whose address a service uses as the source of its packets.
- **VRF-aware**: able to be told which VRF to use.

## Lesson 5: Troubleshoot a ping that uses the wrong table

The most common VRF fault is a test that looks in the wrong routing table. A device can be perfectly healthy and still fail a ping because the ping went to the wrong table.

### Key ideas
- A command with no VRF named uses the **global table**. A ping from a router in an engineer's SSH session to a host in a VRF fails until you add the VRF.
- Work out three things for every failed test: **which VRF** the source is in, **which VRF** the destination is in, and **which table** the command actually used.
- A good test sets both the VRF and the source: `ping vrf ACQ 10.60.0.50 source 10.60.0.1`. Without `source`, the router chooses an address, which may not be one the target can reply to.
- Common faults:
  - The interface is in the **wrong VRF**, or no VRF at all.
  - The route exists in a different VRF, or in the global table.
  - A **leak is one-way**, or missing entirely.
  - The **return route** is missing from the destination's table.
  - A firewall or ACL permits one direction only.
  - The command was run without `vrf`.
  - An overlapping prefix means the packet takes a local connected route to the wrong place.
- Check the route in **each table** on the path, not just the first one. A packet is looked up again on every router and on every VRF boundary.
- Hosts are not VRF-aware. A host just sees a default gateway. If a host can ping its gateway but not beyond, the fault is on the router or beyond it.
- Record what you find, with VRF names and prefixes, so the next engineer does not repeat the search.

### In practice
Follow the same order each time:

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

Example: a technician reports that the acquired office cannot reach the DNS server. `ping 192.0.2.53` from the router fails, but `ping vrf ACQ 192.0.2.53 source 10.60.0.1` also fails. The route to `192.0.2.53` is present in the ACQ table. `show ip route 10.60.0.0` in the global table is empty. The leak was built in one direction only, so replies are discarded. Add the return route and retest.

### Common mistakes
- Testing from the router with no `vrf` and treating the failure as a network fault.
- Troubleshooting for an hour in one table when the problem is in the other.
- Pinging without `source`, so the reply goes to an address with no route back.
- Fixing the symptom by leaking more routes, and weakening the isolation.
- Not writing down which VRFs and prefixes were involved.

### Key terms
- **Source address**: the address a ping or traceroute is sent from, which the reply must be able to reach.
- **Return route**: the route that carries the reply back to the sender.
- **Wrong table**: a test or service that looked in a different routing table from the one the traffic needs.
- **Overlapping prefix**: the same prefix present in two networks, which is safe only while they stay in separate VRFs.
