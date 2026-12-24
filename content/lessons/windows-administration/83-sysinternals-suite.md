# Module 83: Sysinternals Suite

When a server is slow, a process will not die or a file keeps getting locked, the built-in tools often show only part of the picture. The **Sysinternals** suite is a free set of tools from Microsoft that shows what Windows is really doing: which processes run, what they touch, what starts at boot and which connections are open. This module covers Process Explorer, Process Monitor, Autoruns, TCPView and PsTools, and how to use them together to solve problems. One case runs through all five lessons: a shipping PC called SHIP-PC07, where a label-printing program named ShipLabel crashes without a message, and a browser toolbar that staff removed twice keeps coming back after every restart.

## Lesson 1: Process Explorer

Task Manager tells you that something is using 90% of the CPU. It does not tell you who started it, which files it has open, or whether it is the real program or a copy pretending to be one. On SHIP-PC07, the first question is simple: what is actually running, and does any of it look wrong? **Process Explorer** is a more detailed Task Manager made for those questions. By the end of this lesson you should be able to read the process tree, find what is holding a file open, check whether a process is genuine, and end a process safely.

### Reading the process tree

Every process on Windows is started by another process, its **parent**. Task Manager's default view mixes everything into one flat list, but Process Explorer shows the parent and child relationship as a tree, with children indented under the parent. This matters because the relationship tells a story. When a user opens a Word document and `winword.exe` starts `powershell.exe`, the tree shows the PowerShell window hanging under Word. That is unusual for a normal day and is one of the things to look for when you suspect a malicious document. A process whose parent has already exited shows at the left with no parent, which is normal for some programs but worth a glance.

The top window lists processes with their owning accounts, CPU and memory. The colours help you find the odd one out: services, your own processes and newly started or changed processes each have a colour, which you can see in the Options menu. A process that briefly flashes into the list and out again is a new one starting.

### The lower pane: handles and DLLs

Select a process and the lower window shows more, depending on its mode. In **DLL mode** it lists the **DLLs**, which are libraries of code the process has loaded. In **handle mode** it lists the **handles**: references the process holds to files, registry keys and other objects. A handle is how a program says "I am using this." Handles are the answer to a familiar frustration: you try to delete a folder and Windows says the file is in use, without saying by whom.

To find out, use **Find > Find Handle or DLL**, type part of the file or folder name, and Process Explorer searches every process. It lists each process that has a matching handle. You can then close that program normally. Microsoft describes this as the tool's main strength: it shows which processes have particular handles open or DLLs loaded, which also helps track down DLL version problems and handle leaks.

### Is this process what it claims to be?

A name can be copied. Malware often names itself `svchost.exe` or `explorer.exe`, because those names look normal. Process Explorer gives you better checks than the name.

First, the **path**. Right-click a process and choose Properties to see the full path and the command line, which is the exact text used to start it. The real `svchost.exe` runs from `C:\Windows\System32`. The same name running from a user's Downloads folder is suspicious.

Second, the **digital signature**. A digital signature shows who published a file and that it has not been altered since. Turn on **Options > Verify Image Signatures** and Process Explorer adds a Verified Signer column. A process claiming to be a Windows component with no valid signature is a warning sign. A signature does not prove that a file is safe, since signed programs can still be unwanted, but a missing one on something that should be signed is a strong clue.

Third, **VirusTotal**. Under Options > VirusTotal.com you can check hashes against the online VirusTotal service, which scans against many antivirus engines and shows a score. A **hash** is a fixed-length fingerprint of a file's contents. This sends fingerprints outside your network, so check your organisation's policy first.

### Processes that host services

You will often see many `svchost.exe` entries. This is not a problem. `svchost.exe` is a container that hosts Windows services, and Windows runs several copies, each with a group of services. Hover over one, or open its Properties, to see which services it hosts. If one copy uses a lot of memory, the list tells you which service to investigate instead of leaving you with "svchost is slow." Once you know the service, you can open the Services console, read what it does, and decide whether to restart it, reconfigure it or leave it alone.

### Ending a process, and replacing Task Manager

