# Module 11: NAT and PAT

Almost every network uses private addresses inside and a small number of public addresses outside. Network Address Translation (NAT) is the router or firewall feature that rewrites addresses in packets so the two worlds can talk. This module covers why NAT exists, the main types (static NAT, dynamic NAT and PAT), how to publish an internal server with port forwarding, and how to troubleshoot when translation goes wrong.

## Lesson 1: Why NAT exists

IPv4 has about 4.3 billion addresses, far fewer than the number of devices in the world. RFC 1918 reserves three blocks for private use: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Anyone can use them inside their own network, which means they cannot be routed on the internet. NAT is how private hosts still reach it.

### Key ideas
- **Private addresses** (RFC 1918) are reused by millions of networks and are never routed across the public internet. **Public addresses** are unique and are assigned through your internet provider.
- NAT is defined in RFC 3022 (traditional NAT). A NAT device sits on the border between an **inside** network and an **outside** network and rewrites the IP header of packets that cross it. It keeps a **translation table** so it can reverse the change on the reply.
- Cisco uses four names for addresses. The **inside local** address is the host's real private address. The **inside global** address is what the outside world sees for that host. The **outside global** is the real address of the remote host. The **outside local** is how the remote host appears to inside hosts; it is usually the same as the outside global.
- NAT saved IPv4 from running out sooner, and it hides internal addressing from outsiders. It is **not a firewall**. Hiding addresses is a side effect: a device that blocks unsolicited inbound traffic is doing the security work, not the translation.
- NAT breaks the end-to-end principle. Protocols that carry IP addresses inside their data (older FTP, SIP, some VPNs) can fail unless the NAT device understands them, which is what an ALG (application-layer gateway) does.
- IPv6 has enough addresses that NAT is not needed for address conservation. See Module 7.

### In practice
- A home router is the everyday example. Your laptop has `192.168.1.25`, but websites see the router's single public address.
- To see what the internet sees, compare your local address with your public one:

```powershell
ipconfig | findstr IPv4
```

Then visit a "what is my IP" site or run `curl ifconfig.me` from a shell. The two will differ when you are behind NAT.

- On a Cisco router you mark which interface faces which side before any NAT rule works:

```
interface GigabitEthernet0/0
 ip address 192.168.10.1 255.255.255.0
 ip nat inside
interface GigabitEthernet0/1
 ip address 203.0.113.2 255.255.255.0
 ip nat outside
```

### Common mistakes
- Believing NAT is a security feature. Anything you forward through it is exposed as if it were not there.
- Forgetting `ip nat inside` or `ip nat outside` on an interface. The rules exist but nothing is translated.
- Mixing up inside local and inside global. Remember: local is the private address, global is the one the outside sees.

### Key terms
- **NAT**: rewriting IP addresses in packets as they pass between networks.
- **RFC 1918**: the document that sets aside the private IPv4 ranges.
- **Inside local / inside global**: an inside host's private address and its public address.
- **Translation table**: the NAT device's list of active mappings.

## Lesson 2: Static NAT

Static NAT maps one private address to one public address, permanently. It is the simplest form and the one used when something inside must always be reachable at the same public address.

### Key ideas
- A static mapping is **one-to-one** and **bidirectional**. Inside traffic leaving the network is rewritten to the public address, and traffic arriving for that public address is rewritten and sent to the private host.
- It does not save addresses: each mapped host uses one public address.
- It is created by an administrator and stays in the table until removed, even with no traffic.
- Typical uses are a mail server, a web server or a VPN gateway that must keep one stable public address, and which outsiders reach without the inside host starting the conversation.
- The public address must belong to you. It may be on the router's outside interface network or be routed to the router by your provider.

### In practice
- Map the internal server `192.168.10.20` to the public address `203.0.113.10` on a Cisco router:

```
ip nat inside source static 192.168.10.20 203.0.113.10
```

- Check that the mapping exists:

```
show ip nat translations
show ip nat statistics
```

You will see a line with the inside local address on one side and the inside global on the other. A static entry appears even before any traffic uses it.

- The examples use `203.0.113.0/24`, a documentation range (RFC 5737). Never use addresses you do not own in a real configuration.

### Common mistakes
- Choosing a public address that the provider does not route to you. The mapping looks right, but nothing reaches it.
- Leaving the server's own default gateway wrong. The reply must return through the NAT device or the translation is not reversed.
- Mapping a server and forgetting that all its open ports are now exposed. Static NAT forwards everything, so restrict access with a firewall or ACL.

### Key terms
- **Static NAT**: a permanent one-to-one mapping of a private address to a public one.
- **Bidirectional**: works for connections started from either side.
- **ALG**: a NAT feature that fixes addresses embedded in application data.

## Lesson 3: Dynamic NAT and PAT

When many inside hosts need internet access, giving each its own public address is wasteful or impossible. Dynamic NAT and PAT share public addresses.

{{visual:nat-pat}}

### Key ideas
- **Dynamic NAT** maps inside hosts to addresses from a **pool** of public addresses, first come first served. The mapping lasts while the host is active and is removed after a timeout. It is still one-to-one at any moment, so when the pool is empty, the next host cannot get out.
- **PAT** (Port Address Translation), also called **NAT overload**, lets many inside hosts share one public address. The device distinguishes conversations by rewriting the **source port** as well as the source address.
- A PAT entry is identified by the combination of protocol, address and port. Two laptops can both use source port 50000; the router gives them different outside ports, for example `203.0.113.2:1024` and `203.0.113.2:1025`.
- One public address has about 64,000 usable ports in theory, so one address can support a large number of simultaneous connections. Very busy networks add more public addresses to the pool.
- PAT is by far the most common form. It is what a home router and most office edge devices do by default.
- Replies are matched using the table. Unsolicited packets arriving from outside that match no entry are dropped, which is why PAT hosts are not reachable from the internet unless you forward a port.
- Entries expire. UDP and idle TCP translations are removed after a timeout, so long-idle connections may break.

