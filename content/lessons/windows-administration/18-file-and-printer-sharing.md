# Module 18: File & Printer Sharing

## Lesson 1: SMB shares

Sharing a folder lets other computers open it over the network as if it were local. Windows does this with **SMB** (Server Message Block), the protocol behind file and printer sharing. A share is a named doorway to a folder: users connect to the doorway, and the files stay in the folder on the server.

### Key ideas
- A share is reached with a **UNC path**: `\\server\share`, for example `\\HQ-FS01\Marketing`. The server name is followed by the share name, which does not have to match the folder name.
- SMB uses TCP port **445**. If a client cannot reach a share, test that port before anything else.
- Windows Server 2025 and current Windows 11 use SMB 3.x, which supports signing and encryption. SMB 1 is obsolete and insecure, and is not installed by default on current Windows versions. Leave it off.
- **Administrative shares** such as `C$`, `ADMIN$` and `IPC$` exist automatically. The trailing `$` hides a share from browse lists. It does not secure it: hiding is not a permission.
- You can create a share with File Explorer (folder properties, **Sharing** tab), with **Server Manager** (**File and Storage Services > Shares**) or with PowerShell. Server Manager and PowerShell are easier to repeat and document.
- Share only the folder users need. Do not share a whole drive for convenience.

### In practice
- Create the folder and the share on the file server:
  ```powershell
  New-Item -Path D:\Shares\Marketing -ItemType Directory
  New-SmbShare -Name Marketing -Path D:\Shares\Marketing -FullAccess "CONTOSO\Domain Admins" -ChangeAccess "CONTOSO\Marketing"
  ```
- List what a server shares, and who can reach each share:
  ```powershell
  Get-SmbShare
  Get-SmbShareAccess -Name Marketing
  ```
- Check the share from a client, using the name and the port:
  ```powershell
  Test-NetConnection HQ-FS01 -Port 445
  Get-ChildItem \\HQ-FS01\Marketing
  ```
- See who is connected, and which files are open:
  ```powershell
  Get-SmbSession
  Get-SmbOpenFile
  ```
- Remove a share you no longer need. This stops sharing the folder and does not delete its files:
  ```powershell
  Remove-SmbShare -Name Marketing
  ```

### Common mistakes
- Using the wrong path. `\\HQ-FS01\D$\Shares\Marketing` is an administrative share path, not the share you created. Give users `\\HQ-FS01\Marketing`.
- Thinking a `$` share is private. Anyone with permission can still open it if they know the name.
- Turning SMB 1 on to make an old device work, instead of replacing or updating the device.
- Sharing a folder and forgetting the firewall. The **File and Printer Sharing** firewall rules must be enabled on the server for the profile that applies.

### Key terms
- **SMB**: the protocol Windows uses for file and printer sharing.
- **Share**: a folder published on the network under a name.
- **UNC path**: `\\server\share`, the network address of a share.
- **Administrative share**: a hidden share Windows creates itself, such as `C$`.

## Lesson 2: Share vs NTFS permissions

A shared folder has two sets of permissions, and a user must pass both. **Share permissions** control access through the network doorway. **NTFS permissions** control access to the files themselves, over the network and at the console. When they differ, the more restrictive result wins.

### Key ideas
- Share permissions have only three levels: **Read**, **Change** and **Full Control**. They apply only to people who connect over the network, and they apply to the whole share, not to individual files.
- NTFS permissions are much finer (Read, Write, Modify and others, as in Module 13) and can differ per subfolder and per file. They also apply to someone signed in at the server.
- Over the network, the **effective access** is the more restrictive of the two. Share **Read** with NTFS **Modify** gives Read. Share **Full Control** with NTFS **Read** also gives Read.
- A common, easy-to-maintain pattern: set the share permission to **Change** (or **Full Control**) for the group that needs access, and control the real detail with NTFS permissions. You then manage access in one place, the NTFS tab.
- Give permissions to **groups**, not to individual users. When someone joins or leaves a team, you change group membership and nothing else.
- Permissions are checked when the user signs in and gets a token. After you add someone to a group, they usually need to sign out and in again, or reconnect, before it takes effect.

{{visual:windows-share-two-gates}}

### In practice
- Add the Marketing group to the share with Change, and give it Modify on the folder with NTFS:
  ```powershell
  Grant-SmbShareAccess -Name Marketing -AccountName "CONTOSO\Marketing" -AccessRight Change -Force
  icacls D:\Shares\Marketing /grant "CONTOSO\Marketing:(OI)(CI)M"
  ```
- Review both layers:
  ```powershell
  Get-SmbShareAccess -Name Marketing
  icacls D:\Shares\Marketing
  ```
