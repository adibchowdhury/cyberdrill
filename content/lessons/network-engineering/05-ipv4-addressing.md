# Module 5: IPv4 Addressing

IP addresses are how devices find each other across networks, and IPv4 is still what most networks run on. This module explains how an IPv4 address is built, how the network and host parts are separated, which ranges are private or special, how a host decides where to send each packet, and the three ways a packet can be addressed. One small office runs through all five lessons: a workstation at 10.0.10.20 in a network whose router is 10.0.10.1, a file server on a different network at 10.0.20.5, and a web server on the internet at 203.0.113.10.

## Lesson 1: IPv4 address structure

Every device that communicates over a network needs an address, in the same way every house needs one for the post to arrive. In module 2 you saw that the network layer (OSI layer 3, the Internet layer in TCP/IP) uses **IP addresses** to move data across many networks, and that routers read the destination address to choose the next hop. This lesson looks inside the most widely used version, **IPv4**. By the end you will be able to read an address, turn it into binary and back, and explain why the supply of addresses ran short.

{{visual:ipv4-binary}}

Use the diagram to see how each decimal number is really eight binary digits, and watch how switching a single bit changes the number.

### What an address is

An **IPv4 address** is a 32-bit number. A **bit** is one binary digit, a 0 or a 1, and computers store and compare addresses as bits. Reading 32 ones and zeros is hard for people, so the address is split into four groups of eight bits, called **octets**, and each octet is written as an ordinary decimal number. The four numbers are separated by dots. This form is called **dotted decimal**, and it gives addresses such as 10.0.10.20, our workstation.

Because an octet has 8 bits, it can hold 256 different values, from 0 (all bits off) to 255 (all bits on). That is why an address such as 10.0.10.256 is invalid, and why you will never see a number above 255 in an IPv4 address.

### Reading an octet in binary

Each bit position has a fixed value. From left to right they are 128, 64, 32, 16, 8, 4, 2 and 1. Each value is double the one to its right. To convert binary to decimal, add up the values of the positions that hold a 1. Take the octet 00010100, from the last part of the workstation address. The 16 and the 4 are on, so the value is 16 + 4 = 20. Going the other way, to convert 192 to binary, ask from the left whether each position value fits. 128 fits, leaving 64. 64 fits, leaving 0. Every remaining position is 0. The result is 11000000.

Doing this for the whole workstation address, one octet at a time, gives:

| Octet | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Decimal | 10 | 0 | 10 | 20 |
| Binary | 00001010 | 00000000 | 00001010 | 00010100 |

So 10.0.10.20 is the 32-bit number 00001010.00000000.00001010.00010100. The dots are only for people, since the network works with the 32 bits. You may wonder why you need binary at all when you can type decimal into a configuration screen. The reason is that the dividing line between the network part and the host part of an address (lesson 2) falls on a bit boundary, not on a decimal one. Anyone who can convert quickly in binary finds subnetting in the next module far easier, because the work there is moving that boundary and seeing which addresses end up on each side of it. Without binary you are left memorizing results instead of understanding them.

### Interfaces, not devices

An address does not belong to a whole device. It belongs to an **interface**, which is one network connection, such as an Ethernet port or a Wi-Fi adapter. A laptop with Wi-Fi and a wired adapter has two addresses at the same time. A router that connects three networks has an address on each of its three interfaces. When a colleague asks for "the IP of the router", the useful reply is "which interface?" This matters when you read a diagram or a log: an address names one connection, so the same machine can appear under different addresses depending on which network you are looking from.

### Why addresses ran short

With 32 bits there are 2^32 possible addresses, which is about 4.3 billion. When IPv4 was designed in the early 1980s that looked enormous. But every phone, laptop, server, camera and smart television that connects to the internet wants an address, and some of the 4.3 billion are reserved for special uses (lesson 3), so the pool of unused public addresses is long exhausted. Two things followed from this. **NAT** (network address translation), which a later module covers, lets many private devices share a few public addresses. **IPv6** has 128-bit addresses and so many more of them that running out is not a practical concern. IPv6 has its own module, but IPv4 is still on almost every network you will manage, so you must know it well.

