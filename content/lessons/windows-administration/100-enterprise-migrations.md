# Module 100: Enterprise Migrations

Migrations are where careful administrators earn their reputation. Moving a file server, upgrading a domain, shifting an application or merging two organizations all touch things people depend on every day, and users notice only when it goes wrong. This module teaches the shape of a safe migration: planning, server upgrades, domain moves, application moves, a cutover with a tested rollback, and the larger consolidations that follow mergers. The examples use an imaginary company, Harbor Logistics, with a Finance file server called FS01 that has to be replaced.

## Lesson 1: Plan a migration

Harbor Logistics' Finance team keeps its files on FS01, a server that is out of support and slowing down. You have been asked to move everything to a new server, FS02, "over a weekend". That sentence hides a dozen questions. What exactly is on FS01? Who and what uses it? What happens if Monday morning arrives and the files are not there? A **migration** is the controlled move of a service, its data and its users from one system to another. Most migrations that fail were planned badly, not executed badly. This lesson shows how to plan one so that each of those questions has an answer before you touch anything.

### Discovery: find out what you are really moving

**Discovery** is gathering facts about the current environment, and it is the cheapest step in the whole project. A surprise found during discovery costs an afternoon. The same surprise found at cutover costs an outage. For FS01 you need to know how much data there is, how it is shared, who has permission to what, and what depends on the server by name.

The dependencies are what catch people out. Users map drive letters through Group Policy. Scripts and applications contain paths such as `\\FS01\Finance\Reports`. A backup job points at the server. A scheduled task copies a file into a folder every night under a service account that nobody has documented. None of these is visible in the file system, so discovery means looking in Group Policy, in scheduled tasks, in the backup system's job list, and asking the people who use the share what they actually do with it. Ask the business owner too, since they will know about the monthly report that runs only on the last working day.

### Scope, success criteria and strategy

Next, write down in plain words what the project will deliver and how everyone will know it worked. For Harbor that could be: "All Finance files and permissions are on FS02, the shares are reachable under the same names, nothing is lost, and Finance can work normally on Monday." These are your **success criteria**, and they stop an argument later about whether the job is finished. Scope also says what is not included, so that a request to also clean up old folders does not sneak in.

Then choose a **strategy**. There are four common ones. An **in-place upgrade** changes the existing system, for example by upgrading its operating system. A **side-by-side** migration, also called a swap, builds a new system next to the old one and moves the data and users across. **Lift and shift** moves a system as it is onto new infrastructure, such as a virtual machine or a cloud service. A **rebuild** installs everything cleanly and restores only the data. For servers, side-by-side is usually the safest, because the old system stays untouched and available if something goes wrong. In-place is quicker but leaves you with nothing to go back to if it fails halfway.

### Timeline, communication and rollback

A realistic timeline has several parts. Announce a **freeze** on unrelated changes to the affected systems, so that you are not chasing a moving target. Run a **pilot**, a trial migration with a small, friendly group such as the IT team, a week or so before the main move. Agree a **cutover window**, the time when users switch over, with the business so that it avoids month-end close. Plan communication as carefully as the technical work: who is told what, when, and who they contact if something is wrong. Users who are warned on Monday and reminded on Friday treat the weekend work as a normal event. Users who are not warned treat a missing drive letter as an outage.

The part most plans skimp on is the way back. A **rollback plan** says exactly how to return to the old system and when it is no longer possible, for example once users have saved new files on FS02 that FS01 does not have. List the risks, such as the copy overrunning the window, and what you will do about each. Finally, raise the plan through the change management process from Module 96, with the written plan attached, so that approval is recorded and the right people know the date.

### Estimate time honestly

Most migration timelines fail on one number: how long the copy takes. Work it out instead of hoping. Harbor's 3.2 TB over a link that sustains about 100 MB per second is roughly nine hours of pure copying, and that assumes the disks and the network keep up. Millions of small files copy far more slowly than a few large ones, because each file has overhead. So measure a sample copy during the pilot, scale it up, and add a margin. If the figure does not fit the window, that is a reason to pre-seed the data in advance, which a later lesson explains, and not a reason to cut corners on checking.

### In practice

- A short migration plan for Harbor, to attach to the change request:

