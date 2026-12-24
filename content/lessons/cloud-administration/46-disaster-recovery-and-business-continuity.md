# Module 46: Disaster Recovery and Business Continuity

Backups bring data back. Disaster recovery (DR) brings a whole service back, in another place, within a time the business has agreed. This module covers how to turn business impact into recovery targets, the main DR strategies and their costs, how Azure Site Recovery and AWS Elastic Disaster Recovery replicate servers, how failover and failback work, and how to test a plan. The running example is Northwind Shop's order system, which runs in the UK South region and would be recovered in UK West.

## Lesson 1: RPO, RTO and business impact

On a quiet Tuesday a bad deployment, a regional outage or a ransomware infection stops Northwind's order system. The first questions are not technical. How long can the shop be closed before it hurts badly? How many minutes of orders can it afford to lose? Only the business can answer, and the answers drive every design choice that follows. By the end of this lesson you should be able to turn "we need it back quickly" into written, agreed numbers.

### Business continuity and disaster recovery

**Business continuity** means keeping the organisation working through a disruption of any kind: a fire, a power cut, a supplier failing, a flu outbreak. It involves people, premises and processes as well as computers. **Disaster recovery** is the IT part of it: restoring systems and data after a major failure, such as the loss of a cloud region, a faulty deployment that corrupts everything, or ransomware. You contribute the second and must understand how it fits the first, because a perfectly restored order system is no use if the staff who process the orders cannot get into the building.

Module 45 covered backups, which protect data. DR goes further. It asks how the whole service, including servers, network, identity and the way users reach it, is brought back somewhere else.

### The business impact analysis

You find the targets with a **business impact analysis** (BIA). For each system, you sit down with its owner and list what stops when it is unavailable, and what that costs. Costs take several forms: sales lost per hour, staff idle on full pay, penalties for missed contracts, legal duties such as reporting deadlines, and damage to the shop's reputation. Ask the question twice, once for four hours and once for a full day, because the harm often grows in steps. The shop may shrug at four hours of an internal intranet being down but lose a day's takings if the order system is down for the same time.

### Two numbers: RPO and RTO

The BIA produces two targets. The **recovery point objective** (RPO) is the most data you can afford to lose, measured as time before the failure. An RPO of 15 minutes means that when the system comes back, it must contain everything up to within 15 minutes of the moment of failure. The **recovery time objective** (RTO) is the longest the service may stay down. An RTO of 4 hours means it must be working again within four hours of the failure.

The two are easy to mix up. RPO is about data, looking backwards from the failure. RTO is about time, looking forwards. A system can have a tight RPO and a relaxed RTO, such as a financial ledger that can wait a day but must lose nothing, or the opposite.

Your backups limit what RPO you can promise. A nightly backup cannot support a 15-minute RPO, since up to a day of data would be lost. Meeting a short RPO means log backups, replication or both, which later lessons show.

Different disasters also break different things, which affects what recovery means. A regional outage destroys the running copy but leaves the data intact elsewhere. A bad deployment or ransomware does something worse: it damages the data itself, and a replica faithfully copies the damage within moments. So recovery from corruption needs backups or recovery points from before the harm, and your plan should name which kind of disaster each target covers. Northwind's 15-minute RPO for a regional outage is a different promise from "we can return to yesterday's data after ransomware".

An example shows how the numbers get set. Suppose Northwind takes about 300 orders an hour in its busy season, worth enough that four hours of closure is painful but survivable, while a full day would lose regular customers. The owner therefore accepts an RTO of four hours. She also says that re-entering more than a handful of orders by hand is not realistic, so an RPO of 15 minutes, about 75 orders, is the most she will accept. These figures are examples, but the method is real: you turn a business sentence into a number the technical design can be tested against.

### Tiers, dependencies and writing it down

Tight targets cost money, because they need standing infrastructure in a second region. So you do not give every system the tightest numbers. Instead, you sort systems into **tiers**, for example critical, important and normal, and give each tier a target. The order system is critical, the staff intranet is normal.