### In practice

You will often need to find a device's addresses. On Windows, `ipconfig` lists each adapter with its IPv4 address, subnet mask and default gateway. For one adapter, a typical result looks like this:

```
Ethernet adapter Ethernet:

   IPv4 Address. . . . . . . . . . . : 10.0.10.20
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 10.0.10.1
```

In PowerShell, `Get-NetIPAddress -AddressFamily IPv4` shows every IPv4 address on the machine, one per interface. On Linux, `ip -4 addr` does the same and writes each address with a slash and a number after it, such as `10.0.10.20/24`. Lesson 2 explains what that number means.

Practice binary conversion until it is quick: turn 10, 20, 192, 168 and 255 into binary and back. A few minutes a day makes it feel automatic.

### Common mistakes

- Writing an invalid octet such as 256, or writing an address with only three numbers.
- Assuming a device has only one IP address. Each interface has its own, and one interface can have several.
- Trying to read an address as one big decimal number. It is four separate octets.

### Key ideas

- An IPv4 address is 32 bits, written as four octets in dotted decimal.
- Each octet is 8 bits, from 0 to 255. The bit values are 128, 64, 32, 16, 8, 4, 2, 1.
- Convert binary to decimal by adding the values of the bits that are on.
- An address belongs to an interface, so a device can have many.
- There are about 4.3 billion IPv4 addresses, which is why NAT and IPv6 exist.

### Key terms

- **IPv4 address**: a 32-bit number that identifies an interface on a network.
- **Octet**: 8 bits of an IPv4 address, written as a number from 0 to 255.
- **Dotted decimal**: the standard written form of an IPv4 address, such as 10.0.10.20.
- **Interface**: one network connection on a device, such as an Ethernet port.
- **NAT**: network address translation, which lets private devices share public addresses.

## Lesson 2: Network and host portions

An IP address does two jobs at once. It says which network a device is on, so that routers can send packets toward that network, and it says which device it is on that network. If every address had to be remembered individually, a router would need a line in its table for each device on the internet. Splitting the address in two lets a router keep one line for a whole network. This lesson shows how the split works and how to use it to decide whether two devices share a network.

{{visual:network-host-split}}

Use the diagram to move the dividing line and watch how the network and host portions change.

### Two parts in one address

Every IPv4 address has a **network portion**, which is the same for all devices on one network, and a **host portion**, which is different for each device. A **host** here means any device with an address. Compare two devices in our office: the workstation at 10.0.10.20 and a printer at 10.0.10.77. They share the first three octets, 10.0.10, so they are on the same network. The last octet, 20 and 77, tells them apart. The file server at 10.0.20.5 differs in the third octet, so it is on a different network.

An address alone does not say where the line between the two parts falls. The 24 bits that make up the first three octets are the network part for this office, but a different organization could use the first 16 bits as its network part and the other 16 for hosts. Something else has to say where the split is.

### The subnet mask marks the split

That something is the **subnet mask**, a second 32-bit number written in the same dotted form. In binary, a mask is a run of ones followed by a run of zeros. The ones mark the network portion and the zeros mark the host portion. The mask 255.255.255.0 is 11111111.11111111.11111111.00000000, which is 24 ones and 8 zeros. It is often shortened to its count of ones, the **prefix length**, written after a slash: **/24**. So 10.0.10.20/24 means "this address, with the first 24 bits as the network".

To find which network an address belongs to, a device performs a **bitwise AND** of the address and the mask. AND compares the two numbers bit by bit and gives a 1 only where both are 1. The mask's ones keep the address bits, and its zeros wipe the rest to 0. For the workstation:

```
10.0.10.20   = 00001010.00000000.00001010.00010100
255.255.255.0 = 11111111.11111111.11111111.00000000
AND result   = 00001010.00000000.00001010.00000000 = 10.0.10.0
```

