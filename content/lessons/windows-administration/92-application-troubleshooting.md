# Module 92: Application Troubleshooting

"The application is broken" is one of the most common tickets in IT, and one of the vaguest. Applications fail for a handful of repeatable reasons: something they depend on is missing, they are not allowed to reach something, they do not match the operating system, their service is not running, or they crashed and left evidence. This module gives you a method to find which one, starting with the question every good troubleshooter asks: what changed?

## Lesson 1: Dependencies

An application rarely works alone. It needs other software, services, files, names and network paths, and if any one of them goes missing the application fails, often with an unhelpful message.

### Key ideas
- A **dependency** is anything the application needs in order to run: a runtime such as .NET or the Visual C++ redistributable, a database, another Windows service, a DLL, a configuration file, a network share, a certificate, or a DNS name.
- Dependencies can be **local** (files and services on the same server) or **remote** (a database server, an API, a license server).
- **Start with what changed.** Check recent updates, installs, uninstalls, configuration edits and certificate renewals. Most "it stopped working" problems follow a change within the last day or two.
- Windows services list their own dependencies on the **Dependencies** tab of the service's properties, and `sc qc <service>` shows them in a console.
- Missing DLL or runtime errors name the file. A runtime error such as "The application was unable to start correctly" often means a runtime is missing or the wrong version.
- Remote dependencies fail in layers: **name** (DNS), **path** (network and firewall), **port** (the service is listening), then **credentials** (the account is allowed in).

### In practice
```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-Service -Name LedgerApp | Select-Object Name, Status, StartType
sc.exe qc LedgerApp
Resolve-DnsName sql01.contoso.local
Test-NetConnection sql01.contoso.local -Port 1433
```

- Ask the user or the change log: what was different yesterday?
- Draw the dependency chain on paper: application, service account, database, network, name. Test each link from the application server itself, not from your own desk.
- Check the application's own documentation for its prerequisites and compare them with what is installed (`Get-Package`, Programs and Features or `winget list`).
- Compare with a working server when you have one. A difference is a lead.

### Common mistakes
- Testing connectivity from your workstation instead of from the server that runs the application.
- Reinstalling the application before checking what it depends on.
- Assuming the error message names the real cause. It usually names where the failure appeared.
- Not recording the dependency list afterwards, so the next outage starts from zero.

### Key terms
- **Dependency**: something an application needs in order to start or work.
- **Runtime**: the shared software, such as .NET, that applications built on it need installed.
- **DLL**: a dynamic link library, a file of code that applications load.
- **Change log**: the record of what was changed, when and by whom.

## Lesson 2: Permission problems

An application can be installed, running and connected, and still fail because some account is not allowed to do something. These failures often look like missing files or random errors, but the cause is access.

### Key ideas
- Every running process runs as an **account**: the signed-in user, or for a service its **log on as** account (such as `LocalSystem`, `NetworkService`, a named account or a **gMSA**). What matters is the account the process runs as, not the one you log on with.
- Access to files and folders is the **NTFS permissions** on the object, combined with the **share permissions** when reached over the network. The stricter of the two wins for network access.
- Common victims: the application's **data folder, log folder or temp folder**, a registry key, a certificate private key, a database login, or a network share.
- **Access denied** (error 5) names the problem directly; other symptoms are subtler, such as a program that starts but cannot save, or a file that "does not exist" because the account cannot see it.
- **User Account Control (UAC)** and running as administrator change what a process can do. An application that worked as an administrator may fail as a standard user.
- **Antivirus and endpoint security** can also block an application from writing files or loading components, and look like a permission problem.
- A permission change, a moved folder, a password change on a service account, or a removed group membership all commonly cause "it stopped working" the next day.

### In practice
```powershell
Get-Acl D:\LedgerApp\Data | Format-List
icacls D:\LedgerApp\Data
Get-CimInstance Win32_Service -Filter "Name='LedgerApp'" | Select-Object Name, StartName
whoami /groups
```

- Find which account the service uses (`StartName`), then check that account's permissions on the data folder with `icacls` or the **Security** tab, using **Effective Access**.
- Use **Process Monitor** from Sysinternals and filter for `ACCESS DENIED` results to see exactly which path and which account failed.
- If a group grants the access, check that the account is still in the group and that the user or service has signed in again since the change; tokens do not update until then.
- Grant the **minimum** access needed (usually Modify on the data folder), not Full Control for Everyone.

