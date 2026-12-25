# Module 16: Windows Networking

## Lesson 1: TCP/IP and the OSI model in practice

When a user says "the network is down", they might mean a loose cable, a wrong address, a blocked port, a broken name lookup or a crashed application. All of these feel the same to the person at the keyboard. Your job is to work out which one it is, and to do that quickly. The tool for this is a mental map: a model of how network communication is built in layers, so you can test one layer at a time and know what a failure there means. This lesson explains the two standard models, shows what each layer looks like on a Windows machine, and gives you a bottom-up routine for finding the fault. By the end you will be able to test a connection layer by layer with PowerShell commands.

The running example for this module is a small office moving to the new network `10.20.30.0/24`. The file server `HQ-FS01` will have the address `10.20.30.20`, and a user's laptop cannot open its shares.

### Why networks are built in layers

Sending a file from a laptop to a server involves many separate jobs. Electrical or radio signals must cross a cable or the air. Data must be addressed so it reaches the right machine, perhaps across several networks. It must arrive complete and in order, and the receiving program must understand it. If one design had to handle all of this, changing any detail would break everything. Instead, networks split the work into **layers**. Each layer does one job and relies on the layer below it, without caring how that layer does its work. A web browser does not need to know whether the cable is copper or the connection is Wi-Fi, and a network engineer can replace a switch without anyone rewriting an application. That separation is also why a fault can be searched for one layer at a time.

Two models describe the layers. The **OSI model** has seven: Physical, Data Link, Network, Transport, Session, Presentation and Application. The **TCP/IP model**, which matches the protocols actually used on the Internet, has four: Link, Internet, Transport and Application. They line up like this:

| TCP/IP layer | OSI layers | What lives there on a Windows machine |
| --- | --- | --- |
| Link | 1 and 2 | The network adapter, its driver, its MAC address, the cable or Wi-Fi |
| Internet | 3 | IP address, subnet mask, default gateway, routes |
| Transport | 4 | TCP and UDP, and port numbers |
| Application | 5 to 7 | DNS, HTTP, SMB file sharing, RDP, the programs themselves |

Administrators use both vocabularies. "A layer 3 problem" means an IP addressing or routing problem; "a layer 2 problem" means the link.

### How data travels down the stack

When a program sends data, each layer wraps it with its own header, which carries the information that layer needs. This wrapping is called **encapsulation**. The application hands data to the transport layer, which adds a header with port numbers and produces a **segment** (TCP) or **datagram** (UDP). The Internet layer wraps that in an IP **packet** with source and destination addresses. The link layer wraps the packet in a **frame**, which is what actually goes on the wire. The receiving machine unwraps the layers in reverse order. When you capture traffic later in your career, each layer's header will be visible, and you will know what to look for.

### Ports and protocols

A **protocol** is an agreed set of rules for a conversation, such as DNS for name lookups or SMB for file sharing. An IP address finds the machine, but one machine runs many services, so the transport layer uses a **port**: a number from 0 to 65535 that selects the service. The common ones to know are 53 for DNS, 80 for HTTP, 443 for HTTPS, 445 for SMB file sharing and 3389 for Remote Desktop. When our laptop opens `\\HQ-FS01\Finance`, it connects to port 445 on `10.20.30.20`, and if a firewall blocks that port, the file server can be perfectly healthy while the share is unreachable.

### The bottom-up routine

Because each layer depends on the one beneath, test from the bottom and stop at the first failure. Anything you test above a broken layer is meaningless, since it cannot work. In order, ask:

1. Is the adapter connected and working?
2. Does it have a valid address and gateway?
3. Can it reach the gateway, then a remote address?
4. Can it resolve names?
5. Does the service on the remote machine answer on its port?

Windows has a command for each step, shown below. If a step fails, fix that layer before moving up. A machine with no address cannot reach the gateway, and a machine that cannot reach the gateway cannot reach DNS, so a single failure low in the stack can explain a whole list of symptoms above it. The habit saves hours: people who start with "the share is down" and begin changing permissions often find the cause was a cable.

### In practice
- Link layer: is the adapter up?

```powershell
Get-NetAdapter | Select-Object Name, Status, LinkSpeed, MacAddress
```

A `Status` of `Up` and a sensible `LinkSpeed` such as 1 Gbps mean the link is healthy. `Disconnected` means a cable or switch problem, and a very low speed can mean a poor cable.
- Internet layer: address, gateway and DNS in one view.

```powershell
Get-NetIPConfiguration
```

- Transport layer: does the remote port answer?

