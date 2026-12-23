# Module 7: IPv6 Addressing

IPv6 is already running on most phones, many home networks and every major cloud provider, and more businesses adopt it each year. This module explains why IPv6 exists, how to read and shorten its addresses, the address types you will see, how hosts get addresses automatically, and how IPv6 runs alongside IPv4. One example runs through all five lessons: Brightwell Accounting, a 40-person office whose internet provider has just offered it IPv6. Brightwell's addresses in this module use the prefix `2001:db8::/32`, which is reserved for documentation, so you can copy the examples into a lab without colliding with a real network.

## Lesson 1: Why IPv6 exists

Every device that talks across the internet needs an address, and IPv4 does not have enough of them. This lesson explains the shortage, what IPv6 changes to fix it, and what else changes along the way. By the end you should be able to tell a colleague why a network adopts IPv6, say which assumptions from IPv4 stop being true, and check whether a computer you are standing at already uses it.

### The problem: IPv4 ran out

An IPv4 address is a 32-bit number, so there are at most 2³², about 4.3 billion, of them. That sounded enormous when the protocol was designed, but there are far more phones, laptops, servers, cameras and sensors than that today, and many people own several devices. The central registry for addresses handed out its last free blocks to the regional registries in 2011, and the regional registries have since run low or out. A company that wants new IPv4 addresses today has to buy or lease them from someone who has spare ones.

The industry coped with two workarounds. The first is private addressing: most organizations number their internal devices from reserved ranges that are not routable on the internet. The second is **NAT**, network address translation, in which a router rewrites the addresses of many private devices so that they all share one public address. These workarounds keep IPv4 going, but they have a cost. A device behind NAT cannot easily be reached from outside, some applications break, and troubleshooting means working out which translation a packet went through. Brightwell's 40 staff already share a single public IPv4 address behind NAT, and that works. Add every phone, printer, camera and thermostat and the workaround becomes more and more awkward.

### What IPv6 changes

**IPv6** was designed as the lasting replacement. Its address is 128 bits long, which allows about 3.4 × 10³⁸ addresses. That is not just more of the same. It is enough that every device in the world can have its own globally unique address, and that a single home or a small office can be given more addresses than the whole IPv4 internet. Because there is no shortage, the main reason for NAT disappears: each device keeps its own address from end to end. Do not mistake this for a loss of security. Hiding addresses behind NAT was never a security feature in itself. Protection comes from the **firewall**, which decides what may enter a network, and a firewall works just as well when the addresses behind it are public.

IPv6 also tidies several parts of IPv4. It has **no broadcast**, the message that IPv4 sends to every device on a network. Instead it uses **multicast**, where a message goes only to the devices that have asked to receive it, which wastes less of everyone's time. Hosts can **configure themselves** with an address without a server, using a mechanism called SLAAC that Lesson 4 explains. The packet header has a fixed size of 40 bytes with no checksum to recalculate, which makes it simpler for a router to forward. And routers no longer split large packets in transit: the sending host works out how large its packets may be, which keeps the routers' work small.

### Why you cannot just switch

IPv4 and IPv6 are separate protocols. A device that speaks only IPv6 cannot talk directly to a server that speaks only IPv4, and the reverse. Because the whole internet cannot change on one day, the two have to live side by side for many years. The usual arrangement is **dual stack**, where a device has both an IPv4 and an IPv6 address and uses whichever the other side supports. Lesson 5 covers the methods for networks where that is not possible. For you, the practical point is that most networks you manage already carry some IPv6 traffic, whether or not anyone configured it: modern operating systems turn it on by default and use it when a router offers it.

### Seeing IPv6 on a computer

The commands you already know show it. On Windows, `ipconfig` lists an "IPv6 Address" for each adapter that has one. On Linux, `ip -6 addr` shows only the IPv6 addresses. An address beginning with `fe80` is normal on every adapter and does not prove that IPv6 works beyond the local network, which Lesson 3 explains.

