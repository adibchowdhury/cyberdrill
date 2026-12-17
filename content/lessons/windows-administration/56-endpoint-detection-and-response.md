# Module 56: Endpoint Detection & Response

Antivirus blocks known bad files. **Endpoint detection and response (EDR)** goes further: it records what happens on every computer (processes started, files changed, network connections made) and raises an alert when behaviour looks like an attack. When an alert fires, an administrator has to decide quickly whether it is real, stop it spreading, find how the attacker stays on the machine, and clean it up. This module walks through that sequence, using the Windows tools you already know alongside an EDR console such as Microsoft Defender for Endpoint.

## Lesson 1: Read an EDR alert

An EDR console turns thousands of raw events into a short list of alerts. Your first job is to read an alert well enough to decide one thing: is this a **true positive** (real malicious activity) or a **false positive** (a harmless action that looked bad)?

### Key ideas
- An **alert** says that something suspicious happened on a device. An **incident** groups related alerts, for example several alerts on one laptop or one user, so you investigate the whole story once.
- Every alert should tell you: the **device**, the **user** it ran as, the **time**, the **severity**, the **detection source** (for example behaviour, antivirus signature or cloud reputation), and the **process or file** involved.
- The command line matters more than the program name. `powershell.exe` is normal; `powershell.exe -enc <long base64 text>` hiding its instructions is not.
- Many alerts map to a technique in the **MITRE ATT&CK** framework, such as "Command and Scripting Interpreter". The technique name tells you what the attacker was trying to do.
- Judge context. Ask: is this device a server or a laptop? Is this user an administrator? Does the program come from a software deployment you recognise? Has it been seen on other devices?
- Severity is a guide, not a verdict. A low-severity alert on a domain controller can matter more than a high-severity one on a test machine.

### In practice
- Open the alert and write down the device, user, time, process, command line and what triggered it.
- Check whether the same file or command appears in other alerts or on other devices. Widespread and old usually means a known tool; new and on one machine deserves more attention.
- Compare against change records. A scheduled script or an admin working on the machine can explain an alert.
- Confirm on the machine itself. Windows keeps its own record of Defender detections:

```powershell
Get-MpThreatDetection | Select-Object InitialDetectionTime, ProcessName, Resources, ThreatID
```

- Mark the alert true or false positive and record your reason, so the next person does not repeat the work.

### Common mistakes
- Closing an alert as a false positive because "that program is normal" without reading the command line.
- Investigating one alert alone when the incident already shows five related alerts.
- Trusting severity alone and ignoring which device it is.
- Not writing down why a decision was made.

### Key terms
- **EDR**: software that records endpoint activity, detects attacks and lets you respond.
- **Alert / incident**: one detection / a group of related detections.
- **True / false positive**: a real attack that was detected / harmless activity wrongly flagged.
- **MITRE ATT&CK**: a public catalogue of attacker techniques.

## Lesson 2: Follow a process tree

Every program is started by another program. Following that chain of **parent and child processes** shows how an attack began and what it did next.

### Key ideas
- A **process tree** shows each process under its parent. Reading it from the top tells the story.
- Normal chains look ordinary: `explorer.exe` starts `chrome.exe`. Suspicious chains are unexpected: `winword.exe` starting `powershell.exe`, or `powershell.exe` starting `cmd.exe` and then a program in a user's Temp folder.
- Office programs, PDF readers and browsers rarely launch shells in normal use. When they do, suspect a malicious document or script.
- Look at **where** a file runs from. Programs in `C:\Users\<name>\AppData\Local\Temp`, `Downloads` or `C:\ProgramData` deserve more suspicion than programs in `C:\Windows\System32` or `C:\Program Files`.
- Check what the process did: files created, registry keys written, network connections opened. A shell that then connects out to an unknown internet address is a strong sign of compromise.
- Windows can record this itself, but only if you turn it on. Event **4688** (process creation) in the Security log lists new processes. The command line is included only when the policy **Include command line in process creation events** is enabled (see Module 54). **Sysmon**, from Sysinternals, records process creation as event ID 1 with more detail.

