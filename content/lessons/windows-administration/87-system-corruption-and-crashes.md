# Module 87: System Corruption & Crashes

Sometimes Windows breaks in a way that a restart does not fix: a feature will not open, an update fails to install, or the machine shows a blue screen and restarts. The cause is usually damaged system files, a faulty driver or failing hardware. This module teaches you to check and repair system files with System File Checker, to repair the component store with DISM, to configure and collect memory dumps, to read a blue screen stop code, and to open a dump in WinDbg and find the module that crashed.

## Lesson 1: System File Checker

**System File Checker** (`sfc`) compares the protected Windows system files on a machine against known good copies and replaces any that are damaged or changed. The good copies come from the **component store**, the `WinSxS` folder.

### Key ideas
- `sfc /scannow` scans every protected system file and repairs the ones that do not match.
- It must run from an **elevated** command prompt or PowerShell window.
- A full scan takes several minutes and shows a percentage while it works.
- The result is one of three messages. No integrity violations means nothing was wrong. Repaired files means it fixed what it found. Unable to fix some files means the copy it uses to repair is itself damaged, and DISM is the next step (lesson 2).
- Details of what SFC did are written to `C:\Windows\Logs\CBS\CBS.log`. Lines from SFC contain `[SR]`.
- `sfc /verifyonly` scans without repairing, and `sfc /scanfile=<path>` checks one file.
- SFC checks protected operating system files only. It does not repair your applications or data.

### In practice
- Run a scan from an elevated prompt:

```cmd
sfc /scannow
```

- Pull out just the SFC lines from the log so they are readable:

```cmd
findstr /c:"[SR]" %windir%\Logs\CBS\CBS.log > "%userprofile%\Desktop\sfcdetails.txt"
```

- Run SFC more than once if it repaired something, and confirm the second run is clean.
- To repair an offline Windows installation from recovery media, point SFC at it with `sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows`, using the drive letters that apply in the recovery environment.

### Common mistakes
- Running `sfc` in a normal window and getting an error that says you must be an administrator.
- Closing the window halfway through the scan.
- Treating "unable to fix some files" as the end, instead of running DISM and then SFC again.
- Using SFC as the first answer to every fault, without looking at the event log for the real error.

### Key terms
- **System File Checker (sfc)**: the tool that verifies and repairs protected system files.
- **Component store (WinSxS)**: the folder holding the files Windows uses to service itself.
- **CBS.log**: the servicing log where SFC and DISM write details.
- **Elevated**: running with full administrator rights after User Account Control approval.

## Lesson 2: Repair Windows with DISM

**DISM** (Deployment Image Servicing and Management) works on Windows images, including the one that is running. It can repair the component store itself, which is the source SFC copies from. If SFC cannot fix files, DISM is the tool that fixes SFC's source.

### Key ideas
- `DISM /Online /Cleanup-Image /CheckHealth` is a quick check for a corruption flag recorded earlier. It does not scan.
- `DISM /Online /Cleanup-Image /ScanHealth` scans the component store for damage and can take some minutes.
- `DISM /Online /Cleanup-Image /RestoreHealth` repairs what it finds. By default it downloads good files from **Windows Update**.
- The `/Source` option names another source of good files, such as a mounted install image, when the machine cannot reach Windows Update. Add `/LimitAccess` to stop it contacting Windows Update.
- The correct order is DISM first, then SFC. After DISM repairs the store, `sfc /scannow` can repair the system files from it.
- PowerShell has the same functions: `Repair-WindowsImage -Online -ScanHealth` and `Repair-WindowsImage -Online -RestoreHealth`.
- DISM writes its log to `C:\Windows\Logs\DISM\dism.log`.
- The source image must match the installed version and edition, or the repair fails.

### In practice
- A normal repair sequence:

```cmd
DISM /Online /Cleanup-Image /ScanHealth
DISM /Online /Cleanup-Image /RestoreHealth
sfc /scannow
```

- Repair from a mounted install image when there is no internet access. First mount the ISO, then run, using the mounted drive letter and the image index that matches your edition:

```cmd
DISM /Online /Cleanup-Image /RestoreHealth /Source:WIM:D:\sources\install.wim:1 /LimitAccess
```

