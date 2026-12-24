# Module 64: Endpoint Detection & Response

Antivirus blocks known bad files. **Endpoint detection and response (EDR)** goes further: it records what happens on every computer (processes started, files changed, network connections made) and raises an alert when behaviour looks like an attack. When an alert fires, an administrator has to decide quickly whether it is real, stop it spreading, find how the attacker stays on the machine, and clean it up. This module walks through that sequence, using the Windows tools you already know alongside an EDR console such as Microsoft Defender for Endpoint.

## Lesson 1: Read an EDR alert

It is 09:40 and the EDR console shows a new alert on a laptop called HQ-LT042, which belongs to Dana in accounts. The alert says a Word document started PowerShell. Is Dana's laptop under attack, or did a finance macro that has run for years just wake up? This lesson teaches you to answer that from the alert, before you touch the machine. You will be able to read an alert, put it in context, and decide between a **true positive**, which is real malicious activity, and a **false positive**, which is harmless activity that looked bad.

### Alerts and incidents

An EDR product records events on every computer: programs that start, files that change, network connections that open. Thousands of events happen per device per hour, so the console does not show them. It runs detection rules over them and raises an **alert** when something matches a suspicious pattern. An alert is one detection on one device.

Attacks rarely produce a single alert. The same intrusion might raise one alert for a script, another for a new scheduled task and a third for an odd network connection. To save you from investigating each in isolation, the console groups related alerts into an **incident**, for example everything on one laptop or one user within a few hours. Open the incident first, read the story it tells, then look at the individual alerts.

### What every alert tells you

A useful alert answers the same questions each time. Which **device**? Which **user** did the program run as? **When**? What **severity** did the product give it? What was the **detection source**: a behaviour rule, an antivirus signature, a cloud reputation lookup? And which **process or file** was involved? Before you reason about anything, copy these into your notes. For HQ-LT042: device HQ-LT042, user dana, 09:38, medium severity, behaviour detection, process `powershell.exe` started by `winword.exe`. The detection source is worth a second look: a signature match on a known malicious file is usually reliable, while a behaviour rule can fire on unusual but harmless activity, so it needs more checking.

### The command line is the evidence

Beginners look at the program name. Experienced analysts look at the **command line**, the full text used to start the program, because the same program can be harmless or hostile depending on its arguments. `powershell.exe` appears on every Windows computer. `powershell.exe -ExecutionPolicy Bypass -enc` followed by a long block of base64 text is different: base64 is a way of writing data as plain letters, and `-enc` tells PowerShell to run the encoded text as a command, which hides what the command does from a casual reader. Legitimate software does this sometimes, but attackers do it constantly, so it deserves a closer look. Always read the full command line before you decide.

### Techniques and what they tell you

Many alerts carry a label from **MITRE ATT&CK**, a public catalogue of the techniques attackers use, with names such as "Command and Scripting Interpreter" or "Scheduled Task". The label tells you what the attacker was trying to do at this step, which helps you guess what to look for next. A "Scheduled Task" alert should send you to look for persistence, as lesson 4 explains. A "Credential Access" label should make you think of stolen passwords, and a "Lateral Movement" label should make you check other computers. You do not need to memorise the catalogue: the console links each name to a page that describes the technique and how to detect it.

### Putting it in context

Context decides most cases. Ask these questions:

- Is the device a server or a laptop? A script engine on a domain controller is rarer and more serious than on a developer's laptop.
- Is the user an administrator? Activity running with high privileges gives an attacker more.
- Does the program come from a software deployment you recognise? A change record or a ticket may explain it.
- Has the same file or command been seen on other devices, and for how long? Widespread and old usually means a known tool. New and on one machine deserves attention.

Severity is a guide, not a verdict. A low-severity alert on a domain controller can matter more than a high-severity one on a test machine, because of what an attacker can do from there.

