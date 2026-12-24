# Module 101: Infrastructure Design

Designing infrastructure means deciding, before anything is bought or built, how much capacity a business will need, what must keep working when parts fail, how the design grows, and how it stays secure. A good design is not the biggest or newest one. It is the one that meets the stated requirements at a cost the business accepts, with the trade-offs written down. This module teaches capacity planning, redundancy, scalability, security architecture, and how to put it all into a design document that others can review and challenge. One example runs through every lesson: Harbor Logistics, an example company with 120 staff at a head office and two small branches, which expects to double in size over the next three years.

## Lesson 1: Capacity planning

Harbor Logistics' managing director tells you the company is about to double. Before anyone orders a server, someone has to answer a plain question: how much computing, memory, storage and network will the business need, and when? **Capacity planning** is the work of answering it. It estimates what a service needs now and over a stated planning period, so the system is neither starved, which makes users slow and angry, nor wildly oversized, which wastes money. By the end of this lesson you should be able to turn a business statement such as "we will double" into numbers for storage, compute and network, and write down the assumptions behind each number.

### Start from the business, then measure

Capacity is not a technical question first. The inputs come from the business: how many people use the service today, how many sites there are, which applications they run and how fast the company expects to grow. "We will double in headcount over three years" is a requirement you can plan against. "We might need more later" is not, so ask until you get a figure, and write down who gave it to you. If nobody can give one, pick a reasonable value yourself and record it as an **assumption** so that others can challenge it.

Then measure what exists. A **baseline** is a record of how a system behaves when it is healthy and in normal use: how busy the processor is, how much memory is free, how full and how fast the disks are, and how much data crosses the network. Without a baseline you are guessing, and a guess about a server you can inspect is a poor guess. Windows exposes these figures as **performance counters**, which monitoring tools and PowerShell can read. Take samples across at least a full working week, and across a month-end if the business has one, because averages hide the busy periods that matter.

### Plan for peaks, not averages

A file server at Harbor Logistics might use 10 percent of its processor over a whole day and still be a problem. If 120 people sign in between 08:45 and 09:15 and open their mapped drives and mail at once, the server may be saturated for half an hour, and that half hour is the one every user remembers. Capacity is judged at the peak, so a plan has to say what the peak is, when it happens and how long it lasts. A short spike that lasts seconds can often be absorbed, while a sustained peak cannot.

The same idea applies to storage speed. A disk has two limits: how much it holds, and how many operations per second it can perform, measured in **IOPS** (input/output operations per second). A database that reads and writes small pieces of data constantly can exhaust the IOPS of a disk while it is still half empty. Capacity planning therefore watches size, throughput and latency, which is the time one operation takes, separately.

### Add headroom and project growth

Never plan to run at 100 percent. **Headroom** is the spare capacity you keep on purpose, for three jobs: absorbing a spike nobody predicted, covering growth between reviews, and surviving a failure. The last one is easy to forget. If two servers share a job and each runs at 80 percent, then when one fails the other has to carry 160 percent of what it can do. Headroom is the reason the survivor copes. A common working rule is to size so that the normal peak uses well under three quarters of what is available, and to be stricter where a failure must not be noticed.

Growth is projected by applying a rate over the planning period. Suppose Harbor's file shares hold 6 TB today and have grown about 35 percent a year. Three years of growth multiplies 6 TB by 1.35 three times, which is about 14.8 TB. Adding 25 percent headroom brings the requirement to roughly 18.5 TB of usable space. The calculation is simple, but it only has value if the assumptions are visible: 35 percent came from last year's measurements, the company doubling may push it higher, and the figure should be reviewed once a year.

### Count everything, not only the obvious resource

Raw disk size is rarely the real storage requirement. Mirroring writes every block twice, so 10 TB of usable space may need 20 TB of disks. Snapshots, backups and replicas are further copies of the same data. Each virtual machine needs its own memory, and a virtualization host has to keep some in reserve. Capacity also includes things that are not computers: software licences, rack space, power and cooling, internet bandwidth, and the administrators' time to run what you add. A plan that lists only servers and disks will be wrong in a way that shows up as an invoice.

