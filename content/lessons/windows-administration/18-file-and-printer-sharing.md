# Module 18: File & Printer Sharing

## Lesson 1: SMB shares

Most offices work from shared folders. A **share** is a folder that a server makes available over the network, so people open it by a path such as `\\HQ-FS01\Marketing` instead of copying files around by email. Windows shares folders and printers using **SMB** (Server Message Block), a protocol that runs over TCP port 445.

### Key ideas
- A share has a **name** and points at a **local folder** on the server. Users connect to the name, not the folder path. The path `\\HQ-FS01\Marketing` is a **UNC path** (Universal Naming Convention): two backslashes, the server name, then the share name.
- Any Windows machine can host a share, but shared folders for a team belong on a server that is always on, is backed up and sits on a data volume.
- Every share has **share permissions**: **Read**, **Change** and **Full Control**. They apply only when someone reaches the folder across the network.
- A new share created with `New-SmbShare` and no access parameters gives **Everyone** read access. Always state who gets what.
- **Administrative shares** such as `C$`, `D$` and `ADMIN$` exist by default. They end in `$`, so they are hidden from browsing, and only administrators can use them. A trailing `$` hides a share from the list; it is not a security control.
- Windows turns SMB 1.0 off by default on current versions. It is old and unsafe, and a device that needs it should be replaced or isolated, not allowed to pull the whole network back to SMB 1.0.
- Clients must be able to reach TCP 445 on the server. On the server, the **File and Printer Sharing (SMB-In)** firewall rules must be enabled for the network profile in use.

### In practice
- Create the folder and share it to the Marketing group:
  ```powershell
  New-Item -Path D:\Shares\Marketing -ItemType Directory
  New-SmbShare -Name Marketing -Path D:\Shares\Marketing -ChangeAccess "CONTOSO\Marketing"
  ```
- List what a server shares, and who can use a share:
  ```powershell
  Get-SmbShare
  Get-SmbShareAccess -Name Marketing
  ```
- You can do the same in **Server Manager**: **File and Storage Services**, **Shares**, **Tasks**, **New Share**. The wizard creates the folder share and sets the permissions in one pass.
- From a client, check the server answers before you blame permissions:
  ```powershell
  Test-NetConnection HQ-FS01 -Port 445
  ```
- See who is connected to a share right now:
  ```powershell
  Get-SmbSession
  Get-SmbOpenFile
  ```

### Common mistakes
- Leaving the default `Everyone` read entry on a share that holds private files.
- Putting the shared folder on the `C:` drive, where a full disk can stop the server.
- Sharing a folder that holds other things, such as the root of a drive, instead of one folder for one purpose.
- Assuming a `$` share is private. Anyone who knows the name can try it, and only permissions protect it.

### Key terms
- **SMB**: the protocol Windows uses for file and printer sharing, on TCP 445.
- **Share**: a folder made available over the network under a name.
- **UNC path**: the form `\\server\share` used to open a share.
- **Administrative share**: a default hidden share such as `C$` that only administrators can reach.

## Lesson 2: Share vs NTFS permissions

When a user opens a file over the network, Windows checks two lists: the permissions on the **share** and the **NTFS** permissions on the folder and file. Both must allow the action. If they disagree, the more restrictive one wins. Understanding that rule removes most "I can see the folder but cannot save" tickets.

### Key ideas
- **Share permissions** (Read, Change, Full Control) apply only to network access, and only at the top of the share. They work on any file system.
- **NTFS permissions** (Read, Modify, Full control and the others from Module 13) apply to every access, network or local, down to each file.
- The effective access over the network is the **intersection** of the two. Share **Change** plus NTFS **Read** gives Read. Share **Read** plus NTFS **Modify** also gives Read.
- Within one list, a user's rights add together across their groups, and a **Deny** beats an **Allow**. The two lists are then combined as above.
- The common pattern is to keep the share permission broad enough for the people who need the share, then do the fine-grained control with NTFS. This leaves one detailed place to manage. In this module's project, the share gives the Marketing group **Change** and NTFS gives the same group **Modify**.
- Use **groups**, not individual users, on both lists. Adding a person to the Marketing group should be all it takes to give them access.
- Share permissions are checked first. A user who fails the share check never gets as far as the NTFS check.

### In practice
- Set the NTFS permission with `icacls`. `(OI)(CI)` makes the permission apply to files and subfolders, and `M` means Modify:
  ```powershell
  icacls D:\Shares\Marketing /grant "CONTOSO\Marketing:(OI)(CI)M"
  icacls D:\Shares\Marketing
  ```
- Change the share permission later without recreating the share:
  ```powershell
  Grant-SmbShareAccess -Name Marketing -AccountName "CONTOSO\Marketing" -AccessRight Change -Force
  Revoke-SmbShareAccess -Name Marketing -AccountName "Everyone" -Force
  ```
