# Module 32: Print Server Administration

Module 18 showed how to add one printer and share it. This module is about running printing for a whole office: one **print server** that holds every shared printer and its driver, with the right people allowed to use each one, and printers that appear on user PCs without anyone installing them by hand. The same server also needs watching, because the Print Spooler is a service that breaks often and has a history of serious security flaws.

## Lesson 1: Install a print server

A print server is a Windows Server that hosts shared printers. Users connect to `\\server\printername` instead of setting up each device on their own PC. The server holds the driver and the queue, so a fix or a change is made once.

### Key ideas
- The server role is **Print and Document Services**. Its role service, **Print Server**, is the part that hosts shared printers (`Print-Server`). It also installs the **Print Management** console.
- A printer on the server is made of three parts: a **port** (how the server reaches the device), a **driver** (software that turns a document into something the printer understands) and a **queue** (the printer object itself, which holds the waiting jobs).
- Use a **Standard TCP/IP port** that points at the printer's IP address. Give each printer a fixed address, or a DHCP reservation (module 30), so the port never breaks when a lease changes.
- Use a naming scheme that is easy to read and does not depend on the person who set it up. Names such as `OFFICE-PRN01`, `MKT-PRN01` and `SHIP-PRN01` say which department the printer belongs to.
- One print server can manage others. In Print Management you can add remote servers and see all of their printers in one place.
- Do not put the Print Server role on a domain controller. A domain controller should run as few services as possible, and the Print Spooler is a known target.
- Printing is one of the few server roles where the server is not in the middle of the data. The printer is the real device: a print server only queues jobs and passes them on. If the server is down, shared printers are unavailable, but the physical printers still work.

### In practice
- Install the role service and the management console:

```powershell
Install-WindowsFeature -Name Print-Server -IncludeManagementTools
```

- Open the console with `printmanagement.msc`, or **Server Manager > Tools > Print Management**. To manage another server, right-click **Print Servers** > **Add/Remove Servers**.
- Create the port and the printer in PowerShell. Check the exact driver name with `Get-PrinterDriver` first (the next lesson covers drivers):

```powershell
Add-PrinterPort -Name "IP_10.20.30.31" -PrinterHostAddress "10.20.30.31"
Add-Printer -Name "OFFICE-PRN01" -DriverName "<driver name>" -PortName "IP_10.20.30.31" -Shared -ShareName "OFFICE-PRN01" -Location "Ground floor"
```

- Check that the result is what you expect:

```powershell
Get-Printer | Format-Table Name, DriverName, PortName, Shared, ShareName
```

- Print a test page from the printer's properties, then connect from a workstation to `\\HQ-APP01\OFFICE-PRN01` and print one there. A test that only works on the server proves very little.

### Common mistakes
- Installing the role on a domain controller, or on a server that does not need it.
- Using a printer's DHCP address in the port, so printing stops after the next lease change.
- Naming printers after a person or a model (`Jims-Printer`, `HP-Laser`) rather than a place or department.
- Testing only on the server, then finding that clients cannot connect.

### Key terms
- **Print server**: a server that hosts shared printers and their queues.
- **Print and Document Services**: the server role; **Print Server** is its role service.
- **Print Management**: the console for managing printers, drivers, ports and servers.
- **Port**: the address the server uses to reach a printer, usually TCP/IP.
- **Queue**: the printer object on the server that holds waiting jobs.

## Lesson 2: Printer drivers

The driver is the most common reason printers behave badly. A wrong or missing driver gives garbled pages, lost features such as duplex printing or paper trays, or a printer that clients cannot connect to at all. On a print server, the server stores the driver and hands it to each client when the client connects.

