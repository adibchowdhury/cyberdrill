# Module 32: Windows Attack Telemetry Deep Dive

Windows records a great deal about what happens on a machine. Most of it is routine, and a small part is the trace of an attack. This module teaches defenders to read that telemetry: which process started which, which events point to stolen credentials, how lateral movement and persistence appear in logs, and how to tell an administrator using built-in tools from an attacker doing the same. The focus is detection and response on systems you are responsible for.

## Lesson 1: Process lineage and command-line analysis

Every program on Windows is started by another one. The chain of parents and children is called process lineage, and it is one of the most useful clues an analyst has.

### Key ideas
- **Process creation events:** Security event 4688 (needs process creation auditing, and command-line logging turned on separately) and Sysmon event 1 record the new process, its parent, its user and, if configured, the full command line.
- **Lineage tells a story.** A Word document starting `powershell.exe`, or a web server process starting `cmd.exe`, is unusual and worth a look. Lineage is judged against what is normal for your environment.
- **Command lines carry intent:** encoded commands (`-EncodedCommand`), hidden windows, downloads from the internet and very long strings deserve attention.
- **Parent spoofing and renamed binaries exist,** so also check the file path, hash and signature, not only the name.
- **Enable the right logging first.** Without command-line logging, a 4688 event shows a program ran but not what it was asked to do.

### In practice
Turn on command-line capture in Group Policy: Computer Configuration > Administrative Templates > System > Audit Process Creation > "Include command line in process creation events". Then query recent process creations with PowerShell:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4688} -MaxEvents 50 |
  Select-Object TimeCreated, @{n='Detail';e={$_.Message -split "`n" | Select-String 'Process Name|Command Line' }}
```

When one event looks odd, walk up: who is the parent, and what started it? Then walk down: what did this process start next?

### Common mistakes
- Treating a process name as proof it is the real program.
- Looking at a single event instead of the chain around it.
- Forgetting that command lines can contain passwords, so the logs themselves need protecting.
- Alerting on every PowerShell start rather than on the unusual parent or arguments.

### Key terms
- **Process lineage**: the chain of parent and child processes.
- **Event 4688**: the Windows Security event for a new process.
- **Sysmon**: a Microsoft Sysinternals service that records detailed system activity.
- **Command line**: the full text used to start a program, including its arguments.

## Lesson 2: Credential access signals: LSASS access and Kerberos events

Attackers who gain a foothold often look for credentials to reuse. Defenders can watch the places where credentials live and the events that show them being misused.

### Key ideas
- **LSASS** (`lsass.exe`) holds sign-in secrets in memory on a Windows computer. Tools that read its memory are a common way to harvest credentials. Sysmon event 10 (process access) records which process opened LSASS and with what access rights.
- **Protections:** run LSASS as a protected process (RunAsPPL), use Credential Guard where supported, and keep administrators from signing in to untrusted machines so fewer secrets are in memory.
- **Kerberos events on domain controllers:** 4768 (ticket-granting ticket requested), 4769 (service ticket requested) and 4771 (pre-authentication failed).
- **Kerberoasting signals:** many 4769 events from one account for different service accounts, especially with weak encryption types such as RC4 (`0x17`) where AES is expected.
- **Password guessing signals:** many failed logons (4625, or 4771 for Kerberos) from one source across many accounts.
- **Context decides:** security tools and backup agents may touch LSASS legitimately, so build an allow list from observed, approved software.

### In practice
Look for service ticket requests using RC4 on a domain controller:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769} -MaxEvents 500 |
  Where-Object { $_.Message -match 'Ticket Encryption Type:\s+0x17' } |
  Select-Object -First 20 TimeCreated
```

Run this on a domain controller you administer. If the result is high, find which accounts ask, and move service accounts to AES or to group managed service accounts, which have long random passwords.

### Common mistakes
- Alerting on every LSASS access instead of tuning for unexpected callers and rights.
- Ignoring service accounts with old, weak passwords.
- Reading only one domain controller's log when requests are spread across several.
- Treating a single failed logon as an attack.

### Key terms
- **LSASS**: the Local Security Authority Subsystem Service, which handles sign-in and holds secrets in memory.
- **Kerberos**: the ticket-based authentication protocol used in Active Directory.
- **Kerberoasting**: requesting service tickets to guess the service account's password offline.
- **Credential Guard**: a Windows feature that isolates secrets using virtualisation.

## Lesson 3: Lateral movement telemetry: logon types, service installs and WMI

After getting in, attackers move from one machine to another. Each move leaves a record on the destination, and often on the source.

### Key ideas
- **Logon events (4624)** carry a **logon type**: 2 interactive, 3 network, 4 batch, 5 service, 7 unlock, 10 remote interactive (Remote Desktop), 11 cached interactive. Type 3 and type 10 events between workstations are a common lateral movement clue.
- **Source details matter:** the account, the source address and the workstation name. An administrator account signing in from a laptop it never used is unusual.
- **Service installs:** event 7045 (System log) and 4697 (Security) record a new service. Remote execution tools often work by creating a short-lived service.
- **Remote administration paths:** Remote Desktop, remote PowerShell (WinRM), remote service control and WMI all leave network logons and process creation events on the target.
- **Workstation to workstation traffic is rare** in most organisations, so it is a strong signal once the baseline is known.

