# Module 100: Enterprise Migrations

Sooner or later every server, domain and application has to move: the hardware is old, the operating system is leaving support, the company has bought another company, or the application is moving to a new platform. A migration is the most visible kind of change an administrator makes, because users notice at once if it goes wrong. This module teaches you to plan a migration, to choose between upgrading in place and moving to a new server, to handle domain moves, to migrate applications, to cut over and roll back safely, and to consolidate domains and tenants after a merger.

## Lesson 1: Plan a migration

Most migrations that fail were lost in the planning, not the weekend. A plan turns "move the file server" into a list of steps, owners, times and checks.

### Key ideas
- Start with an **inventory**: what is on the server (data, shares, roles, services, scheduled tasks, certificates), who uses it, and what depends on it (mapped drives, DFS namespaces, scripts, applications that point at its name or IP address).
- Find the **dependencies** before you touch anything. A server nobody mentions can still be the one a payroll job writes to every night.
- Set the **scope** and the **success criteria** in plain words: "all Finance data and NTFS permissions on the new server, shares with the same names, users notice nothing on Monday morning."
- Agree a **migration window** with the business. Choose a quiet time, and say what users can and cannot do during it.
- Pick the **method**: copy data ahead of time and sync the changes at cutover, or stop everything and copy once. Pre-staging data makes the window much shorter.
- Write a **rollback plan** before the migration starts: the point at which you decide to go back, and the exact steps to do it.
- Test on a copy first. A **pilot** with a small group or a non-critical share finds problems cheaply.
- **Communicate** early and again before the window: what is changing, when, what users must do, and who to contact.
- Take a **backup** of the source and prove it can be restored. Do this before the work, not during.

### In practice
- A simple plan for moving a file server fits on one page:
  1. Inventory shares, sizes, permissions and who uses them.
  2. Build and patch the new server, and join it to the domain.
  3. Pre-copy the data in the days before the weekend.
  4. During the window, stop access to the old shares, do a final sync, recreate shares and check permissions.
  5. Switch users to the new server and verify.
  6. Keep the old server, read-only and powered on or off, for an agreed period.
- Useful discovery commands:

```powershell
# Shares on the old server, with paths
Get-SmbShare | Where-Object { -not $_.Special } | Select-Object Name, Path, Description

# Open files and connected sessions (who is using it right now)
Get-SmbSession
Get-SmbOpenFile

# Size of a folder tree, in GB
(Get-ChildItem D:\Finance -Recurse -File -ErrorAction SilentlyContinue |
  Measure-Object Length -Sum).Sum / 1GB
```
- Record a **verification checklist** in advance: file counts, total size, spot-checked permissions, a test user opening a file, the DFS path resolving to the new server.

### Common mistakes
- Starting the work before the dependencies are known, then finding a script that still points at the old server name.
- Having no rollback plan, or one that was never read until things went wrong.
- Migrating during a busy period because the window was never agreed.
- Trusting a backup that has never been restored.
- Telling users the day before, or not at all.

### Key terms
- **Migration**: moving data, services or users from one system to another.
- **Inventory**: a list of what exists and what depends on it.
- **Pre-staging**: copying data ahead of the cutover so the final sync is short.
- **Migration window**: the agreed time in which the change is made.
- **Rollback plan**: the steps to return to the old state if the migration fails.

## Lesson 2: Server upgrades

There are two ways to get a server onto a newer version of Windows Server: upgrade it where it stands, or build a new server and move to it. Each has its place.

