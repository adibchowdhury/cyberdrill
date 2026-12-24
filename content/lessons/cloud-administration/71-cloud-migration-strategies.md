# Module 71: Cloud Migration Strategies

Most companies do not start in the cloud. They start with servers in an office or a data centre, and a migration is the planned move of those workloads. Done well, it is a quiet weekend. Done badly, it is an outage with a deadline. This module covers why and how companies migrate, the standard migration strategies, how to discover and assess what you have, how to plan waves and cutovers, how to roll back and validate, and how to move databases and large amounts of data.

## Lesson 1: Why and how companies migrate

A **migration** moves a workload (a server, an application or a database) from one environment to another. In this module the move is from on-premises, meaning equipment the company owns and runs itself, into Azure or AWS. This lesson explains why companies do it, what a migration project really consists of, and what must exist before the first server moves. Our example is Fenwick Accountants, a made-up firm with 40 servers in a server room in Leeds whose lease ends on 31 March.

### Start with the reason

Nobody migrates for fun, and the reason decides what success means. Fenwick's reason is a deadline: the lease on the server room is ending. Other companies have a different **business driver**. A hardware refresh may be due, which means a large purchase is coming whether or not they move. An operating system may be going out of support, so it stops receiving security fixes. The business may need to grow quickly or serve customers in a new country. Leadership may want to turn a large one-off purchase (capital expenditure) into a monthly cost (operating expenditure).

Write the driver and the deadline in one sentence at the top of the plan: "Leave the Leeds server room by 31 March." When a decision is hard later, such as whether to spend a month improving an application or just move it, that sentence answers it.

Be honest about cost. Moving is not automatically cheaper. A server that runs at a steady load all year can cost more to rent in the cloud than to run on hardware you already own. Savings usually come from other places: right-sizing machines to what they really use, switching off systems nobody needs, and no longer doing hardware work such as replacing failed disks.

### A migration is a project, not a copy job

The technical work is about half of a migration. The rest is people and agreements. Every application has a business owner who must agree to a downtime window and confirm the application works afterwards. Someone needs a budget, a schedule, a plan for telling users and a definition of done that everyone accepts. Without an owner and a deadline, migrations drift for years.

Both providers publish guidance for the whole journey, called the Microsoft Cloud Adoption Framework and the AWS Cloud Adoption Framework. They divide it into phases that are broadly the same: decide the strategy and business case, plan, prepare the cloud environment, migrate, and then govern and manage what you have moved. The migration itself is one phase in the middle. Skipping the others is a common reason projects fail.

A practical way to keep a project honest is to write the definition of done at the start. For Fenwick it might read: every server is either running in Azure, replaced by a service, or switched off; the Leeds room is empty and handed back; and each application owner has signed that their application works. That sentence turns a vague wish ("we are in the cloud") into something a manager can check, and it makes clear that switching off an unused server counts as progress, not failure. It also tells you who must be in the room from the start: the project owner, the person who runs the network, the person who looks after sign-in and permissions, and one named owner for every application.

### The landing zone must exist first

Servers need somewhere to land. A **landing zone** is the prepared cloud environment that migrated workloads move into: the subscriptions or accounts, the virtual networks and the connection back to the office, identity and permissions, policies that enforce rules, logging, and a tagging scheme. Earlier modules covered these parts (modules 3, 7 and 57). Building the landing zone first matters because retrofitting it is painful. If Fenwick moves 40 servers into one flat network with no policies and then tries to add structure, every server has to be touched again.

### Not everything should move

An assessment often shows that some systems should not be migrated at all. Some are no longer used and can be switched off. Some are replaced by a software-as-a-service product, where a vendor runs the application for you. Some stay on-premises for now because of a legal rule or special equipment. Lesson 2 gives each of these outcomes a name. Deciding this before you move saves money, because every server you do not migrate is one you do not have to pay to run.

### In practice

