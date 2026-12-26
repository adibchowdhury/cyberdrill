# Module 1: Windows Architecture

Before you can fix Windows, you need a picture of what it is made of. This module gives you that picture. You will learn how Windows separates ordinary programs from the core of the system, what the kernel, the hardware abstraction layer and drivers each do, which background processes every healthy machine runs, and how the editions of Windows differ. These ideas explain why a blue screen is usually a driver problem, why a process called svchost.exe can be perfectly normal or a sign of malware, and why choosing the wrong edition for a department can cost a company money or leave it without a feature it needs.

## Lesson 1: User mode vs kernel mode

Every program on a computer needs the processor and memory, and every program is written by people who make mistakes. If any program could freely read, change or crash any other part of the machine, one bad app would take down everything else with it. Windows solves this by running code at two different privilege levels. By the end of this lesson you should be able to explain what each level is, why the split exists, how a program crosses from one to the other, and why that tells you where to look when something fails.

### The problem the split solves

Picture a shared office where everyone has a key to every room, including the server room and the safe. One careless person could lock the front door by mistake or knock over a rack of equipment, and nobody could stop it. A sensible office hands out keys by need: most people get their own desk, and only a few trusted staff can enter the server room.

A processor works the same way. Modern processors can run code in more than one privilege level, and Windows uses two of them. **User mode** is the restricted level, where ordinary programs run: your web browser, Notepad, a PowerShell window, a database server. **Kernel mode** is the privileged level, where the core of the operating system and most device drivers run. Code in kernel mode can read and write any memory and give instructions directly to the hardware. Code in user mode cannot.

### Private memory in user mode

Each program that runs in user mode is a **process**, and each process gets its own **virtual address space**. That is a private range of memory addresses that belongs to that process alone. When Notepad reads the address 0x1000, Windows quietly translates it to some real spot in the machine's memory, and when your browser reads the very same address 0x1000, Windows translates it to a completely different spot. Neither program can see or change the other's memory by accident, because from each program's point of view the other one does not exist.

This is why one program can fail without affecting the rest. Suppose a PDF viewer has a bug and crashes. Windows ends that one process and frees the memory it was using. Your browser, your email and the operating system itself carry on, because none of them shared the viewer's address space.

Kernel mode is different. All the code running in kernel mode, which means the core of Windows and every kernel-mode driver, shares a single virtual address space. There are no walls between those components, so they must be trusted to behave. A bug in one of them can overwrite the memory of another and corrupt the whole system.

### How a program asks the kernel for help

User-mode programs cannot touch the disk, the network card or the screen directly. Those jobs belong to kernel mode. So how does Notepad save a file?

Follow one example. You press Ctrl+S in Notepad to save `report.txt`. Notepad is running in user mode, so it makes a **system call**, which is a formal request to the operating system for something only the kernel may do. The request goes through the Windows programming interfaces that Notepad was built with, and eventually reaches a small piece of code that switches the processor from user mode to kernel mode. Now the kernel checks that you are allowed to write to that folder, asks the file system and the storage driver to put the bytes on the disk, and receives the result. Then the processor switches back to user mode and hands Notepad the answer: the file was saved, or access was denied.

Two things follow from this. First, the switch is the guard at the door: a user-mode program can never simply declare itself privileged, it can only ask, and the kernel decides. Second, every request has to cross the boundary, which costs a small amount of time, so the design always balances safety against speed.

{{visual:user-kernel-mode}}

Follow the diagram from an app in user mode down through the system call into kernel mode and back, and notice that the app never touches the hardware itself.

### What a crash looks like at each level

The split tells you how failures behave, and that helps you diagnose them. When code in user mode crashes, Windows ends only that process. You see a program disappear or a "has stopped working" message, and everything else keeps running. You fix this at the application level: reinstall or update the program, check its settings, or look at its logs.

When code in kernel mode makes a fatal mistake, Windows cannot trust any memory any more, because the faulty code could have damaged anything. The safest thing it can do is stop. It halts the machine and shows a **stop error**, commonly called the **blue screen of death**, with a stop code such as `DRIVER_IRQL_NOT_LESS_OR_EQUAL` and sometimes the name of a file. Windows also writes the contents of memory to a **dump file** so you can look at the cause afterwards. By default, small dump files go to `C:\Windows\Minidump`.

