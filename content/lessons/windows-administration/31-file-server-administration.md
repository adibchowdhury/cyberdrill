# Module 31: File Server Administration

## Lesson 1: SMB shares on servers

Almost every office has a folder on a server that everyone uses: the Finance spreadsheets, the Marketing artwork, the shipping labels. A server that exists mainly to hold folders like these is a **file server**, and running one well is a core Windows administrator skill. In this lesson you will learn how users reach a shared folder, how Windows decides who may open it, and how to lay out shares so they stay manageable as the company grows. Module 18 showed you how to share a single folder. Here you will think like the person responsible for all of them. The running example is a company called Harborline, with a domain named `harborline.local` and a file server called `HQ-FS01`.

### How a client reaches a share

When a user opens `\\HQ-FS01\Finance` in Explorer, the computer does not read the server's disk directly. It speaks a network protocol called **SMB**, short for Server Message Block. SMB is a conversation of requests and replies: "list this folder", "open this file for reading", "write these bytes", "close the file". The client sends each request over TCP port 445, and the server's **Server service** answers it after checking that the user is allowed to do what they asked.

The path itself has a fixed shape called a **UNC path** (Universal Naming Convention): two backslashes, the server name, a backslash, and the **share name**. A **share** is a folder the server has published under a name so that it can be reached over the network. The share name does not have to match the folder name. The folder `D:\Shares\Finance` can be published as `Finance`, and the client only ever sees `\\HQ-FS01\Finance`.

The role service that makes a Windows Server good at this is called **File Server**, installed as the feature `FS-FileServer` under the File and Storage Services role. It is the starting point of any file server, and the other file features in this module build on it.

### Two permission checks, not one

Here is the idea that causes the most confusion. A user who connects to a share is checked twice. First the server looks at the **share permissions**, which belong to the share itself and apply only to people arriving over the network. There are three levels: Read, Change and Full Control. Then the server looks at the **NTFS permissions** on the actual folders and files, which you learned in module 13 and which apply no matter how the user reached the data, even if they are sitting at the server's console.

The user gets the more restrictive of the two results. Suppose the Finance share gives the group `Finance-Modify` Change access, but the NTFS permissions on the folder give that same group only Read. The user can read and nothing else, because NTFS is stricter. Now reverse it: the share gives Read and NTFS gives Modify. The user still gets only Read, because this time the share is stricter. The effective access is always the lower of the two.

Having two layers is a nuisance if you manage both carefully, because you then have two places to change and two places to make a mistake. The usual practice is to make the share permission broad and let NTFS do the real work. You grant a group like `Finance-Modify` Change on the share, and then control exactly who can do what with NTFS permissions on the folder tree. After that, almost all changes happen in one place, the folder's Security tab or `icacls`.

### Permissions go to groups

On the NTFS side, never grant access to named individuals. If Priya in Finance needs to edit the budget files, add her to a group. A common pattern is two groups per department: one for read access and one for modify access, for example `Finance-Read` and `Finance-Modify`. The groups hold the people; the folder permissions mention only the groups. When Priya moves to Marketing, you change her group membership and nothing on the server. When an auditor asks who can see Finance data, you read the membership of two groups instead of walking through folder after folder. Groups are the unit of access control everywhere in Windows administration, and files are no exception.

### Laying out shares on the server

Where the shares live matters as much as who can open them. Keep them on a separate data volume, such as `D:`, and never on the `C:` drive that holds Windows. If users fill the system drive, the server can stop working; if they fill a data drive, only the data stops.

Give each department its own share rather than one giant share with a folder per department. Separate shares are easier to secure, easier to give a size limit later in this module, and easier to move to another server on their own. Name each share for its content, `Finance` and not `HQ-FS01-Finance`. A share named after a server breaks every shortcut and mapped drive the day the data moves, and the next two lessons show how to avoid that problem.

### Hidden and administrative shares

A share name that ends in `$`, such as `Payroll$`, is a **hidden share**. It does not appear when a user browses the server, but anyone who types `\\HQ-FS01\Payroll$` and has permission can open it. Hiding is a convenience, not security: the permissions are what protect the data. Windows also creates **administrative shares** automatically, such as `C$` for each drive and `ADMIN$` for the Windows folder. Administrators use these for remote management, which is why you should not delete them and should not hand out administrator rights casually.

### In practice

- Install the role service, create the folder on the data volume and share it, giving the Modify group Change access and the Read group Read access:

```powershell
Install-WindowsFeature FS-FileServer
New-Item -Path D:\Shares\Finance -ItemType Directory
New-SmbShare -Name Finance -Path D:\Shares\Finance -ChangeAccess "HARBORLINE\Finance-Modify" -ReadAccess "HARBORLINE\Finance-Read"
```

`New-SmbShare` publishes the folder. `-Name` is the share name clients will see, and `-ChangeAccess` and `-ReadAccess` set the share permissions for the groups named.