- Put the driver and deadline at the top of the plan, as shown above, and name an owner for the project and for each application.
- Before planning any wave, check that the landing zone exists. These Azure CLI commands list the subscriptions you can use, the resource groups (folders for related resources) and the virtual networks:

```bash
az account list --output table
az group list --output table
az network vnet list --output table
```

If the lists are empty or hold only test items, the landing zone is not ready.

- Agree who approves downtime and who is on call during each cutover, and write their names in the plan.

### Common mistakes

- Starting to move servers before the landing zone, networking and identity exist.
- Assuming the cloud will be cheaper without estimating the running cost.
- Treating migration as only a technical project and forgetting the business owners of each application.
- Having no deadline or no owner, so the project drifts.
- Moving everything, including systems nobody uses.

### Key ideas

- A migration has a business driver and a deadline, and the driver decides what success means.
- Moving is not automatically cheaper; savings come from right-sizing and retiring.
- Cloud adoption frameworks treat migration as one phase among several.
- The landing zone is built before the first server moves.
- Technical work is about half the project; owners, approvals and downtime windows are the rest.
- Some systems should be retired, replaced or left where they are.

### Key terms

- **Migration**: moving a workload from one environment to another.
- **On-premises**: equipment a company owns and runs itself.
- **Landing zone**: the prepared cloud environment with networking, identity, policy and logging that migrated workloads land in.
- **Cloud adoption framework**: a provider's guidance for planning and running the move to the cloud.
- **Business driver**: the reason for the migration, such as a lease ending or an unsupported operating system.

## Lesson 2: The migration strategies

Once a company decides to move, it still has to decide how to move each workload, and the answer is rarely the same for all of them. A **migration strategy** is the approach taken for one workload. The common ones are called "the Rs" because their names start with R. This lesson explains each, what it costs and gains, and how to choose. Different sources count a different number of Rs, so learn the ideas rather than a fixed list. AWS documents seven: retire, retain, rehost, relocate, repurchase, replatform and refactor. We follow the Fenwick Accountants example from lesson 1.

### Moving the workload as it is: rehost and relocate

**Rehost**, often called "lift and shift", moves the server as it is. An on-premises virtual machine becomes an Azure virtual machine or an Amazon EC2 instance with the same operating system and the same application. Nothing about the application changes. It is the fastest and lowest-risk strategy, which is why it suits a deadline like Fenwick's. It also gains the least from the cloud: you now rent a server that you still have to patch and manage. AWS notes that applications are easier to improve once they are already running in the cloud, so rehosting first and improving later is a sound plan.

**Relocate** is the AWS name for moving a whole platform in one step to a cloud version of the same platform, for example a VMware environment moved wholesale to a hosted VMware service. Azure's equivalent is Azure VMware Solution. Your virtual machines keep working as they did, and your tools and skills carry over.

### Moving with changes: replatform and refactor

**Replatform** is nicknamed "lift, tinker and shift". You move the application and make a small change that lets you use a **managed service**, one where the provider runs the software and you no longer maintain it. Fenwick's SQL Server database running on its own machine could move to Azure SQL Managed Instance or Amazon RDS for SQL Server. The provider patches the database engine and takes backups, and the application code mostly stays the same.

**Refactor**, also called rearchitect or rebuild, changes the application itself to use cloud-native services such as containers, serverless functions or managed message queues. It costs the most effort and can bring the most benefit, such as scaling automatically. AWS advises against refactoring during a large migration, because redesigning applications while moving them is complex and slows everything. Its recommendation is to move first and modernise afterwards.

### Changing what you run: repurchase, retire and retain

**Repurchase** (also called replace or "drop and shop") drops the application and buys a software-as-a-service product that does the job. Fenwick's on-premises mail server could be replaced by Microsoft 365. You then have to move the data, train users and connect the new product to your sign-in system.

**Retire** means switching the workload off because nobody needs it. This is often the cheapest result of an assessment. AWS suggests using discovery data to find "zombie" applications with very low CPU and memory use, or with no inbound connections for 90 days. **Retain** means leaving a workload where it is, for now. Reasons include data residency rules, special hardware with no cloud equivalent, a recent expensive upgrade, or a plan to move to a vendor's software-as-a-service product when it is released. Hybrid tools such as Azure Arc (module 72) help you manage the systems you retain.