### Common mistakes
- Fixing the problem by giving **Everyone Full Control**, or making the service run as an administrator.
- Checking your own permissions instead of the service account's.
- Forgetting that a restart of the service or a fresh sign-in is needed after a group change.
- Changing permissions on a folder without noting the original values, so the change cannot be undone.

### Key terms
- **NTFS permissions**: the access rules stored on files and folders.
- **Service account**: the account a service runs as.
- **UAC**: User Account Control, which limits what processes can do without elevation.
- **Process Monitor**: a Sysinternals tool that records file, registry and process activity.
- **Effective access**: the permissions an account really has after groups and denies are combined.

## Lesson 3: Compatibility issues

Software written for an older version of Windows, or for a different architecture, may not run correctly on a newer one. Compatibility problems often appear after an upgrade, a migration to a new server, or a Windows update.

### Key ideas
- **Bitness**: 32-bit applications run on 64-bit Windows through the WOW64 layer. They use `C:\Program Files (x86)` and a separate view of part of the registry. A 32-bit application cannot load a 64-bit DLL, nor the reverse.
- **Version checks**: an old installer or program may check for a specific Windows version and refuse to run, or behave oddly.
- **Removed or changed features**: some components are no longer included or are off by default, such as older .NET Framework versions (installed as a feature), legacy protocols, 16-bit installers or old drivers.
- **Runtimes and frameworks**: an application built for a specific .NET, Java or C++ runtime version may need that version installed side by side.
- **Security hardening** can break older software. Examples are TLS 1.0 and 1.1 and weak ciphers turned off, SMB1 removed, or stricter signing requirements.
- **Compatibility mode** (right-click the program, Properties, Compatibility) and the **Program Compatibility Troubleshooter** apply shims that make Windows behave like an older version. They are a workaround, not a fix.
- Check the software vendor's **supported platforms** list before blaming Windows. Running unsupported software on a server should be a decision, documented.

### In practice
```powershell
Get-WindowsFeature NET-Framework-Core
[Environment]::Is64BitProcess
Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" | Select-Object Release
```

- Read the error and the Application event log: "side-by-side configuration is incorrect" usually means a missing C++ runtime, and a 0xc000007b error often means mixed 32-bit and 64-bit components.
- Reproduce the problem on a test machine or snapshot before changing a production server.
- Try the fix that is smallest and most reversible first: install the missing runtime or feature, then compatibility mode.
- For software that cannot be fixed, isolate it: a dedicated virtual machine, no internet access, and a plan to replace it.

### Common mistakes
- Turning security features back on or off server-wide to make one old application work.
- Installing the wrong architecture of a runtime (installing only x64 for a 32-bit application).
- Using compatibility mode as a permanent solution without recording it.
- Updating an application's host without checking the vendor's support list first.

### Key terms
- **WOW64**: the subsystem that runs 32-bit programs on 64-bit Windows.
- **Compatibility mode**: a setting that makes Windows present an older environment to one program.
- **Shim**: a small compatibility layer between an application and Windows.
- **Supported platform**: an operating system version the vendor has tested and will support.

## Lesson 4: Service failures

Many server applications run as Windows **services**: programs that start without a signed-in user. When a service will not start, stops by itself or hangs, the application is down. The service control tools and the event logs usually say why.

### Key ideas
- A service has a **status** (Running, Stopped), a **start type** (Automatic, Automatic (Delayed Start), Manual, Disabled), a **log on account**, a **path to its executable** and a list of **dependencies**.
- Typical startup failures: the executable path is wrong or the file is missing, the log on account's password changed or the account is locked, the service depends on another service that is not running, a required port is already in use, or the application's own configuration is invalid.
- **Error 1053** ("The service did not respond to the start or control request in a timely fashion") means the service did not signal readiness within the timeout, often because it was slow or crashed during start. **Error 1069** means a logon failure. **Error 1068** means a dependency failed to start.
- **Recovery options** on a service (first, second and subsequent failures) can restart the service or run a program automatically. They are useful as a safety net but can hide a recurring crash.
- The **System** log records service control events (such as event ID 7000, 7001, 7023, 7024, 7031 and 7034), and the **Application** log usually has the application's own errors.
- **Delayed start** helps when a service must wait for others, but it is not a fix for a broken dependency.

