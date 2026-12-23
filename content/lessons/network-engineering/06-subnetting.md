# Module 6: Subnetting

Subnetting is the skill that separates people who use networks from people who design them. This module teaches CIDR notation, how to calculate subnets, hosts and address ranges by hand, how to build efficient plans with VLSM, how to summarize routes, and the shortcuts engineers use on the job. One scenario runs through it: a growing company, Northwind Traders (an example name), that must divide a block of private addresses among offices, servers and router links.

## Lesson 1: CIDR notation

When Northwind's network team documents a network, they do not write "addresses from 10.0.10.0 to 10.0.10.255 with a mask of 255.255.255.0". They write `10.0.10.0/24`. This short form, called CIDR notation, appears in firewall rules, routing tables, cloud consoles and tickets, so you need to read it instantly. By the end of this lesson you should be able to say how big any prefix is, convert between a prefix and a dotted-decimal mask, and avoid the classic mistake of thinking a bigger number means a bigger network.

### Network bits and host bits

An IPv4 address is 32 bits long, written as four numbers separated by dots, such as `10.0.10.20`. Each number is one octet, 8 bits, and ranges from 0 to 255. Every address has two parts: the leading **network bits**, which are the same for every device on the same network, and the remaining **host bits**, which tell the devices on that network apart. Think of a street: the network bits are the street name that every house shares, and the host bits are the house number.

Something has to say where the line between the two parts falls. That is the job of the **subnet mask**, a second 32-bit number written the same way. In the mask, a 1 means "this bit belongs to the network" and a 0 means "this bit belongs to the host". The mask for a line drawn after 24 bits is 24 ones followed by 8 zeros, which in dotted decimal is `255.255.255.0`, because 11111111 in binary is 255.

### The prefix length

Writing 32 ones and zeros, or even four decimal numbers, is clumsy. **CIDR** (Classless Inter-Domain Routing) shortens the mask to a single number after a slash, the **prefix length**, which is simply the number of network bits. So `10.0.10.0/24` means "the network starting at 10.0.10.0, whose first 24 bits are the network part". The mask `255.255.255.0` and the prefix `/24` carry the same information.

The word "classless" matters. Before CIDR, the size of a network was fixed by the first number of its address (class A, B or C), which gave only three sizes. CIDR lets the line fall anywhere, so a network can be exactly as large as it needs to be, such as a /27 for a small office. You will still hear the old class names, but the prefix length is what routers and engineers actually use.

### Bigger prefix, smaller network

Here is the idea that confuses beginners. The prefix counts network bits, so a longer prefix leaves **fewer** host bits, and fewer host bits means fewer addresses. A /28 is therefore much smaller than a /24, even though 28 is the bigger number. The number of addresses in a network is 2 raised to the number of host bits, which is 32 minus the prefix length. A /24 has 8 host bits, so 2⁸ = 256 addresses. Each extra bit of prefix halves the size, and each bit removed doubles it.

{{visual:prefix-size}}

In the diagram, watch the boundary between network and host bits move as the prefix changes, and notice how the address count halves each time the line moves right.

| Prefix | Mask | Addresses |
| --- | --- | --- |
| /24 | 255.255.255.0 | 256 |
| /25 | 255.255.255.128 | 128 |
| /26 | 255.255.255.192 | 64 |
| /27 | 255.255.255.224 | 32 |
| /28 | 255.255.255.240 | 16 |
| /29 | 255.255.255.248 | 8 |
| /30 | 255.255.255.252 | 4 |

Prefixes shorter than /24 give larger networks. A /23 has 512 addresses, a /22 has 1,024, a /20 has 4,096 and a /16 has 65,536. Providers and large companies allocate space this way.

### Converting a mask to a prefix

A dotted-decimal mask is always a run of ones followed by a run of zeros, so only one octet is ever "in between". Suppose a router shows the mask `255.255.255.224`. Each `255` contributes 8 bits, so the first three octets give 24. For the last octet, convert 224 to binary: 224 = 128 + 64 + 32, so it is `11100000`, which has three ones. The prefix is 24 + 3 = **/27**. With practice you will memorize the useful last-octet values: 128, 192, 224, 240, 248, 252 stand for 1 to 6 extra bits, as lesson 6 lists.

