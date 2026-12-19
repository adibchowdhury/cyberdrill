# Module 46: Disaster Recovery and Business Continuity

Backups bring data back. Disaster recovery (DR) brings a whole service back, in another place, within a time the business has agreed. This module covers how to turn business impact into recovery targets, the main DR strategies and their costs, how Azure Site Recovery and AWS Elastic Disaster Recovery replicate servers, how failover and failback work, and how to test a plan.

## Lesson 1: RPO, RTO and business impact

Recovery targets come from the business, not from the technology. The administrator's job is to ask the right questions and then build to the answer.

### Key ideas
- **Business continuity** is keeping the organisation working through a disruption. **Disaster recovery** is the IT part: restoring systems and data after a major failure, such as the loss of a region, a bad deployment or ransomware.
- A **business impact analysis (BIA)** lists each system, what stops when it is down, and what that costs per hour in lost sales, missed obligations or damage to reputation.
- **RPO** is the most data you can lose, measured in time before the failure. An RPO of 15 minutes means data older than 15 minutes must survive. **RTO** is the longest you can be down. An RTO of 4 hours means the service must be back in 4 hours.
- A smaller RPO and RTO cost more. Every system does not need the tightest targets, so sort systems into **tiers** (for example critical, important, normal) and give each tier a target.
- Dependencies count. An order system is not recovered if its database, identity service, DNS and network paths are not recovered first.
- Write the targets down and get them agreed. An unwritten target is a surprise during an outage.

### In practice
- Fill in a table like this for each system, with the system owner:

```text
System         Tier        RPO      RTO      Depends on
Order system   Critical    15 min   4 hours  SQL database, Entra ID, DNS
Intranet       Normal      24 h     3 days   File share
```

- Ask: "If this is unavailable for four hours, what happens? For a day?" Write the answers down.
- Check that the current backups (module 45) can meet the RPO. A nightly backup cannot meet a 15-minute RPO.

### Common mistakes
- Setting every system to the tightest target and then not being able to afford it.
- Guessing targets without asking the business.
- Forgetting dependencies such as identity, DNS and network connectivity.
- Confusing RPO and RTO. RPO is about data, RTO is about time to recover.

### Key terms
- **Disaster recovery (DR)**: restoring IT services after a major failure.
- **Business continuity**: keeping the organisation operating during a disruption.
- **Business impact analysis**: a study of what each system's outage costs.
- **Tier**: a group of systems with the same recovery targets.

## Lesson 2: DR strategies from backup to active-active

DR strategies sit on a scale from cheap and slow to expensive and fast. You choose the cheapest one that meets the targets.

### Key ideas
- **Backup and restore**: keep backups in another region and rebuild after a disaster. This is the cheapest option, with an RPO of hours and an RTO of hours to days.
- **Pilot light**: keep the data replicated and a minimal core of the environment (for example the database) running in the second region. At failover you start the rest. The AWS Well-Architected Framework uses this term.
- **Warm standby**: keep a scaled-down but working copy of the whole environment running in the second region. At failover you scale it up. RTO is minutes to an hour.
- **Active-active** (multi-site): both regions serve users at all times. Failure of one is absorbed by the other, with an RTO and RPO close to zero. It is the most expensive and the hardest to build, because data must be consistent in two places.
- What you replicate matters: **data** (databases, storage, with their replication options such as Azure SQL failover groups, RDS cross-region read replicas, geo-redundant or cross-region replicated storage), **servers** (VM replication) and **traffic** (DNS or global load balancing such as Azure Traffic Manager, Azure Front Door and Amazon Route 53).
- Cost has three parts: the standing cost of the second site, replication traffic and storage, and the cost of the people and practice needed to run it.

### In practice
- Match the strategy to the targets. For an RPO of 15 minutes and an RTO of 4 hours, backup and restore is too slow, pilot light or warm standby fits, and active-active is probably more than needed.
- Check that each data store has a replication feature that meets the RPO. Geo-redundant blob storage replicates asynchronously, and replication time is not covered by an SLA, so do not rely on it for a hard 15-minute RPO without checking the current service details.
- Use the pricing calculators (module 8) to estimate the standing cost of each strategy.

### Common mistakes
- Buying active-active for a system that could wait four hours.
- Replicating the data but not the identity, secrets or network configuration the application needs.
- Assuming a second availability zone is DR. A zone protects against a data centre failure, not the loss of a region.
- Leaving the DR site out of patching and change control, so it no longer matches production.

### Key terms
- **Pilot light**: a minimal always-on core in the DR region.
- **Warm standby**: a scaled-down running copy of production in the DR region.
- **Active-active**: several regions serving traffic at the same time.
- **Asynchronous replication**: copying data after the write is acknowledged, so a little data can be lost.

## Lesson 3: Replicating VMs to another region

For servers that you run as VMs, a replication service keeps a ready copy of the disks in another region, and starts VMs from them at failover.

