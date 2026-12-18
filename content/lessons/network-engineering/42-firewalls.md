# Module 42: Firewalls

A firewall is a device or service that sits between networks and decides which traffic may pass, based on a written policy. Module 41 showed that an ACL can filter packets one at a time. A firewall goes further: it remembers connections, groups interfaces into zones, and on newer products understands applications and users. This module covers stateful inspection, security zones, writing and ordering rules, NAT on a firewall, next-generation features, and how to review a rule base that has grown messy. Examples use Cisco IOS zone-based policy firewall syntax and Linux nftables, with invented networks in private address ranges. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Stateful firewalls

A stateful firewall tracks each connection it allows, so it can decide whether a packet belongs to a conversation that was already approved.

### Key ideas
- **A stateless filter judges every packet alone.** A basic ACL has no memory, so you must write a rule for replies as well as requests.
- **A stateful firewall keeps a state table.** When the first packet of an allowed connection arrives, the firewall adds an entry. Packets that match an entry in either direction are allowed without being checked against the rule base again.
- **An entry is identified by a few header fields.** Commonly the source and destination addresses, the protocol, and the source and destination ports, often called the 5-tuple.
- **Replies are allowed automatically.** An inside user opens a web page, the firewall records the connection, and the server's reply is allowed back in. A packet from outside that matches no entry is checked against the rules and normally dropped.
- **TCP state can be followed closely.** The firewall sees the handshake, and can drop packets that do not fit, such as data sent on a connection that was never opened.
- **UDP and ICMP have no handshake.** Firewalls create an entry anyway and let it expire after a timeout if no more packets arrive.
- **Some protocols open extra connections.** Active-mode FTP and some voice protocols negotiate new ports inside the first connection. Firewalls handle these with protocol helpers, sometimes called application layer gateways (ALGs).
- **The state table is finite.** A flood of connection attempts, such as a SYN flood, can fill it. Firewalls limit half-open connections and time out idle entries to protect themselves.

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

Only the first packet of a new connection is compared with the last two rules. After that, `ct state established,related` lets the rest of the conversation through. To see the entries on a Linux firewall, use `conntrack -L` if the `conntrack` tool is installed.

### Common mistakes
- Treating a firewall as a faster ACL and writing return-traffic rules that are not needed.
- Forgetting that a state entry only exists for connections that were allowed in the first place.
- Setting very long idle timeouts and filling the state table with dead entries.
- Assuming a stateful firewall understands the application. It follows the connection, not what is inside it.

### Key terms
- **Stateful inspection**: allowing or dropping packets based on whether they belong to a tracked connection.
- **State table**: the firewall's list of current connections.
- **5-tuple**: source address, destination address, protocol, source port and destination port.
- **Half-open connection**: a TCP connection where the handshake has started but not finished.
- **ALG**: a helper that lets a firewall follow protocols that open extra connections.

## Lesson 2: Security zones

A security zone is a group of interfaces that share the same level of trust, so policy can be written between zones instead of between individual ports.

### Key ideas
- **Group by trust, not by cable.** Typical zones are inside (users), outside (the internet) and a DMZ (servers that the internet may reach, such as a public web server).
- **Traffic inside one zone is usually allowed.** Traffic between zones is checked against policy.
- **Traffic between zones is denied unless a policy permits it.** This default is what makes zones safer than a long list of exceptions.
- **Policy has a direction.** A rule for inside to outside does not allow outside to inside. Each direction is written, or permitted by connection tracking, on its own.
- **The firewall itself can be a zone.** Traffic to and from the device, such as management logins and routing protocols, is controlled separately from traffic passing through it.
- **A DMZ limits damage.** If a public server is compromised, rules from the DMZ to the inside zone should be few or none, so the attacker cannot move straight into the user network.
- **Zones need clear names and purposes.** A zone for every small difference makes the policy hard to read, and one big zone defeats the point.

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

An interface that is in a zone cannot exchange traffic with an interface in another zone until a zone pair with a policy exists. Check the result:

```text
show zone security
show zone-pair security
```

Cisco's ZBF treats the router's own traffic (the self zone) separately: by default, traffic to and from the router itself is allowed, and it is restricted by creating zone pairs that use the `self` zone.

