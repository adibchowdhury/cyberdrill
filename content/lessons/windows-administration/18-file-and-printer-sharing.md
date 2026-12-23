# Module 18: File & Printer Sharing

## Lesson 1: SMB shares

In an office, people rarely keep the files they work on only on their own PC. The marketing team wants one place for brochures, the finance team wants one place for spreadsheets, and everybody wants to open them from any desk. A file server solves this by publishing folders to the network, and Windows does the publishing with a protocol called **SMB**. This lesson explains what a share is, how a client reaches one, what happens on the wire when it does, and how to create and check one. The example for the whole module is a company called Contoso, a file server named HQ-FS01 and a Marketing team that needs a shared folder.

### What a share is and how you reach it

A **protocol** is an agreed set of rules two computers follow when they talk. **SMB** (Server Message Block) is the protocol Windows uses to open, read, write and lock files, and to use printers, on another computer. The machine that offers its folders is the **server** and the machine that asks for them is the **client**; a PC can be both at once.

A **share** is a folder published under a name. Users do not connect to the folder on the disk; they connect to the share, and the server maps that name to a folder. On HQ-FS01 the folder `D:\Shares\Marketing` can be published as the share `Marketing`. The share name does not have to match the folder name, and the client never learns where the folder sits on the server's disk.

Clients address a share with a **UNC path** (Universal Naming Convention): two backslashes, the server name, a backslash and the share name, as in `\\HQ-FS01\Marketing`. Anything after that is an ordinary path inside the folder, so `\\HQ-FS01\Marketing\Brochures\2026.pdf` is a file two levels down. You can type a UNC path into the File Explorer address bar, into the Run box, or into a PowerShell command, and it works almost anywhere a local path does.

### What happens when a client connects

It helps to know the steps, because each one is a place where a connection can fail. When someone opens `\\HQ-FS01\Marketing`, the client first turns the name HQ-FS01 into an IP address using DNS. It then opens a TCP connection to port **445** on that address, the port SMB uses. Over that connection the two machines agree which SMB version to use, the user proves who they are (in a domain, with Kerberos, using the name of the server), and the client asks for the share called Marketing. The server checks the share's permissions and the folder's permissions, and either lets the client in or answers "Access is denied".

This sequence gives you a troubleshooting order. If the name does not resolve, the problem is DNS. If port 445 does not answer, the problem is the network, a firewall, or the server's file sharing service. If the connection opens but the user is refused, the problem is sign-in or permissions. Learning to ask "which step failed?" is faster than trying things at random.

### SMB versions and why they matter

SMB has been revised many times. Windows Server 2025 and current Windows 11 use the SMB 3 family, which adds encryption and stronger signing. **Signing** attaches a cryptographic check to each message so that a machine in the middle cannot alter it without being noticed. **Encryption** scrambles the data so it cannot be read in transit. Microsoft documents that signing is required by default on Windows 11 version 24H2 and Windows Server 2025, which means an old device or a non-Windows server that cannot sign may fail to connect. The right fix is to update that device, not to turn signing off.

The original version, **SMB 1**, is old and has serious security weaknesses. Windows Server 2019 through 2025 do not install it by default, and you should leave it off. When an old scanner or copier insists on SMB 1, the correct response is to update or replace it, not to enable the protocol for the whole network.

### Creating and checking a share

You can create a share from the folder's **Properties** window (the **Sharing** tab), from **Server Manager** under **File and Storage Services**, or with PowerShell. PowerShell is the best habit for an administrator, because a command can be written in a ticket, repeated on another server and reviewed later.

The `New-SmbShare` cmdlet creates a share. It needs a `-Name`, a `-Path` that is the full path of the folder on the server, and optionally the accounts that get access: `-FullAccess`, `-ChangeAccess` and `-ReadAccess` take lists of users or groups. Share the smallest folder that does the job; sharing a whole drive for convenience exposes far more than anyone intended.

Windows also creates **administrative shares** automatically: `C$` and the other drive letters, `ADMIN$` (the Windows folder) and `IPC$` (used for communication between programs). The dollar sign at the end hides a share from browse lists. That is only hiding, not security. Anyone who can sign in with enough rights and knows the name can open it, so never treat a `$` share as private.

