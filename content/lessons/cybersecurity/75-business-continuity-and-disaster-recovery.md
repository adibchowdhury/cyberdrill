# Module 75: Business Continuity and Disaster Recovery

Security is not only about keeping attackers out. It is also about keeping the business running when something goes wrong: a ransomware attack, a failed storage array, a flooded server room or a cloud region outage. This module covers the difference between business continuity and disaster recovery, how to work out what matters most with a business impact analysis, the main recovery strategies, how to write a recovery plan someone else can follow at 3 a.m., and how to test it. It builds on backups (module 65) and the incident response lifecycle (modules 66 and 67). Examples use invented company names.

## Lesson 1: Business continuity versus disaster recovery

Imagine Northwind Retail, an invented online shop, loses its order system on a Monday morning because a storage array fails. Customers cannot buy, the warehouse cannot see what to pack, and the phones start ringing. Two different problems exist at once. The first is how the company keeps trading while the system is down. The second is how the system gets repaired and brought back. These are different jobs with different owners, and people often use one word for both. This lesson separates them, so that by the end you can say which plan answers which question and why a security team needs both.

### Two plans, two questions

**Business continuity (BC)** is keeping the critical functions of the business running during and after a disruption. Its plan, the **business continuity plan (BCP)**, is written around people, premises, suppliers, communication and workarounds. It does not start from computers at all. It starts from what the business must still do: take orders, pay staff, answer customers, ship goods.

**Disaster recovery (DR)** is the part of continuity that restores IT systems, data and infrastructure after a disruption. A **DR plan** is usually a technical document owned by IT and security. It starts from the computers and asks how each one comes back.

For Northwind, the BCP says that sales staff take orders on a paper form and a shared spreadsheet while the order system is down, that the warehouse manager prints the day's pick list before the outage can reach it, and that a named person updates customers by email. The DR plan says how a new storage volume is created, how the database is restored onto it, and how the application is checked before staff use it again. If you only have the second plan, the business still stops while IT works. If you only have the first, the workaround runs for as long as the repair does, which may be days.

### What counts as a disruption

It is natural to think of attacks, but most disruptions are not attacks. Hardware fails. People delete the wrong thing. Power is lost, a pipe bursts, a fire alarm triggers the sprinklers, a supplier goes bankrupt, or a cloud provider has an outage in the region where your systems run. Ransomware, which module 73 covered, is simply the disruption that most often leads to a full recovery, because it can destroy many systems at once and attacks the backups too. A plan that covers "everything the business depends on is unavailable" covers all of these, and that is how to write it.

### Why both plans are needed together

It helps to see the timeline. At minute zero the system fails. From then until the system returns, the business lives on its continuity arrangements. The DR plan races to shorten that window, and the continuity plan decides how painful the window is. Shortening the recovery from two days to two hours is expensive, so a cheaper workaround that makes two days bearable is sometimes the better investment. Planning both together lets the business choose the cheapest combination that stays inside what it can tolerate, which the next lesson measures.

### Resilience and the other end of the triangle

**Resilience** is the wider goal that these plans serve: designing systems and processes so that they keep working through failures, or recover quickly. You met availability as the "A" in the CIA triad in module 1. Continuity and recovery are how an organisation protects that availability when prevention has failed. Prevention reduces how often something goes wrong. Recovery limits how bad it is when it does. A mature organisation invests in both, because no amount of prevention brings the chance of failure to zero.

### Frameworks you will hear about

Two references give structure. **ISO 22301** is the international standard for business continuity management systems, and organisations can be certified against it. **NIST SP 800-34** is NIST's guide to contingency planning for information systems and describes a step-by-step approach that starts with the business impact analysis covered in the next lesson. You do not need either to start. A page that says who does what, in what order, with phone numbers that still work when email is down, is a real plan, and it is better than a long document nobody has read.

### Who owns the plan

A plan without an owner decays. Phone numbers change, systems are replaced, and people leave. Name a person for the business continuity plan, a person for each DR plan, and a date for the next review. If you ask who owns the recovery of a system and nobody can answer, you have already found your first finding.

Ownership also means authority. The owner should be able to ask other teams for time to test, to approve spending on a standby system, and to say which system comes back first when two compete. Plans owned by someone with no such authority tend to become documents that describe good intentions. A senior sponsor who reads the results of each test and asks about the open actions keeps the work moving, and gives the people doing the work a reason to treat it as real.

