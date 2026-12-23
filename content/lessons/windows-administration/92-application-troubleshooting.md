# Module 92: Application Troubleshooting

"The application is broken" is one of the most common tickets in IT, and one of the vaguest. Applications fail for a handful of repeatable reasons: something they depend on is missing, they are not allowed to reach something, they do not match the operating system, their service is not running, or they crashed and left evidence. This module gives you a method to find which one, starting with the question every good troubleshooter asks: what changed? One application runs through all five lessons: LedgerApp, a finance team's accounting program that runs as a Windows service on a server called APP01 and stores its data in a SQL Server database on SQL01. It stopped working after yesterday's change.

## Lesson 1: Dependencies

Omar in finance reports that LedgerApp will not open since yesterday. The first instinct is to reinstall it, and that is nearly always the wrong move, because the program itself is probably fine. An application rarely works alone. It needs other software, services, files, names and network paths, and if any one of them goes missing the application fails, often with an unhelpful message. By the end of this lesson you should be able to list what an application depends on, find out what changed, and test each dependency in the right order from the right place.

### What a dependency is

A **dependency** is anything the application needs in order to start or to do its job. Some are local, on the same server. LedgerApp needs a **runtime**, shared software that programs written for it rely on, such as the .NET runtime or the Visual C++ redistributable (a package of code libraries many programs share). It needs **DLL** files (dynamic link libraries, files of code that programs load while running), a configuration file, a Windows service that it starts after, and perhaps a certificate. Others are remote: the database on SQL01, a licence server, a file share or another company's web service. Each remote dependency also depends on a DNS name that must resolve, a network route that must be open and an account that must be allowed in.

The word matters because of a habit it breaks. An error message appears where the failure was noticed, not necessarily where it started. LedgerApp may say "cannot connect to the database" when the real cause is that its DNS name stopped resolving. Naming the dependencies first gives you a list of places to look instead of one misleading message.

### Start with what changed

Software that worked yesterday and fails today has almost always been affected by a change: a Windows update, a new or removed program, an edited configuration file, a renewed certificate, a changed password or a firewall rule. Ask the user and read the change log, the record of what was changed, when and by whom. On the server, look at recent updates with `Get-HotFix`, the install and uninstall history, and the modified times of the application's configuration files. A change within the last day or two is your first suspect. If nothing was officially changed, look anyway, because many changes are made without being recorded.

### Local dependencies

For local dependencies, read what the application's documentation lists as prerequisites and compare it with what is installed on the server. Missing runtime or DLL errors normally name the file or the version. A message such as "The application was unable to start correctly" often means that a runtime is missing or the wrong version is installed.

Windows services also list their own dependencies: services that must be running before they start. You can see them on the **Dependencies** tab of the service's properties, or in a console with `sc.exe qc <service>`. If LedgerApp's service depends on the SQL Server service, and that service is stopped, LedgerApp cannot start no matter what is wrong with it.

### Remote dependencies, layer by layer

When the dependency is on another machine, test it in layers, in the order that a connection is built. Each layer rests on the one before, so a failure at one layer makes the later tests meaningless.

First is the **name**: does `sql01.contoso.local` resolve to the correct IP address? Second is the **path**: can packets reach that address, past routers and firewalls? Third is the **port**: is something listening on the port the service uses, such as TCP 1433 for SQL Server? Fourth are the **credentials**: is the account the application uses allowed in? The fifth, the application's own logic, only matters once the first four are proved.

The place you test from matters. Run these tests on APP01, the server that runs LedgerApp, not on your own computer. Your desk may have a different DNS server, a different firewall rule or different permissions, and a test that passes there tells you nothing about APP01.

### Comparing with something that works

If another server runs the same application correctly, compare the two. Differences in installed software, service settings, folder permissions or configuration files are leads, and a difference you cannot explain is the best lead of all. Without a working twin, the vendor's installation guide serves the same purpose. Be careful to compare like with like: a test server with a different Windows version or a different account may differ in ten ways that do not matter, so look first at the differences that match your suspicion from the change log.