### Choosing per workload

Pick a strategy for each workload, not for the company. A typical estate uses several, and the table below is a small example for Fenwick.

| Workload | Strategy | Reason |
| --- | --- | --- |
| File server FS01 | Rehost | Needs to move before the lease ends |
| SQL Server 2014 | Replatform | Out of support; use a managed database |
| Old intranet wiki | Retire | Nobody has opened it in a year |
| Mail server | Repurchase | Move to Microsoft 365 |

Weigh business value, technical fit, the age of the application, who can support it, the deadline and the budget. Ask the application owner, who often knows facts the data does not show. When unsure, default to rehost to meet the deadline and plan the improvement as a later step.

The reason the table has a "Reason" column is that the choice will be questioned later, by a manager who asks why a database was not simply moved as it was, or by a colleague who inherits the project. A recorded reason, such as "out of support, so use a managed database", answers the question in a sentence. It also exposes weak choices early. If the only reason you can write for refactoring an application is "it would be nice", the deadline will probably not survive it, and a rehost with a note to modernise later is the better plan.

### In practice

- Build a workload table like the one above with one row per server or application, and review it with each owner.
- Test the "retire" question first for every row. Check connection counts and last-use dates before spending effort on a system.
- For an unsupported operating system, a rehost is possible but needs a security plan, because the old system no longer gets fixes. Isolate it on a restricted network and plan its replacement.

### Common mistakes

- Refactoring everything, so the migration never finishes.
- Rehosting everything and then wondering why the bill is high. Right-size afterwards (module 66).
- Skipping the retire question.
- Choosing a strategy without asking the application owner.
- Assuming an unsupported operating system can simply be rehosted without a security plan.

### Key ideas

- A strategy is chosen per workload, and a real estate uses several.
- Rehost is fastest and least rewarding; replatform swaps in a managed service; refactor redesigns and costs most.
- Repurchase replaces the application with software as a service.
- Retire and retain are valid outcomes, and retiring is often the cheapest.
- For deadlines, move first and improve afterwards.

### Key terms

- **Rehost**: move a workload unchanged (lift and shift).
- **Relocate**: move a whole platform to a cloud version of the same platform.
- **Replatform**: move with small changes to use a managed service.
- **Refactor**: redesign the application for cloud-native services.
- **Repurchase**: replace the application with a software-as-a-service product.
- **Retire**: switch the workload off.
- **Retain**: deliberately leave the workload where it is.
- **Managed service**: a service the provider runs and maintains for you.

## Lesson 3: Assessing and discovering workloads

You cannot plan a move for servers you do not know about, and you cannot choose a cloud size for a server you have not measured. **Discovery** finds what exists. **Assessment** judges how ready each workload is for the cloud and what it would cost to run there. This lesson shows what to collect, which tools do it and how to avoid planning from guesses. Fenwick Accountants, from lesson 1, believes it has 40 servers. Discovery usually changes that number.

### What discovery collects

For each server, discovery records the operating system and version, the number of processors, the memory, the disks and how full they are, the installed software, and the network connections the server makes. It also records how busy the server is over time. Performance history matters because a server that looks idle on a quiet Tuesday may be at full load on the last day of the month. Sizing from a few minutes of data is guesswork, and so is sizing from the specification of the old hardware, which was usually bought with room for growth that never came.

### The tools

Microsoft's migration hub is Azure Migrate. Its current documentation names the service Azure Catalyst, formerly Azure Migrate, so you may see either name. You deploy a lightweight **appliance**, a virtual machine, in your own network. It discovers servers on VMware, Hyper-V or physical hosts, and continually sends configuration and performance data to the service. The service then produces assessments that give each server a readiness rating, a recommended cloud size and an estimated monthly cost, for targets such as Azure virtual machines, Azure SQL and web apps. It also lets you build a business case comparing the cost of staying with the cost of moving. For places where an appliance is not allowed, a collector tool can take a one-off snapshot.