```
C:\> ipconfig

Ethernet adapter Ethernet:
   IPv6 Address. . . . . . . . . . . : 2001:db8:b17e:10:6c3a:91ff:fe0d:42a1
   Link-local IPv6 Address . . . . . : fe80::6c3a:91ff:fe0d:42a1%12
   IPv4 Address. . . . . . . . . . . : 192.168.10.25
   Default Gateway . . . . . . . . . : fe80::1%12
                                       192.168.10.1
```

This laptop has both protocols, so it is dual stack. It has a public-style IPv6 address, a link-local one, an IPv4 address and a default gateway for each protocol.

### In practice

- Before changing anything, find out what a network already does. A packet capture or the router's IPv6 interface list often shows IPv6 in use on a network that was believed to be IPv4-only.
- To check a machine, run `ipconfig` on Windows or `ip -6 addr` on Linux and look for an address that does not start with `fe80`. An address that starts with 2 or 3 is a global address, which is the sign of working IPv6 beyond the local link; one that starts with `fd` is a private unique local address.
- When the provider offers IPv6, ask which prefix they will assign and how large it is. A /56 or /48 gives you plenty of room to number every VLAN.

### Common mistakes

- Disabling IPv6 on Windows computers to "fix" a problem. Microsoft does not recommend it, and some components of the operating system expect IPv6 to be present. Find the real cause instead.
- Writing firewall rules for IPv4 only while IPv6 is active. Traffic then passes unfiltered over IPv6.
- Thinking that removing NAT makes a network less safe. It is the firewall rules that matter.

### Key ideas

- IPv6 addresses are 128 bits, enough for every device to have a globally unique address.
- With no address shortage, NAT is not needed. Security comes from firewalls, not from hiding addresses.
- IPv6 has no broadcast, uses multicast, lets hosts configure themselves and has a simpler, fixed-size header.
- IPv4 and IPv6 are not compatible, so they run side by side or are translated.

### Key terms

- **IPv6**: the 128-bit successor to IPv4.
- **NAT**: rewriting private addresses to a shared public one, used to stretch IPv4.
- **Multicast**: sending to a group of devices that have asked to receive.
- **Dual stack**: running IPv4 and IPv6 together.

## Lesson 2: IPv6 address format and shortening

An IPv6 address such as `2001:0db8:b17e:0010:0000:0000:0000:0001` looks like a wall of characters, and you will be typing them into router configurations, firewall rules and DNS records. A mistyped character can silently send traffic nowhere. By the end of this lesson you should be able to read an address, shorten it correctly, expand a shortened one in your head, and say how much of it is the network and how much is the device.

### Reading an address

An IPv6 address is 128 bits. Writing that in binary would be unreadable, so it is written in **hexadecimal**, base 16, which uses the digits 0 to 9 and the letters a to f. One hex digit stands for 4 bits. The 128 bits are cut into eight groups of 16 bits each. Each group is four hex digits and the groups are separated by colons, for example `2001:0db8:b17e:0010:0000:0000:0000:0001`. A group of 16 bits is sometimes called a **hextet**. Letters can be upper or lower case, and lower case is the recommended form.

### The two shortening rules

Most addresses contain a lot of zeros, so there are two rules for writing them shorter. They are optional but everyone uses them, so you must be able to read them.

**Rule 1: drop the leading zeros in each group.** `0db8` becomes `db8`, `0010` becomes `10`, and `0000` becomes a single `0`. Only leading zeros go. Trailing zeros are part of the number: `db80` is a different value from `db8`. Applied to the address above, you get `2001:db8:b17e:10:0:0:0:1`.

**Rule 2: replace one run of consecutive all-zero groups with `::`.** The three `0` groups in the middle collapse, giving `2001:db8:b17e:10::1`. The double colon means "enough zero groups to make the total eight". Because a computer works out the number of zero groups from how many groups are missing, `::` may appear **only once** in an address. If it appeared twice, there would be no way to tell how many zero groups each stood for. If two runs of zeros exist, shorten the longer one. If they are equal, shorten the first. A single group of zero is not worth replacing with `::`, and the standard says not to.

Expanding is the same in reverse. Take `2001:db8:a::1`. Count the groups you can see: `2001`, `db8`, `a` and `1` make four. Eight are needed, so `::` stands for four zero groups, and the full address is `2001:0db8:000a:0000:0000:0000:0000:0001`. Checking an address this way before you paste it into a firewall rule takes ten seconds and prevents mistakes.