Finally, schedule the review. A capacity plan is a forecast, and forecasts drift as the business changes. Put a date on the plan, such as every six months, and compare what you predicted with what you measured. The gap tells you whether your growth assumption was too hopeful or too cautious.

### In practice

- A growth projection for Harbor's file storage, worked as a table the business can read:

```text
Year 0: 6 TB used. Growth 35% a year. Plan to 3 years.
Year 1: 6 x 1.35 = 8.1 TB
Year 2: 8.1 x 1.35 = 10.9 TB
Year 3: 10.9 x 1.35 = 14.8 TB
With 25% headroom: about 18.5 TB usable needed at year 3.
```

- Gather real figures on a server with built-in counters. `Get-Counter` reads performance counters; here it takes a sample every 5 seconds, 12 times, so you get a minute of data for processor time, free memory and average disk read time. `Get-Volume` shows how large each volume is and how much is free, and the calculated columns convert bytes to gigabytes:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time','\Memory\Available MBytes','\LogicalDisk(_Total)\Avg. Disk sec/Read' -SampleInterval 5 -MaxSamples 12
Get-Volume | Select-Object DriveLetter, @{n='SizeGB';e={[math]::Round($_.Size/1GB)}}, @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB)}}
```

- A single minute of samples proves little. Run the counters through a busy morning, save the results, and report the peak next to the average. Show the planning table to the business with the users, the assumptions, the results and the date to review.

### Common mistakes

- Sizing for today's average load instead of future peak load.
- Forgetting backup, snapshot and replication copies when sizing storage.
- Leaving out headroom, so the first failure causes an overload.
- Writing a number without the assumption behind it.

### Key ideas

- Capacity planning turns business growth into numbers for compute, memory, storage and network over a stated period.
- Measure a baseline first, and size for the peak, not the average.
- Keep headroom for spikes, growth and failures, and project growth with a stated, reviewable rate.
- Count mirrors, snapshots, backups, licences, power and staff time, not only raw disk size.

### Key terms

- **Capacity planning**: forecasting the resources a service needs over time.
- **Headroom**: spare capacity kept for failure, growth and spikes.
- **Baseline**: measured normal behaviour of a system.
- **IOPS**: input/output operations per second, a measure of storage performance.
- **Assumption**: a stated belief that a plan depends on.

## Lesson 2: Redundancy

At 14:10 on a Tuesday the only domain controller at Harbor Logistics' head office restarts to install an update. For twenty minutes new sign-ins fail, the file shares will not map and the mail client keeps asking for a password. Nothing was broken and nobody made a mistake, yet the business stopped. **Redundancy** is having more than one of something critical so that the loss of one does not stop the service. It is how you remove **single points of failure**, the components whose failure takes everything down. After this lesson you should be able to find the single points of failure in a design, choose how much redundancy each deserves, and explain why redundancy is not a backup.

### Walk a request to find single points of failure

The reliable way to find weak spots is to follow one user's request from start to finish and ask at each step "what if this one thing were gone?". A Harbor user opening a shared file passes through a laptop, a wireless access point, a switch, a firewall or router, the identity system that decides who they are, DNS that turns the server's name into an address, the file server, its storage and, underneath everything, electricity. Write each step down with how many of it exist. Anything where the answer is "one" is a candidate. Most organisations are surprised by the list: a second server sits on the same switch, two switches share one power circuit, and DNS lives on a single machine nobody thinks about until it is gone.

### Decide how much with RTO and RPO

You cannot make everything redundant, and you should not try. Two numbers from the business decide how much each system deserves. The **recovery time objective (RTO)** is the longest the service may be unavailable. The **recovery point objective (RPO)** is the longest span of recent work the business can afford to lose. If Harbor's dispatch system must be back within five minutes with no lost orders, it needs automatic failover and continuous replication. If the staff intranet can be down for a day, a backup and a restore procedure is enough. Tighter objectives cost more, so asking for them is a business decision, and the designer's job is to show what each level costs.

### Layers of redundancy

**Identity and name resolution come first**, because everything else depends on them. Run at least two domain controllers for the domain, and make sure each site either has its own or can reach one over a reliable link. Put DNS on more than one server and configure clients with both addresses. Harbor's twenty-minute outage would have been a non-event with a second domain controller.

**Storage** is protected in layers that do different jobs. RAID or mirroring inside an array survives a failed disk. Replication or clustering between systems survives a failed array or server. **Backups**, which are separate, history-keeping copies, survive human error and malicious change. This is why a mirror is not a backup. If someone deletes a folder, or ransomware encrypts it, a mirror faithfully copies the deletion to every disk. Only a backup lets you go back to yesterday.

**Networks** need two of everything on the path that matters: two switches with devices connected to both, two uplinks, and two internet connections from different providers, with routing that uses the second when the first fails. **Compute** is protected by running servers as virtual machines on a cluster of hosts, so that when one host fails its machines restart on another. That only works if the survivors have spare capacity, which ties this lesson back to headroom. Finally, **power and facilities**: two power feeds where available, a UPS (uninterruptible power supply) to bridge short cuts, and separate racks or rooms for the two halves of a pair.

### Redundancy you have not tested is a guess

Redundancy adds moving parts, and moving parts fail in their own ways. A cluster with an unmonitored dead node, or a second internet link that nobody has ever tried, gives false comfort. Schedule failure tests in a maintenance window: shut a node down, unplug one uplink, and watch whether the service carries on and whether anyone is alerted. Record how long recovery really took and compare it with the RTO. Also check that the alerts fire: if a node dies and nobody is told, the design is now running without redundancy and nobody knows. Redundancy has to be monitored like any other service, with a named person who is expected to replace the failed part quickly, because the second copy is only protecting you until the next failure.

### In practice

- A redundancy review for Harbor, comparing today with the target. Each row is a component, what exists now and what the design requires:

```text
Component         Today        Target
Domain controller 1 at HQ      2 at HQ, 1 per branch (or reachable over VPN)
DNS               on DC01 only DC01 and DC02, with forwarders configured
File storage      single array Mirrored array, replicated nightly to Branch, plus backup
Internet          1 ISP        2 ISPs with failover
Hypervisor        1 host       3-node cluster with one node of spare capacity
```

- Verify what you built. `Get-ADDomainController` lists the domain controllers with their site and address, `Get-ClusterNode` shows whether each cluster node is up, and `Test-Cluster` runs Microsoft's validation tests on the named nodes and produces a report:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, Site, IPv4Address
Get-ClusterNode
Test-Cluster -Node HV01,HV02,HV03
```