```powershell
Test-NetConnection -ComputerName 10.20.30.20 -Port 445
```

`TcpTestSucceeded : True` means the port accepted a TCP connection. `False` while a ping works usually means a firewall rule or a stopped service on the server.
- Which ports is this server listening on, and which process owns each?

```powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
```

- Application layer: `Resolve-DnsName hq-fs01` tests the name lookup.

### Common mistakes
- Starting at the application ("the share is down") and never checking the adapter or the address.
- Treating a failed ping as proof that a host is down. Windows Firewall blocks inbound ping (ICMP echo) by default on many profiles.
- Mixing up the models. Use OSI layer numbers only when you mean a specific layer, and remember that real protocols do not always fit neatly.
- Testing one layer and stopping there, then missing the real fault above or below it.

### Key ideas
- Networks are built in layers, each doing one job on top of the layer below.
- The OSI model has seven layers and the TCP/IP model four; both are used to say where a problem is.
- Data is encapsulated on the way down: data, segment or datagram, packet, frame.
- A port number selects a service on a host: 53 DNS, 80 HTTP, 443 HTTPS, 445 SMB, 3389 RDP.
- Troubleshoot from the bottom: adapter, address, gateway, remote address, name, service port.

### Key terms
- **OSI model**: a seven-layer reference model for describing network functions.
- **TCP/IP model**: the four-layer model that matches how the Internet protocols are built.
- **Encapsulation**: wrapping data in a header at each layer as it moves down the stack.
- **Packet**: a unit of data at the IP layer.
- **Protocol**: an agreed set of rules for communication.
- **Port**: a number that identifies a service on a host.

## Lesson 2: IPv4 addressing and subnetting

Before a computer can send anything across a network, it needs an address, the same way a letter needs one. An office with fifty devices needs a plan for those addresses, so that servers, printers and laptops are easy to find and nothing collides. This lesson explains what an IPv4 address is, how the subnet mask divides it into network and host, how to count the addresses in a subnet, and how to build an address plan like the one our new office needs. By the end you will be able to take a block such as `10.20.30.0/24`, work out its range, and divide it sensibly.

### What an IPv4 address is

An **IPv4 address** is a 32-bit number. People write it as four decimal numbers separated by dots, such as `10.20.30.20`. Each of the four numbers represents eight bits and is called an **octet**, so each ranges from 0 to 255. Computers see only the 32 bits, and the dotted form is for our convenience.

Every address has two parts. The first part identifies the **network**, the group of devices that can talk to each other directly. The second part identifies the **host**, one device within that network. It is like a street name and a house number. The **subnet mask** tells you where the split falls.

### Masks and prefix length

The mask `255.255.255.0` means: the first three octets, 24 bits, are the network, and the last octet, 8 bits, is the host. A shorter way to write it is **CIDR notation**, which gives the number of network bits after a slash: `10.20.30.0/24`. Other common masks are `255.255.255.128`, written `/25`, and `255.255.255.252`, written `/30`.

All devices in one subnet share the same network bits. For `10.20.30.0/24`, that is `10.20.30`. The laptop at `10.20.30.55` and the server at `10.20.30.20` are in the same subnet, so they can reach each other directly. A device at `10.20.31.5` is in a different subnet, so traffic to it must go through a router, which Lesson 4 covers.

### Counting addresses

If a subnet has *h* host bits, it contains 2^h addresses. But two of them are reserved. The address with every host bit set to 0 is the **network address**, which names the subnet itself. The address with every host bit set to 1 is the **broadcast address**, which reaches every host in the subnet at once. Neither can be given to a device. So the number of usable hosts is 2^h − 2.

| Prefix | Host bits | Usable hosts |
| --- | --- | --- |
| /24 | 8 | 254 |
| /25 | 7 | 126 |
| /26 | 6 | 62 |
| /30 | 2 | 2 |

For our network, `10.20.30.0/24`: the network address is `10.20.30.0`, the usable range is `10.20.30.1` to `10.20.30.254`, and the broadcast address is `10.20.30.255`.

### Finding the subnet of a host

Take a host at `10.20.30.130/25`. A `/25` borrows one bit from the last octet, so it splits the 256 addresses into two halves of 128: `.0` to `.127` and `.128` to `.255`. Address `.130` falls in the second half, so the subnet is `10.20.30.128/25`, the usable range is `.129` to `.254`, and the broadcast is `.255`. To divide a `/24` into four equal subnets, borrow two bits to get four `/26` networks of 62 usable hosts each, starting at `.0`, `.64`, `.128` and `.192`.

### Special and private addresses