```text
Goal:      Move FS01 (Finance) to FS02 by Sunday 06:00.
Scope:     3.2 TB data, 14 shares, NTFS permissions, DFS namespace.
Strategy:  Side-by-side. FS01 kept read-only for 14 days after cutover.
Pilot:     IT team shares, week before.
Timeline:  Mon-Fri pre-seed copy; Fri 18:00 final sync; Sat cutover.
Rollback:  Repoint DFS target to FS01 before Sunday 06:00.
Comms:     Notice to Finance Mon; reminder Fri; confirmation Sun.
Owner:     File server lead.   Approver: Change board.
```

- Discovery commands for a file server. `Get-SmbShare` lists the shares the server offers; filtering on `Special -eq $false` hides the built-in administrative shares such as `C$`. The second command adds up the size of every file under the data folder:

```powershell
Get-SmbShare | Where-Object Special -eq $false
Get-ChildItem D:\Finance -Recurse -File | Measure-Object Length -Sum
```

- Check dependencies: mapped drives in Group Policy, scripts, applications that use UNC paths (names of the form `\\server\share`), and backup jobs. Record each one with the person who owns it.

### Common mistakes

- Starting the work before the scope is agreed.
- Ignoring dependencies such as scripts with hard-coded server names.
- Writing a rollback plan that was never tested or thought through.
- Not telling users, so the first they hear is a failure.

### Key ideas

- Discovery finds what exists and what depends on it, while surprises are still cheap.
- Success criteria and scope, in plain words, define when the job is done.
- Side-by-side is usually the safest server strategy because the old system stays intact.
- A freeze, a pilot, an agreed window and clear communication make the cutover routine.
- A written rollback plan, with the point of no return, goes into the change request.

### Key terms

- **Discovery**: gathering facts about the current environment.
- **Side-by-side migration**: building a new system and moving to it, leaving the old one intact.
- **In-place upgrade**: upgrading the existing system's operating system.
- **Lift and shift**: moving a system unchanged to new infrastructure.
- **Pilot**: a trial migration with a small group.
- **Freeze**: a period with no unrelated changes.

## Lesson 2: Server upgrades

Harbor's FS01 runs a Windows Server version that has reached the end of its support. The vendor no longer issues security updates for it, so the server is a growing risk and an audit finding. Every server eventually reaches that point. The question is not whether to move forward, but how. There are two routes: upgrade the operating system on the same machine, or build a new server and move the work onto it. This lesson explains how each works, what to check first and how to prove afterwards that the new server behaves like the old one.

### Two ways forward

An **in-place upgrade** runs Windows Server Setup on the existing installation. Roles, settings and data stay where they are, and the version changes underneath them. It is attractive because the name, address and configuration do not change. But Windows Server only supports upgrades along defined paths. The versions you can jump from, and the editions and languages allowed, differ for each release, and Microsoft's documentation lists them. If you take an unsupported path, the upgrade may refuse to start, or worse, appear to work and leave problems behind. The larger risk is that an in-place upgrade changes the only copy of the system. If it fails halfway, you are restoring from backup.

A **migration** builds a new server running a current version, then moves roles and data to it. It takes longer, but it carries none of the old server's accumulated problems with it, such as abandoned software and half-removed roles. And it gives you the best rollback there is: the old server is untouched, so going back means pointing users at it again. For most production servers, migration is the better default, and in-place is kept for cases where the application vendor supports it and the downtime is acceptable.

### Tools that help

Windows Server includes tools for moving things. The **Windows Server Migration Tools** are a set of PowerShell cmdlets for moving certain roles and features between servers, and Microsoft documents which source versions and roles they support. **Storage Migration Service** moves file data, shares and security settings, and can also transfer the old server's identity. You install it on an **orchestrator** server, create a job that **inventories** the source, **transfers** the data to the destination, and finally performs a **cutover** in which the new server takes over the old server's name and IP address, so that users and scripts keep working without changes. Always check the supported source versions in Microsoft's documentation before you plan around it, since they change between releases.

### Prepare before you change anything

Every upgrade starts with the same checks. Confirm with the vendor that each application on the server supports the new version, because this is the most common reason an upgrade fails in practice. Check that the hardware or virtual machine meets the new version's requirements, and update firmware and drivers. Take a **backup** and, importantly, check that it can be restored. For a virtual machine, a **checkpoint** (a snapshot of its state) is a useful short-term safety net just before a change, but it is not a backup, because it lives with the machine and slows it down if kept for long. Finally, practise on a **clone** of the server, a copy built from backup in an isolated network, so that you meet problems on the clone and not on the real thing.

