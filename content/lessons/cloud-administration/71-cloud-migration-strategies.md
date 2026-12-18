# Module 71: Cloud Migration Strategies

Most companies do not start in the cloud. They start with servers in an office or a data centre, and a migration is the planned move of those workloads. Done well, it is a quiet weekend. Done badly, it is an outage with a deadline. This module covers why and how companies migrate, the standard migration strategies, how to discover and assess what you have, how to plan waves and cutovers, and how to roll back and validate.

## Lesson 1: Why and how companies migrate

A **migration** moves a workload (a server, an application or a database) from one environment to another. In this module the move is from on-premises into Azure or AWS.

### Key ideas
- Common reasons: a data centre lease or hardware refresh is ending, an operating system is going out of support, the business needs to scale or reach new regions, or leadership wants to move spending from capital to operating cost. Name the reason first, because it decides what "success" means.
- Moving is not free and not always cheaper. Servers that run at a steady load can cost more in the cloud than on hardware you already own. The savings usually come from right-sizing, retiring unused systems and removing hardware work.
- Cloud adoption frameworks (the Microsoft Cloud Adoption Framework, the AWS Cloud Adoption Framework) split the journey into phases: strategy and business case, planning, readiness (the landing zone), migration, and then governance and management. Migration is only one phase.
- A **landing zone** is the prepared cloud environment a workload lands in: subscriptions or accounts, networking, identity, policy, logging and tagging. Build it before the first server moves (modules 3, 7 and 57 cover its parts).
- A migration is a project with an owner, a budget, a schedule, a communication plan and an agreed definition of done. Technical work is about half of it. The rest is people, approvals and downtime windows.
- Not everything should move. Some systems are retired, some are kept on-premises for now, and some are replaced by a software-as-a-service product.

### In practice
- Write down the business driver and the deadline in one sentence at the top of the plan. For example: "Leave the Leeds server room by 31 March."
- Check the landing zone is ready before planning waves:

```bash
az account list --output table
az group list --output table
az network vnet list --output table
```

- Agree who approves downtime and who is on call during the cutover.

### Common mistakes
- Starting to move servers before the landing zone, networking and identity exist.
- Assuming the cloud will be cheaper without estimating the running cost.
- Treating migration as only a technical project and forgetting the business owners of each application.
- Having no deadline or no owner, so the project drifts.
- Moving everything, including systems nobody uses.

### Key terms
- **Migration**: moving a workload from one environment to another.
- **Landing zone**: the prepared cloud environment with networking, identity, policy and logging that migrated workloads land in.
- **Cloud adoption framework**: a provider's guidance for planning and running the move to the cloud.
- **Business driver**: the reason for the migration, such as a lease ending or an unsupported operating system.

## Lesson 2: The migration strategies

A **migration strategy** is the approach you take for one workload. The common names are often called "the Rs". The exact list differs between sources, so learn the ideas rather than a fixed number.

### Key ideas
- **Rehost** ("lift and shift"): move the server as it is, for example an on-premises VM to an Azure VM or an EC2 instance. It is the fastest and lowest-risk approach, and it gains the least from the cloud.
- **Replatform** ("lift, tinker and shift"): move with small changes to use a managed service, for example a self-managed SQL Server database to Azure SQL Managed Instance or Amazon RDS. You stop patching the database engine, and the application code mostly stays the same.
- **Refactor** (also called rearchitect or rebuild, depending on the framework): change the application to use cloud-native services, such as containers, serverless functions or managed queues. It costs the most effort and can deliver the most benefit.
- **Repurchase** (or replace): drop the application and buy a software-as-a-service product instead, for example moving an on-premises mail server to Microsoft 365.
- **Retire**: switch the workload off because nobody needs it. Retiring is often the cheapest result of an assessment.
- **Retain**: leave it where it is for now, for example because of a legal rule, a special hardware dependency or an imminent end of life. Hybrid options such as Azure Arc (module 72) help manage retained systems.
- **Relocate**: AWS adds a strategy for moving a platform wholesale, such as VMware Cloud on AWS. Azure's equivalent is Azure VMware Solution.
- Pick a strategy per workload, not per company. A typical estate uses several.
- Factors to weigh: business value, technical fit, the age of the application, who can support it, the deadline and the budget.