Some addresses have fixed meanings. **Private ranges**, defined in RFC 1918, are for use inside organisations and are not routed on the Internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Our office network sits in the first. An address beginning `169.254` is an **APIPA** address: Windows gives itself one when it asks for an address by DHCP and receives no answer. It tells you the machine could not obtain a real address, so you should look at the DHCP server, the cable or the network. And `127.0.0.1` is the **loopback** address, which always means "this machine".

### Planning addresses

A good plan gives each kind of device its own block, so one glance at an address says what it is. Devices that never change, such as servers and printers, get fixed addresses in reserved ranges, and workstations draw from a separate pool handed out automatically. This is the plan for the new office:

| Range | Use |
| --- | --- |
| `10.20.30.1` | Default gateway (the router) |
| `10.20.30.10` to `10.20.30.29` | Servers, including the DNS servers `.10` and `.11` |
| `10.20.30.30` to `10.20.30.49` | Printers |
| `10.20.30.100` to `10.20.30.199` | DHCP pool for workstations |
| Everything else | Spare, for growth |

Keep fixed addresses outside the DHCP pool, and write the plan down, so the next person to add a device knows which block to use. If a printer is given `.150` by hand and the DHCP server later hands `.150` to a laptop, the two devices conflict, and both lose connectivity in confusing ways.

