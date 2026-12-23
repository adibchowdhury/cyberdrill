# Module 32: Print Server Administration

Module 18 showed how to add one printer and share it. This module is about running printing for a whole office: one **print server** that holds every shared printer and its driver, with the right people allowed to use each one, and printers that appear on user PCs without anyone installing them by hand. The same server also needs watching, because the Print Spooler is a service that breaks often and has a history of serious security flaws.

## Lesson 1: Install a print server

Picture an office of sixty people and five network printers. Without a print server, each person's PC has its own copy of each printer: its own driver, its own settings, its own address for the device. When the accounts printer is replaced and gets a new IP address, sixty PCs need fixing. A print server removes that work. It is a Windows Server that hosts the printers once, and users connect to `\\server\printername` instead of setting up each device themselves. After this lesson you will be able to install the role, explain the parts of a printer on the server, and create and test a shared printer.

### What a print server does and does not do

A print server sits between users and printers. A user prints to the server's shared printer; the server keeps the job, then passes it to the physical device when the device is ready. The server therefore holds three things that would otherwise be repeated on every PC: the **driver** (the software that knows how to talk to that printer model), the **queue** (the list of waiting jobs) and the settings, such as default paper size or duplex. Change one of them on the server and every user gets the change.

It is worth being clear about what the server does not do. The printer is still a real device with its own network connection. If the print server is switched off, shared printers become unavailable, but the physical printers keep working, and anyone who adds one directly by its IP address can still print. The server adds central control, not a new single point that the printer itself depends on. That is also why a print server is not a heavy workload: it queues and forwards, so a modest server can handle a large office.

### The three parts of a printer on the server

When you create a shared printer, you are really creating three linked objects, and most printing problems are a fault in one of them.

The **port** is how the server reaches the device. For a network printer this is normally a **Standard TCP/IP port**, which is just a name for "send data to this IP address on this TCP port". The usual raw printing port is 9100, though the printer's own documentation is the authority. The **driver** turns a document into the language the printer understands, such as PCL or PostScript. The **queue**, which Windows simply calls the printer, is the object users see and connect to. It joins a driver to a port and holds the waiting jobs.

Our example office has three printers: `OFFICE-PRN01` on the ground floor at `10.20.30.31`, `MKT-PRN01` for marketing and `SHIP-PRN01` for the shipping desk. Each gets its own port, and all three can share one driver if they are the same model. The port name `IP_10.20.30.31` is a good habit, because it tells the next administrator what the port points to.

The port holds an IP address, so that address must not change. Give each printer a fixed address, or a DHCP reservation (module 30) that always hands it the same one. If the printer takes whatever lease is free, one day it will move, the port will point at nothing, and the printer will show as offline even though nothing on the server changed.

### Installing the role

The server role is **Print and Document Services**. Its role service **Print Server** is the part that hosts shared printers, and installing it also adds the **Print Management** console. You install it like any other role, from Server Manager's Add Roles and Features wizard or from PowerShell. Choose the server carefully. Do not put the Print Server role on a domain controller. A domain controller should run as few extra services as possible, and the Print Spooler has been the target of serious attacks, so a flaw in it would put your whole domain at risk. A member server dedicated to file and print work, such as `HQ-APP01` in our example, is the right home.

Naming matters more than it seems. Names such as `OFFICE-PRN01`, `MKT-PRN01` and `SHIP-PRN01` tell any administrator, at three in the morning, which department the printer belongs to. Names like `Jims-Printer` or `HP-Laser` stop being true the day Jim moves or a second HP arrives.

### Creating and testing a shared printer

The order is always the same: install the driver (lesson 2), create the port, create the printer with that driver and port, share it, then test it from a client. Testing from the server alone proves very little, because the server already has the driver and full rights. Connect from an ordinary workstation to `\\HQ-APP01\OFFICE-PRN01` and print a page there. If that works, the driver download, the share and the permissions all work.

One server can also manage others. In Print Management you can add remote print servers, and then see and change all of their printers from a single console. That is useful as soon as a second site or a second server appears.

### In practice

- Install the role service and the management console:

```powershell
Install-WindowsFeature -Name Print-Server -IncludeManagementTools
```

