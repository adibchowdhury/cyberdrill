# Module 45: Disaster Recovery

Module 44 covered backups and restores. **Disaster recovery (DR)** is the bigger question: when something serious goes wrong, such as a dead server, a failed storage array, ransomware or a flooded server room, how fast can the business get working again, and how much recent data can it afford to lose? This module covers the two numbers that answer that, how to plan the order of recovery, how to rebuild a server from nothing (bare-metal recovery), how to write a runbook a tired colleague can follow at 3 a.m., and how to test it all before a real disaster does.

Every lesson uses the same example company: Fabrikam Logistics, a 60-person firm with four servers. HQ-DC01 is its domain controller (it also runs DNS), HQ-FS01 holds shared files, HQ-APP01 runs the order-tracking application, and HQ-SQL01 holds the database behind it. These names are examples.

## Lesson 1: RPO and RTO

On Monday at 10:40 the storage controller in HQ-APP01 fails. Nobody can track orders, and the drivers cannot be told where to deliver. The managing director asks two questions that every disaster produces: "When will it work again?" and "What did we lose?" This lesson is about those two questions. They are measured by two numbers, the recovery time objective and the recovery point objective. The business sets them, and they decide how you build, price and test everything else in this module. By the end you should be able to explain both, work out what a given backup arrangement really delivers, and see why they differ for each service.

### What a disaster is, and why backup alone is not the answer

In IT, a **disaster** is any failure big enough that normal fixes will not do. It does not have to be dramatic. A failed disk array, a server that will not boot after an update, ransomware that encrypts the file shares, a burst pipe over the server room: each takes a service away for longer than the business can accept. **Disaster recovery (DR)** is the preparation for that moment. It covers the decisions made in advance, the copies of data kept, the order in which things are brought back, and the instructions written down so the work can be done under stress.

You already know backups from Module 44, and high availability from Module 42. It helps to keep the three ideas apart. A backup is a copy of your data that you can restore from. High availability keeps a service running when one component fails, for example by failing over to a second cluster node. Disaster recovery is the plan for the failures that high availability did not stop, and it usually uses backups to get there. Having a backup does not mean you have a recovery plan. A backup answers "do we still have the data?" Disaster recovery also answers "how long will it take, in what order, and who does it?"

### The recovery point objective: how much data can you lose

Return to Fabrikam. The order-tracking database is backed up every night at 21:00, and the failure happens at 10:40 the next morning. Everything entered since 21:00, which is more than 13 hours of orders, exists only on the broken machine. If you restore last night's backup, that work is gone.

The **recovery point objective (RPO)** puts a limit on this loss. It is the largest amount of data the business can afford to lose, expressed as a length of time. An RPO of four hours means that after a failure you may lose up to the last four hours of changes, and no more. The name comes from the *recovery point*: the moment in time that your newest usable copy of the data represents. Your recovery point is only as recent as your last backup or replicated copy, so the interval between copies must be no longer than the RPO. A nightly backup can only ever meet an RPO of about 24 hours. To meet an RPO of 15 minutes you need something that copies changes continuously, such as database log shipping or **replication**, which keeps a second copy of the data or virtual machine up to date on another server or at another site.

### The recovery time objective: how long can you be down

The second question is how long the service may stay unavailable. The **recovery time objective (RTO)** is the longest outage the business accepts, measured from the moment of failure until the service is working again. An RTO of four hours means that if HQ-APP01 fails at 10:40, orders must be tracked again by 14:40.

The clock runs for the whole of the outage, not just the restore. Someone must notice the failure, work out what is wrong, decide that restoring is the right response, find the backup, copy it across, start the service and check that it works. A restore that takes ninety minutes of copying can still miss a two-hour RTO once detection, approval and checking are added. This is why you measure real restore times, which Lesson 5 covers, instead of estimating them.

### Where the numbers come from, and what they cost

IT does not choose these numbers alone, because they are really statements about money and risk. The right question for the business is "what does an hour of this service being down cost us, and what does an hour of lost data cost?" Fabrikam's finance lead might say that the order system costs roughly a delivery day's revenue for every few hours it is down, while the payroll system can be offline for two days without anyone noticing. Those answers give different numbers for different services.

