# Module 41: Access Control Lists

An access control list (ACL) is an ordered list of permit and deny rules that a router, layer 3 switch or firewall applies to traffic. ACLs are one of the first security tools a network engineer learns and one of the easiest to get wrong, because a single misplaced line can block everyone or allow everything. This module covers what ACLs do, the difference between standard and extended lists, wildcard masks, where to place a list and why order matters, and how to troubleshoot one. Commands are Cisco IOS and IOS XE; other vendors use different syntax for the same ideas. Examples use invented networks in private address ranges.

## Lesson 1: What ACLs do

Picture Redfern Accounting, an invented firm with one office and a router connecting four networks: staff PCs, the finance team, a server room and guest Wi-Fi. Nothing stops a guest's phone from trying to open the finance server, and the router, left alone, would happily pass the traffic along. A router's normal job is to forward every packet toward its destination, and security needs the opposite ability: to look at a packet and say no. An ACL is how a router or layer 3 switch does that. By the end of this lesson you will be able to explain how an ACL decides, where it takes effect, and what it can and cannot do.

### A list of rules, read from the top

An ACL is a list of rules, each called an **access control entry** (ACE). Every entry says either `permit` or `deny` and describes the traffic it applies to, using fields from the packet header: source address, destination address, protocol (TCP, UDP or ICMP) and port numbers, depending on the type of list.

When a packet arrives, the device compares it with the entries from the top, in order. The first entry that matches decides what happens, and the rest are never looked at. Think of a bouncer with a guest list read top to bottom: the moment your name is found, you are in or out, and later lines do not matter. This "first match wins" behaviour is the single most important thing to understand about ACLs, and Lesson 4 returns to it.

### The rule you cannot see

At the end of every ACL sits an invisible rule, the **implicit deny**. If a packet matches none of the entries, it is dropped. Cisco's documentation describes it as denying all sources that are not specifically permitted. This has a surprising consequence: a list that contains only `deny` lines blocks everything, because anything not denied by name is still caught by the hidden rule at the end. If you want to block one subnet and let everything else through, you must end the list with an explicit `permit ip any any`.

Because the implicit deny keeps no counters, many engineers write `deny ip any any` as a last line themselves. It changes nothing about what is blocked, but the explicit line shows how many packets reach the end of the list, and with `log` added it records them.

### Creating a list is not the same as using it

An ACL does nothing until you attach it to something. For traffic filtering, you attach it to an interface and choose a direction: `in` for packets arriving on that interface or `out` for packets leaving it. You may apply one ACL per protocol, per direction, per interface, so all the rules for one point must live in one list.

An ACL applied to an interface filters traffic passing through the router. An outbound ACL does not filter packets that the router itself generates, so a router pinging a server is not stopped by an `out` list on the interface it leaves from. To control who may log in to the router, you use a different attachment: an ACL on the VTY (remote login) lines with `access-class`.

### Beyond filtering, and what ACLs cannot do

The same list syntax is used for other jobs. NAT uses an ACL to pick which addresses to translate, VPNs use one to select traffic to protect, and route filtering and quality of service use them to classify packets. In those roles `permit` means "include this" rather than "allow this". Keep that in mind when you read a configuration, because the same-looking list can mean different things in different places.

A basic ACL is also **stateless**. It judges each packet alone and has no memory of conversations. When a finance PC opens a web connection to a server, the request is one packet and the reply is another, and a stateless list needs a rule for each. Stateful firewalls, covered in the next module, track connections and allow replies automatically.

### Numbered and named lists

Older lists are identified by number: 1 to 99 for standard lists and 100 to 199 for extended lists, with some extra ranges covered in the next lesson. Named lists are easier to read and, as you will see, easier to edit. Use names in new work. A name such as `TO-FINANCE` also says what the list is for, while `ip access-group 110 out` forces the next engineer to scroll through the configuration to find out what 110 does. Both kinds behave identically when traffic is checked; the difference is only in how people write, read and change them.

The type of list is fixed when you create it. A standard list can never gain a port match later, so if a requirement grows, you replace it with an extended list and move the interface attachment across, which is one more reason to think about what you need before you start typing.

### In practice

A named standard ACL that matches one network, applied inbound on an interface:

```text
ip access-list standard STAFF-ONLY
 permit 10.10.10.0 0.0.0.255
!
interface GigabitEthernet0/1
 ip access-group STAFF-ONLY in
```

