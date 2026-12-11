# Module 6: Subnetting

Subnetting is the skill that separates people who use networks from people who design them. This module teaches CIDR notation, how to calculate subnets, hosts and address ranges by hand, how to build efficient plans with VLSM, how to summarize routes, and the shortcuts engineers use on the job.

## Lesson 1: CIDR notation

**CIDR** (Classless Inter-Domain Routing) writes a network as an address plus a **prefix length**, the number of network bits: `10.0.10.0/24`. It replaced the old fixed classes and lets networks be any size.

{{visual:prefix-size}}

### Key ideas
- The prefix length counts the 1 bits in the mask: `/24` = 24 ones = `255.255.255.0`.
- A larger prefix means a **smaller** network: a /26 is smaller than a /24.
- Address counts by prefix: /24 = 256, /25 = 128, /26 = 64, /27 = 32, /28 = 16, /29 = 8, /30 = 4. Each extra bit halves the size.
- CIDR also allows networks larger than /24, such as `/22` (1,024 addresses), which is how providers and large companies allocate space.

### In practice
- Network documentation, cloud consoles, firewall rules and routing tables all use CIDR notation.
- Convert a mask quickly: `255.255.255.224` → the last octet 224 is `11100000` (3 ones) → 24 + 3 = **/27**.

### Common mistakes
- Thinking /28 is bigger than /24 because 28 is a bigger number.
- Mixing up dotted-decimal masks when copying between systems that use different formats.

### Key terms
- **CIDR**: classless addressing with prefix lengths.
- **Prefix length**: the number of network bits.

## Lesson 2: Calculate subnets and hosts

Subnetting means **borrowing host bits** to create more, smaller networks. Two formulas answer almost every question: how many subnets you get, and how many hosts each one holds.

{{visual:subnet-splitter}}

### Key ideas
- **Subnets created** = 2^(borrowed bits). Splitting a /24 into /26 subnets borrows 2 bits: 2² = **4 subnets**.
- **Usable hosts per subnet** = 2^(host bits) − 2. A /26 leaves 6 host bits: 2⁶ − 2 = **62 hosts**.
- To size a subnet for a requirement, find the smallest number of host bits that fits: 50 hosts needs 6 host bits (62 usable), so a /26.
- **Point-to-point links** between routers traditionally use /30 (2 usable hosts). /31 is also valid for point-to-point links and saves addresses.
- Always plan for growth: give a department of 50 a subnet that still fits it next year.

### In practice
- Example: you have `192.168.10.0/24` and need 4 equal subnets. Borrow 2 bits → /26 subnets of 64 addresses: `.0/26`, `.64/26`, `.128/26`, `.192/26`.
- Example: a department needs 120 hosts → 7 host bits (126 usable) → /25.

### Common mistakes
- Forgetting the −2 for network and broadcast addresses.
- Sizing subnets exactly to today's headcount with no room to grow.

### Key terms
- **Borrowed bits**: host bits turned into network bits.
- **Usable hosts**: addresses that can be assigned to devices.

## Lesson 3: Find the network and broadcast address

Given any address and prefix, you should be able to find its **network address**, **broadcast address** and **usable range** in under a minute. The **block size** method makes this fast.

{{visual:block-size-finder}}

### Key ideas
- Find the "interesting" octet: the one where the mask is not 255 or 0.
- **Block size** = 256 − the mask value in that octet. For /26 (mask .192): 256 − 192 = **64**.
- Subnets start at multiples of the block size: 0, 64, 128, 192.
- The **network address** is the multiple at or below the host's value; the **broadcast** is one less than the next multiple.
- Usable range = network + 1 to broadcast − 1.

### In practice
- Example: `192.168.10.77/26`. Block size 64. 77 falls between 64 and 128. Network **192.168.10.64**, broadcast **192.168.10.127**, usable **.65 to .126**.
- Example: `10.20.37.5/22`. The interesting octet is the third (mask 252): block size 4. 37 falls between 36 and 40. Network **10.20.36.0**, broadcast **10.20.39.255**, usable **10.20.36.1 to 10.20.39.254**.
- Use this to check whether a host and its gateway are really in the same subnet.