Domain controllers deserve a special rule. Rather than upgrading them in place, add new domain controllers running the newer version, move their roles across and retire the old ones. The next lesson covers this in detail. Also avoid leaving a domain running a mixture of old and new versions for long, since each extra version is something else to support and secure.

### Prove it worked

After the upgrade, verify rather than assume. Check that roles and services start, that the event logs contain no new errors, that backups run and can be restored, that monitoring reports the new version, and that a real user can reach their data. Update the documentation and the asset inventory at the same time, otherwise they describe a server that no longer exists. Finally, leave a note of the date and the version in the change record. If a problem appears weeks later, you will want to know exactly what changed and when, and a record written during the work is far more reliable than one reconstructed afterwards.

### Decide between the routes with a few questions

A short set of questions usually settles the choice. Does the application vendor support an in-place upgrade of this exact version? Is the server a virtual machine that you can clone and test? How long can the business tolerate it being offline, and can you afford a rebuild in that time? Is the server old enough that you would rather not keep its history? If the answers are "the vendor says no", "we cannot clone it" or "we need a clean start", migrate. If the server is a simple, well-understood virtual machine with a vendor-approved path and a good backup, an in-place upgrade can be a sensible shortcut. Write down the answer and the reason, so that the next administrator can see why it was chosen.

### In practice

- Pre-upgrade checks. `Get-ComputerInfo` reports the operating system, version and edition, `Get-WindowsFeature` lists installed roles and features so you know what must work afterwards, and `Get-Volume` shows free space, which Setup needs:

```powershell
Get-ComputerInfo | Select-Object OsName, OsVersion, WindowsEditionId
Get-WindowsFeature | Where-Object InstallState -eq 'Installed'
Get-Volume | Select-Object DriveLetter, SizeRemaining, Size
```

- Storage Migration Service at a high level: install it on an orchestrator server, create a job that inventories the source, transfer the data to the destination, then cut over so the destination takes the source's name and address.
- After the upgrade verify: roles start, the event logs are clean, backups run, monitoring reports the new version, and users can reach their data.

### Common mistakes

- Upgrading in place with no tested restore.
- Skipping application vendor compatibility checks.
- Treating a snapshot as a backup.
- Forgetting to update monitoring, backup agents and documentation.

### Key ideas

- An in-place upgrade keeps the machine but only works along supported upgrade paths and leaves no untouched original.
- A migration builds a new server and moves roles and data, leaving the old one as a rollback.
- Storage Migration Service and the Windows Server Migration Tools move data and roles, and the supported versions must be checked in Microsoft's documentation.
- Check application compatibility, take a verified backup and rehearse on a clone first.
- Verify roles, logs, backups, monitoring and user access afterwards.

### Key terms

- **In-place upgrade**: upgrading the operating system on the same machine.
- **Storage Migration Service**: a Windows Server feature that moves data and identity between servers.
- **Orchestrator**: the server on which Storage Migration Service runs and from which jobs are controlled.
- **Application compatibility**: confirming software supports the new version.
- **Decommission**: remove the old server after the migration is accepted.

## Lesson 3: Domain migrations

Every sign-in at Harbor Logistics, every file permission and every Group Policy depends on Active Directory. That is why changes to the domain are the migrations that make careful administrators nervous. A mistake on a file server affects one department. A mistake in the domain can affect everyone. Domain work follows the same rules as other migrations, with higher stakes because everything else depends on identity. This lesson covers the common domain tasks, how to replace domain controllers safely, how to move users and computers between domains, and how to do it in stages.

### What counts as a domain migration

Several different jobs fall under this name. You might replace old **domain controllers** (the servers that hold the directory and sign users in) with new ones. You might raise the **functional level** of the domain or forest, which is the setting that decides which Active Directory features may be used and which versions of domain controller are allowed. You might move SYSVOL replication from the old **File Replication Service (FRS)** to **DFS Replication (DFSR)**; SYSVOL is the shared folder that holds Group Policy and logon scripts on every domain controller, and recent Windows Server versions require DFSR for it. Or you might move users and computers from one domain or forest to another. Each is a different project with different risks, so name which one you are doing.

### Replacing domain controllers