### In practice

On APP01, check the most recent updates, the service, its configuration and each layer of the connection to SQL01:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-Service -Name LedgerApp | Select-Object Name, Status, StartType
sc.exe qc LedgerApp
Resolve-DnsName sql01.contoso.local
Test-NetConnection sql01.contoso.local -Port 1433
```

`Get-HotFix` lists installed updates with their dates, so you see whether anything arrived yesterday. `Get-Service` shows whether LedgerApp is running and how it starts. `sc.exe qc` prints its configuration, including its dependencies and the account it runs under. `Resolve-DnsName` tests the name layer and `Test-NetConnection` with `-Port` tests path and port together: `TcpTestSucceeded : True` means something answered on port 1433.

- Draw the chain on paper: application, service account, database, network, name. Test each link and cross it off.
- Compare the prerequisites in the vendor guide with `Get-Package`, Programs and Features or `winget list`.
- Write the dependency list into the ticket so that the next outage starts with it.

### Common mistakes

- Testing connectivity from your workstation instead of from the server that runs the application.
- Reinstalling the application before checking what it depends on.
- Assuming the error message names the real cause. It usually names where the failure appeared.
- Not recording the dependency list afterwards, so the next outage starts from zero.

### Key ideas

- A dependency is anything the application needs: runtimes, DLLs, services, configuration, certificates and remote systems.
- Ask what changed first; most failures follow a change within a day or two.
- Test remote dependencies in order: name, path, port, credentials, from the application server itself.
- Compare with a working server or the vendor's prerequisites.

### Key terms

- **Dependency**: something an application needs in order to start or work.
- **Runtime**: the shared software, such as .NET, that applications built on it need installed.
- **DLL**: a dynamic link library, a file of code that applications load.
- **Change log**: the record of what was changed, when and by whom.

## Lesson 2: Permission problems

On APP01 the DNS name resolves, port 1433 answers and the runtime is installed, yet LedgerApp still cannot save a report. An application can be installed, running and connected, and still fail because some account is not allowed to do something. These failures often look like missing files or random errors, but the cause is access. By the end of this lesson you should be able to work out which account a process really runs as, check what that account may do and grant the smallest permission that fixes the problem.

### Which account is the program using?

Every running process runs as an **account**, and Windows decides what it may do based on that account and the groups it belongs to. For a program you start, it is you. For a Windows service it is the account on the service's **Log On** tab: `LocalSystem` (very powerful), `NetworkService` or `LocalService` (limited built-in accounts), a named user account, or a **group managed service account (gMSA)**, an account whose password Active Directory manages automatically. What matters is the account the process runs as, not the one you sign in with. If you check your own permissions on LedgerApp's data folder and they look fine, you have learned nothing about whether LedgerApp can write there.

### How Windows decides: NTFS and share permissions

Files and folders carry **NTFS permissions**, a list of rules that say which accounts and groups may read, change or fully control them. When a folder is reached over the network through a share, the share has its own permissions, and the account gets the more restrictive of the two. So a folder where the account has Modify rights through NTFS, shared with a share permission of Read, is read-only over the network.

Permissions from groups add up, but an explicit **Deny** overrides an allow. This is why you check **Effective Access**: the combined result for one account after groups and denies are taken into account. In the folder's Security tab, Advanced, the Effective Access page lets you name an account and see what it can really do.

### What the symptoms look like

"Access is denied" is the plain case. More often, permission problems look like something else: a program that starts but cannot save, a "file not found" error because the account cannot even see the file, a report that is blank, or a login to the database that is refused. The places that usually matter are the application's data folder, its log and temporary folders, a registry key, the private key of a certificate it uses, a database login and a network share. If a log file stopped growing the day something changed, suspect the log folder.

Some failures look the same but come from elsewhere. **User Account Control (UAC)** limits what a process can do unless it was started elevated, so a program that worked when run as administrator may fail for a standard user. **Antivirus and endpoint protection** software can block an application from writing files or loading components, and its blocks look just like permission errors. When all the Windows permissions check out and the failure continues, look at the security software's log.

### Why it broke yesterday

Permission problems usually have a recent cause, which is why the first question is again what changed. A folder was moved or restored with different permissions. The service account's password was changed or expired, so the service can no longer log on. The account was removed from a group that granted the access. A security clean-up removed an "Everyone" entry that LedgerApp quietly depended on. One more catch: group memberships are copied into a process when it starts. After a group change, the service must be restarted, and a person must sign in again, before the new access takes effect.

### Giving the least access that works

When you find the missing permission, grant exactly that: usually **Modify** on the specific data folder to the service account or a group it belongs to. Do not grant **Full Control** to Everyone, and do not make the service run as an administrator or `LocalSystem` because it is easier. Those changes make the application work and also give any attacker who compromises it complete control of the server. Note the original permissions before you change them, so you can undo the change, and test with the service account itself, because a test with your own account proves nothing about it. If the application still fails after the fix, go back to Process Monitor: the next refused path is often one more folder that needed the same permission.

### In practice

On APP01, find out which account runs LedgerApp, then what it may do to the data folder:

```powershell
Get-CimInstance Win32_Service -Filter "Name='LedgerApp'" | Select-Object Name, StartName
Get-Acl D:\LedgerApp\Data | Format-List
icacls D:\LedgerApp\Data
whoami /groups
```

The first command returns the service's `StartName`, for example `CONTOSO\svc-ledger`. `Get-Acl` and `icacls` list the permissions on the folder; `icacls` shows each entry with a short code, such as `(M)` for Modify, `(F)` for Full control, `(RX)` for read and execute and `(OI)(CI)` for "applies to files and subfolders". `whoami /groups` shows the groups of the account you are signed in as, which is useful when you run the check under the service's account.

- To see exactly which path was refused, run **Process Monitor** from Sysinternals on APP01, filter for the result `ACCESS DENIED`, and read the path and the user name in the matching lines.
- If a group grants the access, confirm the service account is still in the group, then restart the service so it picks up the membership.
- Change one thing at a time and test after each change.

### Common mistakes

- Fixing the problem by giving Everyone Full Control, or making the service run as an administrator.
- Checking your own permissions instead of the service account's.
- Forgetting that a service restart or a fresh sign-in is needed after a group change.
- Changing permissions without noting the original values, so the change cannot be undone.

### Key ideas

- Permissions depend on the account the process runs as, which for a service is its Log On account.
- NTFS and share permissions combine, with the more restrictive result winning over the network, and a Deny overrides an allow.
- Typical victims are data, log and temp folders, registry keys, certificate keys, database logins and shares; UAC and security software can look the same.
- Grant the minimum, record the original, and restart the service after a group change.

### Key terms

- **NTFS permissions**: the access rules stored on files and folders.
- **Service account**: the account a service runs as.
- **UAC**: User Account Control, which limits what processes can do without elevation.
- **Process Monitor**: a Sysinternals tool that records file, registry and process activity.
- **Effective access**: the permissions an account really has after groups and denies are combined.

## Lesson 3: Compatibility issues

LedgerApp's change yesterday was an upgrade of APP01 to a newer Windows Server version. The program worked on the old server, and on the new one it fails to start with an error about its configuration. Software written for an older version of Windows, or for a different architecture, may not run correctly on a newer one. Compatibility problems often appear after an upgrade, a migration to a new server, or a Windows update. By the end of this lesson you should be able to recognise the main kinds of incompatibility, find which applies, and choose the smallest safe response.

### 32-bit and 64-bit

Programs are built for a processor architecture. A **64-bit** program can use a very large amount of memory. A **32-bit** program is limited, but many older business applications are still 32-bit. 64-bit Windows runs 32-bit programs through a layer called **WOW64** (Windows on Windows 64). The two kinds are kept apart: 32-bit programs install by default to `C:\Program Files (x86)` and see their own separate view of part of the registry. A 32-bit program cannot load a 64-bit DLL, and a 64-bit program cannot load a 32-bit one. When an application mixes them, it fails at start, typically with error `0xc000007b`, which means the program or one of its libraries has the wrong format.

This explains a classic mistake: installing only the 64-bit version of a runtime for a 32-bit application. The runtime is on the server, and the application still cannot find it, because it needs the 32-bit version. Install the architecture that matches the application, and install both if there are two.

### Changed or removed features

Each Windows release removes or turns off things it considers obsolete. Older .NET Framework versions, such as 3.5, are not installed by default and must be added as a Windows feature. Legacy protocols, 16-bit installers and old drivers may be gone entirely. An application may also check which version of Windows it is running on and refuse to start, or work strangely, if it does not recognise the new version number.

Security hardening in newer versions breaks older software for a similar reason. Newer systems turn off TLS 1.0 and 1.1 and weak cipher suites, remove SMB1 (an old file sharing protocol) and require stronger signatures. An old application that talks to a database or a file share using one of those will fail to connect, and the log message often mentions a protocol or handshake. The right answer is to update the application or its settings. Turning old security features back on for the whole server to help one application exposes every other service on it.

### Runtimes and frameworks

Applications built on a framework need the version they were built for. Several versions of .NET, Java and the Visual C++ runtimes can sit side by side, so installing a newer one does not replace the older one the application wants. An error such as "The application has failed to start because its side-by-side configuration is incorrect" usually means a particular Visual C++ runtime is missing. Read the Application event log: the error names the missing component. Check it against the vendor's list of required runtimes, and install exactly those versions in the architecture the application needs, rather than installing every runtime you can find.

### Compatibility mode and its limits

Windows can make itself look older to one program. Right-click the program, choose Properties and the Compatibility tab, or run the **Program Compatibility Troubleshooter**. These apply **shims**, small layers between the application and Windows that return the old answers. They are a workaround for a program you cannot change, not a fix, and they should be written down because the next person will not know the program depends on them. A setting that is hidden in one program's Properties dialog is easy to lose when the application is reinstalled, and then the same failure comes back with no explanation.

### Check what the vendor supports

Before blaming Windows, look at the vendor's list of **supported platforms**: the operating system versions they have tested. For LedgerApp, that list may show that the vendor supports the old Windows Server version and has a newer release for the new one. Running unsupported software on a server is allowed, but it should be a deliberate and documented decision, because the vendor may refuse to help, and the next update can break it. If the vendor has no supported release for the new version, that is a business decision for the owner of the application, and your job is to describe the risk clearly.

### In practice

On the new APP01, check the features and runtime versions that LedgerApp needs:

```powershell
Get-WindowsFeature NET-Framework-Core
[Environment]::Is64BitProcess
Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" | Select-Object Release
```

The first command shows whether the older .NET Framework 3.5 feature is installed (`Installed` as `True` or `False`). The second returns `True` in a 64-bit PowerShell session and `False` in a 32-bit one. The third reads the `Release` number of .NET Framework 4.x, which you compare with a table in Microsoft's documentation to learn the exact version.

- Read the error and the Application event log carefully: "side-by-side configuration is incorrect" suggests a missing C++ runtime, and `0xc000007b` suggests mixed 32-bit and 64-bit components.
- Reproduce the problem on a test machine or a snapshot before you change a production server.
- Try the smallest and most reversible fix first: install the missing runtime or feature, then try compatibility mode.
- For software that cannot be fixed, isolate it: a dedicated virtual machine with no internet access, and a plan to replace it.

### Common mistakes

- Turning security features back on or off server-wide to make one old application work.
- Installing the wrong architecture of a runtime (only x64 for a 32-bit application).
- Using compatibility mode as a permanent solution without recording it.
- Upgrading an application's host without checking the vendor's support list first.

### Key ideas

- 32-bit programs run on 64-bit Windows through WOW64, and the two architectures cannot load each other's DLLs.
- Newer Windows removes features and hardens security, which breaks older software; the answer is to fix or isolate the software, not to weaken the server.
- Runtimes are installed side by side, and the application needs the specific version and architecture it was built for.
- Compatibility mode is a recorded workaround; check the vendor's supported platforms first.

### Key terms

- **WOW64**: the subsystem that runs 32-bit programs on 64-bit Windows.
- **Compatibility mode**: a setting that makes Windows present an older environment to one program.
- **Shim**: a small compatibility layer between an application and Windows.
- **Supported platform**: an operating system version the vendor has tested and will support.

## Lesson 4: Service failures

On APP01, LedgerApp is not an icon that someone double-clicks: it is a Windows **service**, a program that starts with the server, runs in the background and has no window. When a service will not start, stops by itself or hangs, the application is down, and nobody sees an error on screen. The evidence is in the service settings and the event logs. By the end of this lesson you should be able to read a service's configuration, interpret the common start errors, find the matching log entries and fix the cause instead of just restarting it.

### What a service is made of

The **Service Control Manager (SCM)** is the part of Windows that starts, stops and watches services. For each service it keeps a few settings that you need to know:

- **Status**: Running or Stopped, which is what it is doing now.
- **Start type**: Automatic (start with Windows), Automatic (Delayed Start) (start a short while after boot, once the essential services are up), Manual (start only when something asks) or Disabled (never start).
- **Log on account**: the account the service runs as, which decides what it may access (lesson 2).
- **Path to the executable**: the program file and its command-line arguments.
- **Dependencies**: services that must be running first.

A service that will not start has a problem in one of those five places, or in the application's own configuration. It helps to picture what the SCM does when you press Start. It checks the dependencies and starts any that are stopped, logs on with the stored account and password, launches the executable, and then waits for the program to report that it is running. The wait has a limit, 30 seconds by default for most services, and a program that does heavy work before reporting in, such as loading a large database, can exceed it even when nothing is wrong. A fault at any of those steps ends in a different error, and the error says which step it was, which is how the error number lets you tell them apart. Delayed start only changes when the SCM begins this sequence after boot; it never repairs a step that fails.

### Why a service fails to start

When you press Start and nothing happens, the cause is nearly always one of a short list. The executable path is wrong or the file has been moved or deleted, so the SCM has nothing to launch. The log on account's password has changed or expired, or the account is locked out or disabled, so the logon fails. The service depends on another service that is not running. A **port** it needs is already used by another program, so it cannot listen. Or the application's configuration file is damaged or missing a value, and the program exits straight away.

The error number you get names the category. **Error 1053**, "The service did not respond to the start or control request in a timely fashion", means the service did not tell the SCM that it was ready within the time limit, because it was too slow or crashed while starting. **Error 1069**, "The service did not start due to a logon failure", means the log on account was refused. **Error 1068**, "The dependency service or group failed to start", points to a dependency. Write down the number, because it is half of your diagnosis, and search for it together with the service's name before changing anything.

### Reading the System log

Every service state change is recorded by the Service Control Manager in the **System** log. The ones to look for are:

| Event ID | What it tells you |
| --- | --- |
| 7000 | The service failed to start, with the error |
| 7001 | The service depends on another that failed to start |
| 7009 | The service timed out waiting for it to connect |
| 7023 | The service terminated with an error |
| 7024 | The service terminated with a service-specific error |
| 7031 and 7034 | The service terminated unexpectedly (7031 also says what recovery action was taken) |

The System log is therefore the first place to look after a failed start, because the SCM writes to it whether or not the application itself manages to log anything. Each event also carries the service's display name and the error text, so a single query can answer which service failed and how. Match the event to the time you tried to start the service, then read the application's own errors in the **Application** log or its own log folder for the same minutes. The System log says that the service stopped and by which code; the application log usually says why.

### Recovery options, and their trap

On the **Recovery** tab of a service you choose what Windows does after the first, second and later failures: restart the service, run a program or restart the computer. It is a useful safety net for services that fail rarely. It is also a trap. A service that crashes every ten minutes and restarts itself every time looks "up" to everyone, while users lose their work. Check the recovery settings (`sc.exe qfailure <name>`) and the number of 7031 and 7034 events before you decide the service is healthy. A burst of those events at regular intervals is the signature of a service that is being restarted over and over.

### In practice

On APP01, look at LedgerApp's settings, try to start it and read the evidence:

```powershell
Get-Service LedgerApp | Format-List Name, Status, StartType, DependentServices, ServicesDependedOn
Get-CimInstance Win32_Service -Filter "Name='LedgerApp'" | Select-Object PathName, StartName, State
Start-Service LedgerApp
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'} -MaxEvents 10
sc.exe qfailure LedgerApp
```

The first two commands show the settings: its status, its start type, the services it needs and the services that need it, then the executable path and the log on account. `Start-Service` reproduces the failure and prints the error, which you note. `Get-WinEvent` then lists the last ten service control events. `sc.exe qfailure` shows the recovery actions.

- Check each item in turn. Is `PathName` a file that exists? Is the account enabled, unlocked, in possession of the **Log on as a service** right and using the current password? Do the services in `ServicesDependedOn` run? Start them first, from the bottom of the chain up.
- If a port is the issue, find who owns it with `netstat -ano | findstr :<port>` and then `Get-Process -Id <pid>`.
- If the application supports it, run it in a console window, which shows messages that the service mode hides.
- Note the original settings before you change them.

### Common mistakes

- Setting a failing service to Automatic and assuming that fixed it.
- Changing the log on account to `LocalSystem` because that is easier than finding the permission problem.
- Killing a hung process again and again without reading the log that explains the hang.
- Not noting the service's original settings before changing them.

### Key ideas

- A service has a status, start type, log on account, executable path and dependencies, and a start failure lies in one of them or in the application's configuration.
- Errors 1053, 1069 and 1068 point to a timeout, a logon failure and a dependency respectively.
- The System log (events such as 7000, 7001, 7023, 7031, 7034) says that it failed; the application log says why.
- Recovery options can hide a recurring crash, so check them and the event counts.

### Key terms

- **Service Control Manager**: the Windows component that starts, stops and monitors services.
- **Start type**: when and whether a service starts automatically.
- **Recovery options**: actions Windows takes when a service fails.
- **Log on as a service**: the user right an account needs to run a service.

## Lesson 5: Logs and crash data

You have restarted LedgerApp twice and it died both times, and Omar needs to know what is wrong. When an application fails and nobody saw why, the logs and crash data are the only record. Reading them calmly, in time order, turns guessing into evidence. By the end of this lesson you should be able to find the log entries for a crash, read the fields that matter, understand what a dump file is, and write a ticket that records the cause and how to stop a repeat.

### Where Windows records failures

**Event Viewer** is the console that shows event logs. It groups them as **Windows Logs** (Application, Security, System and others) and **Applications and Services Logs**, which hold logs for specific components. Programs that crash leave two kinds of entry in the **Application** log. **Application Error**, event ID 1000, records that a program crashed, and **Application Hang**, event ID 1002, records that it stopped responding and was closed. Both name the **faulting application**, the **faulting module** (the file inside it where the failure happened), their versions, an **exception code** and the time.

The same crash may also create a report through **Windows Error Reporting (WER)**, the feature that gathers crash information. Reports are kept in folders under `C:\ProgramData\Microsoft\Windows\WER`, and with the right settings they include a **dump file**, a `.dmp` file holding the memory of the program at the moment it died. Applications also keep their own logs: in their installation folder, in `ProgramData`, in the IIS logs for a web application, or in a database's error log. The vendor's manual lists the locations, and the answer is often more informative than anything in Event Viewer.

### Reading the timeline

Whatever the log, start with time. Find when the failure first happened, then read the entries just before it. The first error is usually the cause, and the entries after it are consequences: a database that went away, a service that depended on it, an application that timed out. If you read from the newest, you see the effects first and may spend an hour fixing one of them. Compare the first error's time with the change log from lesson 1, because a failure that starts the minute after a change points at it.

### What the fields tell you

The **exception code** says how the process failed, not why. `0xc0000005` is an access violation: the program touched memory it was not allowed to. `0xc0000409` is a stack buffer overrun that Windows stopped. `0xc000007b` means a wrong format when loading a file. The code helps you describe the failure and search for it, but it rarely names the fix.

The **faulting module** and its **version** are more useful. If the module is a file that belongs to the application and its version is the new one installed yesterday, the update is the cause. If it is a Windows component, a driver, or a file from another vendor, such as a security product's driver that hooks into every program, the next question is who put it there and when. A module from a different vendor that appeared recently is a strong lead.

### Dump files

A dump file lets a developer or a skilled support engineer open the program as it was when it crashed, using a debugger such as **WinDbg**, and read the **stack**, the chain of function calls that led to the crash. Most support work does not need this: the event details, the application's log and the timeline are usually enough. Keep dump files anyway, because the vendor may ask for them, and because a dump taken during the failure shows what the program was doing at that moment, which a log written afterwards cannot recover.

### Handling logs and dumps carefully

Logs and dumps are evidence, and they can also be sensitive. A dump contains whatever was in memory, which can include passwords, tokens and personal data, and application logs often record user names and the text of requests. Before you send one to a vendor or paste it into a chat channel, check what it holds, and share it only with the people who need it. Keep a copy of the logs and any dump before restarting, reinstalling or clearing anything, because those steps can overwrite the evidence. A busy server rotates its logs, so an entry that is visible now may be gone by tomorrow.

### Closing the ticket

A ticket that says "restarted and it works" is a promise that the same call will come back next month. Be specific about the evidence, so that someone who was not there can follow your reasoning: quote the event ID, the time and the faulting module, not just "it crashed". Finish with the **cause** (the first error and what led to it), the **fix** and what would prevent a repeat: a monitoring alert on the service, a change-control step that checks the dependency, or a documented runtime requirement.

### In practice

For LedgerApp, pull the last day of crash events and the last six hours of errors from APP01:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Application'; Id=1000,1002; StartTime=(Get-Date).AddDays(-1)} |
    Select-Object TimeCreated, Id, Message | Format-List
Get-WinEvent -FilterHashtable @{LogName='System'; Level=1,2; StartTime=(Get-Date).AddHours(-6)} -MaxEvents 30
```