### Prefixes that do not end on an octet

Prefixes at /8, /16 and /24 are easy because the line falls between two numbers. Most real prefixes are not like that. Take `172.16.32.0/20`. The first 16 bits cover the first two numbers, and 4 more network bits fall inside the third number. The third octet of the mask therefore has four ones and four zeros, `11110000`, which is 240, so the mask is `255.255.240.0`. The host part is the remaining 12 bits, so the network holds 2¹² = 4,096 addresses. Because the third octet counts in steps of 16 (the four host bits in it), the network runs from `172.16.32.0` to `172.16.47.255`. Lesson 3 shows how to work out such ranges quickly. For now, remember that a prefix does not have to match the dots in the address, and that an address such as `172.16.40.0/20` is not the start of a /20 at all, since 40 falls inside the block that begins at 32.

### In practice

A firewall ticket says "allow the 10.0.10.0/24 network to the file server". You now know that this rule covers 256 addresses, from `10.0.10.0` to `10.0.10.255`, and that the first 24 bits (`10.0.10`) must match. If someone writes `10.0.10.0/28` by mistake, the rule covers only 16 addresses, so most of the department stays blocked while a few users work, which is a confusing symptom. When you copy a network between systems, check which format each one expects: Windows adapter settings ask for a dotted mask, while cloud portals and Linux `ip` commands expect a prefix length.

### Common mistakes

- Thinking /28 is bigger than /24 because 28 is a bigger number.
- Mixing up dotted-decimal masks and prefix lengths when copying between systems that use different formats.
- Forgetting that the prefix belongs with the address. `10.0.10.20/24` describes a host inside a network, not the network itself.

### Key ideas

- An address has network bits and host bits; the mask or prefix says where they divide.
- A prefix length is the count of network bits, so `/24` equals `255.255.255.0`.
- A larger prefix means a smaller network: addresses = 2^(32 − prefix).
- Each extra bit of prefix halves the network; each bit removed doubles it.
- Convert a mask by counting its binary ones.

### Key terms

- **CIDR**: classless addressing written with a prefix length.
- **Prefix length**: the number of network bits, written after a slash.
- **Subnet mask**: a 32-bit value whose ones mark the network bits.
- **Network bits / host bits**: the two parts of an address.

## Lesson 2: Calculate subnets and hosts

Northwind has been given the block `192.168.10.0/24` for its new office, and the manager wants separate networks for four departments. Splitting a block like this is called **subnetting**, and two small formulas answer almost every question about it: how many subnets you get, and how many devices each can hold. After this lesson you should be able to split a network into equal parts, size a subnet for a given number of devices and explain why two addresses in each subnet cannot be used for devices.

### Borrowing host bits

A /24 has 8 host bits, which gives one network of 256 addresses. To make several smaller networks out of it, you move the dividing line to the right. Those extra network bits are **borrowed** from the host part. The bits you borrow become a counter that numbers the new subnets.

If you borrow 1 bit, that bit can be 0 or 1, so you get two subnets. Borrow 2 bits and the pair can be 00, 01, 10 or 11, which is four subnets. In general, **number of subnets = 2^(borrowed bits)**. For Northwind's four departments we borrow 2 bits, so the prefix grows from /24 to /26.

{{visual:subnet-splitter}}

Use the diagram to try other splits: watch the borrowed bits become the subnet number, and see how the address list changes.

### Counting hosts in each subnet

After borrowing, the /26 networks have 6 host bits left, so each holds 2⁶ = 64 addresses. Not all 64 can be given to devices. In every subnet, the address with all host bits set to 0 is the **network address**, which names the subnet itself (for example in a routing table). The address with all host bits set to 1 is the **broadcast address**, which reaches every device in that subnet. Neither can be assigned to a computer, so **usable hosts = 2^(host bits) − 2**. A /26 has 2⁶ − 2 = **62** usable addresses.