### Key ideas
- An **in-place upgrade** installs the new version over the old one and keeps roles, settings and data. It is quick and keeps the server name and address, but it carries every old problem forward and a failure is hard to undo.
- A **migration to a new server** (sometimes called a side-by-side or clean install) builds a fresh server and moves the roles and data to it. It takes longer but gives a clean start and leaves the old server intact as a fallback.
- Windows Server supports in-place upgrades only along defined paths, which Microsoft publishes and which can change between versions. Check **Microsoft's current upgrade-path documentation** before choosing: generally the upgrade must keep the same edition type and installation option (for example, Server Core stays Server Core), and upgrades that skip several versions may have to be done in more than one step.
- **Windows Server Migration Tools** is an optional feature that helps move roles, features and data (for example file shares and some settings) from an older server to a newer one. Check the documentation for which source and target versions and which roles it supports.
- **Storage Migration Service**, managed in Windows Admin Center, can inventory a source server, transfer files and shares with their security settings to a new server, and cut over so that the new server takes the old server's name and address. It is designed for file servers and similar workloads.
- Before you upgrade or migrate, check that the **hardware and software are supported**: drivers, backup agents, antivirus and the application itself must support the new version.
- Always have a **backup and a way back**: a tested backup, or for a virtual machine a checkpoint or snapshot taken just before the upgrade (a checkpoint is not a backup, and should not be kept for long).
- **Domain controllers** are special. Do not upgrade them in place as a habit: the common approach is to add a new domain controller on the new version, move the roles, and demote the old one.
- Plan the **support lifecycle**. A server that is migrated to a version close to the end of support has only moved the problem.

### In practice
- Check the version and edition before planning:

```powershell
Get-ComputerInfo -Property OsName, OsVersion, WindowsEditionId
Get-WindowsFeature | Where-Object Installed
```
- Compare the installed roles on the old server with what the new server needs, then install them on the new server before you move any data.
- To move a file server with the Storage Migration Service, the high-level steps are: install the Storage Migration Service and its proxy on the orchestrator, create a job, **inventory** the source, **transfer** the data to the destination, then **cut over**. Transfers can be repeated, so you can run a first transfer days ahead and a final one at the window.
- When data is moved by hand, `robocopy` copies files with their permissions:

```powershell
robocopy D:\Finance \\NEWFS01\Finance /MIR /COPYALL /DCOPY:DAT /R:2 /W:5 /MT:16 /XD "System Volume Information" /LOG:C:\Logs\finance-sync.log
```

  `/MIR` makes the destination mirror the source (and so **deletes** files at the destination that are not at the source: read the command twice, and swap the paths and you can wipe your data). `/COPYALL` copies data, attributes, timestamps, NTFS security, owner and auditing information. Run it with `/L` first to list what it would do without copying.
- After the move, verify instead of assuming: compare file counts and sizes, and check permissions on a sample with `Get-Acl`.

### Common mistakes
- Upgrading in place on an unsupported path or without checking application support, then having no way back.
- Using a checkpoint as the only backup.
- Running `robocopy /MIR` with source and destination the wrong way round.
- Forgetting that `robocopy` does not copy share definitions, so the shares must be recreated separately (or moved with a tool that does).
- Upgrading a domain controller in place without a plan to handle failure.

### Key terms
- **In-place upgrade**: installing a newer version over the existing installation.
- **Side-by-side migration**: building a new server and moving to it while the old one stays available.
- **Windows Server Migration Tools**: tools that move roles, features and data to a newer server.
- **Storage Migration Service**: a feature that transfers files and shares to a new server and can take over the old server's identity.
- **robocopy**: a command-line tool for copying files and folders with their security information.

## Lesson 3: Domain migrations

Moving servers is one thing. Moving users, computers and groups from one Active Directory domain to another is another, because identity is what holds everything together.

### Key ideas
- Every account and group in Active Directory has a **security identifier (SID)**. Permissions on files and shares are stored against SIDs, not names. Move an account to a new domain and it gets a **new SID**, so it would lose access unless the old one is carried with it.
- **SID history** is an attribute that can hold the old SID of a migrated account. Access checks include it, so a migrated user can still reach resources whose permissions still list the old SID, while you update permissions over time. Treat it as a temporary bridge, and clean it up afterward.
- The **Active Directory Migration Tool (ADMT)** is Microsoft's tool for migrating users, groups, computers and service accounts between domains in the same or different forests, with options such as SID history and password migration. Check Microsoft's documentation for the current supported versions and prerequisites before you use it.
- **Trusts** must exist between the source and target domains so the two sides can talk during and after the move.
- A migration is usually done in **waves**: a pilot group first, then departments, so problems affect few people and are fixed before the next wave.
- Computers have to be moved too: **machine accounts** are migrated and then the computer is rejoined to the new domain. User profiles must be translated so that people keep their desktop and files.
- **Service accounts and applications** are the part most often forgotten. A service running as `OLDDOMAIN\svc-sql` stops working when the old domain goes away.
- DNS, DHCP, Group Policy and **name resolution** need attention: policies in the old domain do not follow users, so the equivalent policies must exist in the target.
- Plan the **end state**: when the trust and the old domain are removed, and when SID history is cleared.

