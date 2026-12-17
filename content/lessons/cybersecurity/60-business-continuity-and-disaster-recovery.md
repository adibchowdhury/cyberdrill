# Module 60: Business Continuity and Disaster Recovery

Security is not only about keeping attackers out. It is also about keeping the business running when something goes wrong: a ransomware attack, a failed storage array, a flooded server room or a cloud region outage. This module covers the difference between business continuity and disaster recovery, how to work out what matters most with a business impact analysis, the main recovery strategies, how to write a recovery plan someone else can follow at 3 a.m., and how to test it. It builds on backups (module 54) and the incident response lifecycle (modules 55 and 56). Examples use invented company names.

## Lesson 1: Business continuity versus disaster recovery

The two terms are often mixed up. They answer different questions, and a security team needs both.

### Key ideas
- **Business continuity (BC)** is keeping critical business functions running during and after a disruption. A business continuity plan (BCP) covers people, premises, suppliers, communication and workarounds, not only IT.
- **Disaster recovery (DR)** is the part of continuity that restores IT systems, data and infrastructure after a disruption. A DR plan is usually a technical document owned by IT and security.
- Think of it this way: the BCP says how the sales team takes orders on paper while the order system is down. The DR plan says how the order system comes back.
- Disruptions are not only attacks. Hardware failure, human error, power loss, fire, flood, a supplier failure and a cloud provider outage all count. Ransomware (module 59) is simply the one that most often triggers a full recovery.
- **Resilience** is the wider goal: designing systems so they keep working through failures, or recover quickly. Availability is the "A" in the CIA triad (module 1).
- Frameworks give structure. **ISO 22301** is the international standard for business continuity management systems, and **NIST SP 800-34** is NIST's contingency planning guide for information systems. Neither is needed to start; both are useful references.

### In practice
- For any system you are asked about, write two sentences: "If this is down, the business does X" (continuity) and "We bring it back by doing Y" (recovery).
- Find out who owns each plan. If nobody owns it, it is out of date.

### Common mistakes
- Treating a DR plan as the whole BCP. Restoring a server does not help if staff have no way to work meanwhile.
- Writing plans that assume the people, laptops and documentation they need are still available. A plan stored only on the failed file server is useless.
- Treating backups as a plan. A backup is one ingredient (module 54).

### Key terms
- **Business continuity plan (BCP)**: how critical business functions carry on during a disruption.
- **Disaster recovery (DR) plan**: how IT systems and data are restored.
- **Resilience**: the ability to withstand and recover from disruption.
- **Contingency planning**: preparing responses for events that disrupt normal operations.

## Lesson 2: Business impact analysis

You cannot protect and recover everything equally. A business impact analysis (BIA) decides what comes first.

### Key ideas
- A **BIA** identifies the business processes that matter, the systems and people they depend on, and what the business loses for each hour or day they are unavailable. Losses can be money, legal or regulatory penalties, safety, reputation and customer trust.
- Two numbers drive recovery design:
  - **Recovery time objective (RTO)**: how long the system can be down before the impact is unacceptable. It is a target for how fast you restore service.
  - **Recovery point objective (RPO)**: how much data loss, measured as time, is acceptable. An RPO of 1 hour means you can lose at most the last hour of data, so you need a backup or replica at least that often.
- The **maximum tolerable downtime** (MTD, also called maximum allowable outage) is the longest the business can survive without the process at all. The RTO must be shorter than the MTD, with room left for checking and restarting the process.
- Dependencies matter. The order system may need a database, an identity service (module 47), DNS, a payment provider and a network link. The order system's RTO cannot be better than that of its weakest dependency.
- Interview the people who run the process, not only IT. Finance knows the cost of an hour offline; IT knows how long a restore takes. The gap between the two is the risk (module 63).
- Rank systems into tiers, for example tier 1 (restore within hours), tier 2 (within a day) and tier 3 (within a week). Restore order follows the tiers.

