# Module 11: NAT and PAT

Almost every network uses private addresses inside and a small number of public addresses outside. Network Address Translation (NAT) is the router or firewall feature that rewrites addresses in packets so the two worlds can talk. This module covers why NAT exists, the main types (static NAT, dynamic NAT and PAT), how to publish an internal server with port forwarding, and how to troubleshoot when translation goes wrong. The examples use Cisco IOS commands, and the ideas apply to any router or firewall that does NAT.

## Lesson 1: Why NAT exists

In Module 5 you saw that an IPv4 address is 32 bits long, which allows about 4.3 billion different addresses. That sounded like a lot when the internet was small. Today a single household can have a dozen devices, so there are far more devices than addresses. This lesson explains how networks cope, and what NAT does to every packet that crosses a network edge. By the end you should be able to follow one packet through a NAT device and name the four address labels Cisco uses.

### The shortage and the private ranges

Every address on the public internet has to be unique, otherwise routers would not know where to deliver a packet. Public addresses are handed out through regional registries and internet providers, and you rent them from your provider. A small company might receive one address or a handful, even though it has hundreds of laptops, phones and printers.

The fix was to set aside blocks of addresses that anyone may use inside their own network, as long as they are never used on the internet itself. RFC 1918 reserves three blocks: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. These are the **private addresses**. Millions of networks all use `192.168.1.0/24` at the same time, and that is fine because each lives behind its own edge. The cost is that internet routers will not forward packets to or from these addresses. A laptop at `192.168.1.25` cannot simply send a packet to a web server, because the server's reply would be addressed to a private address that no internet router knows how to reach.

### What NAT does to a packet

NAT solves this at the edge of the network. A **NAT device**, usually the router or firewall that connects you to your provider, sits between an **inside** network (yours, with private addresses) and an **outside** network (the internet). Whenever a packet crosses from inside to outside, the device rewrites the source address in the IP header, replacing the private address with a public one. It also records what it did in a **translation table**, a list of the active mappings.

Follow one request. Your laptop at `192.168.1.25` asks the web server at `198.51.100.80` for a page. The packet leaves the laptop with the laptop's private address as its source. The router replaces that source with its public address, `203.0.113.2`, adds a line to its translation table and forwards the packet. The web server sees a request from `203.0.113.2` and replies to that address. When the reply reaches the router, it looks up the table, finds the line it wrote, changes the destination back to `192.168.1.25` and delivers the packet to the laptop. The laptop never knows anything happened, and neither does the server. The table is what makes the return trip possible, so if the table has no matching line, the router has nowhere to send the reply.

The diagram in lesson 3 shows this with several laptops sharing one public address. Keep the single-laptop picture in mind until then.

### Four names for one conversation

In the previous example, the laptop has two addresses in play: the private one it owns and the public one the world sees. The remote server also has addresses, in theory two of them. Cisco gives each a name, built from two questions: is the address on the inside or the outside, and is it the real one (local) or the translated one (global)?

| Name | Meaning | Example |
| --- | --- | --- |
| Inside local | The inside host's real private address | `192.168.1.25` |
| Inside global | How the outside world sees that inside host | `203.0.113.2` |
| Outside global | The outside host's real address | `198.51.100.80` |
| Outside local | How the outside host appears to inside hosts | `198.51.100.80` |

The last two are almost always the same, because ordinary NAT only changes the inside host's address. The first two are the ones you will meet every day when you read a translation table. A good way to remember them is that "local" is the address you would see by looking at the host itself, and "global" is the address that crosses the internet.

### What NAT is not

Two beliefs about NAT cause trouble. The first is that NAT is a security feature. Hiding the inside addresses is a side effect of the translation, not its purpose. A device that drops unsolicited inbound traffic is doing the security work, which is the job of a firewall (Module 42). NAT on its own protects nothing, and as you will see in lesson 4, anything you forward through it is as exposed as if the NAT were not there.

