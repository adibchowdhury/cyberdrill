# Module 42: Firewalls

A firewall is a device or service that sits between networks and decides which traffic may pass, based on a written policy. Module 41 showed that an ACL can filter packets one at a time. A firewall goes further: it remembers connections, groups interfaces into zones, and on newer products understands applications and users. This module covers stateful inspection, security zones, writing and ordering rules, NAT on a firewall, next-generation features, and how to review a rule base that has grown messy. Examples use Cisco IOS zone-based policy firewall syntax and Linux nftables, with invented networks in private address ranges. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Stateful firewalls

Imagine a small company with an office network, 192.168.10.0/24, behind a single firewall that connects it to the internet. An employee opens a web page. The request leaves the office easily enough, but the web server's reply has to come back in through the same firewall, and the firewall's job is to keep the internet out. How does it tell a reply to a question somebody inside asked from an attack that arrives uninvited? This lesson explains how a stateful firewall answers that question by remembering conversations, and what that memory costs. By the end you should be able to describe what a state table holds, how traffic is matched against it, and where a stateful firewall can still be fooled or overloaded.

### The problem with judging each packet alone

Module 41 showed the access control list (ACL), an ordered list of permit and deny rules that a router applies to each packet. A basic ACL has no memory: it looks at one packet, compares it with its rules and decides, then forgets the packet. That is called **stateless** filtering. It works, but it makes return traffic awkward. If you permit the office to reach web servers on TCP port 443, you must also write a rule that permits the replies, which come from port 443 on the server to a high-numbered port on the office computer. To let those replies in, a stateless filter has to allow packets from the internet to arrive at the office in general, and that is much wider than "answers to what we asked".

A **stateful firewall** solves this by keeping a record of every connection it has allowed. The record is the **state table**. When the first packet of a new connection arrives, the firewall compares it with the rule base, the ordered list of rules. If a rule allows it, the firewall forwards the packet and adds an entry to the state table. Every later packet of that conversation, in either direction, is matched against the table and passed on without going through the rule base again. A packet from the internet that matches no entry is checked against the rules, and normally dropped.

### What an entry looks like

A connection is identified by a few header fields, usually the source address, destination address, protocol, source port and destination port. Together they are called the **5-tuple**. Our employee's laptop at 192.168.10.25 opens a connection from port 51514 to a web server at 198.51.100.20 on port 443. The firewall records those five values. When the server's reply arrives, with the addresses and ports swapped, the firewall recognises it as the other half of the same conversation and lets it through. A packet from 198.51.100.20 with any other port numbers matches nothing, and is judged against the rules like any stranger.

Watch the diagram below for this: the first packet is checked against the rule base and creates a table entry, and the packets that follow match that entry directly.

{{visual:stateful-session-table}}

### Following TCP, UDP and ICMP

For TCP, the firewall can follow the conversation closely. It sees the three-way handshake that opens a connection and the exchange that closes it, so it can drop packets that do not fit, such as data sent on a connection that was never opened. UDP and ICMP have no handshake and no notion of a connection, but the firewall creates an entry anyway for the first packet and lets it expire after a timeout if no more packets arrive. A DNS query and its answer, for example, share one entry that disappears seconds after the answer.

Some protocols complicate things by opening extra connections that the firewall cannot predict from the first packet. Active-mode FTP and some voice protocols agree new port numbers inside the first connection. A firewall can handle these with a protocol helper, an **application layer gateway (ALG)**, which reads the negotiation and creates the extra entries for it. Without the helper, the second connection looks like an unsolicited packet and is dropped.

### Limits of the state table

The state table is finite memory, which makes it a target. In a **SYN flood**, an attacker sends a large number of TCP connection requests, each of which starts a handshake that is never finished. Each such **half-open connection** takes up an entry. If the table fills, legitimate users cannot open new connections. Firewalls defend by limiting the number of half-open connections, timing out idle entries quickly and sometimes by answering the handshake on behalf of the server until it completes. For the same reason, very long idle timeouts are a mistake: dead entries pile up and take space that live connections need.

Be clear, too, about what state tracking does not do. It follows the connection, not the content. A stateful firewall that allows outbound web traffic allows whatever travels inside it, including malware that a user downloads. Later lessons add the features that look at content.

### In practice

A stateful forwarding policy in Linux nftables. It drops everything by default, allows packets that belong to known connections, drops invalid ones, and allows new web and DNS traffic from the LAN to the internet:

```text
table inet filter {
  chain forward {
    type filter hook forward priority 0; policy drop;
    ct state established,related accept
    ct state invalid drop
    iifname "lan0" oifname "wan0" tcp dport { 80, 443 } accept
    iifname "lan0" oifname "wan0" udp dport 53 accept
  }
}
```

The `forward` chain handles packets passing through the machine. `policy drop` means a packet that matches no rule is discarded. `ct state established,related accept` is the stateful rule: `ct` is connection tracking, `established` means the packet belongs to a connection already seen in both directions, and `related` covers connections linked to an existing one, such as an FTP data channel. `ct state invalid drop` discards packets that fit no known connection and are not valid starts of one. The last two rules allow new connections from the LAN interface to the internet interface for web and DNS.

Only the first packet of a new connection is compared with those last two rules. After that, `ct state established,related` lets the rest of the conversation through. To see the entries on a Linux firewall, use `conntrack -L` if the `conntrack` tool is installed; each line shows the protocol, the state, the addresses and the ports of one tracked connection.

### Common mistakes