If you must end a process, Process Explorer offers **Kill Process** and **Kill Process Tree**, which ends it and all its children. Check what a process is before ending it: ending a critical system process can crash the server. You can also choose Options > Replace Task Manager, so that Ctrl+Shift+Esc opens Process Explorer. Run it as an administrator, because as a standard user it cannot show other users' processes fully. Replacing Task Manager is optional; some teams prefer to leave Task Manager alone on shared servers and run Process Explorer only when they need it, so that other staff are not surprised by a different tool.

### Back to SHIP-PC07

On SHIP-PC07 you start Process Explorer as administrator. You note the ShipLabel process and its parent, check its path and signature, and look at its handles to see which files it holds open. You also check whether any unfamiliar process is running from a user folder. Process Explorer is the overview: it tells you what is running and where to dig next, with the other tools in this module. Write down what you see, because the later tools will add to it: ShipLabel's process name, its path, and any process that should not be there. If the toolbar's helper process appears in the tree, note which program started it, because that parent is the next lead.

### In practice

- A USB drive will not eject, or a folder will not delete. Run Process Explorer as administrator, use Find Handle or DLL, type the folder name and read which process has it open. Close that program normally if you can.
- A server runs at 100% CPU. Sort by CPU, find the process, and open its Threads tab to see which thread is busy.
- A `svchost.exe` shows high memory. Hover over it to see which services it hosts and decide which service to investigate.
- Check the path of anything unfamiliar. A system program name running from a user folder deserves a closer look.

### Common mistakes

- Running as a standard user and getting incomplete information. Run it elevated.
- Killing a process without checking what it is.
- Trusting the name of a process instead of its path and signature.
- Uploading hashes to an external service without checking whether policy allows it.

### Key ideas

- The process tree shows which process started which; it often reveals what a flat list hides.
- The lower pane shows loaded DLLs or open handles; Find Handle or DLL locates the program locking a file.
- Judge a process by path, command line and signature, not by its name.
- `svchost.exe` hosts services; hover to see which.
- Run elevated, and check before you kill.

### Key terms

- **Process tree**: the parent and child relationship between running processes.
- **Handle**: a reference a process holds to a file, registry key or other object.
- **DLL**: a library of code loaded into a process.
- **Digital signature**: a mark that shows who published a file and that it has not changed.
- **Hash**: a fixed-length fingerprint of a file's contents.
- **Command line**: the exact text used to start a process, including its arguments.

## Lesson 2: Process Monitor

Process Explorer shows what is running at this moment. It cannot show what a program did a second ago, just before it crashed. ShipLabel closes with no message when staff print a label, and there is no error to search for. **Process Monitor**, often called ProcMon, records activity as it happens: file system, registry, and process and thread events, each with the process that caused it and the result. It answers the question "what is this program actually doing?" By the end of this lesson you should be able to capture a problem, filter the capture down to what matters, and read the result column to find the cause.

### What it records

Every time a program opens a file, reads a registry value, starts a process or writes data, Windows performs an operation. ProcMon watches those operations as they occur. Each row shows the time, the process name, the **operation** (such as `CreateFile` or `RegOpenKey`), the **path** it touched and the **result** (such as `SUCCESS`, `NAME NOT FOUND` or `ACCESS DENIED`). Microsoft notes that the log can scale to tens of millions of events, and a busy machine really does produce that many in minutes. Without filtering, the capture is unreadable.

### Capture, reproduce, stop

The method has four steps, and the order matters.

1. Start ProcMon as administrator. Capture begins at once.
2. Clear the display, with Edit > Clear Display (or Ctrl+X). This removes everything recorded before you were ready.
3. Reproduce the problem: on SHIP-PC07, print a label until ShipLabel closes.
4. Stop the capture right away (Ctrl+E toggles capture) so the log is small and the evidence is at the end.

Skipping the clear step buries your evidence under minutes of unrelated events. Leaving capture running for hours fills memory or disk. The key idea is to make the log as short as the problem: the shorter it is, the more the last events before a failure stand out. If the problem is intermittent and you cannot reproduce it on demand, start the capture, wait for it to happen, then stop it quickly and work backwards from the end.

### Filtering is the skill