### Key ideas
- **Azure Site Recovery (ASR)** replicates Azure VMs to another Azure region (and on-premises servers to Azure). It copies disk changes continuously into storage in the target region. The target VMs do not run until failover, so you pay mainly for storage and the replication service, not for compute.
- ASR creates **recovery points**: **crash-consistent** points about every 5 minutes, and **app-consistent** points on a schedule you set (the default Azure-to-Azure policy takes one every 4 hours). The RPO is how old the recovery point you choose is. The default retention is 24 hours.
- ASR needs a **Recovery Services vault** in the target region, a target resource group and virtual network, and cache storage in the source region. Plan the target network, with address ranges that match what the application expects.
- A **recovery plan** groups machines and orders them: for example the database first, then the application servers, then the web servers, with manual steps or scripts in between.
- **AWS Elastic Disaster Recovery (DRS)** installs an agent on each source server, replicates block by block to a low-cost **staging area** in the target region and launches recovery instances from it at failover. It can reach an RPO of seconds and an RTO of minutes.
- Replication has limits: supported operating systems, disk sizes and change rates. Check the support matrix before you promise a target.

### In practice
- Replicate a VM with the portal wizard: open the VM, choose **Disaster recovery**, select the target region, review the target settings and start replication. Then check the status:

```bash
az resource list --resource-group rg-dr --resource-type Microsoft.RecoveryServices/vaults --output table
```

- Check the replication health and the **latest recovery point** in the vault regularly. A VM showing "critical" replication health will not meet the RPO.
- Document the target network, public IP addresses, DNS names and the order in which servers start, so the recovery plan is repeatable.

### Common mistakes
- Replicating servers but not the network, DNS or identity services they need.
- Ignoring replication health warnings until the day of the failover.
- Using a target network with addresses that clash with the source or on-premises ranges.
- Forgetting that new or resized disks may need protection settings updated.

### Key terms
- **Azure Site Recovery (ASR)**: the Azure service that replicates VMs to another region.
- **Recovery point**: a stored state of a replicated machine that you can start from.
- **Recovery plan**: an ordered set of machines and steps to start at failover.
- **Staging area**: low-cost storage and servers that receive replicated data in AWS DRS.

## Lesson 4: Failover and failback

Failover moves the service to the DR site. Failback moves it home again. Both are planned operations with steps, not buttons you try for the first time in an emergency.

### Key ideas
- A **failover** starts VMs in the target region from a chosen recovery point. In ASR you pick the **latest** point (lowest data loss), the **latest processed** point (faster) or a specific earlier one, for example the last point before ransomware.
- After failover you **commit** the choice (ASR) so older points are deleted, then check the application, point DNS or the global load balancer at the new site, and tell users.
- **Planned failover** (the source is still healthy) can shut the source down cleanly and lose no data. **Unplanned failover** accepts some data loss, up to the RPO.
- Failover alone does not protect you any more. The new site has no copy. **Re-protect** reverses replication so the DR region is now replicated back to the original region.
- **Failback** is the return trip: fail over again from the new site to the original region, then re-protect in the usual direction. Do it when the original region is healthy and at a quiet time.
- Traffic switching is part of the plan. Lower **DNS TTLs** ahead of time, and use Azure Traffic Manager, Azure Front Door or Route 53 health checks and failover routing to move users.
- Do not forget the people: who may declare a disaster, how to reach them without the affected systems, and who communicates with users.

{{visual:region-failover-front-door}}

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

### Key terms
- **Failover**: switching the service to the DR site.
- **Failback**: returning the service to the original site.
- **Commit**: confirming a failover and discarding the other recovery points in ASR.
- **Re-protect**: reversing replication after a failover.

## Lesson 5: Testing DR plans

A DR plan that has never been run is a guess. Testing finds the missing step before a real disaster does.

### Key ideas
- A **test failover** (ASR) starts copies of the VMs in an **isolated network** while replication and production carry on, so no one is affected. AWS DRS has a similar **drill**. Delete the test resources afterwards.
- Levels of test, from light to heavy: a **walkthrough** (read the plan with the team), a **tabletop exercise** (talk through a scenario), a **test failover** in isolation, and a **full failover** with real users, usually planned in a quiet window.
- Record results against the targets. How long did it really take (actual RTO)? How old was the recovery point (actual RPO)? What failed?
- Test regularly, such as twice a year for critical systems, and after big changes. Include the dependencies and the people on call.
- Keep the plan current: owners, contact details, architecture diagrams, access (including break-glass accounts, module 15) and the runbook.
- Cost matters. Estimate the standing cost of the DR site and the test cost, and show the business what the target buys.
- Review every test and assign each fix to an owner with a date.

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

### Key terms
- **Test failover**: a failover rehearsal in an isolated network.
- **Tabletop exercise**: a discussion-based walkthrough of a disaster scenario.
- **Break-glass account**: an emergency administrator account kept for outages.
- **Actual RTO / RPO**: the times measured in a test.