- Treating a firewall as a faster ACL and writing return-traffic rules that are not needed.
- Forgetting that a state entry only exists for connections that were allowed in the first place.
- Setting very long idle timeouts and filling the state table with dead entries.
- Assuming a stateful firewall understands the application. It follows the connection, not what is inside it.

### Key ideas

- A stateless filter judges each packet alone, so replies need their own rules; a stateful firewall remembers the connections it allowed.
- An entry is identified by the 5-tuple, and packets matching an entry in either direction pass without another rule check.
- TCP is followed through its handshake; UDP and ICMP entries expire after a timeout; ALGs handle protocols that open extra connections.
- The state table is finite, so floods and long idle timeouts can exhaust it.
- State tracking follows connections, not content.

### Key terms

- **Stateful inspection**: allowing or dropping packets based on whether they belong to a tracked connection.
- **State table**: the firewall's list of current connections.
- **5-tuple**: source address, destination address, protocol, source port and destination port.
- **Half-open connection**: a TCP connection where the handshake has started but not finished.
- **SYN flood**: an attack that fills a state table with unfinished TCP handshakes.
- **ALG**: a helper that lets a firewall follow protocols that open extra connections.

## Lesson 2: Security zones

Our company now has three kinds of network behind one firewall: the office with the staff computers, a small group of servers that the public must be able to reach, such as the web server, and the internet. These do not deserve the same level of trust. If the firewall had one rule list that treated all its ports alike, every new server or office switch would need rules written for each other port, and the list would grow faster than anyone could read it. Security zones are the answer. This lesson explains how to group interfaces by trust, why traffic between zones is denied until a policy allows it, and how a demilitarized zone limits the damage of a compromised server.

### Grouping by trust

A **security zone** is a group of interfaces that share the same level of trust. The grouping follows trust, not cabling. In the company the usual three zones are INSIDE, for the staff network, OUTSIDE, for the internet, and a **DMZ** (demilitarized zone), a zone for servers that outsiders may reach, such as the public web server, kept apart from the staff network. A new office switch becomes part of INSIDE by putting its uplink interface in the zone, and no rules need to change.

Policy is then written between zones rather than between individual ports: "INSIDE may browse the web on OUTSIDE" is one statement that covers every computer, present and future.

### Default deny between zones

Two behaviours make zones safer than a long list of exceptions. Traffic between interfaces in the *same* zone is normally allowed, because those interfaces are meant to trust each other. Traffic between *different* zones is denied unless a policy permits it. A new zone therefore starts closed, and you open only the flows that the business needs. The default is the reverse of the way a plain router behaves, where everything flows unless you block it.

Policy also has a direction. A rule that allows INSIDE to OUTSIDE does not allow OUTSIDE to INSIDE. Replies to allowed connections still return, because the firewall tracks the connection as Lesson 1 described. A new connection started from outside is a different flow, and it needs its own permission, which for the INSIDE zone you should rarely give.

The firewall itself is also something to protect. Traffic to and from the firewall, such as an administrator logging in or a router exchanging routes with it, is treated separately from traffic passing through it. Many products treat the device as a zone of its own, so you can control who may log in to the firewall without affecting ordinary traffic.

### What a DMZ is for

Think about what happens when a public web server is attacked and taken over. Anyone on the internet can reach it, so it is the most likely server to be compromised. If it sat in the INSIDE zone, the attacker would have a foothold on the staff network. Putting it in a DMZ means the attacker lands in a zone with very few permissions. The rules from the DMZ to INSIDE should be few or none: the web server may answer queries, and perhaps reach one database port on one named server, and nothing else. The attacker cannot move straight into the user network.

Keep the number of zones sensible. A zone for every small difference makes the policy hard to read, while one huge zone defeats the purpose. Give each zone a clear name and a written purpose.

### Following one connection through the zones

Walk a single request through the design to see how the pieces combine. A visitor on the internet opens the company's website at 203.0.113.2. The packet arrives on the OUTSIDE interface, and the destination translates to the web server in the DMZ. The firewall asks one question: is there a policy from OUTSIDE to DMZ that allows TCP 443? If yes, the connection is allowed and tracked, and the reply returns automatically. Now suppose the web server needs customer records from a database in the INSIDE zone. That is a different pair of zones, DMZ to INSIDE, and it needs its own policy: one server, one port, nothing else. If the web server is ever compromised, the attacker finds that this single narrow permission is all they have.

Contrast this with a flat design where the web server sits on the same network as the staff. There, no firewall sees the traffic between the server and the staff computers at all, and the attacker's first move from the compromised web server to a staff laptop is invisible. Zones turn that internal step into a crossing the firewall can judge and log. The price is that each flow between zones must be asked for and written down, which is a feature: it forces the business to say what it needs.

### In practice

In Cisco IOS zone-based policy firewall (ZBF), you create zones, put interfaces in them, and then create a zone pair for each direction you want to allow:

```text
zone security INSIDE
zone security OUTSIDE
!
interface GigabitEthernet0/0
 zone-member security INSIDE
interface GigabitEthernet0/1
 zone-member security OUTSIDE
```

`zone security` creates a zone and `zone-member security` places an interface in it. An interface that is in a zone cannot exchange traffic with an interface in another zone until a zone pair with a policy exists. Check the result:

```text
show zone security
show zone-pair security
```

The first command lists each zone and its member interfaces, and the second lists the zone pairs and the policies attached. Cisco's ZBF treats the router's own traffic (the self zone) separately: by default, traffic to and from the router itself is allowed, and it is restricted by creating zone pairs that use the `self` zone.

### Common mistakes

