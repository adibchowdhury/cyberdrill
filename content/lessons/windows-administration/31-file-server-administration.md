# Module 31: File Server Administration

## Lesson 1: SMB shares on servers

A file server is a server whose main job is to hold shared folders so many people can use them. Module 18 covered sharing a folder. This module builds on that: the **File Server** role, how to lay out shares for departments, and how to manage them across more than one server. Clients reach shared folders over **SMB** (Server Message Block), which uses TCP port 445.

### Key ideas
- The **File and Storage Services** role has basic storage services installed by default. The **File Server** role service is what you add to host shares: `FS-FileServer`.
- Access to a share is decided twice. **Share permissions** are checked first, then **NTFS permissions** on the folder. The user gets the more restrictive result of the two.
- A common pattern is to set the share permission to a broad group with Change or Full Control, and do the real access control with NTFS permissions on the folders. That keeps one place to manage.
- Give permissions to **groups**, never to individual users. Use a pattern such as one group for read access and one for modify access per department.
- Keep shares on a data volume, not the `C:` drive that holds the operating system, so a full data disk cannot stop the server from running.
- One share per department (for example Finance, Marketing and Shipping) is easier to secure and to give a quota than one huge share with everything inside it.
- A server can also hold hidden shares. A share name ending in `$` is not listed when browsing, but it is not a security control.

### In practice
- Install the role service, create the folders and share them:

```powershell
Install-WindowsFeature FS-FileServer
New-Item -Path D:\Shares\Finance -ItemType Directory
New-SmbShare -Name Finance -Path D:\Shares\Finance -ChangeAccess "HARBORLINE\Finance-Modify" -ReadAccess "HARBORLINE\Finance-Read"
```

- Review what a server is sharing, and who can use each share:

```powershell
Get-SmbShare
Get-SmbShareAccess -Name Finance
```

- Set the NTFS permissions with `icacls` or the folder's Security tab, as in module 13, and test by signing in as a member of each group.
- See who is connected right now with `Get-SmbSession` and which files are open with `Get-SmbOpenFile`.

### Common mistakes
- Granting access to `Everyone` on both the share and the folder, then forgetting about it.
- Setting restrictive share permissions and restrictive NTFS permissions that do not match, then spending an hour working out which one is blocking a user.
- Putting shares on the system drive.
- Naming shares after a server (`HQ-FS01-Finance`). When data moves to another server, every shortcut and mapped drive breaks. The next lessons fix this.

### Key terms
- **SMB**: the protocol Windows uses for file and printer sharing.
- **File Server role service**: the part of File and Storage Services that hosts shares.
- **Share permissions and NTFS permissions**: two separate checks, with the stricter result applying.
- **Hidden share**: a share whose name ends in `$`.

## Lesson 2: DFS Namespaces

Users should not have to know which server holds their files. **DFS Namespaces** (Distributed File System) gives them one stable path, such as `\\harborline.local\Departments`, and quietly points each folder under it at a real share on a real server. When the data moves, you change where the folder points, and the path users type stays the same.

{{visual:dfs-referral}}

### Key ideas
- A **namespace** is a virtual tree of folders. The tree is just pointers: the files stay on the file servers.
- A **namespace server** hosts the namespace. The **root** is the top of the tree, and each **folder** below it has one or more **folder targets**, which are real shared folders such as `\\HQ-FS01\Finance`.
- A **domain-based namespace** starts with the domain name (`\\harborline.local\Departments`). Its settings are stored in Active Directory, and it can be hosted on more than one namespace server for availability. A **standalone namespace** starts with a server name and lives on one server.
- Use a domain-based namespace for most business shares. The namespace server needs the **DFS Namespaces** role service, `FS-DFS-Namespace`.
- When a client opens a DFS path, a namespace server gives it a **referral**: a list of targets to try. The client caches the referral for a time set by the folder's **TTL**.
- A folder with two or more targets can point to several servers. Clients are normally sent to a target in their own Active Directory site first.
- The namespace gives a path that does not change, but it does not copy data. Copying between targets is DFS Replication, the next lesson.

### In practice
- Install the role service and the management tools, then create a domain-based namespace. The root needs a shared folder on the namespace server:

```powershell
Install-WindowsFeature FS-DFS-Namespace -IncludeManagementTools
New-Item -Path D:\DFSRoots\Departments -ItemType Directory
New-SmbShare -Name Departments -Path D:\DFSRoots\Departments -FullAccess "Everyone"
New-DfsnRoot -Path "\\harborline.local\Departments" -TargetPath "\\HQ-FS01\Departments" -Type DomainV2
```

- Add a folder that points at a real share:

```powershell
New-DfsnFolder -Path "\\harborline.local\Departments\Finance" -TargetPath "\\HQ-FS01\Finance"
```

