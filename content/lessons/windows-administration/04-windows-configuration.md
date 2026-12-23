# Module 4: Windows Configuration

A new Windows computer is never finished when the installer ends. Someone has to name it, point it at the network, set how it behaves when it crashes, put the company's tools on the PATH and make sure the right people can manage it. This module teaches you where those settings live and how to change them: the Settings app and Control Panel, the Microsoft Management Console, the administrative tools you will open every day, environment variables and the PATH, and the System Properties dialog. Together they let you take a freshly installed workstation and bring it to a written standard.

## Lesson 1: Settings vs Control Panel

If someone asks you to "change the DNS server on this PC" or "turn on the firewall for the public network", the first challenge is simply finding the right screen. Windows has two main places for configuration, built at different times, and some settings are in one, some in the other and a few in both. By the end of this lesson you should know what each is for, how to jump straight to a setting without clicking through menus, and how to write down where you found it so that someone else can repeat it.

### Why there are two interfaces

Control Panel is the older one. It has existed since the first versions of Windows and holds hundreds of small tools called **applets**, such as Programs and Features, Network and Sharing Center and Credential Manager. It was designed for the mouse and a large screen.

The **Settings** app first appeared in Windows 8 under the name PC settings and has been replacing it gradually since. It has a cleaner layout that also works on touchscreens, a search box, and pages grouped by theme: System, Bluetooth and devices, Network and internet, Personalization, Apps, Accounts, Time and language, Gaming, Accessibility, Privacy and security, and Windows Update. Microsoft keeps moving options from Control Panel into Settings, so a setting you found in Control Panel on one version may be in Settings on the next. Control Panel has not been removed, because administrators and old software still depend on its advanced screens. It also helps to know that on a company network most of these settings are not changed by hand on each machine. An administrator sets them centrally with Group Policy or a device management service, and the setting you click on one PC is the same one a policy applies to a thousand. Learning the names and places of settings here is the first step towards that.

As an administrator you need both. The rule of thumb is to start in Settings, and when it does not offer the option you need, or you are following older instructions, look in Control Panel. Many pages in Settings contain a link such as "Related settings" or "Advanced" that simply opens the classic dialog, so in practice you move between the two without noticing.

### Opening a setting without hunting

Clicking through menus is slow, and menu layouts change between releases. There are three faster routes.

First, search. Press the Windows key and type the name of what you want, such as "network connections" or "uninstall a program". Search finds both Settings pages and Control Panel items. It is the best choice when you do not know where something is.

Second, the classic tools have short file names ending in `.cpl`, for Control Panel item. You can type them into the Run box (Win+R) or any command prompt, and the tool opens directly.

| Name | Opens |
| --- | --- |
| `ncpa.cpl` | Network Connections, the list of adapters |
| `appwiz.cpl` | Programs and Features |
| `sysdm.cpl` | System Properties |
| `firewall.cpl` | Windows Defender Firewall |
| `timedate.cpl` | Date and Time |
| `intl.cpl` | Region settings |

Third, the modern Settings pages have their own addresses that start with `ms-settings:`. Typing `ms-settings:windowsupdate` into the Run box opens Windows Update, and `ms-settings:network-status` opens the network status page. These addresses are useful in scripts and documentation because they land on the right page every time.

### A worked example: changing an IP setting

Suppose a ticket says a workstation needs a fixed address of `192.168.1.50`. In Settings you go to Network and internet, choose Ethernet, and next to "IP assignment" select Edit. You can choose Manual and fill in the address, the subnet mask or prefix length, the gateway and the DNS servers. The Settings page is enough for a simple case.

Now suppose you also need to set a second DNS suffix or look at the advanced TCP/IP properties. Settings does not offer that. You run `ncpa.cpl`, right-click the adapter, choose Properties, then Internet Protocol Version 4 and Advanced, which is the classic dialog. The task needed both interfaces, and knowing the `ncpa.cpl` shortcut saved you from hunting for the link.

### Writing down where a setting lives

When you change a configuration, record exactly where, so a colleague can verify it or repeat it on another machine. "Go to network settings" is not a usable instruction. A usable one is a path: "Settings > Network & internet > Ethernet > IP assignment > Edit", or "Run `ncpa.cpl`, right-click Ethernet, Properties". Include the option you changed and the value you set. If your organization has a configuration checklist, as in this module's project, every line of that checklist should have such a path next to it when you finish.

