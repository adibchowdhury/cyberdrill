# Module 83: Sysinternals Suite

When a server is slow, a process will not die or a file keeps getting locked, the built-in tools often show only part of the picture. The **Sysinternals** suite is a free set of tools from Microsoft that shows what Windows is really doing: which processes run, what they touch, what starts at boot and which connections are open. This module covers Process Explorer, Process Monitor, Autoruns, TCPView and PsTools, and how to use them together to solve problems.

## Lesson 1: Process Explorer

**Process Explorer** is a more detailed Task Manager. It shows the tree of processes, who started each one, what files and registry keys they hold open and how much CPU and memory they use.

### Key ideas
- The **process tree** shows parent and child relationships. If `winword.exe` starts `powershell.exe`, you can see that at a glance, which Task Manager's flat list does not show clearly.
- The **lower pane** can show **DLLs** loaded by the selected process or the **handles** it holds open (files, registry keys, mutexes). Handles answer the question "what is holding this file open?"
- **Find > Find Handle or DLL** searches every process for a file name. This is the quick way to find the program that blocks a delete with "file in use".
- Colours mark types: services, your own processes, and processes whose image is **packed** or newly started. Colours help you spot the odd one out.
- **Options > VirusTotal.com > Check VirusTotal.com** submits file hashes to an online service and shows a score. This sends hashes outside your network, so check your policy first.
- **Verify Image Signatures** shows whether a file has a valid digital signature and who signed it. An unsigned process pretending to be a Windows component is a warning sign.
- Right-click a process to see **Properties**, including the full path, the command line, the user and the **Threads** and **TCP/IP** tabs. The **Kill Process Tree** option ends a process and its children.
- You can **replace Task Manager** with Process Explorer from the Options menu, so Ctrl+Shift+Esc opens it.

### In practice
- A drive will not eject, or a folder will not delete. Run Process Explorer as administrator, use **Find Handle**, type the folder name and read which process has it open. Close that program normally if possible.
- A server runs at 100% CPU. Sort by CPU, find the process, open its **Threads** tab to see which thread is busy and its start address.
- A process named `svchost.exe` shows high memory. Hover over it to see which services it hosts, and decide which service to investigate.
- Check the **path**: the real `svchost.exe` runs from `C:\Windows\System32`. The same name from a user folder is suspicious.

### Common mistakes
- Running as a standard user and getting incomplete information. Run it elevated.
- Killing a process without checking what it is. Ending a critical system process can crash the server.
- Trusting the name of a process instead of its path and signature.
- Uploading hashes to an external service without checking whether policy allows it.

### Key terms
- **Process tree**: the parent and child relationship between running processes.
- **Handle**: a reference a process holds to a file, registry key or other object.
- **DLL**: a library of code loaded into a process.
- **Digital signature**: a mark that shows who published a file and that it has not changed.
- **Command line**: the exact text used to start a process, including its arguments.

## Lesson 2: Process Monitor

**Process Monitor** (ProcMon) records activity as it happens: every file, registry, process and network event, with the process that caused it and the result. It is the tool to use when the question is "what is this program actually doing?"

