# Module 87: System Corruption & Crashes

Sometimes Windows breaks in a way that a restart does not fix: a feature will not open, an update fails to install, or the machine shows a blue screen and restarts. The cause is usually damaged system files, a faulty driver or failing hardware. This module teaches you to check and repair system files with System File Checker, to repair the component store with DISM, to configure and collect memory dumps, to read a blue screen stop code, and to open a dump in WinDbg and find the module that crashed. One server runs through the whole module: APP02, a Windows Server 2025 application server that has begun to restart on its own, and whose last Windows update failed to install.

## Lesson 1: System File Checker

APP02's update failed with an error that mentions a corrupted file, and the Server Manager console now closes whenever you open the Services tool. Something in Windows itself is damaged. Windows keeps a protected set of its own files, and if one is overwritten, truncated by a disk problem or replaced by a faulty installer, features that depend on it misbehave. **System File Checker**, run as `sfc`, is the built-in tool that finds and replaces such files. By the end of this lesson you will be able to run it, read its three possible results, find out which files it touched, and know when to stop and use DISM, the subject of the next lesson.

### What System File Checker does

Windows has a feature called **Windows Resource Protection** that guards important system files, registry keys and folders. System File Checker checks the protected files against known good copies. If a file does not match, it replaces it with the correct one. The good copies live in the **component store**, a folder named `WinSxS` inside the Windows folder. Windows uses the store to service itself: it holds the versions of system files that updates install and that repairs copy from. This is the key to the whole module. SFC repairs system files from the store, so SFC can only work when the store itself is healthy.

SFC looks at protected operating system files and nothing else. It will not repair a damaged database, a broken application or a corrupted document. If a program that is not part of Windows is failing, SFC is the wrong tool.

### Running a scan and reading the result

Open an elevated command prompt or PowerShell window. **Elevated** means started with full administrator rights, which you approve through User Account Control, or with "Run as administrator". SFC refuses to run without it and says that you must be an administrator. Then run `sfc /scannow`. The tool checks every protected file and reports a percentage as it goes. The scan takes several minutes, and closing the window half-way is a mistake: let it finish.

At the end you get one of three messages. "Windows Resource Protection did not find any integrity violations" means every protected file is intact, so the damage is not here. "Windows Resource Protection found corrupt files and successfully repaired them" means it fixed what it found. "Windows Resource Protection found corrupt files but was unable to fix some of them" means the good copy it needed was itself damaged or missing. That last result is not the end of the job. It tells you the component store needs repair, so you move to DISM and then run SFC again.

### Finding out what SFC did

SFC writes its detailed record to the servicing log, `C:\Windows\Logs\CBS\CBS.log`. The log is large, because the servicing system writes to it for many reasons. Lines written by SFC contain the marker `[SR]`, so you can extract just those lines into a file you can read. That is how you learn the name of a file that SFC could not repair, which helps when you search for a cause.

Two other forms are useful. `sfc /verifyonly` scans without repairing anything, which is the right choice when you want to look before you touch a production server. `sfc /scanfile=<path>` checks and repairs one named file. SFC can also repair a Windows installation that will not start. From recovery media you tell it which installation to work on with `/offbootdir` and `/offwindir`, giving the drive letters as they appear in the recovery environment, which are often different from the ones you see when Windows is running.

### Running it again, and knowing when it is not the answer

If SFC repaired something, run it a second time. A clean second run proves the repair held. If the second run finds the same files again, something is damaging them, such as a failing disk, and repeating SFC will not help.

It is tempting to run `sfc /scannow` as the answer to every fault. Do not. Look at the event log first, using the skills from module 81, because the log often names the real problem, such as a failing disk or a bad driver. SFC is a good step when the symptoms point at Windows files: a built-in feature that will not open, updates that fail with corruption errors, or a crash that names a Windows file.

### In practice

- Run a scan from an elevated prompt:

```cmd
sfc /scannow
```