The result, 10.0.10.0, is the **network address**: it names the network itself. Two devices are on the same network exactly when they produce the same network address under the same mask. The printer at 10.0.10.77 also gives 10.0.10.0. The file server at 10.0.20.5 gives 10.0.20.0, which is different.

### Same network or different network

This comparison matters because it decides how traffic moves. Devices on the same network can reach each other directly, with only switches between them. Devices on different networks can talk only through a router. The workstation asks, for every packet it sends, "is the destination on my network?" The answer decides whether the packet goes straight to the destination or to the router. Lesson 4 follows that decision in detail. It also explains why a mistake in one device's mask is so confusing: the device makes this decision alone, using only its own address and mask, and nobody checks that its answer agrees with its neighbors.

### Special addresses inside every network

Two addresses in each network are not given to devices. With all host bits set to 0, you get the network address, 10.0.10.0, which names the whole network. With all host bits set to 1, you get the **broadcast address**, 10.0.10.255, which means "every device on this network" (lesson 5). That leaves the addresses from 10.0.10.1 to 10.0.10.254 for devices.

The number of usable host addresses follows from the number of host bits. A /24 has 32 − 24 = 8 host bits, which give 2^8 = 256 combinations. Take away the network and broadcast addresses and 254 remain. The rule is 2^(host bits) − 2. A /26 has 6 host bits, so 2^6 − 2 = 62 usable addresses, and a /30 has 2 host bits, so 2^2 − 2 = 2. Two cases break the rule. A /31 network has no network or broadcast address and offers two usable addresses, which is meant for a link between two routers (RFC 3021), and a /32 is a single address on its own, often used for one interface on a router. You will meet both later.

### Old classes, and what replaced them

In the early years of IPv4 the mask was implied by the first octet. Addresses beginning 1 to 126 were **Class A** with a fixed 8-bit network part, 128 to 191 were **Class B** with 16 bits, and 192 to 223 were **Class C** with 24 bits. Fixed sizes wasted addresses, because an organization that needed 300 addresses had to take a Class B of 65,534. The system was replaced in the 1990s by **classless** addressing, in which any prefix length can be used and the mask is always stated. You will still hear "a Class C" used for a /24, and the terms appear in certification exams, but you should never assume a mask from an address.

### In practice

Checking whether two hosts share a network is one of the first steps in a connectivity ticket. Say a user at 10.0.10.20 cannot reach a printer that is supposed to be on the same network. Check the printer's address and mask. If it was set by hand to 10.0.11.77/24, its network is 10.0.11.0, which is different, and the two cannot talk directly. The fix is the printer's address, not the user's computer.

A wrong mask causes odd partial failures. If the workstation had mask 255.255.0.0 (/16) instead of /24, it would treat all of 10.0.0.0 to 10.0.255.255 as local and try to reach the file server at 10.0.20.5 directly, without the router. Nothing on the local network answers for that address, so the file server fails, while the printer at 10.0.10.77 still works. When one set of neighbors works and another does not, suspect the mask.

### Common mistakes

- Assigning the network address (such as 10.0.10.0) or the broadcast address (10.0.10.255) to a device.
- Assuming every network is a /24, and so reading the mask from the address.
- Forgetting that the mask must be 1s followed by 0s. A value such as 255.0.255.0 is not a valid mask.

### Key ideas

- An address has a network portion and a host portion. The subnet mask marks where one ends and the other begins.
- A prefix length such as /24 counts the ones in the mask.
- ANDing an address with the mask gives the network address. Two hosts are on the same network if the results match.
- Same network means direct delivery. Different network needs a router.
- Usable hosts = 2^(host bits) − 2, since the network and broadcast addresses are reserved.
- Classful addressing is obsolete. Always state the mask.

### Key terms