- Putting an interface in a zone and then wondering why all its traffic to other zones stopped. Without a zone pair and policy, it is dropped.
- Writing a policy for inside to outside and assuming outside to inside works the same way.
- Letting the DMZ talk freely to the inside zone, which removes the protection the DMZ is for.
- Mixing a zone-based configuration with older per-interface inspection on the same interface.

### Key ideas

- A zone groups interfaces of equal trust, and policy is written between zones.
- Traffic within a zone is allowed; between zones it is denied until a policy permits it.
- Policy has a direction, and the firewall's own traffic is controlled separately.
- A DMZ holds exposed servers so that a compromise cannot reach the inside network.
- In Cisco ZBF, an interface in a zone is blocked from other zones until a zone pair and policy exist.

### Key terms

- **Security zone**: a group of interfaces with the same trust level.
- **DMZ**: a zone for servers that outside users may reach, kept apart from the inside network.
- **Zone pair**: a direction between two zones, with a policy attached.
- **Self zone**: in Cisco ZBF, the router's own traffic.
- **Trust level**: how much the network treats traffic from a zone as safe.

## Lesson 3: Writing firewall rules

Zones decide where traffic comes from and goes to. Rules decide what is allowed between them, and writing them is the day-to-day work of firewall administration. A rule is easy to write badly: a rule that says "allow anything" fixes a complaint in thirty seconds and leaves a hole for years. This lesson teaches how a rule is built, why order matters, how to make a rule base readable, and how to say no in the right way.

### The parts of a rule

A firewall rule base is an ordered list, like an ACL, but each rule normally names zones, addresses, services and an action. The match fields are usually the source zone, the destination zone, the source and destination address, and the service, which is a protocol and port such as TCP 443. Newer products add the application and the user. The action is allow (called accept, permit or inspect by different vendors), deny or drop, and often log.

Rules are checked from the top, and the first match wins, exactly as with ACLs. This is why order matters. Suppose rule 5 allows the whole INSIDE zone to reach the internet on any port, and rule 9 denies the finance subnet from reaching a file-sharing site. Rule 9 is never reached for that traffic, because rule 5 matched first. Put specific rules above general ones, and put the final rule last.

### Start from default deny

The safe foundation is a final rule that drops everything not allowed above it. You then add only what the business needs. The alternative, allowing everything and blocking known-bad traffic, never ends, because there is always a new thing to block. Be specific in each rule: `allow any any any` is not a policy. Name the source, the destination and the port, so that a reader can see what was intended and a reviewer can check it.

There are two ways to refuse. A **drop** discards the packet silently, so the sender waits and eventually times out. A **reject** sends back an error, such as a TCP reset or an ICMP unreachable message. Dropping gives an outsider less information about what is on the network, which is why it is common on the internet side. Rejecting makes failures on the inside show up at once, which spares users a long wait. Many networks drop at the edge and reject on internal zones.

### Readable rules and good records

Name things. Instead of writing the address of the web server into six rules, create an object called `WEB-SERVERS` and a group called `FINANCE-NET`. A rule then reads like a sentence, and when a server is added you change the group once. The same goes for services: `HTTPS` is clearer than `tcp 443`.

Log with a purpose. Log denies you want to investigate and allows that matter, such as access to a database. Logging every rule buries real events under noise and can slow the device, so a log that no one reads is no log at all. Finally, document each rule. Record who asked for it, why, and when it should be reviewed. In a year, nobody remembers why port 8443 was opened for a particular address, and a note is the only difference between a confident removal and a risky guess.

### Turning a request into a rule

Rules usually start as a vague request. A manager says "the new accounting program does not work". The wrong response is to open everything the program might use. The right response is to find out what the program needs: which computers run it, which server it talks to, and which protocol and port. Suppose the answer is that the finance computers, 192.168.10.0/28, need to reach a supplier's service at 198.51.100.50 on TCP 8443. The rule then says exactly that: source zone INSIDE, source address group `FINANCE-NET`, destination zone OUTSIDE, destination 198.51.100.50, service TCP 8443, action allow, log at session end, owner and review date recorded. It is narrow, easy to verify and easy to remove when the contract ends.

Place the new rule carefully. If an earlier rule already denies that destination, or a broad allow above it already covers the traffic, the new rule will either never match or make no difference. After adding it, test from a finance computer that the program works, and from a computer outside the group that the access is still blocked. The second test is the one that proves the rule is not wider than you meant.

### In practice

A Cisco IOS ZBF policy that lets the inside zone browse the web and use DNS, tracked statefully, and drops everything else:

```text
class-map type inspect match-any CM-WEB-DNS
 match protocol http
 match protocol https
 match protocol dns
!
policy-map type inspect PM-INSIDE-TO-OUTSIDE
 class type inspect CM-WEB-DNS
  inspect
 class class-default
  drop
!
zone-pair security INSIDE-TO-OUTSIDE source INSIDE destination OUTSIDE
 service-policy type inspect PM-INSIDE-TO-OUTSIDE
```

The `class-map` says which traffic to match, here web and DNS. The `policy-map` says what to do with each class: `inspect` for the class we want, and `drop` for `class-default`, which catches everything else. The `zone-pair` attaches the policy to the INSIDE to OUTSIDE direction.

`inspect` allows the traffic and tracks it statefully, so replies are allowed back. `pass` allows traffic one way only, without tracking it, and `drop` discards it. To see the live sessions and counters:

```text
show policy-map type inspect zone-pair INSIDE-TO-OUTSIDE sessions
```

### Common mistakes

- Putting a broad allow above a specific deny so the deny never matches.
- Writing `any` for source, destination or service because the real requirement was never asked for.
- Forgetting the order of rules when adding a new one at the bottom of a long list.
- Opening a port for a request with no owner, no reason and no review date.
- Turning on logging for every rule and then ignoring the logs.

