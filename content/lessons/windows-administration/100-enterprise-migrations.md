# Module 100: Enterprise Migrations

Every server is replaced eventually: the hardware ages, the operating system leaves support, a company merges with another or moves to a new domain. A migration is the work of moving users, data and services to a new home without anyone losing a file, a permission or a working day. This module teaches you to plan a migration, to choose between upgrading in place and replacing a server, to handle the domain, to move applications, to cut over with a way back, and to plan the larger moves between domains and tenants.

## Lesson 1: Plan a migration

Most migrations that go wrong were not planned well enough. The technical steps are usually simple; the surprises come from things nobody wrote down.

### Key ideas
- Start with an **inventory**: what the server does, who uses it, what depends on it, and what depends on it that nobody remembers. Shares, scheduled tasks, services, printers, certificates, firewall rules, backup jobs and monitoring all count.
- Find **dependencies** in both directions: what the server needs (DNS, a service account, a licence server) and what needs the server (mapped drives, scripts, applications with the server name written into a setting).
- Decide the **strategy** for each workload: **rehost** (move it as it is), **replace** (build new and move the data), **retire** (it is no longer needed), or **retain** (leave it for now).
- Set **success criteria** before you start: every file present, permissions identical, users can open their data, and the old server is not needed.
- Agree a **maintenance window** and a **communication plan** with the people affected. Tell users what changes, when, and whom to call.
- Write a **timeline** with owners, durations and checkpoints, and a **rollback plan** with the point after which rollback is no longer possible.
- Do a **pilot** first: migrate a small share or one test server, and fix what you learn before the real move.
- Get a **backup** you have actually tested restoring. A backup you have never restored is a hope, not a plan.
- Use a **change record** so the move is approved, scheduled and visible to everyone who might be affected.

### In practice
- Capture the facts about the old server before you touch anything:

```powershell
Get-SmbShare | Where-Object Special -eq $false |
    Select-Object Name, Path, Description
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' }
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -eq 'Running' }
```

- Measure the data so you can plan the time: file count, total size and the busiest folders. A transfer rate measured on a pilot folder turns this into a realistic estimate.
- Build a checklist in the order of the weekend: freeze, final backup, final copy, switch, test, announce, and a clear go or no-go decision at each step.

### Common mistakes
- Starting the copy before you know what else runs on the server.
- Planning only the happy path, with no rollback.
- Choosing a window with no time to react if the copy runs long.
- Telling users the day before, or not at all.

### Key terms
- **Migration**: moving data, services or users from one system to another.
- **Dependency**: something one system needs in order to work.
- **Maintenance window**: an agreed time when a planned change may disrupt service.
- **Rollback plan**: the steps that return the service to its previous working state.

## Lesson 2: Server upgrades

There are two ways to get a new operating system: change the old server in place, or build a new server and move the work to it. Each suits different situations.

### Key ideas
- An **in-place upgrade** installs the new version over the old one and keeps roles, data and settings. It is quick, but it carries old problems forward and depends on a clean, supported path.
- Windows Server 2025 supports in-place upgrade from several earlier versions (the documentation lists the supported versions and editions). Check the current table on Microsoft Learn before promising a path, because it is the source of truth.
- A **migration** (also called a side-by-side move or clean install) builds a new server and moves data and roles to it. It leaves the old server untouched, which makes rollback easy.
- Prefer migration for **old hardware, unsupported systems, heavily modified servers** and servers you do not trust. Prefer in-place only when the server is healthy, the path is supported and you have a tested backup.
- Always have a **backup or a VM checkpoint/snapshot** before an in-place upgrade. For a physical server, an image backup is your way back.
- **Storage Migration Service** (in Windows Admin Center) moves data, shares and permissions from a source server to a destination in three stages: **inventory**, **transfer** and **cutover**. The cutover can move the old server's name and IP address to the new one so clients do not notice.
- **Robocopy** is the dependable command-line copy tool. Used correctly it copies data with its NTFS permissions, owner and timestamps.
- **Verify** after the copy: compare file counts and sizes, and compare permissions on a sample of folders.

### In practice
- Copy a share with security information and a log, preserving the data, attributes, timestamps, NTFS permissions, owner and auditing information:

```powershell
robocopy D:\Finance \\NEWFS01\D$\Finance /MIR /COPY:DATSOU /DCOPY:DAT /R:1 /W:1 /MT:16 /XJ /LOG:C:\Logs\finance-copy.log
```