Shorter objectives are more expensive. Nightly backups to a disk are cheap. Hourly backups need more storage and a bigger backup window. Replication to a second site needs a second set of hardware or a cloud subscription, plus the network link between them. For a given service you ask the business what the downtime costs, then spend in proportion. An RPO of 15 minutes for a print server would be wasted money, and an RPO of 24 hours for the order database may be a business risk. Write the agreed numbers down for each service in a table the business signs off, so nobody argues about them after the failure.

### Objectives are targets until you test them

An RPO or RTO is a promise, and a promise you have never tried is a guess. The backup might be missing the data volume. The restore might take five hours because the backup disk is slow. You only learn whether the targets hold by restoring in a controlled test and timing it, which is the subject of Lesson 5. Until then, treat the numbers as goals you are working toward, and be honest with the business about which ones you have proved.

### In practice

- Work out what your backups really give you. If backups run at 21:00 and the server dies at 16:00, you lose 19 hours of data. That fails an RPO of four hours.
- Check when the last backup actually succeeded, so you know your real recovery point today. `Get-WBSummary` is a Windows Server Backup cmdlet that reports the history of backups on the computer, including the last successful one:

```powershell
Get-WBSummary
```

Look for the last successful backup time in the output. The gap between that time and now is your current exposure: it is how much you would lose if the server failed this minute.
- Write the numbers per service in a table that the business approves:

| Service | RPO | RTO | How it is protected |
| --- | --- | --- | --- |
| HQ-FS01 file shares | 4 hours | 8 hours | Backup every 4 hours |
| HQ-SQL01 order database | 15 minutes | 2 hours | Replication plus nightly backup |
| Print server | 24 hours | 1 working day | Nightly backup, rebuild from script |

### Common mistakes

- Setting the RPO and RTO in the IT department without asking the business, then being blamed when a restore takes longer than anyone hoped.
- Promising a one-hour RTO when copying the backup alone takes five hours. Measure restore times.
- Counting only the restore. Detection, approval, finding the media and verifying all use the RTO clock.
- Giving every service the same expensive objectives, or the same cheap ones, instead of matching each to its importance.

### Key ideas

- Disaster recovery is the plan for getting a service back after a failure that high availability did not cover. A backup is only one part of it.
- RPO is the most data loss the business accepts, measured as time. Your backup or replication interval must be shorter than it.
- RTO is the longest outage the business accepts. It includes detection, decisions and checking, not just the restore.
- The business sets the numbers by weighing the cost of downtime against the cost of protection, one service at a time.
- The objectives are targets until a timed test shows you meet them.

### Key terms

- **Disaster recovery (DR)**: the plan and tools for restoring service after a serious failure.
- **RPO (recovery point objective)**: the most data loss, in time, that the business accepts.
- **RTO (recovery time objective)**: the longest downtime that the business accepts.
- **Recovery point**: the moment in time your latest usable copy of the data represents.
- **Replication**: continuously copying data or a virtual machine to another server or site.

## Lesson 2: Recovery planning

Imagine that the whole of Fabrikam's server room loses power and the storage does not survive. Four servers are gone. You have backups of all of them and only one pair of hands. Which do you restore first? If you start with the order application, you will discover that it cannot sign anyone in, because the domain controller it depends on does not exist yet. A recovery plan answers this question before anything breaks. It decides what comes back first, who does it and what they will need, so that the first hours of a crisis are spent working rather than arguing. In this lesson you will learn how to decide the order, how to assign people, and what to prepare in advance.

### Finding out what matters: the business impact analysis

You cannot rank services by guesswork. The way to rank them is a **business impact analysis (BIA)**. For each service you record what the business does with it, who depends on it, what it costs when it is unavailable, and how long it can be unavailable before the damage becomes serious. The RPO and RTO values from Lesson 1 come straight out of this study.

For Fabrikam, the analysis might show that the order-tracking system stops deliveries within the hour, the file server causes irritation but little loss for a day, and the old archive server is needed once a month. It is also where you discover hidden dependencies, such as the fact that the order system needs the database server, the domain controller, the DNS service and the network link to the delivery partners all working at once.

### Recovery order follows dependencies

Services rest on one another. A file server needs the network to be reachable and Active Directory to check who may open files. An application needs its database. A database needs the operating system and storage underneath it. Restore in the wrong order and the thing you restore cannot start, or starts but fails.

So the recovery order follows **dependency order**: what other things need comes first. For a small office it usually looks like this:

1. The network: switches, firewall and internet link.
2. The domain controller and DNS (HQ-DC01, from Modules 25 and 29). Almost everything else signs in through Active Directory and finds other machines through DNS.
3. Core servers that others use: DHCP, file and print services, and the database server.
4. Applications that sit on top of those, such as the order-tracking server.
5. Remote access, and finally the workstations.