### Key ideas

- A rule matches zones, addresses, services (and sometimes applications and users) and then takes an action.
- The first matching rule wins, so specific rules go above general ones.
- Default deny is the foundation; be specific rather than writing "any".
- Drop is silent, reject answers with an error; choose by where the traffic comes from.
- Use named objects, purposeful logging and a written reason for every rule.

### Key terms

- **Rule base**: the ordered list of firewall rules, also called the policy or rulebase.
- **Default deny**: dropping everything that no rule allows.
- **Drop versus reject**: discarding silently versus sending back an error.
- **Service object**: a named protocol and port, such as HTTPS on TCP 443.
- **Address group**: a named set of addresses used in rules.

## Lesson 4: NAT on a firewall

The edge firewall of our company has a second job. The office uses private addresses such as 192.168.10.25, and those cannot be used on the internet, so something has to translate them. The firewall is the natural place, because every packet already crosses it. That means NAT, the address translation you met in Module 11, and the rule base now have to be planned together. This lesson explains the two directions of translation, why NAT is not security, and why the same server can have two addresses that confuse your rules.

### Hiding inside addresses: source NAT

**Source NAT** changes the source address of outbound traffic. Many private hosts share one public address, using different port numbers to keep their conversations apart, which is port address translation (**PAT**). The laptop at 192.168.10.25 sends a request from port 51514. The firewall rewrites the source to its public address, say 203.0.113.2, with a port of its own choosing, and keeps a record. When the reply comes back to that public address and port, the firewall looks up the record and rewrites the destination back to the laptop. Because the table lives on the firewall, this fits naturally with the state table of Lesson 1.

### Publishing a server: destination NAT

Source NAT is for connections that start inside. A web server in the DMZ at 192.168.20.10 must be reachable from outside, where nobody knows its private address. **Destination NAT** changes the destination of inbound traffic: a packet for 203.0.113.2 on TCP 443 is rewritten so that it goes to 192.168.20.10. This is often called port forwarding or a static NAT.

The most important point of this lesson is that translation is not permission. NAT changes addresses and does not decide who is allowed through. A server published by destination NAT is open to the whole internet unless the rule base restricts it, and a private address is no protection, because attackers target the published address anyway. A published server needs a security rule allowing exactly the port you intend and nothing more.

### Why the rules and NAT must agree

Here a trap waits. The server has two addresses, the real private one and the public one, and the rule base must refer to the right one. Vendors differ. On Cisco ASA software 8.3 and later, access rules refer to the real (private) address of the server. On Palo Alto Networks firewalls, security rules use the original, pre-NAT addresses together with the destination zone after translation. If you write the wrong one, the translation exists, the rule exists, and the connection fails anyway. When a published service does not work, check the NAT table first, then which address your vendor expects in the rule.

NAT rules are normally checked from the top and the first match wins, just like security rules, so a broad NAT rule above a specific one can hide it. Two further effects surprise people. Inside users who reach an inside server through its public address may need an extra rule, **hairpin NAT**, so that the reply comes back through the firewall and not directly, which would break the conversation. And logs on the far side show only the translated address, so to trace a user you need the NAT table, or logs that record both the original and the translated address.

### Following a published server through the firewall

Take the web server again, at 192.168.20.10, published as 203.0.113.2 on TCP 443. A visitor at 198.51.100.77 sends a packet to 203.0.113.2. The firewall's destination NAT rule rewrites the destination to 192.168.20.10, the security rule checks that OUTSIDE may reach the DMZ web server on TCP 443, and the packet is forwarded. The server's reply goes to 198.51.100.77. On the way out, the firewall matches the connection in its table and rewrites the reply's source back to 203.0.113.2, so the visitor sees a conversation with the address they used. The server itself never knows its public address.

Two things can go wrong, and they are the questions to ask when a published service fails. Is there a translation at all? `show ip nat translations` on a Cisco router, or the NAT counters on other platforms, tells you whether the NAT rule matched. And is there a security rule that allows the traffic after translation, using the address form your vendor expects? A working translation with a missing or mis-addressed security rule is the commonest cause: the connection is translated and then dropped.

### In practice

Source NAT on a Cisco IOS router with firewall policy, sharing the outside interface address with the whole inside network:

```text
ip access-list standard NAT-INSIDE
 permit 192.168.10.0 0.0.0.255
!
interface GigabitEthernet0/0
 ip nat inside
interface GigabitEthernet0/1
 ip nat outside
!
ip nat inside source list NAT-INSIDE interface GigabitEthernet0/1 overload
```

The access list says which addresses may be translated, `ip nat inside` and `ip nat outside` mark the interfaces on each side, and `overload` turns on PAT, so many hosts share the outside interface's address.

A static destination NAT that publishes a web server at `192.168.20.10` on the router's outside address (the documentation address `203.0.113.2` stands in for a real public address):

```text
ip nat inside source static tcp 192.168.20.10 443 203.0.113.2 443
```

Check the translations with `show ip nat translations`. Allow the traffic in the zone policy as well, or the translation will exist but the connection will still be dropped.

### Common mistakes

- Believing that a hidden private address cannot be attacked.
- Publishing a server with destination NAT and forgetting to add the matching allow rule, or adding an allow that is wider than needed.
- Using the translated address in a rule on a platform that expects the original one, or the reverse.
- Putting a broad NAT rule above a specific one.

### Key ideas