- Pull out just the SFC lines from the log so they are readable:

```cmd
findstr /c:"[SR]" %windir%\Logs\CBS\CBS.log > "%userprofile%\Desktop\sfcdetails.txt"
```

The `findstr` command searches the log for lines containing `[SR]` and the `>` writes them to a text file on your desktop.

- Run SFC more than once if it repaired something, and confirm the second run is clean.
- To repair an offline Windows installation from recovery media, point SFC at it with `sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows`, using the drive letters that apply in the recovery environment.

### Common mistakes

- Running `sfc` in a normal window and getting an error that says you must be an administrator.
- Closing the window halfway through the scan.
- Treating "unable to fix some files" as the end, instead of running DISM and then SFC again.
- Using SFC as the first answer to every fault, without looking at the event log for the real error.

### Key ideas

- SFC checks protected Windows system files against good copies in the component store (`WinSxS`) and replaces any that do not match.
- Run it from an elevated window. `sfc /scannow` repairs, `sfc /verifyonly` only reports and `sfc /scanfile` checks one file.
- Three results: no violations, repaired, or unable to fix some files. The last means the store is damaged and DISM is next.
- SFC's details are in `CBS.log` on lines marked `[SR]`.
- SFC repairs only protected Windows files, not applications or data.

### Key terms

- **System File Checker (sfc)**: the tool that verifies and repairs protected system files.
- **Component store (WinSxS)**: the folder holding the files Windows uses to service itself.
- **CBS.log**: the servicing log where SFC and DISM write details.
- **Elevated**: running with full administrator rights after User Account Control approval.

## Lesson 2: Repair Windows with DISM

On APP02, `sfc /scannow` ends with "found corrupt files but was unable to fix some of them". Lesson 1 explained why: SFC repairs from the component store, and the store itself has damage. You cannot fix the copy machine with the copy machine. The tool that repairs the store is **DISM**, short for Deployment Image Servicing and Management. By the end of this lesson you will be able to check the store for damage, repair it from Windows Update or from installation media, and finish with SFC in the right order.

### What DISM is

DISM is a command-line tool for working on Windows images, which are packaged copies of an operating system. Administrators mostly meet it when they build deployment images, but it can also work on the Windows that is running, which you select with the `/Online` option. Its `/Cleanup-Image` options inspect and repair the component store. PowerShell offers the same functions as the cmdlets `Repair-WindowsImage -Online -ScanHealth` and `Repair-WindowsImage -Online -RestoreHealth`. The two forms do the same work, so use whichever suits your script. The component store is large, because it keeps older versions of files so that updates can be removed, which is why a scan takes minutes and why you should not delete files from `WinSxS` by hand. DISM is the supported way to look after that folder, and manual deletion is a good way to turn a damaged store into a broken one.

### Three levels of checking

Each level goes deeper and takes longer. `DISM /Online /Cleanup-Image /CheckHealth` is the quickest. It does not scan. It only reports whether an earlier operation has already marked the store as damaged, and whether that damage can be repaired. Use it for a fast look. `DISM /Online /Cleanup-Image /ScanHealth` does a real scan of the whole store and can take several minutes. It reports whether it found corruption without changing anything. `DISM /Online /Cleanup-Image /RestoreHealth` scans and then repairs. It is the command that fixes things.

### Where the good files come from

To replace damaged files, `RestoreHealth` needs undamaged copies. By default it gets them from **Windows Update**, or from the repair source your organisation has set with Group Policy. That works for a machine with internet access. A server in a locked-down network may not reach Windows Update, and then the command fails or hangs. For that case, use `/Source` to point DISM at a different place, such as a mounted Windows installation image, and add `/LimitAccess` to tell it not to try Windows Update at all.

