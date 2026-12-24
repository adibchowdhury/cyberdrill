# Module 53: Endpoint Protection

Module 52 controlled which network traffic reaches a machine. This module protects the machine itself against malware. An **endpoint** is any device that runs your users' work: a laptop, a desktop or a server. **Endpoint protection** is the software and settings that detect and stop malicious files and behavior on those devices. Windows includes Microsoft Defender Antivirus, so you will learn to read its status, set scans and exclusions, keep its settings from being switched off, understand the cloud service that sits above it, and handle a detection when one appears.

## Lesson 1: Microsoft Defender Antivirus

A user downloads an invoice that turns out to be a program. Within seconds it tries to run, to copy itself and to contact a server on the internet. Something on the laptop has to notice before any of that succeeds, and it cannot wait for an administrator to look. That something is an **antivirus** (also called antimalware) program, and in Windows it is **Microsoft Defender Antivirus**. It is on by default in Windows 10 and 11 and in Windows Server 2016 and later. After this lesson you should be able to explain what it does, check whether a machine is really protected, and say what happens when another security product is installed beside it.

### What Defender Antivirus does

Defender Antivirus does three jobs at once. It scans files at the moment they are opened, created or downloaded, which is called **real-time protection**. It watches running programs for suspicious behavior, such as a document opening a command prompt, even when the file itself looks harmless. And it keeps its knowledge current by downloading updates to its detection data, called **signatures** or **security intelligence**. A signature describes what a known piece of malware looks like, so the scanner can recognise it.

Real-time protection is the setting that matters most. Without it, malware sits on the disk unnoticed until the next scheduled scan finds it, and by then it may already have run. A machine with real-time protection off or with signatures that are days old is effectively unprotected, even though the Windows Security app might look normal at a glance.

### Cloud-delivered protection

Signatures only cover threats someone has already seen. **Cloud-delivered protection** closes the gap. When Defender meets a file it cannot judge, it sends metadata about it (and, depending on settings, a sample) to Microsoft's cloud service. The service compares it with what it knows from the devices that report to it and sends a verdict back, often within seconds. This is how Defender can stop a new threat on the day it appears, before any signature update exists for it.

This also explains why a machine that has been offline for a week deserves attention. It missed signature updates, and while disconnected it cannot ask the cloud for a verdict.

### Running next to another antivirus

Two real-time scanners on one machine fight over the same files and slow it down, so Windows avoids running both. What happens when a non-Microsoft antivirus is installed depends on the kind of machine.

| Machine | What Defender Antivirus does |
| --- | --- |
| Windows 10 or 11, not onboarded to Defender for Endpoint | Turns itself off (disabled mode) |
| Windows 10 or 11, onboarded to Defender for Endpoint | Can run in passive mode |
| Windows Server | Does not switch itself off: you set the other product up and disable or uninstall Defender yourself |

**Passive mode** means Defender stays installed and updated but does not actively protect, because another product does. Passive mode needs the device to be onboarded to Microsoft Defender for Endpoint, which the fourth lesson covers. On a server you must make the choice yourself, because Windows will not guess. The risk this creates is the one to remember: a machine can end up with no active antivirus at all, for example when the other product is removed but Defender stays off.

### Reading the evidence on a real machine

Suppose a user complains that a laptop is slow and a colleague says "Defender must be scanning". Do not guess. `Get-MpComputerStatus` tells you whether the antivirus service runs, whether real-time protection is on, when the signatures were last updated and when the last scan ran. If `AntivirusSignatureLastUpdated` is nine days old, the laptop has been offline or cannot reach its update source, and the real problem is not speed but protection. If `RealTimeProtectionEnabled` is `False` on a laptop that nobody meant to change, ask who changed it and why, because either a person or a program turned off the main defence. The same command on a server that runs another vendor's product tells you whether Defender is passive, disabled or still running beside it, which is the first thing to know before you troubleshoot a performance complaint.

### How administrators manage it