### In practice

- Create the folder and the share on HQ-FS01, giving the administrators full control and the Marketing group the Change level (read and modify):

```powershell
New-Item -Path D:\Shares\Marketing -ItemType Directory
New-SmbShare -Name Marketing -Path D:\Shares\Marketing -FullAccess "CONTOSO\Domain Admins" -ChangeAccess "CONTOSO\Marketing"
```

  `New-Item` makes the folder and `New-SmbShare` publishes it. The share is now reachable as `\\HQ-FS01\Marketing`.

- List what the server shares and who may reach each share:

```powershell
Get-SmbShare
Get-SmbShareAccess -Name Marketing
```

  The first command lists every share, including the administrative ones. The second lists the share permissions, so you can see at once whether `Everyone` is on the list when it should not be.

- From a client, test the network step and then the share itself:

```powershell
Test-NetConnection HQ-FS01 -Port 445
Get-ChildItem \\HQ-FS01\Marketing
```

  `Test-NetConnection` reports `TcpTestSucceeded : True` when port 445 answers. If it says `False`, stop looking at permissions and look at the network or firewall.

- See who is connected and which files are open, for example before you restart the server:

```powershell
Get-SmbSession
Get-SmbOpenFile
```

- Stop sharing a folder you no longer need. This removes the share and leaves the files in the folder untouched:

```powershell
Remove-SmbShare -Name Marketing
```

### Common mistakes

- Giving users the wrong path. `\\HQ-FS01\D$\Shares\Marketing` goes through the administrative share and works only for administrators. Give users `\\HQ-FS01\Marketing`.
- Believing a `$` share is private. It is only hidden from lists.
- Turning SMB 1 on to make an old device work, instead of replacing or updating the device.
- Creating the share and forgetting the firewall. The **File and Printer Sharing** firewall rules must be enabled on the server for the network profile in use, or port 445 will not answer.

### Key ideas

- A share is a folder published under a name, reached with a UNC path such as `\\HQ-FS01\Marketing`.
- SMB clients connect to TCP port 445, so test that port first when a share cannot be reached.
- Troubleshoot in order: name resolution, network and port, sign-in, then permissions.
- Use SMB 3 on current systems and keep SMB 1 off.
- Administrative shares end in `$`, which hides them but does not protect them.

### Key terms

- **SMB**: the protocol Windows uses for file and printer sharing.
- **Share**: a folder published on the network under a name.
- **UNC path**: `\\server\share`, the network address of a share.
- **Signing**: a check attached to each SMB message so tampering is detected.
- **Administrative share**: a hidden share Windows creates itself, such as `C$`.

## Lesson 2: Share vs NTFS permissions

Once Marketing's share exists, the next question is who may do what in it. Windows answers this in two places, and a beginner who does not know about both will spend a long time wondering why a user is refused. This lesson explains the two sets of permissions, how Windows combines them, and a simple way to manage them. We keep using `\\HQ-FS01\Marketing`, which publishes the folder `D:\Shares\Marketing`.

### Two gates on the same path

When a user opens a file through a share, the request passes two checks, in effect two gates. The first gate belongs to the **share**: it decides whether the user may come in through the network doorway at all, and at what level. The second gate belongs to the **folder and file** on the NTFS disk: it decides what the user may do with the item itself. The user needs to be let through both. If either gate says no, or says only "read", that limit applies.

Follow the two gates in the diagram, and notice that the result is narrower than either gate on its own.

{{visual:windows-share-two-gates}}

### Share permissions

**Share permissions** are simple. There are only three levels: **Read** (open and look), **Change** (also create, edit and delete) and **Full Control** (also change permissions). They apply to the whole share and everything beneath it, so you cannot give one share permission for one subfolder and a different one for another. They also apply only to people who connect over the network. Someone sitting at the server's own keyboard does not pass through the share at all, so the share gate never limits them.

### NTFS permissions