### In practice
- Build a simple table with one row per workload and the chosen strategy:

| Workload | Strategy | Reason |
| --- | --- | --- |
| File server FS01 | Rehost | Needs to move before the lease ends |
| SQL Server 2014 | Replatform | Out of support; use a managed database |
| Old intranet wiki | Retire | Nobody has opened it in a year |
| Mail server | Repurchase | Move to Microsoft 365 |

- When unsure, default to rehost for the deadline and plan a later improvement step. Moving first and optimising later is a valid, common approach.

### Common mistakes
- Refactoring everything, so the migration never finishes.
- Rehosting everything and then wondering why the bill is high. Right-size afterwards (module 66).
- Skipping the retire question.
- Choosing a strategy without asking the application owner.
- Assuming an unsupported operating system can simply be rehosted without a security plan.

### Key terms
- **Rehost**: move a workload unchanged (lift and shift).
- **Replatform**: move with small changes to use a managed service.
- **Refactor**: redesign the application for cloud-native services.
- **Repurchase**: replace the application with a software-as-a-service product.
- **Retire / Retain**: switch off, or deliberately leave in place.

## Lesson 3: Assessing and discovering workloads

You cannot plan a move for servers you do not know about. **Discovery** finds what exists. **Assessment** judges how ready each workload is and what it would cost in the cloud.

### Key ideas
- Discovery collects each server's operating system, CPU, memory, disks, installed software, network connections and performance over time. Performance history matters, because sizing from a few minutes of data is guesswork.
- **Azure Migrate** is Microsoft's central hub for this. A lightweight appliance (a VM you deploy on-premises) discovers servers on VMware, Hyper-V or physical hosts and sends the data to an Azure Migrate project. It then produces assessments for Azure VMs, Azure SQL, web apps and Azure VMware Solution, with a readiness rating, a recommended size and a monthly cost estimate.
- **AWS Application Discovery Service** and **AWS Migration Hub** do the equivalent job for AWS.
- **Dependency analysis** shows which servers talk to which, and on what ports. A web server that quietly depends on a database in another room must move with it, or the connection must still work across the link between on-premises and the cloud.
- Assessments flag blockers: an unsupported operating system, a database version that the managed service does not offer, a disk too large, or a licence that does not transfer.
- Licensing matters. Azure Hybrid Benefit and bring-your-own-licence options can reduce the cost of Windows Server and SQL Server you already own.
- Treat assessment output as an estimate. Confirm it with the application owners.

### In practice
- Start with an inventory, even a rough one, before running any tool. On Windows servers, you can gather basics with PowerShell:

```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version
Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory, NumberOfLogicalProcessors
Get-NetTCPConnection -State Established | Group-Object RemoteAddress | Sort-Object Count -Descending | Select-Object -First 10
```

- On Linux:

```bash
cat /etc/os-release
ss -tn state established | head
```

- Let the discovery run for at least a few weeks if you can, so month-end or quarterly peaks show up.
- Record every dependency and the owner who confirmed it.

### Common mistakes
- Sizing cloud machines from the size of the old hardware instead of measured use.
- Discovering for one day and missing a monthly job.
- Ignoring dependencies, so an application moves and breaks.
- Forgetting data volumes: moving terabytes over a slow link can take days or weeks.
- Never confirming the assessment with the people who use the system.

### Key terms
- **Discovery**: finding the servers, applications and connections that exist.
- **Assessment**: judging readiness, size and cost for the target cloud.
- **Azure Migrate**: Microsoft's hub for discovery, assessment and server migration.
- **Dependency analysis**: mapping which workloads talk to each other.
- **Appliance**: a VM deployed on-premises that collects discovery data.

## Lesson 4: Planning waves and cutover

A **migration wave** is a group of workloads that move together in one planned window. Waves keep a large project manageable, and each one teaches you something for the next.