### In practice
- In the console, open the alert's process tree and walk from the top parent down to the process that triggered the alert.
- Check the parent of a running process on the machine:

```powershell
Get-CimInstance Win32_Process |
    Select-Object ProcessId, ParentProcessId, Name, CommandLine |
    Sort-Object ParentProcessId
```

- Search the Security log for recent process creation by a name:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4688; StartTime=(Get-Date).AddHours(-6)} |
    Where-Object { $_.Message -match 'powershell' } |
    Select-Object -First 10 TimeCreated, Message
```

- Note the file path, hash and signer of any unusual process so you can search other devices for the same file.

### Common mistakes
- Looking only at the process in the alert and ignoring its parent.
- Assuming a process named `svchost.exe` is genuine. Attackers copy trusted names, so check the path and parent.
- Having no process creation logging, then having nothing to read after the event.
- Ending the process before recording its details.

### Key terms
- **Process tree**: the parent and child relationships between running processes.
- **Parent process**: the process that started another.
- **Event 4688**: the Security log entry for a new process.
- **Sysmon**: a Sysinternals tool that records detailed system activity.

## Lesson 3: Isolate an endpoint

If the alert is real, stop it spreading before you do anything else. **Isolation** cuts the device off from the network while you investigate, so malware cannot reach file shares, other computers or its controller.

### Key ideas
- **Contain first, clean later.** Isolating takes seconds and limits the damage. Cleaning takes longer and can destroy evidence.
- EDR products can isolate a device from the console. In Microsoft Defender for Endpoint the choices are **full isolation** (the device is cut off from the network except for the connection to the Defender service itself) and **selective isolation** (the device also keeps Outlook, Microsoft Teams and Skype for Business working). Use full isolation for confirmed malware.
- The console can also run an antivirus scan, restrict which apps may run, and collect an **investigation package** (logs and artefacts) from the device.
- Isolation is reversible. Release the device only when you are satisfied it is clean.
- Do not switch the computer off unless you must. Memory holds evidence, such as running processes and network connections, that disappears at power-off. Pulling the network connection is usually better than pulling the power.
- Disable or reset the **user account** if credentials may have been stolen, and tell the user. Isolating the device does not protect the account.
- Tell people what is happening: the user, the service desk and whoever owns incident response.

### In practice
- In the console, choose the device, then **Isolate device**, enter a reason, and confirm. Check that the device shows as isolated.
- If you have no EDR isolation, use the local firewall as a fallback, only with the user's agreement and an out-of-band way to reach the machine:

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -DefaultOutboundAction Block -DefaultInboundAction Block
```

- Confirm the isolation worked: from the device, `Test-NetConnection -ComputerName fileserver01 -Port 445` should fail.
- Reset the user's password and revoke their sessions if you suspect stolen credentials.
- Record the time of isolation in the incident notes.

### Common mistakes
- Cleaning the machine before isolating it, giving malware time to spread.
- Powering off the computer and losing the memory evidence.
- Isolating the device but leaving the user's stolen credentials active.
- Forgetting to release the device afterwards, or not telling the user why they are offline.

### Key terms
- **Isolation**: blocking a device from the network while keeping it available to you.
- **Containment**: limiting how far an attack can spread.
- **Investigation package**: logs and files collected from a device for analysis.
- **Evidence**: data that shows what happened.

## Lesson 4: Find persistence

An attacker wants to stay on the machine after a restart. **Persistence** is any setting that makes malware run again. Deleting the malware file without removing its persistence leaves it free to return.