For Dana's laptop, the answers decide it. If the command line is a short, expected command that the finance macro has used for years and the same alert appears on every finance laptop, it is probably a false positive. If the command line is an encoded download from an unknown address and no other laptop shows it, treat it as real and move to isolation, which is lesson 3.

If you cannot decide, do not guess in the safe direction by default. Gather one more fact: ask Dana whether she opened a document just before the alert, look at the file's origin in the console, and check whether the destination address is known to be malicious. A few minutes of checking usually settles it, and if it does not, containing the device is a cheap way to buy time.

### Recording the decision

Whatever you decide, write it down with your reason. The next person who sees the same alert should not have to repeat the work, and if you were wrong, the notes show what you knew at the time.

Good notes are short and specific: the device, the decision, the evidence behind it and who you told. "False positive: the finance month-end macro, same command on 14 laptops since March, confirmed with the finance lead" can be checked and reused. "Looks fine" cannot. If you close an alert as benign, add the rule or exclusion request to the same note, so the alert does not return every month and tempt the next person to close it without reading it.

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

### Key ideas

- An alert is one detection on one device. An incident groups related alerts so you investigate the whole story once.
- Note the device, user, time, severity, detection source and process or file before you reason about anything.
- The command line matters more than the program name.
- A MITRE ATT&CK technique name tells you what the attacker was trying to do.
- Judge context: the kind of device, the user's privileges, deployment records, and how widespread the activity is.
- Severity is a guide, not a verdict. Record your decision and the reason.

### Key terms
- **EDR**: software that records endpoint activity, detects attacks and lets you respond.
- **Alert / incident**: one detection / a group of related detections.
- **True / false positive**: a real attack that was detected / harmless activity wrongly flagged.
- **MITRE ATT&CK**: a public catalogue of attacker techniques.

## Lesson 2: Follow a process tree

The alert on Dana's laptop is real enough to look into. The next question is how it happened: what started PowerShell, and what did PowerShell start? The answer is in the chain of processes, and reading it is the most useful skill in endpoint investigation. By the end of this lesson you will be able to read a process tree, spot a chain that does not belong, and find the same information on a machine with the tools Windows already has.

### Every program has a parent

A **process** is a running program. Every process is started by another one, called its **parent**, and the process it starts is a **child**. When you double-click Chrome, `explorer.exe` (the desktop) starts `chrome.exe`, so Explorer is Chrome's parent. Follow the parents upward and you reach the first process of the session, the same way a family tree reaches back to an ancestor.

A **process tree** draws these relationships, with each process under its parent. Reading from the top tells the story in order: what the user did, what that started, and what that started in turn. EDR consoles draw the tree for each alert, usually with the triggering process highlighted.

### What normal looks like and what does not

Most chains are ordinary and repetitive. Explorer starts browsers, Office programs and the tools you open from the Start menu. Services are started by `services.exe`. Learn the common patterns, because attacks stand out by breaking them.

A Word document should not start a command shell. Office programs, PDF readers and browsers almost never launch `powershell.exe` or `cmd.exe` in normal use. When Word starts PowerShell, the likely explanation is a malicious document with a macro or an exploit. A longer chain is worse: `winword.exe` starts `powershell.exe`, which starts `cmd.exe`, which starts a program from a user's Temp folder. Each step moves the attacker from a document to code they chose.

Also look at **where** a file runs from. Programs in `C:\Users\<name>\AppData\Local\Temp`, `Downloads` or `C:\ProgramData` deserve more suspicion than programs in `C:\Windows\System32` or `C:\Program Files`, because ordinary users can write to the first group, and attackers can too.

### What the process did next

A tree shows what was started. Alongside it, the console lists what each process did: files it created, registry keys it wrote, and network connections it opened. A shell that then connects out to an unknown internet address is a strong sign of compromise, because it may be downloading more tools or waiting for orders. A process that writes a new registry Run key or creates a scheduled task is preparing to come back, which leads to lesson 4. Ask also what the process did **before** the alert. EDR keeps a timeline, so you can scroll back to see how the document arrived: downloaded by the browser, saved from an email attachment or copied from a USB stick. That answer tells you how the attacker got in, which you need for the closing notes.