### In practice
```powershell
Get-Service LedgerApp | Format-List Name, Status, StartType, DependentServices, ServicesDependedOn
Get-CimInstance Win32_Service -Filter "Name='LedgerApp'" | Select-Object PathName, StartName, State
Start-Service LedgerApp
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'} -MaxEvents 10
sc.exe qfailure LedgerApp
```

- Try to start the service and note the exact error message and number; then look up the matching event in the System log for the same minute.
- Check the dependencies tab and start the chain from the bottom up.
- If the log on account is a user account, check it is enabled, not locked, has the right to **Log on as a service**, and has the current password.
- If a port is in use, find the process with `netstat -ano | findstr :<port>` and `Get-Process -Id <pid>`.
- Run the application in a console (if it supports it) to see messages the service hides.

### Common mistakes
- Setting a failing service to Automatic and assuming that fixed it.
- Changing the log on account to `LocalSystem` because it is easier than finding the permission problem.
- Killing a hung process repeatedly without reading the log that explains the hang.
- Not noting the service's original settings before changing them.

### Key terms
- **Service Control Manager**: the Windows component that starts, stops and monitors services.
- **Start type**: when and whether a service starts automatically.
- **Recovery options**: actions Windows takes when a service fails.
- **Log on as a service**: the user right an account needs to run a service.

## Lesson 5: Logs and crash data

When an application fails and nobody saw why, the logs and crash data are the only record. Reading them calmly, in time order, turns guesswork into evidence.

### Key ideas
- **Event Viewer** holds **Windows Logs** (Application, System, Security) and **Applications and Services Logs** for specific components. Application crashes appear in the **Application** log as **Application Error** (event 1000) and **Application Hang** (event 1002), which name the faulting module and the exception code.
- **Windows Error Reporting (WER)** collects reports and, with settings, **dump files** (`.dmp`) that contain the memory of a crashed process. A report folder lives under `C:\ProgramData\Microsoft\Windows\WER`.
- **Application-specific logs** are often in the application's own folder, in `ProgramData`, in IIS logs, or in a database's error log. The manual or the vendor lists their location.
- A **timeline** matters: note when the failure began, then read the events just before it. The first error is usually the cause; later ones are consequences.
- **Exception codes** such as `0xc0000005` (access violation) and `0xc0000409` (stack buffer overrun) describe how the process failed, not why. The **faulting module** and **version** are better clues: a faulting DLL from a recently changed component points to the change.
- Dump files can be opened with **WinDbg** to see the stack, but for most support work the event details, the application log and the time correlation are enough.
- Logs can contain **sensitive data**: passwords, tokens and personal information. Handle and share them with care.

### In practice
```powershell
Get-WinEvent -FilterHashtable @{LogName='Application'; Id=1000,1002; StartTime=(Get-Date).AddDays(-1)} |
    Select-Object TimeCreated, Id, Message | Format-List
Get-WinEvent -FilterHashtable @{LogName='System'; Level=1,2; StartTime=(Get-Date).AddHours(-6)} -MaxEvents 30
```

- Filter by time and by level (Critical and Error) so the log is readable; then widen to Warning.
- Copy the faulting application, module, version and exception code into the ticket, with the time.
- Keep a copy of the logs and any dump file before restarting or reinstalling, because those steps can overwrite the evidence.
- Finish the ticket with the **cause**, the **fix**, and what would prevent a repeat, such as a monitoring alert or a change-control step.

### Common mistakes
- Clearing the event log "to start fresh" before saving it.
- Reading only the newest error instead of the first one.
- Sending full dump files or logs to a vendor or chat channel without checking what they contain.
- Closing the ticket without writing the cause, which guarantees the same call next month.

### Key terms
- **Event Viewer**: the tool that shows Windows and application event logs.
- **Windows Error Reporting**: the feature that collects crash information and dump files.
- **Dump file**: a file holding the memory of a process at the time it crashed.
- **Faulting module**: the file in which a crash occurred.
- **Exception code**: a number describing the type of error that stopped a process.