The **Windows Security** app is what users see. Administrators use the `Defender` PowerShell module to read and change settings on one machine, and Group Policy or a management tool such as Intune to set them on many. A policy applied from one place is better than hand-editing machines, because it keeps every computer the same and makes a drift visible. Defender Antivirus is one layer of defence, not the whole of it: it does not replace patching, backups or a firewall. A patched system gives malware fewer flaws to use, a backup lets you recover if something gets through, and a firewall limits what can reach the machine at all.

### In practice

Check the state of protection on a machine. `Get-MpComputerStatus` returns a long list of properties, and the ones below tell you whether the machine is really protected:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureLastUpdated, AMRunningMode
```

Pull the latest signatures now, then read the current settings, including the scan schedule and exclusions:

```powershell
Update-MpSignature
Get-MpPreference
```

Turn real-time protection on if it was switched off:

```powershell
Set-MpPreference -DisableRealtimeMonitoring $false
```

`AMRunningMode` shows `Normal` when Defender is the active antivirus. Other values include `Passive`, `EDR Block Mode` and `SxS Passive Mode`. To manage settings centrally, edit a Group Policy Object under **Computer Configuration > Administrative Templates > Windows Components > Microsoft Defender Antivirus**.

### Common mistakes

- Assuming the green tick in Windows Security means everything is fine. Read `RealTimeProtectionEnabled` and the signature date.
- Installing a second antivirus without checking what Defender does next. After removing it, check Defender is running again.
- Turning real-time protection off "to fix a slow app" and forgetting to turn it back on.
- Ignoring a machine whose signatures are days old because it "has been offline".

### Key ideas

- Defender Antivirus is built into Windows and does real-time scanning, behavior monitoring and signature updates.
- Real-time protection and fresh signatures are what make a machine protected.
- Cloud-delivered protection gives fast verdicts for threats that have no signature yet.
- With another antivirus, a client goes disabled or passive and a server needs you to decide, so verify who is protecting each machine.
- Manage many machines with Group Policy or Intune, and check with `Get-MpComputerStatus`.

### Key terms

- **Endpoint**: a device that runs user work, such as a laptop or server.
- **Real-time protection**: scanning of files and processes as they are used.
- **Signatures (security intelligence)**: the detection data Defender downloads.
- **Passive mode**: Defender Antivirus stays installed but does not actively protect because another product does.
- **Cloud-delivered protection**: fast verdicts from Microsoft's cloud for suspicious files.

## Lesson 2: Scans and exclusions

Real-time protection looks at files as they are touched. But a file can arrive while the machine is off, sit unopened for weeks, or be on a disk that was plugged in. **Scans** exist to look through what is already there. And sometimes protection gets in the way: a database server writing thousands of files a second can slow to a crawl when each write is scanned. An **exclusion** tells Defender to leave something alone. This lesson explains the scan types, how to schedule them, and how to use exclusions without opening a hole. You should be able to set a sensible scan schedule and decide whether a requested exclusion is justified.

### The three scan types

A **quick scan** checks the places malware usually hides, such as startup locations and running memory, and takes minutes. A **full scan** reads every file on every drive and can take hours on a large disk. A **custom scan** checks a folder or drive you name. Which scans run on a schedule depends on how the machine is configured, so read `Get-MpPreference` before you assume. Many organisations add a weekly full scan outside working hours, because a full scan uses a lot of disk and processor time, and running one on a busy file server at 10 a.m. will be noticed by everyone.

The schedule uses the machine's local time and a day number. Day `0` means every day, `1` is Sunday, `2` is Monday and so on up to `7` for Saturday, and `8` means never. Because the numbers are not obvious, write the intended day in your change notes so the next administrator does not have to decode it.

### What an exclusion is

An exclusion removes something from Defender's attention. There are three kinds that you use daily. A **path** exclusion covers a file or folder. An **extension** exclusion covers every file with that ending, wherever it is. A **process** exclusion covers files that a named program opens, though not the program file itself. Newer builds can also exclude IP addresses for network scanning. Path and extension exclusions apply to scheduled scans, on-demand scans and real-time protection, while process exclusions apply only to real-time protection.

The cost of an exclusion is simple: whatever is excluded is not checked. If malware lands in an excluded folder, Defender will not see it. That is why a folder that users or the internet can write to, such as a user's profile or a shared drive, is a bad place for an exclusion. Attackers know common exclusions and look for them.

### Deciding whether to exclude

A worked case shows the reasoning. A SQL server called SQL01 slows down every night during the full scan, and the database vendor's guide says to exclude the data folder `D:\SQLData` and the process `sqlservr.exe` from real-time scanning. You add the folder exclusion on SQL01 only, move the full scan to Sunday at 3 a.m., and leave every other server as it is. The slowdown goes away, and the blind spot is one folder on one machine, recorded in the change ticket so that somebody can review it later. Treat each request as a question: what exactly is slow or broken, and is there a narrower fix? Use the narrowest exclusion that works, one folder rather than a whole drive, and apply it only to the machines that need it. The software vendor's documentation says which folders and processes should be excluded and which should not, so follow that instead of guessing. For example, a database vendor typically lists the data and log folders and the database process.

Windows Server helps here. On Windows Server 2016 and later, Defender adds **automatic exclusions** for the files and processes of installed server roles, such as Active Directory and DNS, so you do not define those for real-time protection yourself. Two limits matter. The automatic exclusions use the default paths of each role, so they no longer cover a database you moved to another drive. And Microsoft states that they apply only to real-time protection and are not honored during quick, full or custom scans. If a scan of a domain controller or a Hyper-V host is slow or disruptive, a custom exclusion is the supported way to cover scans. Also remember that exclusions can be managed by Group Policy. Applying one in a policy that covers every machine to help one SQL server is how a single request becomes a fleet-wide gap, so scope the policy to the server or use a separate policy.

### Keeping the detection data fresh

Scans are only as good as the signatures they use. Security intelligence updates arrive on a scheduled cadence that you can configure by policy, and in PowerShell `-SignatureUpdateInterval` sets the check interval in hours, from 1 to 24. After a long offline period a machine should update before it scans, which is why some scheduled scans start with `Update-MpSignature`. On a laptop, remember that the schedule uses local time and a sleeping machine may skip a run, so check when the last scan actually completed. If a laptop is asleep at the scheduled time, a missed scan is the usual reason it never happens, and a simple fix is to run a quick scan by hand and look at the result, rather than assuming the schedule worked. A good habit is to review one machine's scan and signature dates every time you touch its Defender settings.

### In practice

Schedule a full scan every Sunday at 3 a.m. Parameter `-ScanParameters 2` means full scan (`1` is quick):

```powershell
Set-MpPreference -ScanScheduleDay 1 -ScanScheduleTime 03:00:00 -ScanParameters 2
```

Run a scan by hand when needed:

```powershell
Start-MpScan -ScanType QuickScan
Start-MpScan -ScanType FullScan
Start-MpScan -ScanType CustomScan -ScanPath 'D:\Shares'
```

Add one folder exclusion, for example a database data folder, list the result, and remove it when it is no longer needed:

```powershell
Add-MpPreference -ExclusionPath 'D:\SQLData'
(Get-MpPreference).ExclusionPath
Remove-MpPreference -ExclusionPath 'D:\SQLData'
```

Make the machine check for new signatures at least daily (the value is in hours):

```powershell
Set-MpPreference -SignatureUpdateInterval 24
```

The same settings exist in Group Policy under **Microsoft Defender Antivirus > Scan**, **Exclusions** and **Security Intelligence Updates**.

### Common mistakes

- Excluding `C:\` or a whole drive because one program was slow.
- Excluding a folder users can write to, such as `C:\Users` or a shared folder, which lets malware hide there.
- Adding exclusions on every machine when only the SQL server needs one.
- Scheduling a full scan during working hours on a busy file server.
- Forgetting that the scan time uses the machine's local time.

### Key ideas

- A quick scan takes minutes, a full scan reads every file, and a custom scan reads a path you pick.
- Scan day numbers: 0 every day, 1 Sunday to 7 Saturday, 8 never.
- Exclusions (path, extension, process) are blind spots, so keep them narrow and few.
- Follow the vendor's guidance, let Windows Server add automatic exclusions, and scope policies to the machines that need them.
- Fresh signatures matter as much as scans.

### Key terms

- **Quick scan, full scan, custom scan**: the three scan types, from fastest to most thorough.
- **Exclusion**: a path, extension or process Defender does not scan.
- **Automatic exclusions**: exclusions Windows Server adds for installed roles.
- **Security intelligence update**: the download of new signatures.

## Lesson 3: Tamper protection

Think about what an attacker who gains administrator rights on a laptop does first. Before dropping their tools, they switch the antivirus off, because a quiet machine lets them work. If a single command can turn Defender off, then Defender protects you only until the first successful attack. **Tamper protection** removes that option. When it is on, Defender's key settings cannot be changed by an app, a script, a registry edit or a Group Policy setting, and not even by a local administrator working in the usual ways. After this lesson you should know what it protects, how it is switched on, and why a command that "worked" may have changed nothing.

### What it protects

With tamper protection on, Microsoft documents that these stay in force: real-time protection, behavior monitoring, cloud-delivered protection, scanning of archived files, automatic actions on detected threats and security intelligence updates. Attempts to change Defender's settings through the registry are blocked, and exclusions cannot be added or modified. The Windows Security app still shows the settings, so you can read them, and the protection continues even when Defender runs in passive mode next to another product.

The idea behind it is a boundary. Settings that decide whether the machine is protected can be changed only through a supported, authenticated management path, and everything else, including malware running as administrator, is refused.

### How you turn it on

On a single device you turn it on in Windows Security, under **Virus & threat protection > Virus & threat protection settings > Manage settings**, with the **Tamper Protection** toggle. Microsoft states that it is on by default for new deployments, so check the state before you assume it is off. For a fleet, you set it centrally from Microsoft Intune or the Microsoft Defender portal, and it applies to every device in the scope you choose. It is deliberately not controlled by Group Policy or a PowerShell command, because if those could switch it on, they could switch it off, and the protection would be only as strong as the weakest administrator account.

On a managed fleet, switch it on once for all devices from the central console instead of machine by machine. That also leaves a record of who changed it.

### Why a change can look as if it worked

Microsoft's documentation points out something that confuses new administrators: when tamper protection is on, a change made through a management tool, including Group Policy, might appear to succeed while tamper protection blocks it. You see no error. So when a script that sets a Defender option seems to have no effect, check whether the machine has tamper protection before you spend an hour debugging the script.

The setting also affects legitimate work. If you really need to change a protected setting, for example while troubleshooting with the vendor of a security product, you change tamper protection from the management console (Microsoft documents a troubleshooting mode for this), do the work, and turn it back on. Leaving it off afterwards is the mistake to avoid.

### What happens when you try to defeat it

The best way to understand tamper protection is to follow an attack. Malware running as an administrator on a laptop runs the command to disable real-time protection, or writes the registry value that Defender reads, or tries to add an exclusion for its own folder. Without tamper protection, each of these works, and the antivirus goes quiet. With it on, Defender refuses all three. The malware may not even get an error message that tells it so, and the antivirus keeps scanning, so the next file the malware drops is still examined and the attempt to switch Defender off is itself a sign of trouble.

For you, the same behaviour is why a legitimate change can be refused. If a vendor tells you to add an exclusion for their software and tamper protection blocks it, use the management path, such as the exclusion policy in Intune or the Defender portal, instead of the local command.

### What it does not do

Tamper protection protects Defender itself. It does not stop users running malware that Defender fails to detect, and it does not replace limiting local administrator rights, because an attacker who cannot turn Defender off can still do plenty with administrator access. Treat it as one of several layers: strong detection, fewer administrators and tamper protection together. It also does nothing for a machine on which Defender was never running, so checking `IsTamperProtected` is only meaningful on devices that are protected in the first place.

### In practice

Check whether a machine has it on, next to the real-time state:

```powershell
Get-MpComputerStatus | Select-Object IsTamperProtected, RealTimeProtectionEnabled
```

`IsTamperProtected` is `True` when it is on. To see it work in a test, try to turn real-time protection off from an elevated prompt (a PowerShell window run as administrator) and read the effective result back:

```powershell
Set-MpPreference -DisableRealtimeMonitoring $true
Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled
```

With tamper protection on, `RealTimeProtectionEnabled` stays `True`. If anything did change in your test, set it back with `$false`. On a standalone device, open Windows Security and check the toggle. For a fleet, find the setting in your management console and apply it to every device group.

### Common mistakes

- Trying to switch tamper protection on with Group Policy and assuming the policy worked.
- Leaving it off after troubleshooting.
- Assuming a failing or silent `Set-MpPreference` is a bug when tamper protection is blocking it on purpose.
- Relying on it as the only control. Local administrator rights should still be limited.

### Key ideas

- Tamper protection stops Defender's key settings from being changed by apps, scripts, the registry or Group Policy.
- It is turned on in Windows Security for one device, or in Intune or the Defender portal for many, not by Group Policy or PowerShell.
- A change may appear to succeed and still be blocked.
- Turn it off only briefly and from the management console, then turn it back on.
- It protects Defender, not the machine as a whole.

### Key terms

- **Tamper protection**: a setting that blocks changes to Defender's key protections.
- **Elevated prompt**: a PowerShell or cmd window run as administrator.
- **Management console**: the central place, such as Intune, where tamper protection is set for many devices.

## Lesson 4: Defender for Endpoint overview

Defender Antivirus protects one machine and reports to nobody. Picture two hundred laptops and a handful of servers. A detection on one of them is useful to know about, but the question a security team needs answered is bigger: did the same file reach other machines, how did it get in, and what else did the attacker do? **Microsoft Defender for Endpoint** answers that. It is a cloud service that collects information from all your enrolled machines, shows it in one place, and lets people investigate and respond. This lesson explains what it adds to Defender Antivirus, how a device is enrolled and what responders can do from the portal. You should finish able to tell the two products apart and check that a machine is reporting.

### Antivirus versus endpoint detection and response

Defender Antivirus decides whether a file or behavior is malicious on the machine and acts on it. Defender for Endpoint is an **endpoint detection and response (EDR)** product. It records what happens on each device: which processes started which others, which files were created, which network connections were made and which accounts signed in. That history lets it spot attacker behavior that no single file would reveal, and lets a person go back and see how an incident unfolded.

So they do different jobs and are used together. One scans and blocks on the device; the other investigates across devices. A common beginner's mistake is to say "we have Defender" without saying which one.

### Onboarding a device

A device appears in the service only after it is **onboarded**. On Windows this means the device runs a small sensor, the **Sense** service, and has been given an onboarding package from the portal that tells it which organisation it belongs to. You can deliver the package by script, Group Policy, Intune or Microsoft Configuration Manager. Windows 10 and 11 include the sensor, while servers differ by version and newer servers use a modern unified onboarding method, so read Microsoft Learn's onboarding page for your version before you start.

Why does the sensor matter if Defender Antivirus already protects the laptop? Because the antivirus decides about files in the moment, while the sensor sends a continuous record of activity to the cloud. When an attacker uses a legitimate Windows tool instead of a malicious file, the antivirus may see nothing wrong, but the record shows a Word document starting PowerShell, which then connects to an unknown server. That record is what lets a responder reconstruct the story. Do it in stages. Choose a small pilot group, onboard it, confirm that the devices appear in the portal and report recently, and only then roll out wider. The mistake to avoid is assuming that a device is covered because it exists in your inventory. Only the portal shows whether it is actually reporting.

### What you see and can do in the portal

The Microsoft Defender portal (at `security.microsoft.com`) lists devices, alerts, incidents (groups of related alerts) and recommendations. Each device page shows its alerts, a timeline of activity, installed software and an exposure level. Besides detection, the service includes **attack surface reduction (ASR)** rules that block risky behaviors such as an Office app launching a script, **vulnerability management** that lists missing patches and risky settings, and automated investigation that examines alerts and proposes or takes actions.

Responders have actions available from a device page. **Isolating** the device cuts it off from the network, except for the connection to the Defender service, which stops an attacker from moving to other machines or sending data out. Responders can also run an antivirus scan, collect an **investigation package** with logs and artefacts for analysis, and start **live response**, a remote shell for hands-on investigation. Because isolation affects a real person's work, tell the user or the owner before you do it unless there is an emergency. Once the device is clean, you release it from the same page, and a device left isolated by accident is a ticket waiting to happen.

### Where it sits next to other products

Defender for Endpoint works above Defender Antivirus. When another antivirus is the primary product and Defender Antivirus is passive, **EDR in block mode** can still stop malicious artefacts that the sensor detects after the fact. It is a feature of Defender for Endpoint Plan 2. All this needs a licence, either a Defender for Endpoint plan or a Microsoft 365 plan that includes it, and servers can be licensed separately. Licence details change, so confirm them with Microsoft before you promise a feature.

### In practice

Check on a machine that the sensor service is running:

```powershell
Get-Service -Name Sense
```

Check the onboarding state from the registry. A value of `1` means the device is onboarded:

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows Advanced Threat Protection\Status' | Select-Object OnboardingState
```