So a machine that blue-screens repeatedly points you at kernel mode, and in practice at a driver, because drivers are the kernel-mode code written by many outside companies. Lesson 2 looks at drivers in detail.

### Administrator is not kernel mode

Many beginners mix up two ideas that sound alike. An **Administrator** account is a user account with more permissions: it can install software, change system settings and manage other users. But a program started by an Administrator still runs in user mode, in its own private address space, and still has to make system calls and ask the kernel for everything. Privilege level in the processor and permission level in the account system are two separate things. Administrator rights decide what the kernel will agree to do for you. Kernel mode decides what the code is physically able to do.

### In practice

- A user says "Excel froze and closed." That is a user-mode failure. You check for updates or add-ins, repair the Office installation if needed, and the rest of the PC was never at risk.
- A server restarts by itself every few days and the event log shows a bug check. That is kernel mode. Open the dump with a debugger or check the event details for the stop code and the driver file named.
- Open Task Manager, go to the Performance tab, right-click the CPU graph, and choose to show kernel times. The graph then draws two lines: total CPU time and the part spent in kernel mode. A little kernel time is normal because every file or network request uses it. Kernel time that stays high while little else is happening often points to a driver or failing hardware.
- To see the stop-error settings, open System Properties, then Advanced, then Startup and Recovery. The "Write debugging information" option controls what kind of dump Windows saves.

### Common mistakes

- Assuming that "Run as administrator" means the program runs in kernel mode. It does not; it only has more permission.
- Blaming an application for blue screens. A user-mode program cannot cause a stop error by itself. The cause is a driver or the kernel.
- Restarting a crashed machine and moving on. If you do not look at the stop code or the dump, the crash will probably return.

### Key ideas

- Windows runs code in two privilege levels so that a failing program cannot damage the rest of the system.
- User-mode processes each have a private address space; kernel-mode code shares one.
- A program crosses into kernel mode only by making a system call, and the kernel decides whether to do the work.
- A user-mode crash ends one process. A kernel-mode crash stops the whole machine with a stop error.
- Administrator is an account permission, not a processor mode.

### Key terms

- **User mode**: the restricted level where applications run.
- **Kernel mode**: the privileged level where the operating system core and drivers run.
- **Process**: a running program with its own private virtual address space.
- **System call**: a request from a program to the kernel for something only the kernel may do.
- **Stop error (blue screen)**: the halt Windows performs after a fatal kernel-mode failure.
- **Dump file**: a copy of memory saved at a crash for later analysis.

## Lesson 2: The kernel, HAL and drivers

Lesson 1 showed that the most privileged code in Windows runs in kernel mode. That code is not one big block. It is a small set of components, each with its own job, and an administrator who knows who does what can read a crash report or a driver list and know where to start. By the end of this lesson you should be able to name the main kernel-mode components, explain why Windows has a hardware abstraction layer, describe what a driver does, and say why drivers are the most common cause of blue screens.

### The Windows kernel and the executive

The center of Windows is a file called `ntoskrnl.exe`, which lives in `C:\Windows\System32`. Two layers sit inside it. The lower layer is the **kernel**, which does the most basic work: it decides which thread runs on which processor core and for how long (scheduling), and it handles **interrupts**, the signals that hardware sends when it needs attention, such as a key press or a network packet arriving.

The upper layer is the **executive**, a collection of services that manage the major resources of the machine. You do not need to memorize them, but knowing the names helps when you read documentation:

| Executive component | What it manages |
| --- | --- |
| Memory manager | Virtual memory, the private address spaces from lesson 1, and the page file |
| Process manager | Creating and ending processes and threads |
| I/O manager | Passing requests to and from drivers for disks, network cards and other devices |
| Object manager | Naming and tracking system objects such as files, processes and registry keys |
| Security reference monitor | Checking whether an account may do what it asks, using permissions |

Think of the executive as the departments of a company and the kernel as the person who schedules everyone's work. A program that wants to open a file asks the I/O manager, which first has the security reference monitor confirm the account has access, and then passes the request on to a driver.