The safe order for replacing a domain controller is always add before you remove. First, check that the current domain is healthy, because migrating onto a broken replication topology just moves the problem. Then add the new domain controllers and let them replicate. Move the five **FSMO roles** (flexible single master operations, special jobs that only one domain controller holds at a time, such as issuing new account identifiers) to a new controller. Update DNS and DHCP settings so that clients and servers point at the new controllers, confirm replication is healthy again, and only then demote and remove the old ones. If you remove a controller first, clients that were pointed at it by address will fail to sign in, and you may find roles with no holder.

Raise the functional level last, and only when every domain controller supports it. In practice, treat it as a one-way step. Microsoft allows lowering a level in some limited cases, but you should not plan on it, and raising it means you can never add an older domain controller again.

### Moving users and computers between domains

When an organization wants to move accounts from one domain or forest to another, it needs a migration tool, because copying accounts by hand loses their identity. Microsoft's **Active Directory Migration Tool (ADMT)** and some third-party products do this. Every account has a **security identifier (SID)**, and file permissions refer to the SID, not the name. A migrated account gets a new SID in the new domain, so it would lose access to everything. The tools can add the old SID to the new account's **SID history** attribute, and Windows then honours it when checking access, so existing permissions keep working during the transition. Permissions should still be translated to the new SIDs later, and then the history can be cleaned up.

Also list everything that depends on identity: file permissions, mail systems and application sign-ins, service accounts, Group Policy, certificates and DNS. These are why a domain migration is run in **waves**. Each wave is a batch of users and computers, say IT first, then one friendly department, then larger groups, and each has a pilot and a way back. Migrate users, then their computers, then translate permissions on file shares. Keep the old domain running and trusted until the last wave and a clean-up period have passed.

### When the domain is not healthy

A migration is the wrong moment to discover that the domain was already sick. Before you add anything, run the health checks and read the results. Replication errors, a domain controller that has not replicated for weeks, stale DNS records for servers that no longer exist, or an old SYSVOL still using FRS will each turn a calm project into a recovery. Fix them first, even if that delays the start. Take a system state backup of at least one healthy domain controller, and know the supported restore procedure, because Active Directory has its own rules for restoring and a careless restore can bring back deleted accounts or create conflicts between controllers. Treat the backup as part of the rollback plan.

### In practice

- Health checks before and after. `dcdiag /v` runs detailed tests on a domain controller, `repadmin /replsummary` summarises replication between controllers and shows any failures, and `netdom query fsmo` shows which controller holds each role:

```powershell
dcdiag /v
repadmin /replsummary
netdom query fsmo
```