{{visual:ipv6-shortener}}

Follow the diagram to apply both rules to the same address in turn, and see which groups disappear at each step.

### Prefix length and the /64 rule

An IPv6 address also has a **prefix length**, written after a slash, which says how many of the first bits identify the network. It works the same way as the CIDR notation you know from IPv4. In `2001:db8:b17e:10::1/64`, the first 64 bits, `2001:db8:b17e:10`, are the network prefix, and the last 64 bits, `::1`, identify the interface on it.

Almost every LAN is a **/64**. This is not an arbitrary habit. Automatic address configuration needs 64 bits for the interface part, so a smaller LAN subnet would break it. That leaves a simple plan for allocating addresses. A provider usually gives a business a /48, a /56 or a /60. A /48 contains 65,536 separate /64 subnets, one for each VLAN, with room to spare. Brightwell, given `2001:db8:b17e::/48`, can number its staff VLAN `2001:db8:b17e:10::/64`, its server VLAN `2001:db8:b17e:20::/64` and its guest VLAN `2001:db8:b17e:30::/64`, changing only the fourth group. There is no need to count host bits as you do when you subnet IPv4. The prefix `2001:db8::/32` is reserved for documentation and examples and is never routed on the internet.

### Typing addresses correctly

A colon already has meaning in a web address, where it separates a port number. To write an IPv6 address in a browser, put it in square brackets: `https://[2001:db8:b17e:20::10]` or, with a port, `https://[2001:db8:b17e:20::10]:8443`. Command-line tools such as `ping` and `ssh` take the address without brackets, because they already know that what follows is a host. Copying an address from a log into a browser without the brackets is a common reason a page "does not load", and the browser may treat the text as a search instead. The same care applies in configuration files: some programs expect brackets when an address and a port are written together, and some expect the bare address, so check the documentation of the program you are configuring. Keep one convention in your own notes, the shortened lower-case form, so that searching for an address in a log or a document finds every mention of it.

### In practice

- Shorten an address you were given before comparing it with another: `2001:0DB8:B17E:0010:0000:0000:0000:0001` and `2001:db8:b17e:10::1` are the same address.
- When a firewall rule seems to ignore a server, expand both addresses fully. A dropped digit or a `::` in the wrong place is a common cause.
- To list the IPv6 addresses on a Cisco router interface, `show ipv6 interface brief` prints each one in its shortened form.

### Common mistakes

- Using `::` twice in one address.
- Dropping trailing zeros instead of leading zeros. `db80` is not `db8`.
- Subnetting LANs smaller than /64, which breaks automatic addressing.
- Reading `::` as a single zero group. It can stand for anything from one to seven groups.

### Key ideas

- An address is eight groups of four hex digits separated by colons, 128 bits in all.
- Rule 1 drops leading zeros in each group. Rule 2 replaces one run of zero groups with `::`, only once.
- The prefix length says how many bits are the network. LAN subnets are almost always /64.
- A /48 holds 65,536 /64 subnets, and `2001:db8::/32` is reserved for documentation.

### Key terms

- **Hexadecimal**: base 16, using the digits 0 to 9 and the letters a to f.
- **Hextet**: one 16-bit group of an IPv6 address.
- **Prefix length**: the number of leading bits that identify the network.
- **/64**: the standard IPv6 LAN subnet size.

## Lesson 3: Global, link-local and unique local addresses

Open the network settings on an IPv6 computer and you will find more than one address on the same adapter, which seems wrong if you are used to IPv4's one address per adapter. They are there on purpose. Each has a different reach, and the first digits tell you which. By the end of this lesson you should be able to look at an address, name its type and say how far it can travel, and understand why a laptop with only an `fe80` address cannot reach the internet over IPv6.

### Unicast, multicast and scope

