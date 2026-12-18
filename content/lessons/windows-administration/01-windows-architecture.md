# Module 1: Windows Architecture

## Lesson 1: User mode vs kernel mode

Windows runs code in two privilege levels. **User mode** is where applications run: Notepad, browsers, your own scripts. **Kernel mode** is where the core of the operating system and most device drivers run, with full access to memory and hardware. The split exists to protect the system: a crashing app should not take the whole machine down with it.

{{visual:user-kernel-mode}}

### Key ideas
- Each user-mode process gets its own private virtual address space. One app cannot read or overwrite another app's memory directly.
- Kernel-mode code shares a single address space and can touch anything. A bug there can corrupt the whole system.
- When an app needs something only the OS can do (open a file, send network traffic), it makes a **system call**. The CPU switches to kernel mode, the OS does the work, then control returns to the app.
- A crash in user mode ends that process. A crash in kernel mode causes a stop error, the "blue screen".

### In practice
- An app that freezes or closes on its own is a user-mode problem. You fix it at the application level.
- A machine that blue-screens repeatedly usually points to a kernel-mode component, most often a driver.
- In Task Manager's Performance tab, CPU time is split into user and kernel time. Unusually high kernel time often means a driver or hardware issue.

### Common mistakes
- Assuming running as Administrator means running in kernel mode. Administrator is a user-mode account with more permissions; it does not run code in kernel mode.
- Blaming the application for blue screens. Apps cannot directly cause a stop error; a driver or the kernel can.

### Key terms
- **User mode**: restricted mode for applications.
- **Kernel mode**: privileged mode for the OS core and drivers.
- **System call**: a request from an app to the kernel.
- **Stop error (blue screen)**: a kernel-mode crash.

## Lesson 2: The kernel, HAL and drivers

Inside kernel mode, a few components do most of the work. The **kernel** and the **executive** (both in ntoskrnl.exe) manage memory, processes, security and I/O. The **Hardware Abstraction Layer (HAL)** hides differences between hardware platforms. **Device drivers** let Windows talk to specific hardware.

### Key ideas
- **ntoskrnl.exe** contains the kernel (thread scheduling, interrupts) and the executive services: the memory manager, process manager, I/O manager, object manager and security reference monitor.
- **The HAL (hal.dll)** gives the rest of Windows a consistent view of the hardware, so the same Windows build runs on many different motherboards.
- **Drivers** (.sys files, mostly in C:\Windows\System32\drivers) translate generic requests ("read this block") into instructions a specific device understands.
- Because drivers run in kernel mode, a faulty driver can crash or destabilize the entire system.

### In practice
- List loaded drivers: `driverquery` in Command Prompt, or `Get-CimInstance Win32_SystemDriver` in PowerShell.
- Driver files live in `C:\Windows\System32\drivers`.
- After a blue screen, the crash details often name a .sys file. That points you to the driver to update or roll back.

### Common mistakes
- Installing drivers from random download sites. Use the hardware vendor or Windows Update; unsigned or tampered drivers are both a stability and a security risk.
- Updating every driver "just because". Change drivers when there is a reason, and keep a way to roll back.

### Key terms
- **ntoskrnl.exe**: the Windows kernel and executive.
- **HAL**: Hardware Abstraction Layer.
- **Driver**: kernel-mode software for a device.
- **Executive**: the OS services layer inside ntoskrnl.exe.

## Lesson 3: Key system processes

A healthy Windows machine always runs the same core processes. Knowing what they are, where they live and how many of each to expect is basic admin knowledge, and it is how you spot malware pretending to be one of them.

### Key ideas
- **System (PID 4)**: hosts kernel-mode threads. Always present.
- **smss.exe** (Session Manager): starts user sessions early in boot.
- **csrss.exe**: client/server runtime; one per session.
- **wininit.exe**: starts key services in session 0, including services.exe and lsass.exe.
- **services.exe** (Service Control Manager): starts and stops services.
- **lsass.exe**: Local Security Authority; handles sign-ins and security policy. Exactly one should exist.
- **winlogon.exe**: handles interactive sign-in and the secure attention sequence (Ctrl+Alt+Delete).
- **svchost.exe**: generic host for services; many instances are normal.
- **explorer.exe**: the desktop and taskbar for a signed-in user.

### In practice
- All of these run from `C:\Windows\System32`. In Task Manager's Details tab, right-click a process and choose Open file location to confirm.
- In PowerShell: `Get-Process lsass, services, winlogon | Select-Object Name, Id, Path`.
- If explorer.exe crashes, restart it from Task Manager. The desktop returns; the system was never down.

### Common mistakes
- Killing svchost.exe processes to "free memory". They host services the system needs.
- Trusting a process because of its name. A file called svchost.exe running from a user's Downloads folder is a red flag.

### Key terms
- **PID**: process identifier.
- **Session 0**: the isolated session where services run.
- **Service Control Manager**: services.exe, which manages services.

## Lesson 4: Windows editions and what each includes

Windows comes in editions with different features and licensing. Choosing the right one is a real admin decision: the wrong edition can mean a missing feature, such as BitLocker or domain join, or paying for more than you need.

### Key ideas
- **Windows 11 Home**: consumer use. No domain join, no Group Policy Editor, no BitLocker management, cannot host Remote Desktop.
- **Windows 11 Pro**: business basics. Domain join, Group Policy, BitLocker, Hyper-V and Remote Desktop host.
- **Windows 11 Enterprise and Education**: volume-licensed editions that add advanced security and management features for large organizations.
- **Windows Server 2025 Standard**: most server roles; licensing covers up to two virtual machines when all the host's cores are licensed.
- **Windows Server 2025 Datacenter**: unlimited virtual machines on the licensed host, plus datacenter features such as Storage Spaces Direct.
- Both server editions can be installed as **Server Core** (no desktop) or **Desktop Experience** (full graphical shell).

### In practice
- Check the edition: Settings > System > About, `winver`, or `Get-ComputerInfo -Property WindowsProductName`.
- Match the edition to the need: a small office file server is normally Standard; a heavily virtualized host is Datacenter.

### Common mistakes
- Buying Home for business PCs, then discovering they cannot join the domain.
- Choosing Datacenter "to be safe" when Standard covers the requirement.

### Key terms
- **Edition**: a version of Windows with a defined feature set.
- **Server Core**: a server installation without the desktop.
- **Desktop Experience**: a server installation with the full graphical shell.