### In practice
List remote interactive and network logons for one account over a recent window:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624; StartTime=(Get-Date).AddHours(-24)} |
  Where-Object { $_.Message -match 'Logon Type:\s+(3|10)' -and $_.Message -match 'jsmith' } |
  Select-Object TimeCreated -First 20
```

Replace `jsmith` with the account you are reviewing. Then check for new services around the same time with event 7045. If an account signed in to several machines within minutes, ask whether that matches the person's job.

### Common mistakes
- Treating all type 3 logons as suspicious: file shares generate many.
- Ignoring service accounts that suddenly sign in interactively.
- Not centralising logs, so movement across machines cannot be followed.
- Looking only at the destination and missing the source.

### Key terms
- **Logon type**: a number in event 4624 that says how the user signed in.
- **Lateral movement**: moving from one compromised system to others.
- **Event 7045**: a record that a new service was installed.
- **WMI**: Windows Management Instrumentation, a management interface that can also run remote commands.

## Lesson 4: Persistence telemetry: scheduled tasks, Run keys and WMI subscriptions

Persistence means a way to run again after a restart or sign-in. Attackers create it so that losing their first access does not end the intrusion. Defenders can enumerate and monitor the usual places.

### Key ideas
- **Scheduled tasks:** Security event 4698 records creation, and the Task Scheduler operational log records activity. Check the action, the account it runs as and the trigger.
- **Run keys:** values under `HKLM\Software\Microsoft\Windows\CurrentVersion\Run` and the per-user `HKCU` equivalent start programs at sign-in. Sysmon registry events (12, 13, 14) can record changes.
- **Services:** new or changed services (7045, 4697) can start at boot as SYSTEM.
- **WMI event subscriptions:** a filter, a consumer and a binding can run a command when a condition is met, with no file in the usual startup places. Sysmon events 19, 20 and 21 record them.
- **Startup folders, and newly added accounts** (4720) or group changes (4732) are also persistence.
- **Compare with a baseline.** Keep a known-good list of autostart entries so changes stand out.

### In practice
List scheduled tasks and the programs they run, then review anything unfamiliar:

```powershell
Get-ScheduledTask | Where-Object State -ne 'Disabled' |
  Select-Object TaskName, TaskPath, @{n='Run';e={$_.Actions.Execute}}
```

Check the Run keys:

```powershell
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
```

For WMI subscriptions, use `Get-CimInstance -Namespace root\subscription -ClassName __EventFilter` and look at the filter, consumer and binding classes. Only remove an item after you have recorded it as evidence and confirmed it is not business software.

### Common mistakes
- Checking only the Run key and missing tasks, services and WMI.
- Deleting a persistence item before saving evidence and finding where it came from.
- Removing the item but not the program that created it.
- Not reviewing newly created local administrator accounts.

### Key terms
- **Persistence**: a method to keep access across restarts and sign-outs.
- **Run key**: a registry location whose entries start at sign-in.
- **WMI subscription**: a stored rule that runs a response when a WMI event occurs.
- **Baseline**: a record of what normal looks like.

## Lesson 5: Living-off-the-land binaries: admin use or abuse

Living-off-the-land binaries (LOLBins) are legitimate tools that ship with Windows, such as PowerShell, `certutil`, `bitsadmin`, `mshta`, `rundll32` and `wmic`. Attackers use them because they are already trusted. The hard question for a defender is whether a given use is administration or abuse.

### Key ideas
- **Same tool, different purpose.** `certutil` manages certificates, but can also download files. `bitsadmin` handles transfers, and can fetch a payload.
- **Signals come from context:** the parent process, the user, the time, the arguments and the destination. `certutil -urlcache` with an external address from a finance laptop is not routine.
- **Allow list and baseline** which tools your administrators use, from which machines and accounts. Alert on the rest.
- **Reduce the surface:** Windows Defender Application Control or AppLocker can block tools that most users never need. PowerShell Constrained Language Mode and script block logging add control and visibility.
- **Logging to enable:** PowerShell script block logging (event 4104) and module logging, plus process creation with command lines.
- **A reference helps:** the community LOLBAS project lists legitimate binaries and how they can be abused, which is useful for building detections.

### In practice
A simple triage for a suspicious LOLBin event:

```text
1. Who ran it, and is that person expected to use this tool?
2. What started it (the parent process)?
3. What do the arguments do? Does it reach the internet or a new host?
4. Did it write a file, and where?
5. What happened next on the same machine in the following minutes?
6. If still unclear, ask the administrator, and isolate the host if the answer does not fit.
```

Check script block logs for PowerShell activity:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} -MaxEvents 20 |
  Select-Object TimeCreated, Message
```

### Common mistakes
- Blocking or alerting on a tool without understanding who legitimately needs it.
- Trusting a binary because it is signed by Microsoft.
- Forgetting to turn on script block logging before an incident.
- Closing an alert after asking the user, without confirming with someone else.

### Key terms
- **LOLBin**: a legitimate system binary that can be misused.
- **Script block logging**: PowerShell logging that records the code that runs.
- **AppLocker / WDAC**: Windows features that control which programs may run.
- **Constrained Language Mode**: a PowerShell mode that limits risky language features.
