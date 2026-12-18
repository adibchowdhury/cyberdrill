# Module 53: Endpoint Protection

Module 52 controlled which network traffic reaches a machine. This module protects the machine itself against malware. An **endpoint** is any device that runs your users' work: a laptop, a desktop or a server. **Endpoint protection** is the software and settings that detect and stop malicious files and behavior on those devices. Windows includes Microsoft Defender Antivirus, so you will learn to read its status, set scans and exclusions, keep its settings from being switched off, understand the cloud service that sits above it, and handle a detection when one appears.

## Lesson 1: Microsoft Defender Antivirus

**Microsoft Defender Antivirus** is the antimalware engine built into Windows. It is on by default in Windows 10 and 11 and in Windows Server 2016 and later. It scans files when they are opened or written, watches running processes for suspicious behavior, and downloads updates to its detection data, called **signatures** or **security intelligence**.

### Key ideas
- **Real-time protection** checks files and processes as they are used. It is the setting that matters most. Without it, malware is found only when a scan runs.
- **Cloud-delivered protection** sends metadata about suspicious files to Microsoft so a verdict can come back in seconds. It catches new threats that signatures do not cover yet.
- **Signatures** are updated several times a day. A machine with old signatures is a machine with a weak defense.
- Two real-time antivirus scanners on one machine fight over the same files and slow it down, so Defender Antivirus steps aside when another product is registered, but how depends on the machine. On a Windows client that is onboarded to Microsoft Defender for Endpoint, it goes to **passive mode**. On a client that is not onboarded, it turns itself off (disabled mode). On Windows Server it does not switch on its own at all: you set passive mode yourself, for example with the `ForceDefenderPassiveMode` registry value.
- **Windows Security** is the app users see. The PowerShell `Defender` module and Group Policy are what administrators use to manage many machines.
- Defender Antivirus does not replace patching, backup or a firewall. It is one layer.