In the portal, open **Assets > Devices**, find a machine and open its page to see alerts, a timeline, software and exposure level. Compare the list with your inventory and chase every device that is missing or has not reported lately.

### Common mistakes

- Confusing Defender Antivirus (on the device) with Defender for Endpoint (the cloud service). One scans, the other investigates.
- Onboarding servers with the client method, or the reverse.
- Assuming a device is covered because it appears in your inventory. Check that it appears in the portal and that its sensor reported recently.
- Isolating a device without telling its user or owner first.

### Key ideas

- Defender for Endpoint is a cloud EDR service that records activity on enrolled devices and shows it in one portal.
- A device must be onboarded through the Sense sensor and an onboarding package, ideally in a pilot first.
- The portal gives alerts, incidents, a device timeline, attack surface reduction rules and vulnerability management.
- Response actions include isolation, antivirus scan, investigation package and live response.
- It needs the right licence, and servers are licensed separately.

### Key terms

- **EDR (endpoint detection and response)**: recording device activity to find and respond to attacks.
- **Onboarding**: enrolling a device into Defender for Endpoint.
- **Sensor**: the device software, the Sense service, that reports to the cloud.
- **Attack surface reduction (ASR)**: rules that block risky behavior, such as Office apps launching scripts.
- **Isolation**: cutting a device off from the network except for the management service.