### In practice

- A user asks you to uninstall an old program. You press Win+R, type `appwiz.cpl`, select the program in the list and choose Uninstall. In Settings the same list is under Apps > Installed apps.
- Someone on the phone cannot find the Network Connections window. Ask them to press Win+R, type `ncpa.cpl` and press Enter. This works on every Windows version, which makes it easy to read out loud.
- You are writing documentation. Open the page you need, then write the path from the top of Settings, and test it by following your own steps once.
- You can start Control Panel itself with the `control` command. Windows 11 still ships it, though the Start menu does not list it prominently.

### Common mistakes

- Spending minutes clicking through menus when a `.cpl` shortcut or a search would open the tool at once.
- Writing documentation with vague steps. Name each menu level, and note the Windows version if the path differs.
- Assuming a setting was lost because it moved. If an old guide says Control Panel, search Settings for the same words.

### Key ideas

- Settings is the modern interface and is where Microsoft keeps adding options. Control Panel is the older interface and still holds many advanced and administrative options.
- Settings often links to classic dialogs for advanced options, so you use both.
- Search, `.cpl` names and `ms-settings:` addresses open a tool directly.
- Documentation should give the full path to each setting.

### Key terms

- **Settings app**: the modern configuration interface, opened with Win+I.
- **Control Panel**: the classic configuration interface made of applets.
- **Applet**: one tool inside Control Panel.
- **.cpl file**: a Control Panel item that can be launched by name.
- **ms-settings: address**: a link that opens a particular page of the Settings app.

## Lesson 2: Microsoft Management Console and snap-ins

Many of the tools you will use as an administrator look alike: a tree on the left, a list in the middle and an actions pane on the right. That is not a coincidence. They are built on one framework called the Microsoft Management Console, and once you understand it you can combine tools, save your own toolbox and manage other computers from your desk. By the end of this lesson you should be able to open the ready-made consoles, explain what a snap-in is, build and save your own console, and connect it to a remote computer safely.

### One window, many tools

Imagine a workshop where every tool comes in its own separate toolbox and you must carry them around one at a time. The **Microsoft Management Console**, or **MMC**, is a single empty toolbox. It does nothing by itself, but it can hold tools. Each tool you can put in it is a **snap-in**: Event Viewer, Services, Disk Management, Device Manager, Local Users and Groups, and many more. Microsoft supplies most of them, and other products add their own. Active Directory Users and Computers and DNS Manager, which you will meet later, are snap-ins too.

A **console** is a saved arrangement of snap-ins, stored in a file with the extension `.msc`. Many consoles come ready-made, and you open each by typing its file name in the Run box or a command prompt.

| Console file | Tool |
| --- | --- |
| `services.msc` | Services |
| `eventvwr.msc` | Event Viewer |
| `devmgmt.msc` | Device Manager |
| `diskmgmt.msc` | Disk Management |
| `compmgmt.msc` | Computer Management |
| `taskschd.msc` | Task Scheduler |
| `lusrmgr.msc` | Local Users and Groups (not on Home editions) |
| `gpedit.msc` | Local Group Policy Editor (not on Home editions) |

### Computer Management: several snap-ins at once

You could open Event Viewer, then Services, then Disk Management, as three windows. **Computer Management** (`compmgmt.msc`) already does that for you. Its left-hand tree has three groups. System Tools holds Task Scheduler, Event Viewer, Shared Folders, Local Users and Groups, Performance and Device Manager. Storage holds Disk Management. Services and Applications holds Services. When you are working through a ticket on one machine, this one window is often enough. Local Users and Groups, for example, is where you add a person to the local Administrators group, and Shared Folders shows which folders the machine shares and who is connected to them right now.

### Building your own console

The real value of MMC is making a console that holds exactly what you use. Here is the procedure:

1. Press Win+R, type `mmc` and press Enter. You get an empty console. Approve the User Account Control prompt if it appears.
2. Choose File, then Add/Remove Snap-in.
3. Pick a snap-in from the left list, such as Event Viewer, and choose Add. Repeat for Services and Disk Management. Some snap-ins ask whether they should manage this computer or another one; for now choose the local computer.
4. Choose OK. The tree now shows each snap-in as its own branch.
5. Choose File, then Save As, and name it something meaningful, such as `AdminTools.msc`, in a place you can find.