### In practice
- Show a machine's address and prefix:

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress, PrefixLength
```

`PrefixLength` of 24 means mask `255.255.255.0`. `ipconfig /all` shows the same in the older format, including the mask, whether DHCP is on and when the lease ends.
- A colleague reports that a new printer cannot be reached from the server. The printer is `10.20.31.30` and the server is `10.20.30.20`, both `/24`. They are in different subnets, so the printer was given a mistyped address.
- A laptop shows `169.254.17.9`. Do not troubleshoot the application; check the cable or Wi-Fi and the DHCP server.

### Common mistakes
- Using the network or broadcast address for a device.
- Giving a host a gateway outside its own subnet, so it cannot leave its network.
- Typing the wrong mask, for example `255.255.0.0` on one host and `255.255.255.0` on its neighbours, which causes confusing one-sided failures.
- Putting a fixed address inside the DHCP pool.
- Ignoring a `169.254.x.x` address, which always signals a DHCP or link problem.

### Key ideas
- An IPv4 address is 32 bits, written as four octets; the mask splits it into network and host parts.
- CIDR notation such as `/24` states how many bits are the network.
- A subnet with h host bits has 2^h − 2 usable hosts, because the network and broadcast addresses are reserved.
- Hosts talk directly only inside the same subnet; everything else goes through the default gateway.
- Plan address blocks by device type and keep fixed addresses outside the DHCP pool.

### Key terms
- **IPv4 address**: a 32-bit address written as four octets.
- **Subnet mask**: marks which bits of an address are the network and which are the host.
- **CIDR notation**: a prefix length such as `/24` that replaces the dotted mask.
- **Subnet**: one IP network, a block of addresses that share a prefix.
- **Broadcast address**: the last address in a subnet, which reaches every host in it.
- **APIPA**: a `169.254.0.0/16` address a Windows host assigns itself when no DHCP server answers.

## Lesson 3: IPv6 basics

IPv4 has about four billion addresses, and the world ran short of them years ago. **IPv6**, the newer version of the Internet Protocol, solves this with 128-bit addresses, enough for every device many times over. You might think you can ignore it on an office network built around IPv4, but you cannot: Windows has IPv6 turned on by default, and every machine you manage already has IPv6 addresses. This lesson teaches how IPv6 addresses are written and what the common types are, how a host gets one, what dual stack means, and why you should leave it switched on. You will leave able to read an IPv6 address and explain the ones you see in `ipconfig`.

### Reading an IPv6 address

An IPv6 address is written as eight groups of four hexadecimal digits, separated by colons, such as `2001:0db8:0000:0000:0000:0000:0000:0001`. Hexadecimal uses the digits 0 to 9 and the letters a to f. That is long to type, so there are two shortening rules. You may drop leading zeros in any group, and you may replace **one** run of consecutive all-zero groups with a double colon, `::`. Applying both, the address above becomes `2001:db8::1`. The double colon can appear only once in an address; otherwise you could not tell how many zero groups each one stands for. The range `2001:db8::/32` is reserved for documentation, which is why it appears in examples.

The prefix length works as in CIDR. An ordinary local network is a `/64`: the first 64 bits are the network and the last 64 identify the interface.

### Types of address

IPv6 addresses fall into types, recognised by their first digits:

| Type | Prefix | Meaning |
| --- | --- | --- |
| Link-local | `fe80::/10` | Automatic on every interface, valid on the local link only, never routed |
| Global unicast | `2000::/3` | Routable on the Internet, like a public IPv4 address |
| Unique local | `fc00::/7` (in practice `fd00::/8`) | Private addresses, roughly like RFC 1918 |
| Multicast | `ff00::/8` | One sender, a group of receivers |
| Loopback | `::1` | This machine |

IPv6 has no broadcast. Multicast does that job, so a message goes only to the devices that have joined the relevant group. It is why IPv6 is quieter on a busy network. Where IPv4 uses ARP broadcasts to find a neighbour's hardware address, IPv6 uses a multicast-based process called neighbour discovery, so only the device being asked has to look at the request.

Every interface has a link-local address, so seeing `fe80::` in `ipconfig` is not a fault. It is how neighbouring devices on the same link find each other before any other address exists. Because the same link-local range exists on every interface, tools need to know which one you mean, so you add a **zone ID** after a percent sign, such as `fe80::1%12`, where 12 is the interface number.

### How hosts get addresses

Hosts mostly configure themselves. With **SLAAC**, stateless address autoconfiguration, the router announces the network prefix, and the host builds its own address from that prefix and an interface identifier. With **DHCPv6**, a server hands out addresses or extra settings such as DNS servers, similar to DHCP in IPv4. Many networks use a mix. You will rarely type an IPv6 address by hand on a workstation. In practice that means a machine on an IPv6-capable network may have a link-local address, a global or unique local address built by SLAAC, and sometimes a temporary address that Windows generates for outgoing connections, so seeing several IPv6 addresses on one adapter is normal. The router's advertisements also tell the host which router to use as its gateway, so there is usually no separate gateway to type.

### Dual stack

Windows runs IPv4 and IPv6 side by side on the same interface, called **dual stack**. When a name has both an IPv4 and an IPv6 address, Windows prefers IPv6 by default. In DNS, the record that maps a name to an IPv6 address is the **AAAA record**, as the A record is for IPv4. This is where problems hide in a dual-stack network: a name may have an AAAA record, but the firewall, the server's service or the route may only be set up for IPv4. The connection then looks flaky, because it works or fails depending on which address the client tries first.

### Why you should leave it enabled

Many administrators disable IPv6 to fix a problem, and it feels like a shortcut. Microsoft recommends against it: some Windows components rely on IPv6 being present, and turning it off can cause problems that are hard to trace. If you need Windows to prefer IPv4 for a specific reason, the supported way is to change the prefix policy rather than disable the protocol. The office project says "IPv6 left enabled" for this reason. If you do change IPv6 settings, document it and test.

### In practice
- Show IPv6 addresses:

```powershell
Get-NetIPAddress -AddressFamily IPv6 | Select-Object InterfaceAlias, IPAddress, PrefixLength
```

A `fe80::` address with prefix 64 is the normal link-local address.
- Force a ping to use one version of the protocol:

```cmd
ping -6 ::1
ping -4 www.example.com
```

- Check whether IPv6 is bound to an adapter:

```powershell
Get-NetAdapterBinding -Name "Ethernet" -ComponentID ms_tcpip6
```

- Users report that a service works from some machines and not others. If the name has an AAAA record, test with `ping -6` and `ping -4` against it, and check whether the firewall has an IPv6 rule.

### Common mistakes
- Disabling IPv6 to "fix" a problem without finding the cause. The problem usually moves somewhere else.
- Using `::` twice in one address. It can replace only one run of zero groups.
- Forgetting the `%interface` zone ID when pinging a link-local address.
- Treating a `fe80::` address as a misconfiguration. Every interface has one.
- Adding an AAAA record to DNS with no matching firewall rule, so the service looks unreliable.

### Key ideas
- IPv6 addresses are 128 bits, written as eight hexadecimal groups, shortened by dropping leading zeros and using one `::`.
- A normal subnet is a `/64`.
- The main types are link-local, global unicast, unique local, multicast and loopback; IPv6 has no broadcast.
- Hosts configure themselves with SLAAC or DHCPv6.
- Windows runs dual stack and prefers IPv6; leave IPv6 enabled unless there is a tested reason.

### Key terms
- **IPv6**: the 128-bit version of the Internet Protocol.
- **Link-local address**: an automatic `fe80::/10` address valid on one network segment only.
- **SLAAC**: a method where hosts build their own IPv6 address from a router's advertised prefix.
- **Dual stack**: running IPv4 and IPv6 together on the same interface.
- **Zone ID**: the `%` suffix naming the interface for a link-local address.
- **AAAA record**: the DNS record type that maps a name to an IPv6 address.

## Lesson 4: Gateways and routing

A host in a subnet can reach other hosts in the same subnet directly. Everything else, such as a website, a server in another building or the Internet, is out of its sight. For those destinations the host hands the traffic to a device built to forward it: a **router**. The router the host uses for everything outside its own subnet is the **default gateway**. When a server cannot reach another network, the cause is often a gateway or a route, so you need to be able to read and fix them. This lesson explains how Windows decides where to send each packet, what a routing table contains, how to add a static route, and how to trace a path. By the end you will be able to explain why traffic takes the path it does.

{{visual:windows-static-route}}

Follow a packet in the diagram from the server to its destination, and notice which router it is handed to at each step.

### The routing table

Every Windows machine has a **routing table**, a list of rules for where to send traffic. Each route has a destination prefix, a **next hop**, the interface to use, and a **metric**. The next hop is the router to give the packet to, or "on-link" if the destination is on the local subnet and can be reached directly.

A typical table on `HQ-FS01` has an on-link route for its own subnet, `10.20.30.0/24`, and a **default route**, `0.0.0.0/0`, whose next hop is the gateway `10.20.30.1`. The default route matches every address, so it catches anything that no more specific route matches.

### How Windows chooses a route

For each packet, Windows looks at the destination address and finds every route whose prefix contains it. Then it picks the one with the **longest matching prefix**, meaning the most specific. A packet for `10.20.30.55` matches the local `/24` and also the default `/0`, but the `/24` is more specific, so it is sent directly on the local network. A packet for `8.8.8.8` matches only the default route, so it goes to the gateway.

If two routes have the same prefix length, the one with the lower **metric** wins. Windows normally calculates metrics automatically from link speed, so a faster connection is preferred. You can set a fixed metric when you need to control which adapter is used.

### The gateway rule

The default gateway must be on the same subnet as the host, because the host can only hand traffic directly to a device it can reach directly. A gateway of `10.20.30.1` is wrong for a host at `10.20.31.5/24`. This is a common reason a freshly configured machine reaches its neighbours and nothing else.

A server with two network cards should normally have only **one** default gateway. If both adapters have one, Windows picks between them using metrics, and the result is unpredictable routing, such as backup traffic leaving through the Internet connection. For a second network, use a static route instead.

### Static routes

A **static route** is a manual entry. Suppose the office has a second network, `10.50.0.0/16`, behind another router at `10.20.30.254`. The default gateway knows nothing about it, so the server needs a rule: "to reach `10.50.0.0/16`, hand the traffic to `10.20.30.254`". Without it, the traffic goes to the default gateway, which might not know where it belongs, or might send it off to the Internet where the private range does not exist. Adding the route makes the server's table say precisely what to do, and because the route is more specific than the default one, Windows prefers it for that destination. Only add a static route when you know the router really can reach that network; a wrong route sends traffic to a place where nothing is listening, and it fails silently.

### Tracing the path

When you cannot reach a destination, `tracert` shows each router on the way. It sends packets with increasing time-to-live values, so each router in turn reports back. The first hop should be your own gateway. If the trace stops at the first hop, the problem is on your side of the router; if it gets several hops and then stops, the fault is further along, and the last router that replied tells you where to look. Remember that replies also need a route back to you, so a path that works one way can still fail.

### In practice
- Show the routing table:

```powershell
Get-NetRoute -AddressFamily IPv4 | Sort-Object DestinationPrefix
```

The classic form is `route print -4`. To see only the default route, use `Get-NetRoute -DestinationPrefix 0.0.0.0/0`.
- Add a static route that survives restarts:

```powershell
New-NetRoute -DestinationPrefix 10.50.0.0/16 -InterfaceAlias "Ethernet" -NextHop 10.20.30.254
```

In cmd, the equivalent needs `/p` to be persistent: `route /p add 10.50.0.0 mask 255.255.0.0 10.20.30.254`. Remove a route with `Remove-NetRoute -DestinationPrefix 10.50.0.0/16 -Confirm:$false`.
- Trace a path without name lookups, which is faster:

```cmd
tracert -d 8.8.8.8
```

- Test in order: ping the gateway, then a remote IP address, then a name. If the remote IP works and the name fails, the problem is DNS, not routing.

### Common mistakes
- Setting the wrong gateway, or a gateway outside the host's subnet.
- Leaving a default gateway on a second adapter, such as a storage or backup network.
- Forgetting persistence: a route added with `route add` and no `/p` vanishes at restart.
- Believing "it pings" means routing is right, when the replies need a route back.
- Changing the routing table of a remote server and cutting off your own session.

### Key ideas
- Traffic outside the local subnet goes to the default gateway.
- Windows picks the route with the longest matching prefix, then the lowest metric.
- The default route is `0.0.0.0/0`, and the gateway must be on the host's own subnet.
- A multi-homed server normally has one default gateway; use static routes for other networks.
- `Get-NetRoute`, `route print` and `tracert` show where traffic goes and where it stops.

### Key terms
- **Default gateway**: the router a host uses for any destination outside its own subnet.
- **Routing table**: the list of routes Windows uses to choose where to send each packet.
- **Next hop**: the next router on the path to a destination.
- **Metric**: a cost value used to choose between routes that match equally well.
- **Static route**: a route you add by hand.
- **Longest prefix match**: the rule that the most specific matching route is used.

## Lesson 5: Configure network adapters

A **network adapter** is the hardware, or the virtual device in a virtual machine, that connects a computer to a network. Windows can only communicate through an adapter that is working and correctly configured. For a workstation, configuration usually takes care of itself. For a server, you do it deliberately, because other machines need to find it at the same address every time. This lesson shows what an adapter needs, the difference between DHCP and static configuration, how to set the file server's address from the office plan, and how to check and undo the change. By the end you will be able to configure an adapter by hand and by PowerShell and verify that it works.

### What an adapter needs

An adapter first needs a working **driver**, the software that lets Windows control the hardware, which Module 15 covered. A network card with a yellow warning triangle in Device Manager has no driver, and nothing in this lesson will help until that is fixed. Then it needs an address configuration: an IP address, a prefix length (the mask), a default gateway and DNS servers. Missing the gateway or DNS is the most common reason a freshly configured server "half works": it can reach neighbours but not the Internet, or it can reach addresses but not names.

Windows names adapters `Ethernet`, `Ethernet 2`, `Wi-Fi` and so on. On a server with more than one, rename them to something meaningful, such as `Production` and `Backup`, so a command never changes the wrong one.

### DHCP or static

An adapter gets its configuration one of two ways. With **DHCP**, a server **leases** the address and other settings to the machine for a period of time, and the machine renews it. It needs no manual work and suits workstations. With a **static** configuration you type the values, and they never change. Servers, printers and network devices use static addresses, because other devices need to find them at a known place. If the file server's address changed with a DHCP lease, every mapped drive and shortcut that pointed to it would break.

### Where to configure

There are three places. The graphical way is `ncpa.cpl`, the Network Connections window: right-click the adapter, choose **Properties**, select **Internet Protocol Version 4 (TCP/IPv4)** and open **Properties**. Windows Settings, under Network & internet, offers a simpler view. The third way is PowerShell, with the NetAdapter and NetTCPIP cmdlets. Use PowerShell on Server Core, where there is no graphical interface, and whenever you need to repeat a setup exactly. It also leaves a record of what you did, which you can paste into the change ticket afterwards. The settings behind all three are the same, so you can start in the graphical window and finish with `Get-NetIPConfiguration`; they should agree.

### Setting the file server's address

The office plan says `HQ-FS01` gets `10.20.30.20/24` with gateway `10.20.30.1`. Before you change anything, check the address is not in use: `ping 10.20.30.20` from another machine should get no reply. If something answers, you would cause an address conflict. Then, in an elevated PowerShell window:

```powershell
Rename-NetAdapter -Name "Ethernet" -NewName "Production"
Set-NetIPInterface -InterfaceAlias "Production" -Dhcp Disabled
New-NetIPAddress -InterfaceAlias "Production" -IPAddress 10.20.30.20 `
  -PrefixLength 24 -DefaultGateway 10.20.30.1
```