Our four subnets are therefore `192.168.10.0/26`, `.64/26`, `.128/26` and `.192/26`. They start every 64 addresses, because that is the size of each one; lesson 3 turns this into a method.

### Sizing a subnet for a requirement

Often you work the other way round: a department has 50 computers, and you must pick the prefix. Find the smallest number of host bits whose usable count is at least 50. Five host bits give 2⁵ − 2 = 30, which is too few. Six give 62, which fits. Six host bits means the prefix is 32 − 6 = **/26**. Another example: a department of 120 devices needs 7 host bits (126 usable), so a /25.

Always leave room to grow. If the department has 60 computers today, a /26 has only two spare addresses, and the first new hire plus a printer means a redesign. Sizing a subnet so that it is about half full is a common rule of thumb, though your organization's standards come first.

### The two special cases

The "minus 2" rule does not fit very small subnets. A link between two routers needs only two addresses, and a /30 gives exactly that: 4 addresses, 2 usable. Newer practice uses a **/31**, which has 2 addresses and no network or broadcast address at all; RFC 3021 allows this on point-to-point links, and it saves addresses. A **/32** is a single address, used to describe one device, such as a loopback address on a router. Check that your equipment supports /31 before you rely on it.

### Putting numbers together

Here is a check you can repeat on any subnet. Take `192.168.10.64/26`. Its addresses run from .64 to .127, which is 64 addresses (127 − 64 + 1). The first, `.64`, is the network address and the last, `.127`, is the broadcast address, which leaves `.65` to `.126`, or 62 hosts. Now compare with the formula: 6 host bits give 2⁶ = 64, and 64 − 2 = 62. They agree, and you can use whichever is quicker. Notice also what happens when you borrow too many bits. Borrowing 3 bits from the /24 makes eight /27 subnets, each with only 30 usable hosts, so a department of 50 would not fit. More subnets always means fewer hosts in each, so you decide the number of hosts you need first and let that choose the prefix. The same trade-off explains why there is no perfect size: a /24 split into /28 subnets gives sixteen small networks of 14 usable hosts each, which suits a building full of small teams but not a floor of open-plan desks.

### In practice

You are asked for subnets in `192.168.10.0/24` for four equal departments. The steps: borrow 2 bits (4 subnets), the prefix becomes /26, each subnet has 64 addresses and 62 usable, and the subnets start at .0, .64, .128 and .192. For Department A, the first usable address is `.1` and the last is `.62`, because `.0` is the network address and `.63` is the broadcast address. The default gateway is usually the first or last usable address, whichever your standard picks.

### Common mistakes

- Forgetting the −2 for the network and broadcast addresses, then running out of addresses by two.
- Sizing subnets exactly to today's headcount with no room to grow.
- Counting subnets from the wrong number of bits: borrowed bits, not host bits.
- Assigning the broadcast address to a device, which causes odd failures for everyone else in the subnet.

### Key ideas

- Borrowing n host bits creates 2^n subnets.
- A subnet with h host bits has 2^h addresses and 2^h − 2 usable hosts.
- To size a subnet, find the smallest h that fits your hosts, then prefix = 32 − h.
- /30 suits router links; /31 is valid for point-to-point links; /32 is one address.
- Plan for growth.

### Key terms

- **Subnetting**: dividing a network into smaller networks.
- **Borrowed bits**: host bits turned into network bits.
- **Network address**: the first address of a subnet, with all host bits 0.
- **Broadcast address**: the last address of a subnet, with all host bits 1.
- **Usable hosts**: addresses that can be assigned to devices.

## Lesson 3: Find the network and broadcast address

A user at Northwind cannot reach the printer, and the ticket gives only two things: the user's address is `192.168.10.77/26` and the printer is `192.168.10.130`. To know whether they share a network, you need the network address, broadcast address and usable range for any address and prefix. You should be able to find them in under a minute without a calculator. This lesson teaches the block size method, and shows why it works.

### What a host and its network have in common