`-Name Print-Server` is the role service's internal name, and `-IncludeManagementTools` adds Print Management. Windows lists what it installed and whether a restart is needed; the role normally does not need one.

- Open the console with `printmanagement.msc`, or **Server Manager > Tools > Print Management**. To manage another server, right-click **Print Servers** > **Add/Remove Servers**.
- Create the port and then the printer. Check the exact driver name with `Get-PrinterDriver` first (the next lesson covers drivers):

```powershell
Add-PrinterPort -Name "IP_10.20.30.31" -PrinterHostAddress "10.20.30.31"
Add-Printer -Name "OFFICE-PRN01" -DriverName "<driver name>" -PortName "IP_10.20.30.31" -Shared -ShareName "OFFICE-PRN01" -Location "Ground floor"
```

`Add-PrinterPort` creates the Standard TCP/IP port. `Add-Printer` joins a driver to that port, and `-Shared -ShareName` publishes it as `\\HQ-APP01\OFFICE-PRN01`. `-Location` is free text that users can see when they search for printers.

- Check that the result is what you expect:

```powershell
Get-Printer | Format-Table Name, DriverName, PortName, Shared, ShareName
```

Each row should show your name, the driver you chose, the port you made, and `True` under Shared.

- Print a test page from the printer's properties, then connect from a workstation to `\\HQ-APP01\OFFICE-PRN01` and print one there.

### Common mistakes

- Installing the role on a domain controller, or on a server that does not need it.
- Using a printer's DHCP address in the port, so printing stops after the next lease change.
- Naming printers after a person or a model (`Jims-Printer`, `HP-Laser`) rather than a place or department.
- Testing only on the server, then finding that clients cannot connect.

### Key ideas

- A print server holds each shared printer's driver, queue and settings once, so a change is made in one place.
- A printer on the server is a port, a driver and a queue; most faults are in one of the three.
- The role service is **Print Server** (`Print-Server`), inside Print and Document Services.
- Give every printer a fixed address or a reservation so its port stays correct.
- Keep the role off domain controllers, name printers by place, and always test from a workstation.

### Key terms

- **Print server**: a server that hosts shared printers and their queues.
- **Print and Document Services**: the server role; **Print Server** is its role service.
- **Print Management**: the console for managing printers, drivers, ports and servers.
- **Port**: the address the server uses to reach a printer, usually TCP/IP.
- **Queue**: the printer object on the server that holds waiting jobs.

## Lesson 2: Printer drivers

Of all the things that go wrong with printing, the driver is the most common. A wrong or missing driver gives garbled pages, lost features such as duplex printing or paper trays, or a printer that clients cannot connect to at all. On a print server the driver has a second job: the server stores it and hands a copy to each client when the client connects. This lesson explains what a driver is, which kinds exist, how a driver gets onto the server and then onto clients, and why Windows now restricts who may install them.

### What a driver does

A word processor knows nothing about your printer. It describes a page: text, fonts, images. The driver is the translator. It takes that description and produces data in the form the device understands, and it also tells Windows what the printer can do, such as duplex, stapling, trays and colour. That is why a generic driver may print a plain page but offer no paper tray choices: Windows only knows the features the driver reports.

A driver is written for one printer model, or a family of models, and one processor architecture. A 64-bit server and 64-bit clients need 64-bit drivers. For a business printer, use the maker's driver for the exact model, taken from the maker's own site. Driver download sites run by third parties are a common route for unwanted software.

### Driver types and class drivers

Windows has two driver models. **Type 3** drivers are the older model. Unless a driver's `.inf` file declares support for driver isolation, Windows loads it inside the print spooler's own process, so a faulty one can take the spooler down with it. An administrator can set a driver to run in a separate process from Print Management. **Type 4** drivers are the newer model (also called v4), and Microsoft now recommends its built-in IPP class driver for new printers. Makers still supply both kinds, and both work on a modern server, so the decision is usually "what does the maker offer for this model".

A **class driver** is a driver built into Windows that works with many printers, such as the Microsoft IPP Class Driver, which uses the Internet Printing Protocol that most modern printers support. Class drivers need nothing downloaded and are good for guests and simple needs. The cost is that they may not expose every feature of a specific machine.

### From the driver store to a printer