Next, trace **dependencies**. An application is recovered only when everything it needs is recovered first or at the same time. The order system needs its database, Microsoft Entra ID for sign-in, DNS to find its servers, and network paths between them. If the database has an RTO of one hour but the identity service is a day away, the real RTO of the order system is a day. Write the dependency chain next to each system and check every link has targets at least as tight.

Finally, write the targets down and get the owner to sign them off. An unwritten target becomes a dispute during an outage.

### In practice

- Fill in a table like this for each system, with its owner:

```text
System         Tier        RPO      RTO      Depends on
Order system   Critical    15 min   4 hours  SQL database, Entra ID, DNS
Intranet       Normal      24 h     3 days   File share
```

Read it as a promise: if the order system fails, at most 15 minutes of orders are lost and it is back within four hours.

- In the BIA meeting ask: "If this is unavailable for four hours, what happens? For a day?" Write the answers down in the owner's words.
- Check the current backups against each RPO. Azure SQL's log backups every 10 minutes can meet 15 minutes, while a nightly VM backup cannot.

### Common mistakes

- Setting every system to the tightest target and then not being able to afford it.
- Guessing targets without asking the business.
- Forgetting dependencies such as identity, DNS and network connectivity.
- Confusing RPO and RTO. RPO is about data and RTO is about time to recover.

### Key ideas

- Business continuity keeps the organisation working. Disaster recovery restores IT services after a major failure.
- A business impact analysis lists what each outage costs, so the business can set targets.
- RPO is the most data you can lose, and RTO is the longest you can be down.
- Tier your systems, because tighter targets cost more.
- Dependencies decide the real recovery time. Write the agreed targets down.

### Key terms

- **Disaster recovery (DR)**: restoring IT services after a major failure.
- **Business continuity**: keeping the organisation operating during a disruption.
- **Business impact analysis (BIA)**: a study of what each system's outage costs.
- **RPO and RTO**: the most data you can lose, and the longest you can be down.
- **Tier**: a group of systems with the same recovery targets.

## Lesson 2: DR strategies from backup to active-active

Once Northwind has agreed that the order system needs an RPO of 15 minutes and an RTO of four hours, the next question is how to build a second place it can run. There is a range of designs, from nearly free and slow to very expensive and nearly instant. This lesson explains each one, what you replicate in each, and how to pick the cheapest design that still meets the targets.

### The scale of strategies

Picture the second region as a spare shop. The strategies differ in how much of the spare shop is already built and open.

**Backup and restore** keeps nothing running in the second region. You store backups there, and after a disaster you build the environment from templates and restore the data into it. It is the cheapest option, because you pay for backup storage only. The RPO is as old as the latest backup copy, often hours, and the RTO is hours to days, because everything has to be built first.

**Pilot light** keeps the data replicated and a minimal core running in the second region, usually the database, the one part that is slow to rebuild. The application servers exist only as images or templates. At failover you start them, point them at the running database and switch traffic. The name comes from the small flame in a gas heater that can ignite the whole burner quickly. The term is used by the AWS Well-Architected Framework.

**Warm standby** goes further. A scaled-down but working copy of the whole environment runs in the second region, receiving real data. At failover you scale it up to full size and switch traffic. Recovery takes minutes to an hour.

**Active-active**, also called multi-site, has both regions serving real users at all times. If one fails, the other absorbs the load. RTO and RPO are close to zero for most disasters. It is the most expensive and hardest to build, because data must stay consistent in two places at once, and the application must be designed for it. Even here, corruption or deletion of data is still recovered from backups, so the recovery point for that kind of disaster is never zero.

| Strategy | Typical RTO | Standing cost | What is already running |
| --- | --- | --- | --- |
| Backup and restore | Hours to days | Lowest | Nothing |
| Pilot light | Tens of minutes to hours | Low | Replicated data, a small core |
| Warm standby | Minutes to an hour | Medium | A scaled-down full copy |
| Active-active | Near zero | Highest | Everything, serving users |