- **Network portion / host portion**: the shared part and the device-specific part of an address.
- **Subnet mask**: a 32-bit value whose ones mark the network portion.
- **Prefix length**: the number of ones in the mask, written as /24.
- **Network address**: the address with all host bits 0, which names the network.
- **Broadcast address**: the address with all host bits 1, which reaches every host on the network.
- **Bitwise AND**: comparing two numbers bit by bit and keeping a 1 only where both have one.
- **Classful / classless**: the old fixed-size scheme and the modern scheme with any prefix length.

## Lesson 3: Private, public and special addresses

If every device in every office had a unique address chosen from the 4.3 billion, the addresses would have run out decades ago. The designers solved part of the problem by setting aside ranges that anyone can use inside their own network, as long as those ranges are never used across the internet. This lesson separates addresses into private, public and special groups and gives you a quick way to recognize each, so that when you see an address in a ticket or a log you know what it is.

{{visual:address-classifier}}

Use the diagram to sort addresses into groups and note which ranges belong to which.

### Private addresses

RFC 1918 defines three **private** ranges for use inside organizations:

| Range | Prefix | Addresses |
| --- | --- | --- |
| 10.0.0.0 to 10.255.255.255 | 10.0.0.0/8 | about 16.7 million |
| 172.16.0.0 to 172.31.255.255 | 172.16.0.0/12 | about 1 million |
| 192.168.0.0 to 192.168.255.255 | 192.168.0.0/16 | 65,536 |

Our office uses the first range, which is why the workstation is 10.0.10.20 and the file server 10.0.20.5. Private addresses are free and need no permission, so thousands of organizations use the same ones at the same time. Internet routers are set up not to forward them, which means a private address is only meaningful inside the network that uses it. Watch the middle range, because it is the one people get wrong. It runs from 172.16 up to 172.31 only. An address such as 172.32.0.1 is public.

### Public addresses and how private networks reach the internet

A **public** address is one that is unique across the whole internet and is allocated through registries and internet providers. The web server at 203.0.113.10 in our example is reached by its public address. (That range, 203.0.113.0/24, is reserved for documentation, which is why this course uses it for examples. Real servers never use it.)

How does a workstation with a private address visit a public site? When its traffic leaves the office, a device at the edge, usually the router or firewall, replaces the private source address with one of the company's public addresses and remembers the swap, so it can send replies back to the right workstation. That is **NAT**. The private address never appears on the internet. NAT is covered in a later module. For now remember that private addresses work inside, public ones are used outside, and something translates between the two.

### Why 172.16.0.0/12 stops at 172.31

The middle private range is the one that trips people up, and lesson 2 gives you what you need to see why. The prefix /12 means only the first 12 bits are fixed. The first octet is 172, which is 8 bits. The next 4 bits come from the second octet, whose value is 16, or 0001 0000 in binary. Those 4 bits are 0001, so they are fixed, and the other 4 bits of the octet can hold any value. That gives second octets from 0001 0000 (16) to 0001 1111 (31). An address with a second octet of 32 has the bits 0010 0000, which no longer match, so it falls outside the range. Working it out this way is more reliable than memorizing it.

The three ranges also suit different sizes of network. The 10.0.0.0/8 range offers room to give every site, floor or department its own network, which is why companies use it, and our office is one example. The 192.168.0.0/16 range is common in homes and small offices, and routers sold for home use ship with 192.168.0.0/24 or 192.168.1.0/24. A practical consequence follows. When a remote worker connects to the office by VPN (a secure tunnel to the company network) and the home network also uses 192.168.1.0/24, the same addresses may exist at both ends, and the laptop cannot tell which one is meant. Planning ranges so they do not overlap is easier before the networks are built than after.

### Special-purpose addresses

Several other ranges have fixed meanings. You will meet these often, so learn them:

| Range | Name | Meaning |
| --- | --- | --- |
| 127.0.0.0/8 | Loopback | The device itself. 127.0.0.1 is the usual one. |
| 169.254.0.0/16 | Link-local (APIPA) | Self-assigned when no DHCP server answers. |
| 100.64.0.0/10 | Shared address space | Used by providers between customers and their own NAT (carrier-grade NAT). |
| 224.0.0.0/4 | Multicast | One sender to a group (lesson 5). |
| 0.0.0.0 | This host or any | Source address of a device with no address yet, or "all addresses". |
| 255.255.255.255 | Limited broadcast | Every device on the local network. |