- In the folder properties, **Security > Advanced > Effective Access** shows what a chosen user gets from the NTFS side. Remember to compare it with the share side.
- Remove the default broad entries you do not want, such as `Everyone` on the share. Then test with a real member of the group and one non-member. The non-member should get "Access is denied".

### Common mistakes
- Fixing "access denied" by granting Everyone Full Control on both layers. It works and it also gives everyone access.
- Setting NTFS correctly and forgetting the share permission, or the reverse, then not knowing which layer is blocking the user.
- Adding users directly to an access list, so every team change needs a permission edit.
- Testing as an administrator, who may have access that a normal user does not.

### Key terms
- **Share permission**: Read, Change or Full Control, applied to network access through a share.
- **NTFS permission**: the access control list on the folder or file itself.
- **Effective access**: the access a user ends up with after all permissions are combined.
- **Access token**: the list of groups a user carries after sign-in, used for access checks.

## Lesson 3: Map network drives

A **mapped drive** gives a share a drive letter, such as `M:`, so users open "the M drive" instead of typing a long path. Most office users never type a UNC path, so a mapping that is missing or broken is one of the most common help desk tickets.

### Key ideas
- A mapping is made on the client, for the user. It is stored in the user's profile and only applies to that user.
- You can map a drive by hand, with `net use`, with PowerShell, or automatically for many users with **Group Policy Preferences**.
- Use Group Policy Preferences for a team: **User Configuration > Preferences > Windows Settings > Drive Maps**. You can restrict a mapping to a group with **item-level targeting**, so only Marketing users get `M:`.
- A mapping that **reconnects at sign-in** is called persistent. The share must still be reachable when the user signs in, or the drive shows a red X until it is used.
- A mapped drive is only a shortcut. It does not change permissions, so a user who cannot access the share still cannot access the drive.
- If a user is signed in as an administrator with elevation (User Account Control), their elevated programs may not see drives mapped in the normal session. This is a known behaviour, not a broken mapping.

### In practice
- Map a drive from the command line:
  ```powershell
  net use M: \\HQ-FS01\Marketing /persistent:yes
  ```
- Map with PowerShell:
  ```powershell
  New-SmbMapping -LocalPath M: -RemotePath \\HQ-FS01\Marketing -Persistent $true
  Get-SmbMapping
  ```
- To remove a mapping:
  ```powershell
  net use M: /delete
  ```
- To roll it out by policy, create a Group Policy Object, add a **Drive Maps** item with action **Create**, location `\\HQ-FS01\Marketing`, drive letter `M:`, and on the **Common** tab choose **Item-level targeting** for the Marketing security group. Then run `gpupdate /force` on a test client and sign out and in.
- When a mapping fails, run `net use` to see its status, then `Test-NetConnection HQ-FS01 -Port 445`, then check permissions. Stale saved credentials can also cause it, so check Credential Manager.

### Common mistakes
- Mapping by IP address. Use the server name so Kerberos sign-in works and the mapping survives an address change.
- Mapping the same letter to different shares for different groups without targeting, so users get the wrong drive.
- Testing a policy without signing out first. Drive Maps are a user setting and apply at sign-in or the next policy refresh.
- Giving everyone `Z:` or `A:`. Pick letters that do not clash with local, removable or optical drives.

### Key terms
- **Mapped drive**: a drive letter pointing at a network share.
- **Persistent mapping**: a mapping restored each time the user signs in.
- **Group Policy Preferences**: policy settings that are applied but that the user can change, such as drive maps.
- **Item-level targeting**: a rule that limits a preference to certain users, groups or computers.

## Lesson 4: Print Management

Printers cause a large share of help desk tickets. On a network, one server hosts the print queue and the driver, and clients send jobs to the server. **Print Management** is the console you use to manage all of this from one place.