### In practice
- Translate every host in `192.168.10.0/24` to the outside interface address (PAT) on a Cisco router:

```
access-list 1 permit 192.168.10.0 0.0.0.255
ip nat inside source list 1 interface GigabitEthernet0/1 overload
```

The ACL here says **which inside hosts may be translated**, not which traffic is allowed.

- Dynamic NAT with a pool of addresses instead:

```
ip nat pool PUBLIC 203.0.113.20 203.0.113.30 netmask 255.255.255.0
ip nat inside source list 1 pool PUBLIC
```

Add the word `overload` to the end of that second command to turn it into PAT using the pool.

- Inspect and clear entries:

```
show ip nat translations
clear ip nat translation *
```

You will see both the inside local and inside global address, each with its port number. Clearing translations drops live connections, so avoid it during working hours.

### Common mistakes
- Leaving out `overload`. With a single address and no `overload`, only one inside host can get out at a time.
- Writing the wrong wildcard mask in the ACL, so some inside hosts are not translated.
- Assuming that PAT hosts are reachable from the internet. They are not, unless you add a static mapping or port forward.

### Key terms
- **Dynamic NAT**: mappings drawn from a pool of public addresses as needed.
- **PAT / NAT overload**: many private hosts sharing one public address by using different ports.
- **Pool**: the range of public addresses available for translation.
- **Timeout**: how long an unused entry stays in the table.

## Lesson 4: Port forwarding

PAT hides inside hosts from the internet, so how do you publish a web server? Port forwarding adds a static rule for one protocol and port, rather than for the whole host.

### Key ideas
- **Port forwarding** (also called a static PAT or a destination NAT) says: traffic that arrives at the public address on this port is sent to this private address and port.
- It is more precise than static NAT. You can publish only TCP 443 on a server, and leave everything else closed.
- One public address can serve several internal servers if they use different public ports, for example TCP 443 to one host and TCP 2222 to another host's port 22.
- Home routers call this "port forwarding" or "virtual server". Firewalls call it destination NAT (DNAT) with a matching access rule.
- The translation alone does not allow the traffic on a firewall. You must also have a rule that permits the connection to the internal address and port.
- For real services, the best practice is to place published servers in a **DMZ**, a separate network segment, so that a compromised server cannot reach the rest of the inside network.

### In practice
- Forward public TCP 443 to an internal web server on a Cisco router:

```
ip nat inside source static tcp 192.168.10.20 443 203.0.113.2 443
```

- Forward a different public port to SSH on another server, using a non-standard outside port:

```
ip nat inside source static tcp 192.168.10.30 22 203.0.113.2 2222
```

- Test from outside the network, not from inside. Many devices do not allow an inside host to reach the public address of an inside server ("hairpin" or NAT loopback), so a test from inside can fail even when the rule is correct.

```bash
curl -I https://203.0.113.2
nc -vz 203.0.113.2 2222
```

### Common mistakes
- Forwarding a management port such as RDP (TCP 3389) or SSH straight to the internet. Attackers scan for these constantly. Use a VPN instead.
- Testing from inside the network and deciding the rule is broken.
- Forgetting the firewall rule that permits the forwarded traffic.

### Key terms
- **Port forwarding**: sending traffic for one public address and port to a chosen internal address and port.
- **DNAT**: destination NAT, rewriting the destination of incoming packets.
- **DMZ**: a separate network segment for servers that are reachable from the internet.
- **Hairpin NAT**: an inside client reaching an inside server through its public address.

## Lesson 5: NAT troubleshooting

When NAT fails, hosts lose internet access or a published server cannot be reached. A short, fixed order of checks finds most faults.

### Key ideas
- Work in order. First, does the inside host have a correct address, mask, gateway and DNS server? Second, can it reach the NAT device's inside interface? Third, does the NAT device have a route to the internet? Fourth, is NAT configured correctly? Fifth, what does the table show?
- Check that interfaces are marked `ip nat inside` and `ip nat outside` the right way round, and that the ACL matches the inside addresses.
- A translation that is **missing** from the table means the packet never matched a rule. A translation that **exists** while traffic still fails points to routing, a firewall or the remote side.
- A full pool, or too few public ports, shows up as new connections failing while old ones still work.
- Overlapping address ranges, for example the same `192.168.1.0/24` at both ends of a VPN, cause problems that NAT can work around (twice NAT) but that are better avoided by planning addresses.
- Remember asymmetric paths: the reply must return through the same NAT device that translated the request.

### In practice
- On a Cisco router, watch translations while you generate traffic:

```
show ip nat translations
show ip nat statistics
debug ip nat
```

`show ip nat statistics` lists the inside and outside interfaces, the number of active translations, hits (packets that matched) and misses (packets that did not). Always turn debugging off after use with `undebug all`, because it can overload a busy router.

- From a Windows client, test each step in turn:

```powershell
ipconfig /all
ping 192.168.10.1
ping 203.0.113.1
Test-NetConnection example.com -Port 443
```

If the first three work and the last fails, check DNS and NAT.

- Use a packet capture on the outside interface to see which source address leaves. If it still shows a private address, translation did not happen.

### Common mistakes
- Using `debug ip nat` on a production router at peak time.
- Checking only the NAT rule and forgetting routing back to the inside network.
- Clearing the translation table to "fix" an issue, which drops every active session.

### Key terms
- **Hits and misses**: counters of packets that matched or did not match a NAT rule.
- **Twice NAT**: translating both the source and destination address, used when networks overlap.
- **Asymmetric routing**: the return path differs from the outbound path.