### In practice

- For any system you are asked about, write two sentences: "If this is down, the business does X" (continuity) and "We bring it back by doing Y" (recovery).
- Find out who owns each plan. If nobody owns it, it is out of date.
- Ask where the plan is stored. If the answer is "on the file server", ask how someone reads it when the file server is the thing that failed.

### Common mistakes

- Treating a DR plan as the whole BCP. Restoring a server does not help if staff have no way to work meanwhile.
- Writing plans that assume the people, laptops and documentation they need are still available. A plan stored only on the failed file server is useless.
- Treating backups as a plan. A backup is one ingredient (module 65).

### Key ideas

- Business continuity keeps critical functions running during a disruption, and covers people, premises, suppliers, communication and workarounds.
- Disaster recovery restores IT systems and data, and is a part of continuity.
- Disruptions include failures, mistakes, power and supplier loss and cloud outages as well as attacks. Ransomware is the one that most often triggers a full recovery.
- Resilience is the wider goal, and protects availability.
- ISO 22301 and NIST SP 800-34 are useful references. Every plan needs an owner and a review date.

### Key terms

- **Business continuity plan (BCP)**: how critical business functions carry on during a disruption.
- **Disaster recovery (DR) plan**: how IT systems and data are restored.
- **Resilience**: the ability to withstand and recover from disruption.
- **Contingency planning**: preparing responses for events that disrupt normal operations.

## Lesson 2: Business impact analysis

Northwind has forty systems: the order system, the website, email, payroll, a staff wiki, a printer server and many more. After a major outage, the technical team can only rebuild a few at a time. Which comes first? If they guess, they may spend the morning restoring the wiki while customers cannot pay. A **business impact analysis (BIA)** replaces the guess with an answer worked out beforehand. This lesson explains what a BIA records, the two numbers it produces that drive every recovery decision, and how dependencies change the answer.

### What a BIA is

A BIA identifies the business processes that matter, the systems and people each one depends on, and what the business loses for each hour or day that the process is unavailable. The losses are not only money. They also include legal or regulatory penalties, safety, reputation and customer trust. A hospital's patient records system has a very different tolerance for downtime than a company's internal newsletter, and that difference is exactly what the BIA captures.

The most important thing to understand is who provides the answers. IT knows how long a restore takes, but it does not know what an hour of downtime costs. Finance, sales and operations do. So the BIA is built by interviewing the people who run each process, as well as the people who run the systems. The gap between what the business can tolerate and what IT can deliver is a risk, which module 78 deals with.

### The two numbers that drive recovery

Two measurements come out of the BIA, and they are easy to confuse.

The **recovery time objective (RTO)** is how long a system can be down before the impact becomes unacceptable. It is a target for how fast you restore service. An RTO of 8 hours means that service should be back within 8 hours of the failure.

The **recovery point objective (RPO)** is how much data loss, measured as time, the business can accept. It looks backwards from the failure. An RPO of 1 hour means you can lose at most the last hour of data, so you need a backup or a replica made at least every hour. If the failure happens at 11:30 and the last copy is from 11:00, you lose 30 minutes of data and meet the target. If the last copy is from the previous night, you do not.

A simple way to keep them apart: RTO is about the clock after the failure, and RPO is about the data before it.

### The longest the business can survive

There is a third number. The **maximum tolerable downtime (MTD)** is the total outage the owner of the process is willing to accept, counting every kind of impact. Beyond it the damage is considered unacceptable and may be permanent. (An older edition of NIST SP 800-34 called this the maximum allowable outage.) The RTO must be shorter than the MTD, with room left over for checking the system and restarting the work that was held up. If the MTD is two days, an RTO of two days leaves no margin, and a target of eight hours is safer.

### Dependencies hide the real answer

A system rarely stands alone. The order system may need a database, an identity service so staff can sign in (module 55), DNS to find its servers, a payment provider and a network link to the warehouse. The system's real recovery time cannot be better than that of its weakest dependency. If the identity service takes a day to restore, an order system with an RTO of 8 hours will be running but nobody will be able to sign in. A BIA therefore lists dependencies for every process, and the restore order follows them: network, identity and DNS first, then the systems that rely on them.

### Working through one example