Every address belongs to exactly one subnet of its size, and two devices can talk directly only if their addresses give the same network address. A host works this out itself: it combines its own address with its mask, does the same with the destination, and sends directly only if the results match. Otherwise it sends the packet to its default gateway. The subnet's network address is the address with all host bits set to 0. Computers do this with a bitwise AND of the address and mask; you can do it faster by reasoning about where subnets begin. Subnets of a given size start at regular steps along the number line, and the step is the size of the subnet. A /26 subnet has 64 addresses, so subnets begin at 0, 64, 128 and 192 in the last octet.

### The block size method

Follow these steps for any address.

1. Find the "interesting" octet: the first octet whose mask value is neither 255 nor 0. For /26 the mask is `255.255.255.192`, so it is the fourth octet.
2. Compute the **block size** = 256 − the mask value in that octet. Here 256 − 192 = **64**.
3. List the multiples of the block size: 0, 64, 128, 192.
4. Find the multiple at or below the address's value in that octet. That is the network address. 77 lies between 64 and 128, so the network is **192.168.10.64**.
5. The broadcast address is one less than the next multiple: 128 − 1 = 127, so **192.168.10.127**.
6. The usable range runs from network + 1 to broadcast − 1: **192.168.10.65 to 192.168.10.126**.

{{visual:block-size-finder}}

The method works because each subnet is a block of equal size placed side by side, like fence panels of the same width. The mask value tells you how wide the panels are, and finding which panel an address is on is only a matter of dividing and rounding down. In binary this is the same as setting all host bits to 0 to get the network address and all host bits to 1 to get the broadcast address. Try several addresses in the diagram and confirm that the answer always lies on the block boundaries. A useful sanity check is that the network address is always a multiple of the block size in the interesting octet, and the broadcast address is always one less than a multiple.

### When the prefix is shorter than /24

Shorter prefixes use the same method in an earlier octet. Take `10.20.37.5/22`. The mask is `255.255.252.0`, so the interesting octet is the third, with mask value 252. The block size is 256 − 252 = 4. Multiples of 4 in the third octet: 0, 4, … 32, 36, 40. The value 37 sits between 36 and 40, so the network is `10.20.36.0`. The broadcast is one below the next multiple: the third octet becomes 39, and the octets after it, which are all host bits, become 255. The broadcast address is `10.20.39.255`, and usable addresses run from `10.20.36.1` to `10.20.39.254`. A /22 contains four /24-sized blocks, which explains why the third octet spans 36 to 39.

Notice that octets after the interesting one are 0 in the network address and 255 in the broadcast address, and octets before it are copied unchanged. This is why a /22 or /20 network address often ends in `.0.0` or `.0`, while a /26 or /28 ends in an odd-looking number such as .64 or .48. Neither is a mistake; both follow from the block size of the interesting octet.

### Checking the printer ticket

Back to the ticket. The user, `192.168.10.77/26`, is in `192.168.10.64/26`, whose usable range is .65 to .126. The printer, `192.168.10.130`, is above 128, so it belongs to `192.168.10.128/26`. They are in different subnets, and traffic between them must pass through a router. If the printer was meant to be on the user's network, its address is wrong; if the user's computer has no working default gateway, the two will never talk. The calculation took seconds and told you where to look.

### Checking a range yourself

To make sure you have the method, test it on `172.16.45.9/20`. The mask is `255.255.240.0`, so the interesting octet is the third and the block size is 256 − 240 = 16. The multiples are 0, 16, 32, 48. The value 45 lies between 32 and 48, so the network is `172.16.32.0` and the broadcast is `172.16.47.255`. The usable range is `172.16.32.1` to `172.16.47.254`. Compare this with the /20 example in lesson 1: it is the same block. If your answer for any address does not land on a multiple of the block size, you made an arithmetic slip.

### In practice

Use this method whenever you check addressing: whether a host and its gateway are in the same subnet, whether an address is a valid host or accidentally the network or broadcast address, and whether a firewall rule written as `10.20.36.0/22` includes a given server. If your DHCP server is handing out `.127` in a /26 scope, you will see why some devices cannot communicate: `.127` is the broadcast address.

### Common mistakes