### What you replicate

Three things need to reach the second region. First, **data**: databases and storage, using the replication features from earlier modules, such as Azure SQL failover groups, RDS cross-region read replicas, and geo-redundant or cross-region replicated storage. Second, **servers**: VMs, which lesson 3 covers. Third, **traffic**: DNS or a global load balancer decides where users are sent, such as Azure Traffic Manager, Azure Front Door and Amazon Route 53. Forgetting the third item gives a perfect copy of the shop that nobody can reach.

Replication is usually **asynchronous**: the primary confirms each write to the application first and copies it to the second region a moment later. That keeps the application fast over long distances, and it means a little data can be lost in a sudden failure. The delay in practice decides your real RPO. Geo-redundant storage in Azure, for instance, copies data to the second region asynchronously, so a failure in the primary region can lose recent writes. Azure Storage offers an option called geo priority replication that keeps the RPO for block blobs at 15 minutes or less, so check the current service details before you rely on any figure.

### Choosing the cheapest strategy that fits

Work from the targets. Northwind's order system needs a four-hour RTO and a 15-minute RPO. Backup and restore is too slow, since rebuilding servers and restoring a database takes longer than that and backups are not fresh enough. Active-active is more than needed. Pilot light or warm standby fits: the database is replicated continuously, and the rest can be started or scaled within hours. Whichever you pick, the standing cost has three parts: the second site itself, the replication traffic and storage, and the people and practice to keep it working. Use the pricing calculators from module 8 to estimate the first two.

### Keep the second site honest

A DR site decays quietly. If production gets a new setting, a patched server or a new firewall rule and the DR copy does not, failover brings up something that does not match. Include the DR environment in patching and change control, and manage both from the same templates where you can. Do this review after every release and every infrastructure change, not only once a year, since drift is far cheaper to correct the week it appears. A second availability zone does not count as DR: zones protect against the loss of one data centre, and a regional event takes them all.

The difference between pilot light and warm standby is worth stating plainly, because the names blur. In a pilot light, the second region cannot serve a single user until you start something, so the RTO includes the time to boot and configure servers. In a warm standby the application is already answering, perhaps on one small server instead of ten, so failover is mostly a matter of adding capacity and moving traffic. If the four-hour RTO leaves time for starting servers, the cheaper pilot light wins. If it does not, pay for warm standby.

### In practice

- Match each system's targets to a strategy, and write down why the others were rejected.
- Check that each data store has a replication feature whose delay fits the RPO, and record the feature's documented limits.
- Estimate the monthly standing cost of the chosen strategy and show it next to the business impact figure from lesson 1, so the owner can see what the target costs and what it saves.

### Common mistakes

- Buying active-active for a system that could wait four hours.
- Replicating the data but not the identity, secrets or network configuration the application needs.
- Assuming a second availability zone is DR.
- Leaving the DR site out of patching and change control, so it no longer matches production.

### Key ideas

- Strategies run from backup and restore, through pilot light and warm standby, to active-active, with cost and speed rising together.
- Choose the cheapest strategy that meets the agreed RPO and RTO.
- Replicate data, servers and the way traffic reaches them.
- Asynchronous replication is fast but can lose recent data, and that gap is the real RPO.
- The DR site must be kept up to date like production.

### Key terms

- **Pilot light**: a minimal always-on core in the DR region.
- **Warm standby**: a scaled-down running copy of production in the DR region.
- **Active-active**: several regions serving traffic at the same time.
- **Asynchronous replication**: copying data after the write is acknowledged, so a little data can be lost.

## Lesson 3: Replicating VMs to another region

Databases have their own replication features, but Northwind's application servers are ordinary VMs, and the disks of a VM have no replication of their own. A replication service closes that gap. It keeps a copy of the VM's disks in the second region and, at failover, starts new VMs from that copy. This lesson explains how Azure Site Recovery works, what its recovery points mean, how AWS Elastic Disaster Recovery differs, and what to prepare.