**Loopback** addresses never leave the device. Traffic sent to 127.0.0.1 goes down through the TCP/IP software and straight back up, without touching a network card. A web server on your own machine can be reached at 127.0.0.1 or the name `localhost`.

**Link-local** addresses are the fallback. A device set to receive its address automatically sends a request to a DHCP server (a service that hands out addresses, covered in a later module). If no server answers, Windows picks an address of its own in 169.254.0.0/16, a feature called **APIPA** (Automatic Private IP Addressing). Other systems do the same under the name link-local. These addresses work only on the local network and never receive a gateway, so a device with one can talk to similar neighbors but not to the wider network.

### Reading an address on sight

When you meet an address, ask three short questions. Does it start with 10, or with 192.168, or with 172 and a second number from 16 to 31? Then it is private. Does it start with 127 or 169.254? Then it is loopback or a self-assigned address. Does it start with a number from 224 to 239? It is multicast. Anything else is probably public, apart from a few reserved ranges such as 100.64.0.0/10 and the documentation ranges this course uses. This quick sorting is useful all the time. If a firewall log shows a connection from 10.0.10.20 to 203.0.113.10, you know at once that an inside device is reaching a public server.

### In practice

A user reports that their computer has "no internet", and `ipconfig` shows the address 169.254.17.8 with no default gateway. This tells you the problem before you test anything: the PC asked for an address and got no answer. Look at the things DHCP depends on, which are the cable or Wi-Fi link, the switch port and the DHCP service. Looking at DNS would be wasted time, because the PC has not yet got far enough for DNS to matter.

Running `ping 127.0.0.1` tests only the TCP/IP software on the computer itself, so a reply proves the local stack is working but says nothing about the cable or the network. If it fails, the network software on that computer is damaged, which is rare.

When two companies merge, you may find both used 10.0.0.0/8 and have overlapping addresses. This is common, because private ranges are reused everywhere. Joining the networks means one side has to be renumbered or translated.

### Common mistakes

- Using a public range inside the network because it "looked free". Traffic to the real owner of those addresses then fails, since your devices believe they are local.
- Treating a 169.254 address as a real configuration instead of a sign that DHCP failed.
- Remembering 172.16.0.0/12 as "172.x". Only 172.16 to 172.31 are private.
- Believing a successful ping to 127.0.0.1 shows the network works.

### Key ideas

- The private ranges are 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. They are reused by everyone and are not routed on the internet.
- Public addresses are unique worldwide, and NAT lets private devices use them.
- 127.0.0.0/8 is loopback, 169.254.0.0/16 is self-assigned when DHCP fails, 100.64.0.0/10 is carrier-grade NAT space and 224.0.0.0/4 is multicast.
- A 169.254 address points to a DHCP or link problem.

### Key terms

- **Private address**: an address from a range reserved for internal use, defined in RFC 1918.
- **Public address**: an address that is unique and reachable on the internet.
- **NAT**: translation of private addresses to public ones at the network edge.
- **Loopback**: an address that refers to the device itself.
- **APIPA / link-local**: an address a device gives itself when no DHCP server answers.
- **DHCP**: the service that hands out IP settings automatically.

## Lesson 4: Subnet masks and default gateways

A computer can only send data to another computer if it knows where to send it. When the workstation at 10.0.10.20 wants to reach the printer next door, the data goes straight there. When it wants the file server at 10.0.20.5 or the web server on the internet, the data must go through a router. This lesson explains the three settings a host needs to make those decisions, and the exact steps it follows for every packet.

{{visual:local-or-gateway}}

Use the diagram to follow a packet: first the check against the mask, then either direct delivery or the gateway.

### The three settings a host needs