AWS offers the AWS Application Discovery Service, which collects server data, and AWS Migration Hub, which tracks migrations. Each cloud's tools are free to use or low cost, but the machines they eventually create are not.

### Dependencies, blockers and licences

**Dependency analysis** shows which servers talk to which, and on which ports. This is the most valuable part of discovery. Suppose Fenwick's accounts web server quietly queries a database on another server and reads files from a third. If the web server moves alone, the application breaks, or every request must travel over the link between the office and the cloud, which is slower. Servers that depend on each other should usually move in the same wave, which the next lesson explains.

Assessments also find **blockers**: an operating system too old to be supported, a database version the managed service does not offer, a disk larger than the cloud allows, or software whose licence does not move with it. Licensing deserves attention because it can change the cost a great deal. Azure Hybrid Benefit lets you apply Windows Server and SQL Server licences you already own, which reduces the price of the cloud machine, and AWS has similar bring-your-own-licence options. Check the current terms before relying on them.

Treat all of this as an estimate. An assessment says what a server looks like to a tool. The application owner knows that the quiet server runs the payroll job on the 25th.

### How long to watch, and what about the data

Run discovery for as long as you can, ideally several weeks, so month-end and quarterly peaks are captured. Record every dependency along with the person who confirmed it. Also note the volume of data each server holds. Moving terabytes over a slow link can take days or weeks, and that affects the plan, as lesson 6 shows.

Discovery also finds things nobody knew about. It is common to find a server that someone set up years ago for a one-off job and that is now quietly used by a department, or a machine that is running and consuming power but has had no connections for months. The first is a risk if you move everything else and leave it behind, because something stops working that nobody can explain. The second is a saving, because it can be retired. Both outcomes are reasons to run discovery before you promise a date, and to share its findings with the owners as you go. Sort the results into three piles: workloads that are clearly needed, workloads that are clearly not, and workloads nobody can explain, which need an owner found before anything is decided.

### In practice

- Before running a tool, gather a rough inventory yourself. On a Windows server, these PowerShell commands show the operating system, the memory and processor count, and the ten remote addresses with the most established connections. The last one hints at what the server depends on:

```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version
Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory, NumberOfLogicalProcessors
Get-NetTCPConnection -State Established | Group-Object RemoteAddress | Sort-Object Count -Descending | Select-Object -First 10
```

- On Linux, the first command shows the distribution and version, and the second lists current established TCP connections:

```bash
cat /etc/os-release
ss -tn state established | head
```

- Let the discovery tool run for weeks, not days, and keep the data for the later steps.

### Common mistakes

- Sizing cloud machines from the size of the old hardware instead of measured use.
- Discovering for one day and missing a monthly job.
- Ignoring dependencies, so an application moves and breaks.
- Forgetting data volumes: moving terabytes over a slow link can take days or weeks.
- Never confirming the assessment with the people who use the system.

### Key ideas

- Discovery finds what exists; assessment judges readiness, size and cost.
- Measure performance over weeks, not hours, and size from measured use.
- Azure Migrate (now documented as Azure Catalyst) and the AWS discovery and Migration Hub services automate this.
- Dependency analysis tells you which servers must move together.
- Blockers and licences change the plan and the cost.
- An assessment is an estimate until the application owner confirms it.

### Key terms

- **Discovery**: finding the servers, applications and connections that exist.
- **Assessment**: judging readiness, size and cost for the target cloud.
- **Azure Migrate**: Microsoft's hub for discovery, assessment and server migration.
- **Dependency analysis**: mapping which workloads talk to each other.
- **Appliance**: a VM deployed on-premises that collects discovery data.
- **Blocker**: something found in assessment that stops or complicates a move.

## Lesson 4: Planning waves and cutover

