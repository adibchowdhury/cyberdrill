# Module 9: Processes & Threads

## Lesson 1: Processes, threads and handles

Sooner or later someone sends you a ticket that says the file server is slow, or that a spreadsheet cannot be deleted because "it is open in another program" when nobody has it open. Both problems are about what the computer is running right now, and Windows describes that with three ideas: processes, threads and handles. This lesson explains each one and how they fit together, so that later lessons about Task Manager and Process Explorer make sense. By the end you will be able to say what a process is, why a single program can show up several times, what a thread does, and why a file can stay locked after you closed its window.

### From a program on disk to a process in memory

A **program** is a file on disk, such as `notepad.exe`. It does nothing while it sits there. When you double-click it, Windows reads the file, sets aside an area of memory for it and starts it running. The running copy is a **process**. The program is the recipe, and the process is one cook actually working from it. If you open Notepad twice, you have one program file and two processes.

Every process gets three things from Windows. The first is its own private block of memory, so one process cannot read or overwrite another's data by accident. The second is a **security context**: the account the process runs as, which decides what the process may open. A process you start from your desktop runs as you; a background process may run as the built-in `SYSTEM` account. The third is a number, the **process ID** or **PID**, which is unique while the process is alive. When two processes share a name, as the many `svchost.exe` entries do, the PID is how you tell them apart.

Throughout this module we follow one example. A file server called APP-SRV02 has an accounting application on it, and staff complain that it is slow in the afternoon. You will keep meeting this server as we learn to look inside it.

### Threads do the work

A process is only a container with memory and an identity. The work is done by **threads**. A thread is one path of execution through the program's instructions. The CPU runs threads, and the Windows scheduler decides which thread gets the CPU next, switching between them many times a second so that everything appears to run at once.

Every process starts with one thread and can create more. A word processor might use one thread to react to your typing, another to check spelling and a third to save a backup copy. If those were separate processes they would each need their own memory. As threads of one process they share its memory, which makes them cheap to create and easy to coordinate. The price is that a bug in one thread can bring down the whole process.

On APP-SRV02 you may see a single process with dozens of threads. That is normal for a server program that handles many users. A thread count that climbs steadily without ever coming back down is not normal and suggests a program that keeps creating threads and never finishes them.

### Handles: how a process holds on to things

A process rarely works alone. It opens files, reads settings from the registry, creates network connections and sometimes opens other processes. Each time it opens one of these resources, Windows gives it a **handle**: a small number the process uses from then on to refer to that resource. Think of a cloakroom ticket. You do not carry your coat around. You hold a ticket, and the attendant knows which coat it means.

Handles explain the most common frustration in desktop support. When a process holds a handle to a file, Windows may refuse to let another process delete or rename it, because changing the file underneath its user could lose data. That is the "file in use" message. Often the program that holds the handle is not the one you are looking at: a backup agent, an antivirus scanner or a hidden background process may still have the file open after you closed your own window.

Follow the diagram below. It shows a process opening a file, receiving a handle, and a second process being refused when it tries to delete the same file. The fix is to find which process owns the handle, not to keep retrying the delete.

{{visual:file-in-use-handle}}

A process can also hold more handles than it should. If a program opens files or connections and forgets to close them, its handle count rises day after day. This is a **handle leak**. Windows limits how many handles a process may have open, so a leaking program eventually fails with strange errors even though the computer has plenty of free memory. Watching the handle count over time is how you spot it.

### Parents and children

Processes start other processes. When you double-click a document, Explorer starts Word, so Explorer is Word's **parent** and Word is Explorer's **child**. Each process records which process started it. Following this chain answers the question "why is this running?" For instance, a `powershell.exe` that was started by `winword.exe` is unusual and worth investigating, while one started by `explorer.exe` simply means someone opened PowerShell.

When a parent ends, its children are not automatically ended. A child can keep running on its own, which is why closing a launcher does not always stop the program it started. We return to this in the lesson on ending processes safely.

### Seeing all of this on a real machine

Task Manager's Details tab lists processes with their PID, status and user name. To add the thread and handle counts, right-click any column header, choose Select columns and tick **Threads** and **Handles**. In PowerShell the same information comes from `Get-Process`, which returns one object per running process. The default table includes an Id column that is the PID, the process name and the CPU time. Windows PowerShell 5.1 also shows a Handles column there, while PowerShell 7 leaves it out of the default table. Either way the Handles property exists on every process object, so a single command can show you the same facts as the Details tab and lets you sort and filter them. The lessons that follow use both tools, and you will find the graphical one quicker for a quick look and the command quicker when you want to compare many processes or save the result.