Installing a driver is two steps. First the driver package, which contains an `.inf` file that describes it, is placed in the server's **driver store**, a protected folder where Windows keeps driver packages. Then the driver is registered so that printers can use it, and it appears in Print Management under **Drivers**. Only then do you create the printer and choose that driver. Keeping these separate means you can load and test a new driver before any printer depends on it.

The driver name that you pass to `Add-Printer` must match exactly the name the package registered, which is why you list installed drivers first and copy the name instead of typing it from memory.

### How clients get the driver

When a user connects to `\\HQ-APP01\MKT-PRN01`, the client asks the server for the driver and installs it. This is called **Point and Print**. The practical effect is that the server's driver is the one everyone runs, so it must be current and tested. It also means a bad driver spreads fast: if you push an update that crashes, every client that connects afterwards gets the crash.

This design became a security problem. In 2021 the **PrintNightmare** vulnerabilities showed that attackers could abuse driver installation in the spooler to run code with high privileges. Microsoft's response changed the default. Since the updates released from August 2021, installing or updating a driver through Point and Print requires administrator rights. Microsoft's guidance on this describes a registry value, `RestrictDriverInstallationToAdministrators`, which enforces the restriction when it is 1 or absent, and overrides the older Point and Print Restrictions policy. A standard user who connects to a shared printer may now be refused or asked for administrator credentials, unless the driver is already on the PC.

The fix is not to switch the protection off. The usual answer is to get the driver onto the PCs by an administrator route, for example by deploying it with a software tool, or by having the connection made by a policy that runs with the right rights (lesson 5).

### Updating drivers safely

A driver change on a print server touches every user of that printer. Update the driver on one test printer, print from one PC, check duplex and trays, and only then move the rest. Keep the previous driver package so you can go back. A bad driver rolled out to everyone can stop printing office-wide. The reason for this care is the way drivers spread. Clients do not check that the server's driver changed for a good reason; they simply download the newest one the next time they connect or print. Testing on one printer first means a mistake costs you one printer, not all of them, and a kept copy of the old package means going back takes minutes.

### In practice

- Put the vendor's driver package into the driver store, then register it as a printer driver. The `.inf` file is in the unpacked driver folder:

```powershell
pnputil /add-driver "C:\Drivers\Printer\driver.inf" /install
Add-PrinterDriver -Name "<driver name from the inf file>"
```

`pnputil` is the built-in tool that adds a package to the driver store. `Add-PrinterDriver` then registers it for printing by name; the name is shown inside the `.inf` file or in the output of the first command.

- See the installed drivers and which printers use each:

```powershell
Get-PrinterDriver | Format-Table Name, PrinterEnvironment, MajorVersion
Get-Printer | Group-Object DriverName
```

`MajorVersion` is 3 for a type 3 driver and 4 for a type 4 driver. The second command groups printers by driver, so you can see what would be affected by a change.

- In Print Management, open **Drivers**. Right-click a driver to see which printers use it or to remove it. Windows will not let you remove a driver that is in use.
- Move a printer to a different driver with `Set-Printer -Name "MKT-PRN01" -DriverName "<new driver name>"`, then print from a client to confirm.

### Common mistakes

- Using a generic or wrong-model driver because it was the first one that printed. Duplex, stapling and trays often fail later.
- Installing a 32-bit driver where 64-bit clients will use the printer.
- Updating a driver on production first, instead of testing it on one printer and one PC.
- Downloading drivers from third-party driver sites. Use the manufacturer's site only.
- Turning off the administrator-only driver restriction to make a connection work.

### Key ideas

- A driver translates documents for one printer model and tells Windows which features it has.
- Type 3 is the older driver model and type 4 the newer. A class driver is built into Windows: simple, but with fewer features.
- Add the package to the driver store, register the driver, then create the printer.
- Clients download the server's driver by Point and Print, so test changes on one printer first.
- Since August 2021, driver installation through Point and Print needs administrator rights by default.

### Key terms

- **Driver**: software that lets Windows control a particular printer model.
- **Driver store**: the protected folder where Windows keeps installed driver packages.
- **Type 3 and type 4 driver**: the older and newer printer driver models.
- **Class driver**: a driver built into Windows that works with many printers.
- **Point and Print**: the way a client downloads a driver from a print server on connecting.

## Lesson 3: Queues and the spooler

