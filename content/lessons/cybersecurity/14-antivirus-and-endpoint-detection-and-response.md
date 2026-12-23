# Module 14: Antivirus and Endpoint Detection and Response

Endpoints are where most attacks finally run: a laptop opens a document, a server runs a script, a user approves a prompt. Endpoint security tools watch that point. This module teaches how traditional antivirus detects threats, what endpoint detection and response (EDR) adds, how to read an alert and its process tree, how to isolate a host and keep evidence, and how to tune a tool so real alerts are not buried in noise. It explains behaviour so you can detect and contain it. Run any testing only on systems you own or are authorised to test.

## Lesson 1: How antivirus detects threats

Picture the help desk at a small firm called Harbour Logistics. A user, Dana, downloads a "free PDF converter" and double-clicks it. A second later a pop-up from the antivirus says the file was blocked and quarantined. What just happened? How did the software know the file was bad, and why does it sometimes stay silent about files that really are bad? This lesson explains the methods antivirus uses, what each can and cannot catch, and how to check that the protection on a machine is working. By the end you should be able to explain why a green "protected" icon is not a guarantee.

### The problem antivirus solves

Antivirus (AV) software inspects files and activity on a device and blocks or removes what it recognises as malicious. The difficulty is that "malicious" is not a property you can read off a file the way you read its size. A program that encrypts files could be ransomware, or it could be a backup tool. A program that starts another program with hidden windows could be malware, or an installer. So AV does not rely on one test. Modern products are called endpoint protection platforms (EPP) and combine several methods, because each one fails in a different place.

### Recognising what is already known: signatures