- Applying the block size to the wrong octet, for example using the fourth octet for a /22.
- Assuming the network address always ends in .0. In `192.168.10.64/26` it ends in .64.
- Forgetting the −1 when finding the broadcast, and giving the next subnet's network address.
- Mixing up the mask values: for /26 it is 192 (not 64), and the block size is 64.

### Key ideas

- Find the interesting octet, the one where the mask is not 255 or 0.
- Block size = 256 − mask value in that octet.
- Network address = the multiple of the block size at or below the address.
- Broadcast = next multiple − 1 (255 in all later octets).
- Usable range = network + 1 to broadcast − 1.
- Two addresses are in the same subnet only if they have the same network address.

### Key terms

- **Block size**: the size of each subnet in the interesting octet.
- **Interesting octet**: the octet where the mask is neither 255 nor 0.
- **Usable range**: from the first to the last assignable address.

## Lesson 4: Variable-length subnet masks (VLSM)

Equal splits, as in lesson 2, rarely match a real company. Northwind's head office has 100 users, a second floor has 50, the server room has 20 servers, and two router links each need just two addresses. Splitting a /24 into equal /26 parts would waste most of the space in the small subnets and be too small for the largest one. **Variable-length subnet masks (VLSM)** solves this by giving every subnet the prefix it actually needs. After this lesson you should be able to build a VLSM plan from a list of requirements, in the right order, without overlaps.

### The idea

With VLSM you subnet a block, then subnet one of the pieces again with a longer prefix. Because each subnet can have a different prefix length, the sizes can differ. Routing protocols that carry the prefix length with each route support this, which today means essentially all of them. This is possible because routers compare the whole prefix length when they choose a route, not only the first digits of the address. The result is that a /24 can hold a /25, a /26, a /27 and two /30s side by side, each sized to its job.

### Rules that keep a plan correct

Three rules apply every time. First, a subnet must begin at an address that is a multiple of its own size. A /26 has 64 addresses, so it can start at .0, .64, .128 or .192 and nowhere else; a /26 starting at .100 would not be a valid subnet. Second, subnets must not overlap, because overlapping ranges make routing ambiguous. Third, work **largest first**. Allocating the biggest subnet first places it at the start of the block, where it fits the alignment rule naturally, and the smaller ones then fill the space after it. If you place small subnets first, they scatter across the block and leave gaps that are too small to be useful.

### Building Northwind's plan

The block is `10.1.0.0/24`. The requirements are 100 users, 50 users, 20 servers and two router links. Choose each prefix using lesson 2: the smallest subnet whose usable hosts fit.

1. 100 hosts needs 7 host bits (126 usable): a /25. It takes `10.1.0.0/25`, covering .0 to .127.
2. 50 hosts needs 6 host bits (62 usable): a /26. The next free address is .128, which is a multiple of 64, so it takes `10.1.0.128/26`, covering .128 to .191.
3. 20 hosts needs 5 host bits (30 usable): a /27. The next free address is .192, a multiple of 32, so it takes `10.1.0.192/27`, covering .192 to .223.
4. Router link 1 needs 2 addresses: a /30. It takes `10.1.0.224/30`, covering .224 to .227.
5. Router link 2 takes `10.1.0.228/30`, covering .228 to .231.

The addresses from `10.1.0.232` to `10.1.0.255` stay free for growth, 24 addresses that can later become a /28 and a /29, for instance.

{{visual:vlsm-allocator}}

Use the diagram to place the blocks: see how each subnet slots in directly after the previous one, and how the unused space remains in one piece at the end.

### What goes wrong if you work in the wrong order

Suppose the team had started with the two /30 links, giving them `.0/30` and `.4/30`. The 100-host subnet needs a /25, which must start at .0 or .128. It cannot start at .0, because .0 to .7 is taken, so it would have to start at .128, and then the other subnets would fight for the remaining space in the lower half, which is fragmented by the links. You can end up unable to fit the 50-host subnet at all, even though the total addresses used would have fitted. Starting with the largest avoids the problem.

### Keeping the plan