An installation image is the file `install.wim`, kept in the `sources` folder on Windows installation media. It can hold several editions, and each has an **index** number. The `/Source:WIM:D:\sources\install.wim:1` form names the file and the index to use. The source must match the installed version and edition of Windows. If APP02 runs Windows Server 2025 Datacenter, you need the Datacenter index of the Server 2025 media, and a Standard index, or an older release, makes the repair fail. You can list the indexes with `DISM /Get-ImageInfo /ImageFile:D:\sources\install.wim`.

### The right order: DISM first, then SFC

Because SFC takes its good files from the store, you repair the store first. The normal sequence is a scan, then `RestoreHealth`, then `sfc /scannow`. After DISM has made the store healthy, SFC can repair the system files from it. If you run SFC first and again after, you only repeat the same failure. DISM writes its details to `C:\Windows\Logs\DISM\dism.log`, and the CBS.log also records the servicing operations, so that is where you look when a repair fails. Look for lines that say a source file could not be found, which means the repair source was wrong, and for error codes you can search for. Once the sequence has finished cleanly, restart the server, because some repairs only take effect after a restart.

### What DISM will not fix

DISM repairs Windows files in the store. It does not repair a faulty driver, a failing disk or an application, and it does not undo a bad configuration. After the repair, restart the machine and test the fault that started the investigation. If the fault is still there, the damage was not the cause, and you should return to the evidence.

One behaviour surprises people. The progress bar can appear to freeze at 20 percent for a long time. This is known behaviour and DISM usually carries on, so do not stop it unless it has made no progress for a very long time.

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

The source `WIM:D:\sources\install.wim:1` means the file `install.wim` on drive D:, index 1.

- Restart the machine and test the fault that started the investigation. If it still happens, the damage was not the cause.

### Common mistakes

- Running SFC again and again when DISM is what is needed.
- Using an install image from a different version or edition as the source.
- Stopping DISM when the progress bar seems stuck at 20 percent. This is a known behaviour, and it usually finishes.
- Expecting DISM to fix a faulty driver or failing disk.

### Key ideas

- DISM works on Windows images, including the running one with `/Online`. `/Cleanup-Image` repairs the component store that SFC copies from.
- `/CheckHealth` is a quick look at a damage flag, `/ScanHealth` scans, and `/RestoreHealth` repairs.
- The default repair source is Windows Update or the Group Policy repair source. `/Source` names another source, and `/LimitAccess` stops DISM using Windows Update.
- The source image must match the installed version and edition.
- Order matters: DISM first, then SFC. Logs are in `dism.log` and `CBS.log`.
- DISM does not repair drivers, disks or applications.

### Key terms

- **DISM**: the tool that services Windows images, including the running one.
- **Component store**: the repository of Windows files used for repair and updates.
- **RestoreHealth**: the DISM option that repairs component store corruption.
- **Install image (install.wim)**: the file on Windows media that holds the operating system files.

## Lesson 3: Memory dumps

The file repairs did not stop APP02 from restarting. At 02:40 it shows a blue screen for a moment and restarts, and by the time anyone arrives there is nothing to see. To find out what happened, you need a record written at the moment of the crash. Windows can save one: a **memory dump**, the contents of memory written to disk when the system stops. By the end of this lesson you will know why a crash produces a dump, which type to choose, where the files go, and how to be sure the next crash leaves evidence.

### Why Windows stops, and what a dump holds

Windows runs most code in a restricted mode called **user mode**, where a failing program can only harm itself. The core of the operating system and the **drivers**, which are the programs that let Windows talk to hardware, run in **kernel mode**, with unrestricted access to memory. If kernel-mode code does something that cannot be tolerated, such as writing to memory that belongs to something else, Windows cannot trust anything that follows. It stops the machine on purpose to protect your data, and shows the blue screen. The formal name for that deliberate stop is a **bug check**. Before it halts, Windows tries to save a snapshot of memory, which is the dump. It is the nearest thing to a flight recorder for a computer.

### Choosing a dump type

