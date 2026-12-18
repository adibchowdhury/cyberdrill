# Module 101: Infrastructure Design

Designing infrastructure means deciding, before anything is bought or built, how much capacity a business will need, what must keep working when parts fail, how the design grows, and how it stays secure. A good design is not the biggest or newest one. It is the one that meets the stated requirements at a cost the business accepts, with the trade-offs written down. This module teaches capacity planning, redundancy, scalability, security architecture, and how to put it all into a design document that others can review and challenge.

## Lesson 1: Capacity planning

**Capacity planning** estimates the compute, memory, storage and network a service needs now and over a planning period, so the system is neither starved nor wildly oversized.

### Key ideas
- Start from the **business**: how many users, sites and applications today, and how fast the company will grow. "Doubling in size over three years" is a requirement you can plan against.
- Measure before you guess. Use **baselines** from existing monitoring: average and peak CPU, memory, disk space, disk IOPS and latency, and network throughput.
- Plan for **peaks**, not averages. A file server that is quiet all day but saturated at 09:00 when everyone logs on needs sizing for 09:00.
- Add **headroom**. A common practice is to plan so that normal peak load uses well under full capacity, leaving room for failure of a node, growth and unexpected spikes.
- Project **growth** over the period, for example 3 years, with a stated rate. Record the assumption so it can be revisited.
- Storage needs more than raw size: consider **growth**, **snapshots and backups**, **IOPS and latency**, and **resilience overhead** such as mirroring.
- Capacity is not only technical. Include licences, power, cooling, rack space and the admin time to run it.
- Revisit the plan on a schedule. A capacity plan is a forecast, and forecasts drift.

### In practice
- A simple growth projection for file storage, worked as a table:

```text
Year 0: 6 TB used. Growth 35% a year. Plan to 3 years.
Year 1: 6 x 1.35 = 8.1 TB
Year 2: 8.1 x 1.35 = 10.9 TB
Year 3: 10.9 x 1.35 = 14.8 TB
With 25% headroom: about 18.5 TB usable needed at year 3.
```

- Gather real figures on a server with built-in counters:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time','\Memory\Available MBytes','\LogicalDisk(_Total)\Avg. Disk sec/Read' -SampleInterval 5 -MaxSamples 12
Get-Volume | Select-Object DriveLetter, @{n='SizeGB';e={[math]::Round($_.Size/1GB)}}, @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB)}}
```

- Show the planning table to the business: users, assumptions, results, and the date to review.

### Common mistakes
- Sizing for today's average load instead of future peak load.
- Forgetting backup, snapshot and replication copies when sizing storage.
- Leaving out headroom, so the first failure causes an overload.
- Writing a number without the assumption behind it.

### Key terms
- **Capacity planning**: forecasting the resources a service needs over time.
- **Headroom**: spare capacity kept for failure, growth and spikes.
- **Baseline**: measured normal behaviour of a system.
- **IOPS**: input/output operations per second, a measure of storage performance.

## Lesson 2: Redundancy

**Redundancy** is having more than one of something critical so that one failure does not stop the service. It is how you remove **single points of failure**.

### Key ideas
- Find single points of failure by walking a request from user to data: client, network, firewall, server, storage, power, identity, DNS. Anything with only one of it is a candidate.
- Match the level of redundancy to the **business requirement**: how long can the service be down (**recovery time objective**, RTO) and how much data can be lost (**recovery point objective**, RPO)? Tighter objectives cost more.
- **Identity** is the first thing to protect. Run at least two domain controllers per site or reachable site, and keep DNS on more than one server.
- **Storage** redundancy has layers: RAID or mirroring inside an array, replication or clustering between systems, and separate **backups**. Redundancy is not a backup: a deleted or encrypted file is deleted from every copy.
- **Network** redundancy means two switches, two uplinks, two internet paths, and routing or teaming that uses them. Test that failover works.
- **Compute** redundancy uses failover clustering or virtualization hosts with spare capacity so a host can fail and its VMs restart elsewhere.
- Include **power and facilities**: dual power feeds, UPS, and separate racks or rooms where it matters.
- Redundancy adds complexity. A cluster you do not monitor or test can fail in new ways.

### In practice
- A redundancy review table:

```text
Component         Today        Target
Domain controller 1 at HQ      2 at HQ, 1 per branch (or reachable over VPN)
DNS               on DC01 only DC01 and DC02, with forwarders configured
File storage      single array Mirrored array, replicated nightly to Branch, plus backup
Internet          1 ISP        2 ISPs with failover
Hypervisor        1 host       3-node cluster with one node of spare capacity
```

- Verify what you built with real checks, for example:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, Site, IPv4Address
Get-ClusterNode
Test-Cluster -Node HV01,HV02,HV03
```