Names can lie. Attackers copy trusted names, so an `svchost.exe` in a user's Temp folder is not the real one. The real `svchost.exe` lives in `C:\Windows\System32` and is started by `services.exe`. When a name looks familiar, check the path and the parent too.

### When there is no EDR tree

Windows can record this itself, but only if you turn it on. Security event **4688** records each new process. By default it does not include the command line: that needs the policy **Include command line in process creation events**, covered in module 59. **Sysmon**, a free tool from Microsoft's Sysinternals collection, records process creation as event ID 1 with more detail, including the parent, the file hash and the full command line. Without one of these, there may be nothing to read after the event, so turn them on before you need them. Remember that these logs sit on the computer, so an attacker with administrator rights can clear them. Forward the logs to a central server, as module 85 explains, so a copy survives.

### Recording what you find

Write down the file path, the hash and the signer of any unusual process before you do anything else. A **hash** is a fingerprint of the file's contents. With it you can search other devices for the same file, even if the attacker renamed it. Do not end the process until you have recorded these details, since the process can be the only copy of what you need to know. Many EDR consoles show the hash and signer on the process page, and they let you search every device for it with one query. A file that is signed by a known publisher is less worrying than an unsigned one running from Temp, though a stolen certificate can sign malware, so the signature is a clue and not proof.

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

### Key ideas

- A process tree shows each process under its parent. Reading it from the top tells the story.
- Office programs, PDF readers and browsers rarely launch shells. When they do, suspect a malicious document or script.
- The path a file runs from matters: Temp, Downloads and ProgramData are more suspicious than System32 and Program Files.
- Look at what the process did: files, registry keys and network connections.
- Attackers copy trusted names, so check the path and parent as well as the name.
- Event 4688 and Sysmon provide this history, if you enable them.

### Key terms
- **Process tree**: the parent and child relationships between running processes.
- **Parent process**: the process that started another.
- **Event 4688**: the Security log entry for a new process.
- **Sysmon**: a Sysinternals tool that records detailed system activity.

## Lesson 3: Isolate an endpoint

Dana's laptop is running an encoded PowerShell command that started from a Word document and is now talking to an address nobody recognises. Every minute it stays on the network, it can reach the file shares Dana can reach and probe other computers. The first rule of response is to **contain first, clean later**. This lesson shows how to cut the device off from the network quickly, without destroying evidence, and what else to do at the same time.

### Why containment comes first

Cleaning a machine takes time, and during that time the malware keeps working. It can copy itself to file shares, steal files and passwords, and take orders from its controller. Isolating the device takes seconds and limits the damage. Cleaning can also delete the very evidence you need to understand what happened, so it comes after you know more. Think of a burst pipe: you shut the water off first and mop up afterwards. The same applies to the people involved. Isolating a laptop is a small, reversible inconvenience, whereas waiting for certainty before acting means every minute is a chance for the malware to spread to the file server Dana's account can write to.

### How EDR isolation works

EDR products can isolate a device from the console, without anyone going to the machine. In Microsoft Defender for Endpoint there are two choices. **Full isolation** cuts the device off from the network except for its connection to the Defender service, so you can still manage it. **Selective isolation** gives more control: you can keep Outlook and Microsoft Teams working so the user can still communicate, and administrators can define exclusions for other processes and destinations that must stay reachable. Use full isolation for confirmed malware: selective isolation deliberately leaves those paths open.

The console can do more from the same page: run an antivirus scan, restrict which apps may run, and collect an **investigation package**, a bundle of logs and artefacts from the device that you can read later. Collect the package before you clean the machine. The collection can take several minutes, so start it as soon as the device is isolated and continue your investigation while it runs. The package typically includes running processes, autostart entries, network connections and event logs, which give you a snapshot of the machine as the attacker left it.