- Restart the machine and test the fault that started the investigation. If it still happens, the damage was not the cause.

### Common mistakes
- Running SFC again and again when DISM is what is needed.
- Using an install image from a different version or edition as the source.
- Stopping DISM when the progress bar seems stuck at 20 percent. This is a known behaviour, and it usually finishes.
- Expecting DISM to fix a faulty driver or failing disk.

### Key terms
- **DISM**: the tool that services Windows images, including the running one.
- **Component store**: the repository of Windows files used for repair and updates.
- **RestoreHealth**: the DISM option that repairs component store corruption.
- **Install image (install.wim)**: the file on Windows media that holds the operating system files.

## Lesson 3: Memory dumps

When Windows hits an error it cannot safely recover from, it stops and shows a blue screen. At that moment it can write the contents of memory to disk. That file is a **memory dump**, and it is the evidence you analyse afterwards.

### Key ideas
- Dump types differ in size and detail. A **small memory dump** (minidump) is small and holds the stop code, the loaded drivers and the stack of the thread that crashed. A **kernel memory dump** holds the memory used by the kernel and drivers, and is the usual choice. A **complete memory dump** holds all physical memory and needs a page file large enough to hold it. An **automatic memory dump** is the default and lets Windows size the page file.
- Windows writes the dump to the **page file** first, and copies it to its final location after the next boot, so the system drive must have space and a page file on it.
- Dumps are saved as `C:\Windows\MEMORY.DMP`, and small ones in `C:\Windows\Minidump`.
- Dump settings live in **System Properties > Advanced > Startup and Recovery**, or in the registry under `HKLM\SYSTEM\CurrentControlSet\Control\CrashControl`.
- The **Automatically restart** setting makes the machine reboot at once, so nobody sees the stop code. Turn it off on a machine you are troubleshooting.
- A dump contains whatever was in memory, including possibly passwords and keys. Treat dump files as sensitive data.

### In practice
- Check the current settings:

```powershell
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CrashControl' |
    Select-Object CrashDumpEnabled, AutoReboot, DumpFile, MinidumpDir
```

- Set the dump type from the settings dialog, or choose automatic memory dump in Startup and Recovery. Confirm there is a page file on the system drive.
- After a crash, check that a new file with a recent timestamp is in `C:\Windows\Minidump`. If not, the settings or the disk space need fixing before the next crash.
- Copy dumps to a secure analysis location rather than analysing them on the crashed machine.
- The System log records each unexpected restart as an event with source Kernel-Power and ID 41, and the dump creation as BugCheck, ID 1001.

### Common mistakes
- Finding out after the third crash that no dump was ever written because the page file was disabled.
- Choosing a complete dump on a server with a lot of RAM and too little disk space.
- Emailing dump files to a vendor without thinking about what they contain.
- Leaving automatic restart on while trying to read the stop code from the screen.

### Key terms
- **Memory dump**: a file holding memory contents at the moment of a crash.
- **Minidump**: a small dump with the key information about a crash.
- **Page file**: the disk file Windows uses as overflow for memory, and as the first place a dump is written.
- **Bug check**: the formal name for a stop error that halts Windows.

## Lesson 4: Blue screen analysis

A blue screen shows a **stop code**, such as `IRQL_NOT_LESS_OR_EQUAL` or `PAGE_FAULT_IN_NONPAGED_AREA`, and sometimes the name of a file. The code is a starting point. Real analysis means working out which component was running when the error occurred.

### Key ideas
- A blue screen (a **bug check**) happens when kernel-mode code, which has full access to the system, does something that cannot be tolerated. Most are caused by **drivers**, failing **hardware** (especially memory and disks) or damaged system files.
- The stop code names the kind of error. A few common ones: `DRIVER_IRQL_NOT_LESS_OR_EQUAL` (a driver accessed memory at the wrong time), `SYSTEM_SERVICE_EXCEPTION`, `KERNEL_SECURITY_CHECK_FAILURE`, `CRITICAL_PROCESS_DIED` and `INACCESSIBLE_BOOT_DEVICE` (which also shows up when storage drivers or the boot disk fail).
- A bug check has four **parameters** that give detail about the specific failure. Their meaning depends on the code.
- A pattern is more useful than a single crash. The same driver in every dump points to that driver. Different drivers and different codes each time point to hardware, especially RAM.
- Look at **what changed**: a new driver, a firmware update, a Windows update or new hardware shortly before the first crash.
- Free tools that read dumps include **WinDbg** (lesson 5) and the NirSoft BlueScreenView utility. Windows also reports crashes to **Reliability Monitor**, which shows them on a timeline.

