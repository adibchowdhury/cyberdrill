# Fact check: W-T1 Windows Administration module 1 (Windows Architecture)

Date: 2026-12-23. Checked by sim-engineer.

## Pages opened

- Lesson 1: Microsoft Learn, "User Mode and Kernel Mode" (windows-hardware/drivers/gettingstarted) and "Small Memory Dump" (Minidump folder).
- Lesson 2: "Windows Kernel-Mode HAL Library", "Driver Signing With Digital Signatures", "driverquery", and "Win32_SystemDriver class" (Name, State, PathName).
- Lesson 3: "tasklist" (/svc), "Service control manager", and "Configure added LSA protection" (LSASS, LSA protection, Credential Guard).
- Lesson 4: "Comparison of Windows Server editions", "Locks and limits in Windows Server" (2025 column), "Enable Remote Desktop on your PC", "BitLocker device encryption" (editions, device encryption), "Get-ComputerInfo", "Hardware Requirements for Windows Server" (Server Core).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 2 | A driver runs in kernel mode | Most drivers do; some run in user mode (the User Mode and Kernel Mode page says so). Key idea and key term reworded the same way |
| 2 | Windows can refuse to load an unsigned driver | 64-bit Windows will not load a kernel-mode driver that is not signed |
| 2 | `driverquery` shows names, types and link dates | The page does not list columns, so it now says "the installed drivers and their properties" |
| 2 | Any unsigned driver deserves a look | Any driver `/si` does not report as signed |
| 4 | Datacenter adds Software-Defined Networking | Network Controller (Datacenter only) and Storage Spaces Direct (Datacenter only) |
| 4 | Server licensing is tied to the physical cores of the host | Reworded: the licence decides how many virtual machines the host may run (core licensing could not be confirmed) |

## Confirmed without change

Private versus shared address space and the crash behaviour; `C:\Windows\Minidump` (`%SystemRoot%\Minidump`); `driverquery /si`; `Win32_SystemDriver` properties and the `Running` state; `tasklist /svc`; LSA protection and Credential Guard; Standard allows two virtual machines and Datacenter unlimited on Server 2025; Home cannot host Remote Desktop; BitLocker enablement on Pro, Enterprise and Education while device encryption is on all editions; Server Core and Desktop Experience installation options; `Get-ComputerInfo -Property`.

## Could not confirm

- The Windows 11 edition comparison pages (Home cannot join a domain, no Local Group Policy Editor, Hyper-V on Pro) returned no page.
- The start order System, smss.exe, csrss.exe, wininit.exe, services.exe, lsass.exe, winlogon.exe, explorer.exe; session 0 for services; "Windows restarts if lsass.exe ends"; the roles of the executive components; `hal.dll` and `ntoskrnl.exe` as file names; the Task Manager "show kernel times" option; "Go to service(s)"; 50 or more svchost.exe being normal; Windows 11 Pro for Workstations and IoT Enterprise descriptions.
- Per-core Windows Server licensing (licensing page returned no page).
- `driverquery` default columns.

## Second pass, 2026-12-26 (lesson-writer)

Pages opened: Microsoft Learn "Interactive Services" (Win32 services), "Windows edition upgrade paths" (Windows deployment), "Configure added LSA protection", the Windows Server pricing page on microsoft.com, and the "Windows Kernel-Mode HAL Library" and "User Mode and Kernel Mode" pages.

- Now confirmed: all services run in session 0 (Interactive Services page); Windows Server Standard and Datacenter are priced as 16 core licenses with CALs required for each accessing user or device (pricing page, so the lesson now says Server is licensed by core); Pro for Workstations exists, Home upgrades to Pro by entering a key, Pro moves to Enterprise by licence (edition upgrade page).
- Changed: "If lsass.exe ends, Windows restarts" is not stated on any official page, so the lesson now says the system depends on it and ending it can make Windows shut down or restart.
- Still not confirmed on official pages: the exact start order of System, smss.exe, csrss.exe, wininit.exe, services.exe, lsass.exe, winlogon.exe and explorer.exe; the roles of the executive components; `hal.dll` and `ntoskrnl.exe` file names (the HAL page opened but did not name the files); Task Manager "show kernel times" and "Go to service(s)"; 50 or more svchost.exe being normal; the IoT Enterprise description; the minimum of 16 core licenses per server (only the pack size was found). These are standard Windows Internals material and left as written.