**NTFS permissions** are the access control list stored on each folder and file on an NTFS volume, which Module 13 covered. They are much finer: Read, Write, Modify, Full Control and many special rights, and they can differ for each subfolder and file. They apply to everyone, whether the person arrives over the network or sits at the console, and they are the permissions that stay with the data if the folder is copied within the volume or the share is later removed.

### How Windows combines them

Over the network, the **effective access** is the more restrictive of the two. Imagine the Marketing group has share permission **Read** but NTFS permission **Modify**. The share gate allows only reading, so the group can only read. Now reverse it: share **Full Control** but NTFS **Read**. The folder gate allows only reading, so again the group can only read. In both cases the weaker setting wins.

Permissions are also decided when the user signs in. Windows builds an **access token** for the user, which lists the user and every group they belong to. If you add someone to the Marketing group while they are signed in, their existing token does not contain it. They normally have to sign out and sign in again, and reconnect to the share, before the change works. This explains many "I have been added but still cannot open it" tickets.

### A manageable pattern

Here is a worked case. Priya in Marketing opens `\\HQ-FS01\Marketing\Budgets`. The share says Change for the Marketing group, so the first gate lets her in at that level. The Budgets subfolder has NTFS permissions that give Marketing only Read, because the budget files belong to Finance. The second gate then limits her to reading. Her colleague Sam in Marketing opens the Brochures subfolder, where NTFS gives Marketing Modify, and he can edit freely. Same share, same group, different results, and the difference is entirely in the NTFS layer. If a user could be stopped by either layer, you need to look at both to explain why.

A **deny** entry deserves a warning. Both layers can contain explicit Deny permissions, and a Deny overrides an Allow for the same person. Because users belong to many groups, a Deny placed on one group can lock out someone you never meant to affect. Prefer leaving access out over denying it, and use Deny rarely.

Keeping two sets of fine rules in sync is hard, so most administrators use the doorway as a broad gate and the folder as the real control. Set the share permission to **Change** (or Full Control) for the group that needs the share, and then do all the detailed work on the **NTFS** tab, where you can give different groups different rights on different folders. You then manage access in one place and the share layer never surprises you.

Two habits keep this tidy. Give permissions to **groups**, never to individual users: when someone joins or leaves the Marketing team, you change the group's membership and no permission list needs touching. And remove entries you did not intend, such as `Everyone` on a share, rather than leaving a default open.

### In practice

- Give the Marketing group the Change level on the share, and Modify on the folder with NTFS:

```powershell
Grant-SmbShareAccess -Name Marketing -AccountName "CONTOSO\Marketing" -AccessRight Change -Force
icacls D:\Shares\Marketing /grant "CONTOSO\Marketing:(OI)(CI)M"
```

  In the `icacls` part, `M` means Modify, `(OI)` means the permission is inherited by files in the folder (object inherit), and `(CI)` means it is inherited by subfolders (container inherit).

- Review both layers, one after the other:

```powershell
Get-SmbShareAccess -Name Marketing
icacls D:\Shares\Marketing
```

- In the folder's **Properties**, **Security > Advanced > Effective Access** shows what a chosen user gets from the NTFS side. Compare that with the share side before deciding which gate is blocking.
- Test with a real member of the Marketing group and with one person who is not a member. The non-member should see "Access is denied". Do not test only as an administrator, who often has access a normal user lacks.

### Common mistakes

- Fixing "access denied" by giving Everyone Full Control on both layers. It works, and it gives the whole company access.
- Setting NTFS correctly and forgetting the share permission, or the reverse, then not knowing which gate is blocking.
- Putting individual users on access lists, so every team change needs a permission edit.
- Testing as an administrator and concluding that everything works.

### Key ideas

- A user must pass both the share gate and the NTFS gate; the more restrictive result wins.
- Share permissions have three levels and apply to the whole share over the network only.
- NTFS permissions are fine-grained and apply everywhere.
- A tidy pattern is share Change for the group, and detailed control in NTFS.
- Use groups, and expect users to sign out and in after a membership change.

### Key terms

- **Share permission**: Read, Change or Full Control, applied to network access through a share.
- **NTFS permission**: the access control list on a folder or file itself.
- **Effective access**: the access a user ends up with after all permissions are combined.
- **Access token**: the list of groups a user carries after sign-in, used for access checks.

