# Module 14: Antivirus and Endpoint Detection and Response

Endpoints are where most attacks finally run: a laptop opens a document, a server runs a script, a user approves a prompt. Endpoint security tools watch that point. This module teaches how traditional antivirus detects threats, what endpoint detection and response (EDR) adds, how to read an alert and its process tree, how to isolate a host and keep evidence, and how to tune a tool so real alerts are not buried in noise. It explains behaviour so you can detect and contain it. Run any testing only on systems you own or are authorised to test.

## Lesson 1: How antivirus detects threats

Antivirus (AV) software inspects files and activity on a device and blocks or removes what it recognises as malicious. Modern products are called endpoint protection platforms (EPP) and combine several methods.

### Key ideas
- **Signature detection** compares a file's hash or byte patterns with a database of known malware. It is fast and accurate for known samples, but a small change to the malware can produce a file that no signature matches.
- **Heuristic and static analysis** looks at a file's structure and code features, such as suspicious imports or packing, to judge it without running it.
- **Behaviour monitoring** watches what a running program does, for example encrypting many files quickly or injecting code into another process, and blocks it when the pattern looks harmful.
- **Machine learning models** score files and behaviour. They catch some unknown malware but also produce false positives.
- **Cloud reputation** checks a file's hash or URL against a vendor's service, so a file seen on thousands of machines can be judged quickly.
- **Sandboxing** runs a suspicious file in an isolated environment to observe it before allowing it.
- **Quarantine** moves a detected file to a locked location instead of deleting it, so it can be restored if the detection was wrong.
- Windows includes Microsoft Defender Antivirus, which is on by default on a supported installation unless another product takes over.

### In practice
- Check the state of Defender on a Windows machine you manage:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, AntivirusSignatureLastUpdated
Get-MpThreatDetection | Select-Object ThreatID, ProcessName, InitialDetectionTime
```

- Run a quick scan from the command line: `Start-MpScan -ScanType QuickScan`.
- On Linux, ClamAV is a common open source scanner: `clamscan -r --infected /home/shared`. It is often used for mail and file servers.
- Test that protection works with the EICAR test file, a harmless string every product treats as malware. Create it only on a lab machine and expect it to be blocked or quarantined immediately.

### Common mistakes
- Believing a green "protected" icon means the machine is safe. Signatures lag behind new malware.
- Disabling real-time protection "to make an installer work" and forgetting to turn it back on.
- Running two full antivirus products at once, which can slow the system and conflict.
- Deleting a quarantined file without checking why it was flagged.

### Key terms
- **Signature**: a pattern or hash that identifies known malware.
- **Heuristic detection**: judging a file by suspicious characteristics rather than an exact match.
- **Quarantine**: isolating a detected file so it cannot run but can be restored.
- **EICAR test file**: a harmless standard string used to test antivirus detection.

## Lesson 2: What EDR adds: telemetry and response

Antivirus asks "is this file bad?". EDR asks "what happened on this machine, and can I stop it?". It records activity continuously and gives analysts tools to investigate and respond.

In the diagram, the agent on the laptop streams telemetry to the EDR cloud; when the analyst isolates the host, other traffic is blocked but the telemetry keeps flowing.

{{visual:edr-isolate-host}}

### Key ideas
- An **agent** (or sensor) on each endpoint records **telemetry**: process starts and their parent, command lines, network connections, file and registry changes, logons and loaded modules.
- Telemetry goes to a central console, so an analyst can search across every machine at once, including for events that happened days earlier.
- **Detection** in EDR combines behaviour rules, threat intelligence and analytics. Many rules map to MITRE ATT&CK techniques so alerts say what the attacker was trying to do.
- **Response actions** include killing a process, quarantining a file, **isolating** the host from the network, collecting files and running a remote shell or script.
- **Threat hunting** means searching the telemetry for suspicious patterns before an alert fires.
- **XDR** extends the idea beyond endpoints, correlating email, identity, cloud and network data. **MDR** is a service where a provider's analysts watch the tool for you.
- EDR is powerful, so its access must be controlled. Anyone who can run commands on every endpoint is a high-value target, so protect the console with multi-factor authentication and least privilege.
- Common products include Microsoft Defender for Endpoint, CrowdStrike Falcon and SentinelOne. The concepts are the same in each.

### In practice
- Compare the two tools on one scenario. A user opens a Word file that starts PowerShell:
  - AV may see only a harmless document and a trusted program.
  - EDR records the chain: Word started PowerShell, PowerShell made an outbound connection, a new scheduled task appeared.
- Check coverage: list which machines have a healthy agent and which have not reported in seven days. An unmonitored machine is a blind spot.
- Ask what the agent does while offline. Most keep recording locally and upload later.

### Common mistakes
- Buying EDR and not assigning anyone to watch or respond to its alerts.
- Assuming agents are on every system, including servers, laptops that rarely connect and cloud machines.
- Giving too many staff the ability to run remote commands on endpoints.
- Treating EDR as a replacement for patching, hardening and backups. It reduces risk but does not remove the need for them.

### Key terms
- **EDR**: endpoint detection and response; continuous endpoint recording with detection and response tools.
- **Telemetry**: data recorded about activity on a device.
- **Isolation**: cutting a host's network access while keeping its management connection.
- **Threat hunting**: proactively searching data for signs of attackers.

## Lesson 3: Reading an EDR alert and process tree

An alert is a starting point. Your job is to decide whether it describes real malicious activity, and the process tree is the main tool.

In the diagram, each step of a Word-to-PowerShell chain is reported to the EDR console, which builds the process tree and raises an alert.

{{visual:edr-process-tree-alert}}

### Key ideas
- A **process tree** shows which process started which. A parent and child that do not normally go together are a strong signal.
- Look at the **command line**, not just the program name. Encoded commands, hidden windows and download instructions stand out there.
- Read each alert for: the host and user, the time, the process and its parent, the file path and hash, the network destination, and the detection name or ATT&CK technique.
- **Context decides.** The same behaviour can be an attack or an administrator doing their job. Check who the user is, what the machine does and whether there is a change ticket.
- Signs that raise suspicion: Office or a browser spawning a shell, a program running from `C:\Users\<user>\AppData` or `/tmp`, unsigned or newly created files, connections to rare external addresses, and tools that disable security software.
- Separate a **true positive** (real malicious activity), a **benign true positive** (real behaviour that is authorised, such as a penetration test), a **false positive** (wrongly flagged normal activity) and a **false negative** (a missed attack).

### In practice
- A simplified process tree from a sales laptop:

```text
explorer.exe
 └─ WINWORD.EXE  "Quote_Q4.docm"
     └─ powershell.exe -nop -w hidden -enc SQBFAFgA...
         └─ rundll32.exe  C:\Users\sam\AppData\Local\Temp\x.dll
             └─ connection to 198.51.100.23:443