Isolation is reversible. The device stays enrolled and visible, and you release it when you are satisfied that it is clean. The console button changes to **Release from isolation**. Microsoft documents that isolation is lifted automatically after seven days, so a device you are still cleaning needs the isolation applied again or a reminder in your notes. Isolating a server that runs Hyper-V also blocks network traffic to all of its virtual machines, which is one more reason to call the server owner first. Which response actions you see depends on the licence: Defender for Endpoint Plan 1 includes only isolating the device, running an antivirus scan, stopping and quarantining a file and adding a file indicator, and investigation packages and live response need Plan 2. So if you are unsure whether an alert is real, isolating costs the user a few minutes of work, which is cheap next to a spreading infection. Different organizations decide who may isolate a device. Know your own rule before an incident happens: some allow any analyst to isolate at once, others need approval for servers because isolation takes a service offline. For servers, call the owner first unless the threat is clearly spreading.

### Do not switch it off

It feels natural to power off an infected computer. Resist it unless you must. Memory holds evidence that disappears at power-off: the list of running processes, open network connections, and sometimes keys and decrypted data. Pulling the network connection stops the spread and keeps that evidence. If you cannot isolate from a console, disconnect the cable or turn off Wi-Fi. If the computer has to be powered off for a good reason, such as ransomware encrypting files right now, accept the loss of memory, record why you did it, and keep the disk untouched for later analysis. Never reboot to see whether the problem goes away, since a reboot is exactly what persistence is designed to survive.

### The account is separate from the device

Isolating the device does not protect the user's account. If the malware had time to steal the password or a session token, the attacker can sign in from a different machine. Reset the user's password and revoke their active sessions if you suspect stolen credentials. Tell the user what is happening, so they do not keep trying to work around the block, and warn the service desk and whoever owns incident response, so nobody repeats the work or reverses it.

### A fallback with the local firewall

If you have no EDR isolation, the local firewall can approximate it. Blocking all inbound and outbound traffic also cuts off your remote access, so only do this when the user agrees and you have another way to reach the machine, such as being at it in person. Test that it worked from the device: a connection to a file server that succeeded before should now fail. Remember to undo it afterwards, because a blocked firewall profile stays blocked after the incident is closed. Write down the original setting before you change it, so you can restore it exactly.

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

### Key ideas

- Contain first, clean later. Isolating takes seconds and limits the damage.
- Defender for Endpoint offers full isolation (only the Defender service connection remains) and selective isolation (Outlook, Teams and any exclusions you define stay reachable). Use full for confirmed malware.
- Collect the investigation package before you clean.
- Isolation is reversible. Release only when the device is clean.
- Do not power off unless you must, because memory holds evidence.
- Reset the user's credentials separately, and tell the user and the incident team.

### Key terms
- **Isolation**: blocking a device from the network while keeping it available to you.
- **Containment**: limiting how far an attack can spread.
- **Investigation package**: logs and files collected from a device for analysis.
- **Evidence**: data that shows what happened.

## Lesson 4: Find persistence

You isolated Dana's laptop and the malware cannot reach anything. If you now delete the file that PowerShell downloaded, is the job done? Probably not. Attackers want to keep their access when the computer restarts or the user signs out again, so they leave something behind that starts the malware again. That is **persistence**, and deleting the malware file without removing its persistence only leaves the door open. This lesson covers the places Windows runs things automatically and how to look in each.

### Why malware needs persistence

A program that someone launched once stops when the computer restarts. To survive, malware has to arrange for Windows itself to start it again. Windows offers many ways to run something automatically because administrators use them every day: startup items, scheduled tasks and services. Attackers use the same features, which is why the entries look legitimate unless you look closely. A computer has hundreds of such entries, nearly all harmless, so the skill is to know the places and to notice the one that does not belong. The same list is also useful when you are not under attack: reviewing automatic start locations on a new server shows you what runs by default and gives you a baseline to compare with later.