## Lesson 5: Respond to detections

At 09:12 a ticket arrives from the monitoring system: Defender detected a threat on a laptop in the finance team. It may already have quarantined the file. That does not mean the ticket is finished. A **detection** only tells you that Defender found something, and your job is to confirm what it was, make sure it is contained, find out how it arrived and record what you did, so that it does not happen again. This lesson gives you that routine. After it you should be able to read a detection, decide whether it is harmless or serious, and close the ticket with evidence.

### What a detection tells you

When Defender detects a threat it normally takes an action. It **quarantines** the file, moving it to a protected area where it cannot run, or it **removes** it. A third option, **allow**, lets a file run, and should be rare and deliberate. The detection is written to the **Microsoft-Windows-Windows Defender/Operational** log: event ID **1116** means a threat was detected and **1117** means an action was taken to protect the machine. Each entry names the threat, the file path, the user and the process involved.

Do not stop at "threat removed". Removed means the one file is gone, not that you know how it arrived, whether it ran first or whether it left anything behind.

### Is it real?

A **false positive** is a harmless file wrongly flagged. They happen, especially with scripts and tools that administrators write. But do not assume it. Check where the file came from, whether it was something the user was meant to have, and its hash against a known source. If you still cannot tell, send it to Microsoft for analysis rather than guessing. The mistake that causes the most damage is silencing the alert with an exclusion or an allow rule to make the ticket go away. If the file was genuine malware, you have just taught Defender to ignore it.