### Why Windows has a hardware abstraction layer

Different computers have different motherboards, interrupt controllers and timers. If the kernel had to know the details of every one, Microsoft would need a different Windows for each model. Instead, a thin layer called the **hardware abstraction layer**, or **HAL**, sits between the kernel and the platform. It lives in the file `hal.dll`.

The HAL answers questions such as "how do I send this signal to the second processor?" in the way that the particular motherboard needs, while presenting the kernel with one consistent set of operations. The result is that the same Windows installation can run on a laptop, a desktop and a rack server, as long as drivers exist for the devices. You rarely work with the HAL directly, but it explains why Windows is portable across hardware.

### What a driver is and what it does

Hardware speaks hardware languages. A solid-state drive, a graphics card and a Wi-Fi adapter each expect their own commands. The operating system, meanwhile, wants to ask simple, general questions: "read 4 KB from this file" or "send this packet".

A **device driver** is a piece of software that translates between the two. Windows sends a generic request to the driver, and the driver converts it into the exact instructions that device understands, then reports the outcome back. Most drivers are `.sys` files, and the ones that come with Windows or that are installed for devices are stored in `C:\Windows\System32\drivers`. A driver is loaded when Windows starts, or when the device it controls is plugged in.

Walk through an example. You open a spreadsheet saved on a drive in the machine. The file system driver turns "give me bytes 0 to 4095 of this file" into a list of disk locations. It passes that to the storage driver, and the storage driver sends the actual commands to the disk controller. The data comes back along the same chain, and Notepad or Excel receives it without knowing anything about the disk model.

### Why drivers cause blue screens

Most drivers run in kernel mode, in the same shared address space as the rest of the kernel. (Some drivers are written to run in user mode, and those cannot take the system down.) Running in kernel mode gives a driver the speed it needs to talk to hardware, but also means no wall protects Windows from its mistakes. If a driver writes to memory it does not own, or waits forever for a device that stopped responding, Windows cannot continue safely and issues a stop error.

Drivers are also the part of the kernel written by the widest range of authors: every maker of a graphics card, printer, antivirus product or virtual network adapter. Microsoft reduces the risk in several ways. Drivers are digitally **signed**, which proves who published the file and that nobody has altered it, and 64-bit Windows will not load a kernel-mode driver that is not signed. Microsoft also tests and distributes many drivers through Windows Update.

When a blue screen names a file, the file is often the driver that was running when things went wrong. A name like `nvlddmkm.sys` or `tcpip.sys` tells you where to look. Be careful, though: the named file is where the crash was noticed, which is usually, but not always, where the fault is.

### In practice

- You want to know what drivers a server has loaded. Run `driverquery` in Command Prompt for a table of the installed drivers and their properties. In PowerShell, use this to see names, state and file path:

```powershell
Get-CimInstance Win32_SystemDriver | Select-Object Name, State, PathName
```

- A `State` of `Running` means the driver is loaded now. `PathName` shows the file location, such as `C:\Windows\System32\drivers\tcpip.sys`.
- To see whether the loaded drivers are signed, run `driverquery /si`. Any driver the command does not report as signed deserves a closer look.
- After a blue screen, check the stop code and file name in the on-screen message or in Event Viewer under Windows Logs, System. If it names a driver, update that driver from the hardware vendor, or roll it back in Device Manager (right-click the device, Properties, Driver, Roll Back Driver) if the crashes started after an update.

### Common mistakes

- Downloading drivers from random websites. Use the hardware maker, the computer maker or Windows Update. Unsigned or altered drivers run with full kernel power and are both a stability and a security risk.
- Updating every driver just because a tool says there is a newer one. Change drivers when there is a reason, and know how you will go back if the new one is worse.
- Treating the file named in a crash as proof. It is a strong clue, not a verdict, so check whether the crashes started after a change.

### Key ideas

- The kernel schedules threads and handles interrupts; the executive manages memory, processes, I/O, objects and security. Both live in `ntoskrnl.exe`.
- The HAL hides hardware differences so one Windows build runs on many machines.
- A driver translates general operating system requests into instructions a specific device understands.
- Most drivers run in kernel mode, so a faulty driver can stop the whole system. Signing and testing reduce that risk.