The second is that NAT is harmless. The internet was designed so that a packet leaves one host and arrives at another with its addresses unchanged. NAT breaks that. Some protocols write IP addresses inside their data as well as in the header, for example older FTP and the call-setup protocol SIP. The NAT device changes the header but not the copy inside the data, so the far end gets an address it cannot reach. An **application-layer gateway (ALG)** is a NAT feature that looks inside such protocols and fixes the embedded addresses. IPv6 (Module 7) has enough addresses for every device, so it does not need NAT to save addresses.

### In practice

- A home router is the everyday example. Your laptop has `192.168.1.25`, but websites see the router's one public address.
- To see the difference, compare your local address with your public one. On Windows, `ipconfig` lists the local one, and `findstr` keeps only the lines containing the word IPv4:

```powershell
ipconfig | findstr IPv4
```

Then visit a "what is my IP" website, or run `curl ifconfig.me` from a shell. The two addresses differ when you are behind NAT.

- On a Cisco router, you must tell the router which interface faces which side before any NAT rule works. Without these two markers the router does not know which direction a packet is travelling, so it translates nothing:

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

### Key ideas

- Private addresses (RFC 1918) are reused by millions of networks and are never routed across the internet. Public addresses are unique.
- A NAT device sits between an inside and an outside network, rewrites addresses in packets that cross and records each rewrite in a translation table.
- The table lets the device reverse the change on the reply.
- Inside local is the host's private address and inside global is its public one.
- NAT is not a firewall, and it can break protocols that carry addresses in their data unless an ALG fixes them.

### Key terms

- **NAT**: rewriting IP addresses in packets as they pass between networks.
- **RFC 1918**: the document that sets aside the private IPv4 ranges.
- **Inside local / inside global**: an inside host's private address and the public address the outside sees for it.
- **Translation table**: the NAT device's list of active mappings.
- **ALG**: a NAT feature that fixes addresses embedded in application data.

## Lesson 2: Static NAT

Some machines have to be found. A customer's mail server or your company's web server cannot change its public address every day, because the DNS name that points to it would stop working. Ordinary translation does not help here, because it is created only when an inside host starts a conversation. Static NAT is the simplest form of NAT and the one used for this job. By the end of the lesson you should be able to explain how a static mapping works, configure one, and name the risks.

### One private address, one public address, permanently

A **static NAT** mapping pairs one private address with one public address, and it never changes. You write it by hand, and it stays in the table until you remove it, even when no traffic uses it. Compare this with the laptop in lesson 1, whose mapping appeared when it sent a request and vanished afterwards.

Because the pairing is fixed, it works in both directions. Say the mail server has the private address `192.168.10.20`, and you map it to the public address `203.0.113.10`. When the server sends a message out, the router rewrites its source to `203.0.113.10`. And when an outside host sends a packet to `203.0.113.10`, the router rewrites the destination to `192.168.10.20` and delivers it, even though the server never started the conversation. Anyone on the internet can now open a connection to that server, which is exactly the point.

Static NAT does not save public addresses. Each mapped host uses a whole public address of its own. That is acceptable for a handful of servers and impractical for a whole office, which is why the next lesson covers sharing.

### Following an inbound packet

The direction that matters for a server is the one the laptop in lesson 1 never used: a conversation that starts outside. A customer in another country types the company's web address. DNS answers with `203.0.113.10`, because that is the address you published for the name, and the customer's browser sends a packet to it. The packet crosses the internet and reaches your provider, which routes it to your router because the address belongs to your block.

The router checks the destination against its table, finds the static line and rewrites the destination address from `203.0.113.10` to `192.168.10.20`. It forwards the packet out of its inside interface, and the server receives a request addressed to itself, with the customer's real address as the source. When the server answers, the reply goes to the customer's address by way of its default gateway, which is the router. The router matches the static line again, this time rewriting the source from `192.168.10.20` back to `203.0.113.10`, so the customer sees an answer from the address it asked. The server never needs to know its public address. This is also why DNS records for your services point at public addresses and never at private ones: nobody outside can reach `192.168.10.20`.