The first line gives the adapter a clear name. The second turns DHCP off explicitly. Microsoft's documentation says `New-NetIPAddress` also switches DHCP off on an interface where it is enabled, but turning it off first makes the intent clear. If the adapter already holds a gateway from DHCP, `New-NetIPAddress` can still fail or leave two default routes, which is why the old default route is removed below. The third sets the address, the prefix length and the default gateway together. DNS servers are set separately, in the next lesson. If an old default gateway is already present, remove it first with `Remove-NetRoute -InterfaceAlias "Production" -DestinationPrefix 0.0.0.0/0 -Confirm:$false`.

### Going back to DHCP

To undo it, turn DHCP on and clear the fixed DNS servers:

```powershell
Set-NetIPInterface -InterfaceAlias "Production" -Dhcp Enabled
Set-DnsClientServerAddress -InterfaceAlias "Production" -ResetServerAddresses
```

You may also need to remove the old fixed address with `Remove-NetIPAddress`, otherwise the adapter keeps both. Leaving old fixed settings behind is a common cause of strange behaviour after a move to DHCP. A server that still has a fixed DNS list will ignore the servers the DHCP lease offers, and one that still holds an old gateway can have two default routes. After any change, run `Get-NetIPConfiguration` and read every line, not only the address.

### Checking the result