Take Northwind's order system. The sales director says that an hour offline delays orders but customers return, a day offline loses real sales, and a week offline breaches a contract with the largest retailer and invites penalties. So the MTD is two days. The database administrator says that a restore from the nightly backup takes about six hours, but the last backup may be up to 24 hours old. The director cannot accept losing a day of orders, so the RPO is 15 minutes, and that means nightly backups are not enough: the system needs frequent log backups or replication. Without the BIA, nobody would have noticed that the nightly backup job, which looks fine in the monitoring, does not meet the business need at all.

### Putting systems into tiers

With the numbers in hand, rank the systems into **tiers**. For example, tier 1 might be restored within hours, tier 2 within a day and tier 3 within a week. The tiers decide the order of recovery and, as the next lesson shows, how much money is spent on each system. The discipline to resist is putting everything in tier 1. If every system is critical, nothing is prioritised, and the budget runs out before the important ones are protected.

### In practice

- A simple BIA table has one row per process: process, owner, systems it uses, impact after 1 hour / 1 day / 1 week, MTD, RTO, RPO.
- Example for an invented company: Northwind Retail's order system. Impact after 1 hour is delayed orders; after 1 day it is lost sales and customer complaints; after 1 week it is contract penalties. The owner sets an MTD of 2 days, an RTO of 8 hours and an RPO of 15 minutes.
- Check a target against reality. An RPO of 15 minutes with nightly backups is a gap, not a plan.

### Common mistakes

- Letting IT guess the impact instead of asking the business owner.
- Giving every system the top tier. If everything is critical, nothing is prioritised.
- Mixing up RTO and RPO. RTO is time to restore service; RPO is how much data you can lose.
- Forgetting dependencies such as DNS, identity and licensing.

### Key ideas

- A BIA records which processes matter, what they depend on and what each hour of downtime costs.
- The business owner supplies the impact, and IT supplies the technical reality.
- RTO is the target time to restore service. RPO is the acceptable data loss measured in time. MTD is the longest the business can survive, and the RTO must be shorter.
- A system's recovery cannot be better than its weakest dependency.
- Tiers set the restore order.

### Key terms

- **Business impact analysis (BIA)**: an assessment of what a disruption costs the business, process by process.
- **RTO**: recovery time objective, the target time to restore service.
- **RPO**: recovery point objective, the acceptable amount of data loss measured in time.
- **MTD**: maximum tolerable downtime.
- **Dependency**: a system or service another system needs in order to work.

## Lesson 3: Recovery strategies and sites

Northwind's BIA says the order system needs an RTO of 8 hours and an RPO of 15 minutes, while the staff wiki can be down for a week. A good strategy gives each what it needs without paying for more. Faster recovery costs more, so the choice of strategy follows the tier. This lesson walks through the main options in order of cost and speed, and explains the traps that make a plan fail on the day.

### Backup and restore

The cheapest approach is also the slowest: copy the data regularly, and after a failure rebuild the system on new hardware or in the cloud and restore the data onto it. It suits tier 3 systems. A common guide is the **3-2-1 rule**: keep three copies of the data, on two different kinds of media, with one copy offsite. To defend against ransomware, which deliberately looks for backups to destroy, add a copy that is offline or immutable, meaning it cannot be changed or deleted for a set period. Module 65 covered backups in detail.

### Recovery sites

When the building or data centre itself is lost, you need somewhere else to run. Recovery sites come in three grades.

A **cold site** is space with power and network connections but little or no equipment. It is cheap, and it takes a long time to fit out and restore, often days or weeks. A **warm site** has hardware and connectivity ready, with data restored from recent backups or replication, so it takes much less time than a cold site. NIST SP 800-34 rates the setup time of a cold site as long, a warm site as medium and a hot site as short, without fixing hours; the figures you plan with come from your own testing. A **hot site** is a fully equipped duplicate that is running, or can take over, very quickly, kept current by continuous replication. It is the most expensive, because you pay for a second environment that normally sits waiting.

### Cloud disaster recovery

The cloud changes the economics, because you can rent a recovery environment instead of owning one. Some teams run a minimal "pilot light" copy of the essential components, such as a database replica, and scale it up when needed. Others keep only the templates that describe their infrastructure and recreate everything on demand, which costs almost nothing until it is used and takes longer to start. Cloud regions and availability zones, which module 61 introduced, are separate failure domains, so a recovery environment in another region survives problems that take out the first one.

### Failover, failback and high availability

