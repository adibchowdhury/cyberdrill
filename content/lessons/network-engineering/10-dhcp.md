# Module 10: DHCP

Every device on a network needs an IP address, a subnet mask, a default gateway and a DNS server before it can do anything useful. Typing those into hundreds of devices by hand does not scale, so networks use the Dynamic Host Configuration Protocol (DHCP) to hand them out automatically. This module covers how a client gets an address, how a server's scopes are built, what else DHCP can tell a client, how requests cross routers, and how to troubleshoot when a device gets no address. One example runs through all five lessons: Larkfield Design, a 60-person office on three floors. Floor 3 is its own subnet, `10.20.30.0/24`, in VLAN 30, and the servers sit in `10.20.10.0/24`. Larkfield is an invented company used only for illustration.

## Lesson 1: The DHCP process (DORA)

On Monday morning a new designer plugs a laptop into a wall port on Floor 3. The laptop has no IP address and knows nothing about the network: not its own address, not the gateway, not where any server is. Yet within a second or two it can browse the web. This lesson explains the conversation that makes that possible, so that when it fails you know which step to look at. By the end you should be able to name the four messages, say who sends each, and explain why the lease the client receives has to be renewed.

### The chicken-and-egg problem

To send data to a server, a computer normally needs its own IP address as the source and the server's IP address as the destination. A freshly connected laptop has neither. It cannot even ask a particular server for help, because it does not know that one exists. DHCP solves this by starting with **broadcasts**: messages addressed to every device on the local network segment. The laptop shouts a question to everyone, and any DHCP server that hears it can answer.

DHCP for IPv4 is defined in RFC 2131. It runs over UDP. The server listens on **UDP port 67** and the client uses **UDP port 68**. Because the client has no address yet, its first message uses `0.0.0.0` as the source and `255.255.255.255`, the limited broadcast address, as the destination. Switches flood a broadcast to every port in the VLAN, which is why the DHCP server, or a relay that forwards the request to one (Lesson 4), must be reachable inside the same VLAN as the client.

### The four steps: Discover, Offer, Request, Acknowledge

The conversation has four messages, remembered as **DORA**. Follow them in the diagram, which shows who sends what and whether it is a broadcast or not.

{{visual:dhcp-dora}}

First, the client sends **DHCPDISCOVER**: "Is there a DHCP server out there?" Every device in the VLAN receives it, but only DHCP servers act on it. Second, each server that has an address available answers with a **DHCPOFFER**. The offer contains an address from the server's pool for this subnet, the subnet mask, the length of the lease and, usually, a gateway and DNS servers. An offer is a proposal, not a commitment. The server sets the address aside for a short time, but the client has not yet agreed.

Third, the client picks one offer and sends a **DHCPREQUEST**. This is also a broadcast, and that detail matters. The request names the server whose offer was chosen. If two servers made offers, the other one hears the broadcast, sees that it was not chosen, and returns the address it had set aside. Fourth, the chosen server sends a **DHCPACK** (acknowledgement) that confirms the lease. Only now does the laptop start using the address. A well-behaved client also checks, often with an ARP probe, that nobody else is already using the address; if somebody is, it sends **DHCPDECLINE** and starts again, which is how a duplicate address is caught early.

The laptop on Floor 3 could end up with `10.20.30.57`, mask `255.255.255.0`, gateway `10.20.30.1` and DNS servers `10.20.10.5` and `10.20.10.6`. All of that arrived in the Offer and the Ack, not through any configuration on the laptop.

### Leases and renewal

The address is **leased**, not given away. The server tells the client how long it may keep the address. Leases exist because the server cannot know when a laptop leaves for good. If addresses were permanent, a pool of 200 addresses would be used up by 200 visitors, and by nobody who is actually in the building. A lease lets unused addresses return to the pool on their own.