### Key ideas
- The Windows **Print Server** role provides the queue. Clients connect to `\\server\printer`, and jobs go to the server, which sends them to the **print device**.
- Four words, which are easy to confuse: the **print device** is the physical printer, the **printer** is the logical queue in Windows, the **port** is how the server reaches the device (usually a TCP/IP port on the device's address), and the **driver** translates documents into something the device understands.
- Give every network printer a **fixed IP address**, or a DHCP reservation. If its address changes, the port on the server points at nothing and printing stops.
- Print Management (`printmanagement.msc`) lists printers, drivers, ports and forms, and shows jobs in each queue. You can add the print server and view many servers in one console.
- Install the role from Server Manager (**Print and Document Services**) or with PowerShell. The print spooler service (`Spooler`) does the work.
- The print spooler has had serious security vulnerabilities. Run it only where you need it. Do not leave it running on domain controllers if nothing prints from them.
- Use the correct driver for the print device and the processor architecture of your clients. Install drivers from the vendor, not from random sites.

### In practice
- Install the role and open the console:
  ```powershell
  Install-WindowsFeature Print-Server -IncludeManagementTools
  printmanagement.msc
  ```
- Add a port and a printer with PowerShell:
  ```powershell
  Add-PrinterPort -Name "IP_10.20.30.50" -PrinterHostAddress 10.20.30.50
  Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName "IP_10.20.30.50"
  Get-Printer -Name MKT-PRN01
  ```
  The driver name must match a driver installed on the server. Run `Get-PrinterDriver` to list them.
- Clear a stuck job when a queue will not move:
  ```powershell
  Get-PrintJob -PrinterName MKT-PRN01
  Remove-PrintJob -PrinterName MKT-PRN01 -ID 3
  ```
  If everything is stuck, restart the spooler with `Restart-Service Spooler`. Warn users first, because jobs in progress can fail or print again.
- Check that the device itself is reachable before blaming Windows: `Test-Connection 10.20.30.50 -Count 2`.

### Common mistakes
- Adding a printer by its model name only, then having it stop when the IP address changes.
- Installing a generic driver and expecting every tray, duplex and finishing option to work.
- Restarting the spooler without telling users, which can interrupt jobs in progress.
- Leaving the print spooler running on servers that never print.

### Key terms
- **Print server**: a Windows server that hosts print queues and drivers.
- **Print queue**: the list of jobs waiting for a printer, and the printer object that holds them.
- **Print spooler**: the service that stores jobs and sends them to the device.
- **Print driver**: software that turns a document into instructions for one kind of printer.

## Lesson 5: Share and deploy printers

A printer on the server does nothing for users until it is shared and appears on their PCs. You decide who can print, publish the queue, then **deploy** the printer to clients so it installs itself without a visit to every desk.

### Key ideas
- **Sharing** a printer makes its queue available at `\\server\sharename`. Give it a short, clear name such as `MKT-PRN01`, and add the location, such as "2nd floor, Marketing".
- Printer permissions are separate from share and NTFS permissions: **Print** (send and manage your own jobs), **Manage this printer**, and **Manage documents**. By default `Everyone` can print. Remove it where a printer should be limited, and grant Print to the group that should use it.
- You can **list the printer in Active Directory** so users can find it with Find Printers.
- You can **deploy printers with Group Policy**. In Print Management, right-click the printer and choose **Deploy with Group Policy**, then select the GPO and choose to deploy to **users** (the printer follows them) or to **computers** (every user of the PC gets it). This writes a per-machine or per-user connection that clients process at sign-in.
- Group Policy printer deployment through Print Management uses a client component, `pushprinterconnections.exe`, which runs at sign-in or startup to add the connections. If a printer does not appear, check that the client got the policy.
- Alternatively, **Group Policy Preferences** can add printers, with item-level targeting for groups or locations. Choose one method per printer, not both.
- Modern Windows includes the point-and-print and printer-installation restrictions that were tightened after the PrintNightmare vulnerabilities. A standard user may not be allowed to install a driver from a server, so the driver must be available on the server and the policy set to allow it for your servers. Do not weaken these settings for convenience.

### In practice
- Share the printer and set who can use it:
  ```powershell
  Set-Printer -Name MKT-PRN01 -Shared $true -ShareName MKT-PRN01 -Location "2nd floor, Marketing"
  ```
- In Print Management, open the printer's **Properties > Security** tab and replace `Everyone` with the Marketing group, with the **Print** permission.
- Deploy to the team:
  1. Open **Print Management**, then **Print Servers > HQ-FS01 > Printers**.
  2. Right-click `MKT-PRN01` and choose **Deploy with Group Policy**.
  3. Browse to the Marketing GPO, tick **The users that this GPO applies to**, choose **Add**, then **OK**.
  4. On a test PC, run `gpupdate /force`, sign out and in, and check with `Get-Printer`.
- Verify from a client:
  ```powershell
  Get-Printer | Where-Object Name -like "*MKT-PRN01*"
  Add-Printer -ConnectionName \\HQ-FS01\MKT-PRN01
  ```
  The second command adds the printer by hand if you only want to test a single PC.
- Print a test page from the printer's **Properties** and check that the job shows in the queue on the server.

### Common mistakes
- Deploying to users when the printer is for a room, so it follows staff to other offices. Deploy to computers for a shared room printer.
- Leaving `Everyone` with Print on a printer meant for one team, or giving a user **Manage this printer** when **Print** is enough.
- Testing deployment on a machine that has not refreshed policy or signed out and in.
- Disabling the Windows printer security policies to make a driver install, instead of adding the driver on the server.

### Key terms
- **Shared printer**: a print queue other computers can connect to by name.
- **Deploy with Group Policy**: a Print Management feature that adds a printer connection to users or computers through a GPO.
- **Point and Print**: the way a client downloads a driver from a print server when it connects to a shared printer.
- **Printer location**: descriptive text that helps users find the right printer.
