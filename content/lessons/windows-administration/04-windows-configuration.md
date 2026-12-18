# Module 4: Windows Configuration

## Lesson 1: Settings vs Control Panel

Windows has two main configuration interfaces. The modern **Settings** app covers most everyday options. The older **Control Panel** still holds many advanced and administrative options. Admins need to know which tool has which setting.

### Key ideas
- **Settings** (Win+I) covers system, network, apps, accounts, updates and privacy. Microsoft keeps moving options into it.
- **Control Panel** still hosts classic tools such as Network and Sharing Center, Programs and Features, User Accounts, System Properties and Credential Manager.
- Many classic tools open directly with a shortcut name, which is faster than clicking through menus: `ncpa.cpl` (network connections), `appwiz.cpl` (programs), `sysdm.cpl` (system properties), `firewall.cpl` (firewall).
- Settings links often open classic dialogs for advanced options.

### In practice
- Press Win+R (or use Start > Run), type `ncpa.cpl`, press Enter: Network Connections opens immediately.
- Search the Start menu for a setting by name rather than guessing which app it lives in.
- Document settings changes by their exact path, for example: Settings > Network & internet > Ethernet > IP assignment > Edit.

### Common mistakes
- Spending minutes searching through menus when a `.cpl` or `.msc` shortcut opens the tool directly.
- Writing documentation with vague steps like "go to network settings".

### Key terms
- **Settings app**: the modern configuration interface.
- **Control Panel**: the classic configuration interface.
- **.cpl**: a Control Panel item you can launch directly.

## Lesson 2: Microsoft Management Console and snap-ins

Most Windows administration tools are built on the **Microsoft Management Console (MMC)**. Each tool is a **snap-in**, and you can open a prebuilt console or build your own with the snap-ins you use most.

### Key ideas
- Prebuilt consoles are saved as **.msc** files: `services.msc`, `eventvwr.msc`, `devmgmt.msc`, `diskmgmt.msc`, `compmgmt.msc`, `taskschd.msc`, `lusrmgr.msc` (local users and groups, not on Home editions).
- **Computer Management** (`compmgmt.msc`) combines several snap-ins in one window: Task Scheduler, Event Viewer, Shared Folders, Local Users and Groups, Device Manager, Disk Management and Services.
- Many snap-ins can connect to a **remote computer**, so you can manage another machine from your desk.
- Running `mmc` opens an empty console where you add snap-ins with File > Add/Remove Snap-in.

### In practice
- Build an admin console: run `mmc`, add Services, Event Viewer and Disk Management, then File > Save As `AdminTools.msc` on your desktop.
- Connect to another machine: right-click Computer Management (Local) > Connect to another computer.
- Run consoles elevated when you need to make changes.

### Common mistakes
- Opening tools one by one for every task instead of using Computer Management or a custom console.
- Forgetting a console is connected to a remote machine and changing the wrong computer.

### Key terms
- **MMC**: the framework for admin tools.
- **Snap-in**: a tool that runs inside MMC.
- **.msc**: a saved console file.

## Lesson 3: Administrative tools you will use daily

A handful of built-in tools cover most daily admin work. Knowing them, and how to open each quickly, is what makes you fast on the job.

### Key ideas
- **Task Manager** (Ctrl+Shift+Esc): processes, performance, startup apps, services.
- **Event Viewer** (`eventvwr.msc`): system, application and security logs.
- **Services** (`services.msc`): start, stop and configure services.
- **Device Manager** (`devmgmt.msc`): hardware and drivers.
- **Disk Management** (`diskmgmt.msc`): disks, partitions and volumes.
- **Computer Management** (`compmgmt.msc`): many of these in one window.
- **System Information** (`msinfo32`): a hardware and software summary.
- **Windows PowerShell** and **Windows Terminal**: command-line administration.
- On servers, **Server Manager** is the starting point for roles and features.

### In practice
- Right-click Start (or press Win+X) to open the quick link menu with most of these tools.
- Learn the shortcut names. Typing `eventvwr.msc` is faster than any menu.
- Run tools as administrator when making changes; many show read-only data otherwise.

### Common mistakes
- Using only the GUI and never learning the equivalent commands. Both matter.
- Making changes in a tool without noting what you changed.

### Key terms
- **Win+X menu**: the quick link menu on the Start button.
- **Elevated**: running with administrator rights.

## Lesson 4: Environment variables and the PATH

**Environment variables** are named values that Windows and programs read, such as the location of the user's profile or the temporary folder. The most important one for admins is **PATH**, which tells Windows where to look for programs when you type a command.

{{visual:path-search}}

### Key ideas
- Common variables: `%USERPROFILE%` (C:\Users\name), `%TEMP%`, `%SystemRoot%` (C:\Windows), `%COMPUTERNAME%`, `%PATH%`.
- There are **system variables** (for every user) and **user variables** (for one user). For PATH, Windows combines both.
- When you type `ipconfig`, Windows searches each folder in PATH for ipconfig.exe. If a tool's folder is not in PATH, you must type its full path.
- Programs read variables when they start. After changing a variable, open a new terminal to see it.

### In practice
- View: `echo %PATH%` in cmd, `$env:Path` in PowerShell, `Get-ChildItem Env:` to list all.
- Edit with the GUI: `sysdm.cpl` > Advanced > Environment Variables.
- Add a folder to the user PATH permanently in PowerShell: `[Environment]::SetEnvironmentVariable('Path', $env:Path + ';C:\Tools', 'User')`.

### Common mistakes
- Using `setx PATH "%PATH%;C:\Tools"`. It can merge system and user values into the user PATH and silently cut values longer than 1,024 characters.
- Expecting an already-open window to see a change made elsewhere.

### Key terms
- **Environment variable**: a named value available to programs.
- **PATH**: the list of folders searched for commands.
- **System vs user scope**: for all users vs one user.

## Lesson 5: System properties: name, performance and startup

**System Properties** (`sysdm.cpl`) is a classic dialog that still controls several important settings: the computer name and domain membership, performance options including virtual memory, startup and recovery behavior, and remote access.

### Key ideas
- **Computer Name tab**: rename the computer or join a domain. Both require a restart.
- **Advanced tab > Performance**: visual effects and **virtual memory** (the page file, extra memory space on disk).
- **Advanced tab > Startup and Recovery**: the default OS, what happens on a system failure (automatically restart or not), and the type of memory dump written for crash analysis.
- **Remote tab**: Remote Assistance and Remote Desktop.

### In practice
- Open it with `sysdm.cpl`, or Settings > System > About > Advanced system settings.
- On servers, leave the page file managed by Windows unless you have a documented reason to change it.
- When troubleshooting repeated crashes, turn off "Automatically restart" temporarily so you can read the stop error on screen.

### Common mistakes
- Disabling the page file to "speed things up". Applications may fail and crash dumps cannot be written.
- Renaming a machine and forgetting it does not take effect until restart.

### Key terms
- **Page file**: disk space used as virtual memory.
- **Memory dump**: a file saved on a crash for analysis.
- **Domain join**: making a computer a member of an Active Directory domain.