- Run a failure test in a maintenance window: shut one node or unplug one link, and watch what happens. If users notice, you have found something to fix before a real outage does it for you.

### Common mistakes

- Calling a RAID array a backup.
- Adding a second server but leaving both on one switch or one power circuit.
- Never testing failover until a real outage.
- Spending on redundancy for a low-value system while a critical one has none.

### Key ideas

- A single point of failure is any component with no second copy; find them by walking a request from user to data.
- RTO and RPO, set by the business, decide how much redundancy each system deserves.
- Protect identity and DNS first, then storage, network, compute and power, each in layers.
- Redundancy keeps a service running; only backups let you recover from deletion or encryption.
- Untested failover is only a hope, so test it and measure the recovery time.

### Key terms

- **Single point of failure**: a component whose failure stops the service.
- **RTO**: the longest acceptable time to restore a service.
- **RPO**: the longest acceptable period of data loss.
- **Failover**: moving work from a failed component to a healthy one.
- **Backup**: a separate, restorable copy of data that keeps earlier versions.

## Lesson 3: Scalability

Harbor Logistics opens a third branch in the second year, and a fourth in the third. If each branch is built by hand, differently from the last, then each one costs as much effort as the first and every one is a puzzle for whoever supports it. **Scalability** is how well a design copes with more load, users or sites without being rebuilt, and a scalable design grows by adding standard pieces. This lesson explains the two ways to add capacity, why repeatable building blocks matter more than any single technology, and how to leave room in addressing and Active Directory so that growth is routine.