- Review what the server shares and who can use each share:

```powershell
Get-SmbShare
Get-SmbShareAccess -Name Finance
```

The first command lists every share, including the hidden administrative ones. The second shows the share permissions on `Finance`, one line per account.

- Set the NTFS permissions with `icacls` or the Security tab, then test by signing in as a member of each group. Remember the lower of the two results applies.
- See who is connected right now with `Get-SmbSession`, and which files are open with `Get-SmbOpenFile`. This is how you find out who is holding a file open before you ask them to close it.

### Common mistakes

- Granting Full Control to `Everyone` on both the share and the folder, then forgetting it is there.
- Setting restrictive share permissions that do not match the NTFS permissions, then losing an hour working out which layer is blocking a user. Check both layers, and remember the stricter one wins.
- Putting shares on the system drive.
- Naming shares after the server so that moving the data breaks every path.
- Treating a hidden `$` share as secure instead of setting proper permissions.

### Key ideas

- Clients reach a share with SMB over TCP port 445, using a UNC path of server name and share name.
- Access is checked at the share and again at NTFS, and the user gets the stricter result.
- Keep the share permission broad and control access with NTFS permissions on groups, never on individuals.
- Put shares on a data volume, one share per department, named for their content and not for the server.
- A `$` share is hidden from browsing but not protected by being hidden.

### Key terms

- **SMB**: Server Message Block, the protocol Windows uses for file and printer sharing, on TCP port 445.
- **Share**: a folder published on the network under a share name.
- **UNC path**: a network path of the form `\\server\share`.
- **File Server role service**: the part of File and Storage Services that hosts shares, `FS-FileServer`.
- **Share permissions and NTFS permissions**: two separate checks on a network connection, with the stricter result applying.
- **Hidden share**: a share whose name ends in `$` and is not listed when browsing.

## Lesson 2: DFS Namespaces

Imagine Harborline has five file servers. Finance is on `HQ-FS01`, Marketing is on `HQ-FS02`, and the Shipping documents are on a server at the warehouse. Every user has to remember which server holds which folder, and every drive mapping, shortcut and script contains a server name. Then `HQ-FS01` gets replaced, and everything that mentions it breaks. **DFS Namespaces**, part of the Distributed File System, solves this by giving users one stable path, such as `\\harborline.local\Departments`, and quietly pointing each folder inside it at wherever the data really lives. You will learn how that works, how to choose the type of namespace, and how to build one.

{{visual:dfs-referral}}

### What a namespace is made of

A **namespace** is a virtual folder tree. It holds no files at all. Think of it as a table of contents: each entry says "the folder called Finance is really at `\\HQ-FS01\Finance`". Four pieces make it up.

The **namespace root** is the top of the tree, `Departments` in our example. A **namespace server** hosts the root; it can be a member server or a domain controller. Below the root are **folders**. A folder that only holds other folders just adds structure, like a heading. A folder that has a **folder target** shows real content. The folder target is the UNC path of an actual shared folder, such as `\\HQ-FS01\Finance`. The tree users see is `\\harborline.local\Departments\Finance`, and the data is in the folder target.

### What happens when a user opens a DFS path

Follow what happens when a user types `\\harborline.local\Departments\Finance`. The first part, `harborline.local`, is the domain name, so the client asks a domain controller for the list of namespace servers for `Departments`. It then asks one of those namespace servers about the `Finance` folder, and the server answers with a **referral**: an ordered list of folder targets. The client takes the first target in the list and connects to that share with SMB, exactly as in the previous lesson. From then on the traffic goes straight to the file server. The namespace server is involved only in the lookup.

Follow this in the diagram: the lookup goes to the namespace server, the referral comes back, and the file traffic goes to the real share. The client **caches** the referral, so it does not ask again for every file. How long it keeps it is set per folder by the **TTL** (time to live). When that expires, the client asks again.

The payoff is that the path the user types never mentions a file server. When `HQ-FS01` is replaced, you point the folder at the new share, and every user, drive map and script keeps working unchanged.

### Choosing a namespace type

There are two types. A **standalone namespace** starts with a server name, `\\HQ-FS01\Departments`, and its settings live on that one server. If the server is down, the namespace is down, although a standalone namespace can be put on a failover cluster. A **domain-based namespace** starts with the domain name, `\\harborline.local\Departments`. Its settings are stored in Active Directory, so it can be hosted by several namespace servers at once. If one goes down, clients use another. Because it survives a server failure and does not tie the path to one machine, a domain-based namespace is the right choice for most business shares. Every namespace server for a domain-based namespace must be in that domain and must have an NTFS volume to hold the root.