### In practice
- Check the state of protection on a machine:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureLastUpdated, AMRunningMode
```

- Pull the latest signatures now:

```powershell
Update-MpSignature
```

- Read the current settings, including scan schedule and exclusions:

```powershell
Get-MpPreference
```

- Turn real-time protection on if it was switched off:

```powershell
Set-MpPreference -DisableRealtimeMonitoring $false
```

- To manage settings centrally, edit a Group Policy Object under **Computer Configuration > Administrative Templates > Windows Components > Microsoft Defender Antivirus**.

`AMRunningMode` shows `Normal` when Defender is the active antivirus. Other values are `Passive`, `EDR Block Mode` and `SxS Passive Mode`. A Defender that has turned itself off is simply not running, so check the service and the other product before you assume a machine is protected.

### Common mistakes
- Assuming the green tick in Windows Security means everything is fine. Read `RealTimeProtectionEnabled` and the signature date.
- Installing a second antivirus without checking what Defender does next. It may go passive, turn itself off, or (on a server) keep running beside the other product. After removing the second one, never forget to check Defender is running again.
- Turning real-time protection off "to fix a slow app" and forgetting to turn it back on.
- Ignoring a machine whose signatures are days old because it "has been offline".

### Key terms
- **Endpoint:** a device that runs user work, such as a laptop or server.
- **Real-time protection:** scanning of files and processes as they are used.
- **Signatures (security intelligence):** the detection data Defender downloads.
- **Passive mode:** Defender Antivirus stays installed but does not actively protect because another product does.
- **Cloud-delivered protection:** fast verdicts from Microsoft's cloud for suspicious files.

## Lesson 2: Scans and exclusions

Real-time protection catches threats as they touch the system. **Scans** look through files that are already there. An **exclusion** tells Defender not to scan a file, folder, extension or process. Exclusions exist because some software, such as a busy database, can slow down or break when it is scanned constantly. They are also a way to open a hole in your protection, so you keep them as few and as narrow as you can.

### Key ideas
- A **quick scan** checks the places malware usually hides and takes minutes. A **full scan** checks every file and can take hours on a large disk. A **custom scan** checks a path you choose.
- Defender runs a scheduled quick scan by default. Many organizations add a weekly full scan outside working hours.
- The scan day is a number: `0` is every day, `1` is Sunday, `2` is Monday and so on up to `7` for Saturday. `8` means never.
- Exclusions come in four kinds: **path** (a file or folder), **extension**, **process** and, on newer builds, **IP address** for network protection. Use the narrowest one that solves the problem: one folder, not a whole drive.
- An excluded folder is not scanned in real time or in scans. Malware placed in it is invisible to Defender.
- On Windows Server, Defender adds **automatic exclusions** for files that server roles use, such as Active Directory and DNS data. You do not need to add those yourself.
- Follow the software vendor's guidance. A database vendor's documentation says which folders and processes to exclude and which not to.

### In practice
- Schedule a full scan every Sunday at 3 AM:

```powershell
Set-MpPreference -ScanScheduleDay 1 -ScanScheduleTime 03:00:00 -ScanParameters FullScan
```

- Run a scan by hand when needed:

```powershell
Start-MpScan -ScanType QuickScan
Start-MpScan -ScanType FullScan
Start-MpScan -ScanType CustomScan -ScanPath 'D:\Shares'
```

- Add one folder exclusion, for example a database data folder, and list the result:

```powershell
Add-MpPreference -ExclusionPath 'D:\SQLData'
(Get-MpPreference).ExclusionPath
```

- Remove an exclusion that is no longer needed:

```powershell
Remove-MpPreference -ExclusionPath 'D:\SQLData'
```

- Make signature updates check at least daily:

```powershell
Set-MpPreference -SignatureUpdateInterval 24
```

- The same settings exist in Group Policy under **Microsoft Defender Antivirus > Scan**, **Exclusions** and **Security Intelligence Updates**. Use Group Policy to apply them to many machines, and set an exclusion only on the machines that need it, by scoping the GPO or using a separate one for the SQL server.

### Common mistakes
- Excluding `C:\` or a whole drive because one program was slow.
- Excluding a folder users can write to, such as `C:\Users` or a shared folder, which lets malware hide there.
- Adding exclusions on every machine when only the SQL server needs one.
- Scheduling a full scan during working hours on a busy file server.
- Forgetting that the scan time uses the machine's local time.

### Key terms
- **Quick scan, full scan, custom scan:** the three scan types, from fastest to most thorough.
- **Exclusion:** a path, extension or process Defender does not scan.
- **Automatic exclusions:** exclusions Windows Server adds for installed roles.
- **Security intelligence update:** the download of new signatures.

## Lesson 3: Tamper protection

Malware often starts by turning the antivirus off. **Tamper protection** stops that. When it is on, Defender's key settings cannot be changed by an app, a script, the registry, a Group Policy setting or even a local administrator. Only the supported management path can change them.

### Key ideas
- Tamper protection guards settings such as real-time protection, cloud-delivered protection, behavior monitoring and removing security intelligence updates.
- It blocks `Set-MpPreference`, direct registry edits and Group Policy changes to those settings. A script that fails with no obvious error on a machine you thought was unprotected may simply be blocked.
- It is turned on in Windows Security (**Virus & threat protection > Virus & threat protection settings > Tamper Protection**) on a single device, or centrally from Microsoft Intune or the Microsoft Defender portal for managed devices. It is **not** set by Group Policy or by a PowerShell cmdlet, because that would defeat its purpose.
- On a managed fleet you turn it on once for all devices from the central console, not machine by machine.
- Tamper protection protects Defender from attack. It does not stop users running malware that Defender does not detect.
- You may need to turn it off briefly for legitimate work, such as troubleshooting with a vendor. Do that from the management console, then turn it back on.

### In practice
- Check whether a machine has it on:

```powershell
Get-MpComputerStatus | Select-Object IsTamperProtected, RealTimeProtectionEnabled
```

- To test it, try to turn real-time protection off from an elevated prompt:

```powershell
Set-MpPreference -DisableRealtimeMonitoring $true
Get-MpPreference | Select-Object DisableRealtimeMonitoring
```

With tamper protection on, the setting stays `False` and real-time protection keeps running. Turn it back on in the same way you would any other setting, with `$false`, if the test changed anything.

- On a standalone device, open Windows Security and check the Tamper Protection toggle. For a fleet, find the setting in your management console and apply it to every device group.

### Common mistakes
- Trying to switch tamper protection on with Group Policy and assuming the policy worked.
- Leaving it off after troubleshooting.
- Assuming a failing `Set-MpPreference` is a bug when tamper protection is blocking it on purpose.
- Relying on it as the only control. Local administrator rights should still be limited.

### Key terms
- **Tamper protection:** a setting that blocks changes to Defender's key protections.
- **Elevated prompt:** a PowerShell or cmd window run as administrator.
- **Management console:** the central place, such as Intune, where tamper protection is set for many devices.

## Lesson 4: Defender for Endpoint overview

Defender Antivirus protects one machine. **Microsoft Defender for Endpoint** is a cloud service that collects information from all your enrolled machines, shows it in one portal and helps you investigate and respond. It is an **endpoint detection and response (EDR)** product: it records what processes, files, logons and network connections do on each device, looks for attacker behavior, and lets a security team act.

### Key ideas
- A device is **onboarded** by installing or enabling a small sensor and giving it an onboarding package from the portal. On Windows the sensor is the **Sense** service. Onboarding can be done by script, Group Policy, Intune or Microsoft Configuration Manager. Older server versions use a different installer, so check Microsoft Learn for your version.
- The **Microsoft Defender portal** (`security.microsoft.com`) shows devices, alerts, incidents and recommendations.
- Main capabilities: EDR with a timeline of device activity, **attack surface reduction** rules, **vulnerability management** that lists missing patches and risky settings, **automated investigation**, and response actions.
- Response actions include **isolating a device** from the network (it can still talk to the service), running an antivirus scan, collecting an **investigation package**, and **live response**, a remote shell for responders.
- Defender for Endpoint sits above Defender Antivirus. When a third-party antivirus is the main product, **EDR in block mode** can still stop malicious artifacts after the sensor detects them.
- It needs a licence, such as a Defender for Endpoint plan or a Microsoft 365 plan that includes it, and server coverage is licensed separately. Licence details change, so confirm them on Microsoft's site.

### In practice
- Check on a machine that the sensor is running:

```powershell
Get-Service -Name Sense
```

- Check the sensor's onboarding state from the registry:

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows Advanced Threat Protection\Status' | Select-Object OnboardingState
```