- Run a **failure test** in a maintenance window: shut one node or unplug one link and watch what happens.

### Common mistakes
- Calling a RAID array a backup.
- Adding a second server but leaving both on one switch or one power circuit.
- Never testing failover until a real outage.
- Spending on redundancy for a low-value system while a critical one has none.

### Key terms
- **Single point of failure**: a component whose failure stops the service.
- **RTO**: the longest acceptable time to restore a service.
- **RPO**: the longest acceptable period of data loss.
- **Failover**: moving work from a failed component to a healthy one.

## Lesson 3: Scalability

**Scalability** is how well a design copes with more load, users or sites without being rebuilt. A scalable design grows by adding standard pieces.

### Key ideas
- **Scale up** (vertical) means a bigger machine: more CPU, memory or disk. It is simple but has a ceiling and often needs downtime.
- **Scale out** (horizontal) means more machines sharing the load: another web server behind a load balancer, another host in a cluster. It scales further and adds redundancy but needs the application to support it.
- Design with **repeatable building blocks**. A standard site design, such as the same firewall, switch stack, two domain controllers and file server layout at every branch, makes the fifth site as easy as the second.
- Use **standards and automation**: a build template, a PowerShell or desired-state configuration script, and naming and addressing conventions. Manual builds do not scale.
- Plan **IP addressing** with room to grow: summarizable blocks per site, with spare space, so you do not renumber later.
- Plan **Active Directory sites and services** so each location has its own site, subnets and local services such as DNS and DHCP.
- Use **virtualization or cloud** where it fits to add capacity quickly. Cloud services can scale on demand but have ongoing cost and need design for latency and connectivity.
- Identify the **bottleneck** that will hit first. It might be storage performance, a WAN link, or licensing, not CPU.

### In practice
- An addressing plan that leaves room to grow:

```text
10.0.0.0/8 reserved for the company
10.10.0.0/16  HQ
10.20.0.0/16  Branch 1
10.30.0.0/16  Branch 2
10.40.0.0/16  Branch 3 (new)
10.50.0.0/16 to 10.90.0.0/16  held for future sites
Each site: /24 per function (servers .10, staff .20, voice .30, guest .40)
```

- A standard site checklist keeps new builds consistent:

```text
Per branch: 2 firewalls (HA pair), 2 switches, 2 domain controllers (DNS, DHCP),
1 file server (DFS target), backup to central, site added in AD Sites and Services
```

- Create the AD site and subnet for a new branch:

```powershell
New-ADReplicationSite -Name "Branch3"
New-ADReplicationSubnet -Name "10.40.0.0/16" -Site "Branch3"
```

### Common mistakes
- Choosing a design that only scales up and then hitting its ceiling.
- Giving each site a different layout, so nothing can be reused.
- Using up the address space with no room for growth.
- Ignoring the WAN link that will be the real limit.

### Key terms
- **Scale up**: adding resources to one system.
- **Scale out**: adding more systems to share the load.
- **Bottleneck**: the resource that limits overall performance.
- **Standard build**: a repeatable template for a site or server.

## Lesson 4: Security architecture

**Security architecture** is the set of design decisions that keep the environment safe by structure, not by luck. It is designed in from the start, because adding it later is expensive.

### Key ideas
- Design around **defence in depth**: several independent layers (network, host, identity, data), so one failure does not mean total compromise.
- **Segment** the network. Separate servers, staff, guest and management traffic into VLANs or zones, with a firewall between them that allows only what is needed. Keep a **DMZ** for internet-facing services.
- Apply **least privilege** and the **tiering** model for administration. Tier 0 (domain controllers, PKI, identity systems), Tier 1 (servers) and Tier 2 (workstations) have separate admin accounts and the higher tiers never log on to the lower ones.
- Use **privileged access workstations** or secure admin hosts for Tier 0 work, and **just-in-time** access where you can.
- Protect **identity**: multifactor authentication, strong password and lockout policy, and monitoring for unusual sign-ins.
- Protect **data**: encryption in transit (TLS, SMB signing and encryption) and at rest (BitLocker), tested backups kept separate from production, and immutable copies where possible.
- Plan **logging and monitoring** as part of the design: central log collection, alerts, and retention long enough to investigate.
- Plan for **patching and hardening**: a baseline configuration, a patch process, and a way to find unmanaged systems.
- Assume **breach**: design so an attacker who gets one machine cannot easily reach everything.