## Lesson 3: Map network drives

Most office users never type `\\HQ-FS01\Marketing`. They open File Explorer and click the **M:** drive. A **mapped drive** gives a share a drive letter, so a long network path looks like a local disk. This lesson explains how mapping works, three ways to create one, how to roll it out to a whole team, and how to fix the ticket that says "my M drive has disappeared". The running example is the Marketing share, which should appear as `M:` for the Marketing group only.

### What a mapping is and what it is not

A mapping is a stored link between a drive letter and a UNC path, kept in the user's profile on the client PC. It belongs to that user, so another person signing in to the same PC does not see it. It is only a shortcut: the drive letter does not give any extra access, and a user who cannot open the share still cannot open the drive. Everything you learned about share and NTFS permissions still decides what happens when the drive is used.

A mapping can be **persistent**, which means Windows tries to restore it each time the user signs in. Because the share may be unreachable at that moment (for example, a laptop that has not yet joined the Wi-Fi), the drive can show a red X in File Explorer until it is first used. The mapping is not lost; it simply has not connected yet.

### Three ways to map a drive

By hand, a user can right-click **This PC** in File Explorer and choose **Map network drive**. That is fine for one person, but an administrator needs repeatable methods. The classic command is `net use`, and PowerShell offers `New-SmbMapping`. For a whole team, use **Group Policy Preferences**, which are policy settings that Windows applies but that the user may still change.

In the Group Policy Management Editor the setting is under **User Configuration > Preferences > Windows Settings > Drive Maps**. You add an item, choose the action **Create**, enter the location `\\HQ-FS01\Marketing` and pick a drive letter. On the **Common** tab you turn on **Item-level targeting**, which limits an item to certain users, groups or computers, and target the Marketing security group. Marketing staff then get `M:` and nobody else does, with one policy and no visits to desks.

Because a Drive Maps item is a user setting, it is applied when the user signs in and again at each background refresh. When you test, sign out and in on a test PC rather than just running `gpupdate /force`.

### Why users care so much about drive letters

People remember letters, and scripts, spreadsheets and old documents often contain links such as `M:\Brochures\logo.png`. If a user's `M:` points at the wrong share, or at nothing, those links break even though the files are fine. That is why a ticket about a mapped drive is often urgent, and why consistent letters across a team are worth the planning. A UNC path in a document does not have this problem, but many people and programs still rely on letters, so changing one is never only a cosmetic change.

### Choosing names and letters

Always map by the server's name, not its IP address. In a domain, sign-in to the share uses Kerberos, which depends on the server name, and a mapping built on a name keeps working when the server's address changes. Choose letters that will not clash with a local disk, a USB stick or an optical drive. Letters from the end of the alphabet, such as `M:` through `Z:`, are common, but `A:` and `B:` have historic uses and are best avoided. Document the letters so two teams do not get different shares on the same letter.

### When a mapping fails

Work from the bottom up. Run `net use` on the client to see each mapping and its status: `OK`, `Disconnected` or `Unavailable`. Then test the network with `Test-NetConnection HQ-FS01 -Port 445`. If that works, check permissions with the Marketing user. Another cause is stale **saved credentials**: if the user once connected as a different account, Windows may keep sending those and be refused. Open **Credential Manager** and remove the old entry for the server.

There is one more behaviour that confuses administrators. When a user signs in as an administrator and starts a program with elevation, through User Account Control, the elevated program runs in a separate session from the normal one. Drives mapped in the normal session may not appear there. This is a known behaviour, not a broken mapping.

### In practice

- Map a drive from the command line, and keep it after the next sign-in:

```powershell
net use M: \\HQ-FS01\Marketing /persistent:yes
```

  The letter, then the UNC path, then `/persistent:yes`, which tells Windows to restore it at sign-in.

- Do the same with PowerShell, and then list the mappings:

```powershell
New-SmbMapping -LocalPath M: -RemotePath \\HQ-FS01\Marketing -Persistent $true
Get-SmbMapping
```

- Remove a mapping:

```powershell
net use M: /delete
```