If the domain controller is the only one in the office, nothing else works properly until it is back. This is one good reason to run a second domain controller: it turns a disaster for authentication into an ordinary failure.

### Tiers decide where the first hours go

Dependency order tells you what must precede what. **Tiers** tell you what matters most. Group your services by how quickly they are needed. Tier 1 is critical: the business stops without it, and it gets the first recovery effort and the tightest RPO and RTO. Tier 2 is important but can wait several hours. Tier 3 can wait a day or more. Dependencies override tiers when they conflict, because a tier 1 application cannot run until the tier 2 service it depends on is back. In practice this means a tier 1 application pulls its dependencies up into the first group to restore. Fabrikam's database and domain controller are tier 1 for exactly that reason, even though staff never think of a domain controller as "the business".

### Choosing how each tier recovers

Different tiers deserve different methods, because speed costs money. There are three common ways to get a server back. You can **restore from backup**, which is cheap but takes as long as copying the data takes. You can **replicate** the server to a second location so that a ready copy can be started, for example with Hyper-V Replica or Azure Site Recovery. This is much faster and costs more. Or you can **rebuild from automation**, installing the operating system and applying a saved configuration script, then restoring only the data. This suits servers with little unique state, such as a print server. Fabrikam might replicate the database, restore the file server from backup and rebuild the print server from a script.

Different disasters also call for different plans. A single failed disk is a small event. A failed virtualisation host takes down several servers at once. Losing the whole building needs a place to recover to. Ransomware is a special case: if the attackers encrypted the servers, restoring over them without removing the cause simply gets them encrypted again. After ransomware you restore into clean systems and confirm that the backups themselves were not touched, which is a reason to keep at least one copy that attackers cannot reach from the network.

### People, roles and what the recovery needs

A plan lists people as well as systems. It says who can declare a disaster, because starting a recovery has costs. It says who does the technical work, who is the backup person if the first is on holiday, and who talks to the business and customers so the technicians are not interrupted. Contact details must be reachable without the failed systems: a mobile number in a company directory stored on the dead file server is no use.

The plan also lists what recovery physically needs: where the backup media or storage is, the installation media for Windows Server, drivers for storage and network hardware, licence keys, and the passwords and encryption keys needed to open the backups. Keep a copy of this plan, the contacts and the key credentials **outside** the environment they protect, for instance a printed copy in a safe and a copy on a separate, secured service. A plan that exists only on the server it is meant to rescue cannot be read when you need it.

### In practice

- Keep a facts sheet for every server, so a rebuild does not depend on memory. These commands collect the basics, and you can save the output with the plan:

```powershell
Get-ComputerInfo | Select-Object CsName, OsName, OsVersion
Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress
Get-Disk
```

`Get-ComputerInfo` returns the computer name and Windows version. `Get-NetIPAddress` lists IPv4 addresses per network adapter, which you need to give a rebuilt server its old address. `Get-Disk` lists the physical disks and their sizes, which tells you what replacement disks must be at least as large as.
- Review the plan whenever a server is added, retired or changes role, and put a date on every revision.
- Print the recovery order and the contact list. In an outage, a sheet of paper is one thing that is certain to open.

### Common mistakes

- Writing the plan once and never updating it after servers are added or retired.
- Storing the plan and credentials only on systems that a disaster would take down.
- Forgetting dependencies, such as DNS or a licence server, so a restored application cannot start.
- Planning only for one failed server, with no thought for losing the whole site.

### Key ideas

- A business impact analysis lists what each service is worth and what its downtime costs. It is the source of the RPO and RTO values.
- Recovery happens in dependency order: network, then Active Directory and DNS, then core servers, then applications, then workstations.
- Tiers rank services by urgency. Dependencies can pull a lower tier forward when a critical service needs it.
- Choose the method per tier: restore from backup, replicate, or rebuild from automation. Ransomware needs clean systems and untouched backups.
- The plan names people and roles and lists what recovery needs, and it is stored where a disaster cannot take it away.

### Key terms

- **Business impact analysis (BIA)**: the study of what each service is worth and what its downtime costs.
- **Dependency order**: the order of recovery that respects what depends on what.
- **Tier**: a group of services with the same recovery priority.
- **Replication**: continuously copying data or a virtual machine to another location.