Microsoft's documentation lists several types, which trade size against detail. A **small memory dump**, also called a minidump, is the smallest, and holds the stop code, the loaded drivers and the stack of the thread that crashed. A **kernel memory dump** records only the kernel's memory and that of kernel-mode drivers, leaving out user programs. Microsoft describes it as the most useful for most purposes, because it is much smaller than a full dump but omits only the parts of memory that are unlikely to have been involved. A **complete memory dump** records all physical memory, and needs a page file big enough to hold the whole of RAM plus a little extra, so on a server with 256 GB of RAM it needs a very large disk. An **automatic memory dump** is the default setting: it records the same information as a kernel dump but lets Windows manage the size of the page file, which is the simplest choice.

For most servers, automatic or kernel dumps are right. Choose a complete dump only when a vendor or support engineer asks for one, and check the disk space first.

### How the dump gets written

When the crash happens, Windows cannot trust the normal file system code, so it writes the dump first to the **page file**, the file on the system drive that Windows normally uses as overflow for memory. After the next start it copies the data to its final location and the page file goes back to normal use. Two consequences follow. The system drive must have a page file big enough for the dump type you chose. A machine with the page file disabled or too small produces no dump, and you learn that only after the third crash. And the dump appears only after the restart, so if the machine never restarts successfully, you will not find it. The final dump is `C:\Windows\MEMORY.DMP`, and small ones go to `C:\Windows\Minidump`.

### Settings that matter

The settings live in **System Properties > Advanced > Startup and Recovery > Settings**, and in the registry at `HKLM\SYSTEM\CurrentControlSet\Control\CrashControl`. One setting deserves attention. **Automatically restart** makes the machine reboot immediately after the dump is written, which is why nobody sees the stop code on APP02's screen. On a machine you are troubleshooting, turn it off so the blue screen stays up. Afterwards, the System log records the restart as event 41 from Kernel-Power, and the dump creation as a BugCheck event, ID 1001, which gives the stop code and the dump file name.

### Treating dumps as sensitive data

A dump contains whatever was in memory at the moment of the crash, and that can include passwords, encryption keys and personal data. Treat dump files with the care you give any sensitive file. Copy them to a secure analysis location, not an open share, and think before emailing one to a vendor. Support engineers often ask for a dump, and sending one is normal, but use the channel the vendor provides for uploads and send the smallest type that answers their question. A kernel dump is usually enough, and a complete dump of a domain controller or a database server holds far more than anyone needs to see. Delete old dumps when the case is closed, so they do not sit on the disk for years.

### In practice

- Check the current settings:

```powershell
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CrashControl' |
    Select-Object CrashDumpEnabled, AutoReboot, DumpFile, MinidumpDir
```

`CrashDumpEnabled` shows the dump type as a number, and `AutoReboot` shows whether the machine restarts straight away.

- Set the dump type from the settings dialog, or choose automatic memory dump in Startup and Recovery. Confirm there is a page file on the system drive.
- After a crash, check that a new file with a recent timestamp is in `C:\Windows\Minidump`. If not, the settings or the disk space need fixing before the next crash.
- Copy dumps to a secure analysis location rather than analysing them on the crashed machine.
- The System log records each unexpected restart as an event with source Kernel-Power and ID 41, and the dump creation as BugCheck, ID 1001.

### Common mistakes

- Finding out after the third crash that no dump was ever written because the page file was disabled.
- Choosing a complete dump on a server with a lot of RAM and too little disk space.
- Emailing dump files to a vendor without thinking about what they contain.
- Leaving automatic restart on while trying to read the stop code from the screen.

### Key ideas

- Kernel-mode code, such as drivers, can crash the whole system, so Windows stops deliberately with a bug check and saves a dump.
- Types: small (minidump), kernel, complete and automatic. Kernel or automatic suits most servers, and complete needs a page file the size of RAM plus a little more.
- The dump is written to the page file first and copied out after the next start, so the system drive needs a page file.
- Files are `C:\Windows\MEMORY.DMP` and `C:\Windows\Minidump`. Settings are in Startup and Recovery or the CrashControl registry key.
- Turn off automatic restart when you need to see the stop code. Dumps are sensitive and need careful handling.