### In practice
- A simple BIA table has one row per process: process, owner, systems it uses, impact after 1 hour / 1 day / 1 week, MTD, RTO, RPO.
- Example for an invented company: Northwind Retail's order system. Impact after 1 hour is delayed orders; after 1 day it is lost sales and customer complaints; after 1 week it is contract penalties. The owner sets an MTD of 2 days, an RTO of 8 hours and an RPO of 15 minutes.
- Check a target against reality. An RPO of 15 minutes with nightly backups is a gap, not a plan.

### Common mistakes
- Letting IT guess the impact instead of asking the business owner.
- Giving every system the top tier. If everything is critical, nothing is prioritised.
- Mixing up RTO and RPO. RTO is time to restore service; RPO is how much data you can lose.
- Forgetting dependencies such as DNS, identity and licensing.

### Key terms
- **Business impact analysis (BIA)**: an assessment of what a disruption costs the business, process by process.
- **RTO**: recovery time objective, the target time to restore service.
- **RPO**: recovery point objective, the acceptable amount of data loss measured in time.
- **MTD**: maximum tolerable downtime.
- **Dependency**: a system or service another system needs in order to work.

## Lesson 3: Recovery strategies and sites

Once targets are set, you choose how to meet them. Faster recovery costs more, so the strategy matches the tier.

### Key ideas
- **Backup and restore** is the cheapest option and the slowest. Data is copied regularly and rebuilt on new hardware or in the cloud after a failure. Following the **3-2-1 rule** helps: three copies, on two different media, with one offsite. Add an offline or immutable copy so ransomware cannot encrypt or delete your backups (module 54).
- **Recovery sites** are places to run systems when the primary site is lost:
  - A **cold site** is space with power and network but little or no equipment. It is cheap and takes days or weeks to bring up.
  - A **warm site** has hardware and connectivity ready, with data restored from recent backups or replication. It takes hours to a day or two.
  - A **hot site** is a fully equipped duplicate that runs or can take over within minutes, using continuous replication. It is the most expensive.
- **Cloud DR** replaces dedicated sites with cloud resources. Some teams keep a small "pilot light" environment running and scale it up in a disaster; others recreate infrastructure from code on demand. Cloud regions and availability zones give separate failure domains (module 51).
- **Failover** is switching service to a standby system; **failback** is returning to the primary once it is repaired. **High availability** (clusters, load balancing, redundant power and links) reduces the chance of an outage in the first place, but it does not replace DR: a cluster replicates mistakes and ransomware too.
- Replication copies changes quickly, so it gives a low RPO but also copies corruption and deletion. Point-in-time backups protect you from that. Most designs use both.
- Cost against recovery speed is the central trade-off. A tier 1 system might use a hot standby; a tier 3 system might use backup and restore.

### In practice
- Match tiers to strategies in a table: tier 1 hot or warm with replication; tier 2 warm or pilot light; tier 3 backup and restore.
- Confirm the strategy can meet the RTO. If restoring 2 TB from a backup takes 14 hours and the RTO is 8, the strategy fails on paper before any disaster.

```bash
# Example: see how much data a restore must move, and time a small test restore
du -sh /srv/orders-db-backup
time cp /srv/orders-db-backup/sample.dump /tmp/restore-test/
```

### Common mistakes
- Putting the standby in the same building, power feed or cloud availability zone as the primary.
- Assuming replication equals backup.
- Buying a hot site for a system whose business owner would accept a day of downtime.
- Forgetting licences, network addressing and firewall rules at the recovery site.

### Key terms
- **Cold, warm and hot site**: recovery locations ranging from empty space to a ready duplicate.
- **Failover / failback**: moving service to a standby, and moving it back.
- **High availability**: designing to avoid single points of failure.
- **Replication**: continuously copying data to another system or site.
- **3-2-1 rule**: three copies, two media types, one offsite.

## Lesson 4: Writing a recovery plan

A recovery plan is only useful if a tired person who did not write it can follow it under pressure.