### Where did it come from?

The origin decides the scale of the problem, so ask this question before any other. A file from an email attachment means other people may have the same email. A file from a download tells you which website to block. A file from a USB drive means a physical device is in circulation. A file on a network share can reach everyone who uses the share. Look at the path and the process that created the file, and search for the same threat name on other machines, in the portal if Defender for Endpoint is in use.

Also look for signs that it ran before Defender caught it, such as unusual processes, new scheduled tasks or outbound connections to unfamiliar addresses. If the threat was **not** cleaned up, or you see such signs, treat the machine as compromised: isolate it from the network and escalate to your security team instead of cleaning it up yourself.

### Testing without real malware

You should know the protection works, and you must never test it with real malware. The industry uses the **EICAR test file**, a short harmless text string that every antivirus product treats as if it were malware. Download or create it as the instructions at eicar.org describe, and Defender should block it and log an event. That proves detection, quarantine and logging work on that machine without any risk. It is also a good way to check a new machine or a changed policy: if the EICAR string is not blocked, something, such as an exclusion, a disabled setting or another product, is stopping Defender from doing its job. Remember to delete the test file afterwards and to tell the monitoring team beforehand, so that nobody raises an incident over your test.

### Closing the ticket

A ticket you can defend later answers the questions a manager or auditor will ask. What was detected, and when? On which machine and for which user? What did Defender do, and did you check that it worked? Where did the file come from, and did you look for it elsewhere? What did you change, and what did you decide not to change? Write down the time, machine, user, file path, threat name, the action Defender took, where the file came from and what you checked. Repeated detections of the same threat on the same machine are a warning: something keeps creating the file, and you have not found it yet.

