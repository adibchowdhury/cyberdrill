# Module 41: Access Control Lists

An access control list (ACL) is an ordered list of permit and deny rules that a router, layer 3 switch or firewall applies to traffic. ACLs are one of the first security tools a network engineer learns and one of the easiest to get wrong, because a single misplaced line can block everyone or allow everything. This module covers what ACLs do, the difference between standard and extended lists, wildcard masks, where to place a list and why order matters, and how to troubleshoot one. Commands are Cisco IOS and IOS XE; other vendors use different syntax for the same ideas. Examples use invented networks in private address ranges.

## Lesson 1: What ACLs do

An ACL gives a device a way to decide, packet by packet, whether to allow or drop traffic based on information in the packet headers.

### Key ideas
- **An ACL is a list of rules called access control entries (ACEs).** Each entry says `permit` or `deny` and describes the traffic it matches.
- **Rules are checked from the top, in order.** The first entry that matches decides the packet's fate, and the rest are not checked.
- **There is an implicit `deny any` at the end.** If no entry matches, the packet is dropped. An ACL that contains only `deny` lines therefore blocks everything.
- **An ACL does nothing until it is applied.** You create it, then attach it to an interface, in one direction: `in` (traffic arriving on the interface) or `out` (traffic leaving it). One ACL per protocol, per direction, per interface is allowed.
- **ACLs filter traffic passing through the device.** On Cisco IOS, an ACL applied to an interface does not filter traffic the router itself generates. To limit who can log in to the router, use an ACL on the VTY lines.
- **ACLs match header fields.** Depending on type, these include source and destination IP addresses, protocol (TCP, UDP, ICMP) and port numbers.
- **ACLs have uses beyond filtering.** They also select traffic for NAT, VPNs, route filtering and QoS.
- **Numbered and named lists.** Older lists use numbers (1 to 99 for standard, 100 to 199 for extended). Named lists are easier to read and edit, and are preferred.
- **Stateless by nature.** A basic ACL looks at each packet alone and does not remember connections. A reply packet must be permitted explicitly. Stateful firewalls, covered in the next module, track connections.

### In practice
A named standard ACL that matches one network, applied inbound on an interface:

```text
ip access-list standard STAFF-ONLY
 permit 10.10.10.0 0.0.0.255
!
interface GigabitEthernet0/1
 ip access-group STAFF-ONLY in
```

Only packets whose source address is in `10.10.10.0/24` are allowed in on this interface. Everything else hits the implicit deny.

To see the lists and how many packets matched each entry:

```text
show access-lists
show ip interface GigabitEthernet0/1 | include access list
```

The match counters, such as `(12 matches)`, show whether a rule is being used. To limit who may reach the router's own login:

```text
line vty 0 4
 access-class STAFF-ONLY in
 transport input ssh
```

### Common mistakes
- Forgetting the implicit deny and blocking all traffic by writing only a `deny` rule.
- Creating an ACL but never applying it to an interface.
- Applying it in the wrong direction (`in` versus `out`).
- Expecting an interface ACL to restrict logins to the router itself.
- Forgetting that return traffic needs to be allowed by a stateless ACL.

### Key terms
- **ACL**: an ordered list of permit and deny rules used to filter or select traffic.
- **ACE**: one rule (entry) in an ACL.
- **Implicit deny**: the hidden rule at the end of every ACL that drops unmatched traffic.
- **Inbound and outbound**: the direction of an ACL relative to the interface, packets arriving or leaving.
- **Stateless**: treating each packet on its own, without tracking connections.

## Lesson 2: Standard vs extended ACLs

Cisco IOS has two main kinds of IP ACL. They differ in what they can match, and that decides where each is useful.