- Roll it out by policy: create a Group Policy Object, add a **Drive Maps** item with action **Create**, location `\\HQ-FS01\Marketing`, drive letter `M:`, and use item-level targeting for the Marketing group. Then sign out and in on a test PC.
- When a user reports a missing drive, run `net use`, then `Test-NetConnection HQ-FS01 -Port 445`, then check Credential Manager.

### Common mistakes

- Mapping by IP address, so Kerberos sign-in cannot be used and the mapping breaks when the address changes.
- Mapping the same letter to different shares for different groups without targeting, so people get the wrong drive.
- Testing a policy without signing out first, then deciding that it does not work.
- Using letters that clash with local, removable or optical drives.

### Key ideas

- A mapped drive is a per-user shortcut from a drive letter to a UNC path and grants no access of its own.
- Persistent mappings return at sign-in, and may show a red X until first used.
- Use `net use` or `New-SmbMapping` for one PC, and Group Policy Preferences with item-level targeting for a team.
- Map by server name, and test in order: `net use`, port 445, credentials, permissions.

### Key terms

- **Mapped drive**: a drive letter pointing at a network share.
- **Persistent mapping**: a mapping restored each time the user signs in.
- **Group Policy Preferences**: policy settings that are applied but that the user can change, such as drive maps.
- **Item-level targeting**: a rule that limits a preference to certain users, groups or computers.

## Lesson 4: Print Management

Printers cause a large share of help desk tickets, partly because there are so many pieces between a user's document and the paper. In an office with a print server, the user's PC does not talk to the printer directly. It sends the job to a server, and the server sends it on. This lesson explains that chain, the four easily confused words in it, and the console and commands you use to run it. The example is a Marketing printer called MKT-PRN01, hosted on HQ-FS01.

### Why use a print server

Imagine thirty PCs and one large printer. Without a server, each PC would need its own copy of the printer's driver, would talk to the printer on its own, and would fail on its own if the printer's address changed. With a **print server**, the printer is set up once. The clients connect to the server, which holds the queue and the driver, and the server delivers jobs to the printer in order. You fix a problem in one place and every client benefits. The server is also where you control who can print and where you can see what is waiting.

In Windows, this is the **Print Server** role, which you install from Server Manager under **Print and Document Services**, or with PowerShell. The service that does the work is the **print spooler** (`Spooler`). To **spool** a job means to store it temporarily on disk until the printer is ready, which lets users carry on working instead of waiting for the paper.

### Four words that sound the same

Four terms are easy to mix up, and untangling them solves many tickets.

- The **print device** is the physical machine that puts ink or toner on paper.
- The **printer**, in Windows, is not the machine but the **logical queue** on the server: the named object that holds waiting jobs and the settings for them.
- The **port** is the route from the server to the device. Most network printers use a TCP/IP port that stores the device's IP address.
- The **driver** is software that turns a document into the instructions one model of printer understands.

So a user's job goes to the printer (the queue) on the server, the queue uses a driver to prepare it, and the port carries it to the print device. If printing fails, you can ask which of the four is wrong.

Follow one job through. Priya presses Print in a Marketing brochure. Her PC connects to `\\HQ-FS01\MKT-PRN01`, and the job is written to the spooler's folder on HQ-FS01. The spooler uses the driver to put the document into the form the printer understands, then sends it through the port `IP_10.20.30.50` to the device. If the job appears in the queue but never prints, the device or the port is the likely cause. If it never reaches the queue, look at the client's connection and permissions.

### The printer's address

Because the port holds the device's IP address, that address must not change. If the printer receives a new one from DHCP and the server's port still points at the old one, jobs queue up and go nowhere. Give each network printer a **fixed IP address**, or a **DHCP reservation**, which makes the DHCP server always hand the same address to that printer's hardware address. Either way, write the address on the printer's label and in your documentation. A printer that has quietly moved to a new address is one of the most common reasons a queue that worked last week now holds a pile of jobs, and a ping from the server tells you in seconds whether the device is still where the port says it is.

### What "stuck queue" really means