### Which public address to use

The public address must belong to you, and traffic for it must reach your router. The usual case is that your provider has given you a block, for example `203.0.113.0/28`, and one of the addresses is on the router's outside interface network. A common mistake is to choose an address your provider does not route to you. The mapping looks right on the router, but no packet ever arrives for it.

The examples in this module use `203.0.113.0/24`, which RFC 5737 sets aside for documentation. Do not copy these addresses into a real configuration, and do not use addresses you do not own.

### Configuring and checking a static mapping

On a Cisco router, one command creates the mapping. Read it from left to right: translate the inside source address `192.168.10.20` to `203.0.113.10`.

```
ip nat inside source static 192.168.10.20 203.0.113.10
```

Check that the mapping exists with the show commands, which you will use in every lesson of this module:

```
show ip nat translations
show ip nat statistics
```

The first prints the translation table. For a static entry you see a line that pairs the inside local address (`192.168.10.20`) with the inside global address (`203.0.113.10`), and the line is there even before any traffic uses it. The second prints a summary: the interfaces marked inside and outside, the number of active translations and counters.

### The exposure you create

Static NAT forwards everything. Every port that is open on the server is now reachable from the internet. If the server also runs a database or a remote-management service that you meant only for staff, it is now exposed too. Treat a static mapping like a hole in the wall: restrict what may pass through it with a firewall rule or an access control list, which later modules cover.

The server's own settings matter as well. Its default gateway must point back to the NAT device. Otherwise the reply leaves by another route, the translation is not reversed, and the outside host sees a reply from an address it never contacted and drops it.

### In practice

- You are asked to publish the company web server. Map `192.168.10.20` to `203.0.113.10`, run `show ip nat translations` and confirm that the line appears. Then, from a connection outside your network, request a page from `203.0.113.10`.
- The server team says the mapping does not work. First check that your provider routes `203.0.113.10` to you. Then check that the server's default gateway is the router's inside address. These two causes account for most failed static mappings.
- Pair every static mapping with a firewall rule or an ACL that allows only the ports the service needs, for example TCP 443.

### Common mistakes

- Choosing a public address that the provider does not route to you. The mapping looks right, but nothing reaches it.
- Leaving the server's default gateway wrong. The reply must return through the NAT device, or the translation is not reversed.
- Mapping a server and forgetting that all its open ports are now exposed. Static NAT forwards everything, so restrict access with a firewall or ACL.

### Key ideas

- Static NAT is a permanent, one-to-one, two-way mapping from a private address to a public one.
- It lets outside hosts start conversations with the inside server, and it does not save public addresses.
- The public address must be one that is routed to your router.
- Verify with `show ip nat translations`; a static entry exists before traffic uses it.
- Everything the server listens on becomes reachable, so filter access.

### Key terms

- **Static NAT**: a permanent one-to-one mapping of a private address to a public one.
- **Bidirectional**: works for connections started from either side.
- **Inside global address**: the public address that represents an inside host.

## Lesson 3: Dynamic NAT and PAT

An office with 200 laptops usually has one public address, or a few. Static NAT would need 200. The answer is to share the public addresses, and there are two ways of doing it. Dynamic NAT lends addresses from a pool for as long as a host needs them. PAT lets many hosts use the same address at once by telling their conversations apart with port numbers. By the end of this lesson you should be able to explain both, work out why PAT is the one almost everyone uses, and read the commands that set it up.

### Dynamic NAT: borrowing from a pool

A **pool** is a range of public addresses that the router may hand out. With **dynamic NAT**, the first inside host that needs to reach the internet gets the first address in the pool, the second host gets the next, and so on, first come first served. The mapping lasts while the host is active and is removed after it has been idle for a **timeout**, which returns the address to the pool.