From then on, double-click the file and all three tools are there. A custom console can also hold the same snap-in more than once, each copy pointed at a different computer. One console with Event Viewer connected to three servers lets you check all three logs without opening a separate window or remote session for each. Because it is only a file, you can copy it to a USB drive or a shared folder and give a colleague the same setup. A console saved in the default author mode can be edited later; you can also save it in a user mode that stops anyone changing the layout, which is helpful for a console you hand to help desk staff.

### Managing another computer

Most snap-ins can point at a different machine. In Computer Management, right-click the top node, "Computer Management (Local)", and choose "Connect to another computer". Enter the name, such as `HQ-FS01`, and the same tools now act on that server. This saves you a trip to the server room, or a remote desktop session, for jobs such as reading its event log or checking a service.

For this to work, the remote machine must allow it. Your account needs administrator rights there, the machine must be reachable by name, and the Windows Firewall must permit remote management for the tool you use. On a server in a domain that is usually already arranged; on a workstation you may need to enable the firewall rules called "Remote Event Log Management" or "Remote Service Management". If you connect and see an "RPC server is unavailable" or "Access is denied" message, the firewall and permissions are the first two things to check.

### Run as administrator and be careful where you are pointing

Many snap-ins show you information as a standard user but need elevation to change anything. When you open `mmc` or a console file from the Start menu, right-click and choose Run as administrator, or approve the prompt, when you intend to make changes.

Be careful when a console is attached to a remote machine. Computer Management looks identical whether it is managing your own PC or a production server, apart from the name in the top node. Stopping a service or disabling a disk on the wrong computer is a classic way to cause an outage, so check that name before you act.

### In practice

- You start a new job and want your tools in one place. Build `AdminTools.msc` with Services, Event Viewer and Disk Management and keep a copy on your desktop. This is exactly the kind of console the workstation checklist in this module's project asks for.
- A user reports that a program will not start. You open Computer Management, connect to their computer by name and read the Application log in Event Viewer without interrupting them.
- To open a known console from PowerShell, run `Start-Process services.msc`, or `mmc.exe C:\Tools\AdminTools.msc` for your own file.
- If a snap-in you expected is missing from the list, the feature may not be installed. On Windows 11, the remote server administration tools are installed as an optional feature.

### Common mistakes

- Opening each tool separately for every task instead of using Computer Management or a custom console.
- Forgetting that a console is connected to a remote machine and changing the wrong computer.
- Saving a console somewhere forgettable, so it has to be rebuilt next month.
- Expecting `lusrmgr.msc` or `gpedit.msc` on a Home edition. Those tools are not included there.

### Key ideas

- MMC is a framework that hosts tools called snap-ins, and a saved arrangement is a console with the `.msc` extension.
- Prebuilt consoles are opened by file name, and Computer Management combines several of the most used ones.
- You can build, save and share your own console.
- Many snap-ins can manage a remote computer, if permissions and firewall rules allow it.
- Check which computer a console points at before you make changes.

### Key terms

- **MMC (Microsoft Management Console)**: the framework that hosts administrative tools.
- **Snap-in**: a tool that runs inside MMC.
- **Console**: a saved set of snap-ins.
- **.msc file**: the file that stores a console.
- **Elevated**: running with administrator rights after approving the User Account Control prompt.

## Lesson 3: Administrative tools you will use daily

A small number of built-in tools cover most of the support and administration work you will see in your first years. Learning what each is for, and how to open it in a few seconds, separates someone who finds an answer quickly from someone who is still looking for the window. By the end of this lesson you should be able to match a symptom to the right tool, open it by name, and know the command-line equivalent for the most common jobs.

### A way to choose the tool

It helps to ask what you are trying to learn or change. If the question is "what is running and how heavy is it right now?", you want live information about processes and performance. If it is "what happened earlier, and was there an error?", you want logs. If it is "is a program or driver set up correctly?", you want a configuration tool. Matching the question to the category tells you where to look, and it stops you from changing settings when all you needed was to read a log.

### Seeing what is happening right now

**Task Manager** (Ctrl+Shift+Esc) is the first stop for a slow or frozen computer. The Processes tab ranks running programs by CPU, memory, disk and network use. The Performance tab draws graphs of the same resources. The Startup apps tab lists programs that start at sign-in and lets you disable them. The Details tab shows each process with its ID and path, which lesson 3 of module 1 used to check suspicious processes, and the Services tab lists services and lets you start or stop them.