The first command lists crash and hang events from the Application log in the last 24 hours, with their messages; the second lists the Critical (level 1) and Error (level 2) events from the System log in the last six hours. Filtering by time and level keeps the output readable; widen to Warning only when you need more.

- Copy the faulting application, module, version, exception code and time into the ticket.
- Find the first error in the sequence, not the last.
- Save the logs and dump files before you act.
- Write the cause, the fix and the prevention when you close.

### Common mistakes

- Clearing the event log to start fresh before saving it.
- Reading only the newest error instead of the first one.
- Sending full dump files or logs to a vendor or chat channel without checking what they contain.
- Closing the ticket without writing the cause, which guarantees the same call next month.

### Key ideas

- Crashes appear in the Application log as events 1000 (error) and 1002 (hang), and WER keeps reports and optional dump files.
- Read in time order: the first error is the cause and later ones are consequences.
- The faulting module and its version are better clues than the exception code.
- Save evidence before acting, handle dumps and logs as sensitive, and close tickets with the cause, the fix and the prevention.

### Key terms

- **Event Viewer**: the tool that shows Windows and application event logs.
- **Windows Error Reporting**: the feature that collects crash information and dump files.
- **Dump file**: a file holding the memory of a process at the time it crashed.
- **Faulting module**: the file in which a crash occurred.
- **Exception code**: a number describing the type of error that stopped a process.