Most traffic is **unicast**: one sender and one receiver, addressed to a single interface. A **multicast** address stands for a group, and every interface that has joined the group receives the packet. IPv6 has no broadcast, so multicast takes over its jobs, such as finding all the routers on a link. The type of an address is determined by its leading bits. Memorize the common prefixes, because you will use them constantly. Reading the prefix is the fastest way to understand what you are looking at in a configuration or a packet capture: an address starting with `2` is public, `fe80` is local to the cable, `fd` is private, and `ff` is a group. Anything else you meet in a lab or at work is almost certainly one of these, or a special case that the documentation for your device will list.

| Prefix | Type | Reach |
| --- | --- | --- |
| `2000::/3` (starts with 2 or 3) | Global unicast | The whole internet |
| `fe80::/10` | Link-local | One link only |
| `fc00::/7` (in practice `fd00::/8`) | Unique local | Inside your organization |
| `ff00::/8` | Multicast | A group of devices |
| `::1/128` | Loopback | The device itself |
| `::/128` | Unspecified | "No address yet" |

### Global unicast: the public address

A **global unicast** address is routable on the internet, the equivalent of a public IPv4 address. It is built from the prefix your provider assigned and the rest chosen by the device. On Brightwell's staff VLAN, a laptop might hold `2001:db8:b17e:10:6c3a:91ff:fe0d:42a1`. Anyone on the internet can send packets to it, which is why the firewall in front of the network matters. The first 48 bits come from the provider, the next 16 identify the VLAN, and the last 64 identify the device, so the address tells you at a glance which subnet it belongs to. A device can hold several global addresses at once, for example a stable one for incoming connections and temporary ones for browsing, and that is normal.

### Link-local: the address every interface has

A **link-local** address begins with `fe80` and exists on every IPv6 interface, whether or not the network has any other IPv6 configuration. The device makes it for itself the moment the interface starts. It works only on the directly connected link, and routers never forward packets sent to it. That is exactly what it is for. IPv6 uses link-local addresses for the basic conversations that make a link work: finding neighbors, receiving router announcements and exchanging routing protocol messages. For the same reason, the default gateway shown on a host is often the router's link-local address, such as `fe80::1`. The router needs no global address for hosts to send it traffic.

Link-local addresses repeat. Every link in the building has devices with `fe80::` addresses, and a laptop with two network adapters has an `fe80` address on each. When you ping one, the computer needs to be told which link to use, so you append a **zone index**, a `%` and an identifier. On Windows the identifier is the interface number shown by `ipconfig`, for example `ping fe80::1%12`. On Linux it is the interface name, such as `ping fe80::1%eth0`. Forgetting it is the usual reason a link-local ping fails.

### Unique local: private addresses

A **unique local address (ULA)** is the IPv6 equivalent of private IPv4 ranges such as `10.0.0.0/8`. It is meant for use inside an organization and is not routed on the internet. In practice ULAs begin with `fd`, followed by a 40-bit random number that you generate for your organization, so that two organizations that later merge their networks are very unlikely to have chosen the same prefix. Use them where devices must talk inside the network and must never be reachable from outside, such as an internal management network. Most hosts also keep a global address for the internet, and when a host has both a unique local and a global address, it chooses the best source address for each destination: the unique local one for internal servers, the global one for the internet.

{{visual:ipv6-address-types}}

Follow the diagram and notice how far each type reaches, from link-local on one cable, to unique local across the organization, to global across the internet.

### Multicast addresses you will meet

Multicast addresses begin with `ff`. Two are worth remembering: `ff02::1` reaches every device on the link, and `ff02::2` reaches every router on the link. The `02` in them means the scope is link-local, so the packets never leave the link. This is how a host asks "is there a router here?" without knowing any router's address. There is a third kind you will see in captures, the **solicited-node** multicast address beginning `ff02::1:ff`, which a host uses to find one particular neighbor without disturbing every other device on the link. Because only the devices whose addresses end in the same last 24 bits listen for it, it does the job that an ARP broadcast does in IPv4, at a fraction of the cost to everyone else. You do not configure these addresses yourself, and an interface joins them automatically as soon as it has an address.

### In practice

- `ping ::1` tests the IPv6 software on the computer itself, without using the network.
- Run `ipconfig` and read each address by its prefix. A "Link-local IPv6 Address" starting with `fe80` is normal on every adapter. If it is the only IPv6 address on an adapter, the host has no global IPv6 connectivity.
- On a Cisco router, `show ipv6 interface brief` lists the link-local `FE80::` address and any global address of each interface, which tells you in one glance whether an interface is configured.