**Resource Monitor** (`resmon`) goes deeper. If Task Manager shows the disk at 100 percent, Resource Monitor shows which process is reading or writing which file. **Performance Monitor** (`perfmon`) records counters over time, which is how you prove a problem is occasional rather than constant.

### Finding out what happened

**Event Viewer** (`eventvwr.msc`) holds the logs Windows and its applications write. The ones you will open most are Windows Logs, System (problems with drivers, services and hardware), Application (errors from programs) and Security (sign-ins and auditing). Each entry has a level (Information, Warning, Error, Critical), a source, an Event ID and a timestamp. When a user says "it crashed around 2 p.m.", you find the entries from that time and read the first Error. The Event ID is useful for searching Microsoft's documentation and the web. From PowerShell:

```powershell
Get-WinEvent -LogName System -MaxEvents 10
```

This command reads the ten most recent events from the System log. You can filter further, for example with `-FilterHashtable @{LogName='System'; Level=2}` to see only errors.

### Changing how the machine is set up

**Services** (`services.msc`) lists every service with its status and its startup type: Automatic, Manual or Disabled. You use it to restart a stuck service such as the Print Spooler. In PowerShell the same task is:

```powershell
Restart-Service -Name Spooler
```

**Device Manager** (`devmgmt.msc`) lists hardware by category. A yellow warning mark on a device means a driver problem; right-click it to update, roll back or disable the driver. **Disk Management** (`diskmgmt.msc`) shows disks, partitions and volumes, and is where you initialize a new disk or extend a volume. **System Information** (`msinfo32`) gives a read-only summary of hardware and software, useful when a vendor asks "what is the BIOS version and how much memory is installed?"

### Opening everything quickly

Right-click the Start button, or press Win+X, to open the quick link menu. It lists Computer Management, Device Manager, Disk Management, Event Viewer, Task Manager, Terminal and several more. On a server, **Server Manager** opens at sign-in and is the home for adding roles and features and for managing several servers. Learn the file names too: typing `eventvwr.msc` is faster than any menu, and it works over a remote session where the Start menu is awkward.

For command-line work, **Windows Terminal** hosts PowerShell, Command Prompt and other shells in tabs. Both the GUI and the command line matter. The GUI is quicker for exploring and one-off jobs. The command line can be saved, repeated, run on many machines and copied into a ticket as proof of what you did.

### Elevation and note-taking

Many tools show their data as a standard user but refuse to change anything, or hide some information. Run them as administrator when you intend to change something, and approve the User Account Control prompt only for tools you opened yourself. And keep a short record of every change you make: the tool, the setting, the old value and the new one. If the change makes things worse, that note is how you undo it, and it is also what you hand to a colleague who takes over the ticket.

### In practice

- A user says their laptop is slow. Press Ctrl+Shift+Esc, sort Processes by CPU and memory, and then check Startup apps for items that start with Windows. If the disk is busy, open Resource Monitor to see which process is causing it.
- A server was rebooted overnight and nobody knows why. Open Event Viewer, Windows Logs, System, and filter for Event ID 41 (Kernel-Power) and 6008 (unexpected shutdown) to see whether it lost power or crashed.
- A shared printer stopped working. Run `services.msc`, find Print Spooler, and restart it, or run `Restart-Service Spooler` from an elevated PowerShell window.
- A vendor asks for the exact Windows build. Run `msinfo32` and read OS Name, Version and BIOS Version.

### Common mistakes

- Using only the GUI and never learning the equivalent commands. Both matter.
- Making a change in a tool without writing down what it was before.
- Reading only the newest event in a log. The cause is often the first error in a chain.
- Changing a service's startup type to Disabled to "fix" it, without understanding what depends on it.

### Key ideas

- Match the question to the tool: Task Manager and Resource Monitor for what is happening now, Event Viewer for what happened, Services, Device Manager and Disk Management for configuration.
- Win+X and the `.msc` file names open tools in seconds.
- Most tools have a PowerShell equivalent, which can be saved and repeated.
- Run tools elevated for changes, and record each change.

### Key terms

- **Task Manager**: the tool that shows running processes and live resource use.
- **Event Viewer**: the tool for reading Windows and application logs.
- **Services**: the console for starting, stopping and configuring services.
- **Device Manager**: the tool for viewing and managing hardware and drivers.
- **Server Manager**: the server tool for roles, features and managing servers.
- **Win+X menu**: the quick link menu on the Start button.