### The common places

**Registry Run keys** list programs that start when a user signs in. They are at `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` for one user and the same path under `HKLM` for everyone, plus `RunOnce` keys that run an entry once. **Startup folders** work the same way: any program or shortcut in the user's Startup folder (`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`) or the all-users folder (`%ProgramData%\Microsoft\Windows\Start Menu\Programs\StartUp`) starts at sign-in.

**Scheduled tasks**, covered in module 11, run a program at a time or event you choose, such as every hour or at startup, even with nobody signed in. **Services**, from module 10, run in the background, often as a powerful account, so a new service that points at a program in an odd folder is a classic sign. Less common and easy to miss are **WMI event subscriptions**, a feature that runs code when a system event happens.

### Reading the logs

Windows records when these are created, if auditing is on. Security event **4698** records that a scheduled task was created, and System event **7045** records that a new service was installed. Look at the timing: an entry created in the minutes around your alert almost certainly belongs to the same event. These events only exist if auditing is turned on: 4698 needs the audit policy for **Other Object Access Events** to be enabled, and 7045 is written by default. If they are missing, you can still read a task's creation date in the Task Scheduler and a service's registry key under `HKLM\SYSTEM\CurrentControlSet\Services`, which is the registry location where each service is defined.

### Recognising the odd entry

Most entries on a computer are legitimate, so you are looking for the ones that stand out. Common signs are names that imitate real ones, such as `Windows Update Service` with a slightly different spelling, files in user-writable folders, programs run from `Temp`, and entries created around the time of the alert. A task or service with a normal name that points to a file in `C:\Users\Dana\AppData` is suspicious whatever it is called. Sort by the path of the file the entry runs and the date it was created, not by the name. Check the file's signer too: Microsoft entries are signed by Microsoft, while an entry with no signature, or one signed by a publisher nobody recognises, needs an explanation.

### Autoruns and the whole chain

**Autoruns**, from Sysinternals, lists almost every automatic start location in a single window and can hide Microsoft-signed entries, so the unusual ones stand out. It is a good way to catch a location you forgot.

Follow the chain to the end. The persistence entry usually points to a file, which may start a script, which may download more files. If you remove the first link and not the rest, the attacker only needs to re-create it. List everything you find before you delete anything. The order matters. If you delete the Run key but leave a scheduled task that recreates it, the entry returns within the hour and you will think the machine is cleaned. Keep the list in your incident notes, with the path, the date created and a copy of each file or its hash, so that you can search other computers for the same entries.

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

### Key ideas

- Persistence is anything that makes malware run again after a restart or sign-in.
- The common places are Run and RunOnce keys, Startup folders, scheduled tasks, services and WMI event subscriptions.
- Event 4698 records a scheduled task being created, and event 7045 records a service being installed.
- Look for imitation names, files in user-writable folders and entries created around the time of the alert.
- Autoruns shows almost every automatic start location in one place.
- Follow the whole chain, and record what you find before you remove it.

### Key terms
- **Persistence**: a way for malware to survive restarts.
- **Run key**: a registry location whose programs start at sign-in.
- **Autoruns**: a Sysinternals tool that lists automatic start locations.
- **Indicator of compromise (IOC)**: a file name, hash, address or setting that shows an attack.

## Lesson 5: Remediate and confirm

Dana's laptop is isolated, you know what started and where the malware hides. Now you remove it and, just as important, prove it is gone. This lesson gives the order of the cleanup, explains when cleaning is the wrong answer and a rebuild is better, and shows how to confirm success before you release the device. You will also learn what to write down so the next incident is faster.

### Work in order

Remediation means removing everything the attacker left and repairing what they changed. Do it in a sequence that stops the malware coming back while you work. First remove the persistence entries you recorded in lesson 4, so nothing restarts it. Then stop the malicious processes, then delete the files, then run a scan. Write down each change as you make it. The notes become part of the incident record, and they let someone else undo a step that turns out to be wrong, such as removing a legitimate entry by mistake. If you delete first and stop the process later, a running process can recreate what you deleted.