### In practice

List current and past detections, then read the detection events:

```powershell
Get-MpThreat
Get-MpThreatDetection | Select-Object InitialDetectionTime, ProcessName, Resources
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117} -MaxEvents 10
```

Update signatures and run a full scan to check nothing else is on the machine:

```powershell
Update-MpSignature
Start-MpScan -ScanType FullScan
```

If Defender found an active threat it has not removed, remove it:

```powershell
Remove-MpThreat
```

To review quarantined items on a client, open **Windows Security > Virus & threat protection > Protection history**. Restore only after you are sure the file is safe. If the machine shows signs of compromise, disconnect it from the network, or isolate it from the Defender portal, and escalate.

### Common mistakes

- Closing the ticket after seeing "threat removed" without finding where it came from.
- Adding an exclusion or allowing a file just to stop the alert.
- Testing with real malware instead of the EICAR file.
- Ignoring repeated detections of the same threat on the same machine, which suggests something keeps recreating it.
- Isolating a machine and forgetting to release it afterwards.

### Key ideas

- A detection is the start of the response: Defender quarantines or removes the file, and you confirm, contain and find the cause.
- Events 1116 and 1117 record the detection and the action.
- Check for a false positive with evidence, not hope, and never use an exclusion to silence an alert.
- The origin of the file shows how far the problem reaches.
- Signs that the threat ran mean isolate and escalate. Test with the EICAR file only.

### Key terms

- **Detection**: a record that Defender found a threat.
- **Quarantine**: a safe store where a detected file cannot run.
- **False positive**: a harmless file wrongly flagged.
- **EICAR test file**: a harmless standard file used to test antivirus.
- **Event ID 1116 / 1117**: Defender log entries for a detection and the action taken.