## Lesson 3: Bare-metal recovery

HQ-APP01 will not start. The system drive has failed, so there is no operating system, no application and no settings, and the data is on a separate set of disks. You could install Windows Server from scratch, reinstall the application and configure everything by hand, but that takes a day and depends on someone remembering every setting. **Bare-metal recovery (BMR)** is the faster way. You restore the entire server, meaning the operating system, its settings, the applications and the data, from a backup onto new or empty hardware. This lesson teaches how a bare-metal backup differs from an ordinary one, how the restore works, and how to check that the rebuilt server is healthy.

### What a bare-metal backup contains

A backup of your documents folder is not enough to rebuild a server. The machine cannot start without its boot files and the operating system volume. A bare-metal backup therefore includes the **critical volumes**: the volumes that hold the operating system and anything needed to start it. In the Windows Server Backup wizard this is the **Bare metal recovery** choice. On the command line, `wbadmin start backup` has the `-allCritical` option, which Microsoft describes as including all critical volumes, the ones that contain the operating system's state. It only works together with `-backupTarget`, and the target cannot be one of the volumes being backed up.

This is why a fileserver that has only had its data volumes backed up cannot be rebuilt this way. The data is safe, but there is no system image to restore, and you are back to reinstalling Windows. The backup the recovery depends on must be taken in advance, regularly, and kept somewhere you can reach from a bare machine.

### How the restore works

You cannot restore the system volume while Windows is running from it, so the restore runs from outside the broken installation. You boot the server from the Windows Server installation media and, instead of installing, choose **Repair your computer**. This starts the **Windows Recovery Environment (WinRE)**, a small repair copy of Windows that runs from the media. From it you choose **Troubleshoot** and then **System Image Recovery**. The wizard finds the backup on a disk or network share, you pick the version, and it writes the volumes back.

The command-line version of the same step is `wbadmin start sysrecovery`. Microsoft's documentation says it must be run from the recovery environment, and that it is not shown in the normal `wbadmin` help. Its main parts are `-version` (which backup, in `MM/DD/YYYY-HH:MM` form), `-backupTarget` (where the backups are), `-machine` (which computer's backups, needed when you give a target), `-restoreAllVolumes` (restore data volumes as well, otherwise only the critical volumes come back) and `-recreateDisks`, which sets up the disks as they were when the backup was taken. That last option is dangerous. Microsoft warns that it deletes all data on the volumes that hold operating system components and may delete data on data volumes too. If you want to protect a data disk, `-excludeDisks` leaves chosen disks alone, but only together with `-recreateDisks`.

### Hardware, disk size and drivers

Where you restore to matters. The new disks must be at least as large as the originals. If the hardware is different from the original, Windows may not find the storage controller or network card, because the backup holds the old machine's driver choices. In the recovery environment you can load drivers for the new hardware before you restore, which is why the plan lists drivers as something to keep ready. A virtual machine is easier, because its virtual hardware is the same each time. This is one reason many organisations run servers as virtual machines.

### Domain controllers need extra care

A domain controller (Module 25) is not an ordinary server. Active Directory keeps the same data on several domain controllers, and they keep each other up to date by replicating changes. If you restore an old copy of a domain controller and simply start it, it carries an out-of-date copy of the directory into a domain that has moved on. This can cause replication problems and inconsistent data. For this reason, restoring a domain controller is done in **Directory Services Restore Mode (DSRM)**, a special start-up mode in which Active Directory is offline so that the database can be restored safely. You set the DSRM password in Module 25, and it is worth knowing where it is written down before you need it. Follow Microsoft's Active Directory restore guidance for the steps. When another domain controller is still healthy, the simpler path is often to build a new domain controller and let it replicate from the healthy one, instead of restoring.

### Checking the result

A restore that finishes is not yet a recovery. Before handing the server back, confirm that it starts, has the right computer name and IP address, belongs to the domain, and that its services and data are fine. A restored server can lose its trust relationship with the domain, because it carries a machine password that the domain may have changed since the backup. `Test-ComputerSecureChannel` checks that trust and can repair it. Run it on a member server, not on a domain controller: Microsoft says it returns false errors there, and tells you to use `netdom.exe` or `nltest.exe` for domain controllers. Then open the application and read the data, as a user would.

### In practice

- Take a bare-metal backup of the critical volumes to an external disk (here E:), without prompts:

```powershell
wbadmin start backup -backupTarget:E: -allCritical -quiet
```