Domain-based namespaces come in two modes. Use the newer one, called **Windows Server 2008 mode**, whenever your domain and namespace servers meet its requirements (a Windows Server 2008 or higher domain functional level, and namespace servers running Windows Server 2008 or later). In PowerShell you create it with `-Type DomainV2`. It supports more folders (the recommended limit is 50,000 folders with targets, against about 5,000 for the older mode) and extra features such as access-based enumeration, which lesson 5 covers. The older Windows 2000 mode exists for compatibility only.

### Folders with more than one target

A folder can have two or more targets, for example `\\HQ-FS01\Finance` at headquarters and `\\BR-FS01\Finance` at a branch office. When the namespace server builds the referral, it puts targets in the client's own **Active Directory site** first, so branch users are sent to the branch server and headquarters users to headquarters. Targets outside the site follow, ordered by cost. If the first target is unavailable, the client tries the next one, which gives you basic failover as well as nearness.

There is a catch you must remember: **the namespace only points; it does not copy**. If two targets hold different files, users will see different content depending on which one they reach. Keeping them identical is the job of DFS Replication in the next lesson. Never add a second target to a folder without planning replication.

### In practice

- Install the role service, then create the folder and the share that will hold the root. This is the root's own share; it holds only the folder structure:

```powershell
Install-WindowsFeature FS-DFS-Namespace -IncludeManagementTools
New-Item -Path D:\DFSRoots\Departments -ItemType Directory
New-SmbShare -Name Departments -Path D:\DFSRoots\Departments -ReadAccess "Everyone"
New-DfsnRoot -Path "\\harborline.local\Departments" -TargetPath "\\HQ-FS01\Departments" -Type DomainV2
```

`New-DfsnRoot` creates the namespace. `-Path` is the path users will type, `-TargetPath` is the share on the namespace server, and `-Type DomainV2` selects a domain-based namespace in Windows Server 2008 mode.

- Add a folder pointing at the real share:

```powershell
New-DfsnFolder -Path "\\harborline.local\Departments\Finance" -TargetPath "\\HQ-FS01\Finance"
```

- Check the tree with **DFS Management** (`dfsmgmt.msc`), or list a folder's targets with `Get-DfsnFolderTarget -Path "\\harborline.local\Departments\Finance"`. Then open the DFS path from a client and confirm the files appear.
- To take a server out of service without breaking anything, mark its target offline with `Set-DfsnFolderTarget -Path "\\harborline.local\Departments\Finance" -TargetPath "\\HQ-FS01\Finance" -State Offline`. Clients stop receiving it in referrals.
- Use the DFS path in Group Policy drive maps, not the server path, so a server replacement does not touch the policy.

### Common mistakes

- Giving some users the server path (`\\HQ-FS01\Finance`) and others the DFS path. Use the DFS path everywhere.
- Treating the namespace root share as the place for security. The real permissions live on the folder targets, so set share and NTFS permissions there.
- Adding a second target to a folder without setting up replication, so the two copies drift apart.
- Building a standalone namespace for something that has to survive a server failure.
- Expecting a change to show up instantly. Clients keep a cached referral until its TTL runs out.

### Key ideas

- A namespace is a virtual tree of pointers; the files stay on the file servers.
- The client asks a namespace server for a referral, then connects to a folder target directly.
- Domain-based namespaces live in Active Directory and can use several namespace servers, so they suit most business use.
- A folder with several targets gives nearness and failover, but only DFS Replication keeps the copies identical.
- Users should always be given the namespace path, never the server path.

### Key terms

- **DFS Namespaces**: a role service that presents shares from many servers as one folder tree.
- **Namespace root**: the top of the tree, hosted by one or more namespace servers.
- **Folder target**: the real shared folder a DFS folder points to.
- **Domain-based and standalone namespace**: one stored in Active Directory and starting with the domain name, and one stored on a single server.
- **Referral**: the ordered list of targets a namespace server gives a client, cached for the folder's TTL.

## Lesson 3: DFS Replication

The previous lesson ended with a problem. Harborline now has a Finance folder with two targets, one at headquarters and one at the branch office. The namespace points users to the nearest one, but nothing makes the two folders match. A budget saved at headquarters is invisible at the branch. **DFS Replication**, or **DFSR**, is the service that copies changes between servers so each folder holds the same files. In this lesson you will learn how DFSR is organized, how it decides what to copy, what happens when two people change the same file, and the planning mistakes that can wipe out data on every server.

### Replication groups, members and folders

DFSR has its own vocabulary. A **replication group** is a set of servers that replicate with each other. Each server in the group is a **member**. A **replicated folder** is a folder inside the group that is kept in step, and each member decides which local path holds its copy. In our example the group is `Finance-Repl`, the members are `HQ-FS01` and `BR-FS01`, and the replicated folder is `Finance`, stored at `D:\Shares\Finance` on both.

Members are linked by **connections**, and each connection is a one-way path along which changes travel. A normal group has a pair of connections in opposite directions between two members, so changes flow both ways. The pattern of connections is the **topology**. With two servers there is only one sensible choice. With many branch offices, a **hub and spoke** topology, where each branch replicates with headquarters, keeps the number of connections small, while a **full mesh** connects every member to every other.