Only packets whose source address is in `10.10.10.0/24` are allowed in on this interface. Everything else hits the implicit deny. To see the lists and how many packets matched each entry:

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

### Key ideas
- An ACL is an ordered list of permit and deny entries, checked from the top, and the first match decides.
- Every ACL ends with an implicit deny, so unmatched traffic is dropped.
- A list does nothing until it is applied, to an interface in one direction or to VTY lines with `access-class`.
- Interface ACLs filter traffic passing through the device, not traffic the device creates.
- Basic ACLs are stateless and are also used to select traffic for NAT, VPNs and other features.

### Key terms
- **ACL**: an ordered list of permit and deny rules used to filter or select traffic.
- **ACE**: one rule (entry) in an ACL.
- **Implicit deny**: the hidden rule at the end of every ACL that drops unmatched traffic.
- **Inbound and outbound**: the direction of an ACL relative to the interface, packets arriving or leaving.
- **Stateless**: treating each packet on its own, without tracking connections.

## Lesson 2: Standard vs extended ACLs

Back at Redfern Accounting, two requests arrive on the same day. The first: "Block the guest network from reaching anything inside." The second: "Let the finance team, and only them, open the finance web server, but leave everything else alone." The first is blunt and the second needs precision, and Cisco IOS has two kinds of IP ACL to match. They differ in what they can look at, and that decides when each is useful. After this lesson you will be able to choose between them, read an extended entry piece by piece, and write the finance rule.

### Standard ACLs: source address only

A **standard ACL** looks only at the source IP address of a packet. That makes it simple and also limited, because it cannot tell one service from another or one destination from another. Standard lists use numbers 1 to 99 and 1300 to 1999, or a named list declared as `standard`. They suit rules such as "this subnet may not pass through here at all", which is the first Redfern request: one `deny` for the guest subnet followed by a `permit any` is all it takes, and the list is easy to read and hard to get wrong. The price of that simplicity is that the list cannot say "guests may browse the internet but not reach the servers", because that needs a destination, and a standard list cannot see one.

### Extended ACLs: protocol, addresses and ports

An **extended ACL** can match the protocol, the source and destination addresses and the source and destination ports. Extended lists use numbers 100 to 199 and 2000 to 2699, or a named list declared as `extended`. The format of an entry is:

`permit|deny protocol source source-wildcard [operator port] destination destination-wildcard [operator port]`

Read an entry from left to right, and it tells a short story. The action comes first, then the protocol (`tcp`, `udp`, `icmp` or `ip` for any IP traffic), then who is sending, then who is receiving. A few keywords keep entries readable. `any` means any address. `host 10.10.50.10` means exactly that one address. `eq` means "equal to a port", for example `eq 443` or the name `eq www`. The wildcard after an address says how much of the address must match, which Lesson 3 explains fully.

### Which port belongs to which end

Ports are a common source of confusion. When a finance PC opens a secure web page, its request goes to the server's well-known port, 443. The PC's own port is a random high number chosen for that connection. So on the packets heading to the server, the destination port is 443 and the source port is random. A rule that says "allow finance to the server on HTTPS" therefore puts `eq 443` after the destination, not after the source. Getting this backwards is one of the most common reasons a correct-looking rule never matches.

### Replies, ICMP and logging

Since a basic list is stateless, replies need to be allowed explicitly. For TCP there is a helper: the `established` keyword matches TCP segments that have the ACK or RST flag set, which means they belong to an existing session rather than starting a new one. It is a simple aid, not a firewall, because anyone can craft packets with those flags set.

ICMP can be matched by type, so you can allow echo replies back in while not allowing echo requests from outside. Adding `log` to an entry records its matches, which is useful briefly but can flood the log on a busy link, so use it sparingly. Add `remark` lines to explain why a rule exists; the next engineer will read your list with no idea of the reason. IPv6 has its own lists, created with `ipv6 access-list` and applied with `ipv6 traffic-filter`; the ideas are the same.

### Choosing between them

Ask what the rule must express. If the question is only "which sources", a standard list is enough. If it involves a service, a destination or a protocol, you need an extended list. Because extended lists are more precise, they are the usual choice for real policy, and standard lists are common for simple jobs such as limiting who can reach the VTY lines or selecting networks for NAT. When in doubt, ask what happens to a packet that should get through: if the answer depends on where it is going or what service it carries, the list must be extended.