### Common mistakes
- Putting an interface in a zone and then wondering why all its traffic to other zones stopped. Without a zone pair and policy, it is dropped.
- Writing a policy for inside to outside and assuming outside to inside works the same way.
- Letting the DMZ talk freely to the inside zone, which removes the protection the DMZ is for.
- Mixing a zone-based configuration with older per-interface inspection on the same interface.

### Key terms
- **Security zone**: a group of interfaces with the same trust level.
- **DMZ**: a zone for servers that outside users may reach, kept apart from the inside network.
- **Zone pair**: a direction between two zones, with a policy attached.
- **Self zone**: in Cisco ZBF, the router's own traffic.
- **Trust level**: how much the network treats traffic from a zone as safe.

## Lesson 3: Writing firewall rules

A firewall rule base is an ordered list, like an ACL, but each rule normally names zones, addresses, services and an action.

### Key ideas
- **A rule has match fields and an action.** Match fields are usually source zone, destination zone, source and destination address, service (protocol and port), and sometimes application or user. Actions are allow (accept, permit or inspect), deny or drop, and often log.
- **Rules are checked from the top and the first match wins.** Put specific rules above general ones, as with ACLs.
- **Default deny is the safe foundation.** Allow what the business needs and let everything else fall to a final deny rule.
- **Drop and reject differ.** A drop discards the packet silently, so the sender waits for a timeout. A reject sends back an error such as a TCP reset or an ICMP unreachable message. Dropping gives an outsider less information, and rejecting makes internal failures show up faster.
- **Use objects and groups.** Name addresses and services (`WEB-SERVERS`, `FINANCE-NET`) so a rule reads clearly and a change is made in one place.
- **Be specific.** `allow any any any` is not a policy. Name the source, the destination and the port.
- **Log with a purpose.** Log denies you want to investigate and important allows. Logging everything buries real events and can slow the device.
- **Document each rule.** Record who asked for it, why, and when it should be reviewed.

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

`inspect` allows the traffic and tracks it statefully, so replies are allowed back. `pass` allows traffic one way only, without tracking it, and `drop` discards it. To see the live sessions and counters:

```text
show policy-map type inspect zone-pair sessions
```

### Common mistakes
- Putting a broad allow above a specific deny so the deny never matches.
- Writing `any` for source, destination or service because the real requirement was never asked for.
- Forgetting the order of rules when adding a new one at the bottom of a long list.
- Opening a port for a request with no owner, no reason and no review date.
- Turning on logging for every rule and then ignoring the logs.

### Key terms
- **Rule base**: the ordered list of firewall rules, also called the policy or rulebase.
- **Default deny**: dropping everything that no rule allows.
- **Drop versus reject**: discarding silently versus sending back an error.
- **Service object**: a named protocol and port, such as HTTPS on TCP 443.
- **Address group**: a named set of addresses used in rules.

## Lesson 4: NAT on a firewall

Most edge firewalls also translate addresses, so NAT and the rule base have to be planned together.

### Key ideas
- **Source NAT hides inside addresses.** Many private hosts share one public address, as in module 11, using port address translation (PAT).
- **Destination NAT publishes a server.** A rule that translates traffic arriving at a public address and port to a private server is often called port forwarding or a static NAT.
- **Translation does not replace security.** NAT changes addresses. It does not decide who is allowed through. A server published with destination NAT is open to the internet unless the rule base restricts it.
- **Rules and NAT must agree on which address to use.** Vendors differ. On Cisco ASA software 8.3 and later, access rules refer to the real (private) address of the server. On Palo Alto Networks firewalls, security rules use the original (pre-NAT) addresses with the post-NAT zone. Read your vendor's documentation, because writing the wrong address is a common reason a published service does not work.
- **NAT order matters.** Most firewalls check NAT rules from the top, first match wins, just like security rules, so a general rule can hide a specific one.
- **Hairpinning needs care.** Inside users reaching an inside server through its public address may need an extra NAT rule so the reply comes back through the firewall.
- **Logs show addresses after translation.** To trace a user, you need the NAT table or logs that record both the original and the translated address.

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

### Key terms
- **Source NAT**: changing the source address of outbound traffic.
- **Destination NAT**: changing the destination address of inbound traffic, used to publish servers.
- **PAT**: many private addresses sharing one public address by using different ports.
- **Port forwarding**: sending traffic for one public port to an inside host.
- **Hairpin NAT**: translating traffic that goes out and back through the same firewall interface.

## Lesson 5: Next-generation firewall features