The members must be joined to the same Active Directory forest because DFSR uses Active Directory to find and authenticate them. They talk to each other over RPC, so the firewalls between sites must allow the RPC endpoint mapper on port 135 and the ports DFSR uses after that. By default those are chosen from a high range, and you can fix the port to make firewall rules simpler.

### How changes travel

DFSR is **multi-master**, meaning there is no single source copy. A change made on any member is sent to the others. When a file changes, DFSR does not resend the whole thing. It uses a technique called **Remote Differential Compression** (RDC) to compare the file with the version the other side already has and send only the blocks that differ. For a large file with a small edit, that makes a big difference on a slow link.

Before sending, a member copies the changed file into a **staging folder**, a hidden working area on that member where the file is compressed and prepared. If the staging folder is too small for the amount of changing data, replication slows down because the member must wait for space, so size it for the biggest files you expect.

### The first sync and the primary member

When you first create a group, the members' folders may differ. DFSR needs a rule for deciding who is right, so you name one member the **primary member**. On the initial sync its copy wins. Files on the other members that are missing from the primary are removed, and files that differ are replaced, with the other member's old versions moved aside into a folder called `PreExisting`. This is where mistakes become expensive. If you choose a member with an empty or outdated folder as primary, DFSR will faithfully make every other server match it. Always check that the primary holds the correct data before you start. The designation matters only for the first sync; afterwards every member is equal.

### Conflicts and deleted files

What if a person at headquarters and a person at the branch both edit `Budget.xlsx` before the changes have replicated? DFSR uses a **last writer wins** rule: the version saved most recently is kept everywhere. The other version is not destroyed. DFSR moves it to the **ConflictAndDeleted** folder inside the hidden `DfsrPrivate` folder on that member, where you can recover it. Files that are deleted on one member go to the same place on the others. That folder has a size limit, and old items are removed as it fills, so it is a safety net and not an archive.

This behavior tells you what DFSR is good for. It suits documents that one person works on at a time, and shares where each office mainly uses its own files. It is a poor fit for files that many people keep open at once, such as a shared database or a mailbox file, because the last-writer rule would keep throwing away someone's work.

### Replication is not a backup

Because every change replicates, so does every mistake. If someone deletes a folder at the branch, DFSR deletes it at headquarters a few minutes later. If a ransomware program encrypts the files on one member, the encrypted copies replicate to the others. You still need real backups, taken from at least one member. Microsoft's guidance adds that if DFSR runs in a virtual machine, you should back up from inside the guest and should not restore a virtual machine snapshot, because the replication database inside it no longer matches the other members, and replication then fails.

### In practice

- Install the role service on every member:

```powershell
Install-WindowsFeature FS-DFS-Replication -IncludeManagementTools
```

- Create the group and the replicated folder, add the two members and a connection, then name the primary and give each member its local path:

```powershell
New-DfsReplicationGroup -GroupName "Finance-Repl"
New-DfsReplicatedFolder -GroupName "Finance-Repl" -FolderName "Finance"
Add-DfsrMember -GroupName "Finance-Repl" -ComputerName "HQ-FS01","BR-FS01"
Add-DfsrConnection -GroupName "Finance-Repl" -SourceComputerName "HQ-FS01" -DestinationComputerName "BR-FS01"
Set-DfsrMembership -GroupName "Finance-Repl" -FolderName "Finance" -ContentPath "D:\Shares\Finance" -ComputerName "HQ-FS01" -PrimaryMember $true -Force
Set-DfsrMembership -GroupName "Finance-Repl" -FolderName "Finance" -ContentPath "D:\Shares\Finance" -ComputerName "BR-FS01" -Force
```

`Add-DfsrConnection` creates a two-way connection by default. The first `Set-DfsrMembership` marks `HQ-FS01` as the primary member, so its files win the first sync.

- Check how far behind the branch is:

```powershell
Get-DfsrBacklog -GroupName "Finance-Repl" -FolderName "Finance" -SourceComputerName "HQ-FS01" -DestinationComputerName "BR-FS01"
```

The result lists files waiting to be sent from `HQ-FS01` to `BR-FS01`. A short list that drains is healthy. A number that keeps growing means the link, the schedule or a member has a problem.

- When a member stops replicating, read the **DFS Replication** log under Applications and Services Logs in Event Viewer. It states why, for example that a member cannot reach another.

### Common mistakes

- Treating replication as a backup and then finding a deleted folder gone from every server.
- Picking the wrong primary member, so an empty or old copy replaces good data.
- Letting users in both offices edit the same files and being surprised by conflicts.
- Restoring a virtual machine snapshot of a DFSR member instead of restoring from backup.
- Starting replication on a huge folder with too little free space for the staging folder.
- Blocking the RPC ports between sites and then wondering why the backlog never shrinks.