- Use **DFS Management** (`dfsmgmt.msc`) to see the tree, or `Get-DfsnFolderTarget` from PowerShell. Then open the DFS path from a client and confirm the files appear.
- Map the DFS path with Group Policy rather than the server path, so drive maps survive a server replacement.

### Common mistakes
- Giving users the server path (`\\HQ-FS01\Finance`) in some places and the DFS path in others. Use the DFS path everywhere.
- Opening the root share to `Everyone` and forgetting that the share on the root only holds the folders. The real permissions live on the folder targets.
- Adding two targets to a folder without setting up replication. The two copies drift apart and users see different files depending on which target they reach.
- Building a standalone namespace for something that needs to survive a server failure.

### Key terms
- **DFS Namespaces**: a feature that presents shares from many servers as one folder tree.
- **Namespace root and folder target**: the top of the tree, and the real shared folder a DFS folder points to.
- **Domain-based and standalone namespace**: stored in Active Directory, or on a single server.
- **Referral**: the list of targets a namespace server gives a client.

## Lesson 3: DFS Replication

If a folder has more than one target, the targets must hold the same data. **DFS Replication** (DFSR) copies changes between servers so each has a current copy. It is also how you keep a branch office server in step with headquarters. This lesson is about planning it, because a bad plan can delete data on every server.

### Key ideas
- A **replication group** is the set of servers (**members**) that replicate. A **replicated folder** is a folder inside the group that is kept in sync. Each member has a local path for it.
- DFSR is **multi-master**: a change on any member is sent to the others. It sends only the changed parts of a file, using **Remote Differential Compression**.
- A **connection** is a one-way link between two members. A normal group uses two-way connections. The **topology** is the pattern, for example a full mesh, or a hub and spoke with headquarters as the hub.
- The first sync needs a **primary member**. Its copy of the data wins over the other members for that first sync, so choose the member holding the correct data.
- If two people change the same file on different members before replication, the last writer wins. The losing version is not lost: DFSR moves it into the **ConflictAndDeleted** folder under the hidden `DfsrPrivate` folder.
- Each member also has a **staging folder** that holds files while they are prepared for sending. If it is too small, replication slows down.
- **Replication is not a backup.** A deleted file or an overwritten file replicates too. Keep real backups of at least one member.
- DFSR suits documents that one person works on at a time. It is a poor fit for files kept open by many users at once, such as databases.
- The members must be able to reach each other over the network. Slow links can use a **bandwidth** limit and a replication schedule.

### In practice
- Install the role service on every member:

```powershell
Install-WindowsFeature FS-DFS-Replication -IncludeManagementTools
```

- Create a group and a replicated folder with two members, then make the first the primary:

```powershell
New-DfsReplicationGroup -GroupName "Finance-Repl"
New-DfsReplicatedFolder -GroupName "Finance-Repl" -FolderName "Finance"
Add-DfsrMember -GroupName "Finance-Repl" -ComputerName "HQ-FS01","BR-FS01"
Add-DfsrConnection -GroupName "Finance-Repl" -SourceComputerName "HQ-FS01" -DestinationComputerName "BR-FS01"
Set-DfsrMembership -GroupName "Finance-Repl" -FolderName "Finance" -ContentPath "D:\Shares\Finance" -ComputerName "HQ-FS01" -PrimaryMember $true -Force
Set-DfsrMembership -GroupName "Finance-Repl" -FolderName "Finance" -ContentPath "D:\Shares\Finance" -ComputerName "BR-FS01" -Force
```

- Check how far behind a member is:

```powershell
Get-DfsrBacklog -GroupName "Finance-Repl" -FolderName "Finance" -SourceComputerName "HQ-FS01" -DestinationComputerName "BR-FS01"
```

- Look in the **DFS Replication** event log (under Applications and Services Logs) when a member stops replicating.

### Common mistakes
- Treating replication as a backup, then finding a deleted folder gone from every server.
- Picking the wrong primary member, so an empty or old copy replaces good data.
- Letting users edit the same files at both ends of a slow link and being surprised by conflicts.
- Replicating a folder that is also being filled by another tool or backed up by a snapshot that copies files back in.
- Starting replication on a huge folder without enough free space for the staging folder.

### Key terms
- **DFS Replication (DFSR)**: the multi-master service that keeps folders in sync between servers.
- **Replication group and replicated folder**: the set of members, and the folder they keep in sync.
- **Primary member**: the member whose data wins at the first sync.
- **ConflictAndDeleted folder**: where DFSR keeps files that lost a conflict or were deleted.

## Lesson 4: FSRM quotas and file screens