A value of `1` means the device is onboarded.

- In the portal, open **Assets > Devices**, find a machine and open its page: you see its alerts, a timeline, its software and its exposure level.
- Before onboarding many machines, pick a pilot group, onboard it, confirm it reports in the portal, and then expand.

### Common mistakes
- Confusing Defender Antivirus (on the device) with Defender for Endpoint (the cloud service). One scans, the other investigates.
- Onboarding servers with the client method, or the reverse.
- Assuming a device is covered because it appears in your inventory. Check that it appears in the portal and that its sensor reported recently.
- Isolating a device without telling its user or owner first.

### Key terms
- **EDR (endpoint detection and response):** recording device activity to find and respond to attacks.
- **Onboarding:** enrolling a device into Defender for Endpoint.
- **Sensor:** the device software, the Sense service, that reports to the cloud.
- **Attack surface reduction (ASR):** rules that block risky behavior, such as Office apps launching scripts.
- **Isolation:** cutting a device off from the network except for the management service.

## Lesson 5: Respond to detections

A detection means Defender found something. Your job is to confirm what it was, make sure it is contained, find out how it got there and record what you did. Most detections are handled automatically, with the file quarantined, but you still need to check.

### Key ideas
- A **quarantine** moves a detected file to a protected area where it cannot run. Defender can also **remove** it. **Allow** is the choice to let a file run, and it should be rare and deliberate.
- A detection can be a **false positive**: Defender flagged something harmless. Do not assume that. Confirm with the file's origin, its hash and, if needed, a second opinion, such as submitting it to Microsoft for analysis.
- Look at **where** the file came from: an email attachment, a download, a USB drive or a network share. That tells you if the threat can reach other users.
- If a threat was **not** cleaned, or you see signs it ran, such as odd processes or outbound connections, treat the machine as compromised: isolate it and escalate.
- Detections are written to the **Microsoft-Windows-Windows Defender/Operational** log. Event ID **1116** means malware was detected and **1117** means an action was taken to protect the machine.
- Record the time, machine, file path, threat name and action in your ticket.

### In practice
- Test that protection works with the harmless **EICAR test file**, a standard string that every antivirus product treats as malware. Download the test file from eicar.org, or follow the instructions there, and check Defender blocks it. Never use real malware to test.
- List current and past detections:

```powershell
Get-MpThreat
Get-MpThreatDetection | Select-Object InitialDetectionTime, ProcessName, Resources
```

- Read the detection events:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117} -MaxEvents 10
```

- Scan the machine again and update signatures first:

```powershell
Update-MpSignature
Start-MpScan -ScanType FullScan
```

- Remove active threats Defender found, if it has not already:

```powershell
Remove-MpThreat
```

- To review quarantined items on a client, open **Windows Security > Virus & threat protection > Protection history**. Restore only after you are sure the file is safe.
- If the machine shows signs of compromise, disconnect it from the network, or isolate it from the Defender portal, and escalate.

### Common mistakes
- Closing the ticket after seeing "threat removed" without finding where it came from.
- Adding an exclusion or allowing a file just to stop the alert.
- Testing with real malware instead of the EICAR file.
- Ignoring repeated detections of the same threat on the same machine, which suggests something keeps recreating it.
- Isolating a machine and forgetting to release it afterwards.

### Key terms
- **Detection:** a record that Defender found a threat.
- **Quarantine:** a safe store where a detected file cannot run.
- **False positive:** a harmless file wrongly flagged.
- **EICAR test file:** a harmless standard file used to test antivirus.
- **Event ID 1116 / 1117:** Defender log entries for a detection and the action taken.