Write each allocation down as you make it, because the plan is the only record that explains why a block exists, with the subnet, its purpose and its first and last usable address. Address planning goes wrong because of untracked allocations: two engineers give the same range to two sites, and the overlap is discovered only when routing breaks. Teams use an IP address management (IPAM) tool or at least a shared spreadsheet, and treat it as the single source of truth.

### Checking the plan

Before you finish, add up the sizes to check nothing overlaps and everything fits. The five subnets use 128 + 64 + 32 + 4 + 4 = 232 addresses, and 256 − 232 = 24 remain, which matches the free range .232 to .255. Then check each starting address against its size: 0 is a multiple of 128, 128 is a multiple of 64, 192 is a multiple of 32, and 224 and 228 are multiples of 4. If one of the starts were not a multiple of its size, you would know the plan contained an error before any equipment was configured, which is much cheaper than finding it afterwards. It is also worth keeping a note of why each subnet has the size it has, such as "100 users plus growth", so that the next engineer understands the reasoning and does not shrink a subnet that looked too generous.

### In practice

When a new VLAN is requested, open the plan, find free space of a suitable size on a correct boundary, record the allocation, and only then configure the switch and router interfaces. When a plan runs out of room, the free block at the end is where the next subnets go; this is why leaving unused space at the end, rather than scattered, is valuable.

### Common mistakes

- Starting a subnet on an address that is not a multiple of its block size, for example a /26 starting at .100.
- Allocating small subnets first and fragmenting the space.
- Giving no growth room: a /27 for 28 hosts leaves two spare addresses.
- Not recording allocations, which leads to overlaps.

### Key ideas

- VLSM lets each subnet in a block have its own prefix length.
- Choose each prefix for the hosts needed, using 2^h − 2.
- Allocate largest first, each subnet starting on a multiple of its own size.
- Subnets must never overlap.
- Keep unused space together and keep the plan written down.

### Key terms

- **VLSM**: using different prefix lengths within one address block.
- **Overlap**: two subnets sharing addresses, which breaks routing.
- **IPAM**: IP address management, tracking who has which addresses.

## Lesson 5: Route summarization

Northwind now has eight offices, each with several subnets. If headquarters' router stored a separate route for every subnet, its routing table would grow with every new VLAN, and every change at a branch would be advertised and recalculated everywhere. **Route summarization**, also called aggregation or supernetting, solves this by replacing many routes with one shorter prefix that covers all of them. By the end of this lesson you should be able to find the summary for a set of networks, say when it is possible and explain the danger of summarizing too much. Summarizing is also the reason lesson 4 insisted on subnets starting at multiples of their own size: the same alignment rule decides which blocks combine.

### What summarization is

A route says "to reach addresses in this range, send traffic to this next hop". If four networks are reached through the same next hop and sit next to each other in the address space, one route for the combined range does the same job as four. The smaller table is quicker to search, uses less memory, and is more stable, because a change inside a branch does not need to be announced to the whole network: headquarters only knows the summary.

### When networks can be summarized

Summarization is not magic; it is possible only when the addresses are arranged for it. Two conditions must hold. The networks must be **contiguous**, with no gaps between them, and together they must fill a block that begins on a boundary matching its own size, just as with subnets in lesson 4. Four /24s can become one /22 only if the first of them begins at a multiple of four in the third octet. Eight /24s can become a /21 if the first starts at a multiple of eight.

### Finding the summary in binary

Take Northwind's four networks `10.1.0.0/24`, `10.1.1.0/24`, `10.1.2.0/24` and `10.1.3.0/24`. The first two octets are identical, so look at the third octet in binary:

```
10.1.0.0   third octet 00000000
10.1.1.0   third octet 00000001
10.1.2.0   third octet 00000010
10.1.3.0   third octet 00000011
                       ^^^^^^ shared (6 bits); last 2 bits differ
```

Reading from the left, all four networks share the first 8 + 8 = 16 bits of the first two octets, plus 6 bits of the third, which makes **22 shared bits**. The summary keeps those 22 bits and treats the rest as host bits: **10.1.0.0/22**. This route covers 10.1.0.0 to 10.1.3.255, exactly the four networks and nothing else.

{{visual:summarization-bits}}