### In practice
- A zone and rule summary:

```text
Zone         Contents               Allowed in from           Allowed out to
Internet     -                      -                         DMZ (443 only)
DMZ          reverse proxy, web     Internet 443              App servers 8443
Servers      DCs, files, app, SQL   Staff (specific ports)    Internet via proxy
Staff        user PCs               -                         Servers (specific), Internet
Management   PAWs, backup, logging  Admin PCs only            All (management ports)
```

- Check a host's firewall profile and enable logging of dropped packets:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction
Set-NetFirewallProfile -Profile Domain -LogBlocked True
```

- Document the tier model: which accounts are in which admin group, and where each may sign in.

### Common mistakes
- Putting everything on one flat network.
- Using one set of domain admin accounts for daily work on all machines.
- Designing backups on the same network and credentials as production, so ransomware reaches them too.
- Adding security tools without a plan for who watches the alerts.

### Key terms
- **Defence in depth**: layered, independent protections.
- **Segmentation**: separating a network into zones with controlled traffic between them.
- **Tiering**: separating administration of identity, servers and workstations.
- **Least privilege**: giving only the access needed.

## Lesson 5: Design documents and trade-offs

A **design document** records what you decided, why, and what you gave up. It lets stakeholders approve the design and lets future administrators understand it.

### Key ideas
- Start with the **requirements and constraints**: business goals, growth, RTO and RPO, budget, regulatory duties, existing systems and skills. A design is judged against these.
- State your **assumptions** clearly. If the growth rate or user count is wrong, the reader can see what changes.
- For every important choice, record the **options considered**, the **decision** and the **reason**. "We chose a three-node cluster over two nodes plus a witness because we need to survive one failure while another host is in maintenance."
- Name the **trade-offs**: cost versus resilience, simplicity versus flexibility, speed to deliver versus long-term fit. Every design gives something up; showing it builds trust.
- Include the **diagrams** from this path: logical and physical network, site layout, and identity and tier design. Keep them consistent with the text.
- Include **capacity**, **redundancy**, **scalability** and **security** sections that match the earlier lessons, plus **operations**: monitoring, backup, patching and who supports it.
- Show **cost** at the level the audience needs, one-time and ongoing, and the **risks** with owners and mitigations.
- End with a **rollout plan** in phases, and a list of decisions still open.
- Have the design **reviewed** by people who will build and run it, and record their feedback and changes.
- Keep the document in version control or the IT wiki with a version and date, and update it as the design changes.

### In practice
- A decision record, short and reusable:

```text
Decision D-07: Use two domain controllers per site
Context:   Branch sites rely on local sign-in during WAN outages.
Options:   (A) one DC per branch  (B) two DCs per branch  (C) no DC, sign in over VPN
Decision:  (B)
Reason:    Survives one DC failure and maintenance without outage.
Trade-off: Extra server and licence cost at each branch.
Review:    When branch headcount drops below 10.
```

- A skeleton for the document:

```text
1 Summary and requirements   2 Assumptions   3 Capacity plan   4 Redundancy
5 Scalability and site design   6 Security architecture   7 Operations
8 Cost and risk   9 Rollout plan   10 Decisions and trade-offs   11 Open questions
```

- Walk the document with a non-technical stakeholder. If they cannot see what they are approving, the summary needs work.

### Common mistakes
- Describing the result without the reasoning.
- Hiding trade-offs, so approval later turns into blame.
- Writing a design with no cost, risks or rollout plan.
- Never updating the document after the design changes.

### Key terms
- **Design document**: the written record of a design and its reasoning.
- **Trade-off**: what you give up to gain something else.
- **Decision record**: a short entry explaining one choice, its options and reason.
- **Assumption**: a stated belief the design depends on.