So for Redfern, the guest request becomes a short extended list that denies the guest subnet to the internal ranges and permits the rest, and the finance request becomes the three-line list in the next section.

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

The first entry permits TCP from the finance subnet to that one host on port 443. The second drops all other traffic to the server, and the third keeps the rest of the network working. Allowing replies on a stateless ACL, for traffic entering from an outside network that answers inside connections:

```text
ip access-list extended FROM-OUTSIDE
 permit tcp any 10.10.0.0 0.0.255.255 established
 deny   ip any any log
```

`established` is a simple aid and not a firewall: it only checks flags and can be fooled. A stateful firewall is a better control. The explicit `deny ip any any log` repeats the implicit deny, and it is a common way to see what is being dropped.

### Common mistakes
- Using a standard ACL when the rule needs ports or destinations.
- Putting `permit ip any any` above more specific deny lines, so the denies never match.
- Forgetting the final `permit ip any any` when only a few things should be blocked, which then blocks everything else.
- Confusing source and destination ports. The server's port (for example 443) is the destination port on traffic from the client.
- Relying on `established` as full stateful protection.

### Key ideas
- Standard ACLs match only the source address. Extended ACLs match protocol, addresses and ports.
- An extended entry reads: action, protocol, source, destination, with `any`, `host` and `eq` as shorthand.
- On traffic to a server, the server's service port is the destination port.
- `established` matches TCP packets of an existing session by flags and is not a stateful firewall.
- Use `remark` to explain rules and `log` sparingly.

### Key terms
- **Standard ACL**: a list that matches only source IP addresses.
- **Extended ACL**: a list that matches protocol, source and destination addresses and ports.
- **Named ACL**: an ACL identified by a name instead of a number, easier to edit.
- **established**: a keyword that matches TCP segments belonging to an existing connection, based on flags.
- **remark**: a comment line inside an ACL.

## Lesson 3: Wildcard masks

Every rule you have written so far names a network: the finance team's `10.10.20.0/24`, the guest network, the server room. A single host is easy to write, but a whole network needs a way to say "this part of the address must match and that part can be anything". In ACLs that job is done by a **wildcard mask**, which looks like a subnet mask but works the opposite way round. Learning to read and write them is the main skill behind ACL syntax. By the end of this lesson you will be able to convert a subnet mask into a wildcard, say which addresses a wildcard matches, and spot a mistake.

### What a wildcard mask says

An address in an ACL entry is followed by a wildcard mask, and the device compares the packet's address with the entry one bit at a time. Wherever the wildcard has a `0`, that bit of the packet's address must be identical to the bit in the entry. Wherever the wildcard has a `1`, the bit is ignored, and anything is accepted. So `0` means "must match" and `1` means "do not care". A subnet mask uses `1` for the network part, so a wildcard is its inverse in meaning.

For an ordinary contiguous subnet mask, the wildcard is quick to find: subtract each octet of the subnet mask from 255. The mask `255.255.255.0` gives `0.0.0.255`, which says the first three octets must match and the last can be anything. The mask `255.255.255.192` gives `0.0.0.63`.

### Worked examples

`10.10.10.0 0.0.0.255` matches every address from `10.10.10.0` to `10.10.10.255`, which is a /24. `192.168.1.64 0.0.0.63` matches `192.168.1.64` to `192.168.1.127`, a /26: the wildcard `63` is `00111111`, so the last six bits are free and the top two must match the entry's `01`. And `172.16.0.0 0.15.255.255` matches `172.16.0.0` to `172.31.255.255`, a /12, because in the second octet the wildcard `15` frees the last four bits, which covers 16 to 31.

For a network that does not end on an octet boundary, do the subtraction on the octet where the mask changes. The subnet `192.168.40.0/22` has the mask `255.255.252.0`. The third octet is 252, and 255 minus 252 is 3, so the wildcard is `0.0.3.255`. Check it in binary: 40 is `00101000` and the wildcard 3 is `00000011`, so the last two bits are free and the third octet may be 40, 41, 42 or 43. A common slip here is writing 4 instead of 3, which is the difference between 252 and 256 rather than 255.

### Shortcuts: host and any