### Key ideas
- A good plan is short, specific and stored where it can be found when systems are down: printed copies, an offline copy and a copy outside your own network.
- Typical sections:
  - **Purpose and scope**: which system, which scenarios.
  - **Targets**: the RTO, RPO and tier from the BIA.
  - **Roles and contacts**: who declares a disaster, who leads recovery, who talks to the business, with phone numbers that do not depend on the failed systems.
  - **Activation criteria**: what triggers the plan, and who decides.
  - **Recovery steps in order**: including dependencies first (network, identity, DNS, storage), then the system, then data, then testing.
  - **Verification**: how you prove the system is working and the data is correct before users return.
  - **Communication**: updates to staff, customers and, if needed, regulators (module 64).
  - **Return to normal**: failback and a review afterwards (module 62).
- Write steps as numbered, testable actions with the exact command, console path or runbook link. Include where the credentials come from, such as a break-glass account in a vault (module 48), without writing secrets in the document.
- The plan links to the incident response plan. In a ransomware case, you contain and investigate first (modules 56 and 59), then recover onto clean systems. Restoring before the intruder is removed can reinfect the environment.
- Version the document, record the date of the last test, and review it at least yearly and after any major change.

### In practice
- A step might read like this: "4. Restore the orders database to host db-recovery-01 from the most recent clean backup. Record the backup timestamp. Expected result: restore completes, row counts match the check query in Appendix B."
- Add a one-page quick-start at the front: the first five things to do in the first hour.

```bash
# Example verification step: confirm the restored database answers and note the newest order
psql -h db-recovery-01.example.internal -U recovery_check -d orders \
  -c "SELECT count(*), max(created_at) FROM orders;"
```

### Common mistakes
- Writing in general terms ("restore the server") with no commands, locations or owners.
- Keeping the only copy on the system being recovered.
- Leaving out verification, so users return to a system with missing data.
- Restoring a compromised system from a backup taken after the intrusion began.

### Key terms
- **Runbook**: step-by-step operating instructions for a task.
- **Activation criteria**: the conditions that start the plan.
- **Break-glass account**: an emergency privileged account held securely for use when normal access is unavailable.
- **Verification**: checks that prove a recovered system is correct.

## Lesson 5: Testing with exercises

An untested plan is a guess. Testing finds the gaps while the cost of finding them is low.

### Key ideas
- Test types run from light to heavy:
  - **Read-through or checklist review**: owners read the plan and check contacts and details are current.
  - **Tabletop exercise**: a facilitator talks the team through a scenario and they discuss what they would do, with no systems touched (module 62).
  - **Walkthrough or simulation**: team members perform steps in a test environment or against a realistic scenario.
  - **Restore test**: actually restore a backup to a separate system and check the data. This is the only way to know backups work.
  - **Failover test**: switch service to the standby, ideally in a planned window, then fail back.
  - **Full interruption**: take the primary down for real. It is the most realistic and the riskiest, and only mature teams do it.
- Each test should have an objective, a scope, a safe way to stop, and a record of the actual recovery time and data loss compared with the RTO and RPO.
- Findings go on an improvement list with an owner and a due date. A common finding: the restore took twice as long as planned, or a key password was only in the head of someone on holiday.
- Test after significant changes, such as a new system version, a move to the cloud or a staff change in key roles.
- Record results for audits. Frameworks and customer contracts often ask for evidence that DR plans are tested (module 64).

### In practice
- Schedule a small restore test every month and a larger exercise at least once a year. Measure the real time, for example:

```powershell
# Windows: time a restore of a test folder from backup (run only on systems you manage)
Measure-Command { Copy-Item -Path "\\backup01\orders\sample" -Destination "D:\restore-test" -Recurse }
```

- Write one line per test: date, scenario, result against RTO and RPO, three things to fix.

### Common mistakes
- Testing only the easy part, such as checking that backup jobs show "success".
- Running an exercise that is announced so far ahead that nobody learns anything about real readiness.
- Recording findings and never fixing them.
- Testing in production without approval, a rollback and a stop condition.

### Key terms
- **Tabletop exercise**: a discussion-based rehearsal of a scenario.
- **Restore test**: recovering data from backup to verify it works.
- **Failover test**: a check that standby systems can take over.
- **Improvement list**: tracked actions from tests and incidents.