### Key ideas
- **Standard ACLs match only the source IP address.** They are simple and cannot tell one service from another. Numbers 1 to 99 and 1300 to 1999, or a named `standard` list.
- **Extended ACLs match much more.** Protocol, source address, destination address, and source or destination port. Numbers 100 to 199 and 2000 to 2699, or a named `extended` list.
- **Extended entry format:** `permit|deny protocol source source-wildcard [operator port] destination destination-wildcard [operator port]`.
- **Keywords make lists readable.** `any` means any address. `host 10.10.10.5` means exactly that one address. `eq` means equal to a port, for example `eq 443` or `eq www`. `established` matches TCP segments that are part of an existing session (those with the ACK or RST flag set).
- **Choose by what you must express.** "Block this subnet from everything" can be a standard ACL. "Allow this subnet to reach only the web server on port 443" needs an extended ACL.
- **Add remarks.** `remark` lines document why a rule exists, which helps the next engineer.
- **Log matches when useful.** Adding `log` to an entry records matching packets, but heavy logging can burden the device and flood the log, so use it sparingly.
- **ICMP can be matched by type.** For example, you can allow echo replies but not echo requests from outside.
- **IPv6 has its own ACLs.** They are created with `ipv6 access-list` and applied with `ipv6 traffic-filter`. Their concepts are the same.

### In practice
Only finance staff in `10.10.20.0/24` may reach the finance server `10.10.50.10` on HTTPS. Everyone else is blocked from that server, but other traffic is allowed:

```text
ip access-list extended TO-FINANCE
 remark Finance staff may reach the finance web server
 permit tcp 10.10.20.0 0.0.0.255 host 10.10.50.10 eq 443
 remark Block everyone else from the finance server
 deny   ip any host 10.10.50.10
 remark Allow all other traffic
 permit ip any any
```

Allowing replies on a stateless ACL, for traffic entering from an outside network that answers inside connections:

```text
ip access-list extended FROM-OUTSIDE
 permit tcp any 10.10.0.0 0.0.255.255 established
 deny   ip any any log
```

`established` is a simple aid and not a firewall: it only checks flags and can be fooled. A stateful firewall is a better control. Remember that `deny ip any any` is already implied; writing it with `log` is a common way to see what is being dropped.

### Common mistakes
- Using a standard ACL when the rule needs ports or destinations.
- Putting `permit ip any any` above more specific deny lines, so the denies never match.
- Forgetting the final `permit ip any any` when only a few things should be blocked, which then blocks everything else.
- Confusing source and destination ports. The server's port (for example 443) is the destination port on traffic from the client.
- Relying on `established` as full stateful protection.

### Key terms
- **Standard ACL**: a list that matches only source IP addresses.
- **Extended ACL**: a list that matches protocol, source and destination addresses and ports.
- **Named ACL**: an ACL identified by a name instead of a number, easier to edit.
- **established**: a keyword that matches TCP segments belonging to an existing connection, based on flags.
- **remark**: a comment line inside an ACL.

## Lesson 3: Wildcard masks

ACLs use wildcard masks, not subnet masks, to say which part of an address must match. Learning to read and write them is the main skill behind the syntax.

### Key ideas
- **A wildcard mask is the reverse of a subnet mask in its meaning.** A `0` bit means "this bit must match". A `1` bit means "ignore this bit".
- **Simple conversion for contiguous masks:** subtract each octet of the subnet mask from 255. The mask `255.255.255.0` becomes `0.0.0.255`; `255.255.255.192` becomes `0.0.0.63`.
- **Examples:**
  - `10.10.10.0 0.0.0.255` matches `10.10.10.0` to `10.10.10.255` (a /24).
  - `172.16.0.0 0.15.255.255` matches `172.16.0.0` to `172.31.255.255` (a /12).
  - `192.168.1.64 0.0.0.63` matches `192.168.1.64` to `192.168.1.127` (a /26).
- **`host` and `any` are shortcuts.** `host 10.1.1.5` equals `10.1.1.5 0.0.0.0`. `any` equals `0.0.0.0 255.255.255.255`.
- **The address in a rule should match the wildcard.** Write the network address, not a host inside it. IOS may accept a mis-aligned address but this is confusing and error prone.
- **Wildcards need not be contiguous.** A mask such as `0.0.0.254` ignores all but the last bit of the last octet and matches every address with an even last octet (or odd, depending on the address bits). This is rarely wise: it is easy to make errors. Keep to normal ranges unless you have a clear reason.
- **Non-aligned ranges need several entries.** A range like `10.10.10.10` to `10.10.10.20` does not fit one mask, and is written as several entries.
- **Check your work by writing the binary.** Matching bits where the wildcard is 0 and checking that the rest is free is the safest method.