```
Router# show ipv6 interface brief
GigabitEthernet0/0   [up/up]
    FE80::1
    2001:DB8:B17E:10::1
```

### Common mistakes

- Treating an `fe80` address as proof that IPv6 works end to end. It only proves the link is up.
- Forgetting the zone index when pinging a link-local address.
- Using a unique local address and then being puzzled that it cannot be reached from the internet. That is its purpose.

### Key ideas

- An interface has several IPv6 addresses at once, each with its own reach, recognized by its prefix.
- Global unicast (`2000::/3`) is internet-routable. Link-local (`fe80::/10`) is automatic and stays on one link. Unique local (`fd00::/8` in practice) is private.
- Multicast (`ff00::/8`) replaces broadcast. `ff02::1` is all nodes and `ff02::2` is all routers on the link.
- Link-local addresses repeat on every link, so commands need a zone index such as `%12` or `%eth0`.

### Key terms

- **Global unicast**: a routable public IPv6 address.
- **Link-local**: an `fe80` address valid on one link only.
- **Unique local**: a private IPv6 address, normally beginning with `fd`.
- **Zone index**: the `%` suffix that names the interface for a link-local address.

## Lesson 4: SLAAC and DHCPv6

Brightwell has dozens of laptops and phones that should get an IPv6 address the moment they join the network, with nobody typing anything. In IPv4 that job belongs to DHCP. IPv6 has its own, more flexible way, in which the router announces the network and each device builds its own address. By the end of this lesson you should be able to follow what happens when a host joins an IPv6 network, choose between SLAAC and DHCPv6, and diagnose a host that has only a link-local address.

### The router announces the network

When a computer joins an IPv6 network, it already has a link-local address. It uses that to send a **Router Solicitation**, a multicast message to `ff02::2` that means "is there a router on this link?" Routers also send announcements at regular intervals without being asked. The reply is a **Router Advertisement (RA)**, and it carries the information a host needs: the network prefix of the link (for example `2001:db8:b17e:10::/64`), the router's address to use as the default gateway, and flags that tell hosts how to get the rest of their configuration. A router sends RAs only when IPv6 routing is enabled on it. On a Cisco router that is the global command `ipv6 unicast-routing`.

### SLAAC: addresses without a server

**SLAAC**, Stateless Address Autoconfiguration, lets the host build its own address from the prefix in the RA. The host takes the advertised /64 prefix and adds a 64-bit **interface identifier** of its own. The old method derived this identifier from the network card's MAC address, which means the same value follows a laptop to every network it visits and makes it traceable. Modern operating systems avoid that by generating a random identifier, and they rotate temporary ones for outgoing connections as a privacy measure. That is why a Windows computer often shows both an "IPv6 Address" and a "Temporary IPv6 Address".

Before using the address, the host checks that no one else already holds it, by sending a neighbor message for it and waiting to see whether anyone answers. This is **duplicate address detection**. No server is involved, and no server keeps a record of who has which address. That is what "stateless" means, and it is why SLAAC is the simplest option. The cost is that nobody can say afterwards which device held which address at a given time, unless you collect that from the network. For a small office this is acceptable. For a regulated environment, where an auditor may ask which device used an address on a given afternoon, you will want logs from the switches' neighbor tables or a DHCPv6 server that records leases. Deciding this before the rollout is much easier than adding it afterwards, because by then every device has already built its own address.

### DHCPv6: when you want a server

The RA contains two flags that choose what else the host asks for. When neither is set, the host relies on SLAAC alone. With **stateless DHCPv6**, the host still builds its address with SLAAC but asks a DHCPv6 server for extra settings such as DNS servers. With **stateful DHCPv6**, the server assigns the addresses, as DHCP does in IPv4, and keeps a record of the leases. Organizations that must log which device had which address often choose the stateful method. One detail is a favorite exam question and a frequent cause of faults: **DHCPv6 does not provide a default gateway**. The gateway always comes from the RA. Another is that some devices, notably Android, do not support DHCPv6 addressing at all, so a network that depends on it may leave them without an address. For that reason, many networks keep SLAAC switched on for addresses and use DHCPv6 only for extras such as DNS settings, so every device gets an address.