Look at the result and confirm that the machine can reach its gateway:

```powershell
Get-NetIPConfiguration -InterfaceAlias "Production"
Test-NetConnection 10.20.30.1
```

The first shows the address, gateway and DNS servers that are actually in effect. The second pings the gateway and reports success or failure. With DHCP, `ipconfig /release` followed by `ipconfig /renew` gives up the lease and requests a new one, which is the first thing to try when a workstation has a bad address. If the renewal gives an address starting `169.254`, no DHCP server answered, and the problem is on the network or the DHCP service rather than on the workstation, so stop changing the workstation and look at the DHCP server.

### In practice
- You are asked to move the printer to `10.20.30.30/24`. A printer's own web page or panel sets its address, so you use the plan and check that no other device holds `.30` before changing it.
- You are connected to `HQ-FS01` over Remote Desktop at its old address and change the address. Your session drops, because the machine moved. Prepare to reconnect on `10.20.30.20`, or make the change from the console, and never disable the adapter you are connected through without a way back in.
- A user's laptop says "IP address conflict". Two devices hold the same address. Find the one that was typed by hand inside the DHCP pool, and move it to a fixed range.

### Common mistakes
- Entering the gateway but no DNS servers, so pinging addresses works and names fail.
- Typing an address that is already in use.
- Putting the gateway on the wrong adapter of a server with two.
- Setting a static address inside the DHCP pool.
- Changing the address of a server you are connected to remotely, and losing the session.
- Leaving old fixed settings behind after switching to DHCP.