### Key terms

- **ntoskrnl.exe**: the file that contains the Windows kernel and executive.
- **Executive**: the group of kernel-mode services that manage memory, processes, I/O, objects and security.
- **Interrupt**: a signal from hardware asking for the processor's attention.
- **HAL (hardware abstraction layer)**: the layer, in hal.dll, that hides hardware differences from the kernel.
- **Device driver**: software, usually running in kernel mode, that lets Windows control a specific device.
- **Driver signing**: a digital signature proving who published a driver and that it was not changed.

## Lesson 3: Key system processes

When you open Task Manager on a freshly started Windows machine you will see dozens of processes you never launched. Some are essential, some are normal, and a few names are exactly what malware likes to imitate. A new administrator who recognizes the core set can tell in seconds when something is wrong. By the end of this lesson you should know what the main system processes do, where they run from, how many of each to expect, and how to check a suspicious one.

### How Windows starts its own processes

Windows builds itself up in a fixed order, and each core process starts the next. At the bottom is the process called **System**, with process ID (PID) 4. It is not a normal program you could start: it is the process that owns the threads running inside the kernel. There is always exactly one.

Next the kernel starts **smss.exe**, the **Session Manager**. A **session** is an isolated set of resources that belongs to one logged-on user, or to the system itself. Session 0 is reserved for background services, and your own desktop lives in session 1 or higher. This separation stops a program on your desktop from interfering directly with services. Smss.exe creates sessions and, for each one, starts the processes that session needs.

Each session gets a copy of **csrss.exe**, the client/server runtime, which supports the console windows and some of the plumbing for the user interface. So on a normal machine you see one csrss.exe for session 0 and one more for each interactive session.

### Session 0: wininit, services and lsass

In session 0, **wininit.exe** starts the key system services. It launches **services.exe**, the **Service Control Manager**. A **service** is a program that runs in the background without a window, such as the print spooler or the Windows Update service, and the Service Control Manager starts them in order and stops them on request. Module 10 covers services properly. Wininit.exe also launches **lsass.exe**, the **Local Security Authority Subsystem Service**.

Lsass.exe is the security guard of the machine. When you sign in, it checks your password against the local account database or the domain, applies the security policy, and creates an **access token**, the badge Windows later checks whenever you open a file or start a program. There should be exactly one lsass.exe. The system depends on it, so never end it by hand: doing so can make Windows shut down or restart. Because it holds sensitive secrets in memory, attackers often try to read its memory to steal passwords, so defenders protect it with features such as LSA protection and Credential Guard, which you will meet in the security modules.

### Session 1: winlogon and explorer

In each interactive session, **winlogon.exe** handles the sign-in. It is the process that responds to the **secure attention sequence**, Ctrl+Alt+Delete, which cannot be faked by ordinary programs, and it displays the sign-in screen, loads your profile and starts your shell. The shell is **explorer.exe**, which draws the desktop, the taskbar and the Start menu, and which opens File Explorer windows. Closing explorer.exe makes the desktop vanish, but the machine keeps running and you can start it again from Task Manager with Run new task.

### svchost.exe: one name, many jobs

The process you will see most often is **svchost.exe**, the service host. Windows has far more services than it wants separate processes for, so many services are written as libraries (DLL files) that need a program to host them. Svchost.exe is that host. Services are grouped, and several svchost.exe processes appear, each hosting one or more services. Modern Windows also gives larger or more sensitive services their own svchost.exe so that one failure does not take down others. Seeing 50 or more svchost.exe processes on a busy server is normal.

Every svchost.exe has a command line that names the group it serves. That lets you ask which services a given process hosts, and the answer is often what turns "this one uses a lot of memory" into a clear fix.

### Spotting an impostor

The core processes above all run from `C:\Windows\System32`. Malware often names itself after a real one, with a tiny change like `svch0st.exe` or `lsasss.exe`, or uses the exact right name but runs from somewhere writable, such as a user's Downloads folder or `C:\Users\Public`. Two checks catch most of these: is the location right, and is the number of copies right? Only one lsass.exe, one services.exe and one wininit.exe should exist, and winlogon.exe and csrss.exe appear once per session. A third check is the digital signature: a genuine Windows file is signed by Microsoft, and a file that claims to be one but has no valid signature should not be trusted.