### In practice
Match the subnet `192.168.40.0/22`. The mask `255.255.252.0` gives the wildcard `0.0.3.255` (255 minus 252 is 3 in the third octet):

```text
access-list 10 permit 192.168.40.0 0.0.3.255
```

This matches `192.168.40.0` through `192.168.43.255`. Check the third octet in binary: 40 is `00101000`, and the wildcard `3` is `00000011`, so the last two bits are free, giving 40, 41, 42 and 43.

Match only one VLAN's servers in the range `10.10.50.0/28` (addresses `.0` to `.15`):

```text
ip access-list standard SERVER-RANGE
 permit 10.10.50.0 0.0.0.15
```

If you are unsure, test with the ACL counters. After a test ping from a known address, `show access-lists SERVER-RANGE` shows whether the entry matched.

### Common mistakes
- Using a subnet mask (`255.255.255.0`) where a wildcard mask (`0.0.0.255`) is required.
- Subtracting from 255 incorrectly in the octet that changes, such as turning `252` into `4` instead of `3`.
- Writing a host address instead of the network address with a broader wildcard.
- Using clever non-contiguous wildcards that nobody else on the team can read.
- Trying to match an odd-sized range with one entry.

### Key terms
- **Wildcard mask**: a mask where 0 bits must match and 1 bits are ignored.
- **Contiguous mask**: a mask whose 1 bits (or 0 bits) are all in one block, like a normal subnet mask.
- **host keyword**: shorthand for a wildcard of `0.0.0.0`, matching one address.
- **any keyword**: shorthand for matching every address.

## Lesson 4: ACL placement and order

Where you apply an ACL and the order of its entries decide whether it works. A correct rule in the wrong place, or in the wrong position, does the wrong thing.

### Key ideas
- **Order matters because the first match wins.** Put the most specific entries first and the general ones last. A general `permit ip any any` early in the list makes every later `deny` unreachable.
- **A general rule of thumb for placement:**
  - Place **standard** ACLs *close to the destination*, because they match only the source and would otherwise block that source from everything else along the path.
  - Place **extended** ACLs *close to the source*, because they are precise and stop unwanted traffic before it uses the network.
- **Consider direction carefully.** Inbound ACLs filter before the routing decision, so dropped packets use no further router effort. Outbound ACLs filter after routing. Picture the interface and ask whether the traffic is arriving or leaving.
- **One list per interface, direction and protocol.** Combine all the rules for that point in one ACL.
- **Editing numbered lists is awkward.** You cannot insert a line in the middle of an old numbered list without removing it. Named lists use sequence numbers, so you can add `15 permit ...` between entries 10 and 20 and use `no 20` to delete one.
- **Reorder with care on live devices.** Applying an ACL that ends up blocking management traffic can cut you off from the device. Keep a console or out-of-band way in, and use a planned change window.
- **Test safely.** Keep a rollback ready and apply the change when few users are online. Some platforms support a timed rollback, such as `reload in 10` before a risky change (cancel it with `reload cancel` once confident), but know that it reloads the device if you forget to cancel.
- **Document the intent.** Remarks and a change record let the next person understand which rule serves which requirement.

### In practice
The requirement: finance staff `10.10.20.0/24` reach the finance server `10.10.50.10` on HTTPS, and nobody else does. The router has the staff network on `Gi0/1` and the server network on `Gi0/2`. The rule of thumb puts an extended ACL near the source, which here is inbound on `Gi0/1`. This example instead applies it outbound on `Gi0/2`, close to the server, which also works and protects the server network even if other paths are added later:

```text
ip access-list extended TO-FINANCE
 permit tcp 10.10.20.0 0.0.0.255 host 10.10.50.10 eq 443
 deny   ip any host 10.10.50.10
 permit ip any any
!
interface GigabitEthernet0/2
 ip access-group TO-FINANCE out
```