### Key ideas

- A replication group holds members; a replicated folder is the folder they keep in sync.
- DFSR is multi-master and sends only changed blocks with Remote Differential Compression.
- The primary member's data wins the first sync, so choose it with care.
- When two members change the same file, the last writer wins and the other version goes to ConflictAndDeleted.
- Replication copies mistakes as well as work, so keep real backups.

### Key terms

- **DFS Replication (DFSR)**: the multi-master service that keeps folders in sync between servers.
- **Replication group, member and replicated folder**: the set of servers, each server in it, and the folder they keep in sync.
- **Connection and topology**: a one-way link between two members, and the overall pattern of links.
- **Primary member**: the member whose data wins the first sync.
- **Staging folder**: the hidden folder where a member prepares files before sending them.
- **ConflictAndDeleted folder**: where DFSR keeps files that lost a conflict or were deleted.

## Lesson 4: FSRM quotas and file screens

A shared folder only ever grows. Someone saves a video of the holiday party in the Finance share, someone else drops in a copy of an installer, and one day the data volume is full and nobody can save anything. **File Server Resource Manager** (FSRM) is a role service that gives you control over this. It can limit how much a folder holds, block certain types of file, and report what is using the space. This lesson teaches quotas and file screens, how templates keep them consistent, and what they cannot do.

### Installing FSRM and where it works

FSRM is installed as the role service `FS-Resource-Manager` and managed either from the **File Server Resource Manager** console (`fsrm.msc`) or from PowerShell cmdlets whose names start with `Fsrm`. One limitation to know before you plan anything: FSRM supports volumes formatted with NTFS only. It does not work on ReFS volumes.

The service also needs somewhere to send its warnings. FSRM can write to the event log without any setup, but sending email needs a mail server (SMTP) address and a sender address entered once in the FSRM settings. Set that up early, so the warnings you design later have a way to reach people. Quotas and screens are enforced by the FSRM service on the server, so they apply to everyone who saves into the folder, whether over the network or at the console.

### Quotas

A **quota** limits the amount of data a folder and everything inside it may hold. If you put a 10 GB quota on `D:\Shares\Finance`, the whole tree under it counts toward the 10 GB, whoever saved the files. This is different from the NTFS **disk quota** you may have met before, which limits how much each individual user may store on an entire volume. An FSRM quota follows the folder, which fits how departments think: "Finance gets 10 GB".

There are two kinds. A **hard quota** refuses to let anything be saved once the limit is reached, and the user sees a "disk full" style error. A **soft quota** lets the data grow past the limit but still triggers its warnings, which makes it a way to measure how big a folder really is before you decide to enforce anything. A sensible approach is to begin with a soft quota, watch the reports for a few weeks, then switch to a hard one with a limit users can live with.

A user who hits a hard limit with no warning is unhappy, so a quota can have **thresholds**. A threshold is a percentage of the limit, such as 85%, together with the action to take when usage crosses it: write an entry to the event log, send an email, run a command, or create a storage report. An email action needs a mail server configured in the FSRM settings first. Warn early, and users can clean up before saves fail.

### Templates and auto-apply quotas

Setting each quota by hand does not scale, and the limits slowly drift apart. A **quota template** stores a limit, whether it is hard or soft, and its thresholds under a name, such as "Department 10 GB". You apply the template to a folder, and the quota takes its settings from it. When you later change the template, you can update every quota created from it in one step, which is the real reason to use templates.

An **auto-apply quota** goes one step further. You point it at a parent folder such as `D:\HomeFolders`, and FSRM applies the template to every existing subfolder and to every new one created later. That gives each user's home folder its own limit without anyone remembering to set it.

### File screens

A **file screen** controls what types of file can be saved in a folder. It works from **file groups**, which are lists of file name patterns. FSRM ships with groups such as Executable Files (`*.exe` and similar), Audio and Video Files, and Image Files, and you can define your own. A screen names which groups to block.

Screens come in two modes. **Active screening** prevents the file from being saved and shows the user an error. **Passive screening** allows the save but records it, which is useful when you want to find out what people store before you start refusing it. A **file screen exception** lets one subfolder allow a type that its parent blocks, for example letting the Marketing folder `Videos` hold video files even though Marketing's main share blocks them.

Understand what a file screen is looking at: only the **file name**, never the contents. Someone who renames `setup.exe` to `setup.txt` gets past a screen on executables. File screens keep a share tidy and enforce policy, but they are not antivirus software and not a security boundary.

### In practice

- Install the role service:

```powershell
Install-WindowsFeature FS-Resource-Manager -IncludeManagementTools
```

- Create a template with a 10 GB hard limit and a warning at 85%, then apply it to the Finance folder:

```powershell
$warn = New-FsrmAction -Type Event -EventType Warning -Body "Quota 85% used on [Quota Path]"
$t85  = New-FsrmQuotaThreshold -Percentage 85 -Action $warn
New-FsrmQuotaTemplate -Name "Department 10 GB" -Size 10GB -Threshold $t85
New-FsrmQuota -Path "D:\Shares\Finance" -Template "Department 10 GB"
```

The first line defines an action that writes a warning to the event log, and `[Quota Path]` is a placeholder FSRM fills in. The second line says when to run it, at 85% of the limit. Without `-SoftLimit`, the template is a hard quota.

- Give every user folder its own limit from one template:

```powershell
New-FsrmAutoQuota -Path "D:\HomeFolders" -Template "Department 10 GB"
```

- Block executable files on one share, actively:

```powershell
New-FsrmFileScreen -Path "D:\Shares\Marketing" -IncludeGroup "Executable Files" -Active
```

- Review what you created with `Get-FsrmQuota` and `Get-FsrmFileScreen`. Then test: as an ordinary user, copy a file that pushes a folder past its limit, and copy an `.exe` into the screened folder. Confirm both are refused and that the warning appears in the event log.

### Common mistakes

- Creating a hard quota with no warning threshold, so users find out only when saves fail.
- Applying quotas by hand to every folder instead of using a template, so the limits drift.
- Using a passive screen when the requirement was to block, or the reverse.
- Setting one quota on a parent folder, so one department can use all the space of another.
- Assuming a file screen stops malware, when it checks only file names.
- Planning FSRM for a ReFS volume.

### Key ideas

- A quota limits the size of a folder tree; a hard quota blocks saves and a soft quota only reports.
- Thresholds trigger actions at a percentage of the limit, so users get warned before they are blocked.
- Templates keep limits consistent, and auto-apply quotas cover every subfolder, old and new.
- A file screen matches file names against file groups, either blocking (active) or logging (passive).
- FSRM works on NTFS volumes only, and a screen is housekeeping, not protection against malware.

### Key terms

- **FSRM**: File Server Resource Manager, the role service for quotas, file screens and reports.
- **Hard and soft quota**: a limit that blocks writes, and a limit that only reports.
- **Threshold**: a percentage of a quota that triggers an action such as an event, email or report.
- **Quota template**: a saved limit and set of thresholds that can be applied to many folders.
- **Auto-apply quota**: a quota that applies a template to every subfolder of a path.
- **File screen and file group**: a rule that blocks or logs files whose names match a list of patterns.

## Lesson 5: Access-based enumeration

Suppose Harborline's `HR` share contains a folder for every manager's team, and a folder called `Layoffs-2027`. Permissions on that folder are correct, so most employees cannot open it. But by default every user who opens the share still sees the folder's name in the list. Nothing was stolen, yet the name told a story. **Access-based enumeration**, or **ABE**, fixes this by listing only the files and folders a user has permission to see. This lesson explains what ABE does, what it does not do, and how to turn it on for a share and for a DFS namespace.

### What listing a folder means

When Explorer shows the contents of a share, it asks the server to **enumerate** the folder, meaning to return the list of items inside it. Without ABE, the server returns every item, whether or not the user could open it. The permissions are enforced only when the user tries to open something and gets "Access is denied". That behavior is called unrestricted enumeration, and it is the default.

With ABE, the server checks the user's permissions on each item before it adds the item to the list. Items the user has no right to read are left out, so for that user they appear not to exist. A manager who belongs to `HR-Managers` sees both the team folders and `Layoffs-2027`. An ordinary employee sees only the folders they can open. Nobody sees a locked door they cannot use.

### What ABE does not do

It is easy to over-trust this feature, so be clear about its limits. ABE changes the **list**; it does not change **permissions**. If a user types the exact path to a folder they should not see, the server does not consult the hiding at all; the NTFS permissions alone decide whether the folder opens. That is why the order of work matters: first set correct NTFS permissions with groups, then enable ABE as the tidy-up. Turning on ABE for a share with careless permissions only hides the mess.

A useful way to think about it: permissions answer "may this person open it?" and ABE answers "should this person be shown it?". The second question only makes sense once the first has been answered correctly. If an unexpected name appears in a user's listing, do not look at ABE first. Look at who has read access to that item, because ABE shows the item exactly when the permissions allow the user to read it.

ABE works on the **server side**, so it does not depend on the client. The server never sends the hidden names across the network, which is stronger than a client that is merely asked to hide them.

### Where to turn it on

ABE is a setting of the share, and it is off by default for shares you create with `New-SmbShare`. The new-share wizard in Server Manager offers a checkbox for it. Use the share setting called `FolderEnumerationMode`, which is `Unrestricted` or `AccessBased`.

