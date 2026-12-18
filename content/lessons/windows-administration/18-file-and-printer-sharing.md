# Module 18: File & Printer Sharing

## Lesson 1: SMB shares

Most office work depends on files and printers that live on a server. Windows shares them with **SMB** (Server Message Block), the protocol that carries a request like `\\HQ-FS01\Marketing` from a PC to a server. SMB uses TCP port 445.

### Key ideas
- A **share** is a folder published under a name. Clients reach it with a **UNC path**: `\\server\share`.
- Every SMB share has a name, a path on disk and share permissions. A name ending in `$` is a **hidden share**: it is not listed when browsing, but anyone with access can still open it.
- Windows creates **administrative shares** automatically: `C$` (the root of each drive), `ADMIN$` (the Windows folder) and `IPC$` (used for communication between machines). Only administrators can use them.
- Use current SMB versions. SMB 1 is old, insecure and not installed by default on current Windows, so leave it off. SMB 2 and 3 are the versions in use today; SMB 3 adds features such as encryption.
- The server needs **File and Printer Sharing** allowed through the firewall for the network profile in use, and the **Server** service running.

### In practice
- Create a share in File Explorer: right-click the folder > **Properties** > **Sharing** > **Advanced Sharing**. On a server, **Server Manager > File and Storage Services > Shares** has a wizard.
- Create and review shares in PowerShell:
  ```powershell
  New-SmbShare -Name "Marketing" -Path "D:\Shares\Marketing"
  Get-SmbShare
  Get-SmbShareAccess -Name "Marketing"
  ```
- From a client, test the path before blaming the share:
  ```powershell
  Test-NetConnection HQ-FS01 -Port 445
  Get-ChildItem \\HQ-FS01\Marketing
  ```
- See who is connected and what is open on the server:
  ```powershell
  Get-SmbSession
  Get-SmbOpenFile
  ```
- `net share` lists the shares from a command prompt.

### Common mistakes
- Sharing a whole drive or a folder high in the tree when only one subfolder is needed.
- Turning on SMB 1 to make an old device work instead of replacing or updating the device.
- Testing with the server's own admin account, which can open almost anything, instead of with a normal user.
- Forgetting that a hidden share is not a security measure.

### Key terms
- **SMB**: the protocol Windows uses to share files and printers over a network.
- **Share**: a folder made available over the network under a name.
- **UNC path**: the `\\server\share` form of a network path.
- **Administrative share**: a hidden share such as `C$` that Windows creates for administrators.

## Lesson 2: Share vs NTFS permissions

A shared folder is protected twice: once at the share and once on the disk. Both sets of rules apply, and understanding how they combine explains most "I can see the folder but cannot save a file" tickets.

### Key ideas
- **Share permissions** apply only to people who connect over the network. They are **Read**, **Change** and **Full Control**.
- **NTFS permissions** apply to everyone, local or remote. They are finer, such as Read & execute, Modify and Write.
- A network user gets the **most restrictive** result of the two. Read at the share and Modify on NTFS gives Read. Full Control at the share and Read on NTFS also gives Read.
- Within one set, permissions from different groups add up, but a **Deny** overrides an Allow.
- A common design: give **Authenticated Users** or the right group Change or Full Control at the share, and control the real access with NTFS permissions. Then there is only one detailed list to maintain.
- The default share permissions depend on the tool. `New-SmbShare` with no access parameters, and the Explorer Advanced Sharing dialog, give Everyone Read. The Server Manager New Share Wizard gives Everyone Full Control at the share and relies on NTFS permissions. Always run `Get-SmbShareAccess` after creating a share and check the result.

### In practice
- Set the share side:
  ```powershell
  Grant-SmbShareAccess -Name "Marketing" -AccountName "HQ\Marketing" -AccessRight Change -Force
  Revoke-SmbShareAccess -Name "Marketing" -AccountName "Everyone" -Force
  ```