The client must therefore renew before the lease runs out, and it follows a schedule defined in RFC 2131. At **50% of the lease time**, called T1, it sends a DHCPREQUEST directly (unicast) to the server that gave it the address, asking to extend the lease. If that works, the lease starts again and nothing visible happens. If the server does not answer, the client waits until **87.5% of the lease time**, called T2, and then broadcasts the request so that any server can extend it. If the lease reaches 100% without an answer, the client must stop using the address and begin DORA from the start.

A client can also give an address back early. A laptop that shuts down cleanly may send a **DHCPRELEASE**, and on Windows `ipconfig /release` does the same on demand. And a server can refuse. If the laptop was last on Floor 2 and is plugged in on Floor 3 while still believing it holds a Floor 2 address, its renewal request names an address that is not valid on this subnet. The server replies **DHCPNAK**, a negative acknowledgement, and the client discards the address and starts DORA again.

### When nobody answers

If a Windows client sends Discovers and gets no Offer, it does not stay without an address. It assigns itself an **APIPA** address (Automatic Private IP Addressing, standardised for IPv4 link-local addresses in RFC 3927) from `169.254.0.0/16`. Two such devices on the same switch can talk to each other, but the address comes with no gateway and no DNS, so nothing beyond the local network works. Windows keeps trying DHCP in the background and replaces the address when a server finally answers.

This makes a `169.254.x.x` address the most useful clue in all of DHCP troubleshooting. It never means "this is the network's address". It means that DORA failed, and Lesson 5 shows how to find out why. A client with a normal address but the wrong settings is a different problem, usually a wrong option or a rogue server.

### In practice

On a Windows client, see whether the address came from DHCP, who supplied it and when the lease ends:

```powershell
ipconfig /all
```

Look for "DHCP Enabled: Yes", "DHCP Server", "Lease Obtained" and "Lease Expires". A typical extract:

```text
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 10.20.30.57(Preferred)
   Lease Obtained. . . . . . . . . . : 23 December 2026 08:15:02
   Lease Expires . . . . . . . . . . : 31 December 2026 08:15:02
   Default Gateway . . . . . . . . . : 10.20.30.1
   DHCP Server . . . . . . . . . . . : 10.20.10.10
```

The eight-day gap between obtained and expires is Windows Server's default lease. T1 is therefore about four days after the lease was obtained.

To give the address back and ask for a new one, run `ipconfig /release` and then `ipconfig /renew`. To see DORA for yourself, capture on the client's switch port with Wireshark and use the display filter `dhcp` (or `bootp` in older versions). You will see the four packets, and the client's MAC address in each.

### Common mistakes

- Treating an address starting `169.254` as an address from the network. It means the client did not get one.
- Running `ipconfig /renew` and expecting it to fix a client on the wrong VLAN. Renewing repeats the same broadcast, and it fails the same way.
- Forgetting that a lease is temporary. A device that is switched off for longer than its lease may come back with a different address.
- Assuming the Offer is the end. Until the client's Request and the server's Ack, nothing has been committed.

### Key ideas

- DHCP gives a client its IP settings automatically, using UDP port 67 on the server and 68 on the client.
- The first messages are broadcasts because the client has no address yet.
- DORA is Discover, Offer, Request, Acknowledge. The Request is a broadcast so that servers whose offers lost can free their addresses.
- An address is leased. The client renews by unicast at 50% of the lease (T1), broadcasts at 87.5% (T2), and must stop using the address when the lease ends.
- A NAK tells a client its address is not valid here. A `169.254.0.0/16` address means no server answered.

### Key terms

- **DHCP**: a protocol that assigns IP settings to clients automatically.
- **DORA**: Discover, Offer, Request, Acknowledge, the four messages of a new lease.
- **Lease**: the time a client may keep an address before renewing.
- **T1 and T2**: the renewal point at 50% of the lease and the rebinding point at 87.5%.
- **APIPA**: Automatic Private IP Addressing, the `169.254.0.0/16` fallback address.

## Lesson 2: Scopes, exclusions and reservations