The oldest method is the **signature**. When researchers analyse a malware sample, they record something that identifies it: a **hash** (a fixed-length fingerprint calculated from the file's bytes, so that two files with the same hash are identical) or a pattern of bytes found in the code. The vendor ships these to every customer in a signature database, which the product updates several times a day.

When Dana's download arrives, the AV calculates its hash and looks it up. If it matches, the verdict is certain and instant. That is the strength of signatures: very few false alarms and almost no slowdown. The weakness is just as clear. A signature only exists after someone has seen the sample, and changing a single byte changes the hash. Attackers can produce thousands of slightly different copies of the same malware, so a signature match tells you the file is a known bad, but no match does not tell you the file is good.

### Judging unknown files: heuristics and machine learning

To catch what signatures miss, AV looks at the file's characteristics without needing an exact match. **Static analysis** examines the file's structure: which system functions it imports, whether its code is **packed** (compressed or scrambled to hide what it does), what it claims to be. A "PDF converter" that imports functions for disabling security tools and uses a packer is suspicious, whatever its name says. This is **heuristic detection**: judging a file by suspicious traits instead of an exact match.

**Machine learning models** extend the idea. A vendor trains a model on millions of known good and bad files, and the model gives each new file a score. They catch some brand-new malware, but they are statistical, so they also produce **false positives**, where harmless software is flagged. Vendors tune the thresholds to trade missed malware against false alarms.

### Watching what a program does: behaviour monitoring

Some malware looks innocent on disk and reveals itself only when it runs. **Behaviour monitoring** watches running programs for harmful patterns, such as a process that rewrites hundreds of documents within seconds (a ransomware pattern) or one that injects code into another running process. When the pattern appears, the product stops the process and may roll back changes. Behaviour monitoring is the layer that catches new variants, because the malware's actions stay recognisable even when its bytes change.

Two helpers support these methods. **Cloud reputation** sends a hash or web address to the vendor's service, which knows how many machines have seen the file and how old it is. A file never seen anywhere before, appearing on one machine, is more suspicious than one seen on a million. **Sandboxing** runs a suspicious file in an isolated environment, often in the vendor's cloud, to watch what it does before the user is allowed to run it.

### What happens on a detection

When a method flags a file, the product usually moves it to **quarantine**: a locked, non-executable store. Quarantine is preferred to deletion because detections can be wrong, and a quarantined file can be restored. Then the product logs the detection, with the file name, the detection name and the time, which is what you read later during triage.

Windows includes Microsoft Defender Antivirus, which is on by default on a supported installation. If another vendor's product is installed and registers itself, Defender steps back to passive mode so that two products do not fight each other.

### In practice

At Harbour Logistics, you check Dana's laptop. First look at the state of protection and recent detections:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, AntivirusSignatureLastUpdated
Get-MpThreatDetection | Select-Object ThreatID, ProcessName, InitialDetectionTime
```

The first command reports whether the antivirus service and real-time protection are on, and when the signatures were last updated. If the signature date is a week old, the machine is not receiving updates, which is a finding in itself. The second lists detections, showing which program was involved and when it was first seen. To run a scan by hand, use `Start-MpScan -ScanType QuickScan`.

On Linux, ClamAV is a common open-source scanner, used often on mail and file servers: `clamscan -r --infected /home/shared` scans a folder recursively and prints only the infected files.

To confirm that protection really works, use the **EICAR test file**, a short harmless text string that every antivirus product agrees to treat as malware. Create it only on a lab machine. If the product blocks or quarantines it at once, real-time protection is working.

### Common mistakes

- Believing a green "protected" icon means the machine is safe. Signatures lag behind new malware.
- Disabling real-time protection "to make an installer work" and forgetting to turn it back on.
- Running two full antivirus products at once, which can slow the system and conflict.
- Deleting a quarantined file without checking why it was flagged.

### Key ideas

- Antivirus combines signatures, heuristics, behaviour monitoring, machine learning, cloud reputation and sandboxing, because each one has blind spots.
- Signatures are accurate but only cover malware someone has already seen.
- Behaviour monitoring catches new variants by watching what a program does.
- Quarantine isolates a detected file without destroying it, so a wrong detection can be reversed.
- Check protection by reading the product's state, signature date and detection history, not by trusting an icon.

### Key terms

- **Signature**: a pattern or hash that identifies known malware.
- **Heuristic detection**: judging a file by suspicious characteristics rather than an exact match.
- **Behaviour monitoring**: watching what running programs do and stopping harmful patterns.
- **Quarantine**: isolating a detected file so it cannot run but can be restored.
- **EICAR test file**: a harmless standard string used to test antivirus detection.

## Lesson 2: What EDR adds: telemetry and response

Dana's laptop at Harbour Logistics was protected by antivirus, and a week later the security lead still discovered that an attacker had been inside it for days. The antivirus had never alarmed, because nothing the attacker ran matched a signature, and each action looked ordinary on its own. Antivirus answers the question "is this file bad?". Attacks that use legitimate tools raise a different question: "what actually happened on this machine, and can I stop it?" That is the job of endpoint detection and response (EDR). This lesson explains what EDR records, how it detects attacks, and what an analyst can do with it.

### From files to activity

Antivirus judges objects, mainly files. **EDR** records activity continuously, and gives analysts tools to investigate and respond. The difference matters because many modern attacks use tools already on the machine, such as PowerShell or the Windows management tools. These are legitimate programs, so no file-based verdict can condemn them. What gives the attack away is the sequence: a document started a script, the script contacted a server nobody has used before, and a scheduled task appeared.

An EDR **agent** (also called a sensor) is a small program installed on each endpoint. It records **telemetry**, meaning data about what the device is doing:

- every process that starts, its parent process and its full command line
- network connections, with the process that made them
- file, registry and scheduled task changes
- sign-ins and loaded programs and libraries

The agent sends this to a central console, usually in the vendor's cloud. Nobody has to log in to each laptop. An analyst can search across every machine at once, including for events from days ago. That solves the problem at Harbour: after Dana's laptop is found compromised, the analyst can ask "which other machines ran this same command?" and get an answer in seconds.

### How EDR detects

EDR combines several sources. **Behaviour rules** describe suspicious sequences, such as Office starting a script interpreter. **Threat intelligence** supplies known bad addresses and file hashes from the vendor and from feeds. **Analytics** compare a machine with its own history and its peers, so a server that suddenly runs a tool nobody has run before stands out. Many rules are labelled with **MITRE ATT&CK** techniques. ATT&CK is a public catalogue of attacker behaviours, so an alert tagged with a technique tells you what the attacker was trying to do, not just that something fired.

Analysts also use **threat hunting**: searching the telemetry for suspicious patterns before any alert fires. For example, if you learn that a certain malware family uses a particular scheduled task name, you can search every machine for it today.

### Responding

Detecting is half the job. The console can act on the endpoint through the same agent. Typical **response actions** include killing a process, quarantining a file, collecting files for analysis, running a script on the machine, opening a remote shell, and **isolating** the host from the network. Isolation blocks nearly all traffic, which stops an attacker from reaching out or moving to other machines, but it keeps the connection to the EDR service so the analyst can keep working on the host. The diagram shows this: follow how the agent on the laptop streams telemetry to the EDR cloud, and notice that after the analyst isolates the host, other traffic is blocked while the telemetry link stays open.

{{visual:edr-isolate-host}}

### Related terms and tools

You will see **XDR** (extended detection and response), which brings in more than endpoints: email, identity, cloud and network data, so a suspicious sign-in and a suspicious process on the same user can be tied together. **MDR** (managed detection and response) is a service in which the provider's analysts watch the tool for you, which suits small teams that cannot staff a console around the clock. Common EDR products include Microsoft Defender for Endpoint, CrowdStrike Falcon and SentinelOne. Their consoles differ, but the concepts are the same.

### Protecting the tool itself

EDR is powerful, which makes it a target. Anyone who can run commands on every endpoint can do more damage than most attackers dream of. Protect the console with multi-factor authentication, give people only the rights they need, so that most analysts can view but only a few can isolate or run scripts, and log what they do. At Harbour, only two senior analysts may run scripts on endpoints, and each use of that power creates an audit entry that the security lead reviews weekly.

EDR also supports, rather than replaces, other controls. It reduces risk but does not remove the need for patching, hardening or backups.

### In practice

Compare the two tools on one scenario. A user opens a Word file that starts PowerShell.

- Antivirus may see a harmless document and a trusted program, and stay silent.
- EDR records the chain: Word started PowerShell, PowerShell made an outbound connection, and a new scheduled task appeared. That chain triggers a behaviour rule, and an analyst sees an alert.

Check coverage regularly. Export the list of devices that have a healthy agent and compare it with the list of devices you own. Any machine that has not reported for seven days is a blind spot, and each one needs an explanation: switched off, retired, or the agent was removed. Also learn what the agent does while the machine is offline. Most keep recording locally and upload later, so a laptop that spent a weekend in a bag still sends its history on Monday.

### Common mistakes

- Buying EDR and not assigning anyone to watch or respond to its alerts.
- Assuming agents are on every system, including servers, laptops that rarely connect and cloud machines.
- Giving too many staff the ability to run remote commands on endpoints.
- Treating EDR as a replacement for patching, hardening and backups. It reduces risk but does not remove the need for them.

### Key ideas

- Antivirus judges files; EDR records activity and shows sequences of actions.
- An agent on each endpoint sends telemetry to a central console that can be searched across the whole fleet.
- Detection comes from behaviour rules, threat intelligence and analytics, often labelled with MITRE ATT&CK techniques.
- Response actions include killing processes, collecting files and isolating the host while keeping the management connection.
- XDR widens the view beyond endpoints and MDR is a service that watches for you. The console itself needs strong access control.

### Key terms

- **EDR**: endpoint detection and response; continuous endpoint recording with detection and response tools.
- **Telemetry**: data recorded about activity on a device.
- **Isolation**: cutting a host's network access while keeping its management connection.
- **Threat hunting**: proactively searching data for signs of attackers.
- **XDR**: detection and response across endpoints, email, identity, cloud and network.
- **MDR**: a managed service where a provider's analysts monitor the tool for you.

## Lesson 3: Reading an EDR alert and process tree

An alert fires at Harbour Logistics at 09:02: "Suspicious PowerShell from Office" on a sales laptop belonging to a user named Sam. The alert is not a verdict. It is a claim made by software, and your job is to decide whether it describes real malicious activity or something harmless. The main tool for that decision is the process tree. This lesson teaches you how to read an alert, how to read a tree, and how to reach a decision you can defend.

### What a process tree shows

Every program on a computer is a **process**, and every process is started by another process, its **parent**. When Sam double-clicks a document, the file manager `explorer.exe` starts Word. If Word starts something, that something is Word's **child**. Following these relationships gives a **process tree**, and it is the most useful picture an EDR gives you, because normal behaviour forms familiar patterns and attacks break them. The diagram shows this: follow each step of a Word-to-PowerShell chain as it is reported to the EDR console, which builds the tree and raises the alert.

{{visual:edr-process-tree-alert}}

Some parent-child pairs almost never happen in normal work. Word starting PowerShell is one. A web browser starting a command shell is another. Other pairs are everyday, such as `explorer.exe` starting Word, so the tree tells you quickly where to look.

### Reading the details of an alert

Every EDR shows roughly the same fields, and you should read each one. They are the host and user, the time, the process and its parent, the file path and file hash, the network destination if any, and the detection name or ATT&CK technique. Read the **command line** as well as the program name. The command line is the full text used to start the process, including its arguments, and attackers hide in it: `powershell.exe -nop -w hidden -enc` tells you the script was run with no profile, a hidden window and an encoded (scrambled) payload, all of which an honest script rarely needs.

Then check the path. Programs normally run from `C:\Program Files` or `C:\Windows`. A program running from a user's `AppData` folder or from `/tmp` on Linux was probably dropped there recently, which is a typical staging place because ordinary users can write to it. Also look for files that are unsigned or just created, and connections to addresses that nobody else in the company contacts.

### Checking the file itself

Alongside the tree, look up the file. The **hash** in the alert can be searched in the EDR's own history to see whether any other machine has run it, and in a reputation service to see whether it is known. Check whether the file is **signed**, meaning that its publisher has attached a digital signature that proves who produced it and that it has not been changed. A file signed by a well-known vendor is rarely the problem, though attackers do sometimes abuse legitimate signed tools. An unsigned file that appeared in a temporary folder five minutes ago, on a machine where nobody installs software, deserves much less trust.

### Context decides

The same behaviour can be an attack in one place and normal in another. An administrator may run an encoded PowerShell command on purpose, from a server, during a change. A sales laptop doing the same after a document was opened is a different story. So ask: who is the user, what does this machine do, what time is it, and is there a change ticket? The data gives the facts and the context gives the meaning.

Finally, put the alert into one of four categories:

| Result | Meaning |
| --- | --- |
| True positive | Real malicious activity |
| Benign true positive | Real behaviour that is authorised, such as a penetration test |
| False positive | Normal activity wrongly flagged |
| False negative | A real attack that was missed |

You can only act on the first three after an alert. The fourth is why you also look at alerts that seem harmless and check what happened around them.

### Reaching a decision you can write down

Reasoning from the tree usually goes in three steps. First, locate the oddest link: where does the chain stop looking normal? Second, test it: does the command line, path or destination support malicious intent, or is there a benign explanation? Third, look sideways and forwards: what did the suspicious process do next, and what else did this user or machine do around the same time? Asking the user is fine, but verify against the data, because users can be unsure, mistaken, or anxious about having caused a problem.

The decision and the evidence are the deliverable. Someone reading your note later, perhaps an incident lead at night, should understand what you saw without opening the console.

### In practice

This is a simplified tree from Sam's laptop:

```text
explorer.exe
 └─ WINWORD.EXE  "Quote_Q4.docm"
     └─ powershell.exe -nop -w hidden -enc SQBFAFgA...
         └─ rundll32.exe  C:\Users\sam\AppData\Local\Temp\x.dll
             └─ connection to 198.51.100.23:443
```

Read it from the top. Sam opened `Quote_Q4.docm`, a Word file with macros (the `m` in `.docm`), which is normal so far. Word then started PowerShell with a hidden window and an encoded payload, which a quote document has no reason to do. PowerShell then used `rundll32.exe` to run a library from a temporary folder, and that process made an outbound connection on port 443, which is normally used for web traffic and often allowed through firewalls. The address `198.51.100.23` is from a range reserved for documentation, which is why it appears in this example. The chain is a typical staging pattern: a document opens a door, a script fetches a library, and the library calls home. This is a **true positive**. Write it up:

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

### Key ideas

- A process tree shows which process started which; unusual parent-child pairs are strong signals.
- Read the command line, file path, hash, destination and technique, not only the program name.
- Context decides: user, machine role, time and change tickets turn data into meaning.
- Classify every alert as true positive, benign true positive, false positive or false negative.
- Write down the decision and the evidence.

### Key terms

- **Process tree**: the parent and child relationships between running processes.
- **True positive / false positive**: a correct alert / a wrong alert.
- **Indicator of compromise (IoC)**: a hash, address or other artefact linked to an attack.
- **Command line**: the full text used to start a process, including its arguments.

## Lesson 4: Isolating a host and collecting evidence

Sam's laptop at Harbour Logistics is a true positive. The malicious library is running, it has called out to an outside address, and Sam is sitting at the laptop, about to try restarting it "to fix the problem". What you do in the next few minutes decides two things: whether the attack spreads, and whether you will ever know exactly what happened. This lesson covers containing the damage first, then preserving evidence, and why those two goals pull in different directions. Follow your organisation's incident response plan throughout, and escalate to the incident lead.

### Contain before you investigate

**Containment** means limiting the spread of an incident. For a single laptop, the best tool is host **isolation** in the EDR console. The agent blocks the host's network traffic except its link to the EDR service. The attacker can no longer send commands in or data out, and cannot reach file servers or other laptops, but you can still investigate the machine from the console.

Isolation is cheap on a laptop and expensive on a server. Cutting off a file server or database stops everything that depends on it. So for a sensitive server, agree with its owner first, and compare the cost of an outage with the risk of leaving the attacker connected. If the machine is actively harming others, for example spreading ransomware, isolate first and apologise later.

### Why you do not just power it off

Isolation changes how the laptop behaves, so expect some effects. Programs that need the network will fail, and the user cannot work, so arrange another laptop for them. A few kinds of malware react to losing contact with their controller by deleting files or encrypting data, so watch the console for changes straight after you isolate.

Many people's first instinct is to reboot, shut down or reimage the machine. Resist it. **Memory** holds things that exist nowhere on the disk: running processes, open network connections, decrypted data and sometimes encryption keys. A shutdown erases all of it. A reimage destroys the disk contents you would need to see how the attacker got in.

The **order of volatility** is the guide: collect the data that disappears fastest first. That is memory and running processes, then network connections, then the disk, then logs on other systems. If your policy allows it, capture volatile data before powering anything down.

### Collecting evidence you can trust

Evidence has to be believable later, to your own incident lead, to an insurer, or to a lawyer. Keep a **chain of custody**: a record of who collected what, when, from where, and a hash of each file collected, so that you can show it was not altered afterwards. Collect onto separate, protected storage, never onto the compromised host or a share that other people can reach, since either could be altered.

Most EDR consoles offer an **investigation package**, a one-click collection of process lists, network connections, autostart entries, and event logs. It is the preferred route because it touches the live machine very little and records its own actions.

### The account and the other machines

The laptop is not the only thing at risk. If the malware could read Sam's stored credentials, the attacker may now hold them. Reset Sam's password, revoke his active sessions and tokens, and check for sign-ins from unusual places. Then search for the **indicators** you found, such as the file hash, the destination address and the user account, across all other machines. If another laptop shows the same library, the incident is larger than one host.

After containment, the later stages follow: **eradicate** the threat (remove the attacker's access and tools), **recover** (restore from clean backups or rebuild the machine), and **review** what happened so you can fix the gap that let it in.

### Telling the user what to do

The user is part of the response, and often the first to notice something is wrong. Explain in plain words: stop using the laptop, leave it switched on and plugged in, do not try to clean it, do not delete files, and say who to call. Keep the tone calm and free of blame, because a user who fears being punished may hide what they clicked, and that detail can save hours. A frightened user left without instructions will often try to fix the problem alone, which destroys evidence. Ask what they were doing when the problem began and write down their answer with the time, then check it against the data.

### In practice

With the host isolated, an analyst authorised to investigate may run these commands in PowerShell to collect a few facts. Run them through the EDR's remote shell where possible:

```powershell
Get-Process | Select-Object Id, ProcessName, Path
Get-NetTCPConnection -State Established | Select-Object LocalPort, RemoteAddress, OwningProcess
Get-ScheduledTask | Where-Object { $_.State -ne 'Disabled' } | Select-Object TaskName, TaskPath
Get-FileHash C:\Users\sam\AppData\Local\Temp\x.dll -Algorithm SHA256
```

The first lists running processes with their file paths. The second shows established network connections and which process owns each, so you can match a connection to `rundll32.exe`. The third lists scheduled tasks that are not disabled, a common persistence place. The fourth calculates the SHA256 hash of the suspicious file, which you will use to search other machines and to record in the evidence log. On Linux, the equivalents are `ps aux`, `ss -tunap` and `sha256sum <file>`.

Write the evidence log as you go, not afterwards:

```text
Time (UTC)  Action                          By     Result
09:14       Host SAL-LT-07 isolated in EDR  A.Roy  Isolated
09:20       Investigation package pulled    A.Roy  sha256 e3b0... recorded
09:31       User sam password reset         A.Roy  Sessions revoked
```

Each line has a time, an action, a person and a result. If someone later asks why the laptop was off the network for two days, the log answers.

### Common mistakes

- Rebooting or wiping the machine at once and destroying evidence.
- Isolating without telling the user or the service owner.
- Collecting evidence onto the compromised host itself or onto a shared drive that others can reach.
- Forgetting to check other machines for the same hash, address or account activity.

### Key ideas

- Contain first: isolation blocks the attacker while keeping the EDR connection for investigation.
- For a sensitive server, agree isolation with its owner, unless it is actively causing harm.
- Do not power off or reimage immediately; collect volatile data first, following the order of volatility.
- Keep a chain of custody and hashes, and store evidence away from the compromised host.
- Reset credentials, hunt for the same indicators elsewhere, then eradicate, recover and review.

### Key terms

- **Containment**: limiting an incident's spread.
- **Order of volatility**: collecting the data that disappears fastest first.
- **Chain of custody**: a record of who handled evidence and when.
- **Eradication**: removing the attacker's access and tools.

## Lesson 5: Tuning, false positives and coverage gaps

Three months after Harbour Logistics deployed EDR, the analysts are drowning. The console raises 400 alerts a day, almost all harmless, and an analyst who sees "Office spawns script host" forty times before lunch stops reading carefully. That is when the real alert gets closed in five seconds. A tool that alerts on everything is ignored, and a tool that is silent may be blind. Tuning is the work of keeping alerts useful without hiding real attacks, and coverage checking is the work of knowing what the tool cannot see. This lesson covers both.

### Why too many alerts is a security problem

**Alert fatigue** is the drop in attention that comes from seeing too many low-value alerts. It is a security risk, not just an annoyance, because attackers benefit from every alert that humans have learned to skip. The cure is not to look harder but to improve the signal. A busy analyst cannot give the same care to the four-hundredth alert as to the first, and nobody should expect them to. If a rule produces a thousand alerts and none ever needed action, that rule is costing attention and returning nothing. **Tuning** means adjusting rules and settings to cut false positives, using evidence from past alerts instead of guesses.

### Finding the cause first

Before changing anything, look at the repeating alerts. Count them by rule, then by host and file. At Harbour, the 212 alerts a month from one rule may all come from a single finance add-in that the accounts team runs every morning. That is one cause, and fixing it removes most of the noise.

The best fix removes the cause: update the software that behaves badly, sign the internal tool so the product can recognise its publisher, or change the script to avoid a pattern that looks like an attack. Silencing the detection is the last resort, because it also silences it for attackers. Ask the team that owns the software whether they can change how it runs before you change how you watch it.

### Exclusions: necessary and dangerous

An **exclusion** (also called an allow list entry) tells the tool to ignore a file, folder or process. Sometimes it is the only practical answer, but every exclusion is a place where the tool is blind. Attackers know this and look for excluded paths on a machine, because dropping their tools there means they will never be scanned. Make exclusions as narrow as you can:

| Weak exclusion | Better |
| --- | --- |
| Everything under `C:\Users\` | One specific signed add-in |
| Every file ending `.exe` | One file identified by its signed publisher or hash |
| All devices | Only the group of devices that run the tool |
| The whole rule, disabled | The rule excepted only for that process on that group |

Every exclusion needs an **owner, a reason, an approval and a review date**. Without them, exclusions pile up for years and nobody knows which are still needed. Review them every quarter and remove any that nobody can explain.

### Coverage gaps: what the tool cannot see

An alert you never receive is more dangerous than a noisy one. **Coverage gaps** are the systems or behaviours that the tool does not see:

- machines with no agent, such as servers added late, laptops that rarely connect, or cloud machines created outside the normal process
- operating systems the agent does not support
- agents that were disabled, or have not reported for days
- old agent versions missing newer detections
- the exclusions themselves

To measure coverage, compare lists: the devices you expect to have an agent (from asset inventory), the devices reporting, and the devices with protection settings such as tamper protection turned off. The differences are your gaps. A machine that stopped reporting may be switched off or retired, or an attacker may have disabled the agent, so each one needs an answer.

**Tamper protection** keeps important security settings from being turned off or changed, including attempts made through the registry or through management tools such as Group Policy. In Microsoft Defender for Endpoint it protects settings such as real-time protection and the antivirus exclusion list. Turn it on everywhere it is supported.

### Measuring and testing

Start with a baseline week. Record how many alerts each rule produced, how many an analyst closed as false positives, and how long the average one took. After each tuning change, compare against that week. If an exclusion cut forty alerts a day and the number of true positives stayed the same, it worked. If true positives also dropped, the change may have hidden real activity, so reverse it and look again.

Tuning needs numbers from your own system, not guesses: how many alerts a week, what percentage are false positives, how long triage takes, and how long it takes to contain a real incident. The goal is not a low alert count by itself. A rule you disabled has a perfect record of no false positives. The goal is a high share of alerts that deserve attention.

Finally, test that your detections work. With authorisation, run harmless test actions mapped to MITRE ATT&CK techniques on a lab or pilot machine, and check that the tool alerts. If it does not, you have found a gap before an attacker does.

### In practice

Suggest a tuning change for the finance team's macro tool that triggers the rule every day. Write it as a proposal someone can approve or reject:

```text
Rule: Office spawns script host
Hits last 30 days: 212, all from FinanceReports.xlam
Proposed change: exclude only this signed add-in on the Finance group's devices
Not changing: the rule for all other devices and files
Approver: Security lead   Review: 90 days
```

Read the proposal as a reviewer. It identifies one rule and one cause, uses the evidence of 212 hits, limits the change to one signed add-in on one group, states what stays the same, and has an approver and a review date. A reviewer can say yes without worrying that the exclusion is a hole.

For coverage, report a simple list: devices expected, devices reporting, devices with tamper protection off, and the action for each gap, such as "re-install agent" or "retire from inventory".

### Common mistakes

- Adding a broad exclusion such as an entire user profile folder to make noise stop.
- Tuning to reduce alert count rather than to improve accuracy.
- Never reviewing exclusions, so they build up and become hiding places.
- Ignoring machines that stopped reporting, which may be switched off or may have had the agent disabled.

### Key ideas

- Alert fatigue lets real attacks hide among noise, so tuning is part of security.
- Find the cause of repeating alerts first and fix it at source where possible.
- Exclusions must be narrow, with an owner, reason, approval and review date, and be reviewed regularly.
- Coverage gaps (no agent, old agent, disabled agent, exclusions) are blind spots; compare inventory with reporting devices.
- Measure with your own numbers, turn on tamper protection and test detections with authorised tests.

### Key terms

- **False positive**: an alert for harmless activity.
- **Exclusion**: a setting that makes the tool ignore something.
- **Alert fatigue**: reduced attention caused by too many alerts.
- **Coverage gap**: a system or behaviour the tool does not see.
- **Tamper protection**: a control that keeps the security agent's settings from being turned off or changed.

## Lesson 6: Attack Surface Reduction rules and application control with WDAC and AppLocker

Harbour Logistics has antivirus and EDR, and both react after something runs. Sam's laptop showed the weakness: the malicious macro ran before anyone knew. Prevention controls take a different approach and shrink what can run, or what a program is allowed to do, in the first place. Windows has two strong ones: Attack Surface Reduction (ASR) rules, which block risky behaviours, and application control, which allows only approved software to run. This lesson explains both, how to introduce them without breaking the business, and how to read their logs.

### Attack Surface Reduction rules

**ASR rules** are part of Microsoft Defender Antivirus. Each rule blocks one risky behaviour instead of one known file. For example, one rule blocks Office applications from creating child processes, which is exactly what happened on Sam's laptop. Another stops scripts launching downloaded executables. Each rule has an ID, a GUID, such as `D4F940AB-401B-4EFC-AADC-AD5F3C50688A` for "Block all Office applications from creating child processes".

Because a blocking rule may stop software the company legitimately uses, every rule can be set to one of four modes: **Not configured**, **Audit** (log what would be blocked, but allow it), **Warn** (block, but the user can override) and **Block**. The standard method is to run in audit first, read the log, deal with the legitimate hits, and only then block. Do not enable all rules at once. Start with the ones that have the clearest benefit and the fewest legitimate uses, such as blocking Office applications from creating child processes, and add others as each is proven safe. At Harbour, the accounts team's macro reports would have been hit by that rule, which is exactly the kind of finding audit mode exists to reveal before users feel it.

The log is `Microsoft-Windows-Windows Defender/Operational`. Event 1122 means a rule was triggered in audit mode, and event 1121 means a rule blocked something. You can forward these to the same SIEM (central log analysis system) as your other endpoint logs.

### Application control: allow listing

ASR still lets any program run unless it breaks a rule. **Application control** goes further: instead of looking for bad software, it lists the software that is allowed and blocks everything else. This is **allow listing**. The effect on attackers is large, because a new malicious program that is not on the list simply does not start, however new or unrecognisable it is.

Windows has two features for it. **WDAC** (Windows Defender Application Control, now branded App Control for Business) is the strong option. It applies to the whole computer and every user of it. It can allow software by publisher, by file hash, by the reputation of the software or by the path it runs from, and it controls drivers as well as applications. **AppLocker** is the older, simpler feature. Its rules allow executables, installers and scripts by publisher, path or hash, and it needs the Application Identity service to be running. Microsoft recommends WDAC for new deployments and treats AppLocker as a lighter control that gets security fixes only.

### Choosing how to identify allowed software

Both tools can identify software in three ways, and the choice decides how strong and how maintainable the policy is.

| Rule type | Survives updates? | Weakness |
| --- | --- | --- |
| Publisher (code-signing certificate) | Yes | Trusts everything that publisher signs |
| Path | Yes | Weak if users can write to that folder |
| Hash | No, breaks on every update | Heavy to maintain |

Allowing by publisher is usually the best balance, because one rule covers every version of a vendor's program, including future updates. Allowing a path such as `C:\Users\*` is dangerous, because an attacker can put a program there and run it. Hash rules are the most exact, since they allow one specific file and nothing else, so they suit a small number of fixed tools that rarely change, but they need updating every time the program is patched. Most real policies mix the three: publishers for common software, hashes for a few fixed tools, and paths only for folders that ordinary users cannot write to, such as `C:\Program Files`.

### Rolling out safely

Both application control tools also have an **audit mode** that logs what would be blocked. WDAC audit events are in `Microsoft-Windows-CodeIntegrity/Operational`: event 3076 means a program would have been blocked, and 3077 means it was blocked. AppLocker's are in `Microsoft-Windows-AppLocker/EXE and DLL`: 8003 is audit and 8004 is a block.

A sensible rollout builds the policy from a clean reference machine that has the standard software, starts in audit with a small pilot group, reviews the audit log, adds the legitimate publishers that were missed, and only then enforces. Keep a group that is not covered, so that one bad policy cannot lock out the whole company. Application control is not a one-off project: every new business application needs an owner and a way to be added to the policy.

Application control does not replace antivirus or EDR. It stops unknown software from starting, and EDR still watches what the allowed software does, which matters because attackers can abuse allowed tools such as PowerShell.

### In practice

Put one ASR rule in audit mode on a test group. The command below adds the rule from the example above in audit mode, and the second command shows what is configured:

```powershell
Add-MpPreference -AttackSurfaceReductionRules_Ids D4F940AB-401B-4EFC-AADC-AD5F3C50688A `
  -AttackSurfaceReductionRules_Actions AuditMode
Get-MpPreference | Select-Object AttackSurfaceReductionRules_Ids, AttackSurfaceReductionRules_Actions
```

Read the audit hits for two weeks, find the legitimate programs they would have stopped, and add narrow exclusions for those. Then move the rule to `Enabled`, which is block. In a company you would push the same settings with Intune or Group Policy instead of by hand. Check the audit results with:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1121,1122} -MaxEvents 20 |
  Select-Object TimeCreated, Id, Message