- Set the NTFS side with a group, not individual users:
  ```powershell
  icacls "D:\Shares\Marketing" /grant "HQ\Marketing:(OI)(CI)M"
  icacls "D:\Shares\Marketing"
  ```
  `(OI)(CI)` makes the permission apply to files and subfolders, and `M` means Modify.
- To answer "why can't this user save?", check in order: is the user in the right group (they may need to sign out and in again), what the share allows, what NTFS allows, and whether any Deny applies.
- Test as a real user from a real client, not by reading the dialog boxes.

### Common mistakes
- Setting only the NTFS permissions and leaving the share at Read.
- Giving permissions to individual users instead of a group.
- Using Full Control on NTFS for ordinary users, which lets them change permissions.
- Using Deny as a shortcut. It is hard to troubleshoot, so remove the Allow instead.

### Key terms
- **Share permissions**: Read, Change or Full Control, applied only over the network.
- **NTFS permissions**: access rules stored on the file or folder itself.
- **Most restrictive wins**: the rule that decides the combined result for network users.
- **Deny**: an entry that blocks access and overrides any Allow.

## Lesson 3: Map network drives

Typing a UNC path every time is slow. A **mapped network drive** gives a share a drive letter, such as `M:`, so it appears in File Explorer like a local disk and works in older programs that expect a letter.

### Key ideas
- A mapping links a **drive letter** to a UNC path. The letter is local to the user's sign-in session.
- A mapping can be **persistent**, which means Windows tries to reconnect it at the next sign-in.
- Mappings run as the signed-in user, so they use that user's permissions. A mapping made in a normal window is not visible from an elevated (administrator) window, because the two use separate sessions.
- Do not map by hand for a whole team. In a domain, deploy mappings with **Group Policy Preferences** (Drive Maps) or a logon script, so everyone gets the same letters. Group Policy is covered in Module 28.
- If the share name changes or the server moves, every mapping must change. Using a **DFS namespace** or a DNS alias helps, but plan it before you roll out mappings.

### In practice
- Map in File Explorer: **This PC > Map network drive**, choose a letter and enter the path.
- Map from a command prompt:
  ```cmd
  net use M: \\HQ-FS01\Marketing /persistent:yes
  net use
  net use M: /delete
  ```
- Map from PowerShell:
  ```powershell
  New-PSDrive -Name M -PSProvider FileSystem -Root \\HQ-FS01\Marketing -Persist
  Get-SmbMapping
  ```
  The `-Persist` switch makes it visible to File Explorer and keeps it across sign-ins.
- If a mapping shows a red X, the PC could not reach the server when it signed in. Open the drive and it usually reconnects. If not, test the name and port 445 as in Lesson 1.

### Common mistakes
- Mapping to the server's IP address in some places and its name in others. Use the name so Kerberos sign-in works.
- Using the same drive letter for different shares on different PCs.
- Mapping from an elevated window and then not finding the drive in a normal one.
- Leaving old mappings to retired servers, which slows sign-in while Windows waits for a reply.

### Key terms
- **Mapped drive**: a drive letter pointing to a network share.
- **Persistent mapping**: a mapping Windows restores at each sign-in.
- **Group Policy Preferences**: a way to push settings, including drive maps, to many computers.
- **Drive letter**: the single letter, such as `M:`, that stands for a share.

## Lesson 4: Print Management

A print setup has three parts: the **printer** (the physical device), a **port** (how the computer reaches it, usually a TCP/IP address) and a **driver** (the software that turns documents into something the printer understands). A **print server** hosts shared printers and their queues so users do not each configure the device.

### Key ideas
- The **Print Server** role is added through Server Manager. It installs the **Print Management** console, which manages printers, drivers, ports and queues on this and other servers.
- Where possible, install a **TCP/IP port** with the printer's address, and give the printer a fixed or reserved IP address so the port never breaks.
- Drivers installed on the server can be **downloaded automatically** by clients when they connect to the shared printer. Match the driver to the printer model and to the 64-bit architecture of the clients. Use the maker's driver, not a random one.
- A **print queue** holds jobs waiting to print. A stuck job at the front blocks every job behind it.
- Printing is handled by the **Print Spooler** service. It has been the target of serious security flaws, so run it only where it is needed. Domain controllers should not run it.