- To find out why a user cannot save, work from both ends. Check `Get-SmbShareAccess -Name Marketing` for the share and `icacls` (or the **Security** tab) for NTFS. The folder's **Advanced Security Settings**, **Effective Access** tab shows what NTFS gives a chosen user or group, but it does not include the share permissions.
- Remember that group changes only take effect at the next sign-in. If you add someone to Marketing and they still get "Access denied", have them sign out and in again.

### Common mistakes
- Granting Full Control on the share and forgetting NTFS, or the other way round, then testing as an administrator, who can do everything.
- Fixing a problem by adding `Everyone` with Full Control to both lists.
- Setting a user directly on the folder instead of through a group.
- Forgetting that `Grant-SmbShareAccess` and `Revoke-SmbShareAccess` change only the share list, not NTFS.

### Key terms
- **Share permissions**: Read, Change and Full Control, applied to network access.
- **NTFS permissions**: the permissions stored on files and folders themselves.
- **Effective access**: what a user really gets after every list and group is combined.
- **Intersection**: the rule that the stricter of the share and NTFS results applies.

## Lesson 3: Map network drives

Typing `\\HQ-FS01\Marketing` every day is tiresome. A **mapped drive** gives a share a drive letter, such as `M:`, so it appears in File Explorer under **This PC**. Mapping does not change what the user can do. It is only a shortcut to the share, with the same permissions.

### Key ideas
- A mapped drive belongs to **one user's session**. Another user on the same computer does not see it.
- A mapping is **persistent** when it is restored at every sign-in, and temporary when it disappears at sign-out.
- Choose letters by company standard. A common approach is to keep `A` to `E` away from network use, give departments a fixed letter (Marketing is `M:`), and use the same letter for the same share on every PC. Helpdesk instructions and scripts then work everywhere.
- The mapping needs a working connection to the server and a name that resolves. If DNS is broken, a mapped drive shows a red cross.
- Windows tries the user's current sign-in first. If that account has no access, it asks for credentials. Do not save an administrator's password in a mapping on a user's PC.
- In a domain, do not map drives by hand on each PC. Use **Group Policy Preferences** (**User Configuration**, **Preferences**, **Windows Settings**, **Drive Maps**) and target the Marketing group, so the drive follows the user to any computer. Module 26 covers Group Policy.

### In practice
- Map a drive in File Explorer: right-click **This PC**, choose **Map network drive**, pick the letter, type the path, and tick **Reconnect at sign-in**.
- Map it with PowerShell or the older `net use`:
  ```powershell
  New-SmbMapping -LocalPath M: -RemotePath \\HQ-FS01\Marketing -Persistent $true
  ```
  ```cmd
  net use M: \\HQ-FS01\Marketing /persistent:yes
  ```
- List and remove mappings:
  ```powershell
  Get-SmbMapping
  Remove-SmbMapping -LocalPath M: -Force
  ```
- A drive map is a good first test of a new share. If it fails, the error code helps. "System error 53" means the network path was not found (name or connectivity). "System error 5" means access was denied (permissions).

### Common mistakes
- Mapping to an IP address instead of a name, then failing when the server's address changes. Use a name or a DFS path.
- Running a mapping command in an elevated PowerShell window and expecting the user to see it. An elevated session and a normal one keep separate drive lists.
- Giving different people different letters for the same share, so support instructions never match.
- Mapping with a saved administrator login "to make it work".

### Key terms
- **Mapped drive**: a drive letter attached to a network share.
- **Persistent mapping**: a mapping restored automatically at sign-in.
- **Drive Maps preference**: a Group Policy Preferences setting that maps drives for users or groups.
- **`net use`**: the command-line tool for connecting and disconnecting network resources.

## Lesson 4: Print Management

A **print server** holds the printer queues and drivers for an office, so people send jobs to one named printer rather than to a machine under a desk. **Print Management** is the Windows console for running those printers from one place. Printers come with a few words you need to keep apart: the **physical device**, the **port** that reaches it, the **driver** that talks to it and the **queue** that holds waiting jobs.

### Key ideas
- A print server needs the **Print and Document Services** role, with the **Print Server** role service. Windows client machines can also share a printer, but a server is better for an office.
- Printers are usually reached over the network through a **TCP/IP port**, which is the printer's own IP address. Give each network printer a fixed address, or a DHCP reservation, so the port does not break.
- A **driver** converts a document into something the printer understands. Use the manufacturer's driver for the model, and the 64-bit one on a 64-bit server. Print drivers are code that runs in a privileged context, so install them only from the vendor.
- **Print Management** (`printmanagement.msc`) shows **Print Servers**, **Printers**, **Drivers**, **Ports**, **Forms** and **Custom Filters**. The filter *Printers Not Ready* shows queues with errors at a glance.
- Printer permissions are **Print**, **Manage this printer** and **Manage documents**. By default, `Everyone` can print, and only administrators manage the printer. Give a small group of staff **Manage documents** so they can clear a stuck job without asking IT.
- The service that runs it all is **Print Spooler**. It must be running on the server and on the clients that print.