### Key ideas
- A **driver** is written for one printer model (or family) and one processor architecture. A 64-bit server and 64-bit clients need 64-bit drivers. Use the **maker's driver** for the exact model.
- Windows has two driver types. **Type 3** drivers are older and run in the print spooler's process. **Type 4** drivers (the v4 model) are newer and designed to work with a class driver that is built into Windows. Check what the maker supplies; both can work on a modern server.
- A **class driver** (for example the Microsoft IPP Class Driver) works with many printers but may not expose every feature of a specific device.
- Drivers first go into the server's **driver store**, then a printer is created with a chosen driver. Print Management shows them under **Drivers**.
- When a user connects to a shared printer, the client downloads the driver from the server. This is why the server's drivers must be current and tested.
- Since the PrintNightmare vulnerability (2021), Windows by default lets only **administrators** install printer drivers. A standard user connecting to a printer on a server may now be blocked, or asked for credentials, unless the driver is already on the PC or **Point and Print** is set up to allow it (see lesson 5).
- Update a driver in one place, on the server, and test it with a few users before the rest. A bad driver deployed to everyone can stop printing office-wide.

### In practice
- Put the vendor's driver package into the driver store, then register it as a printer driver. The `.inf` file is in the unpacked driver folder:

```powershell
pnputil /add-driver "C:\Drivers\Printer\driver.inf" /install
Add-PrinterDriver -Name "<driver name from the inf file>"
```

- See the installed drivers and which printers use each:

```powershell
Get-PrinterDriver | Format-Table Name, PrinterEnvironment, MajorVersion
Get-Printer | Group-Object DriverName
```

- In Print Management, open **Drivers**. Right-click a driver to see which printers use it or to remove it. Windows will not let you remove a driver that is in use.
- Move a printer to a different driver with `Set-Printer -Name "MKT-PRN01" -DriverName "<new driver name>"`, then print from a client to confirm.

### Common mistakes
- Using a generic or wrong-model driver because it was the first one that printed. Duplex, stapling and trays often fail later.
- Installing a 32-bit driver where 64-bit clients will use the printer.
- Updating a driver on production first, instead of testing it on one printer and one PC.
- Downloading drivers from third-party driver sites. Use the manufacturer's site only.

### Key terms
- **Driver**: software that lets Windows control a particular printer model.
- **Driver store**: the protected folder where Windows keeps installed driver packages.
- **Type 3 and type 4 driver**: the older and newer printer driver models.
- **Class driver**: a driver built into Windows that works with many printers.
- **Point and Print**: the way a client downloads a driver from a print server on connecting.

## Lesson 3: Queues and the spooler

When a user prints, the document is not sent straight to the printer. The **Print Spooler** service saves it to disk as a job in the printer's queue, then sends it to the device when it is ready. One damaged job at the front of a queue blocks everything behind it, which is why most print calls come down to the queue or the spooler.

### Key ideas
- Spool files are stored in `C:\Windows\System32\spool\PRINTERS`. Each job is a pair of files, with the extensions `.SPL` (the data) and `.SHD` (information about the job).
- The Print Spooler service is named `Spooler`. Its startup type should be **Automatic** on a print server. If it stops, no one can print.
- A job has a status such as **Printing**, **Error**, **Paused** or **Offline**. An **Error** or **Printing** job that does not move is usually the stuck one.
- You can pause a printer (stops the queue without losing jobs), cancel one job, or cancel all of them.
- The spooler can be told what to do if it crashes. In the service's properties, the **Recovery** tab sets the action for the first, second and later failures. For a print server, set each to **Restart the Service**.
- A printer shown as **Offline** is often a network problem: wrong IP address in the port, the printer powered off, or a firewall blocking the connection. Test the printer's address with `Test-NetConnection 10.20.30.31 -Port 9100`. Port 9100 is the common raw printing port, but check the printer's own documentation.
- The **PrintService** logs in Event Viewer record errors from printing (**Applications and Services Logs > Microsoft > Windows > PrintService > Admin**). The **Operational** log is off by default and records each job when enabled.

### In practice
- Look at the queue and cancel one job, which is the first thing to try:

```powershell
Get-PrintJob -PrinterName "MKT-PRN01"
Remove-PrintJob -PrinterName "MKT-PRN01" -ID 4
```