A DHCP server does not make up addresses. Somebody has to tell it which addresses it may lease for which subnet, which ones to keep away from, and which devices deserve a fixed address. Getting this wrong produces two classic faults: two devices with one address, and devices that cannot get an address at all. This lesson shows how the server's pool is described and how to build a correct one for Floor 3 at Larkfield Design. By the end you should be able to design a scope, protect the addresses that are set by hand, and give a device a stable address without touching the device.

### What a scope is

A **scope** describes the addresses a server may lease on one subnet. It contains a start and an end address, a subnet mask, a lease duration and the options that go to every client (Lesson 3). A server holds one scope per subnet it serves, so a server for the whole of Larkfield Design might hold three: one for each floor.

When a request arrives, the server must decide which scope applies. A request that arrives straight from the local network belongs to the scope that matches the subnet of the server's own interface. A request forwarded by a relay belongs to the scope that matches the relay's address, which Lesson 4 explains. If no scope matches, the server stays silent and the client eventually gives up. For Floor 3 the scope covers `10.20.30.0/24`. Of its 256 addresses, `.0` is the network address and `.255` the broadcast address, so at most 254 can be leased. The gateway `10.20.30.1` takes one more.

Size matters. Floor 3 has 40 people, and each has a laptop and a phone, and sometimes visitors join the Wi-Fi on the same VLAN. A scope of 254 sounds comfortable, but if the pool is nearly full, new devices get nothing and fall back to `169.254.x.x`. Leave generous headroom, and change the subnet size rather than letting the pool run dry.

### Exclusions: keeping hand-set addresses safe

Some devices should never use DHCP. Gateways, switches, printers and servers are usually given a fixed address by hand, because other things depend on finding them in the same place. The DHCP server does not know that. If `10.20.30.1` lies inside the scope range and nobody says otherwise, the server will eventually lease it to a laptop, and now two devices claim the gateway's address. Traffic breaks in confusing ways, sometimes only for some users.

An **exclusion** is the fix. It tells the server not to lease a range of addresses even though they fall inside the scope. Another approach is to start the scope range above the hand-set addresses so they are never included. Larkfield's convention is to keep `10.20.30.1` to `10.20.30.10` for network equipment and `10.20.30.200` to `10.20.30.210` for static devices, and to lease the rest. Whichever method you choose, write it down, because an exclusion nobody remembers is hard to find later.

### Reservations: a fixed address, still from DHCP

A shared printer needs an address that never changes, because every computer is configured to find it there. You could configure the printer by hand, but then you would have to visit it to change anything, and the address would be missing from the DHCP server's records. A **reservation** is the better answer. It ties one address to one device, identified by its MAC address or client identifier. The device still uses DHCP and gets all the options, but the server always offers it the same address.

The advantages are centralised control and a single record of who has what. The disadvantage is that the reservation only works if the MAC address is entered correctly. A wrong digit means the printer is treated as an ordinary client, and it receives a random address from the pool, which is the usual explanation for "the printer moved".

### Lease duration and authorization

How long should a lease last? It is a trade-off. Long leases mean less renewal traffic and addresses that rarely change, which suits an office where laptops stay on the same desk. Short leases return addresses to the pool quickly, which suits guest Wi-Fi, where hundreds of phones appear for an hour and vanish. Windows Server's default lease is eight days. Cisco IOS's default is one day. Neither default is wrong; they are starting points. A very short lease on a stable network only adds traffic, and a very long lease on a busy guest network exhausts the pool.

One more rule applies on Windows. In an Active Directory domain, a DHCP server must be **authorized** in the directory before it answers clients. This protects the network from a server set up by accident, and it is a frequent reason why a freshly built Windows DHCP server never replies.

### In practice

A Windows Server scope for Floor 3, with an exclusion for fixed devices and a reservation for the printer:

```powershell
Add-DhcpServerv4Scope -Name "Floor 3" -StartRange 10.20.30.11 -EndRange 10.20.30.250 `
  -SubnetMask 255.255.255.0 -LeaseDuration 8.00:00:00
Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.200 -EndRange 10.20.30.210
Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 `
  -ClientId "aa-bb-cc-dd-ee-ff" -Name "Floor3-Printer"
Add-DhcpServerInDC      # authorize this server in Active Directory
```

The first command creates the pool from `.11` to `.250`. The second removes a block from it. The third ties `10.20.30.50` to the printer's MAC address. The last authorizes the server and needs rights in Active Directory.

The same idea on a Cisco router acting as the DHCP server:

```text
Router(config)# ip dhcp excluded-address 10.20.30.1 10.20.30.10
Router(config)# ip dhcp pool FLOOR3
Router(dhcp-config)# network 10.20.30.0 255.255.255.0
Router(dhcp-config)# default-router 10.20.30.1
Router(dhcp-config)# lease 3
```

Here the exclusion is written first and applies to every pool, and the pool itself names the network. `lease 3` sets a three-day lease. To see what has been handed out, use `Get-DhcpServerv4Lease -ScopeId 10.20.30.0` on Windows or `show ip dhcp binding` on IOS.

### Common mistakes

- Leaving the gateway or a static server inside the pool without excluding it, so two devices end up with the same address.
- Making a scope too small. Devices that cannot get a lease fall back to `169.254.x.x`.
- Entering a reservation with the wrong MAC address. The device ignores it and takes an ordinary address.
- Building a scope on a Windows server that is not authorized in Active Directory, then wondering why it never answers.
- Choosing a lease length without thinking about the kind of network: hours for guest Wi-Fi, days for a stable office.

### Key ideas

- A scope is the range of addresses, the mask, the lease time and the options for one subnet. A server may hold many scopes.
- Exclusions keep hand-set addresses out of the pool. Reservations give a device the same address every time through DHCP.
- Lease duration balances renewal traffic against how fast unused addresses return. Windows Server defaults to 8 days, Cisco IOS to 1 day.
- The pool must be bigger than the number of devices that will use it.
- A Windows DHCP server in Active Directory must be authorized before it answers.

### Key terms

- **Scope**: the range of addresses and settings a server offers for one subnet.
- **Exclusion**: addresses inside a range that the server must not lease.
- **Reservation**: a fixed address tied to one device's MAC address.
- **Authorization**: Active Directory approval for a Windows DHCP server to operate.

## Lesson 3: DHCP options

An address alone does not get a laptop onto the internet. To visit a website it also needs a gateway to leave the subnet, a DNS server to turn names into addresses, and often a domain name so that short names like `fileserver` work. DHCP carries all of this alongside the address. This lesson explains how those extra settings travel, which ones matter most, and how a wrong one produces symptoms that look nothing like a DHCP fault. By the end you should be able to read an option list and predict what a client will do with it.

### How options travel

Every DHCP message has a fixed header followed by a variable list of **options**. Each option has a number, a length and a value. The server puts the options in its Offer and Ack, and the client reads them and configures itself. The standard options are listed in RFC 2132, with later RFCs adding more.

The client does not just accept whatever arrives. In its Discover and Request it can include option 55, the **parameter request list**, which names the option numbers it would like. A Windows laptop asks for the mask, router, DNS servers, domain name and several others. The server answers with those it has configured, so an option that is not configured on the server is simply missing from the reply, and the client works without it.

### The options you will use most

A handful of options account for most real work. Learn their numbers, because logs, packet captures and some configuration commands show numbers rather than names.

| Option | Meaning | What breaks if it is wrong |
| --- | --- | --- |
| 1 | Subnet mask | Client misjudges which addresses are local |
| 3 | Router (default gateway) | No access beyond the subnet |
| 6 | DNS servers | "The internet is down", though pinging addresses works |
| 15 | DNS domain name | Short names stop resolving |
| 42 | NTP servers | Clocks drift unless set another way |
| 51 | Lease time | Leases are too short or too long |
| 66 and 67 | TFTP server name and boot file name | Network booting fails |
| 150 | TFTP server address (a Cisco option) | IP phones cannot find their configuration |