## Lesson 4: Environment variables and the PATH

Have you ever typed `ipconfig` and seen it just work, from any folder, without saying where the program is? And have you installed a new tool, typed its name and been told "not recognized"? Both are explained by **environment variables**. They are one of the most useful ideas an administrator can understand, because scripts, installers and the command line all depend on them. By the end of this lesson you should be able to read and set environment variables, explain how Windows finds a program from its name, and add a folder to the PATH safely.

### What an environment variable is

An **environment variable** is a named piece of text that Windows or a program can read. Programs use them for facts that differ from machine to machine, so they do not have to be written into the program itself. For example, the folder where a user's files live is `C:\Users\Lena` for one person and `C:\Users\Dev` for another. A program that needs it asks for `%USERPROFILE%` and gets the right answer for whoever is signed in.

Common ones you will use:

| Variable | Example value | Meaning |
| --- | --- | --- |
| `%USERPROFILE%` | `C:\Users\Lena` | The signed-in user's profile folder |
| `%TEMP%` | `C:\Users\Lena\AppData\Local\Temp` | Folder for temporary files |
| `%SystemRoot%` | `C:\Windows` | The Windows folder |
| `%ProgramFiles%` | `C:\Program Files` | Where 64-bit programs are installed |
| `%COMPUTERNAME%` | `PC-LENA` | The name of the computer |
| `%PATH%` | a list of folders | Where to look for programs |

Percent signs are how Command Prompt writes a variable. PowerShell uses a different style: `$env:USERPROFILE`.

### System variables and user variables

Variables have a **scope**. A **system variable** belongs to the machine and every user sees it. A **user variable** belongs to one account and applies only when that person is signed in. Windows stores them in the registry, the settings database you will study in module 8: system variables under `HKEY_LOCAL_MACHINE`, user variables under `HKEY_CURRENT_USER\Environment`. Changing a system variable needs administrator rights; changing your own does not.

When both scopes define the same variable, Windows normally uses the user value, with one important exception. For PATH it joins them: the final PATH a program sees is the system PATH followed by the user PATH.

### How Windows finds a program

Now the PATH itself. It is a list of folders separated by semicolons, for example:

```
C:\Windows\system32;C:\Windows;C:\Program Files\Git\cmd;C:\Tools
```

{{visual:path-search}}