### How Azure Site Recovery replicates a VM

**Azure Site Recovery** (ASR) replicates Azure VMs to another Azure region, and on-premises servers to Azure. When you turn replication on, a mobility service on the VM sends every disk change to storage in the target region. The copy VM does not exist yet and is not running. That is why the cost is modest: you pay mainly for the replicated storage and the service itself, not for a second set of running VMs.

Three supporting pieces are needed. A **Recovery Services vault** in the target region stores the replication settings and recovery points. A target resource group and a target virtual network are where the VMs will appear. By default Site Recovery creates new ones in the target region with the suffix `asr`, and you can choose your own, so plan their address ranges to match what the application expects. A **cache storage account** in the source region holds changes briefly before they are sent on.

### Recovery points and what they mean

Replication is not a single mirror. ASR creates **recovery points**, which are stored states of the VM you can start from, kept for the retention period set in the replication policy (the default is one day, or 24 hours).

There are two kinds. A **crash-consistent** point is what the disk would hold if the VM lost power at that instant. ASR creates one every five minutes and you cannot change that. Most applications recover well from them. An **app-consistent** point is taken through the operating system's snapshot service, which asks applications to finish what they are doing, so it also captures memory and transactions in progress. Databases prefer these. By default they are off, and you enable them by setting a frequency in the policy, which must be shorter than the retention period.

The age of the recovery point you start from is your real RPO. With crash-consistent points five minutes apart, Northwind's 15-minute RPO is achievable, provided replication is healthy.

### What happens when you turn replication on

Turning on replication starts with an **initial replication**: ASR copies the full contents of every disk to the target region, which can take hours for large disks, and during this time there is no usable recovery point. Once the copy catches up, only changes flow, and recovery points start to appear. The VM must be able to reach Microsoft's service addresses over the network, which in practice means allowing outbound access to them in the network security groups using the provided service tags. If a firewall blocks that traffic, the replication health turns red and the copy ages without any visible sign on the VM itself.

### Recovery plans

Servers rarely start in any order. The order system's database must be running before the application servers connect to it, and the web servers come last. Like the replication itself, it is just configuration stored in the vault, so it can be built and tested long before any disaster. A **recovery plan** groups machines into ordered stages, and between stages it can pause for a manual step or run a script, such as updating a setting. Building the plan in advance turns a stressful sequence into a repeatable one.

### The AWS equivalent

**AWS Elastic Disaster Recovery** (DRS) uses a different method. You install an agent on each source server, and it replicates block by block to a **staging area** in the target region: a subnet with low-cost storage and small replication servers. At failover, DRS launches full-size recovery instances from the replicated data. Because the staging area uses small servers and inexpensive disks, the standing cost is low, and you pay for the full-size recovery servers only when you launch them for a test or a real failover. As with ASR, the target network, security groups and IAM roles must exist beforehand, and DRS uses launch settings per server to control instance type and subnet. AWS says you can launch recovery instances within minutes, from the most recent server state or from an earlier point in time. AWS describes DRS as a pilot light design, and it protects servers, including servers hosted on EC2, but not managed databases such as RDS.

### Check the limits before you promise

Both services have a support matrix: operating systems, disk sizes, and how much data a server can change per second before replication falls behind. A server that writes heavily may never catch up, and then the real RPO grows. Disk throughput is the usual surprise. A database server that writes 40 MB a second needs enough bandwidth and target storage to keep up, or the backlog grows and every minute adds to the age of the newest recovery point. Read the matrix for each important server before putting a number in the plan, and watch replication health afterwards.

### In practice

- Turn on replication in the portal: open the VM, choose **Disaster recovery**, select the target region, review the target settings and start replication. List the vaults in a resource group:

```bash
az resource list --resource-group rg-dr --resource-type Microsoft.RecoveryServices/vaults --output table
```

- Check the replication health and the **latest recovery point** in the vault regularly. A VM with critical replication health will not meet the RPO, so treat it as an incident.
- Document the target network, public IP addresses, DNS names and the order in which servers start, so the recovery plan is repeatable.