### Key ideas
- An adapter needs a working driver, then an address, prefix length, gateway and DNS servers.
- Workstations use DHCP; servers, printers and network devices use static addresses.
- Configure through `ncpa.cpl`, Settings or PowerShell; PowerShell suits Server Core and repeatable setups.
- Turn DHCP off before setting a static address, and check the address is free first.
- Verify with `Get-NetIPConfiguration` and a test to the gateway.

### Key terms
- **Network adapter**: the physical or virtual interface that connects a machine to a network.
- **DHCP**: a service that leases addresses and settings to clients automatically.
- **Static address**: an address you set by hand that does not change.
- **Interface alias**: the name Windows uses for an adapter, such as `Ethernet`.
- **Lease**: the time a DHCP client may use an address before it must renew it.

## Lesson 6: DNS client settings

People remember names and computers use addresses, so something has to translate between them. That is the job of the **Domain Name System**, DNS, and each Windows machine includes a **DNS client** that asks DNS servers for the address that goes with a name. When DNS is wrong, the network can be perfectly healthy and still nothing works: sign-in fails, shares do not open and websites do not load. This lesson explains how the client resolves a name, what the settings on an adapter do, where the cache and the hosts file fit, and how to find out whether a problem is name resolution at all. By the end you will be able to set the DNS servers on the office server and diagnose a "can ping, cannot connect by name" fault.

### How a name becomes an address

When the laptop is told to open `\\hq-fs01\Finance`, it first needs an address for `hq-fs01`. The client first checks its own records and only then asks a DNS server. The local records are the **hosts file** and the **DNS cache**, and Windows loads the hosts file entries into that cache, so an entry in the hosts file is found before any server is asked. If the local records have an answer, the DNS server is not asked. If the DNS server knows, it replies, for example `10.20.30.20`, and the laptop keeps that answer in its cache for a while so it does not need to ask again.

The **hosts file**, at `C:\Windows\System32\drivers\etc\hosts`, is a plain text file of name-to-address pairs. Because it is checked first, an old entry there overrides DNS, which is a classic hidden cause of "this one machine goes to the wrong place".

### The adapter's DNS settings

Each adapter has a **preferred** DNS server and optional **alternate** servers. The client asks the first, and tries the next only if there is no answer. On a domain-joined machine these should be the domain's own DNS servers, usually the domain controllers, not a public resolver. The reason is that Active Directory publishes the records computers use to find domain controllers inside the domain's DNS. A public server has never heard of them, so domain sign-in fails. In our office, the DNS servers are `10.20.30.10` and `10.20.30.11`. DHCP can hand out DNS server addresses along with the lease, so most workstations need no manual setting.