Moving 40 servers at once would be risky and exhausting, so migrations are done in stages. A **migration wave** is a group of workloads that move together in one planned window. This lesson explains how to group workloads into waves, how replication lets a server be copied while it is still running, what a cutover is, and how to prepare one. Each wave teaches you something for the next, which is the main reason to use them. We continue with Fenwick Accountants and its 40 servers.

### Deciding what goes in a wave

Use the dependency map from lesson 3 first. Servers that depend on each other move together, so a wave contains whole applications, not fragments. Then group by business owner, so one department is disturbed once and not five times, and by risk.

Start with a **pilot wave** of low-risk systems, such as a test server or an internal tool nobody depends on at 9 a.m. Its real purpose is not the servers. It is to prove the landing zone, the network link, the tools and your process while mistakes are cheap. Later waves carry more important systems, and the business-critical ones usually go last, when the team has practice. A common error is to put the most important system in the first wave because it is the reason for the project.

### Replication: copying a running server

Moving a server by switching it off, copying the disks and starting the copy would mean days of downtime for a large one. **Replication** avoids that. A replication tool copies the server's disks to the cloud while the original keeps running, then continues to copy every change. When you are ready, the cloud copy is only a few seconds or minutes behind.

Azure Migrate's server migration tool and AWS's migration service for servers work this way. AWS's service is called AWS Application Migration Service, and its current documentation names it AWS Transform MGN. It installs an agent on each source server, does an initial copy and then replicates changes continuously at block level, which means disk block by disk block. Azure uses an appliance or agents, depending on whether the source is VMware, Hyper-V or a physical server.

### Testing before the real move

A **test migration**, also called a test failover or test launch, starts a copy of the replicated server in the cloud, in an isolated network. The original keeps serving users and is not touched. You log on to the copy, check that it boots and that the application runs, and then delete it. The tools let you repeat this as often as needed. It is the cheapest insurance in the whole project: a surprise found during a test is an inconvenience, and the same surprise found during the real cutover is an outage.

### The cutover

**Cutover** is the moment production switches from the old server to the new one. The steps are in a fixed order: stop the application on the source so no more data changes, let the final replication finish, start the cloud copy as the real server, change the name or connection settings so users reach it, and then validate. The downtime window is the time between stopping the source and the new server accepting users, and it is agreed with the business owner in advance.

One detail catches many teams. Users reach a server by name, such as app01.contoso.example, and DNS translates the name to an address. DNS answers are cached for a period called the **time to live (TTL)**. If the TTL is a day, some users keep going to the old address for a day after you change it. Lower the TTL on affected records a day or two before cutover so the change spreads in minutes.

### The runbook and the people

A **runbook** is a numbered checklist for the change: who does what, in what order and how long it should take. Write it, rehearse it on the test copy and keep it open during cutover. Also decide who is told what and when, and who makes the call to proceed or stop. A cutover where nobody is sure who decides is slow.

The people side deserves the same care as the technical side. Tell users well beforehand when the window is, what will be unavailable and who to contact if something looks wrong afterwards. Name one person who decides whether to continue, and make sure that person is reachable throughout. During the window, keep a running log of what was done and when, because if a problem appears two days later, that record is how you work out whether the migration caused it.

### In practice

- A day before the cutover, check what a name resolves to and what its TTL is. Then lower the TTL at your DNS provider:

```powershell
Resolve-DnsName app01.contoso.example -Type A
```

```bash
dig +noall +answer app01.contoso.example
```

Both commands print the address and, on the same line, the remaining TTL in seconds.

- A small cutover runbook:
  1. Confirm backups and a last successful replication.
  2. Announce the start of the window.
  3. Stop the application on the source server.
  4. Run the final sync and start the cloud copy.
  5. Update DNS and connection strings.
  6. Run the validation checks (lesson 5).
  7. Decide go or roll back at a fixed time.
- Keep the source server switched off but intact until the wave is signed off, so you can return to it.

### Common mistakes

- Putting the most critical system in the first wave.
- Splitting dependent servers across waves with no working link between them.
- Starting a cutover with no tested copy and no runbook.
- Forgetting to lower the DNS TTL, so some users reach the old server for hours.
- Deleting the source immediately after cutover.