When the marketing manager clicks Print, the document does not travel straight to the printer. A Windows service called the **Print Spooler** saves it to disk as a job in the printer's queue, and sends it to the device when the device is ready. That design lets people carry on working while a big job prints, but it also means one damaged job at the front of a queue can hold up everything behind it. Most printing calls come down to a queue or to the spooler itself, so this lesson shows how a job travels, how to read a queue, and how to clear problems without making them worse.

### What happens to a print job

Follow a job from `MKT-PRN01`. The application sends the document to the print system on the user's PC, where the driver prepares it. The data goes across the network to the print server, where the Spooler service writes it into the folder `C:\Windows\System32\spool\PRINTERS`. Each job there is a pair of files: a `.SPL` file holding the data and a `.SHD` file holding information about the job, such as its owner. When the printer is free, the spooler reads the files and sends them to the printer through the port, then deletes them. This is also why a full disk on the server can stop printing: if the drive holding the spool folder has no space left, the spooler has nowhere to put the next job, so keep an eye on free space on the system drive of a busy print server.

A job in the queue has a status. **Printing** means it is being sent. **Paused**, **Error** and **Offline** mean something stopped it. A job in **Error**, or one that has said **Printing** for a long time while nothing comes out, is the usual culprit when the whole queue is stuck.

### Reading a queue and clearing a single job

Always start with the smallest action. Look at the queue, find the job that is not moving, and cancel only that one. In Print Management you open the printer's queue and right-click the job. In PowerShell you list jobs and remove one by its ID. You can also pause a printer, which stops the queue without losing the jobs, useful while paper or toner is replaced, and you can cancel all jobs if the queue is full of junk.

A printer shown as **Offline** is usually a network problem, not a queue problem. The port may hold the wrong IP address, the printer may be powered off, or a firewall may block the connection. Test the address and port from the server, for example with `Test-NetConnection 10.20.30.31 -Port 9100`. Port 9100 is the common raw printing port, but check the printer's own documentation. Sending the same job again and again does not help when the printer cannot be reached. Work from the server outward: can the server reach the printer's address, is the port name pointing at the right address, is the printer on and showing ready on its own display. Only when those three are fine is it worth looking at the queue itself.

### When the queue will not clear

Sometimes cancelling does not work, because the job's files are damaged. Then you stop the spooler, delete the files in the spool folder, and start the spooler again. This removes every waiting job for every printer on the server, so warn users first, and always stop the service before deleting: deleting files while the spooler is running can fail or corrupt its state. Clearing the folder is a last resort, not a first step. If the same job comes back after the restart, the file is not the problem; look instead at the driver the printer uses, because a faulty driver can break every job sent through it, and go back to lesson 2.

### Making the spooler recover by itself

The service is named `Spooler`, and its startup type should be **Automatic** on a print server. Services can fail, and by default Windows may leave a failed service stopped. In the service's properties, the **Recovery** tab says what to do on the first, second and later failures. On a print server set each of them to **Restart the Service**. Then a crash causes a short gap in printing, rather than an office without printing until someone notices. The reason this matters more for printing than for most services is that nobody monitors it. A file server that stops is noticed in minutes by the people using it, but a stopped spooler produces a steady trickle of messages saying "my printer is offline", each blamed on a different device, and it can take a while to see that they share one cause.

### Finding out what went wrong

Windows records print events under **Event Viewer > Applications and Services Logs > Microsoft > Windows > PrintService**. The **Admin** log shows errors, such as a driver that failed to load. The **Operational** log records each job and is switched off by default; enable it when you need to see who printed what and when, and switch it off again when you are done, because it grows. A practical habit is to open the Admin log first whenever a driver or a new printer misbehaves. It names the driver and the error, which is often enough to find the cause without guessing, and it is far quicker than reinstalling things in the hope that one of them helps.

### In practice

- Look at the queue and cancel one job, which is the first thing to try:

```powershell
Get-PrintJob -PrinterName "MKT-PRN01"
Remove-PrintJob -PrinterName "MKT-PRN01" -ID 4
```

The first command lists jobs with their ID, owner and status. The second removes only job 4.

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

`reset= 86400` clears the failure count after one day (the value is in seconds), and each `restart/60000` means restart after 60,000 milliseconds. The space after each `=` is required by `sc.exe`. I could not open the page for this command in this run, so verify the syntax on a test server first.

