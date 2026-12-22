# Module 100: Enterprise Migrations

Servers, domains and applications all reach the end of their life. Hardware ages out, an operating system leaves support, two companies merge, or an application has to move to a platform that can still be patched. A migration is a change that touches many people at once, so it succeeds or fails on planning, verification and a way back. This module teaches you to plan a migration, choose between upgrading in place and moving to a new server, handle the domain, move applications, cut over and roll back, and consolidate domains and tenants.

## Lesson 1: Plan a migration

A migration plan answers four questions before anything is copied: what is moving, who depends on it, when can it move, and how will you know it worked.

### Key ideas
- **Inventory first.** List what the old server does: shares, permissions, roles, scheduled tasks, services, installed software, certificates, printers, and which accounts and computers connect to it. The things nobody remembered are the ones that break.
- **Map dependencies** in both directions. What does this server rely on (DNS, a domain controller, a database) and what relies on it (mapped drives, scripts, applications, backup jobs, monitoring)?
- Choose a **migration approach**. Common ones are in-place upgrade, side-by-side migration to a new server, and rebuild from code. Each has trade-offs in downtime, risk and clean-up.
- Define **success criteria** you can test: file counts and sizes match, permissions match, users can open their files, the application passes its test cases.
- Pick a **window** with the business, usually a weekend or an agreed maintenance period, and tell users what will be unavailable and when.
- Write the **rollback plan** at the same time as the migration plan. Decide the point of no return and who makes the go or no-go call.
- Take a **verified backup** before starting, and prove you can restore from it.
- Record the plan as a short **runbook**: ordered steps, who does each, how long each should take, and how to check each.

### In practice
A first inventory of a file server can come from PowerShell:

```powershell
Get-SmbShare | Where-Object { -not $_.Special } |
    Select-Object Name, Path, Description
Get-WindowsFeature | Where-Object Installed
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' }
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -eq 'Running' }
```

Then add a simple timeline to the runbook, for example:

1. Friday 17:00: announce the freeze, take a final backup.
2. Friday 18:00: first full copy to the new server.
3. Saturday 09:00: final sync, shares recreated, tests run.
4. Saturday 13:00: go or no-go decision.
5. Saturday 14:00: cut over; Sunday: user checks and monitoring.

### Common mistakes
- Starting to copy before the inventory is finished.
- Forgetting the quiet dependencies: a scheduled task, a service account, a script that uses the old server name.
- Writing a rollback plan after the migration has failed.
- Having no test that proves success, so "it seems fine" becomes the check.

### Key terms
- **Migration**: moving a workload to a new server, platform or domain.
- **Runbook**: the ordered, step-by-step procedure for a change.
- **Success criteria**: specific checks that show the migration worked.
- **Point of no return**: the step after which rolling back is no longer practical.

## Lesson 2: Server upgrades

There are two ways to get a workload onto a newer Windows Server: upgrade the operating system where it is, or build a new server and move the workload to it.

### Key ideas
- An **in-place upgrade** runs Setup from the new installation media on the existing server and keeps roles, data and settings. It is quick to start but carries the old server's history with it, and the rollback is a restore.
- Microsoft supports upgrading across several releases in one step (up to four versions at a time in recent releases). Always check the current supported upgrade paths on Microsoft Learn, because they depend on edition, language and version.
- A **side-by-side migration** (also called a migration to new hardware or a new VM) builds a clean server and moves data and settings across. The old server stays untouched until you retire it, which makes rollback simple.
- Side-by-side is usually the better choice for important servers, for servers with long histories, and for hardware or virtualization changes. In-place suits simple, well-understood roles with a good backup.
- **Storage Migration Service**, managed in Windows Admin Center, inventories an old server, transfers files, security settings and shares to a new one, and can then move the old server's identity (name and IP address) onto the new server.
- **Robocopy** is the dependable tool for copying files with permissions, and it is built into Windows.
- Check **compatibility** first: supported hardware, drivers, applications, and roles that changed or were removed between versions.
- After the move, patch, apply your baseline, and re-enable monitoring and backup on the new server.