- If the queue will not clear, stop the spooler, delete the spooled files, then start it again. Tell users first, because jobs still waiting may be lost:

```powershell
Stop-Service Spooler
Remove-Item "C:\Windows\System32\spool\PRINTERS\*" -Force
Start-Service Spooler
```

- Set the recovery actions so a crash does not leave the office without printing. This restarts the service after 60 seconds, on the first, second and later failures:

```powershell
sc.exe failure Spooler reset= 86400 actions= restart/60000/restart/60000/restart/60000
```

- Confirm it with `sc.exe qfailure Spooler`, or open `services.msc`, then **Print Spooler > Properties > Recovery**.
- Pause a printer while the paper is being changed, or while a driver is updated: `Suspend-PrintJob` handles one job, and a printer can be paused from its right-click menu in Print Management.

### Common mistakes
- Restarting the spooler in the middle of the day without warning, and losing other people's jobs.
- Deleting files from the spool folder while the service is still running. Stop it first.
- Resending a job over and over when the real problem is that the printer is offline.
- Never checking recovery settings, and then discovering after a crash that the service stayed stopped.

### Key terms
- **Print Spooler**: the Windows service that stores print jobs and sends them to printers.
- **Spool file**: the saved copy of a job in the spool folder.
- **Queue**: the list of jobs waiting for a printer.
- **Recovery action**: what Windows does when a service stops unexpectedly.
- **Raw port 9100**: the TCP port many network printers listen on for print data.

## Lesson 4: Printer permissions

By default, everyone can print to a shared printer. That is fine for a general office printer, and wrong for a printer that holds cheques, payslips or a department's own supplies. Printer permissions decide who can print, and who can manage the printer and its jobs.

### Key ideas
- A printer has three main permissions:
  - **Print**: send documents to the printer and manage your own jobs.
  - **Manage this printer**: change settings, pause the printer, share it and change permissions.
  - **Manage documents**: pause, resume, restart and cancel other people's jobs.
- By default, the group **Everyone** has Print, **Administrators** can manage everything, and the person who sent a job can manage that job (through **Creator Owner**).
- To restrict a printer, **remove Everyone** and add a group with **Print**. Adding a group without removing Everyone changes nothing, because Everyone still allows printing.
- Use groups, not individual users, as with files (module 12). A group named `Shipping-Print` for a printer called `SHIP-PRN01` makes it obvious what the group is for.
- Give **Manage documents** to a small help desk group, so staff can clear stuck jobs without being administrators on the server.
- A **Deny** entry overrides an Allow, as with NTFS (module 13). Use Deny rarely.
- Changing the permissions does not stop users who have already queued jobs from finishing them. Jobs already in the queue before the change may still print.

### In practice
- Open Print Management, right-click the printer > **Properties > Security**. Remove **Everyone**, add the group and tick **Print**. Add the help desk group with **Manage documents**.
- Check the result, on the server and then from a user's PC, signed in as someone who is **in** the group and someone who is **not**:

```powershell
(Get-Printer -Name "SHIP-PRN01" -Full).PermissionSDDL
```

- That string is hard to read, so use the Security tab for review. In an emergency it can be set in PowerShell with `Set-Printer -Name "SHIP-PRN01" -PermissionSDDL "<sddl>"`, so copy a known-good string from a printer that is already correct.
- Test from a workstation as a user outside the group: connecting to the printer should fail or the print job should be refused with an access error. Then test again as a member of the group, and confirm the job prints.
- Write down who is allowed to print where in the printer's **Comments** field, or in your documentation, so the next administrator knows the intent.

### Common mistakes
- Adding a department group but leaving **Everyone** with Print.
- Giving **Manage this printer** to ordinary users so they can "fix" problems.
- Setting permissions on the shared printer and not testing with a real user. Members of a new group have to sign out and back in before their group membership is picked up.
- Forgetting that Administrators and the print operators on the server can always print and manage.