- Move the FSMO roles to a new domain controller. This cmdlet transfers the five named roles to DC03; run it from a machine with the Active Directory module and check the result with `netdom query fsmo`:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC03" -OperationMasterRole SchemaMaster,DomainNamingMaster,PDCEmulator,RIDMaster,InfrastructureMaster
```

- Plan wave order: start with IT staff, then a small friendly department, then larger groups. Each wave migrates users, then computers, then translates file permissions.

### Common mistakes

- Retiring a domain controller before moving its roles and clients' DNS settings.
- Raising functional level while an old domain controller remains.
- Forgetting that applications may have the old domain controller name hard-coded.
- Removing the trust to the old domain before everyone has moved.

### Key ideas

- Domain migrations include replacing controllers, raising functional levels, moving SYSVOL to DFSR and moving accounts between domains.
- Add new controllers, move FSMO roles, repoint DNS and DHCP, check replication, then demote the old ones.
- Check health with `dcdiag` and `repadmin` before and after, and fix existing errors first.
- ADMT or similar tools migrate accounts, and SID history keeps old permissions working during the move.
- Migrate in waves and keep the old domain until the end.

### Key terms

- **FSMO roles**: five special Active Directory roles held by specific domain controllers.
- **Functional level**: the feature level of a domain or forest.
- **ADMT**: Microsoft's Active Directory Migration Tool.
- **SID history**: an attribute that carries a previous SID so old permissions still apply.
- **Wave**: one batch of users or computers migrated together.

## Lesson 4: Application migrations

Harbor's dispatch application runs on an old server, DISP01, and it must move to a new one. Nobody on the IT team installed it, the vendor's installation guide is lost, and the person who set it up left years ago. This is the normal state of applications. Their requirements are rarely written down, and they depend on a quiet network of accounts, certificates, jobs and database connections. Applications are the reason servers exist, so they are often the hardest part of a migration. This lesson shows how to find out what an application needs, choose a way to move it, and cut over without changing every client.

### Find out what the application really needs

Start by working out what is on the server. Look for the operating system version, the runtime the application uses (such as .NET or Java), the database and where it lives, certificates, **service accounts** (identities that the application uses to run or to reach other systems, as opposed to those belonging to people), file paths, network ports, scheduled jobs and connections to other systems. Read the configuration files and the service list, look at what the application listens on, and check which accounts the services run under.

Then ask two people. The **application owner** knows what the business does with it and when it is busy. The **vendor**, if there is still one, knows which versions are supported and how they recommend moving the product. A vendor-supported procedure is always better than an improvised one, because when something breaks, you can ask them for help. Licensing is a trap here: some licence keys are tied to a host name or to hardware and stop working on a new server.

### Choose how to move it

There are three broad approaches. **Lift and shift** moves the application as it is onto new infrastructure, for example by converting DISP01 into a virtual machine. It is the quickest, and carries the old system's age with it. A **reinstall** puts a fresh copy of the application on a new server and restores its data, giving you a clean system but needing everything to be set up again. A move to a **modern platform**, such as a cloud service the vendor offers, takes more effort and removes the most maintenance afterwards. The choice depends on what the vendor supports, how long the application will live and how much downtime the business will accept.

Wherever possible, split the move into the **application tier**, which is the program itself, and the **data tier**, which is its database or files. A database is usually moved by backing it up and restoring it on the new server, or with the database product's own migration tools, and the restored copy is tested before anything depends on it.

### Cut over with an alias, then test with real users

The best trick for application moves is to make clients depend on a **DNS alias** and not on the server's real name. A CNAME record such as `app.corp.example.com` pointing at the current server lets you move the application and change one DNS record, and every client follows. Without the alias, you must change every client's configuration. One caution: if the application uses Kerberos authentication, an alias also needs the right service principal names registered, or sign-in can fail. Test it before the cutover and ask the vendor about it.

Rebuild everything the application needs on the new server: certificates, firewall rules, scheduled tasks, service accounts and licences. Then run a **user acceptance test**, in which the people who use the application every day perform real tasks on the new system, such as logging in, creating a typical job, running the month-end report and exchanging data with the connected systems. This catches what no technical check can. Leave the old server available but isolated for an agreed period so you can compare and go back.

### Plan the downtime and the fallback

Applications differ in how they tolerate a move. A reporting tool that is used only in office hours can be moved overnight with little risk. A system that must run all day needs a plan: perhaps a short outage in a quiet period, or running old and new side by side with the data synchronised until the switch. Ask the owner when the busiest times are, and what the cost of an hour of downtime is, because that decides how much effort the plan deserves. Agree in advance what happens if the new server does not work: the alias goes back to the old server, the old database is made writable again, and any transactions entered on the new system are re-entered or copied back. A plan that has never been written down is not a fallback.

### In practice

- A checklist for a typical application. Fill in each line for the application you are moving, and keep secrets in a vault rather than in the document:

```text
Inputs:      Installer and version, config files, license key location.
Data:        Database and file store; backup taken and restore tested.
Identities:  Service accounts, SPNs, certificates, API keys (vault only).
Network:     Ports, DNS names, firewall rules, load balancer entries.
Jobs:        Scheduled tasks, backups, monitoring checks.
Tests:       Login, key transaction, report, integration with other system.
```

- Restore a database backup on the new server (SQL Server example). `RESTORE DATABASE` rebuilds the named database from a backup file, and `WITH RECOVERY` brings it online when the restore finishes, so use it only for the last file you restore:

```sql
RESTORE DATABASE AppDb FROM DISK = N'D:\Backups\AppDb.bak' WITH RECOVERY;
```

- Create a DNS alias so the old name keeps working. This adds a CNAME record called `app` in the zone that points at the new server:

```powershell
Add-DnsServerResourceRecordCName -ZoneName "corp.example.com" -Name "app" -HostNameAlias "appsrv02.corp.example.com"
```

### Common mistakes

- Assuming the application is "just a file copy".
- Missing a service account or scheduled task that the app needs.
- Leaving hard-coded server names in client configurations.
- Skipping user acceptance testing and finding faults on Monday morning.

### Key ideas

- Applications hide their requirements, so inspect the server and ask both the owner and the vendor.
- Choose between lift and shift, reinstall and a modern platform based on vendor support, lifetime and downtime.
- Move the application tier and the data tier separately, and test the restored database.
- A DNS alias lets you redirect all clients by changing one record, provided authentication works with it.
- Real users must test the new system before cutover.

### Key terms

- **Lift and shift**: moving an application unchanged to new infrastructure.
- **Service account**: an identity used by an application rather than a person.
- **CNAME alias**: a DNS name that points to another name.
- **User acceptance test (UAT)**: a test by real users that confirms the system works for them.
- **Application tier**: the part of a system that runs the program, as opposed to its data.

## Lesson 5: Cutover and rollback

On Saturday evening Harbor's Finance users log off, and by Monday morning they must be working on FS02 as if nothing had happened. The **cutover** is the moment users switch from the old system to the new one. Done by improvisation, it is the most frightening step in a migration. Done from a rehearsed, timed and reversible plan, it becomes routine. This lesson walks through the cutover of the Finance file server from preparation to rollback, with the commands and the checks that make each step safe.

### Do the heavy work before the window

The cutover window is short, so use it only for what must happen then. Everything else happens earlier. Build and test FS02 completely. Copy the data in advance, which is called **pre-seeding**: the first full copy of 3.2 TB takes many hours and can run during the week while users are working, because the old server is still live. In the window itself you only need to copy what changed since then, the **final sync**, then switch, then verify.

For file data, use **robocopy**, the built-in robust copy tool. With the right options it preserves NTFS permissions, owners and timestamps, which a drag-and-drop copy in Explorer does not. Run it several times before the window; each pass is shorter because it only copies the differences. Also prepare DNS: lower the **TTL** (time to live, how long other computers may cache an answer) on any records you will change, a day or more before the window. Otherwise clients keep using the old address for as long as the old, long TTL says they may. Raise the TTL again afterwards.

### The window, step by step

Cutover follows a set order, and each step has a person responsible.

1. Announce that the window is starting and stop users from changing data on the old server, by setting the shares to read-only or disabling access. Any change after this would be missed by the final copy.
2. Run the final sync from the old server to the new one.
3. Verify the result against the success criteria.
4. Switch users to the new server, here by changing the DFS namespace target.
5. Ask a business user to confirm that they can work.

Verification should be a checklist, not a feeling: file counts and total sizes match, permissions on sample folders match, share names are identical, applications that use the shares can sign in, and backups and monitoring include the new server. Have someone from Finance confirm because they know what a correct Reports folder looks like. Write down the time each step finished. These times are the evidence for the go or no-go decision, and they make the next migration easier to estimate.

### The go/no-go point and the way back

Before the window, agree a **go/no-go** decision point, a time by which verification must have passed. If it has not, you roll back, and no one needs to argue about it at three in the morning because it was decided in advance. Past that point, after users have started working on the new system, you fix forward, because rolling back would lose their new work.

**Rollback** means returning users to the old system without losing data. It must be rehearsed, not just written. For this plan it is short: bring the FS01 target online, take the FS02 target offline, restore write access on FS01 and announce it. If anything was changed on FS02 before the decision, copy those changes back first. Keep FS01 intact and read-only for a retention period such as fourteen days, then decommission it and record it as retired in the asset inventory from Module 97.

### What can go wrong in the window

Some problems recur and are worth planning for. A user leaves a file open on the old server, so the final copy cannot read it and the log shows an error; check the log for failed files and deal with each one. Permissions look right in a sample but are wrong deeper in the tree, so sample at several levels and in the folders that matter most to the business. Mapped drives come from a login script that still names the old server, so users see an empty drive on Monday; search Group Policy and scripts for the old name before the window. A DNS change is slow to appear on some computers, so know how to flush the cache on a client when someone asks why they are still seeing the old server. None of these is serious if you expect it, and each is a reason to rehearse the whole sequence once on test data so the surprises happen on a Wednesday afternoon.

### The first days afterwards

The migration is not finished when the switch works. For the first few days, expect a trickle of small problems: a shortcut that points at the old server, a user whose cached credentials need refreshing, a report that needs a path updated. Agree with the help desk in advance what the new server is called, what has changed and who to escalate to, and watch the help desk queue for patterns. Check the first scheduled backup and the first monitoring alerts from the new server too, since those only prove themselves once they have run. When the retention period ends and nobody has asked for the old server, decommission it properly: remove it from the domain, wipe the disks, and update the records. Leaving it switched on "just in case" is how unpatched servers end up on the network.

### In practice

- A final robocopy sync that mirrors the data and keeps permissions. `/MIR` makes the destination identical to the source, and **deletes** anything at the destination that is not in the source, so check the order of source and destination and try it on a test folder first. `/COPYALL` copies data, attributes, timestamps, security and owner, `/DCOPY:DAT` does the same for folders, `/R:1 /W:1` limits retries so a locked file does not stall the job, and `/LOG` records the result. Run it from an elevated prompt:

```powershell
robocopy \\FS01\Finance D:\Finance /MIR /COPYALL /DCOPY:DAT /R:1 /W:1 /XD "System Volume Information" /LOG:C:\Logs\final-sync.log /NP
```

- Verify sizes match, then compare permissions on a sample folder. `icacls` prints a folder's access control list:

```powershell
(Get-ChildItem \\FS01\Finance -Recurse -File | Measure-Object Length -Sum).Sum
(Get-ChildItem \\FS02\Finance -Recurse -File | Measure-Object Length -Sum).Sum
icacls \\FS01\Finance\Reports
icacls \\FS02\Finance\Reports
```

- Switch the DFS namespace target to the new server and disable the old one (DFS Management or the `DFSN` module). The first command brings the FS02 target online and the second takes FS01 offline:

```powershell
Set-DfsnRootTarget -Path "\\corp.example.com\Shares" -TargetPath "\\FS02\Shares" -State Online -ErrorAction Stop
Set-DfsnRootTarget -Path "\\corp.example.com\Shares" -TargetPath "\\FS01\Shares" -State Offline
```

  Adjust the commands to your namespace layout: folder targets use `Set-DfsnFolderTarget` instead.
- Rollback for this plan: bring the FS01 target online, take the FS02 target offline, restore write access on FS01 and announce.

### Common mistakes

- Running `robocopy /MIR` with source and destination reversed.
- Skipping the rehearsal, so timing is a guess.
- Allowing users to write to the old server after the final sync.
- Deciding about rollback only after something has failed.

### Key ideas

- Do the heavy work before the window: pre-seed the data, build and test the new system, lower DNS TTLs.
- Use robocopy with the right options to preserve permissions, and run a final incremental sync in the window.
- Freeze the old data, sync, verify against a checklist, switch and have a business user confirm.
- Agree the go/no-go point in advance; before it you roll back, after it you fix forward.
- Rehearse the rollback, and keep the old system until the retention period ends.

### Key terms

- **Cutover**: the switch of users from the old system to the new one.
- **Pre-seed**: copying data ahead of the window to shorten the final sync.
- **Go/no-go**: a planned decision point before committing.
- **Rollback**: returning to the previous system.
- **TTL**: time to live, how long DNS answers may be cached.

## Lesson 6: Domain consolidation and tenant-to-tenant moves

Harbor Logistics buys a smaller company, Coastal Freight. Overnight there are two organizations, each with its own Active Directory domain, its own email system and its own Microsoft 365 **tenant**, which is an organization's own instance of Microsoft 365 and Microsoft Entra ID, with its own users, licences and data. Leadership wants one company with one set of systems. Mergers and reorganizations leave this situation often, and consolidating the two environments is a larger version of the migrations in this module, with extra constraints on identity, mail and licensing. This lesson explains how to approach it.

### Start with what the business wants

Do not begin with a tool. Begin by asking what the combined business needs, because the answer decides the cost. Perhaps the two companies only need to share some resources while staying separate, which needs a trust but little else. Perhaps they need a single shared directory, or one tenant for email and collaboration. Perhaps a full consolidation, with one domain, one tenant and one set of policies. Each goal costs more than the one before it. A consolidation that has no business owner and no clear aim usually runs late and over budget, so get a named owner who can make trade-off decisions.

### Active Directory choices

For on-premises Active Directory there are three main options. A **forest trust** lets users in one forest reach resources in the other, while identities stay separate. It is quick and reversible, and it leaves two forests to run. **Migrating objects** moves users, groups and computers into the target domain using a migration tool such as ADMT, with SID history keeping existing permissions working, as in Lesson 3. This produces one environment but is the largest piece of work. Alternatively, you can **keep both** and connect them through Microsoft Entra ID so that users have one cloud identity while the old domains continue behind it. Pick based on the business goal and on how long the old environment must continue.

### Tenant-to-tenant moves

For Microsoft 365, a **tenant-to-tenant migration** moves mailboxes, OneDrive files, SharePoint sites and Teams content from one tenant to another. Microsoft documents cross-tenant mailbox migration for Exchange Online. For other workloads, such as OneDrive and Teams, support is more limited and organizations often use third-party tools. Confirm what is currently supported and what licences it needs before promising a date, since this area changes.

The heart of any consolidation is **identity mapping**: each person in the source must match exactly one identity in the target. Decide the rules early. What will the sign-in name, the **user principal name (UPN)** in the form `user@domain`, look like? How will email addresses and aliases carry over so that mail to old addresses keeps arriving? Duplicates, shared mailboxes and accounts with the same name in both companies all need an agreed answer before the first wave, or they will stall it.

### Coexistence, devices and communication

During the move both organizations run side by side, which is called **coexistence**. People in both need to see each other in the address list and check each other's calendar availability, and mail to someone who has moved must reach the new mailbox. This usually needs mail routing set up between the two systems, and it has to work before you start moving people.

Then count everything tied to the old identity: computers joined to the old domain or tenant, which must be rejoined or re-enrolled, applications that use single sign-on, certificates, licences and compliance records such as retention policies and legal holds. As with domain migrations, work in **waves**, keep the source live until the last wave, and test each wave. Communicate with users carefully because they will change sign-in names, perhaps mail clients and perhaps devices; give them clear instructions and somewhere to ask for help.

### Licensing, legal duties and what to keep

Consolidations have a cost side that is easy to miss. Users moving to a new tenant need licences there before they move, so buying them is a step in the plan. The source tenant usually has to stay available, at least in a reduced form, until data retention duties are met: mail that must be kept for legal reasons, records under a legal hold, and anything the business is required by regulation to preserve. Ask the compliance or legal owner what has to be kept and for how long, and do not delete the source on a project deadline. Remember too that domain names can belong to only one tenant at a time, so the order in which mail domains are moved matters and needs planning with the mail routing.

### In practice

- A planning table for Harbor and Coastal Freight (the names are examples):

```text
Item              Source              Target                  Method
Users             contoso.local       fabrikam.com forest     ADMT, SID history
Mailboxes         Tenant A            Tenant B                Cross-tenant move
Files (OneDrive)  Tenant A            Tenant B                Third-party tool
Devices           Joined to Tenant A  Re-enrol in Tenant B    Autopilot reset
Licenses          Tenant A plans      Tenant B plans          Buy before wave 1
```

- Coexistence checks to pass before each wave:

```text
- Users in both organizations see each other in the address list.
- Mail to a moved user lands in the new mailbox.
- Calendar free/busy works across both.
- Sign-in works with the new identity on every device the user owns.
```

- After the last wave, remove the trust, retire the old domain controllers, close the old tenant or domain only after the retention period, and update the CMDB (configuration management database) and documentation.

### Common mistakes

- Treating a consolidation as a technical move only, with no business owner.
- Leaving identity mapping rules until the middle of the project.
- Forgetting devices and applications that sign in with the old identity.
- Closing the source tenant or domain before data and retention duties are met.

### Key ideas

- The business goal decides whether you need a trust, a merged directory or a full consolidation.
- Active Directory options are a forest trust, migrating objects with a tool, or keeping both and federating through Entra ID.
- Tenant moves cover mail, files and Teams, but support differs by workload, so confirm it before committing to dates.
- Identity mapping and UPN rules must be decided before the first wave.
- Coexistence, devices, applications, licences and retention all need a plan, and the source stays live until the end.

### Key terms

- **Forest trust**: a trust between Active Directory forests that lets users access each other's resources.
- **Tenant**: an organization's Microsoft 365 or Microsoft Entra ID instance.
- **Coexistence**: the period when both environments run side by side.
- **Identity mapping**: matching each source account to one target account.
- **UPN**: user principal name, the sign-in name in the form user@domain.