At any one moment the mapping is still one to one, so a pool of ten addresses supports ten hosts at once. When the pool is empty, the eleventh host gets no translation, its packets are dropped, and its user has no internet access until another entry expires. Dynamic NAT is rare today for this reason: it saves addresses only when not everyone is online at once.

### PAT: telling conversations apart with ports

Remember from Module 8 that a connection is identified by more than an address. A TCP or UDP conversation has a source port and a destination port as well, so the laptop at `192.168.10.25` sending to a web server uses a source port such as 50000 and the destination port 443. **Port Address Translation (PAT)**, also called **NAT overload**, uses those port numbers to let many inside hosts share one public address. The router rewrites the source port as well as the source address.

Walk through it with two laptops. Laptop A (`192.168.10.25`) and laptop B (`192.168.10.26`) both happen to choose source port 50000 for their connections to web servers. The router, whose public address is `203.0.113.2`, tries to keep each source port as it is. A's packet goes out as `203.0.113.2:50000`. Port 50000 on the public address is now taken, so the router gives B's packet the first free port it finds, for example `203.0.113.2:1024`, and writes both lines in its table. When a reply comes back to `203.0.113.2:1024`, the router looks up that port, finds that it belongs to B, rewrites the destination to `192.168.10.26:50000` and delivers it. Without the port number in the table, the router could not tell whose reply it was.

Follow the translation in the diagram: watch how the source address and source port change on the way out, and how the table is used to restore them on the way back.

{{visual:nat-pat}}

A single public address has roughly 64,000 usable ports, so one address can carry tens of thousands of simultaneous connections. Very busy networks add a second address to share the load. This is why PAT is what a home router and most office edge devices do by default.

### Why PAT hosts are hard to reach from outside

The translation table is built when an inside host sends a packet. A packet arriving from the internet that matches no line is dropped, because the router has no idea which inside host it is meant for. So hosts behind PAT cannot be reached from the internet unless you make a rule for them, which is the subject of lesson 4. The protection is a side effect of how the table works, not a security design, and a router that treats unmatched packets differently would lose it.

Entries also expire. A translation is removed after a period without traffic, and the period depends on the protocol. On Cisco IOS the defaults are short for UDP and DNS (minutes or less) and long for established TCP connections (24 hours). A TCP entry whose handshake never finished, or that saw a FIN or RST, is kept only 60 seconds. All of these values can be changed. A connection that is idle longer than its timeout stops working, because the router has forgotten it. Protocols that keep long-idle connections open usually send small keepalive messages for this reason.

### Configuring PAT and dynamic NAT

The usual office setup translates every host in `192.168.10.0/24` to the address of the outside interface. Two commands are needed: an access list that names the hosts, and the translation rule itself.

```
access-list 1 permit 192.168.10.0 0.0.0.255
ip nat inside source list 1 interface GigabitEthernet0/1 overload
```

The list says which inside hosts may be translated. It does not say which traffic is allowed, and a permit in it is not a firewall rule. The wildcard mask `0.0.0.255` means the first three bytes must match exactly and the last may be anything, so it covers the whole /24. The word `overload` is what turns dynamic NAT into PAT.

To use a pool instead of the interface address, define the pool and point the rule at it:

```
ip nat pool PUBLIC 203.0.113.20 203.0.113.30 netmask 255.255.255.0
ip nat inside source list 1 pool PUBLIC
```

Add `overload` to the end of that second command to run PAT with the addresses in the pool.

### In practice

- Users in a new office cannot reach the internet, but the router is working. Run `show ip nat translations` while one of them browses. You should see lines such as `203.0.113.2:50000` paired with `192.168.10.25:50000`. If the table is empty, check the ACL and the inside and outside markers.
- Only one user can browse at a time. This is the classic symptom of a rule without `overload`: one address, one host.
- After a change, you can empty the table, but be careful:

```
clear ip nat translation *
```

This deletes every entry, including those of connections in use, so every user's open sessions break. Do it outside working hours, or remove only the entry you need.

### Common mistakes