Adding a line later, between existing entries, using sequence numbers:

```text
ip access-list extended TO-FINANCE
 5 permit tcp host 10.10.30.5 host 10.10.50.10 eq 443
```

View the sequence numbers with `show access-lists TO-FINANCE`. The new entry at 5 is checked before the entries at 10, 20 and 30.

### Common mistakes
- Putting a broad `permit` before narrower `deny` entries.
- Applying a standard ACL near the source and accidentally blocking the source from every other destination.
- Applying the ACL on the wrong interface or in the wrong direction and seeing no effect.
- Locking yourself out of the router by filtering your own management session.
- Editing a live numbered ACL without a plan and creating a gap in the rules.

### Key terms
- **Sequence number**: the number of each entry in a named ACL, used to insert and delete entries.
- **Placement**: choosing which device and interface an ACL is applied to.
- **Inbound filtering**: checking traffic as it arrives at an interface, before routing.
- **Rollback**: returning to the previous working configuration.

## Lesson 5: Troubleshoot ACLs

When traffic is blocked or allowed unexpectedly, an ACL is a common cause. A calm sequence of checks finds the problem faster than changing rules at random.

### Key ideas
- **Start with the symptom and the path.** Who cannot reach what, and which devices does the traffic cross? Every ACL on that path, in both directions, may be involved.
- **Find which ACLs apply.** List interfaces and their ACLs, in both directions, on each device along the path.
- **Read the counters.** Matches against `deny` entries during a failed test point at the culprit. If counters do not increase for any entry, the traffic is not reaching that ACL (wrong interface, direction or path).
- **Think about return traffic.** A request may be allowed while the reply is blocked by a stateless list on the way back.
- **Check order and the implicit deny.** An earlier general entry may match first. A missing `permit` lets the implicit deny drop traffic.
- **Confirm addresses and masks.** A subnet mask used instead of a wildcard, or a mistyped network, is a frequent cause.
- **Check ports and protocols.** A web service might need both 80 and 443, DNS uses UDP and TCP port 53, and `ping` needs ICMP.
- **Remember NAT.** If the ACL is evaluated before or after address translation, the addresses it sees differ. Check which addresses apply at that point.
- **Use logging and packet tracing.** `log` on a `deny` shows what is being dropped. A packet tracer, a capture or a test from the same source subnet helps confirm the path. Remove or reduce logging afterwards.
- **Fix one thing, then retest.** Change one entry, repeat the same test, and record the result.

### In practice
A finance user at `10.10.20.15` cannot open `https://10.10.50.10`. Start from the router:

```text
show ip interface GigabitEthernet0/2 | include access list
show access-lists TO-FINANCE
```

Suppose the output shows:

```text
Extended IP access list TO-FINANCE
    10 deny ip any host 10.10.50.10 (48 matches)
    20 permit tcp 10.10.20.0 0.0.0.255 host 10.10.50.10 eq 443
    30 permit ip any any
```

The counters show entry 10 is matching the finance user's traffic. The deny is above the permit, so the permit never matches. The fix is to reorder, putting the permit first:

```text
ip access-list extended TO-FINANCE
 no 10
 25 deny ip any host 10.10.50.10
```

Now the order is 20 (permit), 25 (deny), 30 (permit). Retest from the user's PC, then confirm the counter on entry 20 increases. Then test from a real staff PC, or capture packets, because traffic that the router generates itself is not filtered by an outbound ACL on the same router and gives a misleading result.

### Common mistakes
- Changing rules before finding which ACL and entry is responsible.
- Reading the wrong direction: an `out` ACL does not affect traffic coming `in`.
- Ignoring the return path and testing only one direction.
- Leaving heavy `log` entries enabled on a busy interface.
- Making several changes at once, so the real fix is never identified.

### Key terms
- **Match counter**: the number shown beside an ACE that counts packets it has matched.
- **Return traffic**: the reply packets from a server back to a client.
- **Packet capture**: recording packets on a link to see exactly what is sent and received.
- **Logging (ACL)**: recording matching packets to the device log, useful for finding what a rule drops.