### In practice

- On APP-SRV02, list the five processes holding the most handles. Look at the Handles column, and ask whether the top entry is a program that should be busy:

```powershell
Get-Process | Sort-Object Handles -Descending | Select-Object -First 5 Name, Id, Handles
```

`Get-Process` returns one object for each running process, `Sort-Object Handles -Descending` puts the biggest handle count first, and `Select-Object` keeps the first five and shows only three columns. A large number is not a fault by itself. A database or a file server legitimately holds thousands of handles. What matters is a number that keeps growing when you run the command again an hour later.

- To see how many threads each process uses, add `Threads` to the output: `Get-Process | Sort-Object { $_.Threads.Count } -Descending | Select-Object -First 5 Name, Id, @{n='Threads'; e={$_.Threads.Count}}`.
- A user cannot delete a report from a shared folder. The message names no program. This is a handle problem, and the next lessons show how to find the owner of the handle.

### Common mistakes

- Assuming one program is one process. Browsers, services and many business applications start several processes, so a total can look confusing until you group them.
- Deleting a locked file over and over, or restarting the whole server, when the real fix is finding which process holds the handle.
- Treating a big handle or thread count as a fault by itself. Judge it by what the program does and by whether the number grows over time.

### Key ideas

- A process is a running instance of a program, with private memory, a security context and a PID.
- Threads inside the process do the work, and the CPU runs threads, not processes.
- A handle is a process's reference to an open resource, and an open handle can lock a file.
- Every process has a parent, and the chain of parents often explains why something is running.
- A handle count that only grows suggests a handle leak.

### Key terms

- **Program**: a file on disk that contains instructions.
- **Process**: a running instance of a program, with its own memory.
- **PID**: the process ID, a number that identifies a running process.
- **Thread**: a unit of execution inside a process, which the CPU runs.
- **Handle**: a number a process uses to refer to an open resource such as a file.
- **Parent process**: the process that started another process.
- **Handle leak**: a bug where a program opens handles and never closes them.

## Lesson 2: Task Manager in depth

Task Manager is the first tool most administrators reach for, and many people use only one corner of it: the End task button. It also tells you how busy each part of the computer is, which programs start at sign-in, who is signed in and which services are running. This lesson walks through each tab, explains what the numbers mean and shows you how to read them without jumping to false conclusions. By the end you will be able to open Task Manager on a slow server and decide where to look next.

### Opening it and reading the Processes tab

Press **Ctrl+Shift+Esc** to open Task Manager directly. On a remote session over Remote Desktop, use that shortcut inside the session, because Ctrl+Alt+Delete goes to your own computer. You can also right-click the taskbar and choose Task Manager.

The **Processes** tab shows what is running, grouped into **Apps**, **Background processes** and **Windows processes**. Four columns do most of the work: CPU, Memory, Disk and Network. Each shows the share of that resource the process is using right now. Clicking a column header sorts the list, so one click on CPU puts the busiest process on top. Programs made of several processes, such as a browser, are shown as one group that you can expand.

On our example server APP-SRV02, the afternoon complaint is "everything crawls". Opening the Processes tab and sorting by each column in turn is the quickest first look. The colour of the cells also helps, because they get darker as use rises.

### Performance: how busy is each resource?

The **Performance** tab shows live graphs for the CPU, memory, each disk, each network adapter and any graphics processor. Select a resource on the left and the graph and details appear on the right.

For the CPU you see utilization as a percentage, plus the number of processes, threads and handles and the **uptime**, the time since the last restart. A server that has been up for 200 days has missed a lot of updates, which is itself worth noting.

For memory, the graph shows how much is **In use**, how much is **Available** and how much is **Committed**. In use is what programs are actually holding in RAM. Committed is memory Windows has promised to programs, which can be more than the RAM installed because Windows can back it with the **page file**, a file on disk used as overflow. When committed memory approaches its limit, Windows has little room left, and programs start to fail to get the memory they ask for. That is why a committed figure close to the limit is a warning even when "In use" looks moderate.

For disks, the important numbers are **Active time** and **Average response time**. Active time is the share of time the disk was busy. A disk that is 100 percent active with response times of hundreds of milliseconds is the bottleneck, whatever the CPU says.