### Key ideas
- The common Windows persistence locations are:
  - **Registry Run keys**: `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, the same path under `HKLM`, and the `RunOnce` keys.
  - **Startup folders**: per-user (`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`) and all-users (`%ProgramData%\Microsoft\Windows\Start Menu\Programs\StartUp`).
  - **Scheduled tasks** (see Module 11).
  - **Services** (see Module 10): a new service running a program from an odd folder.
  - **WMI event subscriptions**, less common and easy to miss.
- Event logs help: **4698** in the Security log records a scheduled task being created, and **7045** in the System log records a new service being installed.
- Look for names that imitate real ones, files in user-writable folders, programs run from `Temp`, and entries created around the time of the alert.
- Autoruns, from Sysinternals, lists almost every automatic start location in one window and can hide Microsoft entries so the unusual ones stand out.
- Check the whole chain: the persistence entry usually points to a file, which may start a script, which may download more.

### In practice
- List the Run keys:

```powershell
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run','HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
```

- List non-Microsoft scheduled tasks and what they run:

```powershell
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' } |
    Select-Object TaskName, TaskPath, @{n='Run';e={$_.Actions.Execute + ' ' + $_.Actions.Arguments}}
```

- List services that run from outside the normal folders:

```powershell
Get-CimInstance Win32_Service |
    Where-Object { $_.PathName -notmatch 'Windows|Program Files' } |
    Select-Object Name, StartMode, PathName
```

- Look for recent task and service creation:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4698} -MaxEvents 5
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7045} -MaxEvents 5
```

### Common mistakes
- Checking only the Run keys and missing a scheduled task or service.
- Checking only the current user's keys, not `HKLM` or other profiles.
- Removing the persistence entry but leaving the file it ran.
- Not recording what you found before you delete it.

### Key terms
- **Persistence**: a way for malware to survive restarts.
- **Run key**: a registry location whose programs start at sign-in.
- **Autoruns**: a Sysinternals tool that lists automatic start locations.
- **Indicator of compromise (IOC)**: a file name, hash, address or setting that shows an attack.

## Lesson 5: Remediate and confirm

Remediation removes everything the attacker left and proves the device is safe. Then you return it to service and learn from the event.

### Key ideas
- Work in order: remove the persistence, stop the malicious processes, delete the files, then scan. Record each change.
- Use Microsoft Defender to remove what it detected and to do a full scan:

```powershell
Update-MpSignature
Start-MpScan -ScanType FullScan
Get-MpThreat
```

- If you cannot be sure you have found everything, or the attacker had administrator rights, **rebuild** the machine from a clean image. A wiped and rebuilt laptop is cheaper and safer than a laptop you hope is clean.
- Reset credentials used on the device. Anything that was typed or stored there may be stolen: the user's password, saved browser passwords and any service account that signed in.
- **Confirm** the cleanup: no malicious processes, no persistence entries, a clean scan, and no new EDR alerts for a period afterwards. Search other devices for the same file hash or command line from the investigation (your indicators of compromise).
- Release the device from isolation only after those checks pass, and watch it closely for a while.
- Close the incident with notes: what happened, when, how it got in, what you removed, and what to change so it does not happen again, such as a blocking rule, patch or user training.

### In practice
- Remove the persistence entries and files you recorded, then run `Get-MpThreat` to see what Defender still lists.
- Run a full scan and review the results.
- Check no new alerts have appeared on the device and that no other device shows the same indicators.
- Release the isolation in the console and confirm the device reports healthy.
- Write the incident summary and file any follow-up tasks.

### Common mistakes
- Releasing the device as soon as the antivirus says "clean", without checking persistence.
- Leaving the user's credentials unchanged.
- Cleaning one laptop and never searching for the same malware elsewhere.
- Skipping the notes, so the same attack is investigated from scratch next time.

### Key terms
- **Remediation**: removing the threat and repairing its changes.
- **Rebuild (reimage)**: reinstalling the operating system from a clean source.
- **Indicators of compromise**: details used to find the same attack on other devices.
- **Post-incident review**: writing up what happened and what to improve.