### Key terms

- **Memory dump**: a file holding memory contents at the moment of a crash.
- **Minidump**: a small dump with the key information about a crash.
- **Page file**: the disk file Windows uses as overflow for memory, and as the first place a dump is written.
- **Bug check**: the formal name for a stop error that halts Windows.

## Lesson 4: Blue screen analysis

APP02 crashed again overnight, and this time the dump was written. The blue screen showed `DRIVER_IRQL_NOT_LESS_OR_EQUAL` and a file name. Before you open the dump, you can already learn a lot from the screen, the event log and the pattern across crashes. A blue screen is a symptom, and your job is to work out which component was running when the system gave up, and then which change put it there. By the end of this lesson you will be able to read a stop code, tell driver faults from hardware faults, and plan an investigation.

### What the stop code and its parameters say

A blue screen shows a **stop code**, a name such as `IRQL_NOT_LESS_OR_EQUAL` or `PAGE_FAULT_IN_NONPAGED_AREA`, and often a hexadecimal number for the same thing. The name says what kind of rule was broken. `DRIVER_IRQL_NOT_LESS_OR_EQUAL` means a driver touched memory at a moment when it was not allowed to. `SYSTEM_SERVICE_EXCEPTION` means an exception happened while Windows was moving from ordinary program code into privileged kernel code to carry out a request. `KERNEL_SECURITY_CHECK_FAILURE` means the kernel found corrupted data in one of its own structures. `CRITICAL_PROCESS_DIED` means an essential Windows process stopped. `INACCESSIBLE_BOOT_DEVICE` means Windows could not reach the disk it starts from, which can mean a storage driver or the disk itself has failed.

Each bug check also has four **parameters**, numbers that give detail about the specific failure. What they mean depends on the code, so you look them up for that code in Microsoft's bug check reference. The code names the kind of mistake. It does not tell you who made it.

### Three common causes

Most blue screens come from one of three places. A faulty or incompatible **driver** is the most common, because drivers run with full access and come from many vendors. Failing **hardware**, especially memory and disks, is the second. A flipped bit in RAM, or a disk that returns bad data, can crash the system in any part of the code. Damaged system files are the third, and lessons 1 and 2 dealt with them. A fourth cause worth knowing is overheating or an unstable power supply, which behaves like failing hardware: crashes under load and none when idle. The practical point is that the cause lives in software, hardware or Windows itself, and each calls for a different test, so decide which family you are in before you start changing things.

### Reading patterns across crashes

One crash is a single data point, and several crashes form a pattern. If every dump names the same driver, that driver is the lead. If each crash has a different stop code and a different faulting module, and none points to the same driver, suspect hardware, most often RAM, because bad memory corrupts whatever code happens to be running. This difference matters. Updating drivers will not cure failing memory, and testing memory will not cure a buggy driver. Timing is also a clue. Crashes that happen at the same time each night point to a scheduled job, such as a backup that loads a storage driver heavily, and crashes that happen only when a particular device is used point to that device's driver.

### Asking what changed

Systems that ran well do not start to crash for no reason. Find the first crash and ask what changed shortly before it: a new driver, a firmware update, a Windows update, a new device or a configuration change. The Reliability Monitor, opened with `perfmon /rel`, shows crashes on a timeline together with software installs and updates, which makes it easy to see "crashes began the day after the storage driver update". The event log from module 81 gives the same information in more detail.

### Why the named file is not always guilty

The blue screen often shows a file name, and it is tempting to blame it. But the file named is only the module that was running at the time the problem was detected. A different driver may have damaged memory earlier, and the one on screen was the victim. Treat the name as a clue to check, not a verdict. This is the reason to look at the dump in WinDbg, covered in the next lesson, and at the stack of calls leading up to the crash.

### A sensible order of work