### Common mistakes

- Replicating servers but not the network, DNS or identity services they need.
- Ignoring replication health warnings until the day of the failover.
- Using a target network with addresses that clash with the source or on-premises ranges.
- Forgetting that new or resized disks may need protection settings updated.

### Key ideas

- ASR copies disk changes to the target region continuously and does not run the copy VM until failover.
- A vault, a target network and a cache storage account are needed. Plan the target addresses.
- Crash-consistent points come every five minutes. App-consistent points are optional, on a schedule you set. Retention defaults to one day.
- A recovery plan orders the start-up of machines.
- AWS DRS replicates into a low-cost staging area and launches recovery instances at failover.

### Key terms

- **Azure Site Recovery (ASR)**: the Azure service that replicates VMs to another region.
- **Recovery Services vault**: the Azure container that holds replication settings and recovery points.
- **Recovery point**: a stored state of a replicated machine that you can start from.
- **Crash-consistent / app-consistent**: a point that matches a power loss, or one that includes applications' in-flight work.
- **Recovery plan**: an ordered set of machines and steps to start at failover.
- **Staging area**: low-cost storage and servers that receive replicated data in AWS DRS.

## Lesson 4: Failover and failback

Replication is the preparation, and failover is the moment it is used. At 03:10 the UK South region is degraded and the on-call administrator has to move the order system to UK West. This lesson walks through that move, step by step, then the return trip and the people side of it. Both are planned operations with a written order of steps, not buttons you try for the first time in an emergency.

### What a failover does

A **failover** starts VMs in the target region from a recovery point that you choose. In ASR the options are **Latest**, which processes all data received before starting and so gives the lowest data loss but takes longer, **Latest processed**, which uses the newest point already processed and so starts fastest, **Latest app-consistent**, and **Custom**, a specific earlier point, available when you fail over a single VM without a recovery plan. A custom point is the right choice after ransomware: you pick the last point before the infection, not the newest one. There are also multi-VM options for machines in a replication group. Note that when the source region itself is down, ASR cannot keep processing incoming data, so in a real regional outage you fail over to the latest processed point.

Once the VMs are running, check the application with a known test transaction, then **commit** the failover in ASR. Commit finishes the operation and deletes all the recovery points held by the service, so the option to change the recovery point is gone, and you should check first. Do not cancel a failover that is in progress: replication stops when it starts, and a cancelled job leaves the VM unable to start replicating again.

A **planned failover**, when the source is still healthy, loses no data: the source shuts down first, the latest data is synchronised and then the failover starts. In Azure Site Recovery the dedicated planned failover option is documented for Hyper-V VMs, and for other machines you can tick **Shut down machine before beginning failover** to get a similar result. An **unplanned failover** accepts that data newer than the recovery point is lost, up to your RPO.

### A failover walked through

Follow Northwind's order system. At 03:10 monitoring shows UK South unreachable, and the on-call administrator confirms with the status page and a second person. The incident lead declares a disaster and records the time, because the RTO clock starts there. The administrator opens the recovery plan in the vault and starts a failover, choosing **Latest processed** because the priority is speed and replication has been healthy. ASR starts the database VM first and waits, then the application servers, then the web servers, pausing after the database for a script that checks it accepts connections. About twenty minutes later all machines show as running in UK West.

They then test: sign in, place an order for a test product, check that it appears in the database. Only when that works do they switch traffic and commit. The sequence matters. Checking before switching means no customer meets a broken site, and committing last means you can still choose a different recovery point if the first is bad.

### Switching the traffic

Starting the VMs does not move users. Something must send them to the new site. This is where the global load balancer or DNS comes in. With Azure Front Door, Traffic Manager or an Amazon Route 53 failover record, health checks detect that the primary is unhealthy and answer with the second region's address instead. Follow the diagram: users keep using one name, the health check marks the first region down, and traffic flows to the second.