### DNS suffixes

People type short names such as `hq-fs01`. The **DNS suffix** is the domain name the client appends to a short name. With the suffix `contoso.local`, `hq-fs01` is looked up as `hq-fs01.contoso.local`. A **suffix search list** gives several suffixes to try in turn. If the short name fails but the full name works, the suffix is missing or wrong. On a domain-joined machine the primary suffix is normally the domain name, and DHCP or Group Policy can add more. You can see which suffixes a machine is using in the output of `ipconfig /all`, under "DNS Suffix Search List". Typing the fully qualified name, such as `hq-fs01.contoso.local`, is a quick way to tell whether a failure is about the suffix or about the record itself, because the full name needs no suffix at all.

### Record types

DNS stores different kinds of records. The ones you will meet most are **A** (name to IPv4 address), **AAAA** (name to IPv6 address), **CNAME** (an alias that points to another name), **MX** (the mail server for a domain) and **PTR** (address to name, used for reverse lookups). When a lookup fails, the record type matters. A name can have an A record and no AAAA record, so an IPv6 client finds nothing for it, and a mail server needs an MX record before any mail can be delivered. Many security tools use PTR records to turn addresses in logs back into names, so a missing PTR record is a nuisance rather than an outage. `Resolve-DnsName -Type` lets you ask for exactly the type you are interested in.

### The cache

The client **caches** recent answers, including failed lookups, to speed things up. This means a wrong answer can linger after the DNS record is fixed. When the server shows the right address but the client keeps going to the old one, clear the cache and try again. The cache also remembers failures, which is why a name that did not exist five minutes ago can keep failing after somebody creates its record. Each record carries a **time to live**, or TTL, that tells caches how long they may keep it; waiting for it to expire has the same effect as clearing the cache, which is useful to know when you cannot sit at the machine. Remember that clearing your own cache does nothing for the other computers or for the DNS servers' caches.

### In practice
- Set the two DNS servers from the office plan on the server's adapter:

```powershell
Set-DnsClientServerAddress -InterfaceAlias "Production" `
  -ServerAddresses 10.20.30.10, 10.20.30.11
```

Check what is in effect with `Get-DnsClientServerAddress -AddressFamily IPv4`.
- Test a lookup against a specific server, which separates a client problem from a server problem:

```powershell
Resolve-DnsName hq-fs01.contoso.local -Server 10.20.30.10
Resolve-DnsName contoso.local -Type MX
```

The older tool is `nslookup hq-fs01.contoso.local 10.20.30.10`.
- Inspect and clear the cache with `Get-DnsClientCache` and `Clear-DnsClientCache`. The classic commands are `ipconfig /displaydns` and `ipconfig /flushdns`.
- Set the suffix search list for the whole machine:

```powershell
Set-DnsClientGlobalSetting -SuffixSearchList @("contoso.local")
```

- Work out where a name problem is: if `ping 10.20.30.20` works and `ping hq-fs01` fails, the network is fine and the problem is name resolution. Check the DNS servers, the suffix, the hosts file and the cache, in that order.

### Common mistakes
- Pointing a domain-joined computer at a public DNS server, so domain sign-in fails.
- Setting DNS on the wrong adapter, or on only one of two adapters.
- Forgetting to flush the cache after fixing a record.
- Editing the hosts file for a quick fix and forgetting about it.
- Listing a DNS server that is down as the only entry.
- Treating a successful `nslookup` as proof the client works. It bypasses the hosts file, which applications do not, so also test with `Resolve-DnsName` and a real connection.

### Key ideas
- The client looks in the hosts file, then the cache, then asks its DNS servers.
- Each adapter has preferred and alternate DNS servers; on a domain these are the domain's own servers.
- The DNS suffix and suffix search list turn short names into full ones.
- Common records are A, AAAA, CNAME, MX and PTR.
- If an address works and a name does not, test DNS servers, suffix, hosts file and cache in that order.

### Key terms
- **DNS client**: the Windows service that resolves names to addresses.
- **DNS suffix**: the domain name appended to a short host name.
- **DNS cache**: the local store of recent DNS answers.
- **Hosts file**: a local text file of name-to-address entries checked before DNS.
- **A record / AAAA record**: DNS records that map a name to an IPv4 or IPv6 address.
- **PTR record**: a DNS record that maps an address back to a name.