### In practice

- You see an odd svchost.exe using a lot of CPU. In Task Manager, open the Details tab, right-click it and choose Go to service(s) to see what it hosts. From Command Prompt, `tasklist /svc` lists each svchost.exe next to the services inside it.
- To verify the real location and ID of the core processes, use PowerShell as an administrator:

```powershell
Get-Process lsass, services, winlogon | Select-Object Name, Id, Path
```

- Each should show a path under `C:\Windows\System32`. Anything else needs investigating.
- To see the command line a process was started with, which exposes the group an svchost.exe is serving, use:

```powershell
Get-CimInstance Win32_Process -Filter "Name='svchost.exe'" | Select-Object ProcessId, CommandLine
```

- If explorer.exe crashes and the taskbar disappears, press Ctrl+Shift+Esc, choose Run new task, and enter `explorer.exe`. The desktop returns because the system underneath was never down.

### Common mistakes

- Ending svchost.exe processes to free memory. They host services that Windows and other programs depend on, and ending the wrong one can disrupt the machine. Find the service inside and deal with that instead.
- Trusting a process because of its name. Always check the path and the number of copies.
- Assuming a lot of processes means a problem. A healthy Windows machine has many.

### Key ideas

- System (PID 4) holds the kernel threads. Smss.exe creates sessions. Wininit.exe starts services.exe and lsass.exe in session 0.
- Winlogon.exe handles interactive sign-in and Ctrl+Alt+Delete; explorer.exe provides the desktop.
- Lsass.exe checks sign-ins and security policy. There should be exactly one.
- Svchost.exe hosts many services, so many copies are normal.
- Core processes run from `C:\Windows\System32`; the same name from anywhere else is a red flag.

### Key terms

- **PID**: the process identifier, a number that identifies a running process.
- **Session**: an isolated set of resources for one logged-on user, or for services in session 0.
- **Service Control Manager**: services.exe, which starts, stops and manages services.
- **lsass.exe**: the Local Security Authority process that checks sign-ins and enforces security policy.
- **Access token**: the record of who you are and what you may do, created at sign-in.
- **svchost.exe**: the process that hosts services implemented as DLLs.

## Lesson 4: Windows editions and what each includes

The same version of Windows is sold in several editions, and the differences are not cosmetic. An edition decides whether a PC can join your company domain, whether you can manage disk encryption centrally, whether it can host a Remote Desktop session, and how many virtual machines a server may run. Pick the wrong one and you either cannot do the job or you pay for features nobody uses. By the end of this lesson you should be able to compare the main desktop and server editions, and recommend one for a described need.

### Why editions exist

Microsoft sells Windows to people with very different needs. A student needs a simple, inexpensive system. A hospital needs central management, strong security controls and the ability to roll out settings to thousands of machines. The core of Windows, which you studied in the earlier lessons, is the same in all of them. What changes is which features are switched on and how the license is sold. As an administrator you will often be asked "which one should we buy?" and the answer has to come from the requirements.

### The desktop editions

**Windows 11 Home** is for personal use. It runs applications and includes basic protections, but it lacks the management features a business relies on. It cannot join an Active Directory domain, so you cannot sign in to it with a company account the usual way, and it does not include the Local Group Policy Editor. It also cannot act as a Remote Desktop host, although it can connect to other machines. It includes device encryption on supported hardware, but not the full BitLocker management that Pro offers.

**Windows 11 Pro** is the business starting point. It can join a domain, or a cloud directory called Microsoft Entra ID, and it includes Group Policy, BitLocker drive encryption with management options, Hyper-V virtualization and the ability to host Remote Desktop connections. A small company with a handful of PCs often needs nothing more than this.

**Windows 11 Enterprise** is sold through volume licensing for organizations. It adds advanced security and management features aimed at large fleets, such as extra protection against stolen credentials and more control over application use. **Windows 11 Education** is similar and is sold to schools. There are also **Pro for Workstations**, for heavy-duty hardware, and **IoT Enterprise**, which is intended for fixed-purpose devices such as kiosks and machines in factories.