To communicate beyond its own network, a host needs three settings. The **IP address** identifies it. The **subnet mask** tells it which addresses are on its own network. The **default gateway** is the address of a router on its own network, to which it sends everything else. Our workstation has 10.0.10.20, 255.255.255.0 and 10.0.10.1. The gateway is not a different kind of device. It is a router interface, and the word "gateway" says only what the host uses it for.

### Writing masks

A mask can be written in dotted decimal or as a prefix length, and the two always mean the same. To convert, count ones. Each full octet of ones is 255. A partly filled octet takes the values from the same list as in lesson 1. The octet 11000000 is 192, so a /26, which is 24 ones and then two more, is 255.255.255.192. These are the values you will see most often:

| Prefix | Mask | Host bits | Usable hosts |
| --- | --- | --- | --- |
| /8 | 255.0.0.0 | 24 | 16,777,214 |
| /16 | 255.255.0.0 | 16 | 65,534 |
| /24 | 255.255.255.0 | 8 | 254 |
| /25 | 255.255.255.128 | 7 | 126 |
| /26 | 255.255.255.192 | 6 | 62 |
| /27 | 255.255.255.224 | 5 | 30 |
| /28 | 255.255.255.240 | 4 | 14 |
| /30 | 255.255.255.252 | 2 | 2 |

The next module teaches how to choose and divide these networks. For now, learn to read the table in either direction.

### What the host does with every packet

Whenever the workstation sends a packet, it makes the same decision in order:

1. It takes the destination address and compares it with its own address using the subnet mask (the AND from lesson 2).
2. If the destination is on its own network, it needs the destination's MAC address. It sends an **ARP** request, a broadcast asking "who has 10.0.10.77?", and sends the frame to the MAC address in the reply.
3. If the destination is on another network, it sends the packet to the default gateway. It uses ARP to find the gateway's MAC address, then sends the frame there. The destination IP address stays the one the user asked for, such as 10.0.20.5. Only the frame's destination MAC address is the router's.
4. The router receives the frame, reads the destination IP address, and forwards the packet toward its network.

Take two examples. For the printer at 10.0.10.77, the check shows the same network, so the workstation ARPs for the printer itself. For the web server at 203.0.113.10, the network address would be 203.0.113.0, which does not match 10.0.10.0, so the workstation ARPs for 10.0.10.1 and gives the packet to the router. This is also why the gateway must be on the host's own network. The host must be able to reach it directly and ARP for it, so a gateway outside the host's subnet cannot work.

### When the gateway is wrong

Seeing how it fails helps the rule stick. Suppose the workstation's gateway was typed as 10.0.11.1 by mistake. The workstation applies its mask to 10.0.11.1, gets the network 10.0.11.0, and sees that it is not its own network 10.0.10.0. It cannot reach that address directly, so no packet to the internet can leave. Whether the system accepts such a setting depends on the operating system, but a host that has it fails every time it tries to send beyond the network. The user sees pages that never load while the printer next door works fine, because that traffic never needed a gateway.

The return path matters too. The web server replies to 10.0.10.20 using its own address, mask and gateway, and every router along the way needs a route back to 10.0.10.0/24. A working request needs both directions. So "I can send but get no reply" can be a problem anywhere along the way back, not only at your own settings.

### The default route

The gateway setting is stored as a **default route**, written 0.0.0.0/0. The prefix length of 0 means no bits need to match, so the route matches any destination. It is the last resort: if the destination does not match any more specific route, it goes to the default. A host's routing table is short. It holds one route for its own network, which says "deliver directly", and the default route, which says "send to 10.0.10.1". Routers hold many more routes and always prefer the most specific one that matches, so a route to 10.0.20.0/24 wins over the default.

### DNS is separate

Hosts often have DNS server addresses too, set in the same place, but DNS is a different matter. It turns names into addresses. A host with a working address, mask and gateway can reach any IP address even if DNS is down. This difference is useful when you troubleshoot, since it divides one vague complaint into two checks: if `ping 203.0.113.10` works and `ping www.example.com` fails, the network is fine and the problem is name resolution. If both fail, test the gateway first, and leave DNS until the address test passes.