### Key ideas

- Waves group whole applications by dependency, owner and risk, and each teaches the next.
- A pilot wave of low-risk systems proves the landing zone, link and process.
- Replication copies a running server and keeps the copy nearly current.
- A test migration in an isolated network finds problems without risk.
- Cutover is stop, final sync, start, redirect, validate; lower the DNS TTL beforehand.
- A runbook and a named decision-maker keep the window short.

### Key terms

- **Wave**: a group of workloads migrated in one planned window.
- **Pilot wave**: a first, low-risk wave that proves the process.
- **Replication**: continuous copying of a server's disks to the cloud.
- **Test migration**: starting a replicated copy in an isolated network to check it.
- **Cutover**: the switch of production from the old environment to the new one.
- **Time to live (TTL)**: how long a DNS answer may be cached.
- **Runbook**: a step-by-step checklist for a planned change.

## Lesson 5: Rollback and validation

Every cutover needs two things decided in advance: how you will know it worked, and how you will go back if it did not. A migration that is "finished" because the new server is switched on has not been checked, and a migration with no way back is a gamble. This lesson covers validation, rollback, the decision point that links them and the work after a cutover. We continue with the Fenwick Accountants accounts application, which moved in wave 2.

### What validation really means

**Validation** is checking that the workload works in its new home, as a user would experience it. A running virtual machine proves only that the machine is on. The application can still fail because a connection string points to the old database, a licence server is unreachable from the cloud, or a scheduled job never started.

A good validation list covers the server, the application and the business. Does the server boot, and is its time and name correct? Does the application start? Can users sign in with their normal accounts? Is the data current and complete? Do integrations with other systems work, and do scheduled jobs run? Are backups and monitoring on? Is performance close to or better than before? Write measurable **acceptance checks**, for example "the monthly report for November opens in under ten seconds and totals match the old system", and have the application owner agree to them before the cutover. Then success is a fact, not an opinion.

### Rollback and why it gets harder with time

**Rollback** means returning production to the original environment. It is straightforward in the first hour, when the old server is intact and little has changed. It gets harder with every minute users spend in the new system, because they create new data there. If you roll back after a day of new invoices, you must either copy those invoices back to the old server or accept losing them. So rollback is a decision to make early, with a plan for the data written in the meantime.

For this reason set a **decision point** in the runbook: a clock time by which, if validation has not passed, you roll back. Without one, teams keep fixing problems until the window is gone and users arrive to a half-working system. With one, the call is made by the plan and not by a tired person at 2 a.m. In practice, rolling back means pointing the DNS name at the source server, starting it and telling users. If the cloud copy took any writes, plan the copy-back before the cutover, not during it.

Consider a concrete failure. Fenwick's accounts application moves on Saturday night and the check page returns success on Sunday morning, so the team declares it done. On Monday, staff report that invoices will not print. The cause is a print server that the old machine reached over the office network and the cloud copy cannot see. Nothing on the server was wrong, so no server-level check would have found it. A validation list that included "print an invoice" would have. This is why acceptance checks are written with the application owner, who knows what staff actually do all day, and not only by the person who built the server.

The same Monday shows why a decision point helps. If the team had set 06:00 on Sunday as the point to choose between continuing and rolling back, a failed print test would have forced that choice while the old server was still untouched and the only data written since cutover was a few test records.

### After a successful cutover

When validation passes, the work is not finished. Confirm that monitoring and alerts are set up (modules 47 and 48), that the server is in the backup schedule (module 45), and that tags and cost tracking show who owns the resource. Update the documentation and any records of your servers' configuration. Keep the source server switched off but intact for an agreed period, often a week or two. Only after the business owner signs off should it be **decommissioned**, meaning formally shut down, removed from backups and licences, and disposed of. Deleting too early removes your only way back.

Finally, hold a short review after each wave. What went well, what took longer than planned, which runbook step was missing? Apply the lessons to the next wave. This is why waves exist.