### Startup apps, Users and Details

The **Startup apps** tab lists programs that start when someone signs in, with an **Impact** rating from Not measured to High. A long list of High items slows every sign-in. You can disable an entry with the Disable button. Disabling does not uninstall it; it only stops the automatic start, so it is easy to reverse. Find out what an entry is before you disable it, because security agents and drivers' helper programs also appear here.

The **Users** tab shows who is signed in, including disconnected remote sessions that still use memory. On a Remote Desktop server, an administrator who forgot to sign out can hold a surprising amount of resources.

The **Details** tab is the complete list of processes. It adds the PID, status, user name, CPU, memory and more columns, and it is where you set priority and end process trees, both covered later. The **Services** tab lists services with their PID and status, and has a link that opens the full Services console.

### Reading a single moment correctly

A graph is a snapshot. CPU usage jumps to 90 percent for a few seconds whenever a program starts or an antivirus scan begins, then falls back. That is normal and no reason to act. Watch for at least a minute. Look for **sustained** high use, meaning a resource that stays near its limit while users are waiting. Also compare with what you expect: 70 percent CPU on a server running a nightly job is fine, and 70 percent on an idle server is not.

Task Manager reports the machine's state now. It does not tell you what happened an hour ago, so write down what you see, with the time, before you change anything.

### Going further with Resource Monitor

Task Manager's Performance tab has a link, **Open Resource Monitor**, which you can also start by typing `resmon` in the Run box. Resource Monitor has tabs for CPU, Memory, Disk and Network and goes a level deeper: on the Disk tab it shows which individual files each process is reading and writing and how long each request takes. Task Manager tells you which process is busy, and Resource Monitor tells you what that process is busy with. On APP-SRV02 that difference is what turns "the accounting program is slow" into "the accounting program is waiting on a large file that the backup is also reading", which is something you can act on.

### In practice

- A user says the server is slow. Open Task Manager and sort the Processes tab by CPU, then Memory, then Disk. The column that has a process far above all others is your lead.
- Open Performance, then Memory. If Committed is close to its limit and In use is high, the server needs fewer programs or more RAM. If both are low, memory is not the problem and you can look elsewhere.
- On the Startup apps tab of a slow-to-sign-in workstation, sort by Startup impact. Disable one High item you recognise as optional, such as a chat client's auto-start, and sign in again to see the difference.
- To open Resource Monitor from a command line, run:

```powershell
resmon
```

This starts the Resource Monitor window. Use its Disk tab to see which files the busiest process is reading and how long each read takes.

### Common mistakes

- Reacting to one spike. A reading of a few seconds says little; a minute of sustained use says a lot.
- Disabling startup entries you do not recognise without checking what they are. Look up the publisher and file location first.
- Looking only at the CPU. A server with 10 percent CPU and a disk at 100 percent active time is disk-bound.
- Making changes before noting the current numbers, which leaves you unable to tell whether the change helped.

### Key ideas

- Press Ctrl+Shift+Esc to open Task Manager, and sort columns to find the busiest process.
- Performance shows live graphs for CPU, memory, disk and network, plus uptime.
- Committed memory near its limit is a warning even when In use looks moderate.
- Startup apps and Users help with slow sign-ins and with forgotten sessions.
- Judge sustained use over a minute or more, not a single spike.
- Resource Monitor goes deeper and shows the files a process is using.

### Key terms

- **Task Manager**: the built-in tool that shows running processes and resource use.
- **Uptime**: the time since the machine last started.
- **Committed memory**: memory Windows has promised to programs, which may be backed by the page file.
- **Page file**: a file on disk that Windows uses as overflow for memory.
- **Active time**: the share of time a disk was busy.
- **Startup impact**: a rating of how much a startup program slows sign-in.
- **Resource Monitor**: a detailed live view of CPU, memory, disk and network use per process.

## Lesson 3: Process Explorer

Task Manager tells you what is running and how busy it is. It cannot easily tell you who started a process, which files it has open, which libraries it loaded or whether its program file is genuine. **Process Explorer** can. It is a free tool from Microsoft's Sysinternals collection, written by Mark Russinovich, and it is the tool administrators and security analysts open when Task Manager has not given them an answer. In this lesson you learn what its window shows, how it solves the "file in use" problem from the first lesson and how to inspect a process you do not trust.

### Getting it and running it