```

- Why this is suspicious: a document should not start a hidden, encoded PowerShell, and a library in a temp folder then connecting outward is a typical staging pattern. Decide **true positive** and escalate.
- Ask the user what they did, but verify against the data, since users can be unsure or mistaken.
- Write down what you checked. The decision and the evidence are the deliverable.

```text
Alert: Suspicious PowerShell from Office
Decision: True positive
Evidence: Word -> hidden encoded PowerShell -> DLL in Temp -> outbound 443
Next: isolate host, preserve evidence, notify incident lead
```

### Common mistakes
- Judging only by the alert severity label. A "medium" alert can be the first step of a serious attack.
- Closing an alert because the file was quarantined, without checking what ran before the block.
- Not looking at the parent process and the full command line.
- Deciding "false positive" because the user is senior or because the alert is inconvenient.

### Key terms
- **Process tree**: the parent and child relationships between running processes.
- **True positive / false positive**: a correct alert / a wrong alert.
- **Indicator of compromise (IoC)**: a hash, address or other artefact linked to an attack.
- **Command line**: the full text used to start a process, including its arguments.

## Lesson 4: Isolating a host and collecting evidence

When an alert is real, contain the damage first, then preserve what you need to understand it. Follow your organisation's incident response plan and escalate to the incident lead.

### Key ideas
- **Containment** stops spread. **Isolation** in an EDR console blocks the host's network traffic except to the EDR service, so you can still investigate it and the attacker cannot reach out or move sideways.
- Isolate first if the machine is actively harming others. For a sensitive server, agree with its owner, because isolation can stop a business service.
- **Do not power off or reimage straight away.** Memory holds running processes, network connections and keys that disappear on shutdown. Collect volatile data first where your policy allows.
- **Order of volatility** is a guide: memory and running processes, then network state, then disk and logs.
- Record a **chain of custody**: who collected what, when, from where, and a hash of each file so you can show it was not altered.
- Collect through the EDR's investigation package where available, which gathers process lists, network connections, autoruns and event logs without touching the live system much.
- Also consider the **user account**: reset its password and revoke sessions if credentials may be exposed, and look for other machines the same account used.
- After containment, **eradicate** the threat, **recover** from clean backups or rebuild, and review what happened.

### In practice
- Commands an analyst may run on a Windows host (on a machine you are authorised to investigate):

```powershell
Get-Process | Select-Object Id, ProcessName, Path
Get-NetTCPConnection -State Established | Select-Object LocalPort, RemoteAddress, OwningProcess
Get-ScheduledTask | Where-Object { $_.State -ne 'Disabled' } | Select-Object TaskName, TaskPath
Get-FileHash C:\Users\sam\AppData\Local\Temp\x.dll -Algorithm SHA256
```

- On Linux, the equivalents are `ps aux`, `ss -tunap` and `sha256sum <file>`.
- Write an evidence log:

```text
Time (UTC)  Action                          By     Result
09:14       Host SAL-LT-07 isolated in EDR  A.Roy  Isolated
09:20       Investigation package pulled    A.Roy  sha256 e3b0... recorded
09:31       User sam password reset         A.Roy  Sessions revoked
```

- Tell the user plainly what to do: stop using the laptop, leave it powered and connected to power, and do not try to clean it up.

### Common mistakes
- Rebooting or wiping the machine at once and destroying evidence.
- Isolating without telling the user or the service owner.
- Collecting evidence onto the compromised host itself or onto a shared drive that others can reach.
- Forgetting to check other machines for the same hash, address or account activity.

### Key terms
- **Containment**: limiting an incident's spread.
- **Order of volatility**: collecting the data that disappears fastest first.
- **Chain of custody**: a record of who handled evidence and when.
- **Eradication**: removing the attacker's access and tools.

## Lesson 5: Tuning, false positives and coverage gaps

A tool that alerts on everything is ignored. A tool that is silent may be blind. Tuning keeps alerts useful without hiding real attacks.

### Key ideas
- **Alert fatigue** happens when analysts see too many low-value alerts and start to miss real ones.
- **Tuning** adjusts rules and settings to cut false positives, using evidence from past alerts.
- An **exclusion** (allow list) tells the tool to ignore a file, folder or process. Make exclusions as narrow as possible: a specific signed binary, not a whole folder or `*.exe`. Attackers look for excluded paths and drop their tools there.
- Prefer fixing the cause: update the software, sign the internal tool or change the script, rather than silencing the detection.
- Every exclusion needs an **owner, a reason, an approval and a review date**.
- **Coverage gaps** are the systems or behaviours the tool does not see: machines without an agent, unsupported operating systems, disabled sensors, old agent versions, and exclusions.
- Measure the work: the number of alerts, the percentage that are false positives, time to triage and time to contain. Use the numbers from your own system, not guesses.
- Test your detections, for example with authorised tests mapped to MITRE ATT&CK, and fix what is missed.
- **Tamper protection** stops attackers (or users) from disabling the agent. Turn it on.

### In practice
- Suggest a tuning change for a recurring false positive, where the finance team's approved macro tool triggers an alert every day:

```text
Rule: Office spawns script host
Hits last 30 days: 212, all from FinanceReports.xlam
Proposed change: exclude only this signed add-in on the Finance group's devices
Not changing: the rule for all other devices and files
Approver: Security lead   Review: 90 days
```

- Review exclusions every quarter and remove ones nobody can explain.
- Report coverage in a simple list: devices expected, devices reporting, devices with tamper protection off, and the action for each gap.

### Common mistakes
- Adding a broad exclusion such as an entire user profile folder to make noise stop.
- Tuning to reduce alert count rather than to improve accuracy.
- Never reviewing exclusions, so they build up and become hiding places.
- Ignoring machines that stopped reporting, which may be switched off or may have had the agent disabled.

### Key terms
- **False positive**: an alert for harmless activity.
- **Exclusion**: a setting that makes the tool ignore something.
- **Alert fatigue**: reduced attention caused by too many alerts.
- **Tamper protection**: a control that prevents the security agent from being turned off or changed.

## Lesson 6: Attack Surface Reduction rules and application control with WDAC and AppLocker

Detection tools such as antivirus and EDR react after something runs. Prevention controls shrink what can run or what a program is allowed to do in the first place. Attack Surface Reduction rules and application control are two of the strongest ones on Windows.

### Key ideas
- **Attack Surface Reduction (ASR) rules** are part of Microsoft Defender Antivirus. Each rule blocks one risky behaviour, for example an Office application starting a child process, or a script launching a downloaded executable. Each rule has an ID (a GUID).
- Every ASR rule runs in one of four modes: **Not configured**, **Audit** (log only), **Warn** (the user can override) and **Block**. Audit first, so you can see what a rule would break.
- ASR events are written to the `Microsoft-Windows-Windows Defender/Operational` log: event 1122 for an audited rule and event 1121 for a blocked one. These feed the same SIEM as your other endpoint logs.
- **Application control** is stricter: instead of finding bad software, it lists the software that is allowed and blocks everything else. This is **allow listing**.
- **WDAC** (Windows Defender Application Control, now branded App Control for Business) is the strong option. Policies are enforced by the kernel and can allow by publisher, file hash or the reputation of the software, and they cover drivers and scripts as well as programs.
- **AppLocker** is the older, simpler option. Rules allow by publisher, path or hash for executables, installers and scripts, and it needs the Application Identity service to be running. Microsoft recommends WDAC for new deployments and treats AppLocker as a lighter control that gets security fixes only.
- Both application control tools have an **audit mode**. WDAC audit events are in `Microsoft-Windows-CodeIntegrity/Operational` (3076 means it would have blocked, 3077 means it blocked). AppLocker events are in `Microsoft-Windows-AppLocker/EXE and DLL`, where 8003 is audit and 8004 is a block.
- Allowing by **publisher** (a code signing certificate) survives updates. Allowing by **path** is weak if users can write to that folder. Allowing by **hash** breaks on every update.
- Application control does not replace antivirus or EDR. It stops unknown software from starting; EDR still watches what allowed software does.

### In practice
- Put one ASR rule in audit mode on a test group with PowerShell. The GUID below is the rule "Block all Office applications from creating child processes":

```powershell
Add-MpPreference -AttackSurfaceReductionRules_Ids D4F940AB-401B-4EFC-AADC-AD5F3C50688A `
  -AttackSurfaceReductionRules_Actions AuditMode
Get-MpPreference | Select-Object AttackSurfaceReductionRules_Ids, AttackSurfaceReductionRules_Actions
```