- Leaving out `overload`. With a single address and no `overload`, only one inside host can get out at a time.
- Writing the wrong wildcard mask in the ACL, so some inside hosts are not translated.
- Assuming PAT hosts are reachable from the internet. They are not, unless you add a static mapping or port forward.

### Key ideas

- Dynamic NAT hands out addresses from a pool; it is still one to one, so the pool can run out.
- PAT lets many hosts share one public address by also rewriting the source port, and the table records each pairing.
- Replies are matched using the table; unsolicited packets that match nothing are dropped.
- Entries time out when idle, so very long idle connections can break.
- On Cisco IOS, `overload` turns dynamic NAT into PAT, and the ACL only chooses which hosts are translated.

### Key terms

- **Dynamic NAT**: mappings drawn from a pool of public addresses as needed.
- **PAT / NAT overload**: many private hosts sharing one public address by using different ports.
- **Pool**: the range of public addresses available for translation.
- **Timeout**: how long an unused entry stays in the table.

## Lesson 4: Port forwarding

PAT keeps inside hosts out of reach, which is usually what you want, until you need to publish a web server. Static NAT would publish it, but it exposes every port on the machine. Port forwarding is the middle way: one rule for one protocol and one port. By the end of this lesson you should be able to publish a service through a single public address, test it properly, and explain why the translation alone does not make it safe.

### A rule for one port, not the whole host

**Port forwarding** says: traffic that arrives at this public address on this port goes to that private address and port. It is also called a static PAT, or **destination NAT (DNAT)** because it rewrites the destination of incoming packets. Home routers label it "port forwarding" or "virtual server", and firewalls call it DNAT with a matching access rule.

It is more precise than static NAT. You can publish only TCP 443 on a web server and leave everything else on it closed to outsiders. It also lets one public address serve several machines, because the rules can differ by port. Public TCP 443 can go to the web server at `192.168.10.20`, while public TCP 2222 goes to port 22 on a second machine, `192.168.10.30`. The outside sees one address with two open ports and has no idea there are two hosts.

### What the router rewrites

Walk one request through. A customer at `198.51.100.80` opens `https://203.0.113.2`. The packet arrives with destination `203.0.113.2` and destination port 443. The router finds the forwarding rule, rewrites the destination to `192.168.10.20` and leaves port 443 unchanged, then sends the packet to the web server. For the SSH rule in the example below, the same router would rewrite destination port 2222 to port 22 as well as the address. The reply from the server travels back through the router, which swaps the original public address and port back into the source, so the customer sees an answer from the address it asked.

Notice what is different from PAT in lesson 3. With PAT the router creates a table line when an inside host starts a conversation. A port forward is the opposite: the line exists in advance, written by you, and it lets the outside start the conversation. That is why every forward is a deliberate opening, and why you should have a reason for each.

### Configuring it

On a Cisco router, you add the protocol and the two ports to a static rule. Read each command as: for TCP, inside address and port, translated to this public address and port.

```
ip nat inside source static tcp 192.168.10.20 443 203.0.113.2 443
ip nat inside source static tcp 192.168.10.30 22 203.0.113.2 2222
```

The first publishes the web server. The second maps public port 2222 to SSH on another server, so the outside port differs from the inside port. Using a different outside port does not add real security, because scanners find open ports anyway, but it keeps log noise down.

### A translation is not a permission

On a router with an ACL, or on a firewall, a rule that rewrites the destination does not by itself allow the packet through. A separate rule must permit TCP 443 to the internal address. A common source of confusion is that the forwarding rule is correct but the permit rule is missing, so the traffic is dropped after it has been translated.

Think also about where the server lives. A published server is the part of your network that attackers will try first. If it is compromised and sits in the same network as your laptops and file servers, the attacker is already inside. The best practice is to put published servers in a **DMZ**, a separate network segment with its own firewall rules, so that a compromised server cannot reach the rest of the inside network. Later modules cover this segmentation in detail.