### In practice
- A common sequence:
  1. Establish a trust and test name resolution between the domains.
  2. Create the target organizational units and the equivalent Group Policy objects.
  3. Migrate groups first, then users, so group memberships can be rebuilt.
  4. Migrate a pilot wave of computers and users, and test logon, drives and applications.
  5. Translate security on file servers so permissions reference the new accounts.
  6. Migrate the remaining waves, then retire the trust and the old domain.
- Check name resolution and trust health from PowerShell and the command line:

```powershell
Resolve-DnsName olddomain.example.com
nltest /domain_trusts
Get-ADTrust -Filter * | Select-Object Name, Direction, TrustType
```
- Look at the SID history on a migrated account:

```powershell
Get-ADUser jsmith -Properties SIDHistory | Select-Object SamAccountName, SIDHistory
```
- Plan for **rollback** at the wave level. Keep the source accounts, disabled, until the wave is accepted.

### Common mistakes
- Forgetting service accounts, scheduled tasks and applications that name the old domain.
- Leaving SID history in place indefinitely, which keeps old access alive and complicates security audits.
- Migrating everyone in one weekend with no pilot.
- Not translating permissions on file servers, so users depend on SID history forever.
- Deleting the source accounts before the wave is accepted.

### Key terms
- **SID**: the unique identifier of a security principal, such as a user or group.
- **SID history**: an attribute holding old SIDs so migrated accounts keep access to old resources.
- **ADMT**: the Active Directory Migration Tool.
- **Trust**: a relationship that lets one domain authenticate users from another.
- **Wave**: one planned batch of users and computers in a migration.

## Lesson 4: Application migrations

Applications are often the hardest part, because the people who set them up may be gone and the dependencies are rarely written down.

### Key ideas
- Start by **understanding the application**: its components (web front end, application server, database), where it stores data and configuration, which accounts it runs as, which ports it uses and which other systems it talks to.
- Check **compatibility** with the new operating system and version of any supporting software (.NET, the database engine, runtimes). Ask the vendor, or test in a lab.
- Choose a **migration approach**. Common ones: rehost (move it as it is), reinstall on a new server and restore its data, upgrade to a newer release, or replace it.
- **Databases** need their own care. Back up and restore, or use the database's own tools for detaching and attaching or log shipping, and check that logins, jobs and linked servers come across.
- **Connection strings, DNS names and certificates** are the usual causes of "it works on the old server": a hard-coded server name, a certificate that does not match the new name, a firewall rule that was never copied.
- **Use a name, not an address.** Point users and other systems at a DNS alias (a CNAME) so that a later move is a DNS change rather than a change in every client. During a cutover, lower the **TTL** of the record in advance so the change takes effect quickly.
- Move **licensing and activation** deliberately: some products tie licences to hardware or names.
- **Test with the people who use it**, using real tasks, not just a login page. Agree who signs off.
- Document the **new** build as you go, so the next migration is easier.

### In practice
- Build an application checklist:
  - Where is it installed, and which services does it run?
  - Which account does each service run as, and what does it need access to?
  - Which database, share or other server does it use?
  - Which ports and firewall rules does it need?
  - Which certificates, schedules, jobs and integrations does it have?
- Look at what an application is doing on the old server:

```powershell
Get-Service | Where-Object Status -eq Running | Select-Object Name, DisplayName
Get-ScheduledTask | Where-Object State -ne Disabled | Select-Object TaskName, TaskPath
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
```
- Lower the TTL on a DNS record ahead of a cutover, then confirm the record resolves to the new server afterwards:

```powershell
Resolve-DnsName app.example.com -Type CNAME
```
- Run the old and new side by side for a short time, if the application allows it, so you can compare behaviour.

### Common mistakes
- Treating an application as "just files" and missing its database, services and scheduled jobs.
- Leaving the old server name in a connection string or a user's shortcut.
- Skipping a test with real users, so the first real test is Monday morning.
- Forgetting certificates and licences until the application refuses to start.
- Changing a DNS name before lowering its TTL, so half the users still reach the old server for hours.

### Key terms
- **Rehost**: moving an application to new infrastructure without changing it.
- **Connection string**: the setting that tells an application how to reach its database.
- **CNAME**: a DNS record that makes one name an alias for another.
- **TTL**: how long a DNS answer may be cached.
- **Dependency**: something an application needs in order to work, such as a database or a certificate.

## Lesson 5: Cutover and rollback

Cutover is the moment users switch from the old system to the new one. Rollback is the way back. A calm cutover is the result of both being rehearsed.

### Key ideas
- The cutover is a short, ordered **runbook**: each step has an owner, a time and a way to check it worked.
- Define a **go/no-go point**: a time and a set of checks after which you either continue or roll back. Decide it in advance, not under pressure.
- **Freeze** changes to the source before the final sync, so nothing is written after you copy it. For a file server, set the shares to read-only or stop access.
- Do a **final sync** of the changes since the last copy, then verify: file counts, sizes, and permissions on a sample.
- **Switch access**: recreate or move the shares, change the DFS folder target or the DNS record, and update anything else that points to the old server.
- **Verify as a user would**: log on as a test user, open a file, save a file, open a mapped drive, and check that access is denied where it should be.
- Keep the **old system intact** and unchanged until you are sure. A rollback is easy if the old system is still there and nothing has been written to the wrong place.
- Watch for **split-brain**: if some users write to the old system and some to the new one after the switch, you now have two versions of the truth. Block writes to the old system once you cut over.
- **Hypercare** is the period after cutover when extra support is on hand for the first days.
- Decommission only after a **retention period**: once the new system has run cleanly for an agreed time and a backup of the old data exists, retire the old one.

### In practice
- Verify a copy and permissions:

```powershell
# Compare file counts and sizes
$src = Get-ChildItem \\OLDFS01\Finance -Recurse -File | Measure-Object Length -Sum
$dst = Get-ChildItem \\NEWFS01\Finance -Recurse -File | Measure-Object Length -Sum
"{0} files / {1} bytes at the source, {2} files / {3} bytes at the destination" -f $src.Count, $src.Sum, $dst.Count, $dst.Sum

# Compare permissions on a sample folder
(Get-Acl \\OLDFS01\Finance\Payroll).Access | Select-Object IdentityReference, FileSystemRights
(Get-Acl \\NEWFS01\Finance\Payroll).Access | Select-Object IdentityReference, FileSystemRights
```
- With DFS Namespaces, users reach files through a namespace path such as `\\example.com\Files\Finance`. At cutover you disable the folder target on the old server and enable the target on the new one, so users do not need to change anything:

```powershell
Set-DfsnFolderTarget -Path "\\example.com\Files\Finance" -TargetPath "\\OLDFS01\Finance" -State Offline
New-DfsnFolderTarget -Path "\\example.com\Files\Finance" -TargetPath "\\NEWFS01\Finance"
```
- If a check fails before the go/no-go point, **roll back**: re-enable the old target or DNS record, remove write blocks on the old system, tell users, and plan a second attempt with what you learned.
- Record what happened, and update the runbook for next time.

### Common mistakes
- No go/no-go point, so the team keeps pushing through a failing cutover.
- Letting users write to the old system after cutover.
- Rolling back without a way to bring back the changes users made on the new system.
- Decommissioning the old server the same day.
- Not testing as a real user, only as an administrator.