Download Process Explorer only from Microsoft's Sysinternals pages on learn.microsoft.com, which also offer **Sysinternals Live**, a way to run the tool directly from a Microsoft web address without installing anything. Copies from other sites may be modified, and a troubleshooting tool that runs with high privileges is exactly what an attacker would like to tamper with. Process Explorer is a single program inside a zip file. Extract it and run `procexp64.exe` on a 64-bit machine.

Run it **as administrator**. A normal user can see most processes but not all of the details of the ones owned by other accounts or by the system. To see everything on APP-SRV02, right-click the program and choose Run as administrator. On first start it asks you to accept a licence agreement.

### The window: a process tree and a lower pane

The window has two parts. The upper pane lists the running processes as a **tree**: each process appears indented under its parent, so you can see at a glance that `explorer.exe` started `notepad.exe`, and which `svchost.exe` copies belong to `services.exe`. Last lesson's idea of parents and children is now visible. Coloured rows give clues: services, your own processes and recently started or ended processes each use different colours.

The lower pane changes with the mode. In **handle mode** it lists every handle the selected process has open, which shows files, registry keys and more. In **DLL mode** it lists the **DLLs** the process has loaded. A DLL, or dynamic-link library, is a file of shared code that programs load as they run. Seeing the DLLs tells you what code is running inside a process, which matters when something has injected unexpected code into it. Switch between the modes on the View menu and choose Lower Pane View.

Because it shows the owning account, the command line and the path, Process Explorer answers questions Task Manager leaves open. If a `svchost.exe` is running at high CPU, hovering over it shows which services it is hosting, so you know which one is responsible.

### Finding what holds a file open

Back to the locked file from the first lesson. A user cannot delete `D:\Reports\Q4.xlsx`, and the error does not say why. In Process Explorer, open the Find menu and choose **Find Handle or DLL**, or press Ctrl+F. Type part of the file name and search. The results list every process holding a handle whose name matches. Select a result and Process Explorer jumps to that process and highlights the handle in the lower pane.

Now you know the owner, and you decide what to do. The right order is to close the owning program in the normal way, for example by asking the user to exit it, or by stopping its service. Only as a last resort should you right-click the handle in the lower pane and choose Close Handle. Closing a handle takes the resource away from a program that is still using it. A program writing to a file may lose data or crash, and for a system process it can destabilise Windows. This is a tool for stuck handles, not a routine step.

### Checking whether a process is trustworthy

Malware tries to look ordinary, for example by calling itself `svchost.exe`. Process Explorer gives you several checks. The **Image Path** column shows where the program file lives. The real `svchost.exe` is in `C:\Windows\System32`, and one running from a user's `Downloads` folder is suspicious. The command line shows the options it was started with, and the parent tells you what started it. Genuine `svchost.exe` is started by `services.exe`.

In the Options menu, **Verify Image Signatures** checks whether the program file carries a valid digital signature from its publisher, and the Company Name column shows who that is. A valid Microsoft signature on a system file is reassuring; an unsigned file with no company name that is hiding in an odd folder deserves attention. The Options menu also offers **VirusTotal.com** checking, which sends a file's hash, a short fingerprint of its contents, to the VirusTotal service for a verdict. Be aware that this sends information outside your network, so use it in line with your organisation's rules.

A signature is not proof of safety, since attackers can also obtain signatures, but a missing or invalid one on something claiming to be a Windows file is a strong warning sign.

### In practice

- On APP-SRV02, a backup job fails because it cannot read `D:\Finance\ledger.mdb`. Run Process Explorer as administrator, press Ctrl+F, search for `ledger.mdb` and read the owner. If it is an old copy of the accounting program that a user left open, ask them to close it.
- A user reports that something called `svchost.exe` runs from a Downloads folder. Select it in Process Explorer, read its Image Path and parent, and check the signature. Do not simply end it: record what you found and escalate to your security team.
- To launch the tool from Microsoft's live share, run this from the Run box (it needs internet access):

```
\\live.sysinternals.com\tools\procexp64.exe
```

This starts Process Explorer without installing it. Some organisations block outbound access to this share, in which case use the downloaded zip.

### Common mistakes

- Closing handles on files that a system process is using. This can crash the process or corrupt data.
- Downloading Sysinternals tools from a site other than Microsoft's.
- Running Process Explorer without administrator rights and then concluding that the details are not available.
- Trusting a process because its name looks right. Check path, parent and signature as well.

### Key ideas