When users say printing is broken, the first look is at the queue. A job that sits in the state **Error** or **Printing** for a long time usually means the spooler is waiting for something that is not coming: a device that is off, a port pointing at a wrong address, or a corrupt job. Deleting that one job often frees everything behind it, because the spooler handles a queue in order and one bad job blocks the rest. Restarting the whole spooler is the heavier tool, since it interrupts every queue on the server, so try the single job first.

### Drivers and Print Management

Use the driver written for the printer's model, from the vendor, and take care that it matches the client versions you support. A generic class driver works for basic printing, but trays, duplex and finishing options may not appear. Download drivers only from the vendor, because a driver runs with high privilege.

**Print Management** (`printmanagement.msc`) is the console for the whole job. It lists the printers, drivers, ports and forms on each print server you add, shows the jobs in each queue and lets you cancel or restart them. One console can manage many print servers.

A security note belongs here. The spooler has had serious vulnerabilities in the past, including ones that allowed attackers to run code. Run it only where printing is needed. A domain controller should not run the spooler if nothing prints from it.

### In practice

- Install the role and open the console on HQ-FS01:

```powershell
Install-WindowsFeature Print-Server -IncludeManagementTools
printmanagement.msc
```

- Add the port and the printer, then check it:

```powershell
Add-PrinterPort -Name "IP_10.20.30.50" -PrinterHostAddress 10.20.30.50
Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName "IP_10.20.30.50"
Get-Printer -Name MKT-PRN01
```

  `Add-PrinterPort` creates the route to the device. `Add-Printer` creates the queue with a driver and that port. The driver name must match one installed on the server; `Get-PrinterDriver` lists them.

- Clear a stuck job when a queue will not move:

```powershell
Get-PrintJob -PrinterName MKT-PRN01
Remove-PrintJob -PrinterName MKT-PRN01 -ID 3
```

  If everything is stuck, `Restart-Service Spooler` restarts the service. Warn users first, because jobs in progress can fail or print again.

- Test the device before you blame Windows: `Test-Connection 10.20.30.50 -Count 2`. If the printer does not answer a ping, the problem is the device or the network.

### Common mistakes

- Adding a printer with an address that is not fixed, so printing stops when the address changes.
- Installing a generic driver and expecting every tray and finishing option to work.
- Restarting the spooler without warning users.
- Leaving the spooler running on servers that never print.

### Key ideas

- A print server holds the queue and driver so clients connect to one place.
- Print device, printer (queue), port and driver are four different things.
- Fix the printer's IP address, or reserve it in DHCP.
- Manage queues, drivers and ports with Print Management or the PrintManagement PowerShell cmdlets.
- Disable the spooler where printing is not needed.

### Key terms

- **Print server**: a Windows server that hosts print queues and drivers.
- **Print queue**: the list of jobs waiting for a printer, and the printer object that holds them.
- **Print spooler**: the service that stores jobs and sends them to the device.
- **Print driver**: software that turns a document into instructions for one kind of printer.

## Lesson 5: Share and deploy printers

A printer that exists only on the server helps nobody. To print, users need to see it, be allowed to use it and have it on their PC. This lesson covers the three steps that finish the job: sharing the queue, deciding who may print, and deploying the printer so that it appears on its own. We carry on with MKT-PRN01 on HQ-FS01, which the Marketing team on the second floor should be able to use.

### Sharing the queue

Sharing a printer publishes its queue under a name, so clients can connect to `\\HQ-FS01\MKT-PRN01`. Choose a short, clear share name, and fill in the **Location** text, such as "2nd floor, Marketing". Users searching for a printer see the location, and it saves a phone call. You can share a queue in its **Properties** window on the **Sharing** tab, in Print Management, or with PowerShell, as shown below.

You can also **list the printer in Active Directory**. Once published, users can find it through the **Find Printers** feature without knowing the server's name.

### What the client does when it connects

When a user connects to `\\HQ-FS01\MKT-PRN01`, their PC needs the printer's driver. With **Point and Print**, the client downloads the driver from the print server the first time and installs it, so you do not carry a disk to each desk. After that the PC keeps its own copy and sends jobs to the server's queue. Because the client's driver comes from the server, an old or wrong driver on the server is copied to every PC. When you update a driver, update it on the server and let clients pick it up, then test one client before announcing it.