{{visual:region-failover-front-door}}

AWS's disaster recovery guidance adds that failover triggered automatically by health checks should be used with caution, because a false alarm costs you the same downtime and data loss as a real failure, so many teams start failover by hand but script the steps so that it feels like pressing a button. If you rely on plain DNS records, remember the **TTL** (time to live), which tells other computers how long to keep an answer. A TTL of a day means some users keep going to the dead site for a day. Lower the TTL ahead of time, not during the disaster.

### Re-protecting and failing back

After failover the new site works but has no copy of itself. Another failure there would lose everything. **Re-protect** reverses the replication, so UK West now replicates back to UK South. Do it as soon as the original region is healthy again.

**Failback** is the return trip. When UK South is stable you fail over again, this time from UK West to UK South, and then re-protect in the original direction. Choose a quiet time, because there is a short interruption, and plan it as carefully as the first move. There is no rule that you must fail back at all. Some teams stay in the new region and make it the primary.

### People and communication

Practical details matter more than they seem. Phone numbers must be stored outside the affected systems, because a company directory held in the dead region is no use. A second communication channel, such as a group chat on a separate service or a conference line, is needed when the usual one is down. Customers want a clear, honest status message and a time for the next update more than they want technical detail, so name one person to write them. The best technology still needs decisions. Write down who may declare a disaster, how to reach them without the affected systems, who runs each step, and who tells customers and staff what is happening. Agree this before the incident, because during it nobody has time to invent it.

### In practice

- A failover checklist:

```text
1. Decide and record who declared the disaster, and when.
2. Run the recovery plan in order: database, app servers, web servers.
3. Check the application and a known test transaction.
4. Switch DNS or the traffic manager endpoint to the DR site.
5. Commit, then re-protect in the reverse direction.
6. Tell users. Plan the failback for a quiet time.
```

- Keep this runbook where it can be reached when the main region is down, such as a printed copy or another cloud account.
- For AWS, the equivalent is to launch recovery instances from the DRS console, check them and then change the Route 53 record.

### Common mistakes

- Failing over without a recovery plan and starting machines in the wrong order.
- Forgetting to re-protect, leaving the new site unprotected.
- Keeping the runbook only on the system that has failed.
- Failing back during business hours without a plan.

### Key ideas

- A failover starts VMs from a chosen recovery point: latest, latest processed, latest app-consistent or custom.
- Commit only after checking the application, because it discards the other recovery points.
- Moving users needs a traffic switch, such as Front Door, Traffic Manager or Route 53, and DNS TTLs need to be low.
- Re-protect after failover, then fail back in a quiet window if you want to return.
- Decide beforehand who declares a disaster and who communicates.

### Key terms

- **Failover**: switching the service to the DR site.
- **Failback**: returning the service to the original site.
- **Commit**: confirming a failover and discarding the other recovery points in ASR.
- **Re-protect**: reversing replication after a failover.
- **TTL (time to live)**: how long a DNS answer may be reused before it is looked up again.

## Lesson 5: Testing DR plans

Northwind's DR plan is written, replication is healthy and the runbook is neat. Nobody knows whether it works. Teams that test find the missing step, the expired password, the forgotten firewall rule and the server that starts too early, and they find them on a Saturday with nobody affected. This lesson covers the kinds of test, how to run a safe one, what to measure and how to keep the plan alive.

### Four levels of test

Tests range from light to heavy. A **walkthrough** is the team reading the plan together to spot gaps. A **tabletop exercise** talks through a scenario, such as "UK South is down at 03:00 on a Sunday", with each person saying what they would do and what they would need. Both are cheap, and they find missing owners and unclear steps. A **test failover** actually starts the recovered systems in an isolated network and checks they work. A **full failover** moves real users to the DR site, usually in a planned quiet window, and is the only test that proves the whole chain, including traffic switching.

### How a test failover stays safe