Microsoft Defender can do the antivirus part. `Update-MpSignature` brings its detection data up to date, `Start-MpScan -ScanType FullScan` scans the whole disk, and `Get-MpThreat` lists the threats Defender knows about, with their status. Treat Defender's "clean" as one signal, not proof. A scan finds what it knows about. A custom script written by the attacker, or a legitimate tool used in a malicious way, can pass a full scan. That is why the persistence check and the alert history carry as much weight as the scan result.

### When cleaning is the wrong answer

Cleaning works if you can be sure you found everything. You cannot be sure when the attacker had administrator rights, because with those rights they can change anything on the machine, hide files and install components you will not think to check. In that case, **rebuild**: wipe the device and reinstall Windows from a clean image. A rebuilt laptop is cheaper and safer than a laptop you hope is clean. The cost is some lost local files and an hour or two, which is usually less than the cost of an incident that comes back.

### Credentials and other devices

Anything typed on or stored on the device may have been stolen: the user's password, passwords saved in the browser, and any service account that signed in there. Reset them, and tell the user to change the same password anywhere else they used it.

Then ask whether the same attack hit other computers. Use the **indicators of compromise** from your investigation, which are the details that identify this attack: file hashes, file names, command lines, network addresses and registry entries. Search for them across your devices in the EDR console. Cleaning one laptop while the same file sits on three others leaves the incident open.

### Confirm before you release

Confirmation is a checklist, not a feeling. The persistence entries are gone. No malicious processes run. A full scan finds nothing. No new alerts appear on the device for a period after the cleanup, and no other device shows the same indicators. Release the device from isolation only when all of these hold, and watch it closely for the next few days. Check with the user that their work is back to normal. If the device was rebuilt instead, the same list applies in a reduced form: a clean image, current patches and the EDR agent reporting before it goes back to the user, and the user's data restored from a backup taken before the incident, scanned first.

### Write it up

Close the incident with notes: what happened and when, how the attacker got in, what you removed, and what should change so it does not happen again. That may be a blocking rule, a patch, or training for the people who open attachments. This **post-incident review** is the part most teams skip and the part that makes the next incident faster. Add the indicators to your detection tools so a repeat triggers an alert at once. Include the timeline in the notes, because a record of minutes between alert, isolation and cleanup shows where the process is slow. If the first alert sat unread for four hours, the fix may be a better alert queue and not a better antivirus.

### In practice

- Remove the persistence entries and files you recorded, then check what Defender still lists:

```powershell
Update-MpSignature
Start-MpScan -ScanType FullScan
Get-MpThreat
```

- Review the full scan results, and check that no new alerts have appeared on the device.
- Search other devices in the console for the same file hash or command line.
- Release the isolation in the console and confirm the device reports healthy.
- Write the incident summary and file any follow-up tasks.

### Common mistakes
- Releasing the device as soon as the antivirus says "clean", without checking persistence.
- Leaving the user's credentials unchanged.
- Cleaning one laptop and never searching for the same malware elsewhere.
- Skipping the notes, so the same attack is investigated from scratch next time.

### Key ideas

- Work in order: remove persistence, stop the malicious processes, delete the files, then scan. Record each change.
- Defender cmdlets update, scan and list threats, but a clean scan is only one signal.
- If the attacker had administrator rights or you cannot be sure you found everything, rebuild from a clean image.
- Reset credentials used on the device, and search other devices for the same indicators of compromise.
- Release the device only after every confirmation check passes, then write the incident notes.

### Key terms
- **Remediation**: removing the threat and repairing its changes.
- **Rebuild (reimage)**: reinstalling the operating system from a clean source.
- **Indicators of compromise**: details used to find the same attack on other devices.
- **Post-incident review**: writing up what happened and what to improve.