- Confirm it with `sc.exe qfailure Spooler`, or open `services.msc`, then **Print Spooler > Properties > Recovery**.
- Pause a printer while the paper is being changed, or while a driver is updated, from its right-click menu in Print Management.

### Common mistakes

- Restarting the spooler in the middle of the day without warning, and losing other people's jobs.
- Deleting files from the spool folder while the service is still running. Stop it first.
- Resending a job over and over when the real problem is that the printer is offline.
- Never checking recovery settings, and then discovering after a crash that the service stayed stopped.

### Key ideas

- The spooler saves each job as `.SPL` and `.SHD` files, then sends it to the printer.
- One bad job at the front blocks the queue; cancel just that job first.
- Offline usually means a port, power or firewall problem, so test the address.
- Clearing the spool folder removes every waiting job, so stop the service first and warn users.
- Set the Spooler's recovery actions to restart, and use the PrintService logs to investigate.

### Key terms

- **Print Spooler**: the Windows service that stores print jobs and sends them to printers.
- **Spool file**: the saved copy of a job in the spool folder.
- **Queue**: the list of jobs waiting for a printer.
- **Recovery action**: what Windows does when a service stops unexpectedly.
- **Raw port 9100**: the TCP port many network printers listen on for print data.

## Lesson 4: Printer permissions

Left alone, everyone in the company can print to a shared printer. That is right for the general office printer and wrong for the shipping desk's printer, which prints labels and customs forms, or for a printer that holds cheques. Printer permissions decide who may print and who may manage the printer and other people's jobs. This lesson explains the three permissions, how they combine, and how to restrict `SHIP-PRN01` to the Shipping team and prove that it works.

### The three printer permissions

A printer has three main permissions. **Print** lets a person send documents to the printer and manage their own jobs. **Manage this printer** lets them change its settings, pause it, share it and change its permissions. **Manage documents** lets them pause, resume, restart and cancel other people's jobs.

The defaults reflect common use. The group **Everyone** has Print, **Administrators** can manage everything, and a special identity called **Creator Owner** gives the person who sent a job control of that job. This is why anyone can cancel their own job but not someone else's. Think of it as three rings. Print is the inner ring that every user needs. Manage documents is a middle ring for the few people who help with stuck jobs. Manage this printer is the outer ring for the people who run the printers, because it includes the power to change the other two. Keeping each ring small is the whole of printer security.

### Restricting a printer to a group

The common mistake is to add a group and believe the printer is now restricted. Permissions are cumulative: if Everyone still has Print, then every user is still allowed, whatever other groups you add. To restrict a printer you do two things: remove **Everyone**, and add the group that should print with **Print**. For `SHIP-PRN01` that group might be `Shipping-Print`. Following the habit from module 12, assign permissions to groups, never to individual people, and name the group after what it is for. When a new person joins shipping, you add them to the group and nothing on the printer changes.

A **Deny** entry overrides an Allow, as with NTFS permissions (module 13). It exists, but use it rarely. If you need to keep someone out, it is almost always cleaner to leave them out of the allowed group. The danger of Deny is that a person in two groups, one allowed and one denied, ends up with no access, and the cause is hard to see because the allowed group looks correct.

### Delegating the day-to-day work

Clearing a stuck job is the most common printer task, and it should not need a server administrator. Create a small help desk group and give it **Manage documents** on the printers. Staff can then cancel and restart jobs without being able to change settings or permissions, and without any rights to the server itself. This is much better than the habit of making the help desk local administrators on the print server. An administrator can do far more than clear a job, and every extra administrator is another account an attacker can use. The narrower permission does the job and nothing else. Keep **Manage this printer** for the few people who run printing. If you want to know who actually holds each right, open the Security tab and check each entry: the list should be short enough to read in a few seconds. A long list is a sign that permissions were added to fix a problem and never taken away.

### What a change does not do

Changing permissions affects who can send new jobs. Jobs already queued before the change may still print, so do not assume the printer went quiet the instant you saved. Also, group membership is read when a user signs in, so someone added to `Shipping-Print` has to sign out and back in before the printer accepts them. Members of Administrators, and the server's print operators, can always print and manage; restricting a printer keeps ordinary users out, not the people who run the server. For the shipping example this is acceptable, because the point is to stop the sales team from printing customs forms by accident, not to defend against the server's own administrators.