### Key ideas
- Group workloads into waves by dependency (servers that talk to each other move together), by business owner, and by risk.
- Start with a **pilot wave** of low-risk, low-impact systems, such as a test server or an internal tool. The first wave proves the landing zone, the network link, the tooling and the process.
- Later waves carry more important systems. Business-critical systems usually go last, when the team has practice.
- **Replication** copies a server's disks to the cloud while the original keeps running. Azure Migrate's server migration tool and AWS Application Migration Service both copy changes continuously, so the final move only needs the last small difference.
- **Test migration** (a test failover) starts a copy of the replicated server in an isolated network, so you can check it boots and the application works without touching production.
- **Cutover** is the moment production switches: stop the source, run a final sync, start the cloud copy, change DNS or connection strings, and let users in.
- A cutover has a **downtime window**, agreed with the business, and a runbook: a numbered checklist of who does what, in what order, with expected times.
- Lower the DNS time to live (TTL) on affected records a day or two beforehand so the change spreads quickly.
- Communicate before, during and after: who is told what, and who decides to proceed or stop.

### In practice
- Check and lower a DNS TTL in advance, then confirm the name resolves where you expect:

```powershell
Resolve-DnsName app01.contoso.example -Type A
```

```bash
dig +noall +answer app01.contoso.example
```

- A small cutover runbook looks like this:
  1. Confirm backups and a last successful replication.
  2. Announce the start of the window.
  3. Stop the application on the source server.
  4. Run the final sync and start the cloud copy.
  5. Update DNS and connection strings.
  6. Run the validation checks (lesson 5).
  7. Decide go or roll back at a fixed time.
- Keep the source server switched off but intact until the wave is signed off.

### Common mistakes
- Putting the most critical system in the first wave.
- Splitting dependent servers across waves with no working link between them.
- Starting a cutover with no tested copy and no runbook.
- Forgetting to lower the DNS TTL, so some users reach the old server for hours.
- Deleting the source immediately after cutover.

### Key terms
- **Wave**: a group of workloads migrated in one planned window.
- **Pilot wave**: a first, low-risk wave that proves the process.
- **Replication**: continuous copying of a server's disks to the cloud.
- **Test migration**: starting a replicated copy in an isolated network to check it.
- **Cutover**: the switch of production from the old environment to the new one.
- **Runbook**: a step-by-step checklist for a planned change.

## Lesson 5: Rollback and validation

Every cutover needs two things decided in advance: how you will know it worked, and how you will go back if it did not.

### Key ideas
- **Validation** checks that the workload works in its new home. Check from the outside, as a user would, not only that the server is running.
- Validation covers: the server boots, the application starts, users can sign in, data is current and complete, integrations and scheduled jobs run, backups and monitoring are on, and performance is close to or better than before.
- Pick measurable acceptance checks before the cutover and have the application owner sign them off.
- **Rollback** returns production to the original environment. It is only possible while the source is intact and the data has not diverged. Once users write new data in the cloud, going back means copying that data back, or accepting its loss.
- Set a **decision point**: a time by which, if validation has not passed, you roll back. Without one, teams keep fixing problems until the window has gone.
- Keep the source server switched off but ready for an agreed period, often a week or two, then decommission it after sign-off.
- After cutover: confirm monitoring and alerts (module 47 and 48), backups (module 45), tags and cost tracking, and update the documentation and the configuration management records.
- Record lessons learned after each wave, then adjust the next one.

### In practice
- A short validation checklist:

```powershell
# From a client machine
Test-NetConnection app01.contoso.example -Port 443
Invoke-WebRequest https://app01.contoso.example/health -UseBasicParsing | Select-Object StatusCode
```

```bash
# Check the new VM is running and tagged
az vm get-instance-view --resource-group rg-migrated --name app01 --query "instanceView.statuses[?starts_with(code,'PowerState')].displayStatus" --output tsv
az vm show --resource-group rg-migrated --name app01 --query tags
```

- Rolling back usually means pointing DNS back at the source, starting it, and telling users. If the cloud copy took writes, plan the data copy-back before you start.
- Close each wave with a sign-off from the business owner before decommissioning anything.