- List the backups on that disk, so you have the version identifier for the restore. You can run this on a working server or in the recovery environment:

```powershell
wbadmin get versions -backupTarget:E:
```

- Restore from the recovery environment's command prompt. The version comes from the list above:

```powershell
wbadmin start sysrecovery -version:12/16/2026-21:00 -backupTarget:E: -machine:HQ-APP01 -restoreAllVolumes -recreateDisks -quiet
```

`-recreateDisks` repartitions the new disks to match the originals and erases them. Do not run it against a disk that holds data you want to keep. Add `-excludeDisks` with the data disk identifiers, taken from `wbadmin get disks`, to protect such a disk.
- Afterwards, check the result:

```powershell
Get-ComputerInfo | Select-Object CsName, CsDomain
Get-NetIPAddress -AddressFamily IPv4
Test-ComputerSecureChannel -Verbose
Get-Service | Where-Object Status -eq 'Stopped' | Where-Object StartType -eq 'Automatic'
```

The first two show the name, domain and addresses. `Test-ComputerSecureChannel` returns True when the trust with the domain is healthy. If it fails, `Test-ComputerSecureChannel -Repair -Credential (Get-Credential)` repairs it. The last command lists services that are set to start automatically but are stopped, which are the first things to look into.

### Common mistakes

- Backing up only data volumes, then finding there is no system image to restore.
- Pointing `-recreateDisks` at the wrong disk and wiping data you wanted to keep.
- Restoring onto a smaller disk than the original.
- Forgetting drivers for the storage controller or network card when the hardware is different.
- Restoring a domain controller like an ordinary server, without DSRM.

### Key ideas

- A bare-metal backup includes the critical volumes, so the server can start. Without it you can only reinstall.
- You restore from outside the installed system: boot the installation media, open WinRE, and use System Image Recovery or `wbadmin start sysrecovery`.
- `-recreateDisks` erases disks. `-excludeDisks` protects the ones you name, and only works with it.
- New disks must be at least as large as the originals, and different hardware may need drivers loaded first.
- Domain controllers are restored in DSRM, or replaced by building a new one that replicates from a healthy one.
- Verify name, address, domain trust, services and data before declaring the server recovered.

### Key terms

- **Bare-metal recovery**: rebuilding a whole server from backup onto empty hardware.
- **Critical volumes**: the volumes that hold the operating system and what it needs to start.
- **Windows Recovery Environment (WinRE)**: the repair environment you boot from the installation media.
- **System Image Recovery**: the WinRE tool that restores a full system backup.
- **Directory Services Restore Mode (DSRM)**: the special start-up mode used to restore Active Directory.

## Lesson 4: Recovery runbooks

It is 03:10 on a Sunday and HQ-APP01 is down. The administrator who built it is on a plane. The person on call knows Windows well but has never seen this server's backup disk or its settings. Whether the business is back by Monday morning depends on one thing: whether somebody wrote down exactly what to do. A **runbook** is that document. It is the step-by-step instruction for one recovery, written so that someone who did not build the system can follow it under pressure. The plan from Lesson 2 says what to recover and in what order. The runbook says how, one step at a time. In this lesson you will learn what a good runbook contains, how to write steps that can actually be followed, and how to keep the runbook trustworthy.

### One runbook per service

A single huge document that covers everything is hard to search at 3 a.m. and hard to keep up to date. Write one runbook for each server or service, short enough to read through before starting. Fabrikam would have one for the domain controller, one for the file server, one for the application server and so on. Each can then be tested, timed and corrected on its own, and the plan simply points to the right runbook for each stage of the recovery order.

### What every runbook states

A good runbook opens with the facts a person needs before they touch anything. It says what it is for and who owns it, so people know whom to ask and who must keep it current. It repeats the RPO and RTO for the service, so the reader knows how urgent the job is and how much data loss is expected. It lists what you need before you start: the installation media, the backup disk and where it is kept, the local administrator password and how to get it, and any drivers or licence keys. Without that list, step one is a search for the backup disk.

After that come the numbered steps, then **verification**: the checks that prove the recovery worked, such as which services must be running and which test the application must pass. It ends by saying who to tell when the work is done. The goal is that someone competent but unfamiliar can follow it from the first line to the last without guessing.

### Writing steps people can follow