Two shortcuts save typing. The keyword `host` before an address means a wildcard of `0.0.0.0`: every bit must match, so `host 10.1.1.5` is the same as `10.1.1.5 0.0.0.0` and matches exactly one address. Using `host` is clearer than the long form because it shows at a glance that one machine is meant, such as a single server or the auditor's laptop. The keyword `any` means `0.0.0.0 255.255.255.255`: no bit has to match, so every address qualifies. It is the right choice for "anywhere" and the wrong one when you only meant "anywhere inside our network", which is a range such as `10.10.0.0 0.0.255.255`. If you leave the wildcard off an address in an entry, it is treated as 0.0.0.0 and matches only that host.

### Writing the address correctly

The address in a rule should be the network address, the first address in the range, not a host somewhere inside it. IOS may accept a mismatched address and still work, because the bits the wildcard ignores do not matter, but it makes the list confusing and invites errors. Write `10.10.50.0 0.0.0.15`, not `10.10.50.7 0.0.0.15`, when you mean that block of 16. Someone reading the second form has to work out for themselves that the block really starts at .0, and may decide you meant something else. A good habit is to take the network address straight from the subnet plan, where it is already written down, and derive only the wildcard.

### Odd ranges and clever masks

A wildcard describes a block whose size is a power of two and which starts on a matching boundary. A range like `10.10.10.10` to `10.10.10.20` does not fit one entry and has to be written as several. Wildcards do not have to be contiguous: `0.0.0.254` ignores seven of the eight bits in the last octet, so it matches every address whose last bit equals the entry's, which means all the even addresses or all the odd ones. It can be useful in rare cases and is easy to get wrong, and nobody else on your team will want to read it. Keep to normal ranges unless there is a clear reason. When unsure, write the address and mask in binary, mark where the wildcard is 0, and check that the rest is free.

### In practice

Match the subnet `192.168.40.0/22`:

```text
access-list 10 permit 192.168.40.0 0.0.3.255
```

This matches `192.168.40.0` through `192.168.43.255`. Match only one VLAN's servers in the range `10.10.50.0/28` (addresses `.0` to `.15`):

```text
ip access-list standard SERVER-RANGE
 permit 10.10.50.0 0.0.0.15
```

If you are unsure whether a mask does what you meant, test it. After a test ping from a known address, `show access-lists SERVER-RANGE` shows whether the entry's match counter rose.

### Common mistakes
- Using a subnet mask (`255.255.255.0`) where a wildcard mask (`0.0.0.255`) is required.
- Subtracting from 255 incorrectly in the octet that changes, such as turning `252` into `4` instead of `3`.
- Writing a host address instead of the network address with a broader wildcard.
- Using clever non-contiguous wildcards that nobody else on the team can read.
- Trying to match an odd-sized range with one entry.

### Key ideas
- In a wildcard mask, 0 means "must match" and 1 means "ignore".
- For a normal subnet, the wildcard is 255 minus each octet of the subnet mask.
- `host` means a wildcard of `0.0.0.0` and `any` means `255.255.255.255`.
- Use the network address in a rule, and write odd ranges as several entries.
- Check an unfamiliar mask in binary or with the match counters.

### Key terms
- **Wildcard mask**: a mask where 0 bits must match and 1 bits are ignored.
- **Contiguous mask**: a mask whose 1 bits (or 0 bits) are all in one block, like a normal subnet mask.
- **host keyword**: shorthand for a wildcard of `0.0.0.0`, matching one address.
- **any keyword**: shorthand for matching every address.

## Lesson 4: ACL placement and order

Redfern's finance rule is written correctly and applied, and yet either the guests can still reach the server or the finance team cannot. A correct rule in the wrong place, or in the wrong position in the list, does the wrong thing. Two decisions control this: the order of the entries in the list, and the interface and direction where the list is applied. By the end of this lesson you will be able to order a list so every entry can match, choose where to attach it and edit it on a live device without breaking it.

### Order: the first match wins

Because the device stops at the first matching entry, the order of entries is part of the meaning of a list. Put the most specific entries first and the most general last. Suppose a list begins with `permit ip any any`. Every packet matches it, so every `deny` below it is unreachable and the list permits everything. The reverse mistake is as common: a `deny` for a whole subnet placed above a `permit` for one host inside that subnet means the host is never permitted. When you write a list, read it top to bottom as the device will and ask, for a typical packet of each kind, which line it reaches first.