### Key terms
- **Print**: the permission to send documents to a printer.
- **Manage this printer**: the permission to change a printer's settings and permissions.
- **Manage documents**: the permission to control other users' print jobs.
- **Creator Owner**: a special identity that stands for the user who sent a job.
- **SDDL**: a text format for a security descriptor. Print Management's Security tab is easier to read.

## Lesson 5: Deploy printers by policy

The goal is that a user signs in and their printers are already there. Installing printers by hand on each PC does not scale, and half the installs end up wrong. Group Policy can add printer connections for you, based on the user or the computer.

{{visual:printer-gpo-deploy}}

### Key ideas
- Print Management can **deploy a printer with Group Policy**. It writes a **printer connection** into a GPO, and clients connect to `\\server\printer` when the policy applies.
- Choose between two targets. **Per user** connects the printer for whoever signs in, wherever they are. **Per computer** connects it for every user of that PC, which suits a shared room or a reception desk.
- A policy applies to the users or computers in the **OUs** the GPO is linked to (module 28). So to give each department its own printer, link a GPO to each department OU, or use one GPO with **security filtering**.
- Deployed printers show up under **Policies > Windows Settings > Deployed Printers** in the GPO. A small client component, `PushPrinterConnections.exe`, adds them when the policy runs. It is installed on current Windows clients and runs at sign-in (per user) or at start-up (per computer).
- If the policy no longer applies, the printer connection is **removed** again. That is the benefit over manual setup.
- **Group Policy preferences** (**Preferences > Control Panel Settings > Printers**) can also add printers, with **item-level targeting** to choose by group, OU or location, and **Replace** to fix a broken connection. Module 28 used a preference to add a printer.
- If clients cannot download a driver, the cause is often the **Point and Print Restrictions** policy. The GPO setting **Package Point and Print - Approved servers** lets you name your print server so that standard users may connect to printers on it without administrator rights.
- Policies take time. A computer applies Group Policy when it starts, and every 90 to 120 minutes after that, with a random offset.

### In practice
- In Print Management, right-click a printer > **Deploy with Group Policy**. Browse for the GPO, choose per user, per computer or both, and click **Add**.
- Link the GPO to the right OU in the Group Policy Management console. Check **Security Filtering** and **Scope** to be sure it reaches the people you mean.
- On a test PC, sign in as a user from that department and update policy:

```powershell
gpupdate /force
gpresult /r
Get-Printer | Format-Table Name, ComputerName, Shared
```

- `gpresult /r` should list the GPO as applied. If the printer connection does not appear, sign out and in again, then check the **Deployed Printers** node, the OU link, and the PC's access to `\\HQ-APP01`.
- Move a printer to a new server with the **Print Management Migration** tool. Export first, then import on the new server, and update the deployed connections:

```powershell
printbrm.exe -b -s \\HQ-APP01 -f C:\Backup\printers.printerExport
printbrm.exe -r -s \\HQ-APP02 -f C:\Backup\printers.printerExport
```

### Common mistakes
- Deploying a printer per user in a shared computer room, so one person's printer follows another to the wrong location. Use per computer for shared PCs.
- Linking the GPO to the wrong OU, or to the domain, so everyone gets every printer.
- Leaving the old manual printer on the PC, so users now have two entries and pick the wrong one.
- Opening up Point and Print for **all** servers just to make a connection work. Name your own print server only.
- Expecting the printer to appear the moment the policy is saved. Test with `gpupdate` and a fresh sign-in.

### Key terms
- **Deploy with Group Policy**: adding a printer connection to a GPO so clients connect on their own.
- **Per-user and per-computer connection**: whether the printer follows the user or stays on the PC.
- **Deployed Printers**: the GPO node that stores these connections.
- **Item-level targeting**: a Group Policy preferences filter that limits an item to chosen users, computers or groups.
- **Point and Print Restrictions**: the policy that controls where client PCs may download printer drivers from.