### In practice
- Install the role and open the console:
  ```powershell
  Install-WindowsFeature -Name Print-Server -IncludeManagementTools
  printmanagement.msc
  ```
- Add the port and the printer from PowerShell. The driver name must match one already installed on the server, which you can list with `Get-PrinterDriver`:
  ```powershell
  Add-PrinterPort -Name "IP_10.20.30.31" -PrinterHostAddress "10.20.30.31"
  Get-PrinterDriver
  Add-Printer -Name "MKT-PRN01" -DriverName "<driver name from the list>" -PortName "IP_10.20.30.31"
  ```
- Clear a stuck queue, a very common fix. Stop the spooler, delete the files in the spool folder, then start it again:
  ```powershell
  Stop-Service -Name Spooler
  Remove-Item -Path "$env:SystemRoot\System32\spool\PRINTERS\*" -Force
  Start-Service -Name Spooler
  ```
  Or remove one job without touching the others: `Get-PrintJob -PrinterName MKT-PRN01` then `Remove-PrintJob`.
- Look at queues in one line: `Get-Printer | Select-Object Name, PrinterStatus, Shared`.

### Common mistakes
- Using a DHCP address for the printer without a reservation. When the address changes, the port points at nothing and the queue shows an error.
- Installing a generic driver "that seems to work", then wondering why the paper tray or duplex setting is missing.
- Putting the Print Spooler on a domain controller. The spooler is a frequent security target and an unnecessary risk there. Run it on a dedicated or file server only.
- Deleting the spool files without stopping the spooler first. The files are in use and the delete fails or leaves the queue in a bad state.

### Key terms
- **Print server**: a server that hosts shared printers, drivers and queues.
- **Print queue**: the list of jobs waiting for a printer.
- **Print driver**: the software that translates documents into a printer's language.
- **Print Spooler**: the Windows service that stores jobs and sends them to printers.

## Lesson 5: Share and deploy printers

A printer on the server is useless until people can use it. **Sharing** gives the queue a network name, such as `\\HQ-FS01\MKT-PRN01`. **Deploying** installs that shared printer on the right computers automatically, so nobody has to find it themselves. In a domain you deploy with Group Policy.

### Key ideas
- A shared printer has a **share name**. The **List in the directory** option also publishes it to Active Directory so users can search for it.
- A client connects to a shared printer by its UNC path and downloads the driver from the server. Since Microsoft's 2021 changes for the PrintNightmare vulnerability, a standard user may not be allowed to install a driver by default. Settings on the clients and the server (under **Point and Print Restrictions**) control this, so test with a normal account before you announce a printer.
- Deploying with Group Policy has two scopes. **Per-user connection** adds the printer for each user who signs in on any PC in the policy's scope. **Per-machine connection** adds it to a computer for everyone who uses it. Use per-machine for printers tied to a room, and per-user for printers tied to a team.
- Link the policy to the **organizational unit** that holds the target users or computers, and use security groups to narrow it further.
- A default printer is separate from the connection. It is chosen by the user or by a more detailed Group Policy Preferences setting.
- Keep names meaningful (`MKT-PRN01` and a location such as "2nd floor, Marketing") so people choose the right one.

### In practice
- Share the printer from PowerShell. The `Add-Printer` step in Lesson 4 can include the sharing options, or you can change an existing printer:
  ```powershell
  Set-Printer -Name "MKT-PRN01" -Shared $true -ShareName "MKT-PRN01" -Published $true -Location "2nd floor, Marketing"
  ```
- Connect a PC to the shared printer by hand, for a test:
  ```powershell
  Add-Printer -ConnectionName "\\HQ-FS01\MKT-PRN01"
  ```
- Deploy with Group Policy: in **Print Management**, right-click the printer, choose **Deploy with Group Policy**, browse to a policy, tick **the users that this GPO applies to (per user)** or **the computers that this GPO applies to (per machine)**, and choose **Add**. Windows stores the connection in the policy and a client-side tool applies it at sign-in or startup.
- Check the result on a client after signing out and in, or running `gpupdate /force`:
  ```powershell
  Get-Printer | Select-Object Name, ComputerName, PrinterStatus
  ```
- Print a test page, then confirm the Marketing group can print and that other users cannot manage the queue.

### Common mistakes
- Deploying to the wrong scope. A per-user policy linked to a computer OU never applies, and the opposite is just as quiet.
- Testing only as an administrator, who can install drivers, then finding that every real user is blocked.
- Sharing the printer under a different name from the one in the policy.
- Removing a deployed printer from each PC by hand. Remove it from the policy instead, so it stays removed.

### Key terms
- **Shared printer**: a queue with a network name, reached as `\\server\share`.
- **Deploy with Group Policy**: a Print Management feature that adds a printer connection to a policy.
- **Per-user and per-machine connection**: whether the printer follows the user or stays on the computer.
- **Point and Print**: the way a client downloads a printer's driver from a print server.