**Failover** is switching service to a standby system when the primary fails. **Failback** is returning to the primary once it is repaired, which needs planning of its own, because data created on the standby must be copied back. **High availability** means designing with clusters, load balancing and redundant power and network links, so that one failed component does not cause an outage. It lowers the chance of needing DR, but it does not replace it. A cluster copies a deleted table or an encrypted file to every node just as faithfully as it copies good data.

### Replication is not backup

This point deserves its own warning. **Replication** continuously copies changes to another system, so it gives a very low RPO. But it copies mistakes, corruption and ransomware encryption almost as quickly as good data. A **point-in-time backup** lets you go back to the state before the damage. Most sound designs use both: replication for fast recovery from hardware loss, and backups for recovery from damage. A concrete case: an administrator runs a delete command against the wrong table at 10:02. The replica applies the same delete within seconds, so failing over to it recovers nothing. Only a backup or a point-in-time log from 10:01 gets the table back. Replication answers "the server died". Backups answer "the data is wrong".

### The parts people forget

A recovery site is more than machines. The standby needs the right licences, the same network addressing or a plan to change it, firewall rules that allow the right traffic, certificates and DNS records that point to it, and people who can reach it when the primary office is closed. It also needs capacity. A warm site sized for half the load will run slowly if everything fails over at once. Write these requirements down for each tier and check them during testing, because they are the details that turn a successful failover on paper into an outage on the day.

### Matching strategy to tier

Cost against recovery speed is the central trade-off. A tier 1 system, such as Northwind's order system, may justify a hot or warm standby with replication. A tier 2 system might use a pilot light. A tier 3 system, such as the staff wiki, can use backup and restore. Whatever you choose, check it against the numbers from the BIA. If restoring 2 TB from a backup takes 14 hours and the RTO is 8, the plan fails on paper before any disaster happens.

### In practice

- Match tiers to strategies in a table: tier 1 hot or warm with replication; tier 2 warm or pilot light; tier 3 backup and restore.
- Confirm the strategy can meet the RTO by measuring. The commands below show how much data a restore must move and time a small test copy, and the result tells you the rough speed to expect:

```bash
# Example: see how much data a restore must move, and time a small test restore
du -sh /srv/orders-db-backup
time cp /srv/orders-db-backup/sample.dump /tmp/restore-test/
```

- `du -sh` prints the total size of the folder in a readable form, and `time` reports how long the copy took. Divide one by the other to estimate the full restore time, and add the time to rebuild the system the data goes back onto.

### Common mistakes

- Putting the standby in the same building, power feed or cloud availability zone as the primary.
- Assuming replication equals backup.
- Buying a hot site for a system whose business owner would accept a day of downtime.
- Forgetting licences, network addressing and firewall rules at the recovery site.

### Key ideas

- Backup and restore is cheapest and slowest. Use the 3-2-1 rule and keep an offline or immutable copy.
- Cold, warm and hot sites trade cost for speed. Cloud DR can use a pilot light or recreate infrastructure on demand.
- Failover moves service to a standby. Failback returns it.
- High availability reduces outages but does not replace DR. Replication copies damage as well as data, so it does not replace backups.
- Match each tier to a strategy and check it against the RTO and RPO.

### Key terms

- **Cold, warm and hot site**: recovery locations ranging from empty space to a ready duplicate.
- **Failover / failback**: moving service to a standby, and moving it back.
- **High availability**: designing to avoid single points of failure.
- **Replication**: continuously copying data to another system or site.
- **3-2-1 rule**: three copies, two media types, one offsite.

## Lesson 4: Writing a recovery plan

It is 3 a.m. and Northwind's order database is gone. The engineer who built it is on a flight. The person on call has never restored it and is reading the recovery plan on a phone, half awake. Whether the business is back by breakfast depends on whether that document can be followed by someone who did not write it. This lesson explains what to put in a recovery plan, how to word the steps, and the traps that make plans fail when they are needed.

### Short, specific and findable

A good plan is short and specific. Long documents full of general advice are not read under pressure, and "restore the server" tells a tired person nothing. Equally important is where the plan is stored. Keep a printed copy, an offline copy and a copy outside your own network, because the plan needs to be readable when your systems, email and file servers are the things that are down. Many teams keep a copy in a cloud document store that does not depend on the corporate sign-in, plus a paper binder in the office safe. Check from time to time that you can really open each copy from a phone with no corporate access, because "stored offline" is only true if somebody has tried it.

### What goes in it