Never forward a management port such as RDP (TCP 3389) or SSH straight to the internet. Attackers scan the whole address space for these constantly and try passwords against them. Use a VPN, covered in Module 43, so the management service is reachable only after a user has authenticated to the VPN.

### Testing from the right place

After you publish a service, you must test from outside your network, for example from a phone using mobile data or from a cloud VM. Testing from inside often fails even when the rule is right. When an inside client connects to the server's public address, the packet goes to the router, which rewrites it and sends it back into the same network the client is on. Many devices do not handle this "hairpin" case, called **hairpin NAT** or NAT loopback, so the test fails and you wrongly conclude that the rule is broken.

From outside, check that the web page answers and that the port is open:

```bash
curl -I https://203.0.113.2
nc -vz 203.0.113.2 2222
```

`curl -I` requests only the response headers from the site. `nc -vz` (netcat) tries to open a connection to a port and reports whether it succeeded, without sending any data.

### In practice

- The sales team wants a booking page published. You add the port forward for TCP 443 to the web server, add the firewall permit for that one port, and test from a phone. You do not forward RDP for the server's administrator; they use the VPN instead.
- A forward works from the phone, but staff in the office cannot open the site by its public name. This is the hairpin problem. The usual fix is to give staff a DNS answer that points to the server's private address.
- Check the table: `show ip nat translations` lists a port forward as a permanent line that includes the port numbers.

### Common mistakes

- Forwarding a management port such as RDP (TCP 3389) or SSH straight to the internet. Attackers scan for these constantly. Use a VPN instead.
- Testing from inside the network and deciding the rule is broken.
- Forgetting the firewall rule that permits the forwarded traffic.

### Key ideas

- Port forwarding sends traffic for one public address and port to a chosen private address and port; it is a static rule for one protocol and port.
- One public address can publish several servers when their public ports differ.
- The translation alone does not permit the traffic; a firewall or ACL rule must allow it.
- Put published servers in a DMZ and never expose management ports directly.
- Test from outside, because inside tests may fail through hairpin NAT.

### Key terms

- **Port forwarding**: sending traffic for one public address and port to a chosen internal address and port.
- **DNAT**: destination NAT, rewriting the destination of incoming packets.
- **DMZ**: a separate network segment for servers that are reachable from the internet.
- **Hairpin NAT**: an inside client reaching an inside server through its public address.

## Lesson 5: NAT troubleshooting

When NAT fails, the symptoms are simple: users lose internet access, or a published server cannot be reached. The causes are many, because a packet passes through addressing, routing, translation and often a firewall. The way to find the fault is to check in a fixed order rather than guess. By the end of this lesson you should have that order, know what each of the NAT show commands tells you, and be able to tell a missing translation from a translation that exists while traffic still fails.

### Work from the host outwards

Start at the machine with the problem and move towards the internet, one step at a time, so that each step rules out a whole group of causes. Jumping straight to the NAT configuration is tempting, because NAT is the topic of this module, but most "NAT problems" turn out to be a wrong gateway, a missing route or a DNS fault. Checking those first saves time and stops you changing a configuration that was correct.

1. Does the inside host have a correct address, mask, default gateway and DNS server? A host with the wrong gateway never sends its traffic to the NAT device.
2. Can the host reach the NAT device's inside interface?
3. Does the NAT device itself have a route to the internet, usually a default route, and can it reach an outside address?
4. Is NAT configured correctly? Check that the interfaces are marked `ip nat inside` and `ip nat outside` the right way round, and that the ACL matches the inside addresses.
5. What does the translation table show?

Only after the first four are clean does the table tell you much, which is why the fifth step is last.

### Reading the table

Generate traffic from an affected host and run `show ip nat translations`. There are two results, and they point in different directions.

If the translation is **missing**, the packet never matched a rule. Look again at the interface markers, the ACL and its wildcard mask, and whether the packet really arrives on the inside interface. If the translation **exists** and the traffic still fails, NAT did its job, and the fault is somewhere else: routing, a firewall, or the remote side.