### Common mistakes
- Applying the block size to the wrong octet for prefixes shorter than /24.
- Assuming the network address always ends in .0.

### Key terms
- **Block size**: the size of each subnet in the interesting octet.
- **Usable range**: from the first to the last assignable address.

## Lesson 4: Variable-length subnet masks (VLSM)

Real networks have subnets of very different sizes: a large user VLAN, a small server VLAN, tiny point-to-point links. **VLSM** uses different prefix lengths for each, so address space is not wasted.

{{visual:vlsm-allocator}}

### Key ideas
- Allocate the **largest subnets first**, then the next largest, and so on. This keeps the plan tidy and avoids overlaps.
- Each subnet must start on a multiple of its own block size.
- No two subnets may overlap.
- Record every allocation as you go.

### In practice
- Plan for `10.1.0.0/24` with needs of 100 users, 50 users, 20 servers and two router links:
  - 100 hosts → /25: `10.1.0.0/25` (.0 to .127)
  - 50 hosts → /26: `10.1.0.128/26` (.128 to .191)
  - 20 hosts → /27: `10.1.0.192/27` (.192 to .223)
  - Link 1 → /30: `10.1.0.224/30`
  - Link 2 → /30: `10.1.0.228/30`
  - Remaining space (`10.1.0.232` to `.255`) stays free for growth.
- Keep the plan in an IP address management tool or a shared spreadsheet.

### Common mistakes
- Starting a subnet on an address that is not a multiple of its block size (for example a /26 starting at .100).
- Allocating small subnets first and fragmenting the space.

### Key terms
- **VLSM**: using different prefix lengths within one address block.
- **Overlap**: two subnets sharing addresses, which breaks routing.

## Lesson 5: Route summarization

**Summarization** (also called aggregation) combines several contiguous networks into one shorter prefix. Routers then advertise and store one route instead of many, which keeps routing tables small and stable.

{{visual:summarization-bits}}

### Key ideas
- Networks can be summarized when they are **contiguous** and line up on a power-of-two boundary.
- To find the summary, write the networks in binary and keep the bits they share. The number of shared bits is the summary's prefix length.
- Four /24s summarize to a /22; eight /24s to a /21.
- A good addressing plan gives each site or region a contiguous block so it can be summarized.

### In practice
- `10.1.0.0/24`, `10.1.1.0/24`, `10.1.2.0/24` and `10.1.3.0/24` share the first 22 bits → summary **10.1.0.0/22**.
- A branch office given `10.20.0.0/16` can be summarized as one route at headquarters, no matter how many subnets it creates inside.

### Common mistakes
- Summarizing networks that are not contiguous, which pulls in addresses you do not own and can cause black holes.
- Addressing sites randomly, making summarization impossible later.

### Key terms
- **Summarization / aggregation**: combining routes into one.
- **Contiguous**: networks next to each other in the address space.

## Lesson 6: Subnetting shortcuts for the job

On the job you rarely subnet with paper and binary. You use a few memorized values, a quick mental method, and tools to double-check, while still understanding what the tools tell you.

### Key ideas
- Memorize the last-octet mask values: 128 (/25), 192 (/26), 224 (/27), 240 (/28), 248 (/29), 252 (/30), 254 (/31), 255 (/32).
- Memorize addresses per prefix: /24 = 256, /25 = 128, /26 = 64, /27 = 32, /28 = 16, /29 = 8, /30 = 4.
- Use the block size method from Lesson 3 for any address.
- Use a subnet calculator or `ipcalc` (Linux) to verify plans before deploying them, especially in firewalls and cloud networks.
- Standards help: many organizations use /24 for user VLANs, /29 or /28 for small device groups and /30 or /31 for links, to keep things predictable.

### In practice
- When a ticket says "10.30.4.130/25 cannot reach 10.30.4.100", you should see instantly: .130/25 is in the .128 subnet; .100 is in the .0 subnet. They are on different networks, so the traffic must go through the gateway.

### Common mistakes
- Trusting a calculator without understanding the output.
- Not standardizing subnet sizes, which makes every change a new calculation.

### Key terms
- **ipcalc**: a command-line subnet calculator.
- **Addressing standard**: an agreed set of subnet sizes and ranges.