### Checking that it works

The security tab shows the intended result, but only a test proves it. Try as a user who is in the group and as one who is not. The user outside should be refused when connecting or printing; the user inside should print normally. Write who may print where in the printer's **Comments** field or in your documentation, so the next administrator understands the intent rather than guessing. Auditing helps too: the printer's Security tab has an Advanced option for auditing, and Windows can then record who printed to a sensitive printer. That is worth switching on for a printer that handles cheques or payslips, because it answers "who printed this?" after the fact, which permissions alone cannot do.

### In practice

- Open Print Management, right-click the printer > **Properties > Security**. Remove **Everyone**, add `Shipping-Print` and tick **Print**. Add the help desk group with **Manage documents**.
- Review the result. This shows the printer's permissions as an SDDL string:

```powershell
(Get-Printer -Name "SHIP-PRN01" -Full).PermissionSDDL
```

SDDL is the compact text format Windows uses to store a security descriptor. It is hard to read, so use the Security tab for review. In an emergency it can be set in PowerShell with `Set-Printer -Name "SHIP-PRN01" -PermissionSDDL "<sddl>"`, so copy a known-good string from a printer that is already correct.

- Test from a workstation as a user outside the group: connecting to the printer should fail, or the job should be refused with an access error. Then test again as a member of the group, and confirm the job prints.

### Common mistakes

- Adding a department group but leaving **Everyone** with Print.
- Giving **Manage this printer** to ordinary users so they can "fix" problems.
- Setting permissions and not testing with a real user. Members of a new group have to sign out and back in before their membership is picked up.
- Forgetting that Administrators and the print operators on the server can always print and manage.

### Key ideas

- The three permissions are Print, Manage this printer and Manage documents.
- Permissions add up, so restrict a printer by removing Everyone, then adding the group.
- Use groups named for their purpose, and a help desk group with Manage documents.
- Deny overrides Allow; use it rarely.
- Test with one user inside and one outside the group, after a fresh sign-in.

### Key terms

- **Print**: the permission to send documents to a printer.
- **Manage this printer**: the permission to change a printer's settings and permissions.
- **Manage documents**: the permission to control other users' print jobs.
- **Creator Owner**: a special identity that stands for the user who sent a job.
- **SDDL**: a text format for a security descriptor. Print Management's Security tab is easier to read.

## Lesson 5: Deploy printers by policy

The goal is that a user signs in and their printers are already there. Installing printers by hand on each PC does not scale, half the installs end up wrong, and nobody removes the old ones. Group Policy, which you met in module 28, can add printer connections for you, based on the user or the computer. This lesson walks through how, using the example of giving each department its own printer.

{{visual:printer-gpo-deploy}}

### How deployment by Group Policy works

Follow the diagram from left to right. In Print Management, you right-click a printer and choose **Deploy with Group Policy**. This writes a **printer connection**, the path `\\HQ-APP01\MKT-PRN01`, into a Group Policy Object. When a client applies the policy, a small client component, `PushPrinterConnections.exe`, adds the connection. You see these under **Policies > Windows Settings > Deployed Printers** in the GPO. If the policy later stops applying to that user or PC, the connection is removed again, which is the main advantage over manual setup.

### Per user or per computer

You choose how the connection is applied. **Per user** connects the printer for whoever signs in, wherever they sit, so it follows the person. **Per computer** connects it for every user of that PC, which suits a shared room, a reception desk or a kiosk. The two can be combined. A reception PC can get the front-desk printer per computer, so whoever covers the desk finds it, while each person also gets their own department printer per user. When a user moves to another department, you change their group, and at their next sign-in the old printer is removed and the new one appears, with no visit to the PC. Pick on purpose: a per-user printer in a shared room sends one person's documents to another person's desk.

### Who gets which printer

A GPO applies to the users or computers in the OUs it is linked to (module 28). For `MKT-PRN01` to reach only marketing, link a GPO to the marketing OU, or use one GPO with **security filtering** so it applies to a chosen group. Link it to the domain by mistake and everyone receives every printer.