`show ip nat statistics` adds counters. **Hits** count packets that matched a translation, and **misses** count packets that needed a new translation. A pool or port range that is full shows up in a particular way: new connections fail while connections that were already open continue to work, because only a new connection needs a new entry.

### A worked example

A user on `192.168.10.25` says the internet is down, while a colleague on `192.168.10.26` can browse. Because one host works, the router, its route out and its NAT rule are all fine for at least some hosts, so you start with the one that fails. `ipconfig /all` shows that the user's default gateway is `192.168.10.254`, a typo for `192.168.10.1`. The traffic never reached the router, so nothing appeared in the translation table, and nothing in the NAT configuration needed to change. Fixing the gateway fixes the problem.

Change the story. Both hosts are configured correctly, but nobody can browse after the provider changed your public address. The table now shows translations, so NAT is working, yet the internet is silent. Statistics show hits rising. The translated packets leave with a source address your provider no longer routes to you, so the replies never come back. The fault is in the outside interface address or the provider's side, not in your inside configuration. Reading the table and then asking "does the translated packet have a way back?" separates these two cases.

### Return traffic and overlapping networks

Two further problems do not show up in the NAT rules. The first is **asymmetric routing**. The reply must return through the same NAT device that translated the request, because only that device has the table line to reverse it. If a second router offers a shorter path back, the reply arrives untranslated at the wrong place and is dropped. This often happens when a network has two internet connections.

The second is **overlapping address ranges**. If the office and a partner both use `192.168.1.0/24` and you connect them with a VPN, a host cannot tell which side `192.168.1.10` is on. NAT can work around it by translating both the source and the destination, which is called **twice NAT**, but the better cure is to plan your addresses so ranges never overlap.

### Debugging, carefully

Cisco's `debug ip nat` prints a line for every translation as it is created. It is a strong tool for a quiet lab, and a danger on a busy router, because printing thousands of lines per second can overload it. Use it briefly, ideally with a filter, and always turn it off afterwards with `undebug all`. Never clear the whole table just to see if that helps: it drops every active session.

A packet capture is a safer way to look. Capture on the outside interface and check which source address leaves. If it is still a private address, translation did not happen.

### In practice

- On a Cisco router, watch translations while you generate traffic:

```
show ip nat translations
show ip nat statistics
debug ip nat
```

`show ip nat statistics` lists the inside and outside interfaces, the number of active translations, and the hits and misses. Turn debugging off with `undebug all` when you have what you need.

- From a Windows client, test each step in turn, from the nearest device outwards:

```powershell
ipconfig /all
ping 192.168.10.1
ping 203.0.113.1
Test-NetConnection example.com -Port 443
```

`ipconfig /all` shows the host's address, gateway and DNS server. The first `ping` tests the inside interface of the router and the second tests the provider's next hop. `Test-NetConnection` tries a TCP connection to port 443 of a named site. If the first three work and the last fails, look at DNS and NAT.

- Use a packet capture on the outside interface to see which source address actually leaves.

### Common mistakes

- Using `debug ip nat` on a production router at peak time.
- Checking only the NAT rule and forgetting routing back to the inside network.
- Clearing the translation table to "fix" an issue, which drops every active session.

### Key ideas

- Check in order: host settings, the path to the NAT device, the device's route out, the NAT configuration, then the table.
- A missing translation means no rule matched; an existing translation with failing traffic points to routing, a firewall or the far end.
- New connections failing while old ones work suggests a full pool or exhausted ports.
- Replies must return through the device that translated the request, and overlapping ranges need planning or twice NAT.
- Debug and clear commands affect live traffic, so use them carefully.

### Key terms

- **Hits and misses**: counters of packets that matched a translation or needed a new one.
- **Twice NAT**: translating both the source and destination address, used when networks overlap.
- **Asymmetric routing**: the return path differs from the outbound path.
