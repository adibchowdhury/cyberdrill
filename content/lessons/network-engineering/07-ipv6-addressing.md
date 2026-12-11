# Module 7: IPv6 Addressing

IPv6 is already running on most phones, many home networks and every major cloud provider, and more businesses adopt it each year. This module explains why IPv6 exists, how to read and shorten its addresses, the address types you will see, how hosts get addresses automatically, and how IPv6 runs alongside IPv4.

## Lesson 1: Why IPv6 exists

IPv4's 4.3 billion addresses ran out long ago. **IPv6** was designed to solve that permanently, and to simplify some things IPv4 had to work around.

### Key ideas
- IPv6 addresses are **128 bits**, giving about 3.4 × 10³⁸ addresses: enough for every device to have a globally unique address.
- With enough addresses, **NAT is not needed** for address shortage. Security comes from firewalls, not from hiding addresses.
- IPv6 has **no broadcast**. It uses multicast instead, which reduces unnecessary traffic.
- Hosts can **configure themselves** automatically (SLAAC).
- The header is simpler and fixed in size, which makes forwarding efficient.
- IPv4 and IPv6 are not directly compatible: they run side by side or are translated.

### In practice
- Check whether a Windows machine has IPv6: `ipconfig` shows IPv6 addresses for each adapter. Linux: `ip -6 addr`.
- Many networks already have IPv6 traffic even when the admins never configured it. Know what is running on yours.

### Common mistakes
- Disabling IPv6 on Windows to "fix" problems. Microsoft does not recommend it, and some components expect it.
- Ignoring IPv6 in firewall policy while it is active on the network.

### Key terms
- **IPv6**: the 128-bit successor to IPv4.
- **Dual stack**: running IPv4 and IPv6 together.

## Lesson 2: IPv6 address format and shortening

IPv6 addresses look intimidating at first, but they follow simple rules. Learning to read and shorten them correctly is essential, because you will type them into configurations and firewall rules.

{{visual:ipv6-shortener}}

### Key ideas
- An address is 8 groups of 4 hex digits (each group is 16 bits, sometimes called a **hextet**), separated by colons: `2001:0db8:0000:0000:0000:ff00:0042:8329`.
- **Rule 1**: drop leading zeros in each group: `2001:db8:0:0:0:ff00:42:8329`.
- **Rule 2**: replace one run of consecutive all-zero groups with `::`: `2001:db8::ff00:42:8329`.
- `::` can be used **only once** in an address, or it would be ambiguous.
- The prefix length works like IPv4 CIDR. Almost all LAN subnets are **/64**: the first 64 bits are the network, the last 64 the interface.
- `2001:db8::/32` is reserved for documentation and examples.

### In practice
- Expand `2001:db8:a::1` in your head to check it: `2001:0db8:000a:0000:0000:0000:0000:0001`.
- When typing IPv6 addresses in a browser, wrap them in brackets: `https://[2001:db8::10]`.

### Common mistakes
- Using `::` twice in one address.
- Dropping trailing zeros instead of leading zeros (`db80` is not `db8`).
- Subnetting LANs smaller than /64, which breaks automatic addressing.

### Key terms
- **Hextet**: one 16-bit group of an IPv6 address.
- **/64**: the standard IPv6 LAN subnet size.

## Lesson 3: Global, link-local and unique local addresses

An IPv6 interface normally has **several addresses at once**, each with a different scope. Recognizing them by their prefix tells you what each is for.

{{visual:ipv6-address-types}}

### Key ideas
- **Global unicast** (`2000::/3`, so addresses starting with 2 or 3): publicly routable, like public IPv4.
- **Link-local** (`fe80::/10`): automatically created on every IPv6 interface, valid only on the local link. Routing protocols and neighbor discovery use them. Your default gateway is often shown as a link-local address.
- **Unique local** (`fc00::/7`, in practice `fd00::/8`): private internal addresses, similar to RFC 1918 in IPv4.
- **Multicast** (`ff00::/8`): for example `ff02::1` (all nodes on the link) and `ff02::2` (all routers).
- **Loopback**: `::1`. **Unspecified**: `::`.
- Because link-local addresses repeat on every link, commands often need the interface too, shown with a **zone index**: `fe80::1%12` (Windows) or `fe80::1%eth0` (Linux).