Most plans use the same sections, and each answers a question someone will have on the day. **Purpose and scope** says which system and which scenarios the plan covers. **Targets** repeats the tier, RTO and RPO from the BIA, so the team knows how fast they are expected to be. **Roles and contacts** names who declares a disaster, who leads the recovery and who talks to the business, with phone numbers that do not depend on the failed systems. **Activation criteria** says what triggers the plan and who decides, so nobody waits for permission that nobody knows how to give.

Then come the **recovery steps in order**. Dependencies come first: network, identity, DNS and storage, then the system itself, then the data, then testing. After that, **verification** states how to prove that the system works and the data is correct before users return. **Communication** covers updates to staff and customers and, where required, to regulators, which module 79 returns to. The last section is **return to normal**: failing back to the primary and holding a review afterwards, as module 77 describes.

### Writing steps people can follow

Write the steps as numbered, testable actions. Each one should say what to do, where, with what, and what a successful result looks like. Include the exact command, console path or link to a runbook, which is a step-by-step guide for one task. Where a step needs credentials, say where they come from, such as a break-glass account kept in a vault (module 57), and never write the secret itself into the document. A plan that contains a password is a security problem on its own.

### Recovery and the incident response plan

The two plans connect. In a ransomware case, you contain and investigate first, as modules 67 and 73 described, and recover onto clean systems afterwards. If you restore before the intruder is removed, or restore a backup taken after the intrusion began, you may bring the attacker back with the data. The DR plan should therefore say that recovery waits for the incident response lead to confirm that it is safe, and it should say how to choose a backup that predates the compromise.

### Keeping the plan alive

Version the document and record the date of its last test. Review it at least once a year and after any major change, such as a new database version, a move to a different cloud service or a change in the people who hold key roles. A plan that was correct two years ago and has not been touched since is likely to be wrong in ways nobody has noticed. Add a short change log at the top, with the date, the editor and the reason, so that a reader can see at a glance how current the plan is. When a system is retired or replaced, updating its recovery steps should be part of the change, not an afterthought for later.

Finally, remember who will read it. Write for a competent colleague from another team who has never seen this system. Define abbreviations on first use, name hosts and locations in full, and avoid references like "as usual" or "the old server". If someone with no background cannot follow a step, rewrite it until they can. The cost is a few extra lines, and it is the difference between a plan that works under stress and one that works only for its author.

### In practice

- A step might read like this: "4. Restore the orders database to host db-recovery-01 from the most recent clean backup. Record the backup timestamp. Expected result: restore completes, row counts match the check query in Appendix B."
- Add a one-page quick-start at the front: the first five things to do in the first hour.

```bash
# Example verification step: confirm the restored database answers and note the newest order
psql -h db-recovery-01.example.internal -U recovery_check -d orders \
  -c "SELECT count(*), max(created_at) FROM orders;"
```

- This command connects to the recovery database as a read-only check user and asks for the number of orders and the time of the newest one. If the newest order is older than the RPO allows, the restore used the wrong backup.

### Common mistakes

- Writing in general terms ("restore the server") with no commands, locations or owners.
- Keeping the only copy on the system being recovered.
- Leaving out verification, so users return to a system with missing data.
- Restoring a compromised system from a backup taken after the intrusion began.

### Key ideas

- A good plan is short, specific and stored where it can be read when systems are down.
- Typical sections: purpose and scope, targets, roles and contacts, activation criteria, ordered recovery steps, verification, communication and return to normal.
- Write numbered, testable steps with exact commands and where credentials come from, but no secrets.
- Recovery follows containment and investigation, and must not restore the intruder.
- Version the plan, record the last test, and review it yearly and after major change.

### Key terms

- **Runbook**: step-by-step operating instructions for a task.
- **Activation criteria**: the conditions that start the plan.
- **Break-glass account**: an emergency privileged account held securely for use when normal access is unavailable.
- **Verification**: checks that prove a recovered system is correct.

## Lesson 5: Testing with exercises

Northwind's plan looks excellent on paper. The backup jobs all report "success". Nobody has ever restored from them. An untested plan is a guess, and the first real test will be the disaster itself, when mistakes cost the most. Testing finds the gaps while finding them is cheap. This lesson describes the kinds of test, from a quick review to a full interruption, what to measure, and what to do with the findings.

### A ladder of tests

Tests run from light to heavy, and most organisations use several kinds at different frequencies. A **read-through** or checklist review has the owners read the plan and confirm that contacts, systems and locations are still correct. It is cheap and catches the most common problem, which is out-of-date detail.