Start with what you already have: the stop code, the time, and the log entries before the restart. Check Reliability Monitor for what changed. Look at the version and date of the suspect driver and compare them with what the vendor currently provides. If the dumps show varied faults, run **Windows Memory Diagnostic** (`mdsched.exe`) to test memory and check the health of the disks. If a dump points to a damaged Windows file, repair it with lessons 1 and 2. Write down the cause and the fix, so the next engineer does not start from nothing.

### In practice

- Start with the data you already have: the stop code, the time, and the event log entries from just before the restart.
- Open Reliability Monitor with `perfmon /rel` to see when crashes began and what was installed or updated near that time.
- List driver versions and dates to find the one that changed. This example looks at network drivers:

```powershell
Get-CimInstance Win32_PnPSignedDriver |
    Where-Object DeviceName -like '*Network*' |
    Select-Object DeviceName, DriverVersion, DriverDate
```

Compare the version and date with the vendor's site, then update or roll back the driver.

- If dumps show different faults each time, test memory with the **Windows Memory Diagnostic** (`mdsched.exe`) and check disk health.
- Repair system files with the steps in lessons 1 and 2 if the dump points to a damaged Windows file.
- Record the cause and the fix.

### Common mistakes

- Searching only the stop code and applying random fixes from a web page.
- Assuming the file named on the blue screen is the guilty one. It is only the module running at the time and may be a victim of another driver.
- Reinstalling Windows before looking at a single dump.
- Ignoring hardware. A machine with failing RAM can show a different stop code each time.

### Key ideas

- A stop code names the kind of rule that was broken, and four parameters give detail. Neither names the culprit.
- Most blue screens come from drivers, failing hardware (memory and disks) or damaged system files.
- The same driver in every dump points to that driver. Different codes each time point to hardware, especially RAM.
- Ask what changed before the first crash, using Reliability Monitor and the event log.
- The file shown on screen may be a victim, so confirm it with the dump.
- Test memory with Windows Memory Diagnostic when the pattern suggests hardware.

### Key terms

- **Stop code**: the name or number that identifies the kind of blue screen.
- **Bug check parameters**: four values giving more detail about a specific failure.
- **Driver**: kernel-mode software that lets Windows work with a device.
- **Reliability Monitor**: a tool that shows crashes and changes on a timeline.

## Lesson 5: WinDbg basics

The blue screen on APP02 named a driver, and your reasoning from lesson 4 says that name might be a victim. To check, you open the crash dump in a debugger and look at what was running when the system stopped. **WinDbg** is Microsoft's debugger, a tool programmers use to step through code, and an administrator can use it as a dump reader. You do not need to be a programmer for that. By the end of this lesson you will be able to open a dump, load symbols, run the automatic analysis, read its main fields and take the next step.

### Installing it and why symbols matter

WinDbg is free. You can get it from the Microsoft Store as **WinDbg**, and it is also part of the Windows SDK. Install it on an analysis machine, not on the crashed server.

A dump holds raw memory addresses, such as `fffff800'12a4b5c0`. By themselves they mean nothing. **Symbols** are files that map those addresses to the names of functions and modules, so that you see `nt!KeBugCheckEx` and not a number. Microsoft publishes symbols for Windows on a public **symbol server**. WinDbg needs to be told where it is with a **symbol path**, such as `srv*C:\Symbols*https://msdl.microsoft.com/download/symbols`. The part before the second asterisk is a local folder where downloaded symbols are cached, and the part after is the server. The command `.symfix C:\Symbols` sets that same path for you. Without symbols, output is mostly numbers and the analysis can mislead you, which is the commonest beginner error.

### Opening a dump and running the automatic analysis

Choose **File > Open dump file** and select the `.dmp` file. WinDbg loads it and prints a short summary. It shows the bug check code and tells you to run `!analyze -v`. This command, where the `!` marks an extension command and `-v` means verbose, performs an automatic analysis and prints a full report. After setting symbols, run `.reload` so WinDbg reloads the module information, and then `!analyze -v`. The first run can take a minute or two, because WinDbg downloads the symbols for each module it needs and stores them in the cache folder. Later runs on the same machine are quick. If you analyse dumps on a machine with no internet access, copy the symbol cache from another machine, or the report will be full of unresolved names.