A next-generation firewall (NGFW) adds visibility into applications and users, and often threat prevention, on top of stateful filtering.

### Key ideas
- **Port numbers no longer identify applications.** Many applications use TCP 443, so an NGFW looks at the traffic itself to tell which application it is and applies policy to the application.
- **Rules can use identity.** The firewall can learn which user is on an IP address from a directory such as Active Directory, so a rule can say "finance group" instead of a list of addresses.
- **Intrusion prevention (IPS).** The firewall compares traffic with signatures of known attacks and can drop matching packets.
- **URL and DNS filtering.** Sites are grouped into categories such as malware or gambling, and policy allows or blocks a category.
- **Malware and sandbox checks.** Files can be scanned as they cross the firewall, and unknown files may be run in an isolated environment.
- **TLS inspection is possible but costly.** Most traffic is encrypted. To look inside, the firewall decrypts it, inspects it and encrypts it again, using a certificate that clients are configured to trust. It takes processing power, can break some applications, and raises privacy and legal questions, so organizations usually exempt categories such as banking and healthcare.
- **Features affect performance.** Throughput quoted for plain firewalling is higher than with IPS, TLS inspection and malware scanning turned on. Size the device for the features you will use.
- **Signatures and categories need updates.** An NGFW with out-of-date threat data protects far less.
- **NGFW is not a replacement for basics.** Zones, default deny and tidy rules still do most of the work.

### In practice
Compare two rules for the same goal, letting staff use a cloud file-sharing service. The traditional rule allows TCP 443 to any destination, which also allows every other service on port 443. The NGFW rule names the application, the user group and the action:

```text
Rule 12: source zone INSIDE, user group Staff,
         destination zone OUTSIDE, application cloud-file-sharing,
         action allow, security profile STANDARD, log at session end
```

The exact rule layout and application names depend on the product. Test a new profile on a small group, check the logs for blocked legitimate traffic, and only then apply it widely.

### Common mistakes
- Buying an NGFW and using it as a port-based firewall with the new features off.
- Turning on TLS inspection everywhere without a plan for exceptions and for trusting the certificate.
- Ignoring performance limits until users complain.
- Letting signature and category updates lapse.
- Blocking an entire category with no process for business exceptions.

### Key terms
- **NGFW**: a firewall that adds application, user and threat awareness to stateful filtering.
- **Application identification**: recognizing an application from its traffic, not its port.
- **IPS**: intrusion prevention, dropping traffic that matches known attack patterns.
- **TLS inspection**: decrypting and inspecting encrypted traffic, then re-encrypting it.
- **URL filtering**: allowing or blocking sites by category or address.

## Lesson 6: Review and clean up a rule base

Firewall rule bases grow over the years, and every extra rule is more to read, more to get wrong and more attack surface. Reviewing them is routine work.

### Key ideas
- **Rules pile up.** Projects end, servers are retired and staff leave, but the rules that served them stay unless someone removes them.
- **Look for shadowed rules.** A rule that can never match because an earlier, broader rule already catches the same traffic is shadowed. It does nothing, and it hides what was intended.
- **Look for overly broad rules.** `any` in source, destination or service, and wide address ranges, deserve a justification.
- **Use hit counters.** Most firewalls count how often each rule matches. A rule with zero hits over a long period, such as 90 days, is a candidate for removal, but check first, because some rules cover rare events such as year-end jobs or disaster recovery.
- **Check ownership and expiry.** Each rule should have an owner and a reason. Temporary rules should have an end date.
- **Back up before changing.** Save the current configuration so you can roll back.
- **Disable before you delete.** Turn a rule off, or move it to a clearly labelled disabled section, wait for complaints, and delete it later.
- **Use a change process.** Record the request, approval, change and test, and review in a regular cycle, for example every quarter or year.
- **Test after the change.** Confirm that the traffic the business needs still works and that the traffic you meant to block is blocked.

### In practice
On a Cisco IOS ZBF device, the hit counters for each class in a policy appear in:

```text
show policy-map type inspect zone-pair INSIDE-TO-OUTSIDE
```

A review might go like this:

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

### Key terms
- **Shadowed rule**: a rule that never matches because an earlier rule catches its traffic.
- **Hit count**: how many times a rule has matched.
- **Rule review**: a regular check that every rule is still needed and correctly written.
- **Rollback**: returning to the last known good configuration.
- **Change control**: the process of requesting, approving, making and recording a change.