If you use DFS Namespaces, there is a second setting. The namespace has its own list of folders, and unless you enable ABE on the namespace too, every user still sees every folder name in the DFS tree, even though each target share hides its contents. Enabling it on a namespace needs a domain-based namespace in Windows Server 2008 mode, which is the `DomainV2` type from lesson 2, or a standalone namespace on a Windows Server 2008 or later server. The older Windows 2000 mode does not support it. So there are two places to configure: each share, and the namespace.

### The cost of ABE

Hiding items means the server must check permissions on every item before listing it. For a share with a few hundred folders, you will not notice. For a flat folder with a hundred thousand items and hundreds of users, listing can become slow. The remedy is design: give each department its own share, avoid giant flat folders, and use sensible subfolders so each listing stays short.

The cost also shows up in a second way. Each time a user opens a folder, the server works out the list afresh for that user, because two users may see different lists of the same folder. Plan the folder structure around that fact: put the level where access differs (the department or team folder) near the top of the share, so the server hides whole folders at once, and avoid mixing hundreds of differently secured items in a single folder.

### Testing ABE properly

The classic way to get fooled is to test as an administrator. Administrators can read everything, so nothing is ever hidden from them, and the feature looks broken. Test with real accounts: sign in as a member of only one department's group, open the path, and confirm only that department's folder appears. Then sign in as a member of two groups and check that both appear. Also note that an Explorer window that was already open may show the old listing until the user refreshes it, which is the client showing what it fetched earlier and not a fault in ABE.

### In practice

- Turn on ABE for an existing share and confirm it:

```powershell
Set-SmbShare -Name Finance -FolderEnumerationMode AccessBased
Get-SmbShare -Name Finance | Select-Object Name, FolderEnumerationMode
```

The first command changes the share. The second prints its name and mode, which should now read `AccessBased`.

- Create new shares with it from the start:

```powershell
New-SmbShare -Name Shipping -Path D:\Shares\Shipping -FolderEnumerationMode AccessBased -ChangeAccess "HARBORLINE\Shipping-Modify"
```

- Turn it on for the DFS namespace as well:

```powershell
Set-DfsnRoot -Path "\\harborline.local\Departments" -EnableAccessBasedEnumeration $true
```

- Test as described above, with two ordinary test users in different groups. If a folder is visible that should not be, the cause is nearly always a permission: check who has Read on it with `icacls` or the Security tab.

### Common mistakes

- Believing that ABE secures files. Set the NTFS permissions first and treat ABE as the tidy-up.
- Enabling it on the share but not on the DFS namespace, then wondering why folder names still show in the namespace tree.
- Testing as an administrator, who sees everything.
- Leaving a permission such as Read for `Authenticated Users` on the parent folder, which makes every item visible to everybody.
- Expecting an already-open window to update without a refresh.

### Key ideas

- Enumeration is listing a folder; by default the server lists everything, including items the user cannot open.
- ABE leaves out the items a user has no permission to read, so they appear not to exist.
- ABE only changes what is displayed; the NTFS permissions are what actually protect the data.
- It is turned on per share with `FolderEnumerationMode`, and separately on a DFS namespace.
- Checking permissions for every item costs time, so avoid very large flat folders.

### Key terms

- **Access-based enumeration (ABE)**: listing only the items a user has permission to read.
- **Enumeration**: returning the list of items in a folder or share.
- **FolderEnumerationMode**: the share setting that is `AccessBased` when ABE is on and `Unrestricted` when off.

## Lesson 6: Migrating shares with Storage Migration Service

Every file server is eventually replaced. The hardware gets old, or the operating system goes out of support. Copying the data with a tool such as Robocopy is the easy part. The hard part is everything around the data: recreating the shares with the same settings and permissions, handing over the server's name so that `\\HQ-FS01\Finance` still works, and fixing every drive map and script that mentions the old address. **Storage Migration Service** (SMS) is the built-in Windows Server feature that does all of this. You will learn how its three stages work, what must be ready before you start, and how to avoid the mistakes that cause failed or lossy migrations.

### The three stages

SMS migrates in three stages, and understanding each one lets you plan a cutover that users barely notice.

The first stage is **inventory**. SMS connects to the source server and reads what is there: its shares and their settings, the files, the local users and groups, and the network configuration. Nothing is copied yet. This is your chance to see what will move, how much data there is, and whether anything is unusual before you commit.

The second stage is **transfer**. SMS copies the files to the destination along with their NTFS permissions, and recreates the SMB shares there with their settings. You can run a transfer more than once, and later runs copy only what has changed since the last one. This is what makes a smooth cutover possible: you do a large first transfer while users carry on working, then smaller ones that catch up.

The third stage, **cutover**, is optional. The destination server takes over the source server's identity: its name and its IP address. The source server is renamed and given a different address, and it enters a maintenance state where its files are still there, because SMS never deletes anything from a source, but it is no longer answering to the old name. Users, scripts, DFS targets and mapped drives need no changes, because the name they use now leads to the new server. Cutover cannot be performed from a domain controller, although SMS can still inventory and transfer files from one.