### In practice

- Check from a client machine, not from the server. The first command tests that the HTTPS port answers; the second requests a health page and prints the status code, where 200 means success:

```powershell
# From a client machine
Test-NetConnection app01.contoso.example -Port 443
Invoke-WebRequest https://app01.contoso.example/health -UseBasicParsing | Select-Object StatusCode
```

- Check from the Azure side that the machine is running and tagged. The first query prints the power state, the second prints the tags:

```bash
# Check the new VM is running and tagged
az vm get-instance-view --resource-group rg-migrated --name app01 --query "instanceView.statuses[?starts_with(code,'PowerState')].displayStatus" --output tsv
az vm show --resource-group rg-migrated --name app01 --query tags
```

- Close each wave with sign-off from the business owner before decommissioning anything.

### Common mistakes

- Declaring success because the VM is running.
- Having no rollback plan, or a plan that was never tried.
- No decision point, so a failing cutover drags on.
- Deleting the source server before sign-off.
- Skipping monitoring, backup and tagging because "it is working now".

### Key ideas

- Validate the application from the user's side against checks the owner agreed in advance.
- Rollback is easy early and costly once new data exists, so plan the data path.
- A decision point in the runbook decides go or roll back by the clock.
- After cutover, add monitoring, backups, tags and documentation.
- Keep the source intact until sign-off, then decommission it.
- Review each wave and improve the next.

### Key terms

- **Validation**: checking the migrated workload works as the business needs.
- **Rollback**: returning production to the original environment.
- **Decision point**: the agreed time to choose go or roll back.
- **Acceptance check**: a measurable test the owner agrees means success.
- **Decommission**: formally shutting down and removing the old system after sign-off.

## Lesson 6: Database migration and data transfer options

Servers are often the easy part of a migration. Data is harder because it is large, it keeps changing and a mistake can lose it. This lesson covers how to move databases and bulk files, and how to choose between sending data over the network and shipping it on a device. After it you should be able to estimate a transfer, choose between an offline and an online database migration and explain how to check the result. Our example is Fenwick Accountants' 2 TB accounts database and 10 TB of archived documents.

### Two numbers decide the method

Start with the **size of the data** and the **downtime you can accept**. Everything else follows from them. Fenwick's accounts database can be down for a Saturday night but not for a week, and the document archive is large but nobody changes it.

Fenwick's accounts database holds 2 TB and the business is closed on Sundays. Copying 2 TB takes hours, and the team has a whole closed day. That makes an offline migration a sensible, low-risk choice: stop the application on Saturday night, take a backup, restore it in Azure, test, and reopen on Monday. An online migration would shorten the downtime, but the extra complexity is not worth it when the business can already absorb a day without the system. The method should match the need, not the most impressive option.

### Offline and online database migration

An **offline** migration stops writes, copies the data, and restarts the application against the new database. It is simple and safe, and it needs a downtime window as long as the whole copy takes. Backup and restore is the classic example. It suits small databases or ones with a quiet weekend.

An **online** migration copies the data once while the source keeps running, and then keeps the target in sync by reading the source's changes and applying them, a technique called **change data capture**. At cutover you stop writes briefly, let the last changes arrive and switch over. Downtime drops to minutes, but there is more to set up and watch. The key number to watch is **replication lag**, how far the target is behind the source. Cutting over while the lag is large loses data or forces a long wait.

Microsoft's database migration tooling has changed several times. The standalone Data Migration Assistant, which used to check SQL Server databases for problems before a move, was retired in July 2025, and the classic Azure Database Migration Service was retired in March 2026. SQL Server assessment now sits inside Azure Catalyst (formerly Azure Migrate), so check Microsoft Learn's database migration overview for the current tool before you plan around one. AWS offers AWS Database Migration Service, plus schema conversion tooling. Moving to a managed version of the same database engine, for example SQL Server to Azure SQL Managed Instance, is relatively easy. Moving between engines, such as Oracle to PostgreSQL, also means converting the table definitions and every stored procedure and job that lives inside the database, and that is real work. Check **compatibility** first: the engine version, features and extensions you use, collations (the sorting and comparison rules), and links to other databases. The lesson 3 assessment should have listed them.