### In practice

On Windows, `ipconfig` shows the address, mask and gateway. `route print` shows the routing table, and the default route appears as a line with network destination 0.0.0.0, netmask 0.0.0.0 and the gateway address. On Linux, `ip route` prints the table. A typical result:

```
default via 10.0.10.1 dev eth0 proto dhcp metric 100
10.0.10.0/24 dev eth0 proto kernel scope link src 10.0.10.20
```

The first line is the default route, with the gateway after `via`. The second line is the connected network, for which no gateway is needed.

The classic symptom of a missing or wrong gateway is a host that can reach everything on its own network but nothing beyond it. Test in order: ping a local neighbor, ping the gateway, then ping an address on another network. The first failure shows where to look. If the gateway ping fails, check that the gateway address is right and that it is on the host's network.

### Common mistakes

- Setting a default gateway that is not on the host's own network.
- A mask that is too wide, which makes the host believe a remote network is local. It then ARPs for a device that never answers, instead of sending the packet to the gateway.
- Blaming DNS when the real fault is the gateway, or the other way round.
- Setting a mask on a host that differs from the one on the router interface.

### Key ideas

- A host needs an IP address, a subnet mask and a default gateway. A DNS server is also set, but is separate.
- The mask can be written in dotted decimal or as a prefix length.
- For each packet the host checks whether the destination is on its own network. If so it uses ARP for the destination, and if not it uses ARP for the gateway.
- The destination IP address does not change when the packet is sent to the gateway. Only the MAC address does.
- The default route 0.0.0.0/0 matches everything and is used when no more specific route does.

### Key terms

- **Subnet mask / prefix length**: two ways to write the size of the network.
- **Default gateway**: the router on the local network that receives all off-network traffic.
- **Default route**: 0.0.0.0/0, used when nothing more specific matches.
- **ARP**: the protocol that finds the MAC address belonging to an IP address on the local network.
- **Routing table**: the list of routes a host or router uses to choose where to send a packet.

## Lesson 5: Unicast, broadcast and multicast

Sending a packet to one device is the simplest case, but networks also need to reach every device at once, or a chosen group. A new computer has to find a DHCP server before it has any address. A router needs to talk to other routers without knowing their addresses. A video feed may need to reach fifty screens without being sent fifty times. IPv4 handles these cases with different kinds of destination address. This lesson explains each kind, what it is used for and what it costs the network.

{{visual:traffic-types}}

Use the diagram to see how many receivers each type reaches and how the traffic spreads.

### Unicast: one sender, one receiver

**Unicast** is the ordinary case. The destination address belongs to one interface, and the packet is meant for that interface only. Web browsing, email, file sharing and remote administration are all unicast. When the workstation at 10.0.10.20 opens a page from 203.0.113.10, every packet has a single source and a single destination. Almost all traffic on a network is unicast, and it is the only kind that crosses the internet in general. Unicast also scales well, because only the two devices at the ends spend any effort on a conversation, and the switches in between forward each frame only toward its destination.

### Broadcast: one sender, everyone on the network

A **broadcast** is a packet addressed to every host on a network. There are two forms. The **directed broadcast** uses the broadcast address of a particular network, such as 10.0.10.255 for our office network, from lesson 2. The **limited broadcast**, 255.255.255.255, means "everyone on the network I am connected to", whatever its address. At layer 2, a broadcast frame is sent to the MAC address FF-FF-FF-FF-FF-FF, which every network card accepts, and a switch passes it out of every port in the same network.

You have already met two broadcasts. The ARP request in lesson 4 ("who has 10.0.10.77?") is a broadcast, because the sender does not know the MAC address of the one it needs. And a DHCP client that has no address yet sends its first message from the source address 0.0.0.0 to 255.255.255.255, so that any DHCP server on the network can hear it.