Follow the bits in the diagram: the shared ones become the prefix, and the first bit that differs marks where the summary stops.

### When it fails

Not every set of neighbors summarizes cleanly. The networks `10.1.1.0/24` through `10.1.4.0/24` are also four consecutive /24s, but a /22 containing 10.1.1.0 would start at 10.1.0.0, and a single prefix that covers both 10.1.1.0 and 10.1.4.0 would have to be a /21, `10.1.0.0/21`, which spans 10.1.0.0 to 10.1.7.255. That includes 10.1.0.0, 10.1.5.0, 10.1.6.0 and 10.1.7.0, which are not in the original set. If those addresses belong to another site, announcing the summary pulls their traffic toward the wrong place. If nobody owns them, the traffic is dropped in a **black hole**. Routers prefer the most specific (longest) matching prefix, a rule called longest prefix match, so a more specific route elsewhere would still win, but you should not rely on that without checking.

### Designing for summarization

The way to make summarization work is to plan for it. Give each site or region one contiguous block on a proper boundary, and let it carve subnets from within. For example, assign `10.20.0.0/16` to the branch and let headquarters advertise that single route; no matter how many subnets the branch adds inside, the rest of the network sees one route. Addressing sites at random, one subnet from here and one from there, makes summarization impossible later and forces large routing tables. Cleaning this up afterwards means renumbering devices, which is slow and risky, so the cheapest time to get it right is when the addressing plan is first drawn.

### What summarization costs

Summaries trade detail for simplicity. A router that knows only `10.1.0.0/22` cannot tell that one of the four /24s behind it has failed, because the summary stays in place as long as any part of it is reachable. Traffic to the dead subnet still travels to the branch, where the branch router must drop it. This is normally acceptable, because it is better for the rest of the network not to churn on every failure inside a site, but it is the reason to summarize at boundaries between sites and regions, not between devices in the same room.

### In practice

On a router you can see the effect in the routing table: `show ip route` on Cisco equipment lists the prefixes the router knows. A table with several hundred /24 entries for one region is a hint that summarization is missing. When designing, write the summary beside each site's block in the addressing plan so that you know which routes can be advertised.

### Common mistakes

- Summarizing networks that are not contiguous, which pulls in addresses you do not own and can create black holes.
- Starting a summary on a boundary that does not match its size.
- Addressing sites randomly, making summarization impossible later.
- Forgetting that a summary hides a failure: a down subnet inside the block is still advertised.

### Key ideas

- Summarization replaces several contiguous routes with one shorter prefix.
- It shrinks routing tables and hides internal changes.
- The summary keeps the bits all the networks share; the count of shared bits is the prefix length.
- The block must be contiguous and start on a boundary matching its size.
- Plan blocks per site so summarization is possible.

### Key terms

- **Summarization / aggregation**: combining routes into one.
- **Contiguous**: networks next to each other with no gaps.
- **Black hole**: traffic sent to a destination that silently drops it.
- **Longest prefix match**: the router's rule of choosing the most specific matching route.

## Lesson 6: Subnetting shortcuts for the job

At work, you rarely subnet with paper and binary. A helpdesk ticket arrives, the on-call engineer needs an answer in under a minute, and the mental method from lessons 2 and 3 has to be quick. This lesson collects the values worth memorizing, shows how experienced engineers use them, and explains how to double-check with a tool without trusting it blindly. After it, you should be able to answer typical subnet questions from memory and know when to use a calculator.

### What to memorize

Learn two small tables and the rest follows. The first is the last-octet mask values, each of which adds one network bit: 128 is /25, 192 is /26, 224 is /27, 240 is /28, 248 is /29, 252 is /30, 254 is /31 and 255 is /32. Each is the previous value plus half the previous gap. The second is the number of addresses per prefix: /24 is 256, /25 is 128, /26 is 64, /27 is 32, /28 is 16, /29 is 8 and /30 is 4. Halving each time down the list is easy to remember, and you can always recover the block size as 256 minus the mask value. For instance 256 − 224 = 32, matching /27.

### A quick mental routine

