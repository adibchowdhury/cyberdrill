# Module 100: Enterprise Migrations

Migrations are where careful administrators earn their reputation. Moving a file server, upgrading a domain, shifting an application or merging two organizations all touch things people depend on every day, and users notice only when it goes wrong. This module teaches the shape of a safe migration: planning, server upgrades, domain moves, application moves, a cutover with a tested rollback, and the larger consolidations that follow mergers.

## Lesson 1: Plan a migration

Most migration failures are planning failures. A good plan answers what is moving, where, when, who is affected and how to undo it.

### Key ideas
- Begin with **discovery**: inventory what exists, including data volumes, permissions, dependencies, scheduled tasks, service accounts and who uses it. Surprises found during discovery are cheap; surprises found at cutover are not.
- Define **scope** and **success criteria** in plain words, for example "all Finance files and permissions on the new server, shares reachable at the same names, no data loss".
- Choose a **strategy**. Common options are **in-place upgrade** (change the existing system), **side-by-side** or **swap** (build new, move to it), **lift and shift** (move as-is, such as to a virtual machine or cloud) and **rebuild** (reinstall cleanly). Side-by-side is usually safer for servers because the old system stays intact.
- Plan a **timeline** with a **freeze** on unrelated changes, a **pilot** on a small group first, and a **cutover window** agreed with the business.
- Identify **stakeholders** and **communications**: who is told what, when, and how they report problems.
- List **risks** and what you will do about each. Include a written **rollback plan** and the point after which rolling back is no longer possible.
- Raise it through **change management** (Module 96) with the plan attached.

### In practice
- A short migration plan outline:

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

- Discovery commands for a file server:

```powershell
Get-SmbShare | Where-Object Special -eq $false
Get-ChildItem D:\Finance -Recurse -File | Measure-Object Length -Sum
```

- Check dependencies: mapped drives in Group Policy, scripts, applications that use UNC paths, and backup jobs.

### Common mistakes
- Starting the work before the scope is agreed.
- Ignoring dependencies such as scripts with hard-coded server names.
- Writing a rollback plan that was never tested or thought through.
- Not telling users, so the first they hear is a failure.

### Key terms
- **Discovery**: gathering facts about the current environment.
- **Side-by-side migration**: building a new system and moving to it, leaving the old one intact.
- **In-place upgrade**: upgrading the existing system's operating system.
- **Pilot**: a trial migration with a small group.
- **Freeze**: a period with no unrelated changes.

## Lesson 2: Server upgrades

Windows Server versions reach the end of support, so servers must eventually move forward. There are two main ways: upgrade in place, or migrate to a new server.

### Key ideas
- An **in-place upgrade** runs Setup on the existing installation and keeps roles, settings and data. Windows Server supports in-place upgrades only along defined paths, and the allowed jumps differ by version, edition and language. Check Microsoft's current upgrade documentation before choosing this route.
- A **migration** builds a new server with a current version, then moves roles and data to it. It avoids carrying old problems forward and lets you roll back by leaving the old server unchanged.
- Windows Server includes the **Windows Server Migration Tools** for moving some roles and features, and tools such as **Storage Migration Service** that copy data, shares and identity from old servers to new ones. Check supported source versions in Microsoft's documentation.
- Before any upgrade: confirm **application compatibility** with the vendor, check hardware or virtual machine requirements, update firmware and drivers, and take a verified **backup**.
- For virtual machines, take a **checkpoint or snapshot** only as a short-term safety net before a change; do not rely on it as a backup.
- Upgrade **domain controllers** by adding new ones and retiring old ones rather than upgrading in place when possible. Do not leave a domain on mixed unsupported versions for long.
- Test the upgrade on a **clone** of the server first.

### In practice
- Pre-upgrade checks:

```powershell
Get-ComputerInfo | Select-Object OsName, OsVersion, WindowsEditionId
Get-WindowsFeature | Where-Object InstallState -eq 'Installed'
Get-Volume | Select-Object DriveLetter, SizeRemaining, Size
```

- Storage Migration Service steps at a high level: install the service on an orchestrator server, create a job that inventories the source, transfer data to the destination, then cut over so the destination takes the source's name and address.
- After the upgrade verify: roles start, the event logs are clean, backups run, monitoring reports the new version, and users can reach their data.

### Common mistakes
- Upgrading in place with no tested restore.
- Skipping application vendor compatibility checks.
- Treating a snapshot as a backup.
- Forgetting to update monitoring, backup agents and documentation.

### Key terms
- **In-place upgrade**: upgrading the operating system on the same machine.
- **Storage Migration Service**: a Windows Server feature that moves data and identity between servers.
- **Application compatibility**: confirming software supports the new version.
- **Decommission**: remove the old server after the migration is accepted.

## Lesson 3: Domain migrations

Changes to Active Directory affect every user, computer and application. Domain work follows the same rules as other migrations but with higher stakes, because identity is shared by everything else.