This is also why a 32-bit and a 64-bit PC may need different drivers from the same server, and why mixed environments need both versions installed on the server. Print Management shows the drivers installed and the processor type of each, so you can check that the version your clients need is present.

### Who may print

Printers have their own permissions, separate from share and NTFS permissions. **Print** lets a user send jobs and manage their own. **Manage documents** lets someone control other people's jobs. **Manage this printer** lets someone change the printer's settings. By default, `Everyone` has Print. For a printer meant for a single team, remove `Everyone` on the **Security** tab and give Print to that team's group. Give Manage documents or Manage this printer only to the few who need it, as with any permission.

### Deploying a printer to clients

The traditional way is to tell each user to add the printer by hand. That does not scale. **Deploying** a printer means pushing the connection to PCs so it is added automatically. A common method is **Deploy with Group Policy** from Print Management: right-click the printer, choose the option, select a Group Policy Object, and choose whether it applies to **users** or **computers**.

The choice matters. A printer deployed to **users** follows the person to any PC they sign in to. That is right for a personal printer but wrong for a room printer, because a Marketing person would find that printer on a laptop in another building. A printer deployed to **computers** is added for everyone who uses that PC, which suits a shared room printer or a meeting room.

Behind the scenes, the policy stores the connection and a small program on the client, `pushprinterconnections.exe`, reads it at sign-in or start-up and adds or removes the printer. Microsoft notes that this utility is for startup and logon use and should not be run from the command line. If the printer does not appear, first check that the client received the policy. An alternative is **Group Policy Preferences**, which can add printers with item-level targeting, but use one method for each printer, not both.

### Security rules the clients enforce

After the PrintNightmare vulnerabilities in 2021, Windows tightened the rules for installing printer drivers from a server. Since the July 2021 updates, only administrators can install printer drivers on a print server by default (Microsoft tracks the flaw as CVE-2021-34527), and Point and Print policies on the clients limit which servers a driver may be installed from. A deployed printer can therefore fail on a PC where it worked for an administrator. The right fix is to make sure the correct driver is on the print server and that the policy allows your own servers. Do not turn off these protections to make a driver install.

### In practice

- Share the printer, name it and record its location:

```powershell
Set-Printer -Name MKT-PRN01 -Shared $true -ShareName MKT-PRN01 -Location "2nd floor, Marketing"
```

- Restrict it: in Print Management, open the printer's **Properties > Security**, remove `Everyone` and give Print to the Marketing group.
- Deploy to the team:
  1. Open **Print Management**, then **Print Servers > HQ-FS01 > Printers**.
  2. Right-click `MKT-PRN01` and choose **Deploy with Group Policy**.
  3. Browse to the Marketing GPO, tick **The users that this GPO applies to**, and choose **Add**, then **OK**.
  4. On a test PC, run `gpupdate /force`, sign out and in, and check with `Get-Printer`.
- Verify from a client, and add the printer by hand for a single test PC if needed:

```powershell
Get-Printer | Where-Object Name -like "*MKT-PRN01*"
Add-Printer -ConnectionName \\HQ-FS01\MKT-PRN01
```

- Print a test page from the printer's **Properties** and check that the job shows in the queue on the server.

### Common mistakes

- Deploying to users when the printer belongs to a room.
- Leaving `Everyone` with Print on a printer meant for one team.
- Testing on a PC that has not refreshed policy or signed out and in.
- Disabling the Windows printer security policies to make a driver install.

### Key ideas

- Sharing publishes the queue; printer permissions decide who prints.
- Replace `Everyone` with the right group where a printer is for one team.
- Deploy with Group Policy to users for personal printers and to computers for room printers.
- Clients install drivers under tightened rules, so put the driver on the server.

### Key terms

- **Shared printer**: a print queue other computers can connect to by name.
- **Deploy with Group Policy**: a Print Management feature that adds a printer connection to users or computers through a GPO.
- **Point and Print**: the way a client downloads a driver from a print server when it connects to a shared printer.
- **Printer location**: descriptive text that helps users find the right printer.