### Moving large amounts of files

For bulk files the question is whether the network can carry them in time. The estimate is simple: transfer time equals data size divided by usable bandwidth. Ten terabytes over a 100 Mbps link running at full speed takes about nine days, because 10 TB is roughly 80,000,000 megabits and a 100 Mbps link moves 100 megabits a second. Real links are shared with other traffic and rarely run flat out, so plan for longer.

When the network is too slow, providers ship you a **physical transfer device**. Azure Data Box is a device Microsoft sends to you. You copy your data onto it, ship it back and Microsoft loads the data into your storage account. AWS used to offer the same with its Snow Family, but since November 2025 AWS has stopped offering Snow Family devices to new customers and points them to AWS DataSync for online transfers and AWS Data Transfer Terminal for physical ones. A common pattern is to ship the bulk data on a device and then use the network to send only the changes made since the device was filled. For data that does fit the network, tools such as AzCopy copy files to Azure Blob Storage.

### Trust, but verify

Whatever the method, never trust a copy because it "finished without errors". Compare row counts and checksums between source and target, and run a sample of real business reports against both and compare the answers. Test the entire path first, on a copy of the database, and time it. The measured time, not an estimate from the link speed, sets the real cutover window.

One more point: a failed or partial copy is easy to miss when the volume is large. A transfer can finish while skipping files that were locked or open at the time, or while changing timestamps and permissions. After a bulk copy, compare the file counts and the total size on both sides, and check that permissions and modified dates arrived intact if the business depends on them. For databases, compare the number of rows in each important table, since a missing handful will not show up in a simple size check.

### In practice

- Choose the method with a short decision list:
  - Small database, a downtime window is acceptable: offline backup and restore.
  - Large or busy database, little downtime allowed: online migration with continuous replication.
  - Tens of terabytes of files and a slow link: a shipped device, then an online sync for later changes.
- Copy files to Azure Blob Storage with AzCopy, using a short-lived SAS token (a limited-permission, time-limited key in the URL) and never storing it in a script. `copy` sends everything; `sync` sends only what differs, which is useful for a final catch-up before cutover:

```bash
azcopy copy "/data/exports" "https://<account>.blob.core.windows.net/<container>?<SAS-token>" --recursive
azcopy sync "/data/exports" "https://<account>.blob.core.windows.net/<container>?<SAS-token>" --recursive
```

- Plan the database cutover: stop writes, wait for replication to drain, run validation queries, update connection strings or DNS, then watch the application.
- Keep the source database read-only and intact until the owner signs off, as in lesson 5.

### Common mistakes

- Estimating the copy time from the link speed on paper and never measuring it.
- Choosing an online migration without anyone watching replication lag, then cutting over while it is behind.
- Ignoring schema, stored procedures and jobs when moving between different engines.
- Skipping validation because the copy "finished without errors".
- Putting a SAS token or a database password in a script that goes into source control.

### Key ideas

- Data size and acceptable downtime decide the method.
- Offline migration is simple and needs a long window; online migration needs setup and watching but cuts downtime to minutes.
- Changing database engines means converting schema and code, not only data.
- Time estimates are size divided by real bandwidth; shipped devices handle very large volumes.
- Verify with counts, checksums and real reports, and time a rehearsal.
- Keep secrets out of scripts and keep the source until sign-off.

### Key terms

- **Offline migration**: a migration that stops writes during the copy.
- **Online migration**: a migration that keeps the target in sync with the source until cutover.
- **Change data capture**: reading the source's changes so they can be applied to the target.
- **Azure Data Box**: a physical device Microsoft ships to you to move large amounts of data into Azure.
- **Replication lag**: how far the target is behind the source.
- **SAS token**: a limited, time-boxed key that grants access to Azure storage.