### In practice
Before an in-place upgrade, take a backup or checkpoint, free disk space, update the existing server and run Setup from the media, choosing to keep files and apps. For a side-by-side file server move, copy the data with its permissions:

```powershell
# Preview first: /L lists what would be copied and changes nothing
robocopy D:\Finance \\NEWFS01\D$\Finance /E /COPYALL /DCOPY:DAT /R:1 /W:1 /MT:16 /L /LOG:C:\Logs\preview.txt

# Then run it for real
robocopy D:\Finance \\NEWFS01\D$\Finance /E /COPYALL /DCOPY:DAT /R:1 /W:1 /MT:16 /LOG:C:\Logs\copy.txt
```

`/COPYALL` copies data, attributes, timestamps, NTFS security, owner and auditing information. `/DCOPY:DAT` keeps directory data, attributes and timestamps. Run it as an account that can read everything and write to the destination.

Recreate the shares and their permissions on the new server. Read them from the old one first:

```powershell
Get-SmbShare -Name Finance | Format-List *
Get-SmbShareAccess -Name Finance
New-SmbShare -Name Finance -Path D:\Finance -FullAccess 'CONTOSO\Finance-Admins' -ChangeAccess 'CONTOSO\Finance-Users'
```

### Common mistakes
- Running `robocopy /MIR` with the source and destination the wrong way round. `/MIR` deletes files in the destination that are not in the source. Preview with `/L` first.
- Copying files without the security information, so everything inherits the wrong permissions.
- Upgrading in place with no tested restore.
- Forgetting that share-level permissions are separate from NTFS permissions and have to be recreated too.

### Key terms
- **In-place upgrade**: upgrading the operating system on the same server.
- **Side-by-side migration**: building a new server and moving the workload to it.
- **Storage Migration Service**: a Windows Server feature that moves file servers to new servers or the cloud.
- **Robocopy**: the Windows command-line tool for reliable, restartable file copies.

## Lesson 3: Domain migrations

Moving servers inside one domain is mostly about files and services. Moving Active Directory itself, the domain controllers that hold identity, needs extra care because everything depends on it.

### Key ideas
- To replace domain controllers, **add new ones, then retire the old ones**. Install the AD DS role on the new server, promote it, let it replicate, and check health before removing anything.
- Move the **FSMO roles** (the five operations master roles) to a new domain controller before demoting the old holder: `Move-ADDirectoryServerOperationMasterRole`. List current holders with `netdom query fsmo`.
- Confirm **SYSVOL replication** uses DFS Replication. A domain that still uses the old File Replication Service must be migrated first.
- Update **DNS and DHCP** so clients and servers point at the new domain controllers' addresses before the old ones go away.
- Raise the **domain and forest functional levels** only after every older domain controller is gone. Raising them is not easily undone, so treat it as a one-way step.
- Moving objects between domains or forests is a different job from upgrading. The **Active Directory Migration Tool (ADMT)** migrates users, groups and computers between domains, with **SID history** keeping access to resources while permissions are cleaned up.
- Domain-joined computers and servers that move to a new domain must be **re-joined**, and their profiles, mapped drives and permissions checked.
- Trusts allow access between domains during a transition, but they are temporary scaffolding, not an end state.

### In practice
Check the health of a domain before and after each change:

```powershell
dcdiag /v
repadmin /replsummary
netdom query fsmo
Get-ADDomainController -Filter * | Select-Object Name, Site, OperatingSystem
```

A typical sequence for replacing the old domain controller `DC01` with `DC03`:

1. Install Windows Server on `DC03`, join it to the domain and add the AD DS role.
2. Promote it as an additional domain controller and wait for replication.
3. Run `dcdiag` and `repadmin /replsummary`; fix any errors.
4. Move the FSMO roles to `DC03`.
5. Point DNS and DHCP settings at `DC03`.
6. Demote `DC01` cleanly, remove it from the domain, and then retire it.