- Source NAT with PAT lets many private hosts share one public address; the firewall keeps a table to send replies back.
- Destination NAT publishes an inside server on a public address and port.
- NAT is not security: a published server still needs a rule restricting it.
- Rules and NAT must use the address the platform expects, which differs by vendor.
- Order matters in NAT too, hairpin cases need extra rules, and logs show translated addresses.

### Key terms

- **Source NAT**: changing the source address of outbound traffic.
- **Destination NAT**: changing the destination address of inbound traffic, used to publish servers.
- **PAT**: many private addresses sharing one public address by using different ports.
- **Port forwarding**: sending traffic for one public port to an inside host.
- **Hairpin NAT**: translating traffic that goes out and back through the same firewall interface.

## Lesson 5: Next-generation firewall features

A stateful firewall that allows TCP 443 to the internet allows all of TCP 443, and these days almost everything uses it: web mail, file sharing, video calls, software updates, and malware phoning home. A rule based on port numbers cannot tell them apart. A next-generation firewall (NGFW) adds visibility into applications and users, and often threat prevention, on top of stateful filtering. This lesson explains what each feature does, what it costs, and how to introduce it without breaking the business.

### Applications and users

The first feature is application identification. The firewall examines the traffic itself, the behaviour of the protocol and its recognisable patterns, to work out which application it is, whatever port it uses, and then applies policy to the application. The second is identity. The firewall learns which user is on which IP address from a directory such as Active Directory, so a rule can say "the finance group" instead of a list of addresses that changes as people move around. Logs that show a username are also far easier to investigate than logs that show only an address.

Compare two rules for the same goal, letting staff use a cloud file-sharing service. The traditional rule allows TCP 443 to any destination, and so allows every other service on port 443. The NGFW rule names the application, the user group and the action, so it allows the one service and nothing else.

### Looking for threats

An **intrusion prevention system (IPS)** compares traffic with signatures of known attacks and can drop packets that match. URL and DNS filtering groups websites into categories such as malware or gambling, and policy allows or blocks a category. Files can be scanned as they cross the firewall, and unknown files can be run in an isolated environment, a sandbox, to see what they do before the user receives them. All of this depends on updates: an NGFW with out-of-date signatures and categories protects far less than one that is current, so make updates part of routine maintenance.

### Decrypting traffic

Most traffic is encrypted, and the firewall cannot inspect what it cannot read. **TLS inspection** solves this by acting as an intermediary: the firewall decrypts the traffic, inspects it, and encrypts it again, using a certificate that the clients have been configured to trust. It is powerful and costly. It needs processing power, it can break applications that expect to see the real server's certificate, and it raises privacy and legal questions, so organisations usually exempt categories such as banking and health care. Lesson 8 returns to this in detail.

### Costs and limits

A practical warning applies to sandboxing and file scanning: they add delay, because the firewall may hold a file until the verdict arrives, so users can notice a pause on large downloads. Features take performance. The throughput a vendor quotes for plain firewalling is higher than the throughput with IPS, TLS inspection and malware scanning all turned on, so size the device for the features you will actually use, and check the vendor's published figure with those features on. An NGFW is also not a replacement for the basics. Zones, default deny and tidy rules still do most of the work, and the application features refine a sound policy, not rescue a poor one.

### Why identification beats a port number

To see why this matters, think about a rule meant to stop employees using an unapproved file-sharing service. A port-based firewall cannot do it, because the service uses port 443, the same as the company's own web mail. Blocking 443 would stop all web browsing. The only port-based alternatives are to block nothing or to block everything. Application identification gives a third choice: block that one application and leave the rest of 443 alone. The same reasoning applies to the identity feature. A port-based rule for "the finance team" must list the team's addresses, and it is wrong whenever someone changes desks, whereas a group-based rule follows the people.

The features also work together. A user in the finance group visits a website that is categorised as malware. URL filtering blocks the request, the log records the username, the category and the time, and the security team can see at once who tried to visit what, without hunting for whoever had that address at that moment. This is what the extra processing buys, and why it is worth turning on in stages.

### In practice

A cautious introduction, in order. First, turn on application identification in a monitoring mode that allows everything and logs, and read the logs for a week to learn what really crosses the firewall. Next, write application and group rules and replace the broadest port-based rules one at a time. Then enable a security profile for a small group, check the logs for legitimate traffic being blocked, and only then widen it. Never switch everything on for everyone at once.

An example of an NGFW rule in plain form:

```text
Rule 12: source zone INSIDE, user group Staff,
         destination zone OUTSIDE, application cloud-file-sharing,
         action allow, security profile STANDARD, log at session end
```

The exact rule layout and application names depend on the product. The point of the example is the shape: zones, a group, an application, an action, a threat profile and a logging choice, in one rule.

### Common mistakes

- Buying an NGFW and using it as a port-based firewall with the new features off.
- Turning on TLS inspection everywhere without a plan for exceptions and for trusting the certificate.
- Ignoring performance limits until users complain.
- Letting signature and category updates lapse.
- Blocking an entire category with no process for business exceptions.

### Key ideas

- Port numbers no longer identify applications, so an NGFW identifies them from the traffic.
- Identity-based rules use the user or group learned from a directory.
- IPS, URL filtering and file scanning look for threats and need current updates.
- TLS inspection allows deeper checks at a cost in performance, compatibility and privacy.
- Enable features gradually, size the device for them, and keep the basics tidy.

### Key terms