### In practice
- `ping ::1` tests the local IPv6 stack.
- In `ipconfig`, a "Link-local IPv6 Address" starting with fe80 is normal on every adapter. If it is the only IPv6 address, the host has no global IPv6 connectivity.

### Common mistakes
- Thinking a fe80 address means IPv6 is working end to end.
- Forgetting the zone index when pinging a link-local address.

### Key terms
- **Global unicast**: routable public IPv6 addresses.
- **Link-local**: fe80 addresses valid on one link.
- **Unique local**: private IPv6 addresses (fd00::/8).

## Lesson 4: SLAAC and DHCPv6

IPv6 hosts can get addresses in more than one way. Routers send **Router Advertisements (RAs)** that tell hosts how to configure themselves: on their own (**SLAAC**), with a DHCPv6 server, or a mix.

{{visual:slaac-sequence}}

### Key ideas
- **Router Advertisements** announce the network prefix, the default gateway and flags telling hosts which method to use.
- **SLAAC** (Stateless Address Autoconfiguration): the host combines the advertised /64 prefix with its own interface identifier. No server needed. Modern operating systems use random identifiers for privacy.
- **Stateless DHCPv6**: addresses come from SLAAC, while extra information (such as DNS servers) comes from DHCPv6.
- **Stateful DHCPv6**: a DHCPv6 server assigns addresses, similar to IPv4 DHCP.
- The default gateway always comes from RAs, not from DHCPv6.
- Hosts use **Neighbor Discovery Protocol (NDP)** instead of ARP to find each other's MAC addresses.

### In practice
- A host with only a link-local address is not receiving RAs: check the router's IPv6 configuration on that VLAN.
- View IPv6 neighbors (the ARP equivalent): `Get-NetNeighbor -AddressFamily IPv6` on Windows, `ip -6 neigh` on Linux.
- Rogue RAs from a misconfigured device can hijack hosts' gateways. Switch features such as RA Guard block them.

### Common mistakes
- Expecting DHCPv6 to hand out the default gateway.
- Ignoring IPv6 RAs on networks you thought were IPv4-only.

### Key terms
- **Router Advertisement**: a router's announcement of prefix and settings.
- **SLAAC**: hosts configuring their own addresses.
- **NDP**: IPv6 neighbor discovery, replacing ARP.

## Lesson 5: Dual stack and transition methods

The internet is moving to IPv6 gradually, so IPv4 and IPv6 must coexist for years. Engineers use **dual stack** wherever possible and other **transition methods** where needed.

### Key ideas
- **Dual stack**: devices and networks run IPv4 and IPv6 at the same time. Hosts usually prefer IPv6 when both are available. This is the most common and simplest approach.
- **Tunneling**: carries IPv6 inside IPv4 (or the reverse) across networks that only support one.
- **Translation (NAT64 with DNS64)**: lets IPv6-only clients reach IPv4-only servers. Common on mobile networks.
- DNS returns **A** records for IPv4 and **AAAA** records for IPv6; the client chooses which to use.
- Every IPv6 rollout needs equivalent security: firewall rules, monitoring and logging for IPv6, not just IPv4.

### In practice
- Test which protocol you are using: `ping -4 server` versus `ping -6 server` on Windows; `Test-NetConnection` shows the address used.
- When a site works over IPv4 but not IPv6 (or the reverse), users see intermittent slowness while the client falls back.

### Common mistakes
- Enabling IPv6 routing without matching firewall rules.
- Publishing AAAA records for a service that does not actually work over IPv6.

### Key terms
- **Dual stack**: running both protocols in parallel.
- **NAT64 / DNS64**: translation letting IPv6-only clients reach IPv4 services.
- **AAAA record**: a DNS record for an IPv6 address.