A shared folder fills up. **File Server Resource Manager** (FSRM) is a role service that lets you control that: **quotas** limit how much a folder can hold, **file screens** block types of files, and **storage reports** show what is using space.

### Key ideas
- Install FSRM with the role service `FS-Resource-Manager`. It is managed from **File Server Resource Manager** (`fsrm.msc`) or the `Fsrm` PowerShell cmdlets.
- A **quota** limits the size of a folder and everything under it. This is different from an **NTFS disk quota**, which limits what each user may store on a whole volume.
- A **hard quota** stops writes once the limit is reached. A **soft quota** only reports, which is useful when you want to measure first.
- A quota can have **thresholds**, such as 85%, that trigger an action: an email, an event log entry, a command or a report.
- A **quota template** holds the limit and thresholds so you can apply the same rule to many folders. Change the template and the quotas made from it can follow it.
- An **auto-apply quota** applies a template to every existing and new subfolder of a path, for example one quota per user folder.
- A **file screen** blocks files by **file group**, which is a list of name patterns such as `*.exe`. FSRM includes groups like Executable Files, Audio and Video Files and Image Files.
- **Active screening** blocks the save. **Passive screening** only logs it.
- A **file screen exception** allows a file type in one subfolder when a parent folder blocks it.
- File screens look at the file name, not its contents. A renamed file can pass a screen, so do not treat them as antivirus.

### In practice
- Install the role service and open the console:

```powershell
Install-WindowsFeature FS-Resource-Manager -IncludeManagementTools
```

- Create a template with a 10 GB hard limit and a warning at 85%, then apply it to a share:

```powershell
$warn = New-FsrmAction -Type Event -EventType Warning -Body "Quota 85% used on [Quota Path]"
$t85  = New-FsrmQuotaThreshold -Percentage 85 -Action $warn
New-FsrmQuotaTemplate -Name "Department 10 GB" -Size 10GB -Threshold $t85
New-FsrmQuota -Path "D:\Shares\Finance" -Template "Department 10 GB"
```

- Block executable files on one share:

```powershell
New-FsrmFileScreen -Path "D:\Shares\Marketing" -IncludeGroup "Executable Files" -Active
```

- Review the results with `Get-FsrmQuota` and `Get-FsrmFileScreen`, then test by copying a large file and an `.exe` into the folders as a normal user.

### Common mistakes
- Setting a hard quota with no warning threshold, so users learn about it only when saves fail.
- Applying a quota by hand to each folder instead of using a template, so limits drift.
- Using a passive file screen when the requirement was to block, or the reverse.
- Setting the quota on the share's parent, so one department can use up another's space.
- Assuming a file screen blocks malware.

### Key terms
- **FSRM**: File Server Resource Manager, the role service for quotas, file screens and reports.
- **Hard and soft quota**: a limit that blocks writes, and a limit that only reports.
- **Quota template**: a saved limit and set of thresholds.
- **File screen and file group**: a rule that blocks or logs files matching a list of name patterns.

## Lesson 5: Access-based enumeration

By default, a user who opens a share sees every folder in it, even those they cannot open. That leaks information: the folder name `Layoffs-2027` tells a story on its own. **Access-based enumeration** (ABE) hides from a user any file or folder they have no permission to see.

### Key ideas
- With ABE on, a folder listing shows only items the user has at least **read** access to. Other items are not listed at all.
- ABE is a **display** feature on the server. It tidies the view and reduces confusion, but it does not replace permissions. A person who types the exact path is stopped only by the NTFS permissions, not by ABE.
- It is turned on **per share**. It is off by default for shares you create with `New-SmbShare`. The Server Manager new-share wizard offers it as a checkbox.
- A DFS namespace has its own setting. Turn it on at the namespace so folders a user cannot reach are hidden from the DFS tree too.
- The permissions that matter are the NTFS permissions. For ABE to work well, each folder must give access only to the groups that should see it.
- ABE has a cost: the server checks permissions for every item it lists. On a very large folder with many users this can be slow, so avoid huge flat folders.
- Hiding is not a substitute for planning. Name folders sensibly and give each department its own share.

### In practice
- Turn on ABE for an existing share and check it:

```powershell
Set-SmbShare -Name Finance -FolderEnumerationMode AccessBased
Get-SmbShare -Name Finance | Select-Object Name, FolderEnumerationMode
```

- Create new shares with it from the start:

```powershell
New-SmbShare -Name Shipping -Path D:\Shares\Shipping -FolderEnumerationMode AccessBased -ChangeAccess "HARBORLINE\Shipping-Modify"
```

- Turn it on for the DFS namespace:

```powershell
Set-DfsnRoot -Path "\\harborline.local\Departments" -EnableAccessBasedEnumeration $true
```

- Test it. Sign in as a member of only one department's group, open the DFS path and confirm only that department's folder appears. Sign in as a member of two and confirm both.