### Key terms
- **Cutover**: the switch from the old system to the new one.
- **Runbook**: an ordered, checked list of steps for a change.
- **Go/no-go**: the agreed decision point to continue or roll back.
- **Hypercare**: extra support right after a cutover.
- **Split-brain**: two copies of the data both being changed independently.

## Lesson 6: Domain consolidation and tenant-to-tenant moves

Mergers and acquisitions leave an organization with more directories than it wants. Consolidation brings them together, and the same ideas apply whether the directory is on-premises Active Directory or a cloud tenant.

### Key ideas
- Consolidation starts with a **business decision**: which directory survives, and what happens to the others. The technical work follows from that.
- On-premises, the options are to **migrate objects into one existing domain** (with ADMT or similar tools, as in lesson 3), to restructure the forest, or to keep several domains and join them with trusts as a temporary measure. Fewer domains mean less to manage and secure.
- Two organizations often have **conflicts**: the same account name, the same group name, overlapping IP ranges, the same DNS zone name or clashing Group Policy. Find these in discovery, not at cutover.
- **Identity in the cloud** matters as much: many organizations run Microsoft Entra ID (formerly Azure AD) and Microsoft 365 tenants. A **tenant-to-tenant migration** moves users, mailboxes, files and teams from one tenant to another, and must be planned like any other migration.
- Moving between tenants is not a simple copy. Mailbox, file and collaboration data are usually moved with Microsoft-supported or third-party migration tools, and some items (for example certain app registrations, licences or chat history) may not move across fully. Check Microsoft's documentation and the tool's list of what it supports.
- Plan the **coexistence period**: while both organizations exist, people must still see each other in the address book, share calendars and reach each other's resources. This often needs shared domain names, mail routing and cross-tenant access settings, set up on purpose.
- **Domain names** can be attached to only one tenant at a time, so moving a custom domain from one tenant to another is a careful, timed step.
- **Licensing, security and compliance settings** (conditional access, multi-factor authentication, retention) differ between tenants and need to be reconciled, not copied.
- **Hybrid identity** (an on-premises directory synchronised to the cloud with Microsoft Entra Connect) needs particular care when the directory behind it changes, so plan the synchronisation changes explicitly.
- Keep the **source tenant** for a period after the move for rollback and for data you did not move.

### In practice
- Compare the two sides before you start, using lists you can read:

```powershell
# On-premises: find accounts that exist with the same name in two domains
$a = Get-ADUser -Filter * -Server dc01.olddomain.example.com | Select-Object -ExpandProperty SamAccountName
$b = Get-ADUser -Filter * -Server dc01.newdomain.example.com | Select-Object -ExpandProperty SamAccountName
Compare-Object $a $b -IncludeEqual | Where-Object SideIndicator -eq '=='
```
- A tenant migration plan usually includes:
  1. Discovery of users, mailboxes, groups, sites, teams, domains and applications in the source tenant.
  2. Mapping each source user to a target user and a licence.
  3. Setting up coexistence (mail flow, free/busy sharing, cross-tenant access).
  4. Pilot migration, then batches.
  5. Domain move and mail cutover, and then the final sync.
  6. Verification, support and retention of the source.
- Communicate more than usual. People change email addresses, sign-in names and sometimes the way they sign in, and need to know what to do on the day.

### Common mistakes
- Starting the technical work before deciding which identity wins.
- Finding duplicate account names or overlapping address ranges at cutover.
- Assuming everything copies across, then discovering that some data and settings do not.
- Moving a custom domain without planning the mail flow around the move.
- Ending the old tenant or domain too early, taking away the way back.

### Key terms
- **Consolidation**: reducing several directories or tenants to fewer ones.
- **Tenant**: an organization's dedicated instance of a Microsoft cloud service, with its own directory.
- **Coexistence**: the period when two environments run side by side and must work together.
- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure Active Directory.
- **Hybrid identity**: using an on-premises directory together with a cloud directory.