| Need | Home | Pro | Enterprise |
| --- | --- | --- | --- |
| Join an Active Directory domain | No | Yes | Yes |
| Group Policy | No | Yes | Yes |
| BitLocker with management | No | Yes | Yes |
| Hyper-V | No | Yes | Yes |
| Host Remote Desktop | No | Yes | Yes |
| Advanced security features for large fleets | No | No | Yes |

### The server editions

Servers are a separate product. **Windows Server 2025 Standard** includes most of the roles a typical company needs, such as file serving, DNS, DHCP and Active Directory. Windows Server is licensed by processor core (Microsoft's price page quotes both editions as packs of 16 core licenses, and client access licenses are bought separately for the people or devices that use the server). Standard's license lets you run up to two virtual machines on a licensed host, so it suits physical servers and lightly virtualized ones. **Windows Server 2025 Datacenter** allows an unlimited number of virtual machines on the licensed host and includes extra features such as Storage Spaces Direct and the Network Controller used for Software-Defined Networking. It costs more, so it makes sense for a host that will run many virtual machines.

Both server editions can be installed in two ways. **Desktop Experience** gives you the familiar graphical desktop. **Server Core** has no desktop, only a command prompt and PowerShell, which means a smaller install, fewer updates and less attack surface. You manage Server Core remotely or from the command line.

### Choosing by requirement

Work from requirements to edition, not the other way. Suppose a company asks about three departments. Finance needs full-disk encryption managed by IT, joins the domain and receives Group Policy settings: that needs Pro at least, and Enterprise if there are advanced security requirements. A warehouse kiosk that only runs one app does not need a domain, so the cheapest suitable edition may be enough, though IoT Enterprise is built for such fixed-purpose devices. A shared reception PC that must join the domain also needs Pro, since Home cannot. Write the reason next to each choice, because a recommendation without a reason cannot be checked.

For servers, count virtual machines. A small office with one physical file server and no virtualization needs Standard. A host that will run twenty virtual machines costs less to license as Datacenter.

### Changing edition later

An edition is not permanent. Windows 11 Home can be upgraded to Pro in place, by entering a Pro product key or buying the upgrade in Settings, without reinstalling or losing files. Moving between Pro and Enterprise works in a similar way, usually through a license assigned to the user or the organization. This matters when a purchase goes wrong: a batch of Home laptops is an inconvenience rather than a disaster, though the upgrade still costs money and time for every machine. Servers are different. You normally decide the edition when you install, and the licence decides how many virtual machines the host may run, so it is worth getting that decision right at the start.

### In practice

- To see which edition a computer runs, open Settings, then System, then About, or run `winver`. In PowerShell:

```powershell
Get-ComputerInfo -Property WindowsProductName, WindowsEditionId
```

- A user cannot join a laptop to the domain and the option is missing. Check the edition first; if it is Home, the fix is to upgrade it to Pro, not to troubleshoot the network.
- Before buying, list the features each group needs and mark each against the edition table. A choice is justified when every needed feature is present and no costly feature is unused.

### Common mistakes

- Buying Home for business PCs and discovering later that they cannot join the domain or take Group Policy.
- Choosing Datacenter to be safe when Standard covers the number of virtual machines.
- Picking an edition by price alone, without checking which features the department needs.

### Key ideas

- Editions share the same core and differ in features and licensing.
- Home is for personal use. Pro adds domain join, Group Policy, BitLocker, Hyper-V and Remote Desktop hosting. Enterprise and Education add security and management features for large fleets.
- Server 2025 Standard permits two virtual machines on a licensed host; Datacenter permits unlimited ones.
- Server Core has no desktop and is managed from the command line or remotely.
- Choose by requirement and write down the reason.

### Key terms

- **Edition**: a version of Windows with a defined feature set and license.
- **Domain join**: adding a computer to an Active Directory domain so it can be managed centrally.
- **BitLocker**: Windows drive encryption.
- **Server Core**: a server installation with no desktop.
- **Desktop Experience**: a server installation with the full graphical desktop.
- **Volume licensing**: a way for organizations to buy many licenses under one agreement.