**Filter > Filter** lets you include or exclude events by almost any field. Filters are **non-destructive**: they hide events from the display without deleting them, so you can change a filter and see data you hid before. Start with the process: `Process Name is shiplabel.exe` then Include. Add a second rule to narrow further, such as `Result is ACCESS DENIED` or `Path contains \Temp\`. The **Exclude** rules remove noise; ProcMon already hides some of its own and common system activity by default.

### Reading the result column

Two results tell you the most.

**ACCESS DENIED** means the program asked for something and Windows refused. It is usually a permissions problem: the program tried to write to a folder or registry key that its account may not change. Read the path on that row. If ShipLabel's last act before closing is a write to `C:\Program Files\ShipLabel\settings.ini` that was denied, you have found the cause: the program wants to save its settings in a place a standard user cannot write to.

**NAME NOT FOUND** means the program looked for a file or key that does not exist. This is much more common and is mostly harmless, because programs often probe several places in turn: the current folder, then another, then the system folders, until one succeeds. So do not treat each one as an error. Look at the last ones just before a failure, especially a missing DLL or configuration file the program needed and never found.

### More views, and the stack

The **Process Tree** under Tools shows which processes appeared during the capture and their relationships, and the summaries (Process Activity Summary, File Summary) group the activity so you can see which files a program touched most. Double-click an event for its **Properties**, which includes the **stack**: the chain of code calls that led to the operation, naming the module that made it. Programmers use it to debug, but an administrator can use it to tell which DLL or component triggered an action, for instance when you suspect an add-in.

### Slow startups, and keeping captures

To investigate a slow logon, enable **Options > Enable Boot Logging**, restart, and ProcMon records activity from early in startup. Look for large gaps between events, because a pause where nothing is recorded often means something is waiting, for example for a network drive that does not answer. You can save a capture as a `.PML` file and hand it to a colleague. A capture contains file names, user names and paths, so treat it as sensitive and share it only with people who should see it.

### Back to SHIP-PC07

You capture while ShipLabel prints, filter on its process name, and find the final events before the exit. If you see ACCESS DENIED on a write, the crash is a permission problem, fixable by giving the right folder permission or moving the setting. If you see NAME NOT FOUND for a DLL just before exit, a component is missing. Either way, you have evidence instead of a guess. Note the exact path and result in your ticket, so that whoever applies the fix knows what to change, and repeat the test after the change to prove the problem is gone.

### In practice

- An application says it cannot save its settings. Clear the log, reproduce, stop, filter on the application and on ACCESS DENIED, and read the path.
- A program fails to start with no message. Filter on its name and look at the last NAME NOT FOUND for a DLL or configuration file before it exits.
- A logon is slow. Enable boot logging, restart, and look for time gaps.
- Stop capture as soon as you have reproduced the problem.

### Common mistakes

- Capturing everything and scrolling, instead of filtering.
- Treating every NAME NOT FOUND as an error.
- Leaving capture running until memory or disk fills.
- Sharing a capture file without checking what it contains.
- Forgetting to clear the display before reproducing, so old events hide the new ones.

### Key ideas

- ProcMon records file, registry and process activity with the process and result for each event.
- Clear, reproduce, stop: the order keeps the log small.
- Filters are non-destructive; include the process, then narrow by result or path.
- ACCESS DENIED points to permissions; NAME NOT FOUND is often normal, so read the last ones before a failure.
- Captures are sensitive files.

### Key terms

- **Process Monitor**: a Sysinternals tool that records file, registry and process activity.
- **Event**: one recorded operation, such as opening a file.
- **Filter**: a rule that includes or excludes events from the display.
- **ACCESS DENIED**: a result showing a permissions failure.
- **Stack**: the chain of calls that led to an operation.
- **PML file**: the file format ProcMon uses to save a capture.

## Lesson 3: Autoruns

The toolbar on SHIP-PC07 has been uninstalled twice and returns after each restart. Something is starting it again, and it is not in the places most people check. Windows has far more ways to start a program automatically than the Startup folder. **Autoruns** lists them all: logon entries, services, drivers, scheduled tasks, browser add-ons, shell extensions and many others. Microsoft describes it as having the most comprehensive knowledge of auto-starting locations of any startup monitor. By the end of this lesson you should be able to find what starts automatically, tell normal entries from suspicious ones, disable an entry safely and record a baseline.

### Why autostart matters

Software that wants to survive a restart has to be started again each time Windows boots or a user signs in. Security people call that **persistence**. Legitimate programs use it too, which is why a typical PC launches dozens of things on its own. A slow desktop, an unwanted toolbar and malware that returns after cleanup have the same underlying cause: an autostart entry you have not found. Removing the visible program without removing the entry that starts it is like emptying a bath without turning off the tap. It looks fixed until the next restart. Autoruns exists to turn off the tap.

### Reading Autoruns

Run Autoruns as administrator. It has tabs for categories, such as **Logon**, **Services**, **Drivers**, **Scheduled Tasks** and **Everything**, which lists all of them. Each entry shows its name, the **publisher** named in the file's signature, the image path and a time stamp. A missing publisher, an odd name or a path in a temporary folder is worth a closer look.

Colours point to things to check. A **yellow** row means the entry exists but the file it points to is missing, which is often a leftover from software that was removed badly. A **pink** row means the file has no valid signature or no publisher. Neither colour is proof of a problem. They are starting points. A sensible routine is to scan the pink rows first, ask whether you recognise each program, and research anything you do not before you act.

A normal system has hundreds of entries, mostly Microsoft's. Use **Options > Hide Microsoft Entries** (and the hide Windows option) so only the entries third parties added remain. Turn on **Verify Code Signatures** so signature problems show up. On SHIP-PC07, after hiding Microsoft entries, the list shrinks to a manageable few, and an entry for the toolbar, in a scheduled task or a service, is likely to be one of them.

### Disabling safely

To stop an entry from running, **untick its box**. This disables it without deleting it, so you can tick it again if something breaks. The **Delete** command removes the entry completely and cannot be undone from the tool. Prefer unticking first, test, and delete only when you are certain. Never disable a driver or service you do not recognise without researching it, because disabling the wrong one can stop Windows from booting. Right-click and choose search online, or look at the publisher and path first.

### Comparing and checking other systems

Autoruns can save a snapshot of the current state and later compare it with a new one, which shows exactly what changed after you installed software or after a user reported a strange problem. Take a snapshot of a clean server build as a **baseline**, then compare it every few months to find anything unauthorised. The **User** menu lets you look at the entries configured for other accounts on the machine, and Autoruns can analyse an offline Windows installation, for instance a drive from a machine that will not boot.

### The command-line version

The download includes **autorunsc**, a console version that can write the list to a file and run on many computers from a script. Microsoft documents its options: `-a *` selects all categories, `-c` writes CSV, `-h` shows file hashes, `-s` verifies signatures, and `-m` hides Microsoft entries. Because the output is plain CSV, you can collect it from many computers with a script and compare the files, which is much faster than opening Autoruns on each one. In a company, that lets you spot the one machine that has an entry the others do not.

### Back to SHIP-PC07

You take a snapshot, hide Microsoft entries and look for the toolbar. If it comes back each restart, you find the scheduled task or service that reinstalls it, untick that entry first, restart and confirm the toolbar stays away. Removing the toolbar program without removing the thing that reinstalls it was the mistake that kept the problem alive. Note the entry's name, path and publisher in your report. If the publisher is blank and the path is in a temporary folder, say so, because that helps the security team decide whether this was an annoying bundled program or something more serious. Do not delete anything the shipping team might still need before they start at 6 am.

### In practice

- A laptop is slow to reach a usable desktop. Open Autoruns as administrator, hide Microsoft entries, and untick the nonessential items in small groups, restarting between tests.
- After removing unwanted software, look in Autoruns for leftover tasks or services.
- Export a record for later comparison. The command writes every category as CSV with hashes and signature checks:

```cmd
autorunsc.exe -a * -c -h -s > C:\Temp\autoruns.csv
```

- Keep a baseline of each standard server build.

### Common mistakes

- Disabling a driver or service you do not recognise without researching it.
- Assuming everything with a valid signature is safe.
- Running Autoruns without elevation and missing entries.
- Deleting entries instead of unticking them, which removes the easy undo.

### Key ideas

- Windows has many autostart locations; Autoruns shows them all.
- Hiding Microsoft entries leaves the third-party items.
- Yellow means the file is missing; pink means no valid signature or publisher; neither proves a problem.
- Untick to disable, test, and delete later.
- A baseline and compare show what changed.

### Key terms

- **Autostart location**: a place in Windows that causes software to run at boot or sign-in.
- **Persistence**: a way for software to run again after a restart.
- **Baseline**: a saved snapshot of a known good state.
- **Publisher**: the company named in a file's digital signature.
- **autorunsc**: the command-line version of Autoruns.

## Lesson 4: TCPView

Dev's last question about SHIP-PC07 is whether ShipLabel, or the toolbar, talks to anything it should not. A computer talks to others through **ports**, numbered channels that let a machine run many network conversations at once. **TCPView** shows every TCP and UDP endpoint on the computer: the local and remote address and port, the state of the connection and the name of the process that owns it. Microsoft describes it as a more informative and conveniently presented subset of the built-in `netstat` command. By the end of this lesson you should be able to read the display, tell listening from established connections, interpret common states and connect a connection to the process behind it.

### Reading a row

Each row has a process name, a protocol (TCP or UDP), a local address and port, a remote address and port, and a state. The local side is your computer. The remote side is whoever it is talking to, which you can read as a name or a number; the toolbar toggles name resolution.

The **state** tells you where the conversation is. `LISTENING` means a service is waiting for others to connect to it. `ESTABLISHED` means a connection is open and traffic can flow. `SYN_SENT` means the computer has asked to connect and is waiting for an answer. `TIME_WAIT` appears briefly after a connection closes and is normal. `CLOSE_WAIT` means the other side closed but the local program has not, and a large number of them can mean an application that does not close its connections properly.

### Listening and established

**Listening** rows show what the machine offers to the network. A server should listen only on ports for the roles it plays, since every open port is a door that someone might try. A file server listening on a database port needs an explanation, and an unexpected listener on a workstation is worth investigating. **Established** rows show active conversations and where they go. A program connecting to an unfamiliar external address is a prompt to look more closely, but not proof of a problem: updates, telemetry and cloud services all produce external traffic.

### A live view

TCPView refreshes every second by default. Microsoft documents the colours: new endpoints are green, endpoints that changed state are yellow and removed ones are red. This is what makes short-lived connections visible, such as a program that connects, sends something and disconnects within a second, which a one-time `netstat` would miss. You can also close an established connection from the right-click menu (File > Close Connections). This ends the connection, not the program, and the program may simply reconnect, so on a production server do it only when you understand the effect.

### From connection to process to file

TCPView names the owning process, which is the link to the other tools. If an unfamiliar process holds a connection, find it in Process Explorer, check its path and signature, and look in Autoruns to see how it starts. This chain, connection to process to autostart entry, is how you trace a suspicious conversation to its source. It works in both directions. If Autoruns shows you a strange entry, TCPView tells you whether it is also talking to the network. If TCPView shows an odd connection, Process Explorer and Autoruns tell you what the program is and why it keeps coming back. Using the tools together is much stronger than using any one.

### The command line

TCPView's download includes `tcpvcon`, which prints the same information in a console. Microsoft documents `-a` to show all endpoints, `-c` for CSV output and `-n` to skip name resolution. PowerShell has built-in equivalents that need no download:

```powershell
Get-NetTCPConnection -State Established |
    Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess
Get-Process -Id 4321
```

The first command lists established connections and the id of the process that owns each. The second turns a process id into a name; use the number from the first command in place of 4321. A useful variation pipes the connections through `Sort-Object RemoteAddress` to group conversations by destination. These cmdlets run from a script and over PowerShell remoting, which makes them handy when you must check many machines and cannot open a graphical tool on each.

### Back to SHIP-PC07

With the capture from ProcMon and the autostart entry from Autoruns, you open TCPView and watch while ShipLabel prints. You see which process connects out, to which address and port. The question is whether it is the expected label service or the toolbar's process calling an advertising or tracking server. Name the owning process and the destination in your report, and pass the address to your security team to judge. Do not block the address yourself without asking, since a block that stops the label service would stop the shipping team too. Keep TCPView open for a few minutes rather than a few seconds, because a program that phones home may do it only once a minute, and a single glance can miss it.

### In practice

- A user says an application cannot connect. Find it in TCPView: a `SYN_SENT` row with no reply suggests a firewall or a server that is down; no row at all suggests it never tried.
- You see an unfamiliar process connecting outside. Check its path and signature in Process Explorer and give the address to the security team.
- Before opening a firewall port, check what already listens on it and which process owns it.
- Compare listening ports with the server's documented role.

### Common mistakes

- Treating every external connection as an attack.
- Looking at the remote address only, without checking the owning process.
- Closing connections on a production server without understanding the effect.
- Forgetting that the view is a moment in time: an intermittent connection may not be there when you look.

### Key ideas

- TCPView shows each endpoint with its protocol, addresses, ports, state and owning process.
- LISTENING means waiting for connections; ESTABLISHED means an open conversation.
- Colours show change: green new, yellow changed, red closed.
- The owning process links a connection to Process Explorer and Autoruns.
- `tcpvcon` and `Get-NetTCPConnection` give the same data in a console.

### Key terms

- **Port**: a numbered channel that lets one computer hold many network conversations.
- **Listening port**: a port where a service waits for incoming connections.
- **Established**: a state meaning a TCP connection is open.
- **TIME_WAIT**: a normal state after a connection closes.
- **CLOSE_WAIT**: a state where the remote side closed but the local application has not.
- **Owning process**: the process responsible for a connection.

## Lesson 5: PsTools

So far you have worked on one machine at a time with windows and menus. Administrators often need to look at or change another computer, or many, without opening a remote desktop to each. **PsTools** is a set of Sysinternals command-line utilities that manage processes and systems, locally or remotely. Microsoft's description is that they all allow you to manage remote systems as well as the local one, and PsExec in particular needs no client software installed on the remote machine first. By the end of this lesson you should know the main tools, how PsExec works and what it needs, why security teams watch it, and when PowerShell remoting is the better choice.

### The tools

The suite is named with a "Ps" prefix after the UNIX `ps` command. The ones an administrator uses most are these.

| Tool | What it does |
| --- | --- |
| PsExec | Runs a program on another computer |
| PsList | Lists detailed information about processes |
| PsKill | Ends a process by name or id |
| PsService | Views and controls services |
| PsLoggedOn | Shows who is signed in locally and through shares |
| PsInfo | Lists information about a system, including uptime |
| PsShutdown | Shuts down or restarts a computer |
| PsGetSid | Shows the SID of a computer or user |
| PsLogList | Dumps event log records |

A **SID** is the unique identifier Windows uses internally for a user, group or computer. Run any tool with `-?` for its usage; the PsTools download also includes an HTML help file with complete usage information for all of them. Because the tools share the same remote-connection method, once you know how to name a target computer with `\\name`, you can use the same pattern with every tool in the table. They are single files, so you can copy them to a folder on your path or to a USB drive for a technician's toolkit, with no installation step.

### How PsExec works

PsExec is the most useful and the most sensitive. Suppose you want to run `ipconfig /all` on a server named HQ-FS01 without signing in to it. PsExec connects to the server over the network using SMB, the Windows file-sharing protocol, copies a small service onto the server through its hidden `ADMIN$` share, starts that service, runs your command through it, sends the output back to your window, then removes the service. You need administrative rights on the target, and the target must allow file and printer sharing through its firewall. If a firewall blocks SMB, PsExec cannot connect. Microsoft notes that you need no client software installed on the remote system first, which is why it became so popular.

The syntax is `psexec \\computer command`. Leave out the computer name and it runs on the local machine. Several options change how it runs. `-accepteula` suppresses the licence dialog, so a script does not wait forever on a prompt. `-s` runs the program as the **SYSTEM** account, the powerful built-in account Windows itself uses. `-i` runs the program interactively on the desktop. `-u` and `-p` supply a user name and password; if you omit `-p`, PsExec prompts for it hidden. `-d` does not wait for the program to finish. `@file` runs the command on every computer in a list file. Microsoft states that the password and command are encrypted in transit to the remote system, but a password typed with `-p` still appears in your command history and logs, so let PsExec prompt for it.

### Why `-s` matters, and why security cares

Running as SYSTEM helps you test how a service sees a file or registry key, because services run as SYSTEM and a folder you can open may be closed to it. The same power is why attackers use PsExec: it is a legitimate way to run commands on other machines. Microsoft's own page warns that some antivirus programs flag the PsTools because malware has used them. Expect alerts when you use PsExec, tell your security team beforehand, and keep a note of which servers you used it on and why.

### Other tools in action

`pslist \\HQ-FS01` shows the processes on a remote server, `pskill \\HQ-FS01 notepad` ends one by name, `psloggedon \\HQ-FS01` shows who is signed in, which tells you whether a restart will disturb someone, and `psinfo \\HQ-FS01` reports the operating system, uptime and other details. Each of these reaches the remote machine over the same kinds of admin connection as PsExec, and some need the Remote Registry service to be running there. If a tool reports access denied, check three things in order: your account has administrator rights on the target, the firewall on the target allows file and printer sharing, and the service the tool relies on is running. Most remote failures are one of those three.

### PowerShell remoting first

PsTools are old and still common in scripts. For new work, PowerShell remoting does much of the same with better security. `Invoke-Command -ComputerName HQ-FS01 -ScriptBlock { ipconfig /all }` runs a command remotely, and `Enter-PSSession HQ-FS01` opens an interactive session. Use PowerShell where remoting is enabled, and keep PsTools for machines where it is not. A practical difference is how you target many machines: PowerShell takes a list of computer names in one parameter and can run in parallel, while PsExec uses an `@file` list. PowerShell also returns results as objects you can sort and export, whereas PsTools returns text.

### Back to SHIP-PC07

You do not need PsExec on SHIP-PC07 itself, since you are working on it directly. But once you find the cause, say a scheduled task that reinstalls the toolbar, the same fix may be needed on the other shipping PCs. That is where `@file` or PowerShell remoting saves time. Write down which machines you touched. Before pushing any change to the other shipping PCs, test it on one and confirm that ShipLabel still prints, then roll it out to the rest in a small batch, using the same staged habit as an update ring. A command that works on one machine can fail on another with a different configuration.

### In practice

```cmd
psexec.exe \\HQ-FS01 -accepteula ipconfig /all
pslist.exe \\HQ-FS01 -accepteula
pskill.exe \\HQ-FS01 -accepteula notepad
psloggedon.exe \\HQ-FS01 -accepteula
psexec.exe -accepteula -s -i cmd.exe
```

- The first line runs `ipconfig /all` on HQ-FS01 and prints the result locally. The next three list its processes, end `notepad` and show who is signed in. The last opens a command prompt as SYSTEM on the local machine, so you can test what the SYSTEM account can see.
- Run these from an account with admin rights on the target, and from a trusted admin workstation.
- Record which servers you used PsExec on and why, in case the security team asks.

### Common mistakes

- Running PsExec with a domain admin account from an ordinary workstation, which leaves that account's credentials on a less trusted machine.
- Passing a password on the command line, where it appears in history.
- Forgetting `-accepteula` in a script, so it waits for a prompt that never comes.
- Using `pskill` on a process without checking what it does.
- Using PsExec without telling the security team.

### Key ideas

- PsTools manage local and remote systems from the command line, with nothing to install on the target first.
- PsExec uses SMB and the `ADMIN$` share and needs administrative rights on the target.
- `-s` runs as SYSTEM; `-accepteula` avoids the prompt; the password and command are encrypted in transit.
- Antivirus and security teams flag PsExec because attackers use it too.
- Prefer PowerShell remoting for new work.

### Key terms

- **PsTools**: a set of Sysinternals command-line tools for local and remote administration.
- **PsExec**: a tool that runs a program on another computer.
- **SYSTEM account**: the built-in account used by Windows services and the operating system.
- **Admin share**: a hidden share, such as `ADMIN$`, used for administration.
- **SMB**: the Windows file-sharing protocol that PsExec uses to reach the target.
- **SID**: the unique identifier Windows uses for a user, group or computer.