### Neighbor Discovery replaces ARP

IPv4 uses ARP to find the MAC address that belongs to an IP address on the same link. IPv6 uses the **Neighbor Discovery Protocol (NDP)**, which is built on ICMPv6 messages. The idea is the same: a host sends a **Neighbor Solicitation** asking who owns an address, and the owner answers with a **Neighbor Advertisement** giving its MAC address. The same mechanism performs duplicate address detection. Each host keeps a **neighbor cache** of the addresses it has recently resolved, and entries age out if they are not used. When the cache entry for the gateway disappears or goes wrong, a host may lose its connection beyond the LAN even though the router is working. Looking at the table with the commands in the next section is how you see this.

{{visual:slaac-sequence}}

Follow the diagram from the solicitation to the advertisement to the host building its address, and note which messages come from the host and which from the router.

### In practice

- A host that has only a link-local address is not receiving RAs. Check that the router has IPv6 routing enabled and an IPv6 address on that VLAN's interface, and that no switch feature is blocking the messages.
- To see the IPv6 neighbor table, the equivalent of the ARP table, use `Get-NetNeighbor -AddressFamily IPv6` in Windows PowerShell or `ip -6 neigh` on Linux.
- To enable IPv6 on a Cisco router interface, use `ipv6 unicast-routing` once, and then on the interface `ipv6 address 2001:db8:b17e:10::1/64`. Hosts on that link will then build addresses in that prefix.
- A **rogue RA**, from a misconfigured laptop or a home router someone plugged in, can make hosts adopt the wrong gateway. A switch feature called RA Guard blocks RAs from ports that should not send them.

### Common mistakes

- Expecting DHCPv6 to hand out the default gateway. It never does.
- Ignoring IPv6 RAs on a network you thought was IPv4-only. If anything on it sends RAs, hosts will use them.
- Choosing stateful DHCPv6 and then finding that some devices do not take part.

### Key ideas

- Routers send Router Advertisements with the prefix, the default gateway and flags for how hosts should configure themselves.
- SLAAC lets a host build its own address from the /64 prefix and a random interface identifier, with no server.
- Stateless DHCPv6 adds settings such as DNS, and stateful DHCPv6 assigns addresses. The gateway always comes from the RA.
- Neighbor Discovery replaces ARP and also checks that an address is not already in use.

### Key terms

- **Router Advertisement**: a router's message with the prefix, gateway and configuration flags.
- **SLAAC**: hosts building their own addresses from the advertised prefix.
- **DHCPv6**: a server that assigns IPv6 addresses or settings.
- **NDP**: Neighbor Discovery Protocol, the IPv6 replacement for ARP.
- **Duplicate address detection**: the check that no other device uses the address.

## Lesson 5: Dual stack and transition methods

Brightwell cannot switch to IPv6 overnight. Its accounting software supports only IPv4, some clients' servers have no IPv6 address, and the provider's IPv6 service has only just started. For years the office will need both protocols working at once. By the end of this lesson you should be able to describe how dual stack works, name the other methods used when it is not possible, and test which protocol a connection actually uses.

### Dual stack: both protocols at once

In **dual stack**, every device and every network interface has both an IPv4 and an IPv6 address, and the network forwards both. It is the simplest approach and the one to use wherever you can. A dual stack host asks DNS for a server's addresses. DNS keeps an **A record** for an IPv4 address and an **AAAA record** (pronounced "quad-A") for an IPv6 address. If the server has both, the host gets both back. By default, an operating system prefers IPv6 when both are available, and it falls back to IPv4 if the IPv6 attempt fails. Modern clients try the two almost in parallel, in a method called Happy Eyeballs, so a broken IPv6 path costs the user a fraction of a second, not a long wait.