Group Policy preferences are the second way. Under **Preferences > Control Panel Settings > Printers** you can add a printer with **item-level targeting**, which picks users by group, OU or location, and with the **Replace** action, which repairs a broken connection. Preferences give finer control; the Print Management method is quicker for simple cases.

### Why a connection may fail to install

If the policy applies but the printer does not appear or asks for credentials, the usual cause is driver installation, covered in lesson 2. By default, installing a driver through Point and Print needs administrator rights, and a standard user does not have them. Microsoft's documentation describes a policy, **Package Point and Print - Approved servers**, which limits connections to servers you name, and it states that this is only a partial mitigation and is not equivalent to the administrator-only default. The sound approach is to deploy the driver to the PCs by an administrator route, and to name only your own print server wherever an exception is needed. Never open Point and Print to all servers to make one printer work.

### When the policy arrives

Group Policy is not instant. A computer applies it at start-up, and then refreshes every 90 to 120 minutes with a random offset. To test, force it with `gpupdate /force` and sign out and in again, because user settings apply at sign-in. This delay explains most "the printer is not there" calls on the day of a change. Tell users to expect it, make the change before the working day starts when you can, and when someone is waiting, a sign-out and sign-in is faster than waiting for the next refresh. Policies also need the PC to reach a domain controller, so a laptop that is off the office network will not receive the connection until it is back.

### Moving printers to a new server

When a print server is replaced, you do not recreate printers by hand. The **Print Management Migration** tool, `printbrm.exe`, exports the printers, drivers, ports and settings to a file, and imports them on the new server. Take the export before the old server is switched off, test the import on the new server by printing from one PC, and only then change the deployed connections. Doing it in that order means users always have a working printer. Afterwards update the deployed connections to point at the new server name.

### In practice

- In Print Management, right-click a printer > **Deploy with Group Policy**. Browse for the GPO, choose per user, per computer or both, and click **Add**.
- Link the GPO to the right OU in the Group Policy Management console. Check **Security Filtering** and **Scope** to be sure it reaches the people you mean.
- On a test PC, sign in as a user from that department and update policy:

```powershell
gpupdate /force
gpresult /r
Get-Printer | Format-Table Name, ComputerName, Shared
```

`gpupdate /force` reapplies all policy. `gpresult /r` summarises which GPOs applied, and `Get-Printer` shows whether the connection arrived. If it did not, sign out and in again, then check the **Deployed Printers** node, the OU link, and the PC's access to `\\HQ-APP01`.

- Export from the old server and import on the new one:

```powershell
printbrm.exe -b -s \\HQ-APP01 -f C:\Backup\printers.printerExport
printbrm.exe -r -s \\HQ-APP02 -f C:\Backup\printers.printerExport
```

`-b` backs up (exports) from the server given by `-s`, and `-r` restores to it, using the file named by `-f`. Check the options against `printbrm.exe /?` on your server.

### Common mistakes

- Deploying a printer per user in a shared computer room, so one person's printer follows another to the wrong location. Use per computer for shared PCs.
- Linking the GPO to the wrong OU, or to the domain, so everyone gets every printer.
- Leaving the old manual printer on the PC, so users now have two entries and pick the wrong one.
- Opening up Point and Print for all servers just to make a connection work. Name your own print server only.
- Expecting the printer to appear the moment the policy is saved. Test with `gpupdate` and a fresh sign-in.

### Key ideas

- Deploy with Group Policy writes a printer connection into a GPO; clients add it, and remove it when the policy stops applying.
- Per user follows the person; per computer stays on the PC.
- Link the GPO to the department's OU, or filter it by group, so only the right people get it.
- Driver installation by standard users is restricted by default; fix it by deploying drivers, not by opening Point and Print.
- Policy refreshes every 90 to 120 minutes; test with `gpupdate /force` and a new sign-in. Migrate servers with `printbrm.exe`.

### Key terms

- **Deploy with Group Policy**: adding a printer connection to a GPO so clients connect on their own.
- **Per-user and per-computer connection**: whether the printer follows the user or stays on the PC.
- **Deployed Printers**: the GPO node that stores these connections.
- **Item-level targeting**: a Group Policy preferences filter that limits an item to chosen users, computers or groups.
- **Point and Print Restrictions**: the policy that controls where client PCs may download printer drivers from.