- `/MIR` mirrors the source, which means it **deletes** files from the destination that are not in the source. Point it at the wrong folder and it can erase data, so test with `/L` (list only) first.
- The first copy can run days ahead while users work. A second, final copy during the window moves only what changed.
- Recreate or export the share definitions, including share permissions:

```powershell
Get-SmbShare -Name Finance | Get-SmbShareAccess
New-SmbShare -Name Finance -Path D:\Finance -FullAccess 'CONTOSO\Finance-Admins' -ChangeAccess 'CONTOSO\Finance-Users'
```

- Compare source and destination after the copy:

```powershell
(Get-ChildItem D:\Finance -Recurse -File | Measure-Object Length -Sum)
(Get-ChildItem \\NEWFS01\D$\Finance -Recurse -File | Measure-Object Length -Sum)
icacls D:\Finance\Budget
icacls \\NEWFS01\D$\Finance\Budget
```

### Common mistakes
- Running an in-place upgrade without a restorable backup.
- Using a plain copy (`Copy-Item` or drag and drop) and losing the permissions.
- Forgetting share permissions, which are stored apart from the NTFS permissions on the folders.
- Using `/MIR` with the source and destination reversed.
- Assuming the copy worked because the command finished without an obvious error.

### Key terms
- **In-place upgrade**: installing a newer operating system over the existing one.
- **Side-by-side migration**: building a new server and moving the work to it.
- **Storage Migration Service**: the Windows Server feature that inventories, transfers and cuts over file servers.
- **Robocopy**: the Windows command-line tool for robust file copying.

## Lesson 3: Domain migrations

Servers belong to a domain, and the domain itself sometimes has to change. Domain Controllers are replaced more often than whole domains are moved, and the two are different jobs.

### Key ideas
- To retire an old **domain controller** (DC) or move to a newer Windows Server, add the new DC to the existing domain, let it replicate, **move the FSMO roles**, update the clients' DNS settings, check health, then demote the old one. You do not upgrade the domain by copying anything.
- The five **FSMO roles** (Schema Master, Domain Naming Master, RID Master, PDC Emulator, Infrastructure Master) live on specific DCs. Move them with `Move-ADDirectoryServerOperationMasterRole`. Seizing a role is only for a DC that is permanently gone.
- Check health before and after with `dcdiag` and `repadmin /replsummary`. Replication problems you ignore before a migration become outages during it.
- **SYSVOL** must replicate with **DFSR**, not the older FRS, before you introduce modern DCs. Check this first.
- Raising the **domain and forest functional levels** unlocks features, but it is a step you cannot freely undo, so do it last and only after every DC is on the new version.
- **Moving between domains or forests** (for example after a merger) is a **migration**, not an upgrade. Users and groups are copied to the target domain and get new security identifiers (SIDs).
- **SID history** carries the old SID into the new account so existing permissions keep working while you update them. The **Active Directory Migration Tool (ADMT)** is the Microsoft tool for moving users, groups, computers and passwords between domains.
- A **trust** between the domains lets users in one reach resources in the other during the transition.
- Domain-joined servers and workstations need to be **re-joined** or migrated, and their local profiles, service accounts and application settings need attention.
- Use a **pilot group** of users, and move people in waves, not all at once.

### In practice
- Check the roles and replication, then move the roles to the new DC:

```powershell
netdom query fsmo
dcdiag /v /c /e
repadmin /replsummary
Move-ADDirectoryServerOperationMasterRole -Identity 'DC03' -OperationMasterRole SchemaMaster, DomainNamingMaster, PDCEmulator, RIDMaster, InfrastructureMaster
```

- Point clients and servers at the new DC's IP address for DNS before you demote the old one.
- Look at how SYSVOL is replicated:

```powershell
dfsrmig /getglobalstate
```

- Plan a cross-domain move with a spreadsheet of users and groups, a list of resources that grant access by SID, and a pilot wave of a few users who test their access before everyone else moves.

### Common mistakes
- Demoting a DC before moving its FSMO roles and updating DNS.
- Raising the functional level too early, which can block an older DC you still need.
- Moving accounts and forgetting the permissions on file servers that refer to the old SIDs.
- Moving everyone in one weekend with no pilot group.

### Key terms
- **FSMO roles**: the five special Active Directory roles held by specific domain controllers.
- **SYSVOL**: the shared folder that holds Group Policy and logon scripts on every DC.
- **SID history**: an attribute that keeps an account's old SID so old permissions still apply.
- **ADMT**: the Active Directory Migration Tool.
- **Trust**: a relationship that lets one domain accept accounts from another.