### Common mistakes
- Powering off an old domain controller instead of demoting it, which leaves stale metadata in the directory.
- Moving FSMO roles, then forgetting the old address is still hard-coded in DHCP, DNS forwarders or application configuration.
- Raising functional levels before the last old domain controller is gone.
- Migrating users with ADMT without a plan to clean up SID history afterwards.

### Key terms
- **FSMO roles**: the five special Active Directory roles held by specific domain controllers.
- **SYSVOL**: the shared folder that holds Group Policy files and logon scripts, replicated between domain controllers.
- **ADMT**: Active Directory Migration Tool, for moving objects between domains and forests.
- **SID history**: an attribute that keeps a migrated account's old identity so it can still reach resources.

## Lesson 4: Application migrations

Applications are harder to move than files because they depend on names, accounts, certificates, databases and settings that are scattered across the server.

### Key ideas
- Know what you are moving. Collect the vendor's installation and upgrade guide, the version, the configuration files, the **connection strings**, the service accounts, the certificates and the licensing terms.
- Choose the approach:
  - **Rehost** (lift and shift): move it as it is to a new server or virtual machine.
  - **Replatform**: move it to a newer operating system or a managed platform with small changes.
  - **Replace**: retire it and adopt a different product.
- Check that the vendor **supports** the application on the target operating system and database version. An unsupported combination can leave you without help when something breaks.
- Move **data separately** from the application where you can. A database is usually backed up and restored, or replicated, rather than copied as files.
- Applications often refer to a server by name. A **DNS alias (CNAME)** or a load balancer name lets you change what sits behind the name without touching every client.
- Account for **service accounts and permissions**. Prefer group managed service accounts (gMSAs) where the application supports them.
- Move **certificates** with their private keys (or issue new ones) and rebind them to the application, for example the IIS site binding.
- Rehearse in a **test environment** first and give the application owner a short list of test cases to run.

### In practice
Capture the details that are easy to lose:

```powershell
Get-CimInstance Win32_Service | Where-Object { $_.StartName -notmatch 'LocalSystem|LocalService|NetworkService' } |
    Select-Object Name, StartName, PathName
Get-WebBinding            # IIS bindings (WebAdministration module)
Get-ChildItem Cert:\LocalMachine\My | Select-Object Subject, NotAfter, Thumbprint
```

Then follow a checklist: restore the database, install the application, restore its configuration, update connection strings, bind the certificate, start the services, test with the owner, and only then repoint the DNS alias.

### Common mistakes
- Hard-coded server names in configuration files, scripts or shortcuts that nobody found.
- Moving the application but not the scheduled tasks and service accounts it needs.
- Forgetting certificates and licence keys that are tied to the old machine.
- Testing only that the application starts, not that real tasks work end to end.

### Key terms
- **Rehost**: moving an application unchanged to new infrastructure.
- **Replatform**: moving an application with limited changes to a newer platform.
- **Connection string**: the setting that tells an application how to reach its database.
- **gMSA**: a group managed service account with a password that Active Directory manages automatically.

## Lesson 5: Cutover and rollback

The cutover is the moment users switch from the old server to the new one. It should be boring, because everything difficult was done and tested before it.

### Key ideas
- **Lower DNS TTL** values a few days before the cutover so that clients pick up the change quickly, and restore them afterwards.
- Run a **final sync** after a change freeze, so the new server has everything up to the last minute. For files, repeat the copy and let it transfer only changes.
- Make the old data **read-only** or take the old shares offline during the final sync, so no one edits files that will not be copied.
- Switch the **name**: update DNS, change the DFS Namespace folder target, or repoint the alias. A DFS namespace is the cleanest approach, because users keep the same path and only the target behind it changes.
- **Verify** with the success criteria from the plan: counts and sizes, permissions on sample folders, a test user opening and saving a file, the application's test cases.
- Keep the old server **intact but offline from users** for an agreed period (often days to weeks) before decommissioning it, so rollback stays possible.
- A **rollback** reverses the switch: point DNS or DFS back to the old server and restore any data that changed. It is only possible while the old data is still valid, which is why you decide the point of no return in advance.
- After cutover, watch **monitoring, logs and the help desk** closely, then close the change with a short report.