- Process Explorer shows a process tree, so parents and children are visible.
- The lower pane shows the handles or the DLLs of the selected process.
- Find Handle or DLL (Ctrl+F) shows which process has a file open.
- Close the owning program first; closing a handle is a last resort.
- Path, parent, command line and signature help you judge whether a process is genuine.

### Key terms

- **Sysinternals**: Microsoft's collection of advanced troubleshooting tools.
- **Process tree**: processes drawn under the processes that started them.
- **DLL**: a library of shared code that a process loads.
- **Digital signature**: a mark that shows who published a file and that it has not been altered.
- **Hash**: a short fingerprint calculated from a file's contents.
- **Close Handle**: a Process Explorer command that forces a process to give up a handle.

## Lesson 4: Find what is using CPU, memory and disk

"The server is slow" is among the most common tickets and among the least useful descriptions. Slow could mean the processor is overloaded, memory has run out, the disk cannot keep up or the network is saturated. Each has a different cause and a different fix, and guessing wastes hours. This lesson gives you a method: decide which resource is the bottleneck first, then find the process responsible, then confirm. You will use Task Manager, Resource Monitor and PowerShell.

### Think about the resource first

A computer has four resources that programs share: the **CPU**, **memory**, the **disk** and the **network**. Whichever one runs out first limits everything else, and that is the **bottleneck**. A restaurant is a good picture. If there is one chef, it does not help to hire more waiters. Likewise, adding RAM to a server whose disk is overloaded changes nothing.

Our case is APP-SRV02. Staff say the accounting application becomes unusable between 2 and 4 in the afternoon. Before you open any tool, note the time and what users do, because it points to a cause: a scheduled job, a scan or a month-end report.

### CPU: is work queuing?

The CPU is a limited number of workers. When all of them are busy, threads that are ready to run must wait in line, and everything feels slow. Sustained CPU use near 100 percent, rather than short spikes, means work is queuing.

In Task Manager, sort the Processes tab by CPU and see which process is on top. In PowerShell, `Get-Process | Sort-Object CPU -Descending` sorts by the **CPU** property. Be careful with what that number means. For a process it is the total processor time, in seconds, that the process has used since it started, not a percentage. A process that has run for three weeks will show a large figure even if it is idle now. To judge current use, compare two readings taken a short time apart, or use a performance counter, which reports a percentage of the processor over a sampling interval.

### Memory: is Windows running out of RAM?

Programs keep what they are working on in RAM. A process's **working set** is the part of its memory currently held in RAM. When the sum of everyone's needs exceeds RAM, Windows moves less-used data out to the page file on disk. This is **paging**. Disk is thousands of times slower than RAM, so a server that pages heavily becomes sluggish everywhere.

Two things to look for: one process whose working set keeps growing, which suggests a **memory leak** where a program takes memory and never gives it back, and committed memory near the system limit. Sort Task Manager by Memory to find the largest consumer. Compare it with what you expect: a database server should use a lot of memory, and a print spooler should not.

### Disk: how long do requests wait?

A disk handles a limited number of reads and writes per second. When processes ask for more than it can deliver, requests queue, and each one waits longer. The signs are **Active time** at or near 100 percent and a high **response time**, measured in milliseconds, in Task Manager's Performance tab or Resource Monitor's Disk tab. A healthy disk usually answers in a few milliseconds, and hundreds of milliseconds means users are noticing.

Disk problems often hide behind other symptoms: a program that "hangs" is often just waiting for the disk. Resource Monitor's Disk tab lists each process with the files it is reading and writing and the response time per file, which names both the process and the file.

### Network: busy or waiting?

For the network, look at the Network tab in Resource Monitor. It lists processes with bytes sent and received, the remote addresses and the number of connections. One process moving large amounts of data, or thousands of open connections, explains slowness that looks like a server problem but is really a link problem. A file copy that saturates the network adapter will make every remote user of the server feel the delay, even though the CPU, memory and disk of the server look calm. Network troubleshooting has its own module later in this course; here you only need to recognise that the resource may be the network, and to check it before you blame the server.

### A repeatable method

The steps below put this into a routine you can repeat on any ticket about slowness. Each step narrows the problem, so you never act on a guess.

1. Write down the symptom, the time and who is affected.
2. Open Task Manager's Performance tab and see which resource is near its limit.
3. Switch to Resource Monitor or sort the Processes tab to find the process using that resource.
4. Look at what the process is and whether it is expected. Check its parent, path and the time it started.
5. Record the finding, then act. Only after that decide whether to end the process, change its priority, fix the program or add capacity.

