# Module 9: Processes & Threads

## Lesson 1: Processes, threads and handles

Every running program is a **process**. Inside it, **threads** do the actual work, and **handles** are references to the resources it has open. Understanding these three explains most performance and "file in use" problems you will troubleshoot.

### Key ideas
- A **process** is a running instance of a program with its own private memory, its own security context (the account it runs as) and a unique process ID (PID).
- A **thread** is a unit of execution inside a process. The CPU runs threads, not processes. A process has at least one thread; busy servers run thousands.
- A **handle** is a reference to a resource: a file, registry key, network connection or another process. While a handle to a file is open, the file may be locked.
- Processes start other processes: each has a **parent**. Following the parent chain often explains why something is running.

### In practice
{{visual:file-in-use-handle}}

- Task Manager's Details tab shows PID, status, user name, CPU and memory. Right-click a column header > Select columns to add Threads and Handles.
- PowerShell: `Get-Process | Sort-Object Handles -Descending | Select-Object -First 5 Name, Id, Handles` finds processes holding the most handles.
- A handle count that keeps growing over days usually means a **handle leak**, a bug that eventually causes errors.

### Common mistakes
- Assuming one program equals one process. Browsers and services often run many.
- Deleting a file over and over when the real fix is finding which process holds it open.

### Key terms
- **Process / PID**: a running program / its identifier.
- **Thread**: what the CPU executes.
- **Handle**: an open reference to a resource.

## Lesson 2: Task Manager in depth

**Task Manager** (Ctrl+Shift+Esc) is the quickest way to see what a machine is doing. Beyond ending frozen apps, it shows performance, startup impact, users and services.

### Key ideas
- **Processes**: apps and background processes, grouped, with CPU, memory, disk and network usage.
- **Performance**: live graphs for CPU, memory, disks, network and GPU, plus details such as uptime and memory in use.
- **Startup apps**: what launches at sign-in and its impact. Disable unnecessary entries here.
- **Users**: who is signed in and their resource usage.
- **Details**: every process with PID, user, priority and more columns.
- **Services**: services with their status, with a link to the full Services console.

### In practice
- Sort by a column (click the header) to find the top user of CPU, memory or disk.
- Performance > Memory shows "In use", "Committed" and "Cached". High committed memory near the limit is a warning sign.
- Right-click a process > Go to details, or Open file location, to identify it.
- Performance > Open Resource Monitor gives more detail, such as which files a process is reading.

### Common mistakes
- Reading a single moment of high CPU as a problem. Watch the trend for a minute.
- Disabling unknown startup items without checking what they are.

### Key terms
- **Startup impact**: how much an app slows sign-in.
- **Committed memory**: memory promised to processes.
- **Resource Monitor**: a detailed live performance tool.

## Lesson 3: Process Explorer

**Process Explorer**, from Microsoft's free Sysinternals tools, is an advanced Task Manager. Admins and security analysts use it to see the process tree, the DLLs and handles a process uses, and whether its files are properly signed.

### Key ideas
- Shows processes as a **tree**, so you can see parent and child relationships at a glance.
- Lower pane views show each process's **DLLs** or **handles**.
- **Find > Find Handle or DLL** shows which process has a file open: the classic fix for "file in use".
- **Verify Signatures** (Options) checks whether executables are signed by their publisher.
- It can check processes against VirusTotal (Options > VirusTotal.com).

### In practice
- Download it from Microsoft's Sysinternals site and run it as administrator to see all processes.
- To unlock a file: Find > Find Handle or DLL > type the file name > select the result to jump to the process > close that application properly, or close the handle as a last resort.
- When investigating something suspicious, check the process's parent, path, signature and command line.

### Common mistakes
- Closing handles on files a system process is using, which can crash the process or corrupt data.
- Downloading Sysinternals tools from anywhere other than Microsoft.

### Key terms
- **Process tree**: processes shown under their parents.
- **DLL**: a library loaded by a process.
- **Sysinternals**: Microsoft's suite of advanced troubleshooting tools.

## Lesson 4: Find what is using CPU, memory and disk

"The server is slow" is one of the most common tickets. The fix starts with finding which resource is the bottleneck, and which process is using it.

### Key ideas
- **CPU**: sustained usage near 100% means work is queuing. Find the process with Task Manager or `Get-Process | Sort-Object CPU -Descending`. CPU in Get-Process is total seconds used, so compare over time.
- **Memory**: when RAM is full, Windows pages to disk and everything slows. Look at working set and committed memory, and look for one process that keeps growing.
- **Disk**: high active time and long response times (milliseconds in Resource Monitor) mean storage is the bottleneck. Find which process and which files.
- **Network**: high usage or many connections; Resource Monitor's Network tab shows per-process traffic.

### In practice
- Resource Monitor (`resmon`) shows the exact files a process is reading and writing, and their response times.
- Sample CPU over time: `Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 2 -MaxSamples 10`.
- Top memory users: `Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 5 Name, @{n='MB'; e={[int]($_.WorkingSet64/1MB)}}`.

### Common mistakes
- Adding RAM when the real bottleneck is disk.
- Restarting the server without recording which process was the problem, so it comes back unexplained.

### Key terms
- **Bottleneck**: the resource limiting performance.
- **Working set**: memory a process currently uses in RAM.
- **Paging**: moving memory to disk when RAM is short.

## Lesson 5: End processes safely and set priority

Sometimes a process must be stopped or given less CPU. Doing it safely means trying a graceful close first, understanding what depends on the process, and knowing which processes must never be ended.

### Key ideas
- **End task** in Task Manager asks the application to close; if it does not respond, Windows forces it.
- **End process tree** (Details tab) ends the process and every child process it started.
- Forced termination skips saving: unsaved data is lost and files may be left in an inconsistent state.
- Never end critical system processes such as csrss.exe, wininit.exe or lsass.exe. Windows will crash or restart.
- **Priority** affects how the scheduler shares CPU: Low, Below normal, Normal, Above normal, High, Realtime. Lowering the priority of a heavy batch job keeps the system responsive. Avoid Realtime.

### In practice
- PowerShell: `Stop-Process -Name notepad` or `Stop-Process -Id 4312 -Force`.
- Command Prompt: `taskkill /IM app.exe` (graceful), `taskkill /PID 4312 /F /T` (force, including children).
- If the process belongs to a service, stop the service instead (`Stop-Service`), so Windows records it properly.
- Set priority: Details tab > right-click > Set priority, or `(Get-Process app).PriorityClass = 'BelowNormal'`.

### Common mistakes
- Killing a service's process directly, so its recovery settings restart it immediately.
- Setting a process to Realtime, which can starve the system of CPU.

### Key terms
- **Graceful close**: letting an application exit normally.
- **Process tree**: a process and its children.
- **Priority class**: scheduling importance of a process.