### Key ideas
- ProcMon captures events in real time and can produce **millions of events** in minutes. Use filters or the capture will be too large to read.
- Each row shows the **time**, **process name**, **operation** (for example `CreateFile`, `RegOpenKey`), **path** and **result** (for example `SUCCESS`, `NAME NOT FOUND`, `ACCESS DENIED`).
- **Filters** are the main skill. Use **Filter > Filter** to include only what you need: `Process Name is app.exe`, `Result is ACCESS DENIED`, or `Path contains \Temp\`. **Exclude** rules remove noise.
- Two results tell you most: **ACCESS DENIED** means a permissions problem, and **NAME NOT FOUND** means the program looked for something that does not exist. Many NAME NOT FOUND results are normal, because programs probe several locations, so look at the last ones before an error.
- The **Process Tree** (Tools menu) shows the processes seen during capture. **Process Activity Summary** and **File Summary** group the data.
- **Properties** on an event shows the **stack**, which points to the module that made the call. Programmers use this, but administrators can use it to see which DLL caused an action.
- You can save a capture as a `.PML` file and send it to someone else to review. Captures can contain file names, user names and paths, so treat them as sensitive.
- **Boot logging** (Options > Enable Boot Logging) records activity from early startup, which helps with slow logons and boot problems.

### In practice
- An application says "Cannot save settings". Start ProcMon, clear the log, reproduce the error, stop capture, filter on the application's process and `Result is ACCESS DENIED`, and read the path it could not write. The fix is usually a permission or a path.
- A program fails to start with no message. Filter on its name and look for the last `NAME NOT FOUND` for a DLL or config file just before it exits.
- A logon is slow. Enable boot logging, restart, and find the time gaps between events.
- Stop the capture (Ctrl+E) when you have reproduced the problem. Do not leave it running for hours.

### Common mistakes
- Capturing everything and trying to scroll through it, instead of filtering.
- Treating every NAME NOT FOUND as an error.
- Leaving capture running until the disk or memory fills.
- Sharing a capture file without checking what it contains.
- Forgetting to clear the log before reproducing the problem, so old events hide the new ones.

### Key terms
- **Process Monitor**: a Sysinternals tool that records file, registry, process and network activity.
- **Event**: one recorded operation, such as opening a file.
- **Filter**: a rule that includes or excludes events from the display.
- **ACCESS DENIED**: a result showing a permissions failure.
- **PML file**: the file format ProcMon uses to save a capture.

## Lesson 3: Autoruns

**Autoruns** lists everything that starts automatically when Windows boots or a user signs in: startup folders, Run keys, services, drivers, scheduled tasks, browser add-ons and many more locations. It is the best tool for finding what is starting that should not be.

### Key ideas
- Windows has **many autostart locations**, far more than the Startup folder and the Run registry keys. Autoruns checks them all and shows them in tabs such as **Logon**, **Services**, **Drivers**, **Scheduled Tasks** and **Everything**.
- Each entry shows the **name**, **publisher**, **image path** and **time stamp**. A missing publisher or a path in a temp folder is worth a closer look.
- **Options > Hide Microsoft Entries** and **Hide Windows Entries** remove the normal items so you see what third parties added.
- **Options > Verify Code Signatures** checks signatures. Entries that are unsigned or fail verification appear highlighted.
- **Yellow** entries are ones where the file is missing (the startup entry exists but the file does not). **Pink** entries have no valid signature or publisher. These are starting points for investigation, not proof of a problem.
- **Unticking** an entry disables it without deleting it, so you can undo the change. Deleting removes the entry.
- **Compare** lets you save a snapshot and compare it with a later one, which shows what changed after installing software.
- Autoruns can open a **different system's** data with the offline option, using a Windows folder from another disk. This helps when a machine will not boot.
- A command-line version, **autorunsc**, can export the list to a file and run across many computers.

### In practice
- A laptop takes minutes to reach a usable desktop. Open Autoruns as administrator, hide Microsoft entries, and untick the nonessential items one at a time or in small groups, restarting between tests.
- After removing a piece of unwanted software, check Autoruns for leftover scheduled tasks or services that still start.
- Take a baseline of a clean server build, then compare it each quarter to find unauthorised persistence.
- Export entries to a file for a record:

```cmd
autorunsc.exe -a * -c -h -s > C:\Temp\autoruns.csv
```

The switches select all categories, write CSV output, show file hashes and check signatures.

### Common mistakes
- Disabling a driver or service you do not recognise without researching it first, which can stop the machine booting.
- Assuming everything with a valid signature is safe. A signed file can still be unwanted.
- Running Autoruns without elevation and missing entries.
- Deleting entries instead of unticking them, which removes the easy undo.

### Key terms
- **Autostart location**: a place in Windows that causes software to run at boot or sign-in.
- **Persistence**: a way for software to run again after a restart.
- **Baseline**: a saved snapshot of a known good state.
- **Publisher**: the company named in a file's digital signature.
- **autorunsc**: the command-line version of Autoruns.

## Lesson 4: TCPView

**TCPView** shows every TCP and UDP connection and listening port on the computer, with the process that owns each one. It is a live view of the same information that `netstat` prints once.

### Key ideas
- Each row shows the **process**, **protocol**, **local address and port**, **remote address and port** and the **state**, such as `ESTABLISHED`, `LISTENING`, `TIME_WAIT` or `CLOSE_WAIT`.
- **Listening** entries show which services accept connections. A server should listen only on ports it needs. An unexpected listener is worth investigating.
- **Established** entries show active connections and where they go. The remote address tells you which server a program is talking to.
- The display **updates live**. New connections appear in green and closing connections in red, so you can see short-lived connections as they happen.
- You can **resolve addresses** to names, and **end a connection** or **close the process** from the right-click menu.
- **CLOSE_WAIT** in large numbers can mean an application is not closing its connections. **TIME_WAIT** is normal after a connection closes.
- The command line has an equivalent. `tcpvcon` prints the same data in a console, and PowerShell has built-in cmdlets:

```powershell
Get-NetTCPConnection -State Established |
    Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess
Get-Process -Id 4321
```

### In practice
- A user reports that an application cannot connect. Open TCPView, find the application and check whether it shows `SYN_SENT` with no reply (a firewall or a down server) or no row at all.
- You see an unfamiliar process connecting to an external address. Check the process path and signature in Process Explorer, and the destination address with your security team.
- Before opening a firewall port, check what listens on it. Confirm the correct process owns the port.
- Compare the listening ports with the server's documented roles. A file server that listens on a database port needs an explanation.

### Common mistakes
- Treating every external connection as an attack. Many are updates, telemetry or normal cloud traffic.
- Looking at the remote address only, without checking the process that owns the connection.
- Ending connections on a production server without understanding the impact.
- Forgetting that the view shows a moment in time: an intermittent connection may not be present when you look.

### Key terms
- **Listening port**: a port where a service waits for incoming connections.
- **Established**: a state meaning a TCP connection is open.
- **TIME_WAIT**: a normal state after a connection closes.
- **CLOSE_WAIT**: a state where the remote side closed but the local application has not.
- **Owning process**: the process responsible for a connection.

## Lesson 5: PsTools

**PsTools** is a set of command-line utilities that manage processes and systems, locally or remotely. Many of their jobs can now also be done with PowerShell remoting, but the tools are still common in scripts and on older systems.

### Key ideas
- The main tools are **PsExec** (run a program on another computer), **PsList** (list processes), **PsKill** (end a process), **PsService** (view and control services), **PsLoggedOn** (see who is signed in), **PsInfo** (system information), **PsShutdown** (shut down or restart) and **PsGetSid** (translate between names and SIDs).
- **PsExec** runs commands remotely without installing software first. It connects over SMB, copies a small service to the target, runs your command and removes it. It needs administrative rights on the target.
- With `-s`, PsExec runs the program as the **SYSTEM** account. This is useful for testing how a service sees a file or registry key, and is also why attackers use it. Many security tools flag PsExec activity, so expect alerts and tell your security team when you use it.
- `-i` runs the program in an interactive session, and `-u` and `-p` pass credentials. Credentials passed this way travel unencrypted unless the connection is protected, so avoid `-p` on untrusted networks, and prefer running as your own admin account.
- The tools accept a **list of computers** (`@file`) to run against many machines.
- **Accepting the licence**: the first run shows an end-user licence agreement. Use `-accepteula` in scripts so they do not hang.
- Remote use needs the **admin share** and **file and printer sharing** reachable on the target, plus Remote Registry for some tools. A firewall that blocks SMB stops them.

### In practice
```cmd
psexec.exe \\HQ-FS01 -accepteula ipconfig /all
pslist.exe \\HQ-FS01 -accepteula
pskill.exe \\HQ-FS01 -accepteula notepad
psloggedon.exe \\HQ-FS01 -accepteula
psexec.exe -accepteula -s -i cmd.exe
```
- The first line runs `ipconfig /all` on HQ-FS01. The last opens a command prompt as SYSTEM on the local machine, to test what the SYSTEM account can see.
- For new work, the PowerShell equivalents are `Invoke-Command`, `Get-Process -ComputerName` (Windows PowerShell only) and `Enter-PSSession`. Use them where remoting is enabled, and keep PsTools for cases where it is not.
- Write down which servers you used PsExec on and why, in case the security team asks.

### Common mistakes
- Running PsExec with a domain admin account from a workstation, which leaves that credential's logon on a less trusted machine.
- Passing a password on the command line, where it appears in history and logs.
- Forgetting `-accepteula` in a script, so it waits for a prompt that never comes.
- Using `pskill` on a process without checking what it does.
- Leaving PsExec on servers and not telling the security team.

### Key terms
- **PsTools**: a set of Sysinternals command-line tools for local and remote administration.
- **PsExec**: a tool that runs a program on another computer.
- **SYSTEM account**: the built-in account used by Windows services and the operating system.
- **Admin share**: a hidden share, such as `ADMIN$`, used for administration.
- **SID**: the unique identifier Windows uses for a user, group or computer.