This arrangement has a consequence that surprises people. You have two networks to look after, with two sets of addresses, two routing tables and two sets of firewall rules. A server may be reachable and well protected over IPv4, and reachable but unprotected over IPv6, because someone wrote rules only for IPv4. The same holds for monitoring: if the checks that tell you a service is up only test the IPv4 address, the service can be down over IPv6 for days without anyone knowing. When you add IPv6 to a network, go through every place where IPv4 addresses are written down, such as firewall rules, access lists, DNS records, monitoring checks and the documentation, and decide for each whether it needs an IPv6 equivalent. Every IPv6 rollout must include the same security: firewall rules, logging and monitoring for IPv6, not just IPv4.

### Tunneling: crossing a network that lacks IPv6

Sometimes two IPv6 networks are separated by a network that carries only IPv4. **Tunneling** solves this by putting the whole IPv6 packet inside an IPv4 packet at one end, carrying it across, and unwrapping it at the other end. The IPv4 network sees ordinary IPv4 traffic and does not need to understand IPv6. It works, but it adds overhead and another thing to configure and fail. Tunnels are therefore a temporary measure to be removed when the network in the middle gains IPv6. Some older automatic tunneling methods, such as 6to4, have been retired and should not be used in new designs.

### Translation: IPv6-only clients and IPv4-only servers

The opposite problem is growing. Some networks, especially mobile ones, run IPv6 only, because giving every phone an IPv4 address is expensive. Those phones still need to reach the many servers that speak only IPv4. **NAT64** is a translator that sits between the two: it converts an IPv6 packet from the phone into an IPv4 packet for the server, and the reply back. It works together with **DNS64**, a DNS service that invents an AAAA answer for a server that has only an A record, pointing at the translator, so that the phone sends the traffic to the right place without knowing anything about it. For a small office this is rarely needed, but you will meet it when you support mobile users. A problem you may see is an application that passes a literal IPv4 address, such as `203.0.113.5`, instead of a name. With DNS64 there is no AAAA answer to rewrite in that case, so the connection fails on an IPv6-only network. That is one reason developers are told to use names, not fixed addresses, in programs.

### Which protocol is a connection using?

When something is slow for only some users, the answer is often that IPv6 works poorly for them and the client falls back to IPv4 after a delay. To find out which protocol is used, test each one separately. On Windows, `ping -4 server.example.com` forces IPv4 and `ping -6 server.example.com` forces IPv6. `nslookup -type=AAAA server.example.com` shows whether the name has an IPv6 address at all. On Linux the equivalents are `ping -4`, `ping -6` and `dig AAAA server.example.com`. Compare the two results side by side: the same name should answer on both, with similar times.

### In practice

- A web application is slow for some staff but not others. Compare `ping -4` and `ping -6`. If only IPv6 fails or is slow, the IPv6 path has a fault, and the clients are waiting before falling back to IPv4.
- Before you publish an AAAA record for a service, test the service from an IPv6-only connection. A record that points at an address that does not work makes things worse for every IPv6 user.
- `Test-NetConnection server.example.com -Port 443` in PowerShell shows the remote address it used, which tells you which protocol the connection took. If the remote address in the result contains colons, the connection used IPv6. If it has dots, it used IPv4. Repeat the test from another computer or another network to see whether the difference follows the client or the server, and keep a note of both results when you pass a case to the provider.

### Common mistakes

- Enabling IPv6 routing without matching firewall rules.
- Publishing AAAA records for a service that does not actually work over IPv6.
- Leaving a temporary tunnel in place for years, and forgetting that it is a point of failure.
- Treating IPv6 problems as mysterious when a separate `ping -6` test would show them at once.

### Key ideas

- Dual stack runs IPv4 and IPv6 side by side and is the simplest and most common approach.
- DNS returns A records for IPv4 and AAAA records for IPv6, and clients prefer IPv6 and fall back to IPv4.
- Tunneling carries IPv6 across an IPv4-only network. NAT64 with DNS64 lets IPv6-only clients reach IPv4-only servers.
- Every IPv6 rollout needs equivalent security, monitoring and logging for IPv6.

### Key terms

- **Dual stack**: running both protocols in parallel.
- **AAAA record**: a DNS record that holds an IPv6 address.
- **Tunneling**: carrying one protocol's packets inside the other's.
- **NAT64 / DNS64**: translation that lets IPv6-only clients reach IPv4-only services.