### Reading the report

Read the output from the top. It starts with the **bug check** code and its four parameters, and a description. Below are fields that name the likely culprit: `MODULE_NAME` and `IMAGE_NAME` give the module WinDbg thinks was at fault, and `FAILURE_BUCKET_ID` is a label that groups similar crashes, which is useful for searching. Then comes the **stack**, the **call stack**: the list of functions that were active, with the most recent at the top, and each one called by the one below it. A call stack tells the story of how the system arrived at the crash. You look for a driver that is not from Microsoft, whose name sits near the top.

Several commands give more detail. `.bugcheck` shows the code and parameters again. `k` displays the call stack of the current thread. `lm` lists the loaded modules, and `lmvm <name>` shows the details of one, including its version, date and the company that made it. That tells you whether the driver is old, and who to ask for an update.

### Using the answer sensibly

`!analyze -v` gives a best guess. It looks at the stack and picks the most likely module. It is not a verdict, and you must still reason about it. If the named module is a Microsoft file, such as `ntoskrnl.exe`, the cause may be a driver that damaged memory earlier. If the module is a third-party driver, check its version and date, and then compare with the vendor. Look at several dumps. If the same driver appears across crashes, you can be much more confident than from a single dump.

### Closing the loop

A short word on how this differs from a programmer's use of the tool: you are not trying to understand every line, only to find which module was active and whether it keeps appearing. Many administrators never go past `!analyze -v` and `lmvm`, and that is enough to give a vendor a precise report. Analysis is only worth doing if it leads to a change. Update or roll back the driver, or replace the hardware, and then watch. The ticket for this module asks for no crashes for 48 hours, so confirm that and record it. Keep a note of which dump files you analysed, with dates and the module each one named, so you can show the pattern to a vendor or a colleague later.

### In practice

- Set the symbol path once, open the dump and run the analysis:

```text
.symfix C:\Symbols
.reload
!analyze -v
```

- Read the output from the top: the bug check, then `FAILURE_BUCKET_ID`, the faulting module and the stack. Look for a non-Microsoft driver name on the stack.
- Check details of the suspect driver, replacing the name with the driver you found:

```text
lmvm <drivername>
```

The output shows the image path, version, timestamp and company name.

- Compare driver versions and dates with those on the vendor's site, update or roll back the driver, and watch for further crashes.
- Keep a note of which dump files you analysed, with dates, so you can show the pattern.

### Common mistakes

- Running `!analyze -v` without symbols and trusting the result.
- Blaming the first non-Microsoft driver on the stack without checking that it is the one that actually failed.
- Analysing a dump on a machine that cannot reach the symbol server and not setting up a local cache.
- Doing the analysis and never applying or verifying a fix.

### Key ideas

- WinDbg reads crash dumps. It needs symbols, which turn addresses into names, from Microsoft's symbol server and a local cache.
- Open the dump, set the symbol path (`.symfix`), run `.reload` and then `!analyze -v`.
- Read the bug check code, `MODULE_NAME`, `IMAGE_NAME`, `FAILURE_BUCKET_ID` and the call stack.
- `lm`, `lmvm`, `k` and `.bugcheck` give more detail about modules and the stack.
- The analysis is a best guess, so compare several dumps and confirm with driver versions.
- Apply a fix and verify it over time.

### Key terms

- **WinDbg**: Microsoft's debugger, used to read crash dumps.
- **Symbols**: files that translate addresses into readable names.
- **Symbol server**: a service that supplies symbol files on demand.
- **!analyze -v**: the WinDbg command that runs an automatic crash analysis.
- **Call stack**: the chain of functions that were active when the crash happened.