A step must be something a person can do. "Restore the backup" is not a step, because it hides every decision. A real step names the exact tool, option, location and name: "Run `wbadmin get versions -backupTarget:E:` and note the newest version identifier." Use the real server names, drive letters, IP addresses and paths, because at 3 a.m. nobody should have to work out what "the usual disk" means.

Use plain words for decisions. Real recoveries branch: sometimes the backup is there and sometimes it is not. Tell the reader what to do in each case, for example "If the version list is empty, stop and call the backup owner." Say what a wrong turn looks like too, and when to ask for help instead of pushing on, because a half-finished restore can make things worse. Where an action cannot be undone, such as wiping a disk, put a warning in the step itself.

### Where runbooks live, and keeping them true

A runbook is no use if it was stored on the server that has just died. Keep copies where a disaster cannot reach them: a printed set, an offline copy, or a system on separate infrastructure. Put a date and version on each, so the person holding a paper copy can tell whether it is the latest.

Ask someone who did not write a runbook to try it, ideally on a test machine, while the author watches and stays silent. Every question the tester asks marks a place where the text assumed knowledge it did not give. This is the quickest way to find the shortcuts and unexplained names that the author can no longer see.

Then keep them true. The first time anyone follows a new runbook, it will turn out to be missing something: a driver, a password, a step that everyone had assumed. Update the runbook after every test and after every real recovery, and record the date. A runbook that was right two years ago and has not been touched since is a risk, because people trust it.

### In practice

Here is a short runbook for HQ-APP01, the application server from this module's example. Notice the exact names, the location of the things needed, the decision point and the verification step:

```text
Runbook: Rebuild HQ-APP01 (bare-metal recovery)
Owner: Server team          Target: RTO 4 hours, RPO 24 hours
Version: 2026-12-16
Needs: Windows Server install media, backup disk E: (safe in rack B),
       local admin password (sealed envelope in the IT safe)

1. Declare the incident and note the start time.
2. Replace or wipe the failed system drive. Keep the data drives.
3. Boot from the install media: Repair your computer > Troubleshoot >
   System Image Recovery. Choose the latest backup on E:.
4. Restore the system volume only. Do NOT tick "Format and repartition disks".
5. Reboot. Sign in with the local administrator account.
6. Check: name HQ-APP01, IP 192.168.10.20, joined to the domain.
   Run: Test-ComputerSecureChannel -Verbose
7. Check the services that must be running and open the application.
8. Tell the IT Director that service is restored and note the end time.
If step 3 finds no backups: stop and call the backup owner.
```

Time each step during a test run and write the minutes beside it. Added up, those minutes are your measured recovery time, which you can compare with the RTO.

### Common mistakes

- Writing steps only the author understands, with undefined names and shortcuts.
- Leaving out where the media, keys and passwords are kept.
- Never testing the runbook, so a missing step shows up at the worst moment.
- Storing the only copy on the server being recovered.

### Key ideas

- A runbook is a step-by-step procedure for one recovery. Write one per service, short enough to follow under pressure.
- It states its purpose, owner, RPO and RTO, what you need first, numbered steps, verification and who to tell.
- Steps use exact commands, names, addresses and locations, and handle decisions and failures in plain words.
- Keep copies where a disaster cannot reach them, and date every version.
- Update the runbook after every test and every real recovery.

### Key terms

- **Runbook**: a step-by-step recovery or operations procedure.
- **Decision point**: a step where the next action depends on what you see.
- **Verification**: the checks that prove the recovery worked.
- **Version**: the dated revision of a document, so you know you have the latest.

## Lesson 5: Disaster recovery tests

Fabrikam has a recovery plan, backups that report success every night, and a neat runbook. Then a real failure happens, and the restore stops at step 3 because the backup disk was encrypted with a key that nobody wrote down. Every part looked fine on paper. A plan that has never been tested is a guess, and testing is the only way to turn it into something you can rely on. Tests show whether you can really meet your RPO and RTO, and they find the missing step while finding it costs nothing. This lesson teaches the kinds of test, how to run one safely, and what to record.

### A ladder of tests

Tests range from cheap and shallow to expensive and convincing, and a sensible programme uses all of them.

The cheapest is the **tabletop exercise**. The team sits around a table with a scenario, such as "HQ-FS01 has failed and the backup disk is unreadable", and talks through what each person would do. Nothing is touched. It finds gaps in the plan and in the people side: nobody knows who may declare a disaster, or two people believe the other one has the password.