### Choosing where to apply the list

A general rule of thumb for where to place a list depends on its type. A **standard** ACL matches only the source, so if you put it close to the source it blocks that source from everything on every path beyond it, which is usually more than you intended. Place standard ACLs close to the **destination**. An **extended** ACL is precise about what it matches, so place it close to the **source**, where it stops unwanted traffic before it crosses the network and uses bandwidth.

These are guidelines and not laws. Sometimes the only router you control is near the server, and sometimes protecting the destination is the point. In the Redfern example, applying the finance list outbound on the server-room interface protects the server even if other paths to it are added later, and it works.

### Direction

Picture the interface and ask which way the traffic is travelling. An inbound ACL is checked as packets arrive, before the routing decision, so a dropped packet costs the router no more work. An outbound ACL is checked after the router has decided where to send the packet. Cisco's documentation recommends applying an ACL inbound when filtering on source addresses. A list applied in the wrong direction is one of the most common causes of "my ACL has no effect": the traffic is passing the other way, so no packet ever meets the list.

### Editing a list safely

Named lists give every entry a **sequence number**, 10, 20, 30 and so on, so you can insert a new entry between two others by giving it a number in the gap, for example `15`, and delete a single entry with `no 20`. Older notes say numbered lists cannot be edited this way. On current IOS and IOS XE you can enter a numbered list in the same named-style mode and use sequence numbers there too, but named lists remain the clearer choice.

Changing an ACL on a live device carries a risk, because the new rules take effect immediately. A list that ends up blocking your own management session cuts you off from the router. Keep a console or out-of-band way in, make the change when few people are online, and have a rollback ready. On many Cisco devices you can arm a timed reload before a risky change with `reload in 10` and cancel it with `reload cancel` once the change works; if you forget to cancel, the device restarts, and it comes back with the saved configuration, so do not save the new ACL until you are sure it is right.

### Writing down intent

A list is hard to read cold. Use `remark` lines and a change record that say which rule serves which requirement. Six months later, "permit 10.10.30.5 to the finance server" means nothing unless someone recorded that it is the auditor's laptop. Without that note the safest-looking move for a newcomer is to delete the entry, and the auditor's access stops on the day of the audit. A remark on each entry, plus the ticket number of the change that added it, turns a mystery line into something a person can safely keep, change or remove.

When the list is long, group related entries under one remark and keep the groups in a sensible order: specific denies first, then the permits for each service, then the general permit at the end.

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

### Key ideas
- The first match wins, so put specific entries before general ones.
- Standard ACLs go close to the destination and extended ACLs close to the source, as a guideline.
- Inbound lists are checked before routing and outbound after. Check the direction the traffic travels.
- Sequence numbers let you insert and delete entries in a named list.
- Keep a way back in, and document what each rule is for.

### Key terms
- **Sequence number**: the number of each entry in a named ACL, used to insert and delete entries.
- **Placement**: choosing which device and interface an ACL is applied to.
- **Inbound filtering**: checking traffic as it arrives at an interface, before routing.
- **Rollback**: returning to the previous working configuration.

## Lesson 5: Troubleshoot ACLs

Monday morning at Redfern Accounting, a finance user at `10.10.20.15` reports that the finance web page will not open. Nothing else is broken. When traffic is blocked or allowed unexpectedly, an ACL is a common cause, and a calm sequence of checks finds it faster than changing rules at random. After this lesson you will be able to work from a symptom to the exact ACL entry responsible, using the router's own counters.

### Start with the path

First write down the symptom precisely: who cannot reach what, using which port. Then list the devices the traffic crosses in both directions, because every ACL on that path may be involved. A request that crosses a firewall, a router and a layer 3 switch may meet three lists on the way there and three more on the way back. For the Redfern ticket, that means at least the list on the finance subnet's interface, the list near the server, and anything the firewall adds. On each device, list the interfaces that carry an ACL and the direction of each.

### Read the counters

The most useful tool is the match counter beside each entry. Run the failing test while watching `show access-lists`. If a `deny` entry's count rises during the failure, that entry is the culprit. If no counter rises at all, the traffic is not reaching that list: it is using a different interface, a different direction or a different path than you assumed. That tells you to look elsewhere. Counters on the implicit deny do not exist, which is why an explicit `deny ip any any` at the end of a list helps troubleshooting.