When you type `ipconfig` and press Enter, Windows does not know where that program is. Command Prompt first looks in the current folder, and then checks each folder in the PATH from left to right. It tries the name with each extension listed in another variable, `PATHEXT`, such as `.COM`, `.EXE`, `.BAT` and `.CMD`. In the example above it finds `ipconfig.exe` in `C:\Windows\system32` and runs it. PowerShell behaves similarly but does not run programs from the current folder unless you write `.\` before the name. If no folder contains a match, you get "'tool' is not recognized as an internal or external command".

This has two consequences. If a tool's folder is not in the PATH you must type the full path every time, such as `C:\Tools\mytool.exe`. And order matters: if two folders both contain a program with the same name, the earlier folder wins. This is why attackers like to place a malicious program ahead of the real one, and why PATH entries should only ever point to folders that ordinary users cannot write to.

### When a change takes effect

A program receives a copy of its environment when it starts. That copy does not change afterwards. So if you add `C:\Tools` to the PATH while a PowerShell window is open, that window still holds the old list. Close it and open a new one, started after the change, to see the new PATH. Programs launched from the Start menu or File Explorer may need you to sign out and in, or restart Explorer, before they pick up the change. Almost every "I added it to the PATH but it still does not work" is this, so open a fresh terminal first.

### Viewing and changing variables

To look at them:

```powershell
$env:Path                     # the current PATH in PowerShell
echo %PATH%                   # the same in Command Prompt
Get-ChildItem Env:            # every variable in this session
where.exe ipconfig            # which file would run for this name
```

To change them with the GUI, run `sysdm.cpl`, choose the Advanced tab and then Environment Variables. The top list is your user variables, the bottom is the system ones. Select Path, choose Edit, and add the folder as a new line. This editor shows one folder per line, which makes mistakes less likely than editing a long text string.

To change the PATH with PowerShell, read the stored value of the scope you want to change, add to it, and write it back. For the system PATH, which needs an elevated window:

```powershell
$old = [Environment]::GetEnvironmentVariable('Path', 'Machine')
[Environment]::SetEnvironmentVariable('Path', "$old;C:\Tools", 'Machine')
```

Replace `'Machine'` with `'User'` for your own PATH. The first line reads only the stored value for that scope. This matters because `$env:Path` already contains system and user values joined together, and writing that combined value into one scope would copy every entry into it.

### In practice

- A new CLI tool is installed to `C:\Tools\bin` and `mytool` is not recognized. You add `C:\Tools\bin` to the system PATH, open a new terminal, and run `where.exe mytool` to confirm Windows now finds it.
- A script needs a temporary working folder. Use `$env:TEMP` rather than writing a path that only exists on your computer.
- A tool runs the wrong version. Run `where.exe toolname` to see all matches in PATH order. The first line is the one that runs.
- You can also write a variable for the current window only with `$env:Name = "value"`, which disappears when the window closes. This is a safe way to test.

### Common mistakes

- Using `setx PATH "%PATH%;C:\Tools"`. Because `%PATH%` expands to the system and user values together, this writes both into the user PATH and duplicates entries. `setx` also cuts any value longer than 1,024 characters, so a long PATH can be silently truncated.
- Expecting an already-open window to see a change made elsewhere.
- Adding a folder that standard users can write to, which lets them place a program that runs in place of a real one.
- Mistyping the semicolon separators, which silently breaks the entries after the mistake.

### Key ideas

- An environment variable is a named value that programs read, so they do not need machine-specific paths.
- Variables are either system-wide or per user; PATH combines both.
- Windows finds a command by checking the current folder in Command Prompt and then each PATH folder in order.
- A running program keeps the environment it started with, so open a new terminal after a change.
- Edit PATH carefully: use the GUI editor, or read the stored scope value before you change it.

### Key terms

- **Environment variable**: a named value available to programs.
- **PATH**: the list of folders searched for commands.
- **PATHEXT**: the list of file extensions Windows tries when you type a command without one.
- **System variable**: a variable that applies to every user.
- **User variable**: a variable that applies to one account.
- **Scope**: whether a variable applies to the machine or to one user.

## Lesson 5: System properties: name, performance and startup

Some of the most important settings on a Windows computer live in a dialog that looks like it belongs in the 1990s. It is called **System Properties**, and it controls the name of the computer, whether it belongs to a domain, how it uses disk space as extra memory, and what it does when it crashes. These are exactly the settings you adjust when you build a workstation to a standard or troubleshoot repeated crashes. By the end of this lesson you should be able to open it, explain what virtual memory and a memory dump are, and set each option sensibly.

### Opening the dialog and its tabs

Run `sysdm.cpl`, or open Settings, System, About and select Advanced system settings. The dialog has several tabs: Computer Name, Hardware, Advanced, System Protection and Remote. You will mostly use three of them. Computer Name is for naming the machine and joining a domain. Advanced holds performance, user profiles, environment variables and startup and recovery. Remote controls how people connect to the machine. Hardware leads to Device Manager and System Protection to restore points, which you will meet in later modules. To jump straight to the Advanced tab, run `SystemPropertiesAdvanced`.

### Computer name and domain membership

The **Computer Name** tab shows the full computer name and what the machine belongs to, a workgroup or a domain. Choose Change to rename it, or to join a domain. Both actions need administrator rights, and both need a restart. Joining a domain also asks for the credentials of an account allowed to add computers.

Names matter because they are how you find a machine later in Active Directory, in monitoring and in tickets. Companies pick a pattern, such as a location code and a number, like `HQ-FS01`. A computer name is limited to 15 characters for compatibility with older networking, and should use letters, digits and hyphens. You can also do this from PowerShell:

```powershell
Rename-Computer -NewName HQ-FS01 -Restart
```

The change does not take effect until the restart, so a machine you just renamed still answers to the old name until then.

### Performance options and virtual memory

On the Advanced tab, choose Settings under Performance. The Visual Effects page lists animations and shadows. Options are "Let Windows choose", "Adjust for best appearance", "Adjust for best performance" and "Custom". Turning effects off frees a little processing power, which can matter on older hardware or on a remote desktop server shared by many users. A custom list lets you turn most effects off and keep a few, such as "Smooth edges of screen fonts", which keeps text readable.

The second page, Advanced, controls **virtual memory**. A computer has a fixed amount of physical memory, or RAM. When programs want more than exists, Windows moves memory content that has not been used recently out to a file on disk, called the **page file** (`pagefile.sys`), and loads it back if needed. This is far slower than RAM, but it prevents programs from failing the moment RAM runs out. It also lets Windows keep rarely used data on disk and use RAM for other work.

The default is "Automatically manage paging file size for all drives", and unless you have a reason, leave it that way, particularly on servers. Windows adjusts the file as needed. Unticking it lets you set a fixed size or place the file on a different drive, which some database or application vendors ask for. A page file also matters for crashes: Windows needs it to save a memory dump from the boot volume.

### Startup and recovery: what happens when it crashes

Under Startup and Recovery, choose Settings. The top section chooses the default operating system when more than one is installed, and how long the boot menu shows. The bottom section controls what Windows does at a stop error, which lesson 1 of module 1 introduced.

"Write an event to the system log" records the crash in Event Viewer, and you should leave it on. "Automatically restart" makes Windows reboot immediately after the stop error. That gets a server back into service quickly, but the blue screen flashes past too fast to read. When you are troubleshooting repeated crashes, turn it off temporarily so the stop code stays on screen, and turn it back on afterwards.

"Write debugging information" decides what is saved:

| Option | What it saves |
| --- | --- |
| None | Nothing |
| Small memory dump (256 KB) | The stop code and its parameters, the list of loaded drivers and the context of the processor, process and thread that stopped; a new file for each crash in `C:\Windows\Minidump`. The size in the dialog's label is only a guide: Microsoft's documentation describes this type as the smallest set of useful information, quoting 64 KB |
| Kernel memory dump | Only kernel memory, which is usually enough for diagnosis |
| Complete memory dump | All physical memory, which needs a page file on a local volume of at least the size of the physical memory plus 257 MB |
| Automatic memory dump | The default (Windows 8 and later); saves a kernel memory dump and lets Windows size the page file, written to `C:\Windows\Memory.dmp` |

A small dump is quick to write and easy to send to a vendor, which is why a standard may ask for it. A kernel dump holds more detail for a specialist to analyze. Choose by how much evidence you need and how much disk you can spare.

### The Remote tab

The Remote tab controls **Remote Assistance**, where a person invites a helper to see and control their session, and **Remote Desktop**, which lets an administrator connect to the machine and sign in. Enabling Remote Desktop opens the necessary firewall rules, and the box "Allow connections only from computers running Remote Desktop with Network Level Authentication" should normally stay ticked, since it makes the user prove who they are before a session is created. Remember that Windows Home cannot host Remote Desktop connections.

### In practice

- You are building workstations to a checklist that says "performance: best performance with smooth fonts, page file managed by Windows, small memory dump". Open `sysdm.cpl`, Advanced, then Performance Settings, choose Custom and tick only "Smooth edges of screen fonts". Then confirm virtual memory still says automatically managed. Under Startup and Recovery, choose "Small memory dump (256 KB)".
- A server restarts itself and nobody sees the blue screen. Check that "Write an event to the system log" is ticked and a dump option is set, then read the event and open the dump.
- A laptop was renamed in the morning but the old name still appears in the afternoon. It has not been restarted yet.
- To see the page file from PowerShell, run `Get-CimInstance Win32_PageFileUsage`.

### Common mistakes

- Disabling the page file to "speed things up". Some programs fail when memory runs out, and Windows cannot write a crash dump.
- Renaming a computer and forgetting that the change waits for a restart.
- Leaving "Automatically restart" on while diagnosing a crash and never seeing the stop code.
- Choosing a complete memory dump on a machine with large memory and a small system drive.

### Key ideas

- System Properties (`sysdm.cpl`) controls name and domain, performance options, startup and recovery, and remote access.
- Renaming and domain join need a restart.
- Virtual memory lets Windows use disk as extra memory through the page file; let Windows manage it unless a vendor requires otherwise.
- Startup and Recovery chooses what is recorded when a stop error happens, and whether the computer restarts.
- Disable automatic restart temporarily to read a stop error, then turn it back on.

### Key terms

- **System Properties**: the classic dialog for computer name, performance, startup and remote settings.
- **Virtual memory**: using disk space as an extension of physical memory.
- **Page file**: the file, `pagefile.sys`, that holds memory moved out of RAM.
- **Memory dump**: a file saved at a crash for analysis.
- **Domain join**: making a computer a member of an Active Directory domain.
- **Remote Desktop**: a feature that lets a user or administrator connect to the computer's desktop over the network.