- Read the audit hits for two weeks, find the legitimate programs they would have stopped, and add narrow exclusions for those. Then move the rule to `Enabled` (block). In a company, you would push the same settings with Intune or Group Policy rather than by hand.
- Check what would have been blocked:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1121,1122} -MaxEvents 20 |
  Select-Object TimeCreated, Id, Message
```

- Start application control in audit mode with a small group, such as the finance laptops, and build the policy from a clean reference machine. Review what it would block, add the missing publishers, then enforce. Keep an uncovered pilot ring so one bad policy cannot lock out the whole company.
- Write the result in a ticket as a short table: the rule or policy, mode, devices, hits in audit, exclusions added, who approved enforcing.

### Common mistakes
- Switching ASR rules straight to Block on every device with no audit period, then breaking a finance macro or a line-of-business tool.
- Writing application control rules that allow a whole user-writable folder, such as `C:\Users\*`, which lets an attacker run from it.
- Treating application control as finished once it is on. Every new business application needs an owner and a way to be added to the policy.
- Keeping the policy only in audit mode for ever. Audit mode logs but protects nothing.
- Deploying to everyone at once, without a pilot group or a way to roll back.

### Key terms
- **ASR rule**: a Defender Antivirus rule that blocks one risky behaviour, set to audit, warn or block.
- **Application control**: allowing only approved software to run and blocking the rest.
- **WDAC**: the kernel-enforced Windows application control feature, also called App Control for Business.
- **AppLocker**: the older Windows allow-list feature that works from rules on publisher, path or hash.
- **Audit mode**: a setting that logs what would be blocked without blocking it.