### Think about the way back

A request may pass cleanly while the reply is blocked. A stateless list on the return path must permit the replies, and for TCP that often means permitting traffic from the server's port back to the client's high port, or using `established`. If the test packets reach the server but the user sees a timeout, suspect the return path. Look for a list applied inbound on the server's interface, because that list sees the replies as the packets it must judge: its source is now the server and its destination is the finance PC, the reverse of what you wrote the rule for. A rule that says "permit finance to the server" does not cover "permit the server to finance", and the symptom is a connection that starts and then hangs.

### Check the entries themselves

If the right list is involved, look at its content. Check the order first: an early general entry may match before the one you wrote, as in the Redfern case below. Then the implicit deny: a missing `permit` lets the hidden rule drop traffic. Then the addresses and masks: a subnet mask written where a wildcard belongs, or a mistyped network, is a frequent cause. Then the ports and protocols: a website may need both 80 and 443, DNS uses UDP and TCP port 53 and a `ping` needs ICMP. Finally, remember NAT. If the ACL is evaluated before or after address translation, the addresses it sees differ, so check which addresses apply at that point.

### Test one change at a time

Logging and packet capture help when counters are not enough. Adding `log` to a `deny` shows what is being dropped, and a capture on the link shows what actually arrives. Remove or reduce the logging afterwards. Then change one entry, repeat the same test and record the result. Making several changes at once means you will never know which one fixed the problem, or which one broke something else. Write down the entry, the test and the result as you go, so that if the change makes things worse you can put the list back exactly as it was. When the cause is found, add a remark to the entry or a note to the change record, because the next engineer will meet the same list.

### A second case: the list that is never reached

Sometimes every entry looks right and every counter stays at zero. Suppose the finance PC is on a different VLAN interface than the one you assumed, say `Vlan21` instead of the interface where the list is applied. The traffic never meets the ACL, so changing the ACL changes nothing. The `show ip interface` output for each interface on the path shows which list, if any, is attached in each direction, and a quick `show ip route 10.10.50.10` or a traceroute from the user's subnet shows which interface the traffic really uses. Moving the list, or adding it to the correct interface, fixes a problem that no edit to the entries could.

This case is worth remembering because it is the opposite of the first one. In the first, the counters point at an entry. Here the silence of the counters is the clue.

### In practice

The finance user at `10.10.20.15` cannot open `https://10.10.50.10`. Start from the router:

```text
show ip interface GigabitEthernet0/2 | include access list
show access-lists TO-FINANCE
```

The first command confirms which list is applied and in which direction. Suppose the second shows:

```text
Extended IP access list TO-FINANCE
    10 deny ip any host 10.10.50.10 (48 matches)
    20 permit tcp 10.10.20.0 0.0.0.255 host 10.10.50.10 eq 443
    30 permit ip any any
```

The counters show entry 10 is matching the finance user's traffic. The deny is above the permit, so the permit never matches. The fix is to reorder, so the permit is checked first:

```text
ip access-list extended TO-FINANCE
 no 10
 25 deny ip any host 10.10.50.10
```

Now the order is 20 (permit), 25 (deny), 30 (permit). Retest from the user's PC, then confirm the counter on entry 20 increases. Test from a real staff PC, or capture packets, because a ping that the router sends itself is not filtered by an outbound ACL on the same router and gives a misleading result.

### Common mistakes
- Changing rules before finding which ACL and entry is responsible.
- Reading the wrong direction: an `out` ACL does not affect traffic coming `in`.
- Ignoring the return path and testing only one direction.
- Leaving heavy `log` entries enabled on a busy interface.
- Making several changes at once, so the real fix is never identified.

### Key ideas
- Describe the symptom and the path, then find every ACL on it in both directions.
- Match counters show which entry is acting. No counter movement means the traffic is not reaching that list.
- Check return traffic, entry order, the implicit deny, masks, ports and NAT.
- Use `log` and captures briefly, then remove them.
- Change one thing at a time and retest.

### Key terms
- **Match counter**: the number shown beside an ACE that counts packets it has matched.
- **Return traffic**: the reply packets from a server back to a client.
- **Packet capture**: recording packets on a link to see exactly what is sent and received.
- **Logging (ACL)**: recording matching packets to the device log, useful for finding what a rule drops.