A **tabletop exercise** puts the team in a room with a facilitator who describes a scenario, such as "the order database has been encrypted", and the team discusses what they would do at each point. No systems are touched. It finds gaps in decisions and roles, and module 77 covers how to run one. A **walkthrough or simulation** goes further and has people perform steps in a test environment.

A **restore test** actually restores a backup to a separate system and checks the data. It is the only way to know that backups work, and the one most often skipped. A **failover test** switches service to the standby, ideally in a planned window, and then fails back. A **full interruption** takes the primary down for real. It is the most realistic and the riskiest, and only mature teams with strong controls do it.

### What to measure

Each test needs an objective, a scope, a safe way to stop and a record. Above all, measure the actual recovery time and the actual data loss, and compare them with the RTO and RPO. If the plan says 8 hours and the restore took 19, you have learned the most important fact in the whole exercise, and you learned it on a quiet Tuesday and not in an emergency. Also record where the time went. A restore that took 19 hours may have spent 11 of them waiting for a tape or a cloud download, 3 on building the host and 5 on the restore itself, and each of those has a different fix. Note the data loss as well: compare the time of the newest record in the restored system with the moment of the simulated failure.

### What tests usually find

Common findings are ordinary. The restore took twice as long as planned. The backup was missing a folder. A key password was known only to someone on holiday. The recovery host had no licence. A contact number had changed. Others are quieter: the plan told people to use a tool that was removed last year, a recovery account had expired, or the person who knew the order of steps was the only one who ever attended the training. Nothing here is a failure of the test. Each is a failure that did not happen to the business because the test caught it first.

### Turning findings into change

A finding has no value until it is fixed. Put every finding on an improvement list with an owner and a due date, and review the list at the next test. The pattern to avoid is a well-written report with a long list of problems that nobody has time to address, which then reappear as the same findings a year later. If a fix is too large for now, record the risk and who accepted it, as module 78 describes.

### When to test

Test on a schedule and also after significant change: a new system version, a move to the cloud, a change in a key role. A plan tested last year does not describe the system you have now. Keep records of each test as well. Frameworks and customer contracts often ask for evidence that DR plans are tested, and module 79 covers how that evidence is used. A useful rhythm is a short restore test each month, a tabletop exercise each quarter, and a larger failover or simulation each year, adjusted to how critical each tier is. Tier 1 systems earn the most frequent testing, because they have the shortest recovery targets and the most to lose.

### Testing safely

A recovery test should not become an incident. Restore to a separate system, never over production. If you test a failover in production, get approval, pick a quiet window, have a rollback plan and agree a condition at which you stop. Tell the people who will notice, such as the service desk, so that a planned test is not mistaken for an attack. After the test, make sure everything is returned to its normal state: test systems removed, temporary accounts disabled, and any data copied for the test deleted, since a restore of real customer data onto a test host creates its own privacy and security risk if it is left behind.

### In practice

- Schedule a small restore test every month and a larger exercise at least once a year. Measure the real time, for example:

```powershell
# Windows: time a restore of a test folder from backup (run only on systems you manage)
Measure-Command { Copy-Item -Path "\\backup01\orders\sample" -Destination "D:\restore-test" -Recurse }
```

- `Copy-Item` copies the folder, and `Measure-Command` runs it and reports how long it took. That duration, scaled up to the size of the full data set, is a first estimate for your restore time.
- Write one line per test: date, scenario, result against RTO and RPO, three things to fix.

### Common mistakes

- Testing only the easy part, such as checking that backup jobs show "success".
- Running an exercise that is announced so far ahead that nobody learns anything about real readiness.
- Recording findings and never fixing them.
- Testing in production without approval, a rollback and a stop condition.

### Key ideas

- Test types run from read-through and tabletop to walkthrough, restore test, failover test and full interruption.
- A restore test is the only proof that backups work.
- Measure actual recovery time and data loss against the RTO and RPO.
- Put findings on an improvement list with owners and due dates, and fix them.
- Test after significant changes, keep records for audits, and run tests safely with approval, rollback and a stop condition.

### Key terms

- **Tabletop exercise**: a discussion-based rehearsal of a scenario.
- **Restore test**: recovering data from backup to verify it works.
- **Failover test**: a check that standby systems can take over.
- **Improvement list**: tracked actions from tests and incidents.