### Scale up and scale out

There are two ways to make a service handle more. **Scaling up**, also called vertical scaling, means replacing or upgrading one machine with a bigger one: more processor cores, more memory, faster disks. It is simple, because nothing about the application changes. But every machine has a ceiling, the upgrade often needs downtime, and the bigger machine is also a bigger single point of failure.

**Scaling out**, or horizontal scaling, means adding more machines that share the work. A busy web application gets a second and third web server behind a load balancer, which spreads incoming requests across them. A virtualization cluster gets another host. This goes much further, and it improves redundancy as a side effect, because losing one of five servers is a small event. The catch is that the application must be designed to run on several machines at once. Software that keeps its state on one server's local disk usually cannot be scaled out without changes. A good design chooses per component: a small database might scale up for years, while a web tier scales out.

### Repeatable building blocks

The most useful scalability decision is also the least exciting one: build every site from the same pieces. If Harbor decides that each branch gets two firewalls as a high-availability pair, two switches, two domain controllers that also serve DNS and DHCP, one file server and a backup job to head office, then the fourth branch is a copy of the second, and the plan, the shopping list and the support guide already exist. A **standard build** is a documented template for a site or a server that is used every time.

Standards only help if building to them is cheap, which is where automation comes in. A virtual machine template, a PowerShell script or a desired-state configuration, and strict naming and addressing conventions turn a build from a day of clicking into a repeatable process. Manual builds do not scale: each one differs slightly, and the differences are what cause outages later.

### Leave room in the addressing and in Active Directory

Some choices are very expensive to change after the fact. The biggest is IP addressing. If Harbor gives each site a small block with no gaps, a fifth site means renumbering a network that is already in use. Instead, reserve a large range for the company, give each site a block of the same shape, and hold a block back for each future site. Blocks that line up on boundaries can be **summarised**, meaning one route in the router covers a whole site, which keeps routing tables small and rules short.

Active Directory has the equivalent. A **site** in Active Directory represents a physical location with good connectivity, and the **subnets** assigned to it tell clients which site they are in. That decides which domain controller a client uses, how directory replication is scheduled over slow links, and where DFS and other services direct users. Every new branch therefore needs its site and subnet created before the first user signs in, or its computers will pick a domain controller across the WAN.

### Find the bottleneck, and consider the cloud

Whatever you scale, something else will hit its limit first. It might be a storage system's IOPS, a branch's 100 Mbps internet line, a licence count or the number of IP addresses in a subnet, and it is rarely the processor. Ask which resource runs out first at double the load, and test that one. Cloud and virtualization help because capacity can be added in minutes, and cloud services can scale on demand. They also bring ongoing cost, depend on connectivity and add latency for services that stay on site, so they are a choice with trade-offs, not a default.

### In practice

- Harbor's addressing plan, which leaves room to grow. Each site gets a /16, and within a site each function gets its own /24:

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

- Create the Active Directory site and subnet for the new branch. `New-ADReplicationSite` adds the site, and `New-ADReplicationSubnet` links the address range to it so clients on that range find local services:

```powershell
New-ADReplicationSite -Name "Branch3"
New-ADReplicationSubnet -Name "10.40.0.0/16" -Site "Branch3"
```

### Common mistakes

- Choosing a design that only scales up and then hitting its ceiling.
- Giving each site a different layout, so nothing can be reused.
- Using up the address space with no room for growth.
- Ignoring the WAN link that will be the real limit.

### Key ideas