In the Larkfield example, the Floor 3 scope gives option 3 as `10.20.30.1`, option 6 as `10.20.10.5` and `10.20.10.6`, and option 15 as `corp.example.com`. The laptop that receives these can reach the file server by the short name `fileserver` because the domain name is appended automatically, and can reach the internet because the gateway and DNS server are both correct.

### Where options are set

A server with several scopes needs a way to avoid repeating itself. Windows Server offers several levels. **Server options** apply to every scope on the server, which suits things shared by all subnets, such as the DNS servers. **Scope options** apply to one scope only, which is where the gateway belongs, because every subnet has a different one. A reservation can carry its own option values for a single device. When the same option is set at more than one level, the most specific one wins, so a reservation beats a scope, and a scope beats the server.

This design is convenient, but it explains a common puzzle. An administrator changes the DNS server at the server level, nothing changes on the clients, and the cause is that each scope still carries its own, older value that overrides it. When an option does not take effect, look at the more specific levels first.

### Reading options in a capture

Because logs and captures show option numbers, it pays to read them. Open a capture of the Offer to the Floor 3 laptop and expand the DHCP section. You will see option 53, the message type, with the value Offer. Option 54 is the server identifier, the address of the server that is offering, `10.20.10.10`. Option 51 is the lease time in seconds, so 691200 for eight days. Options 1, 3, 6 and 15 follow with the values you configured. If one of them is missing from the Offer, the cause is on the server: the option was never set at any level that applies to this scope. If it is present with a value you did not expect, an option set at a more specific level is overriding the one you edited. Comparing the capture with the client's `ipconfig /all` output also shows whether the client ignored something it was sent, which is rare, or never received it, which is common.

### Special options worth knowing

Some options exist for specific devices. Option 150, together with 66 and 67, tells devices where to fetch a configuration or an operating system over TFTP. Cisco IP phones use 150 to find the server that holds their settings, which is why phone VLANs often have their own scope. Vendors also define their own settings in option 43, vendor-specific information, which wireless access points use to find their controller.

Option 82, **relay agent information** (RFC 3046), is different: it is added by a relay or a switch, not set by an administrator. It records which relay and which port a request came through. Servers that make decisions by location, such as giving one address range to a particular switch port, can read it. Lesson 4 returns to it when relays are explained.

### In practice

Set the gateway, DNS servers and domain for the Floor 3 scope on Windows:

```powershell
Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.1 `
  -DnsServer 10.20.10.5,10.20.10.6 -DnsDomain "corp.example.com"