In ASR, a **test failover** starts copies of the VMs in a virtual network you choose in the target region, while replication and production carry on untouched. Use an isolated network, with no route to production, so a test server cannot send real email, process real orders or claim the production server's name. AWS DRS has a similar **drill**. Microsoft recommends choosing a non-production network for the test, so that the IP addresses and network components of your production networks stay free. Afterwards, clean up: in ASR use **Cleanup test failover**, which asks you to record your observations and then deletes the test machines when you select **Testing is complete**. Resources left running cost money and clutter later tests.

### Planning the test

A safe test is planned like a small project. Write down the scope: which systems, which recovery point, which network. Name who takes part and who is on standby for production. Agree in advance what would make you stop and how to undo each step. Tell the people who might notice, such as the service desk and the monitoring team, so a test server that appears in the alerts is not mistaken for a real incident. And decide what counts as success before you start, using the targets from lesson 1, so the result cannot be argued afterwards.

Run the test as if it were real: use the runbook, not the memory of the person who wrote it. If a step cannot be followed by someone who has never done it, that is a finding. Ask someone else on the team to run it for exactly that reason.

### What to measure

A test without measurements proves little. Write down the **actual RTO**: the time from the declared disaster to a working test transaction. Write down the **actual RPO**: the age of the recovery point used. Compare both with the targets from lesson 1. Note also what failed, what took longer than expected, and what a stranger would not have understood in the runbook. If the target is four hours and the test took six, either the design or the target has to change, and the business has to be told which.

### What tests usually find

Most tests uncover the same handful of problems, and knowing them tells you where to look. Expired or missing credentials: a service account password or certificate that was changed in production but not in the DR copy. Name and address clashes: a recovered server that tries to use a production address. Missing dependencies, such as a licence server, a file share or an external service that only allows connections from the production IP address and so refuses the DR site. Steps held only in someone's head, such as "the application needs restarting twice". And simple timing: the restore that took forty minutes in the plan and ninety in practice. Each of these is cheap to fix on a Saturday and costly during a real incident.

### Keeping the plan alive

Test critical systems at least twice a year. For Site Recovery that is also a built-in expectation: it raises a health issue if a VM has no successful test failover, or its latest one is older than 180 days. Test again after any large change such as a new database, a new region or a changed network. Include dependencies and the people who would really be on call. Keep the plan current: owners, contact details, architecture diagrams, and the access needed, including **break-glass accounts** (module 15), emergency administrator accounts kept for outages when the normal sign-in service is not available. Check that those accounts still work and that their credentials are stored somewhere reachable.

Cost belongs in the report. State the standing monthly cost of the DR design, the assumptions behind it and the date you checked prices, so the business can see what the targets buy. Finally, give each finding an owner and a date. A report that nobody acts on leaves the same weakness for the real event.

### In practice

- Plan a test failover of the order system:

```text
Scope:    Order system (SQL database, 2 app VMs, web tier)
When:     Saturday 02:00 to 06:00, test network only
Success:  Test transaction completes; actual RTO under 4 hours;
          recovery point no older than 15 minutes
After:    Delete test resources; write the report; assign fixes
```

- Schedule the next test before you close the report, and put it in the team calendar.
- Make sure the report states the estimated monthly cost of the DR design, with the price assumptions and the date you checked them.

### Common mistakes

- Treating one successful test as proof for years.
- Testing in a way that touches production data or users.
- Leaving test resources running.
- Writing the report but never fixing what it found.

### Key ideas

- Test at four levels: walkthrough, tabletop, test failover and full failover.
- Run test failovers in an isolated network and clean up afterwards.
- Measure the actual RTO and RPO and compare them with the targets.
- Test regularly and after big changes. Keep contacts, diagrams and break-glass access current.
- Report cost, and give every fix an owner and a date.

### Key terms

- **Test failover**: a failover rehearsal in an isolated network.
- **Tabletop exercise**: a discussion-based walkthrough of a disaster scenario.
- **Break-glass account**: an emergency administrator account kept for outages.
- **Actual RTO / RPO**: the times measured in a test.