- **NGFW**: a firewall that adds application, user and threat awareness to stateful filtering.
- **Application identification**: recognizing an application from its traffic, not its port.
- **IPS**: intrusion prevention, dropping traffic that matches known attack patterns.
- **TLS inspection**: decrypting and inspecting encrypted traffic, then re-encrypting it.
- **URL filtering**: allowing or blocking sites by category or address.
- **Sandbox**: an isolated environment where an unknown file is run to observe its behaviour.

## Lesson 6: Review and clean up a rule base

A firewall installed five years ago has seen five years of requests. Projects ended and servers were retired, staff came and went, and a hurried rule was added "just for testing". Nobody removes a rule, because nobody is sure it is not needed, and the fear of breaking something is stronger than the wish for tidiness. The rule base then holds hundreds of entries, no one can read it, and an attacker needs only one forgotten opening. This lesson teaches how to review a rule base safely: what to look for, how to use the firewall's own counters, and how to remove rules without causing an outage.

### What goes wrong as rules accumulate

Every extra rule is more to read, more to get wrong and more attack surface. Three kinds of problems appear again and again. A **shadowed rule** is a rule that can never match, because an earlier, broader rule already catches the same traffic. It does nothing, but it misleads: the reader assumes it is in force. An overly broad rule has `any` in the source, destination or service, or covers a wide address range, with no recorded reason. And a stale rule exists for something that no longer exists, such as a server decommissioned two years ago. If its address is later given to a new device, that device inherits the permission.

Each rule should also have an owner and a reason, and temporary rules should have an end date. Without these, you cannot tell whether a rule matters.

### Using evidence

Most firewalls count how often each rule matches, the **hit count**. A rule with zero hits over a long period, for example 90 days, is a candidate for removal. It is only a candidate, because some rules cover rare events such as a year-end job or a disaster recovery plan that has not been needed yet. Ask the owner before removing it, and if there is no owner, ask the teams whose systems it concerns.

A careful review has a method. Export the rule base and its hit counts. List the rules with no hits, the rules with `any`, and the rules with no owner. Ask each owner whether a flagged rule is still needed. Then change the firewall in a safe order: back up the configuration so you can go back, **disable** the approved rules rather than deleting them, wait a set period to see whether anyone complains, and only then delete them. Moving a rule to a clearly labelled disabled section is a good halfway step.

### Change control

The review is not a one-off. A change process records the request, who approved it, what changed and how it was tested, so that every rule has a history. Repeat the review on a regular cycle, quarterly or yearly. After each change, test in both directions: confirm that the traffic the business needs still works and that the traffic you meant to block is blocked. The second test is the one people skip, and it is the one that shows a rule did what you intended.

Avoid risky timing. A clean-up done in a rush on a Friday afternoon, with no backup and no rollback plan, turns a housekeeping task into an outage over the weekend. Keep every change small, recorded and reversible.

### Reading a rule base like an auditor

It helps to read a rule base the way an auditor does, looking for questions rather than answers. For each rule, ask: who asked for this, what does it connect, is the source narrower than "any", is the service narrower than "all", and is there evidence it was used recently? A rule that fails the first question has no owner and needs one found. A rule that fails the second or third question is a candidate for being tightened rather than removed: if the hit counts show that only the finance subnet ever used a rule written for "any", you can replace "any" with the finance subnet and lose nothing.

Tightening is often safer than deleting, because it keeps the traffic that is really used and takes away the permission that is not. A rule that allowed 192.168.0.0/16 to a server, and has only ever been hit from 192.168.10.0/24, can be narrowed to that subnet with confidence. Each narrowing shrinks the attack surface a little and makes the rule base easier to read, and over several review cycles the list gets shorter and clearer.

### In practice

On a Cisco IOS ZBF device, the hit counters for each class in a policy appear in:

```text
show policy-map type inspect zone-pair INSIDE-TO-OUTSIDE
```

The output lists each class in the policy with the counts of packets and bytes it has matched, so you can see which entries are used and which are idle. A review might go like this:

1. Export the rule base and its hit counts.
2. List rules with no hits in 90 days, rules with `any` and rules without an owner.
3. Ask each owner whether a flagged rule is still needed.
4. Back up the configuration and disable the approved rules.
5. Wait a set period, then delete them and record the change.

Record what you removed and why, so a missing rule can be restored quickly.

### Common mistakes

- Deleting a rule because it had no recent hits, without asking its owner.
- Cleaning up in a rush on a Friday with no backup and no rollback plan.
- Adding a new rule for each request without checking whether an existing rule almost covers it.
- Leaving temporary "just for testing" rules in place.
- Reviewing the rules once and never again.

### Key ideas

- Rules accumulate, and shadowed, overly broad and stale rules add risk without adding protection.
- Hit counts point to candidates for removal, but only owners can confirm that a rule is not needed.
- Back up, disable, wait, then delete, and record every change.
- Every rule needs an owner, a reason and, if temporary, an end date.
- Test after each change that required traffic works and blocked traffic is blocked, and repeat the review regularly.

### Key terms

- **Shadowed rule**: a rule that never matches because an earlier rule catches its traffic.
- **Hit count**: how many times a rule has matched.
- **Rule review**: a regular check that every rule is still needed and correctly written.
- **Rollback**: returning to the last known good configuration.
- **Change control**: the process of requesting, approving, making and recording a change.

## Lesson 7: Firewall high availability

Every connection between our company and the internet passes through one firewall. If its power supply fails on a Monday morning, the office stops: no email, no web, no cloud applications. A single firewall is a single point of failure. Firewall high availability (HA) pairs two firewalls so that one can take over when the other fails, ideally without users noticing. This lesson explains the two designs, how the pair stays in step, how a failover is triggered, and the failure mode, split brain, that catches teams who have not tested their pair.