- Scaling up makes one machine bigger and is simple but limited; scaling out adds machines and goes further but needs a suitable application.
- Standard builds, templates and automation make the fifth site as easy as the second.
- Plan addressing in summarisable blocks with space held back, and create an Active Directory site and subnet for each location.
- Find the first bottleneck, which is often storage, the WAN or licensing rather than the processor.

### Key terms

- **Scale up**: adding resources to one system.
- **Scale out**: adding more systems to share the load.
- **Bottleneck**: the resource that limits overall performance.
- **Standard build**: a repeatable template for a site or server.
- **Load balancer**: a device or service that spreads requests across several servers.

## Lesson 4: Security architecture

Suppose an attacker tricks one Harbor employee into running a malicious attachment on a laptop. Whether that is a nuisance or a company-wide disaster depends almost entirely on how the environment was designed years earlier. If the laptop sits on the same flat network as the servers and the employee's account has rights everywhere, one mistake reaches everything. **Security architecture** is the set of design decisions that make an environment safe by its structure rather than by luck. It is designed in from the start because bolting it on later is expensive and incomplete. This lesson covers the main building blocks: layers, segmentation, administrative tiers, identity, data protection, monitoring and the habit of assuming a breach.

### Layers and segments

**Defence in depth** means putting several independent protections between an attacker and what they want, across the network, the hosts, identity and the data. No single control is perfect, so the design assumes any one of them may fail and makes sure it is not the only one. A firewall that is bypassed should still leave a patched, hardened server that demands a strong sign-in, holding encrypted data.

The most valuable layer in the network is **segmentation**: dividing the network into zones and controlling what may pass between them. Harbor would separate staff computers, servers, guest wireless and management systems into different VLANs, each with its own address range, and put a firewall between them with rules that allow only the traffic that is needed. Services that face the internet, such as a reverse proxy, go in a **DMZ** (demilitarised zone), a separate segment that is allowed to talk to the internet and to a few specific internal systems and to nothing else. With segmentation, the infected laptop can reach a file server on one port, but it cannot talk to the domain controllers' management interfaces or the backup system at all.

### Administration tiers and least privilege

The same thinking applies to accounts. **Least privilege** means each account has only the access its job requires. The most dangerous accounts are administrators, so Windows environments separate them into **tiers**. Tier 0 is everything that controls identity: domain controllers, the certificate authority and the accounts that manage them. Tier 1 is servers and applications. Tier 2 is user workstations. Each tier has its own administrator accounts, and a higher-tier account never signs in to a lower-tier machine. The reason is that signing in leaves credentials on the machine, and a compromised workstation could expose them. If a domain administrator once logged on to a Tier 2 laptop, an attacker on that laptop can steal the credential and own the domain. Microsoft now describes this idea inside a broader enterprise access model, but the tier separation remains a clear way to plan.

Tier 0 work is best done from a **privileged access workstation**, a hardened computer used only for administration, with no email and no general web browsing. Where possible, grant administrator rights **just in time**, for a limited period when needed, instead of leaving them permanently assigned.

### Protect identity and data

Identity is the usual way in, so protect it directly. Require **multifactor authentication** for remote access and for administrators, set sensible password and account-lockout policies, and watch for unusual sign-ins such as a user appearing from two countries within an hour.

Data is protected in motion and at rest. In transit, use TLS for web services and turn on SMB signing and, for sensitive shares, SMB encryption so file traffic cannot be read or altered on the network. At rest, use BitLocker so a stolen laptop or disk is unreadable. Backups deserve special attention: keep at least one copy that production credentials cannot reach and, where the product supports it, that cannot be changed once written (an **immutable** copy). Ransomware deliberately looks for backups first.

### See it, patch it, assume breach