```

`Get-WinEvent` reads event logs, the filter limits it to events 1121 and 1122 in the Defender log, and `-MaxEvents 20` returns the newest twenty.

Report the result in a ticket as a short table: the rule or policy, mode, devices, hits in audit, exclusions added, and who approved enforcing.

### Common mistakes

- Switching ASR rules straight to Block on every device with no audit period, then breaking a finance macro or a line-of-business tool.
- Writing application control rules that allow a whole user-writable folder, such as `C:\Users\*`, which lets an attacker run from it.
- Treating application control as finished once it is on. Every new business application needs an owner and a way to be added to the policy.
- Keeping the policy only in audit mode for ever. Audit mode logs but protects nothing.
- Deploying to everyone at once, without a pilot group or a way to roll back.

### Key ideas

- ASR rules block specific risky behaviours and run in Not configured, Audit, Warn or Block mode; audit first.
- Application control allows only approved software; WDAC is the strong, current option and AppLocker is older and simpler.
- Allow by publisher where possible; paths in user-writable folders are weak and hashes break on updates.
- Audit logs (events 1121 and 1122 for ASR, 3076 and 3077 for WDAC, 8003 and 8004 for AppLocker) show what a policy would block.
- Pilot, enforce in stages, and keep owners for exceptions; application control complements EDR.

### Key terms

- **ASR rule**: a Defender Antivirus rule that blocks one risky behaviour, set to audit, warn or block.
- **Application control**: allowing only approved software to run and blocking the rest.
- **WDAC**: the Windows application control feature that allows only approved drivers and applications to run, now called App Control for Business.
- **AppLocker**: the older Windows allow-list feature that works from rules on publisher, path or hash.
- **Audit mode**: a setting that logs what would be blocked without blocking it.