### Two designs

In an **active/standby** pair, one firewall passes all the traffic and the other waits, ready to take over. It is the simplest design and the easiest to troubleshoot, because at any moment there is exactly one place to look. In an **active/active** pair, both firewalls pass traffic, usually for different networks or contexts. It uses both devices, but each must be able to carry the whole load if its partner fails, otherwise a failure turns into overload, and the design is harder to reason about. Most small and medium networks choose active/standby.

### How the pair stays in step

For a standby to take over without trouble, it has to know what the active unit knows. Three things are shared. The first is a **heartbeat**: a regular "I am alive" message sent over a dedicated link, often a direct cable between the two units. A dedicated link means a busy data network is not mistaken for a dead partner. The second is the configuration: most platforms copy changes from one unit to the other, so the pair does not drift apart, which is also why you make changes on the active unit: on a Cisco ASA, commands entered on the active unit are replicated to the standby, and the standby's own configuration is not meant to be edited. The third is the **state table** from Lesson 1. With **state synchronisation**, the active unit copies its session table to the standby. After a failover, the standby already knows about existing connections, so downloads and SSH logins carry on instead of being dropped and rebuilt.

Neighbouring devices must also not notice that the firewall changed. They point at an address that moves to whichever unit is active. On a Cisco ASA pair, for example, the standby takes over the failed unit's IP and MAC addresses and sends gratuitous ARP packets, and on other platforms a virtual IP or MAC address does the same job. Routers and hosts keep sending to the same address, and the traffic simply arrives at a different box.

### What triggers a failover

A failover can start when the partner stops answering heartbeats, when a monitored interface goes down, or when a monitored path, such as the next hop towards the internet, stops responding. Monitoring the interfaces that matter is important, and you have to configure it, because the pair cannot guess which links the business depends on. If the active unit loses its link to the internet but is otherwise healthy, and nobody monitors that interface, it stays active and the office stays offline while a perfectly good standby sits idle.

### Split brain and preemption

The dangerous failure is **split brain**. If the HA link between the units breaks while both are healthy, each may decide the other is dead and both go active. Two units claiming the same addresses cause duplicate IP addresses and broken traffic. The risk is reduced by using more than one HA link and by monitoring the data interfaces as well as the HA link, so a unit can tell the difference between a dead partner and a broken cable.

**Preemption** lets the preferred unit take the active role back once it recovers. It sounds tidy, but it causes a second interruption at an unplanned time, so many teams turn it off and fail back during a maintenance window. Remember also that HA protects against hardware failure, not against mistakes: both units share the same configuration, so a bad rule is copied to both.

### What a failover looks like to users

Walk through an unplanned failover to see why each piece matters. At 09:12 the active firewall's power supply fails. The standby stops receiving heartbeats from its partner, waits a few seconds to be sure that it is not a brief glitch, and then becomes active. It takes over the active unit's IP and MAC addresses, so the routers and the office switches keep sending to the same addresses. Because state was synchronised, the standby already knows about the manager's video call and a large file transfer, so they carry on with a short pause, and nobody opens a ticket. Without state synchronisation, every connection would have been dropped, and every user would have had to reconnect.

Now compare an unplanned failover with a planned one in a maintenance window. In a planned test you can watch for the things that do not fail over cleanly: a VPN tunnel that takes a minute to rebuild, an application with a short idle timeout, a licence that was only applied to one unit. The test is much cheaper than finding out during a real outage, and it is also the moment to check that the new active unit sees the internet through the same path as the old one.

### In practice

On a Cisco ASA, the current HA state is shown with:

```text
show failover
```

The output tells you which unit is active, whether the standby is ready, which interfaces are monitored and when the last failover happened. Other vendors have an equivalent command; look it up in your product's documentation.

A sensible HA routine looks like this:

1. Confirm both units run the same software version and have the same licences.
2. Check that the standby is healthy and its state is synchronized.
3. In a maintenance window, trigger a manual failover and check that users, VPNs and key applications still work.
4. Check the logs to see why and when any unplanned failover happened.
5. Fail back, or leave the roles as they are, according to your design.

Test failover before you need it. A pair that has never failed over in a test often fails over badly in a real outage.

### Common mistakes

- Buying a second firewall but never testing a failover.
- Upgrading one unit and leaving the other on a different software version for weeks.
- Using only one HA link, so a single cable fault can cause split brain.
- Not monitoring the interfaces that matter, so the active unit loses its internet link and stays active.
- Making configuration changes on the standby unit, where the platform refuses or discards them, instead of on the active unit.
- Assuming HA protects against a bad rule: both units share the same configuration, so a mistake is copied to both.

### Key ideas

- Active/standby is simpler; active/active uses both units but each must be able to carry the full load.
- A heartbeat over a dedicated link, configuration sync and state sync let the standby take over smoothly.
- Neighbours keep sending to an address (and MAC address) that moves to the active unit.
- Failover is triggered by lost heartbeats or failed monitored interfaces and paths.
- Split brain, caused by a lost HA link, is reduced with several links; HA does not protect against configuration mistakes.

### Key terms

- **High availability (HA)**: running redundant devices so service continues when one fails.
- **Failover**: the standby unit taking over the active role.
- **Heartbeat**: a regular message that tells the partner a unit is alive.
- **State synchronization**: copying the session table to the standby so existing connections survive a failover.
- **Split brain**: both units believing they are active at the same time.
- **Preemption**: the preferred unit taking the active role back after it recovers.

## Lesson 8: App-ID, user-ID and TLS decryption