### Common mistakes
- Declaring success because the VM is running.
- Having no rollback plan, or a plan that was never tried.
- No decision point, so a failing cutover drags on.
- Deleting the source server before sign-off.
- Skipping monitoring, backup and tagging because "it is working now".

### Key terms
- **Validation**: checking the migrated workload works as the business needs.
- **Rollback**: returning production to the original environment.
- **Decision point**: the agreed time to choose go or roll back.
- **Acceptance check**: a measurable test the owner agrees means success.
- **Decommission**: formally shutting down and removing the old system after sign-off.

## Lesson 6: Database migration and data transfer options

Servers are often the easy part of a migration. Data is harder because it is large, it keeps changing, and a mistake can lose it. This lesson covers how to move databases and bulk data, and how to choose between sending data over the network and shipping it on a device.

### Key ideas
- Start with the **size of the data** and the **time you can be down**. These two numbers decide almost everything else.
- An **offline** migration stops writes, copies the data and restarts the application on the new database. It is simple and safe but needs a downtime window long enough for the whole copy.
- An **online** migration copies the data once and then keeps the target in sync by replicating changes from the source, often called **change data capture**. At cutover you stop writes briefly, let the last changes arrive, then switch. Downtime is minutes instead of hours, but there is more to set up and monitor.
- Microsoft provides **Azure Database Migration Service** and Azure Migrate's database assessment. AWS provides **AWS Database Migration Service** with a companion **Schema Conversion Tool**. Moving between different engines, for example Oracle to PostgreSQL, also means converting the schema and the code that lives in the database, which is real work. Moving the same engine to a managed version of itself is much easier.
- Before moving, check **compatibility**: engine version, features and extensions you use, collations, and any cross-database links or jobs. Your assessment from lesson 3 should already list them.
- For bulk files, compare the **network** with a **physical transfer device**. Azure Data Box and the AWS Snow Family are devices the provider ships to you. You copy data on, ship it back, and the provider loads it into your storage account or bucket.
- A quick estimate: transfer time is data size divided by usable bandwidth. 10 TB over a 100 Mbps link running at full speed takes about 9 days. Real links are shared and rarely run at full speed, so plan for longer.
- Whatever the method, you must **verify** the result. Compare row counts, checksums and a sample of business reports between source and target before you trust the copy.

### In practice
- Pick the method with a short decision list:
  - Small database, a downtime window is acceptable: offline backup and restore.
  - Large or busy database, little downtime allowed: online migration with continuous replication.
  - Tens of terabytes of files and a slow link: a shipped device, then an online sync for the changes made since.
- Copy files to Azure Blob Storage over the network with AzCopy. Use a short-lived SAS token with only the permissions the copy needs, and never store it in a script:

```bash
azcopy copy "/data/exports" "https://<account>.blob.core.windows.net/<container>?<SAS-token>" --recursive
azcopy sync "/data/exports" "https://<account>.blob.core.windows.net/<container>?<SAS-token>" --recursive
```

- The second command, `azcopy sync`, re-copies only what changed, which is useful for a final catch-up before cutover.
- Test the whole path on a **copy** of the database first, time it, and record the figures. Use that measured time to set the real cutover window.
- Plan the cutover: stop writes, wait for replication to drain, run validation queries, update connection strings or DNS, then watch the application.
- Keep the source database read-only and intact until the owner signs off, as in lesson 5.

### Common mistakes
- Estimating the copy time from the link speed on paper and never measuring it.
- Choosing an online migration without anyone watching replication lag, then cutting over while it is behind.
- Ignoring schema, stored procedures and jobs when moving between different engines.
- Skipping validation because the copy "finished without errors".
- Putting a SAS token or a database password in a script that goes into source control.

### Key terms
- **Offline migration**: a migration that stops writes during the copy.
- **Online migration**: a migration that keeps the target in sync with the source until cutover.
- **Change data capture**: reading the source's changes so they can be applied to the target.
- **Azure Data Box / AWS Snow Family**: physical devices shipped to move large amounts of data.
- **Replication lag**: how far the target is behind the source.