Step 5 matters, because it is where most administrators are tempted to skip the thinking. Restarting the server may make the symptom vanish and leave you with no idea what caused it, so the same ticket returns next week. Even a short note, such as "export.exe read 40 GB from the Finance share between 14:05 and 15:40", turns a mystery into something the owner of that job can fix. It also gives the next administrator a place to start if the slowness comes back, and it shows the user who raised the ticket that the cause was understood and not hidden by a restart. If you cannot find a process that explains the slowness, say so in the ticket and describe which resource looked busy; that is more useful than a guess.

### In practice

- Open Resource Monitor with `resmon`, choose the Disk tab and click the Response Time column to see the files with the slowest responses. On APP-SRV02 this might show a nightly backup reading the same share the accountants use.
- Sample the processor's use over time. This command reads the processor counter every two seconds, ten times:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 2 -MaxSamples 10
```

`Get-Counter` reads performance counters. The path names the counter: the processor object, its total across all cores, and the percentage of time busy. `-SampleInterval` is the gap in seconds between readings and `-MaxSamples` is how many readings to take. A column of values around 95 means the CPU really is saturated.

- List the five biggest memory users, with their working set in megabytes:

```powershell
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 5 Name, Id, @{n='MB'; e={[int]($_.WorkingSet64/1MB)}}
```

`WorkingSet64` is the working set in bytes. The last part is a calculated column that divides it by `1MB` (PowerShell understands this size suffix) and rounds it, so the result is readable. Run it again twenty minutes later: a process whose number keeps rising is your leak suspect.

### Common mistakes

- Adding RAM when the real bottleneck is disk, or adding disks when the CPU is the problem.
- Reading the CPU(s) property of `Get-Process` as a percentage. It is total seconds used.
- Restarting before recording which process and which resource were involved.
- Judging from one reading. Sample over time and compare with a normal day.

### Key ideas

- Decide which resource is the bottleneck before you look for a process.
- Sustained CPU near 100 percent means queued work; the CPU property of `Get-Process` is total seconds, so compare readings over time.
- Heavy paging, a growing working set or committed memory near its limit points to memory.
- Active time near 100 percent and long response times point to the disk.
- Record your findings before you act.

### Key terms

- **Bottleneck**: the resource that limits overall performance.
- **Working set**: the memory a process currently holds in RAM.
- **Paging**: moving memory contents to the page file when RAM is short.
- **Memory leak**: a bug where a program keeps taking memory and never releases it.
- **Response time**: how long a disk takes to answer a request.
- **Performance counter**: a measured value, such as processor time, that Windows exposes for monitoring.

## Lesson 5: End processes safely and set priority

Finding the process that is causing a problem is only half the job. Often you must then stop it, or tell Windows to give it less of the CPU so that others can work. Both are easy to do and easy to do badly: ending the wrong process, or ending the right one the wrong way, can lose a user's work or take down a server. This lesson shows the gentle way first, the forceful way when needed and the processes you must leave alone. You will also learn how priority changes who gets the CPU.

### Two ways a process ends

When you close a program with its own Exit command, the program is in control: it saves your document, closes its files and then ends. This is a **graceful close**. When you tell Windows to end a process by force, Windows removes the process without letting it finish. Anything the program had not saved is lost, and a file it was in the middle of writing can be left damaged. Always try the graceful route first, and use force when the process is not responding.

In Task Manager, the **End task** button on the Processes tab asks an application to close, the way clicking the X would. If the application does not respond, Windows offers to end it forcibly. On the Details tab, **End task** ends the selected process and **End process tree** ends it and every child process it started. Use the tree option when the problem is a launcher that keeps starting new copies of its worker, since ending only the parent would leave the children running, as Lesson 1 noted.

### Ending processes from the command line

PowerShell has `Stop-Process`. Run `Stop-Process -Name notepad` to stop every process named notepad, or `Stop-Process -Id 4312` to stop the one with that PID. Be aware that `Stop-Process` always ends the process outright and does not ask it to close politely. The `-Force` switch does not make it more violent. It only suppresses the confirmation prompt that appears when a process is not owned by you. To stop processes owned by other users you must start PowerShell with **Run as administrator**.

If you want PowerShell to ask politely, call the process's `CloseMainWindow()` method, which sends the same close request as the X button:

```powershell
(Get-Process notepad).CloseMainWindow()
```

It returns `True` if the request was sent. The program may still refuse, for example by showing a "Save changes?" box, which is exactly the point.

The older Command Prompt tool is `taskkill`. By itself, `taskkill /IM app.exe` sends a close request to the processes with that image name, and it does not use force. Adding **/F** forces the end, and **/T** also ends the child processes. `/PID` selects by process ID instead of name. Together, `taskkill /PID 4312 /F /T` forcefully ends process 4312 and everything it started. When you aim `taskkill` at another computer with `/S`, Windows always ends the process forcefully and ignores the absence of `/F`, so check the target twice.

### Processes you must not end

Some processes are part of Windows itself. If one of them ends, Windows cannot continue safely. Examples are `csrss.exe`, which handles part of the graphical subsystem, `wininit.exe`, which starts core system services at boot, and `lsass.exe`, which enforces security policy and handles sign-in. Ending a critical process makes Windows stop with an error or restart, and on a server that means every user loses their session. If a process has a system name and you are unsure, leave it alone and look it up. Also check the path: the genuine ones live in `C:\Windows\System32`.

### Stop the service, not its process

Many processes are the host of a **service**, a background program that Windows starts and manages. Services are the subject of the next module. If you kill the process of a service directly, the service's recovery settings may restart it within seconds, and the event log records a crash instead of a clean stop. When a process belongs to a service, stop the service with `Stop-Service` or the Services console, so that Windows shuts it down the proper way and records it correctly.

### Priority: who gets the CPU first

Windows schedules threads by importance. Each process has a **priority class**, which the Details tab shows as Low, Below normal, Normal, Above normal, High or Realtime. Most programs run at Normal. When the CPU is busy, threads from a higher class are chosen before those from a lower one. Lowering the priority of a heavy but non-urgent job, such as a large report export, lets interactive users on APP-SRV02 stay responsive while the job still finishes, just more slowly. It is a gentler fix than ending it.

Raising priority is riskier. A process at High takes CPU time from everything below it. **Realtime** is the most dangerous: threads at that level can starve the keyboard, mouse and disk activity of CPU time, which can freeze the machine. Avoid Realtime entirely unless a vendor tells you to use it. A priority change lasts only until the process ends. To change it in Task Manager, open the Details tab, right-click the process and choose Set priority.

### In practice

- On APP-SRV02, a nightly export running in `export.exe` is still going at 9 a.m. and users are slow. First lower its priority so staff can work:

```powershell
(Get-Process export).PriorityClass = 'BelowNormal'
```

This reads the process object and sets its `PriorityClass` property. The accepted values are `Idle`, `BelowNormal`, `Normal`, `AboveNormal`, `High` and `RealTime`. In Task Manager, `Idle` appears as Low.

- If the export has hung and the owner agrees, end it. Try the polite request from earlier first. If the process ignores it, end it outright:

```powershell
Stop-Process -Id 4312
taskkill /PID 4312 /F /T
```

The first command, in PowerShell, ends the process with that PID. The second, from Command Prompt, forces it and its children to end. Check the PID with `Get-Process export` first, because running `Stop-Process` on the wrong PID ends the wrong program.

- If the process belongs to a service, run `Get-Service` to find its name and use `Stop-Service` instead.

### Common mistakes

- Killing a service's process directly, so that its recovery setting starts it again at once.
- Believing `Stop-Process -Force` is a stronger kill. It only skips the confirmation prompt.
- Setting a process to Realtime, which can freeze the whole machine.
- Ending a process without telling the user, whose unsaved work is lost.
- Ending a system process because its name looked unfamiliar.

### Key ideas

- Try a graceful close first; force only when a process does not respond.
- End process tree also ends the children, and `taskkill /T` does the same.
- `Stop-Process` ends a process outright, and `-Force` only skips the prompt.
- Never end critical system processes such as `csrss.exe`, `wininit.exe` or `lsass.exe`.
- Stop a service through the service, not by killing its process.
- Lowering the priority of a heavy job keeps the system responsive; avoid Realtime.

### Key terms

- **Graceful close**: asking an application to exit so it can save and tidy up.
- **Forced termination**: ending a process without letting it finish.
- **Process tree**: a process together with all the processes it started.
- **Critical system process**: a process Windows needs to keep running.
- **Priority class**: a process's scheduling importance, from Low to Realtime.
- **Service**: a background program that Windows starts and manages.