Next is the **walkthrough**, where someone follows the runbook step by step without changing anything, checking that each step makes sense and each item it names exists. It catches a runbook that points to a drive letter or a folder that no longer exists.

Then comes the **restore test**, from Module 44: you actually restore a backup to somewhere separate and check that the data opens. It proves the backup is usable, though not that the whole service comes back.

At the top is the **full DR test**, also called a failover test, where an entire service is brought up in the recovery location or on rebuilt hardware as it would be in a real disaster, and people use it. This is the only test that really proves your RTO, because it exercises everything: the media, the passwords, the order of steps, the drivers and the people.

### Test without hurting production

A restored copy of a server has the same name, the same IP address and the same domain identity as the live one. If you start it on the production network, two machines claim the same address, and a restored domain controller may start replicating with the real ones. So run restore tests on an **isolated network**, one with no route to production. With Hyper-V (Module 39), a **private** virtual switch does this: virtual machines connected to it can talk to each other and nothing else. You can restore a copy of HQ-APP01 as a virtual machine, attach it to that switch, and see whether it starts and what it needs, without putting the real server or its users at risk. If the application needs a domain controller to sign in, restore a copy of that onto the same isolated switch too, which also tests your recovery order.

### Measure, record and compare

A test with no measurements teaches little. Before starting, note the time. During the test, record how long each step takes, and write down every surprise: a missing driver, an unclear instruction, a password in the wrong place. At the end, compare the results with the targets. The measured recovery time is your real RTO. The age of the data you restored, compared with the moment of failure you simulated, is your real RPO. If the targets are 4 hours and 24 hours and you measured 3 hours 20 minutes and 6 hours, you have met them, with evidence. If you measured 7 hours, you have learned that the plan cannot meet the RTO, and you can now decide with the business whether to spend money to speed it up or to accept the longer target.

### Failure is a good result

If a test goes wrong, that is the test doing its job. A problem found in a scheduled test costs an afternoon. The same problem found during a real outage costs money, customers and reputation. Treat each failure as a defect to fix. Fix the runbook, add the missing driver to the media, store the key with the backup, and then test again to confirm the fix works. Record what went wrong and what you changed, so the same lesson is not learned twice.

### How often

Environments change: servers are added, software is upgraded, staff move on. A test result from two years ago says little about today. Test key systems at least once a year, and again after big changes such as a new storage system or a migration. Rotate which service you test, so that over time every tier gets its turn, and do tabletop exercises more often because they are cheap. Staff changes are a reason to test as well: a runbook that worked when the person who built the server followed it may fail when a new colleague does, and only a test with that colleague shows it.

### In practice

- Give a restored test copy a private network. Create the switch once and connect the test machine to it:

```powershell
New-VMSwitch -Name "DR-Test" -SwitchType Private
Connect-VMNetworkAdapter -VMName "HQ-APP01-TEST" -SwitchName "DR-Test"
```

`New-VMSwitch` with `-SwitchType Private` creates a switch that connects only the virtual machines attached to it. `Connect-VMNetworkAdapter` attaches the test machine's network adapter to that switch, so the restored server cannot reach production.
- Time the recovery with a stopwatch and summarise it in a test report:

| Item | Result |
| --- | --- |
| Target RTO | 4 hours |
| Measured recovery time | 3 hours 20 minutes |
| Data loss (RPO measured) | 6 hours, target was 24 hours |
| Problems found | Storage driver missing, added to runbook |
| Actions | Update runbook step 3, retest in 3 months |

- Update the runbook in the same sitting, while the details are fresh, and put the date on it.

### Common mistakes

- Testing only the backup job, which reported success, and never a real restore.
- Running a test on the live network, so the restored copy conflicts with the production server.
- Testing once and never again, while the environment keeps changing.
- Not writing down what went wrong, so the same problem returns next time.

### Key ideas

- An untested plan is a guess. Tests show whether you meet the RPO and RTO and find missing steps cheaply.
- The ladder runs from tabletop exercise, to walkthrough, to restore test, to a full failover test, which alone proves the RTO.
- Run restore tests on an isolated network so the copy cannot clash with the live server.
- Measure times, record problems and compare the results with the targets.
- A failed test is a good result when you fix what it found and retest. Test key systems at least yearly and after big changes.

### Key terms

- **Tabletop exercise**: a discussion-based test of the plan.
- **Walkthrough**: reading through the runbook step by step.
- **Failover test**: running a service from its recovery copy to prove it works.
- **Isolated network**: a test network with no route to production.