```

And the same on Cisco IOS inside the pool:

```text
Router(dhcp-config)# dns-server 10.20.10.5 10.20.10.6
Router(dhcp-config)# domain-name corp.example.com
Router(dhcp-config)# option 150 ip 10.20.10.20
```

Always compare what the client actually received with what you intended. On the client, `ipconfig /all` lists the gateway, DNS servers and DNS suffix. If a laptop can ping `8.8.8.8` but not open a website, check the DNS line first; the address worked, so DORA succeeded, and the fault lies in an option.

### Common mistakes

- Setting an option on the wrong scope, or at server level while a scope option overrides it.
- Pointing clients at a DNS server they cannot reach from their VLAN.
- Leaving out the domain name, so short names no longer resolve.
- Blaming DHCP for "no internet" when the client has a valid address. The address proves DORA worked; look at options 3 and 6.

### Key ideas

- Options are numbered settings delivered with the lease. The client asks for them in the parameter request list (option 55).
- Options 1, 3, 6 and 15 give the mask, gateway, DNS servers and domain name. Option 51 sets the lease time.
- Windows applies server, scope and reservation options, with the most specific level winning.
- Options 66, 67 and 150 support network booting and IP phones. Option 82 is added by a relay and records where a request came from.
- A wrong option leaves the client with an address but a broken network.

### Key terms

- **Option**: an extra setting delivered with a lease, identified by number.
- **Scope option**: an option that applies to one scope only.
- **Server option**: an option applied to all scopes on a Windows DHCP server.
- **Parameter request list**: the options a client asks for (option 55).
- **Option 82**: relay agent information added on the path to the server.

## Lesson 4: DHCP relay across subnets

So far the client and the server have been in the same VLAN, so the client's broadcast reached the server directly. That is not how most networks are built. Larkfield Design has one DHCP server in the server subnet and a dozen client subnets. Routers do not forward broadcasts, so a Discover on Floor 3 would stop at the router. This lesson explains the relay agent that carries DHCP across routers, and how the server knows which scope to use. By the end you should be able to configure a relay and predict what happens if a piece is missing.

### Why broadcasts stop at the router

A broadcast is addressed to every device on the local network segment, and a router's job is to separate segments. If routers passed broadcasts along, every message would reach the whole company and the network would drown in noise. So the router drops them, which is the correct behaviour for ordinary traffic but a problem for DHCP.

One answer is a DHCP server on every subnet. That works for a small office, but it multiplies the equipment and the places an administrator must keep configured. The usual answer is a **DHCP relay agent**: a router or Layer 3 switch that listens for DHCP broadcasts on the client's subnet and forwards them as ordinary **unicast** packets to a DHCP server elsewhere. A unicast can cross as many routers as the network has.

### What the relay does step by step

Follow one request. The laptop on Floor 3 broadcasts its Discover. The router interface in VLAN 30, which is the subnet's gateway, receives it. Because that interface is configured as a relay, the router does three things. It writes its own interface address, `10.20.30.1`, into a field of the DHCP message called **giaddr** (gateway IP address). It then sends the message by unicast to the server at `10.20.10.10`. It also keeps the client's MAC address in the message so the server can answer the right device.

The server receives the unicast and looks at giaddr. This is the clue that answers the question every server must ask: which scope should I use? `10.20.30.1` belongs to `10.20.30.0/24`, so the server picks the Floor 3 scope and builds an Offer from it. It sends the Offer by unicast back to giaddr. The router receives it and delivers it to the client on the local segment, since the client still has no address. The client's later Request and the Ack take the same path.

The laptop never learns that the server is on another subnet. Both sides behave as if they were next to each other, which is what makes a relay so convenient. The server's scope list becomes the one place to manage addresses for the whole company.

### What can go wrong with a relay

The server needs a scope that matches each relayed subnet. If it receives a request with giaddr `10.20.30.1` and has no scope for `10.20.30.0/24`, it has nothing to offer, and the client sees silence. The server also needs a route back to the relay's address, since it replies by unicast. And a firewall between the relay and the server has to allow UDP port 67.

Resilience matters too, because a DHCP server that is down means no new devices can join. You can point a relay at two servers, and Windows Server supports **DHCP failover**, in which two servers share one scope and either can take over. Failover can run in a load-balance mode, where both answer, or in a hot-standby mode, where one waits for the other to fail. This replaces the older practice of splitting a scope 80/20 between two servers.

### Relay on Cisco devices

On Cisco equipment, a relay is configured with `ip helper-address` on the interface that faces the clients. The command takes the server's address. A detail worth knowing: by default, this command forwards not only DHCP but several other UDP broadcast services too, including TFTP (port 69), DNS (53), the time service (37), TACACS (49) and the NetBIOS name and datagram services (137 and 138). That is usually harmless, but if it surprises you, those extra protocols can be switched off with `no ip forward-protocol udp <port>`.

Remember what the switches do before the router. When DHCP snooping is on (Lesson 5), a switch may add option 82 to requests as they pass. Cisco documents that a DHCP server which is not set up to handle option 82 may stop leasing addresses to those requests, and a router acting as a relay may also refuse a request that arrives with option 82 already present. Either is a known cause of "the relay is configured and still nothing works"; the fix is on the switch (the relay information option) or on the server or router that receives it.

### In practice

A router subinterface for the Floor 3 VLAN, relaying to the server at `10.20.10.10`:

```text
Router(config)# interface GigabitEthernet0/0.30
Router(config-subif)# encapsulation dot1Q 30
Router(config-subif)# ip address 10.20.30.1 255.255.255.0
Router(config-subif)# ip helper-address 10.20.10.10
```

The first line enters the subinterface for VLAN 30, the second tags it for that VLAN, the third gives it the gateway address that will become giaddr, and the last turns it into a relay. Verify the configuration with `show running-config interface GigabitEthernet0/0.30`. On the server, confirm that a scope for `10.20.30.0/24` exists, and after a client connects, check that the scope's lease count has risen with `Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.30.0`.

### Common mistakes

- Putting `ip helper-address` on the interface facing the server instead of the interface facing the clients.
- Creating the relay but not the matching scope. The server receives the request, finds no scope for that giaddr and stays silent.
- Forgetting that the server needs a route back to the client subnet.
- Pointing the helper at a server in a subnet where a firewall blocks UDP 67.
- Adding a second relay on the same VLAN, so the server receives duplicates.

### Key ideas

- Routers do not forward broadcasts, so a relay agent turns a client's broadcast into a unicast to a server on another subnet.
- The relay writes its own interface address into giaddr. The server uses it to choose the scope and to send the reply back.
- On Cisco devices the relay is `ip helper-address`, set on the interface that faces the clients. It forwards other UDP services too, unless disabled.
- The server needs a matching scope for each relayed subnet and a route back to the relay.
- DHCP failover lets two servers share a scope so either can answer.

### Key terms

- **Relay agent**: a device that forwards DHCP broadcasts to a server in another subnet.
- **giaddr**: the field holding the relay's address, used to choose the scope.
- **ip helper-address**: the Cisco command that makes an interface a relay.
- **DHCP failover**: two servers sharing a scope so that one can take over from the other.

## Lesson 5: Troubleshoot DHCP failures

On Wednesday, three people on Floor 3 cannot get online. One has a `169.254` address. One has an address from a range nobody recognises. One has an address that Windows says is already in use. Each is a DHCP problem, but each has a different cause. This lesson gives you a method that works from the client outwards and ties it to what you learned in the first four lessons. By the end you should be able to read a client's address, decide which part of DORA failed, and know which command shows it.

### Start at the client

Before touching a server, find out what the client actually has. On Windows, `ipconfig /all` answers the first questions: is DHCP enabled, what address and gateway were received, and which server supplied them. The address itself tells a story. A `169.254.x.x` address means DORA failed. A normal address from the right range means DORA worked, and any remaining fault lies in options or elsewhere. A normal-looking address from the wrong range, or a "DHCP Server" line you do not recognise, means an unexpected server answered.

Resist the urge to replace cables or reboot until you know this. A reboot only repeats DORA and, if the fault is structural, fails the same way.

### The client has no address

A `169.254` address means the Discover was never answered, and the chain of causes follows the path of the request. The cable, port or VLAN may be wrong, so that the broadcast never reaches a server or relay. The port may be in the wrong VLAN, or may be shut down. There may be no relay on the client's subnet, or the relay may point to the wrong server. The server may be switched off, not authorized in Active Directory, blocked by a firewall, or missing a scope for that subnet. Finally, the scope may be **exhausted**: every address is leased and none remain.

You can tell the difference with a packet capture on the client's port, using Wireshark with the filter `dhcp`. If you see Discovers but no Offers, the problem lies between the client and a server. If Offers arrive but the client never sends a Request, look at the client. Compare against the server too: if the server never saw the Discover, the fault is before it, and if it did see it and said nothing, the fault is scope, authorization or the pool.

### The client has the wrong settings

If an address arrives but the network behaves badly, suspect either a wrong option or a **rogue DHCP server**. A rogue server is an unapproved device that answers clients, often a home router that someone plugged into an office socket. It answers faster than the real server because it is closer, and it hands out its own gateway and DNS, which sends traffic to the wrong place or nowhere. The sign is the "DHCP Server" line in `ipconfig /all`: if it is not your server, you have found it. Then find the port it is plugged into and remove it.

A wrong option is easier to spot. If the gateway is wrong, the client reaches its own subnet but not beyond. If DNS is wrong, addresses work but names do not. Compare what the client received with what the scope should deliver.

### Address conflicts and prevention

An **address conflict** appears when two devices claim one address. The usual cause is a device with a hand-set address inside the pool that was never excluded. Windows reports a duplicate address and the client may decline the lease. Cisco routers acting as servers test an address before offering it and record conflicts, which `show ip dhcp conflict` lists. The fix is to exclude the static range, or to move the device to a reservation.

To defend against rogue servers, Cisco switches offer **DHCP snooping**. You tell the switch which ports lead to the real server or relay and mark them **trusted**. On every other port, the switch drops DHCP server messages such as Offer and Ack, so a rogue server plugged into a wall socket is ignored. The switch also builds a table of which address each client received. Snooping is powerful, which is why a common mistake is to turn it on without trusting the uplink to the server: the real Offers are dropped and every client fails.

### Working in order

A method keeps you from guessing, and with three people down at once it also keeps you from fixing the wrong thing. First read the client. Then, if there is no address, capture or check upwards: port and VLAN, then relay, then server, authorization, scope and pool. If the address is wrong, look for a rogue server and then check options. Change one thing at a time, and test after each change so you know which one worked. Applied to Wednesday's three cases, the method separates them quickly: the `169.254` laptop points to the path to the server, the unfamiliar range points to a rogue server, and the duplicate-address warning points to a hand-set device inside the pool.

### In practice

Client-side checks:

```powershell
ipconfig /all
ipconfig /release
ipconfig /renew
```

Server-side checks on Windows:

```powershell
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.30.0
Get-DhcpServerv4Lease -ScopeId 10.20.30.0
Get-DhcpServerInDC
```

The first shows how many addresses are in use and free, the second lists active leases, and the third lists the servers authorized in Active Directory. Router and switch checks on Cisco IOS:

```text
Router# show ip dhcp pool
Router# show ip dhcp binding
Router# show ip dhcp conflict
Switch(config)# ip dhcp snooping
Switch(config)# ip dhcp snooping vlan 30
Switch(config-if)# ip dhcp snooping trust
```

The `show` commands display pool usage, current leases and detected conflicts. The `ip dhcp snooping` commands turn the feature on, enable it for VLAN 30, and, on the interface that leads to the server, mark it trusted.

### Common mistakes

- Replacing cables and rebooting before reading the address the client actually has.
- Assuming the server is at fault when the VLAN on the access port is wrong.
- Enabling DHCP snooping without trusting the uplink toward the server, so every client fails.
- Not reading the "DHCP Server" line in `ipconfig /all`, and missing a rogue server.
- Changing several things at once, then not knowing which one fixed it.

### Key ideas

- Read the client first. A `169.254` address means DORA failed. A wrong server or range means an unexpected server answered.
- No address usually means a wrong VLAN or port, a missing relay, a server that is down or unauthorized, no scope, or an exhausted pool.
- A rogue DHCP server hands out wrong settings. The "DHCP Server" line in `ipconfig /all` reveals it.
- Conflicts come from hand-set addresses inside the pool. Exclude them or reserve them.
- DHCP snooping trusts only the ports toward the real server and drops server replies elsewhere.

### Key terms

- **Scope exhaustion**: no free addresses left in a scope.
- **Rogue DHCP server**: an unapproved server that answers clients.
- **DHCP snooping**: a switch feature that blocks server replies from untrusted ports.
- **Trusted port**: a switch port allowed to carry DHCP server messages.
- **Address conflict**: two devices trying to use the same IP address.