## Lesson 4: Application migrations

An application is more than its installer. It is a set of files, settings, accounts, certificates and connections, and the migration has to move all of them.

### Key ideas
- Begin with the vendor's **documentation and support statement**. Check that the application supports the new operating system, the new database version and the way you plan to move it.
- Inventory the **components**: the program files, the data (often in a database), the configuration files, the **service accounts**, the **certificates**, the scheduled tasks and the **licence**.
- Find where the **server name** is hard-coded: connection strings, client configuration, reports, integrations and shortcuts. A **DNS alias** (CNAME) used from the start would make a later move far easier, so introduce one wherever you can.
- Databases move by **backup and restore**, **detach and attach**, or **replication or log shipping** for a short cutover. Test the restore on the new server first, and check the logins and permissions that live outside the database.
- Web applications on IIS can be moved with their site configuration, application pools, bindings and certificates. The **Web Deploy** tool is the supported way to package a site.
- Plan **testing**: a defined set of things a user does, run by real users or the application owner, before you declare success.
- Decide how the old and new systems **run together**: users cannot write to both, so choose which one is the writer at any moment.
- Some applications are not worth moving as they are. A **replace or retire** decision is a valid result of migration planning.

### In practice
- Document what the application depends on, for example in a table: components, owner, service account, certificate and its expiry date, port numbers, database and firewall rules.
- Look at the service and the configuration:

```powershell
Get-CimInstance Win32_Service | Where-Object Name -like 'AppSvc*' |
    Select-Object Name, StartName, PathName, State
Get-ChildItem Cert:\LocalMachine\My | Select-Object Subject, NotAfter, Thumbprint
Select-String -Path 'C:\Program Files\App\*.config' -Pattern 'OLDSRV01'
```

- Restore a database backup to the new server before the window as a rehearsal, and time it:

```powershell
Restore-SqlDatabase -ServerInstance 'NEWSQL01' -Database 'Finance' -BackupFile '\\backup\sql\Finance.bak'
```

- Add a DNS alias so that clients use a stable name:

```powershell
Add-DnsServerResourceRecordCName -ZoneName 'contoso.com' -Name 'finance-app' -HostNameAlias 'NEWAPP01.contoso.com'
```

### Common mistakes
- Moving the files and the database but forgetting the service account, certificate or firewall rule.
- Leaving the old server name in a configuration file that nobody searched.
- Restoring a database for the first time during the cutover window.
- Letting users write to the old and the new system at the same time.

### Key terms
- **Service account**: an account an application or service runs as.
- **Connection string**: the setting that tells an application where its database is.
- **CNAME**: a DNS record that makes one name an alias for another.
- **Web Deploy**: Microsoft's tool for packaging and moving IIS web applications.

## Lesson 5: Cutover and rollback

The cutover is the moment users start using the new system. It should be the dullest part of the project, because everything before it was rehearsed.

### Key ideas
- **Prepare early.** Days ahead, lower the **DNS TTL** on the names that will change so clients pick up the new address quickly. Put the old TTL back afterwards.
- Run a **final synchronisation** during the window: freeze changes (make the old shares read-only or stop the application), copy the last changes, and take a final backup.
- **Switch** the clients: change the DNS record or alias, move the name and IP (as Storage Migration Service can do), or change the **DFS Namespace** folder target so users keep the same path.
- With **DFS Namespaces**, add the new server as a folder target and take the old one offline. Users keep using `\\contoso.com\Public\Finance` and never need to know which server holds the data.
- **Verify** with a checklist: shares exist with the right names, permissions match, users can open and save files, the application's key tasks work, backups and monitoring cover the new server.
- A rollback needs **criteria** (what makes us go back), a **decision maker**, and a **point of no return** after which the old system is changed or retired. Write all three down before the window opens.
- **Keep the old server** intact, read-only and powered on or ready to restart, for an agreed period (such as one to four weeks) before you decommission it.
- After a successful move, **decommission properly**: update documentation, remove it from monitoring and backup, remove DNS records and DC or DHCP roles it held, and securely wipe its disks.
- Hold a **review** afterward: what went well, what did not and what to change next time.

### In practice
- Lower the TTL days ahead (here to five minutes), then switch the DFS target:

```powershell
$old = Get-DnsServerResourceRecord -ZoneName 'contoso.com' -Name 'finance-app' -RRType CName
$new = $old.Clone()
$new.TimeToLive = [TimeSpan]::FromMinutes(5)
Set-DnsServerResourceRecord -ZoneName 'contoso.com' -OldInputObject $old -NewInputObject $new
New-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\NEWFS01\Finance'
Set-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\OLDFS01\Finance' -State Offline
```

- Put the old shares into read-only mode for the final copy by changing the share permissions, then run a final delta copy with Robocopy.
- Test as a user: sign in as a pilot account, map the path, open a known file, save a change and check the permissions on a new file.
- A weekend plan as a table: Friday evening freeze and backup, Friday night final copy, Saturday morning cutover, Saturday midday testing, a go or no-go at noon, and Sunday as slack time to roll back.

### Common mistakes
- Forgetting to lower the TTL and finding that half of the clients use the old address for hours.
- Deleting or reusing the old server the same day.
- Rolling back without checking whether users already saved new files on the new server.
- No go or no-go moment, so the team keeps going when it should stop.

### Key terms
- **Cutover**: the switch from the old system to the new one.
- **TTL**: the time DNS answers are cached.
- **DFS Namespace**: a virtual folder tree that maps one path to one or more servers.
- **Point of no return**: the moment after which rollback is not practical.
- **Decommission**: formally and safely retire a system.

## Lesson 6: Domain consolidation and tenant-to-tenant moves

Mergers, acquisitions and reorganisations produce the largest migrations: several domains become one, or one cloud tenant is merged into another. These are projects for a team, not a weekend.

### Key ideas
- **Domain consolidation** reduces several domains or forests to fewer. Each one costs money to run, so fewer is usually cheaper and simpler. The way to do it is a cross-domain migration, as in lesson 3, repeated in waves.
- Plan the **target design** first: the structure of the target domain (OUs, naming, Group Policy), then move people and resources into it.
- Start with a **trust** and a **discovery** step: list users, groups, computers, service accounts, GPOs, file permissions and applications that use the source domain.
- Migrate in this typical order: groups, users, then computers and servers, then update permissions, then retire the old domain. Run **both domains in parallel** for a defined period.
- Use **SID history** and **security translation** to keep access working during the move, and clean it up when the move ends.
- Naming conflicts, duplicate accounts and overlapping address ranges are common. Find them in discovery, not on the day.
- A **tenant-to-tenant** move is the cloud version: combine two Microsoft 365 or Microsoft Entra tenants, for example after an acquisition. Microsoft documents cross-tenant migration for mailboxes and OneDrive data, among other workloads, and each workload has its own prerequisites and limits.
- A tenant move also touches **domains and email addresses**, licences, **Conditional Access** and **MFA** settings, **Teams and SharePoint** content, devices and applications that sign in against the old tenant.
- Cross-tenant moves are **communicated heavily**: users may sign in with new identities, re-enrol devices and find that some data does not move. Set expectations early.
- Keep a **register of exceptions**: things that cannot be moved, such as old chat history or some app registrations, with an owner and a decision for each.
- Treat it as a program: phases, pilots, waves, a service desk ready for questions, and an agreed end date for the old environment.

### In practice
- Build a wave plan in a table: wave, users, groups, applications, date, pilot owner and rollback.
- Check readiness in the source domain before the first wave:

```powershell
Get-ADUser -Filter * -Properties SIDHistory | Where-Object { $_.SIDHistory } | Measure-Object
Get-ADTrust -Filter * | Select-Object Name, Direction, TrustType
(Get-ADForest).Domains
```

- For a tenant move, list what the tenant holds before planning: verified domains, licensed users, shared mailboxes, groups, Teams, SharePoint sites, Conditional Access policies and enterprise applications. Each one becomes a line in the plan.

### Common mistakes
- Moving users before the target domain's structure and policies are ready.
- Leaving old SID history in place for years after the migration.
- Treating a tenant move as only a mailbox move and forgetting licences, Conditional Access, devices and applications.
- Setting no end date, so the old environment is never retired.

### Key terms
- **Domain consolidation**: reducing several domains or forests to fewer.
- **Tenant**: an organisation's own instance of Microsoft 365 or Microsoft Entra ID.
- **Cross-tenant migration**: moving users and data from one tenant to another.
- **Wave**: a group of users or systems moved together in one step.
- **Discovery**: the work of finding and listing everything in scope before planning a move.