### In practice
Switch a DFS folder to the new server and keep the old target in reserve:

```powershell
# Add the new target and disable the old one (referrals stop immediately)
New-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\NEWFS01\Finance'
Set-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\OLDFS01\Finance' -State Offline
```

Verify the permissions on a sample folder and compare the two sides:

```powershell
Get-Acl D:\Finance\Budgets | Format-List
robocopy D:\Finance \\NEWFS01\D$\Finance /E /L /NJH /NJS /NDL /NC /NS
```

If the verification fails, rollback is the reverse:

```powershell
Set-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\OLDFS01\Finance' -State Online
Set-DfsnFolderTarget -Path '\\contoso.com\Public\Finance' -TargetPath '\\NEWFS01\Finance' -State Offline
```

### Common mistakes
- Changing the DFS target but leaving users on mapped drives that point straight at the old server name.
- Skipping the final sync, so files saved after the first copy are lost.
- Decommissioning the old server the same day, with no way back.
- Not agreeing in advance who can call a rollback, so the decision drags on while users are affected.

### Key terms
- **Cutover**: the switch from the old system to the new one.
- **Rollback**: returning to the old system after a failed change.
- **TTL**: how long a DNS answer may be cached.
- **DFS Namespace**: a virtual folder tree whose folders point at one or more shared folder targets.

## Lesson 6: Domain consolidation and tenant-to-tenant moves

Mergers and reorganisations leave you with more than one domain, forest or Microsoft 365 tenant. Consolidation means bringing them under one identity system.

### Key ideas
- Decide the **target**: which domain, forest or tenant survives, and what happens to the other. This is a business decision as much as a technical one, so get it agreed in writing.
- **Inventory both sides**: users, groups, computers, group policies, naming conventions, DNS zones, DHCP scopes, certificates and applications that authenticate against the directory.
- Resolve **conflicts early**: duplicate usernames, overlapping IP ranges, clashing group names and different password and security policies.
- For on-premises domains, build a **trust** between them so users can reach resources while objects move, then migrate users, groups and computers (ADMT is the classic tool) and clean up SID history afterwards.
- Group Policy objects are not moved by ADMT. Review them, recreate or import the ones you still need, and test them in the target domain.
- For **Microsoft 365 tenant-to-tenant** moves, mail, OneDrive, SharePoint and Teams each have their own migration method. Microsoft offers cross-tenant mailbox migration and cross-tenant OneDrive migration, and third-party tools cover other workloads. Check current Microsoft documentation, because the supported scenarios change.
- Users in a new tenant are usually **new accounts** matched to the old ones, so plan for sign-in changes, MFA re-registration, licences and shared mailboxes.
- Migrate in **waves**: a pilot group first, then departments, with a communication to each group before and after.
- Plan the **end of the old environment**: when the old domain or tenant is switched to read-only, when it is archived and when it is deleted.

### In practice
A consolidation plan often reads like this:

1. Agree the target domain and the retirement date for the source.
2. Establish DNS conditional forwarders and a trust between the two domains.
3. Pilot with ten users and their computers: migrate accounts, re-join computers, check profiles and file access.
4. Migrate each department in a wave, with a rollback for each wave (the source account stays enabled until the wave is verified).
5. Remove SID history and the trust once nothing depends on them.
6. Demote the source domain controllers and retire the domain.

### Common mistakes
- Migrating users but forgetting service accounts, shared mailboxes and applications that authenticate against the old domain.
- Leaving SID history in place indefinitely, which keeps old access paths alive.
- Moving everyone in one weekend with no pilot.
- Not telling users that their sign-in name, MFA or Outlook profile will change.

### Key terms
- **Consolidation**: merging several domains, forests or tenants into one.
- **Trust**: a relationship that lets users in one domain be given access in another.
- **Tenant**: a Microsoft 365 or Entra organisation boundary.
- **Wave**: a planned group of users or systems migrated together.