### What the roles are

Three machines take part. The **source** is the old server, or a failover cluster. The **destination** is the new one, a physical server, a virtual machine or a cluster, running Windows Server 2019 or later (2016 is also supported but harder). The **orchestrator** is a Windows Server that runs the Storage Migration Service and coordinates the job. If you migrate a single server, the destination can act as the orchestrator; for several servers, use a separate one.

You drive it from **Windows Admin Center**, a browser-based management tool, using its Storage Migration Service extension. The sources are not limited to Windows. Microsoft documents support for Linux servers running Samba and NetApp CIFS servers as well, with fewer features, so check the current supported list on Microsoft Learn before you plan.

### What must be ready first

Most failed migrations fail on preparation, not on copying. The checklist is short.

You need a migration account that is an administrator on the source, the destination and the orchestrator. The firewalls need to allow the traffic SMS uses: on the orchestrator, File and Printer Sharing (SMB-In), and on the source and destination, File and Printer Sharing (SMB-In), Netlogon Service (NP-In), and Windows Management Instrumentation (DCOM-In and WMI-In). On a destination, installing the **Storage Migration Service Proxy** opens the needed ports for you and also makes transfers faster. All computers should be in the same Active Directory forest, and the destination should be in the same domain as the source if the cutover is to hand over the full domain name.

Space matters too. The destination needs room for the data plus growth. A job that fails halfway because the destination volume filled is a common and avoidable problem, and the validation step before the transfer checks for it.

### Planning the cutover

The cutover is the moment users can feel, so plan it. Run the first transfer well ahead, review its report, and fix whatever it flagged. Then pick a quiet time, such as an evening, tell users, run a last transfer to catch the day's changes, and cut over straight away so little changes in between. Look for anything that refers to the old server by IP address in a configuration file instead of by name, because the address changes during cutover unless you tell SMS to keep it. Remember that SMS moves files and shares, not applications, scheduled tasks or services living on the old server; those must be rebuilt separately.

After cutover, keep the old server powered on but isolated for a few weeks, in case a file was missed, and then retire it under your change process.

### In practice

- On the orchestrator, install the service. On a Windows Server destination, install the proxy:

```powershell
Install-WindowsFeature -Name SMS -IncludeManagementTools
Install-WindowsFeature -Name SMS-Proxy
```

- If the firewall rules are not yet open, enable the file sharing group on source and destination. This covers only the File and Printer Sharing (SMB-In) rule; the Netlogon Service (NP-In) and Windows Management Instrumentation (DCOM-In and WMI-In) rules from the checklist above are separate rules and must be enabled too:

```powershell
Enable-NetFirewallRule -DisplayGroup "File and Printer Sharing"
```

- In Windows Admin Center, connect to the orchestrator, open **Storage Migration Service** and create a job:
  1. Add the source server and sign in with the migration account.
  2. Run the scan and review the shares and settings it found.
  3. Add the destination, and map each source volume to a destination volume.
  4. Run **Validate** to check firewall, credentials and free space, then start the transfer.
  5. Read the transfer report: file counts, errors and anything skipped.
  6. Transfer again to catch changes, then run the cutover and choose what the destination takes: name, IP address and domain membership.
- Verify from a client afterwards, as an ordinary user:

```powershell
Get-SmbShare -CimSession HQ-FS02
Test-Path \\hq-fs01\Finance
```

The first command lists the shares on the new server, here assumed to be `HQ-FS02` before it took the old name. The second confirms that the old path still resolves.

### Common mistakes

- Skipping validation and finding out halfway through that the firewall blocks the connection or the destination is too small.
- Cutting over without a final transfer, leaving the day's changes on the old server.
- Forgetting applications that use the server's IP address in a config file.
- Assuming SMS migrates applications, scheduled tasks or services. It migrates data, shares and identity.
- Testing only as an administrator, when permission problems appear only for ordinary users.

### Key ideas

- SMS works in three stages: inventory, transfer and cutover. Only cutover changes what users see.
- Transfers can be repeated, and each run copies only what changed.
- Cutover gives the destination the old server's name and IP address, and leaves the old server's files untouched.
- Preparation decides success: accounts, firewall rules, free space, and validation.
- Plan a quiet cutover with a final transfer just before it, and keep the old server isolated for a few weeks.

### Key terms

- **Storage Migration Service (SMS)**: the Windows Server feature that inventories, copies and cuts over file servers.
- **Orchestrator**: the server that runs the service and coordinates a migration job.
- **Inventory**: the first stage, which reads shares, settings and files on the source.
- **Transfer**: the second stage, which copies files, permissions and shares to the destination.
- **Cutover**: the final stage, in which the destination takes over the source's name and IP address.
- **Proxy**: the SMS component on a destination server that handles the data transfer and opens the firewall ports.