### In practice
- Start with the data you already have: the stop code, the time, and the event log entries from just before the restart.
- Open Reliability Monitor with `perfmon /rel` to see when crashes began and what was installed or updated near that time.
- Roll back or update the suspect driver:

```powershell
Get-CimInstance Win32_PnPSignedDriver |
    Where-Object DeviceName -like '*Network*' |
    Select-Object DeviceName, DriverVersion, DriverDate
```

- If dumps show different faults each time, test memory with the **Windows Memory Diagnostic** (`mdsched.exe`) and check disk health.
- Repair system files with the steps in lessons 1 and 2 if the dump points to a damaged Windows file.
- Record the cause and the fix, so the next engineer does not start from nothing.

### Common mistakes
- Searching only the stop code and applying random fixes from a web page.
- Assuming the file named on the blue screen is the guilty one. It is only the module running at the time and may be a victim of another driver.
- Reinstalling Windows before looking at a single dump.
- Ignoring hardware. A machine with failing RAM can show a different stop code each time.

### Key terms
- **Stop code**: the name or number that identifies the kind of blue screen.
- **Bug check parameters**: four values giving more detail about a specific failure.
- **Driver**: kernel-mode software that lets Windows work with a device.
- **Reliability Monitor**: a tool that shows crashes and changes on a timeline.

## Lesson 5: WinDbg basics

**WinDbg** is Microsoft's debugger. For an administrator it is mainly a dump reader. It is free from the Microsoft Store as **WinDbg**, and part of the Windows SDK.

### Key ideas
- WinDbg needs **symbols**: files that map addresses in the dump to function and module names. Without them the output is mostly raw addresses.
- Microsoft runs a public **symbol server**. The symbol path `srv*C:\Symbols*https://msdl.microsoft.com/download/symbols` stores downloaded symbols in a local cache.
- Open a dump with **File > Open dump file**. WinDbg shows a short summary and tells you to run `!analyze -v`.
- `!analyze -v` runs an automatic analysis that reports the bug check code and parameters, the likely faulting module (`MODULE_NAME`, `IMAGE_NAME`) and a stack trace.
- `lm` lists loaded modules, and `lmvm <name>` shows detail for one, including its version and date.
- `k` displays the call stack of the current thread.
- `.bugcheck` shows the bug check code and parameters.
- `!analyze -v` gives a best guess. It is not a verdict, and you still have to reason about it.

### In practice
- Set the symbol path once, and open the dump:

```text
.symfix C:\Symbols
.reload
!analyze -v
```

- Read the output from the top: the bug check, then `FAILURE_BUCKET_ID`, the faulting module and the stack. Look for a non-Microsoft driver name on the stack.
- Check details of the suspect driver:

```text
lmvm <drivername>
```

- Compare driver versions and dates with those on the vendor's site, update or roll back the driver, and watch for further crashes. The ticket for this module asks for no crashes in 48 hours, so confirm that and record it.
- Keep a note of which dump files you analysed, with dates, so you can show the pattern.

### Common mistakes
- Running `!analyze -v` without symbols and trusting the result.
- Blaming the first non-Microsoft driver on the stack without checking that it is the one that actually failed.
- Analysing a dump on a machine that cannot reach the symbol server and not setting up a local cache.
- Doing the analysis and never applying or verifying a fix.

### Key terms
- **WinDbg**: Microsoft's debugger, used to read crash dumps.
- **Symbols**: files that translate addresses into readable names.
- **Symbol server**: a service that supplies symbol files on demand.
- **!analyze -v**: the WinDbg command that runs an automatic crash analysis.
- **Call stack**: the chain of functions that were active when the crash happened.