Broadcast is useful but limited. Every device on the network has to receive and examine each broadcast, even if the message is not for it. A few are no trouble, but on a large network with a fault such as a loop, they can overwhelm devices. Routers solve this by **not forwarding broadcasts**. The area reached by a broadcast is called a **broadcast domain**, and each network, or each VLAN on a switch, is its own domain. This keeps the noise local. It also means a service that depends on broadcasts, such as DHCP discovery, does not work across a router unless the router is told to pass it on. That job belongs to a DHCP relay, which a later module covers.

### Multicast: one sender, a group

**Multicast** sends one packet to a group of devices that asked to receive it, and to nobody else. Multicast uses the range 224.0.0.0/4, which runs from 224.0.0.0 to 239.255.255.255. A group address does not belong to any single device. Instead, devices **join** a group, telling the network "I want traffic for this address".

Some groups have fixed, well-known purposes. The routing protocol OSPF, which you will study later, uses 224.0.0.5 so that routers on a link can find each other without being configured with each other's addresses. Many discovery protocols use multicast too, and so do video streaming and financial data feeds. The main benefit is efficiency. A sender transmits one copy, and the network duplicates it only where paths to receivers divide. Sending the same stream to fifty receivers by unicast would need fifty copies.

Hosts use a protocol called **IGMP** (Internet Group Management Protocol) to tell the local router and switches which groups they want to join. Without any extra feature, a switch treats multicast like broadcast and sends it out of every port, so devices that did not ask for it still receive it. A switch with **IGMP snooping** listens to the join messages and sends each group's traffic only to the ports that asked.

### Anycast

A fourth term appears in the field. **Anycast** is not a different kind of address. It is a way of using ordinary unicast addresses, in which the same address is given to several servers in different places, and routing delivers each packet to the nearest of them. Public DNS services and content networks use it to answer quickly from nearby and to keep working if one site fails. As a user you do not see anything different, but it explains why two people in different cities can reach the same address and get different servers.

### In practice

A user connects a laptop to a new network and gets no address. Because DHCP discovery is a broadcast, it works only inside one broadcast domain. If the DHCP server is in a different network, you need a relay on the router, so check that first. If the server is on the same network and the laptop still gets nothing, look at the link and the DHCP service instead.

If a camera system or music system is slowing the whole network, and every device's network light blinks constantly, the cause is often multicast reaching every port because IGMP snooping is off on the switches. The cure is a setting on the switches, not a new cable.

Broadcasts appear when you capture traffic. In a capture on our office network you would see the ARP requests with destination FF-FF-FF-FF-FF-FF, and a short time after the workstation boots, its DHCP request going to 255.255.255.255. Seeing them shows how much of a network's quiet background work is broadcast.

### Common mistakes

- Expecting a broadcast-based service to work across a router with no relay.
- Mixing up a network's own broadcast address (10.0.10.255) with the limited broadcast 255.255.255.255.
- Thinking multicast needs no configuration. Without IGMP snooping, switches flood it to every port.
- Calling anycast a separate address type. It is a way of deploying ordinary addresses.

### Key ideas

- Unicast goes to one receiver and carries nearly all traffic.
- Broadcast goes to every host in the broadcast domain. ARP and DHCP discovery depend on it, and routers do not forward it.
- Multicast uses 224.0.0.0/4 and reaches only the devices that joined the group.
- IGMP lets hosts join groups, and IGMP snooping lets switches send multicast only where it is wanted.
- Anycast gives one address to several servers, and routing picks the nearest.

### Key terms

- **Unicast**: one sender to one receiver.
- **Broadcast**: one sender to every host in the broadcast domain.
- **Broadcast domain**: the set of devices that receive each other's broadcasts.
- **Multicast**: one sender to a group of receivers that joined it.
- **IGMP**: the protocol hosts use to join multicast groups.
- **IGMP snooping**: a switch feature that limits multicast to the ports that asked for it.
- **Anycast**: the same address on several servers, reached by the nearest.