### In practice
- Open the console with `printmanagement.msc`, or **Server Manager > Tools > Print Management**.
- Add a printer: in Print Management, right-click **Printers** > **Add Printer** > choose a TCP/IP port, enter the address and select the driver.
- List printers, ports and drivers:
  ```powershell
  Get-Printer
  Get-PrinterPort
  Get-PrinterDriver
  ```
- Add a port and a printer in PowerShell:
  ```powershell
  Add-PrinterPort -Name "IP_10.20.30.31" -PrinterHostAddress "10.20.30.31"
  Add-Printer -Name "MKT-PRN01" -DriverName "<driver name>" -PortName "IP_10.20.30.31"
  ```
  Use the exact driver name shown by `Get-PrinterDriver`.
- Clear a stuck job when the queue stops moving:
  ```powershell
  Get-PrintJob -PrinterName "MKT-PRN01"
  Remove-PrintJob -PrinterName "MKT-PRN01" -ID 1
  Restart-Service Spooler
  ```

### Common mistakes
- Using a DHCP address for a printer, so the port breaks when the address changes.
- Installing a generic driver that prints but loses features such as duplex or trays.
- Restarting the Print Spooler without telling users, which cancels waiting jobs.
- Enabling the Print Spooler on servers that do not print.

### Key terms
- **Print server**: a server that hosts shared printers and their queues.
- **Print queue**: the list of jobs waiting for a printer.
- **Port**: the address a printer is reached on, usually TCP/IP.
- **Print Spooler**: the service that manages printing.

## Lesson 5: Share and deploy printers

A printer on the server is only useful once it is shared and appears on user PCs. The goal is that a new employee signs in and the printer is already there, with no setup.

### Key ideas
- To **share** a printer, give it a share name. Clients connect to `\\server\sharename`, for example `\\HQ-FS01\MKT-PRN01`.
- The share has its own **permissions**: Print for users, **Manage this printer** and **Manage documents** for staff who handle problems. By default, Everyone can print.
- **Print Management** can deploy a printer with **Group Policy**. This adds a printer connection to users or computers in a group policy object, so the printer appears at sign-in. Printers deployed this way are removed when the policy no longer applies.
- Choose between **per-user** and **per-computer** deployment. Per-user follows the person, which suits desks that users share. Per-computer suits a shared device in a fixed room.
- Add the printer's location in its **Location** and **Comments** fields so users can find it when they search.

### In practice
- Share the printer: in Print Management, right-click the printer > **Properties > Sharing**, tick **Share this printer** and enter the name. In PowerShell:
  ```powershell
  Set-Printer -Name "MKT-PRN01" -Shared $true -ShareName "MKT-PRN01" -Location "2nd floor"
  ```
- Deploy it with Group Policy: right-click the printer > **Deploy with Group Policy** > browse to the policy object, choose users, computers or both, and select **Add**.
- Connect from one client to test:
  ```powershell
  Add-Printer -ConnectionName "\\HQ-FS01\MKT-PRN01"
  ```
- Refresh policy on a PC and check that the printer arrives:
  ```cmd
  gpupdate /force
  ```
  Then sign out and in again, because a per-user printer connection is added at sign-in.
- Print a test page from a normal user account, not an administrator, to confirm the permissions work.

### Common mistakes
- Sharing a printer but never trying to print from a normal user's PC.
- Deploying to the wrong organizational unit, so the wrong people get the printer.
- Using a driver the clients cannot install without administrator rights. Test this on a standard user.
- Deploying every printer to everyone instead of by team and location.

### Key terms
- **Shared printer**: a printer on a server that clients connect to by name.
- **Deploy with Group Policy**: making a printer appear on user PCs through a policy.
- **Per-user connection**: a printer that follows the person who signs in.
- **Manage documents**: the permission to pause, cancel or restart other people's jobs.