### Common mistakes
- Believing ABE secures files. Always set NTFS permissions first and treat ABE as the tidy-up.
- Enabling it on the share but not on the DFS namespace, then wondering why folders still appear in the namespace tree.
- Testing as an administrator. Administrators can read everything, so nothing is ever hidden from them.
- Forgetting that removing a user's permission may not show up in their open Explorer window until they refresh it.

### Key terms
- **Access-based enumeration (ABE)**: hiding items a user cannot read from folder listings.
- **FolderEnumerationMode**: the share setting that is `AccessBased` when ABE is on, `Unrestricted` when off.
- **Enumeration**: listing the contents of a folder or share.

## Lesson 6: Migrating shares with Storage Migration Service

Old file servers eventually have to go. Copying shares by hand with Robocopy works, but the share settings, the permissions, the server name and the users' mapped drives all have to be fixed by hand afterwards. **Storage Migration Service** (SMS) is the built-in tool that moves a file server's data and identity to a newer server, so users keep opening the same `\\server\share` path after the move.

### Key ideas
- SMS works in three stages: **inventory** the source server, **transfer** the data to the destination, and **cut over** so the destination takes the source's identity.
- It runs from an **orchestrator**, a Windows Server that runs the Storage Migration Service role. The orchestrator is usually managed from **Windows Admin Center**, which has a Storage Migration Service tool for creating and watching jobs.
- Inventory reads the source's shares, their settings, the local users and groups, the network configuration and the files, so you can see what will move before anything is copied.
- Transfer copies the files with their NTFS permissions, and recreates the SMB shares with their settings on the destination. It can be run more than once: later runs copy only what changed.
- Cutover makes the destination take the **name and IP address** of the source. The source is renamed and given a different address, so it stops answering to the old name. Users, scripts, DFS targets and mapped drives need no change.
- Plan the cutover for a quiet time. Run a transfer first, then a final transfer just before cutover so little data is left to copy while users are locked out of changes.
- Both servers must be reachable from the orchestrator with an account that is an administrator on each. Windows Firewall on the source and destination must allow the SMS rules: file and printer sharing (SMB), the Netlogon service and Windows Management Instrumentation (WMI).
- Check Microsoft Learn for the current list of supported source operating systems and for the supported destinations before you plan a migration. Linux Samba servers and some NAS devices can be sources, with fewer features than a Windows source.
- A destination can be a physical server, a virtual machine, or a failover cluster. Keep the destination large enough for the data plus growth, and disk space on the destination is the first thing to check when a job fails.

### In practice
- Install the role on the orchestrator and the proxy feature on a Windows Server destination (the proxy speeds up transfers):

```powershell
Install-WindowsFeature -Name SMS -IncludeManagementTools
Install-WindowsFeature -Name SMS-Proxy
```

- Allow the firewall rules the service needs on the source and destination, for example File and Printer Sharing:

```powershell
Enable-NetFirewallRule -DisplayGroup "File and Printer Sharing"
```

- In Windows Admin Center, connect to the orchestrator, open **Storage Migration Service**, and create a job:
  1. Add the source server and sign in with an administrator account.
  2. Run **Scan** (inventory) and review the shares and settings it found.
  3. Add the destination server and map each source volume to a destination volume.
  4. Run **Validate** to check the firewall, credentials and space, then **Start transfer**.
  5. Review the transfer report: file counts, errors and anything skipped.
  6. Run the transfer again to catch changes, then run the **cutover** and choose what the destination gets: name, IP address and domain membership.
- After the cutover, check the result from a client:

```powershell
Get-SmbShare -CimSession HQ-FS02
Test-Path \\hq-fs01\Finance
```

- Keep the old server powered on but isolated for a few weeks in case a file was missed, then retire it according to your change process.

### Common mistakes
- Skipping the validation step and finding out halfway through a transfer that the firewall blocks the connection or the destination is too small.
- Cutting over without a final transfer, so changes made during the day are left on the old server.
- Forgetting applications that point at the server's IP address in a config file rather than its name. Check these before cutover.
- Assuming SMS migrates everything. Applications, scheduled tasks and services on the old server stay behind and have to be rebuilt.
- Testing only as an administrator. Sign in as an ordinary user and confirm the shares and permissions behave the same.

### Key terms
- **Storage Migration Service (SMS)**: the Windows Server feature that inventories, copies and cuts over file servers.
- **Orchestrator**: the server that runs the SMS service and coordinates a job.
- **Inventory**: the first stage, which reads shares, settings and files on the source.
- **Cutover**: the final stage, which moves the source's name and IP address to the destination.
- **Proxy**: the SMS component on a destination server that handles the data transfer.