### Key ideas
- Common domain tasks include raising **functional levels**, replacing old **domain controllers**, migrating **SYSVOL replication from FRS to DFSR**, and moving users and computers between domains or forests.
- For replacing domain controllers: add new domain controllers, move the **FSMO roles**, update DNS and DHCP to point at the new servers, confirm replication is healthy, then demote the old ones.
- Check health before and after with `dcdiag` and `repadmin`, and fix any existing replication errors first.
- Raise the **domain and forest functional level** only after every domain controller supports it. It is mostly a one-way step, so do not do it casually.
- Moving objects **between domains or forests** needs a migration tool such as the Active Directory Migration Tool (ADMT) or a third-party product. They can preserve the old identity in **SID history** so existing permissions keep working during the transition.
- Plan for what depends on identity: file permissions, Exchange or application logins, service accounts, Group Policy, certificates and DNS.
- Migrate in **waves**, a department at a time, each with a pilot and a way back.
- Keep the old domain running and trusted until the last wave and a clean-up period.

### In practice
- Health checks:

```powershell
dcdiag /v
repadmin /replsummary
netdom query fsmo
```

- Move the FSMO roles to a new domain controller:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC03" -OperationMasterRole SchemaMaster,DomainNamingMaster,PDCEmulator,RIDMaster,InfrastructureMaster
```

- Plan wave order: start with IT staff, then a small friendly department, then larger groups. Each wave migrates users, then computers, then translates file permissions.

### Common mistakes
- Retiring a domain controller before moving its roles and clients' DNS settings.
- Raising functional level while an old domain controller remains.
- Forgetting that applications may have the old domain controller name hard-coded.
- Removing the trust to the old domain before everyone has moved.

### Key terms
- **FSMO roles**: five special Active Directory roles held by specific domain controllers.
- **Functional level**: the feature level of a domain or forest.
- **ADMT**: Microsoft's Active Directory Migration Tool.
- **SID history**: an attribute that carries a previous SID so old permissions still apply.
- **Wave**: one batch of users or computers migrated together.

## Lesson 4: Application migrations

Applications are why servers exist, and they are often the hardest part of a migration, because their requirements are rarely written down.

### Key ideas
- Start by finding out what the application really needs: operating system version, runtime (.NET, Java), database, certificates, **service accounts**, file paths, ports, scheduled jobs and integrations with other systems.
- Ask the **application owner and vendor** for supported versions and migration guidance. Vendor-supported steps beat improvised ones.
- Pick the approach: move as-is to a virtual machine (**lift and shift**), reinstall on a new server and restore data, or move to a **modern platform** such as a cloud service. Each has different effort and risk.
- Separate the **application tier** from the **data tier** where possible. For databases, back up and restore, or use the database's own migration tools, and test the restored copy.
- Use a **DNS alias** (CNAME) for the application name so clients are not tied to a server name. At cutover, you change the alias instead of every client.
- Re-create **certificates**, firewall rules, scheduled tasks and licensing on the new server. License keys may be tied to hardware or host names.
- Test with real users doing real tasks in a **user acceptance test** before the cutover.
- Keep the old server available but isolated for a set period.

### In practice
- Checklist for a typical app:

```text
Inputs:      Installer and version, config files, license key location.
Data:        Database and file store; backup taken and restore tested.
Identities:  Service accounts, SPNs, certificates, API keys (vault only).
Network:     Ports, DNS names, firewall rules, load balancer entries.
Jobs:        Scheduled tasks, backups, monitoring checks.
Tests:       Login, key transaction, report, integration with other system.
```

- Move a database backup and restore it on the new server (SQL Server example):

```sql
RESTORE DATABASE AppDb FROM DISK = N'D:\Backups\AppDb.bak' WITH RECOVERY;
```

- Create a DNS alias so the old name keeps working:

```powershell
Add-DnsServerResourceRecordCName -ZoneName "corp.example.com" -Name "app" -HostNameAlias "appsrv02.corp.example.com"
```

### Common mistakes
- Assuming the application is "just a file copy".
- Missing a service account or scheduled task that the app needs.
- Leaving hard-coded server names in client configurations.
- Skipping user acceptance testing and finding faults on Monday morning.

### Key terms
- **Lift and shift**: moving an application unchanged to new infrastructure.
- **Service account**: an identity used by an application rather than a person.
- **CNAME alias**: a DNS name that points to another name.
- **User acceptance test (UAT)**: a test by real users that confirms the system works for them.

## Lesson 5: Cutover and rollback

**Cutover** is the moment users switch from the old system to the new one. A cutover that is rehearsed, timed and reversible turns the scariest step of a migration into a routine one.

### Key ideas
- Do as much as possible **before** the window: copy data in advance (**pre-seed**), build and test the new system, and prepare scripts. The window itself is for the **final sync**, the switch and verification.
- Use **robocopy** for file data because it preserves NTFS permissions, timestamps and ownership when used with the right options. Run a final incremental pass during the window.
- Lower **DNS TTL** values a day or more before cutover so changes spread quickly, and raise them again afterwards.
- Make the old data **read-only** or disable access at the start of the window so no changes happen after the final copy.
- **Verify** with a checklist: file counts and sizes, permissions on sample folders, shares and their names, application logins, backups, monitoring. Have a business user confirm.
- Agree a **go/no-go decision point**. If verification fails before it, you roll back. After it, you fix forward.
- **Rollback** means returning users to the old system with no data loss. Test it in rehearsal. Capture any data changed on the new system before rolling back.
- Keep the old system intact for a **retention period** before decommissioning, then record it in the asset inventory as retired (Module 97).

### In practice
- A robocopy command for a final sync that mirrors data and keeps permissions (run from an elevated prompt; check it on a test folder first, because `/MIR` deletes files at the destination that are not at the source):

```powershell
robocopy \\FS01\Finance D:\Finance /MIR /COPYALL /DCOPY:DAT /R:1 /W:1 /XD "System Volume Information" /LOG:C:\Logs\final-sync.log /NP
```

- Verify sizes match, then compare permissions on a sample folder:

```powershell
(Get-ChildItem \\FS01\Finance -Recurse -File | Measure-Object Length -Sum).Sum
(Get-ChildItem \\FS02\Finance -Recurse -File | Measure-Object Length -Sum).Sum
icacls \\FS01\Finance\Reports
icacls \\FS02\Finance\Reports
```

- Switch the DFS namespace target to the new server and disable the old one (DFS Management or the `DFSN` module):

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

### Key terms
- **Cutover**: the switch of users from the old system to the new one.
- **Pre-seed**: copying data ahead of the window to shorten the final sync.
- **Go/no-go**: a planned decision point before committing.
- **Rollback**: returning to the previous system.
- **TTL**: time to live, how long DNS answers may be cached.

## Lesson 6: Domain consolidation and tenant-to-tenant moves

Mergers and reorganizations leave organizations with more than one domain, forest or Microsoft 365 tenant. Consolidating them is a larger version of the migrations in this module, with extra constraints on identity, mail and licensing.

### Key ideas
- Start with the **business goal**. Do the organizations need one shared environment, a trust between separate ones, or full consolidation? Each goal has a different cost.
- For on-premises Active Directory, choices include a **forest trust** (resources shared, identities stay separate), **migrating objects** into one domain with a migration tool, or **keeping both** and federating through Microsoft Entra ID.
- For Microsoft 365, a **tenant-to-tenant migration** moves mailboxes, OneDrive, SharePoint and Teams data from one tenant to another. Microsoft documents cross-tenant mailbox migration for Exchange Online; other workloads often need third-party tools. Confirm current capability and licensing before promising a date.
- **Identity mapping** is the heart of it: each user in the source needs one matching identity in the target. Decide the naming and UPN rules early, and plan how mail addresses and aliases carry over.
- Cutover affects **mail routing and coexistence**. During the move, users in both tenants need to see each other, and mail for a moved user must route to the new mailbox.
- Handle **devices** (rejoining or re-enrolling), **applications** with single sign-on, **certificates**, **licenses** and **compliance records** such as retention.
- Run in **waves**, as with domain migrations, and keep the source live until the last wave.
- **Communicate** carefully. Users change sign-in names, mail clients and sometimes devices; give clear instructions and a help route.

### In practice
- Planning table:

```text
Item              Source              Target                  Method
Users             contoso.local       fabrikam.com forest     ADMT, SID history
Mailboxes         Tenant A            Tenant B                Cross-tenant move
Files (OneDrive)  Tenant A            Tenant B                Third-party tool
Devices           Joined to Tenant A  Re-enrol in Tenant B    Autopilot reset
Licenses          Tenant A plans      Tenant B plans          Buy before wave 1
```

- Coexistence checks before each wave:

```text
- Users in both organizations see each other in the address list.
- Mail to a moved user lands in the new mailbox.
- Calendar free/busy works across both.
- Sign-in works with the new identity on every device the user owns.
```

- After the last wave, remove the trust, retire the old domain controllers, close the old tenant or domain after the retention period, and update the CMDB and documentation.

### Common mistakes
- Treating a consolidation as a technical move only, with no business owner.
- Leaving identity mapping rules until the middle of the project.
- Forgetting devices and applications that sign in with the old identity.
- Closing the source tenant or domain before data and retention duties are met.

### Key terms
- **Forest trust**: a trust between Active Directory forests that lets users access each other's resources.
- **Tenant**: an organization's Microsoft 365 or Microsoft Entra ID instance.
- **Coexistence**: the period when both environments run side by side.
- **Identity mapping**: matching each source account to one target account.
- **UPN**: user principal name, the sign-in name in the form user@domain.