Lesson 5 introduced next-generation firewall features. This lesson looks at three of them in more detail: recognising applications, tying traffic to people, and looking inside encrypted traffic. The names "App-ID" and "User-ID" come from Palo Alto Networks; other vendors offer the same ideas under different names, such as application control and identity-based policy. The question underneath all three is how a firewall can write sensible policy when nearly everything travels over the same two ports and nobody's address stays the same for long.

### Recognising applications

Most traffic now uses ports 80 and 443, so a port number says little about what is really running. The firewall looks at protocol behaviour, signatures and, where it can see them, the contents of the traffic to name the application, for example a file-sharing service or a video call, and applies a rule to that name. This is **application identification**. It means a rule can allow a business cloud service while blocking a peer-to-peer file-sharing tool that also uses port 443.

Identification is not perfect. Traffic that the firewall cannot name appears as "unknown", and a new or unusual application may be misnamed. Review the logs for unknown traffic regularly instead of trusting the labels blindly.

### Tying traffic to people

An IP address says which device sent the traffic, but policy is usually about people. **User identification** maps an address to a person or group by reading information from a source such as Active Directory login events, a RADIUS or 802.1X session, a VPN login or a captive portal. A rule can then say "the Finance group may use this application" instead of "10.1.20.0/24 may use it".

This matters because addresses change as people move between desks, Wi-Fi and VPN. A rule based on an address range follows the desk, and a rule based on a group follows the person. Logs that show a username are also much easier to investigate. The mapping must be kept current, though: if it lags, a person who has just logged in may not match their group's rule for a short time.

### Looking inside encrypted traffic

Most web traffic is encrypted with TLS. Without decryption, the firewall sees only the destination and a little metadata, so IPS, malware scanning and detailed application control are limited. There are two ways to open it up, depending on whose traffic it is.

For outbound traffic, the method is called a **forward proxy**. The firewall presents the client with a certificate that the firewall itself has signed, and opens a separate TLS session to the real server. It reads the traffic in the middle and passes it on. For this to work without warnings, client devices must trust the firewall's signing certificate, which administrators usually deploy through a management tool such as group policy. For inbound traffic to your own servers, the firewall can be given the server's private key, or act as a proxy for the server, so that it can inspect traffic arriving from the internet. That private key is extremely valuable and must be protected carefully.

### Deciding what not to decrypt

Decryption is not all or nothing. Do not decrypt categories such as banking, health care and other private services unless your policy and local law allow it. Applications that use **certificate pinning**, where the application accepts only one specific certificate, will fail when decrypted, so they need an exception. Decryption also uses processing power, so check the vendor's published decryption throughput for your model, and be aware that newer protocol versions and features can limit what a firewall is able to inspect.

Inspecting staff traffic has privacy and legal consequences, and surprising people is not a good policy. Decryption should be covered by a written policy, approved by the right people in the organisation, and staff should be told. If you are unsure what the law requires where you work, ask your legal team before enabling it.

### Why the rollout is gradual

The reasons for a gradual rollout are practical. Each of these features depends on something outside the firewall that might be wrong. Application identification depends on up-to-date signatures. User identification depends on a directory feed and on the login events the firewall can see. Decryption depends on a certificate being deployed to every device and on a policy that says what may be inspected. If you switch on all three together and users complain that nothing works, you will not know which one is the cause.

Introducing them one at a time, with a monitoring period first, gives you evidence at each step. In the monitoring period you learn which applications your staff really use, including some nobody listed. You see which devices have no user mapping, such as printers and servers, so that you can write rules for them separately. And you discover which applications break when decrypted, so exceptions exist before decryption reaches the whole company. A rule base built from observed behaviour is far more accurate than one built from guesses.

### In practice

A typical rollout:

1. Turn on application identification in monitoring mode and read the logs to see what really crosses the firewall.
2. Connect the firewall to your identity source and confirm that usernames appear in the traffic logs.
3. Write rules in terms of applications and groups, and replace broad "allow any" rules one at a time.
4. Deploy the firewall's decryption certificate to managed devices.
5. Start decrypting a small, low-risk group of traffic, add exceptions for pinned applications and sensitive categories, and widen the scope as problems are fixed.

A fictional example of an identity rule, written in plain language:

```text
Allow   group "Finance"   to   application "accounting-saas"   in zone OUTSIDE
Deny    any user          to   application "peer-to-peer"      in zone OUTSIDE
```

The exact syntax differs from vendor to vendor, so use your platform's documentation for the real commands.

### Common mistakes

- Trusting an application name blindly and not reviewing the logs for traffic labelled "unknown".
- Writing identity rules without checking that the user mapping is current, so rules fail for people who just logged in.
- Turning on decryption for everyone at once and breaking applications.
- Forgetting to deploy the firewall certificate to every device, so users see certificate warnings.
- Decrypting sensitive categories without approval.
- Never updating the application and threat signatures.

### Key ideas

- Application identification names the application from its behaviour, not its port, and unknown traffic needs review.
- User identification maps addresses to people and groups, so rules and logs follow the person.
- Forward proxy decryption needs the firewall's certificate trusted by clients; inbound decryption needs the server's key, which must be protected.
- Exempt sensitive categories and pinned applications, and expect a cost in performance.
- Decryption needs a written, approved policy.

### Key terms

- **Application identification**: naming an application from its traffic behaviour, not its port.
- **User identification**: linking an IP address to a user or group.
- **TLS decryption**: opening encrypted traffic for inspection and re-encrypting it.
- **Forward proxy**: decryption of outbound client traffic using a certificate the firewall signs.
- **Certificate pinning**: an application accepting only a specific certificate, which breaks inspection.