A design that cannot be observed cannot be defended. Plan central log collection from servers, firewalls and identity systems, with alerts and enough retention to investigate an incident that is discovered weeks later. Plan how systems are **hardened** to an agreed baseline, how they are patched, and how you will find machines that nobody manages, since those are the ones that get attacked. Above all, adopt the **assume breach** mindset: design so that when one machine is compromised, which will eventually happen, the attacker finds the next step blocked and your monitoring has a chance to notice.

### In practice

- A zone and rule summary for Harbor. Read each row as "this zone, what it holds, who may start connections into it, where it may connect out":

```text
Zone         Contents               Allowed in from           Allowed out to
Internet     -                      -                         DMZ (443 only)
DMZ          reverse proxy, web     Internet 443              App servers 8443
Servers      DCs, files, app, SQL   Staff (specific ports)    Internet via proxy
Staff        user PCs               -                         Servers (specific), Internet
Management   PAWs, backup, logging  Admin PCs only            All (management ports)
```

- Check a host's firewall profile and turn on logging of blocked traffic. `Get-NetFirewallProfile` shows whether the firewall is on for each network profile and what happens to unsolicited inbound traffic; `Set-NetFirewallProfile -LogBlocked True` writes dropped packets to the firewall log so you can see what is being refused:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction
Set-NetFirewallProfile -Profile Domain -LogBlocked True
```

- Document the tier model: which accounts belong to which admin group and where each may sign in. A short table that an auditor can compare with real group membership is enough.

### Common mistakes

- Putting everything on one flat network.
- Using one set of domain admin accounts for daily work on all machines.
- Designing backups on the same network and credentials as production, so ransomware reaches them too.
- Adding security tools without a plan for who watches the alerts.

### Key ideas

- Defence in depth uses several independent layers so one failure does not mean total compromise.
- Segmentation with a firewall between zones, and a DMZ for internet-facing services, limits how far an intruder can move.
- Least privilege and administrative tiers keep powerful credentials off less trusted machines.
- Protect identity with multifactor authentication, and data with encryption in transit and at rest and with isolated backups.
- Plan logging, hardening and patching in the design, and assume that a breach will happen.

### Key terms

- **Defence in depth**: layered, independent protections.
- **Segmentation**: separating a network into zones with controlled traffic between them.
- **DMZ**: a separate zone for internet-facing services, with tightly limited access to the inside.
- **Tiering**: separating administration of identity, servers and workstations.
- **Least privilege**: giving only the access needed.
- **Immutable backup**: a backup copy that cannot be changed or deleted during its retention period.

## Lesson 5: Design documents and trade-offs

You have worked out Harbor Logistics' capacity, redundancy, growth and security. None of it helps if it lives in your head. The finance director has to approve the budget, the engineers have to build it, and whoever supports it in three years will need to know why there are two domain controllers at each branch and not one. A **design document** records what you decided, why, and what you gave up, so stakeholders can approve it and future administrators can understand it. This lesson shows what goes in one, how to record decisions, and why naming trade-offs makes a design more trustworthy, not less.

### Requirements, constraints and assumptions come first

A design is judged against what it was supposed to achieve, so the document opens with that. **Requirements** are what the business needs: the growth to plan for, the RTO and RPO for important systems, the number of users and sites. **Constraints** are the fixed limits: the budget, regulations that apply to the data, the equipment and contracts already in place, and the skills of the team who will run it. Then list the **assumptions**, the things you believe but cannot prove, such as "headcount doubles in three years" or "the branch internet links will stay at 100 Mbps". Stating them helps the reader see what would change if one turned out wrong.

### Record the options, the decision and the reason

Every significant choice is a small argument, and the document should show it. For each, write the options you considered, the one you chose and the reason. "We chose a three-node cluster over two nodes plus a witness because it survives one host failing while another is in maintenance" teaches the reader far more than "three-node cluster". This also protects you: when someone later asks why you did not choose the cheaper option, the answer is on the page, with the facts that were known at the time.

Short **decision records** work well for this. Each is a few lines with an identifier, so other parts of the document and later reviews can refer to it, for example "D-07". They are easy to write while the discussion is fresh and easy to revisit when circumstances change, because each record says what would trigger a review.

### Name the trade-offs

Every design gives something up. Resilience costs money, simplicity costs flexibility, and delivering quickly can cost long-term fit. If a design pretends to have no downsides, a careful reader will either distrust it or find the downsides themselves later, when they cost more. State plainly what the design gains, what it sacrifices and why the sacrifice is acceptable. For Harbor, two domain controllers per branch mean an extra server and licence at each site, in return for sign-in that survives a failure and an update.

### Cover the whole life of the system

The earlier lessons give you four sections: capacity, redundancy, scalability and security. A complete document adds the practical sections that decide whether the design is real. **Operations** says how it will be monitored, backed up and patched, and who supports it. **Cost** shows one-time and ongoing amounts, at the level of detail the audience needs. **Risks** lists what might go wrong, with an owner and a mitigation for each. A **rollout plan** divides the work into phases that can be delivered and checked one at a time, and a list of **open questions** admits what is still undecided. Include diagrams, such as the logical and physical network, site layout and identity tiers, and keep them consistent with the text, because a diagram that disagrees with the paragraph beside it destroys trust in both.

### Offer options the reader can choose between

Approvers rarely want to hear one answer. They want to see what each level of spending buys. A useful habit is to present two or three complete options, for example a minimal design that meets the stated RTO with the least cost, a recommended design with more resilience and headroom, and a premium design that survives a whole-site failure. For each, show the cost, what it protects against and what it does not. Harbor's finance director can then choose with the facts in front of them, and the choice becomes a decision record. If the business picks the cheaper option, the document states which risk was accepted and by whom, so that the risk is a visible decision instead of a surprise. Your role is to make the consequences clear and give a recommendation, not to decide how much risk the business should carry.

### Review and maintain it

Before you ask for approval, have the people who will build and run the design review it. They find the missing cables, the licence you forgot and the process nobody can actually follow. Record their feedback and what you changed. Then keep the document alive: store it in version control or the IT wiki with a version number and date, and update it when the design changes. An out-of-date design document is worse than none, because people act on it.

### In practice

- A decision record, short and reusable. Fields are the context, the options, the choice, the reason, the trade-off and when to review:

```text
Decision D-07: Use two domain controllers per site
Context:   Branch sites rely on local sign-in during WAN outages.
Options:   (A) one DC per branch  (B) two DCs per branch  (C) no DC, sign in over VPN
Decision:  (B)
Reason:    Survives one DC failure and maintenance without outage.
Trade-off: Extra server and licence cost at each branch.
Review:    When branch headcount drops below 10.
```

- A skeleton for the document, in the order a reader needs it:

```text
1 Summary and requirements   2 Assumptions   3 Capacity plan   4 Redundancy
5 Scalability and site design   6 Security architecture   7 Operations
8 Cost and risk   9 Rollout plan   10 Decisions and trade-offs   11 Open questions
```

- Walk the document through with a non-technical stakeholder. If they cannot say what they are being asked to approve after reading the summary, rewrite the summary.

### Common mistakes

- Describing the result without the reasoning.
- Hiding trade-offs, so approval later turns into blame.
- Writing a design with no cost, risks or rollout plan.
- Never updating the document after the design changes.

### Key ideas

- Open with requirements, constraints and assumptions, because the design is judged against them.
- For each important choice, record the options, the decision and the reason, in short numbered decision records.
- State the trade-offs openly; it builds trust and prevents blame later.
- A complete design also covers operations, cost, risk, rollout and open questions, with diagrams that match the text.
- Have builders and operators review it, and keep it versioned and current.

### Key terms

- **Design document**: the written record of a design and its reasoning.
- **Trade-off**: what you give up to gain something else.
- **Decision record**: a short entry explaining one choice, its options and reason.
- **Assumption**: a stated belief the design depends on.
- **Constraint**: a fixed limit such as budget, regulation or existing equipment.