For any "which subnet is this address in" question, use the routine from lesson 3: find the prefix, find the interesting octet, compute the block size, then the multiple at or below the address. For any "how big a subnet do I need" question, round the host count up to the next size in the table, remembering that two addresses are lost. A request for 25 devices needs 32 addresses minus 2 = 30 usable, so a /27; 31 devices would need a /26.

### Worked examples to practice

Try three questions in your head. First: what is the last usable address of `10.5.8.0/23`? A /23 has a third-octet block size of 2, so the network runs from 10.5.8.0 to 10.5.9.255, and the last usable address is `10.5.9.254`. Second: how many /28 subnets fit in a /24? A /28 has 4 more network bits than a /24, and 2⁴ = 16, so sixteen. Third: do `192.168.1.200/26` and `192.168.1.250/26` share a network? The block size is 64, and 200 and 250 both lie between 192 and 256, so both are in `192.168.1.192/26` and can talk directly. Doing a few of these every week keeps the routine quick.

### Using a tool to double-check

A calculator catches slips, and you should use one before a plan goes into a firewall or cloud network, where a mistake can lock people out. On Linux, `ipcalc` is a command-line subnet calculator. Its output format differs between distributions and versions (some also print each value in binary, and some add a wildcard mask line), but the lines that matter look like this:

```
$ ipcalc 192.168.10.77/26
Address:   192.168.10.77
Netmask:   255.255.255.192 = 26
Network:   192.168.10.64/26
HostMin:   192.168.10.65
HostMax:   192.168.10.126
Broadcast: 192.168.10.127
Hosts/Net: 62
```

Compare it with the answer from lesson 3: the network, broadcast and usable range are the same. The value of working it out yourself first is that you notice when the tool and your answer disagree, which is usually a typing mistake in the prefix. A tool is only as correct as what you typed into it.

### Standards make it faster

Many organizations reduce the work by deciding sizes in advance: a /24 for each user VLAN, a /28 or /29 for small groups of devices, a /30 or /31 for router links, and a fixed block per site. With a standard, a new request is not a new calculation; it is picking the next free block of a known size, which also makes mistakes less likely and audits easier. A standard also helps support staff: when every user VLAN is a /24 and the gateway is always the first usable address, anyone can guess the gateway of a network they have never seen, and a configuration that breaks the pattern stands out as a likely error. Write the standard in the same place as the addressing plan, so a new engineer finds both together.

### Spotting wrong masks

A surprising number of faults come from a wrong mask, not a wrong address. A computer configured with `192.168.10.77` and mask `255.255.255.0` believes that 192.168.10.130 is on its own network, so it will try to reach it directly with ARP and get no answer, since the printer is really behind a router. A /24 mask on a host whose network is a /26 produces this symptom, and a mask that is too long causes the opposite: hosts that should be local are sent to the gateway. When two hosts on the same wire disagree about their network, compare the masks first, and compute each network address with the method above.

### In practice

A ticket says "10.30.4.130/25 cannot reach 10.30.4.100". Do it in your head. The mask of a /25 is 128 in the fourth octet, block size 128, subnets start at .0 and .128. The address .130 is in the `10.30.4.128/25` subnet, and .100 is in `10.30.4.0/25`. They are on different networks, so traffic between them must go through a router. If the two hosts are supposed to talk directly, one of them has a wrong address or the wrong mask. You found it in seconds, and can now check the gateway and VLAN rather than the cable.

### Common mistakes

- Trusting a calculator without understanding its output, so a typo in the prefix goes unnoticed.
- Not standardizing subnet sizes, which makes every change a new calculation.
- Forgetting the two lost addresses when rounding up host counts.

### Key ideas

- Memorize the mask values 128 to 255 and the address counts 256 down to 4.
- Block size = 256 − mask value; use it for any address.
- Round host needs up to the next power of two after adding 2.
- Use a calculator or `ipcalc` to verify, after you have worked the answer out yourself.
- Addressing standards turn calculations into lookups.

### Key terms

- **ipcalc**: a command-line subnet calculator.
- **Addressing standard**: an agreed set of subnet sizes and ranges.
