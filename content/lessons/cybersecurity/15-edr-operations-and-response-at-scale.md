# Module 15: EDR Operations and Response at Scale

Module 14 showed what EDR is and how to read one alert. This module is about running EDR across a whole organisation: how the sensor, the cloud service and the console fit together, how to search telemetry from every machine at once, how to collect evidence from a suspect host without walking to it, how to write detections and exclusions without blinding yourself, and how to find the machines that have no working sensor. Examples use Microsoft Defender for Endpoint because its tables and commands are well documented; CrowdStrike Falcon and SentinelOne have the same ideas under different names. Run live response and hunting queries only on systems you own or are authorised to manage.

## Lesson 1: EDR architecture: sensors, cloud analytics and tamper protection

When one laptop shows a suspicious alert, you can sit down and look at it. When Northwind Traders, our example company with 2,000 laptops and 150 servers, has an incident, nobody can visit every machine. EDR (endpoint detection and response) solves this by recording what each machine does and sending it somewhere central. In this lesson you will learn the three parts of an EDR product, what each one does, how the data travels between them, and how attackers and administrators can break the chain. By the end you should be able to say where to look when a machine goes quiet.

### The three parts: sensor, cloud service and console

An EDR product is made of a sensor, a cloud service and a console, and it helps to picture them as a camera, a recording room and a control desk.

The **sensor**, also called the agent, is software that runs on each endpoint (a laptop, a desktop or a server) with high privilege. It watches what the operating system does and records events: which processes start and with what command line, which network connections open, which files, registry keys and logons change. It can also act, for example by isolating the machine from the network when told to. How the sensor gets onto a machine differs by product: some install their own agent, and a machine is enrolled through the onboarding step described below.

The **cloud service** receives the events over an encrypted connection and stores them. Here the **analytics** run: rules that recognise suspicious behaviour, machine-learning models and threat intelligence about known malicious files and addresses. Doing the heavy work in the cloud means the endpoint does not need a large local database, and the service can compare activity across all your machines, and across other customers' machines, which one laptop could never do.

The **console** is the website where analysts read alerts, search the stored telemetry and respond. It is the control desk, and what it can do depends on the role of the person signed in.

Follow one event through. A user opens an email attachment, and Word starts PowerShell. The sensor on that laptop records the process start and its command line. It sends the record to the service over HTTPS. Analytics decide that "Word starting PowerShell with an encoded command" matches a known attack pattern and raise an alert. An analyst sees it in the console within minutes. At every step something can fail: a proxy that blocks the service's addresses, a sensor that stopped, or a user with no console access.

### What happens when the machine cannot reach the cloud

Many sensors keep events briefly while the endpoint is offline and send them when the connection returns; check your product's documentation for how long and how much. This is one reason an alert can arrive well after the event. It also means you must not treat the console as a live view of every machine. A laptop in a hotel with no network is simply not reporting yet.

The same property creates a problem for servers. If a firewall rule blocks the endpoints the sensor must reach, the sensor stays installed and appears healthy on the machine, yet the console shows nothing. The vendor publishes the list of addresses and URLs the sensor needs, and the network team must allow them for every network the machines sit behind.

### Onboarding and sensor health

A machine appears in the console only after **onboarding**, which is how it is enrolled and given the settings that link it to your tenant. Onboarding is usually automated with the tools you already use to manage machines: Microsoft Intune, Group Policy or a configuration manager such as Microsoft Configuration Manager, or a deployment script. A machine that was never onboarded is invisible: the console cannot warn about something it has never seen. Lesson 5 returns to this.

Each onboarded device has a **sensor health state**. In Defender the states are Active (reporting normally), Inactive (stopped reporting) and Misconfigured, which covers two problems: no sensor data (the device has stopped sending sensor data) and impaired communications (actions such as isolating the device may not work). A server with an Inactive sensor is not a quiet server; it is a blind spot, and you should assume nothing about what happened on it.

### Tamper protection

Attackers who gain administrator rights on a machine usually try to switch off the security tools before doing anything else. They can run PowerShell commands, edit the registry, or stop and delete the service. **Tamper protection** is a feature that stops these changes. With Microsoft Defender it protects settings such as real-time protection and cloud-delivered protection, and it prevents the changes from being made through the registry, PowerShell or Group Policy. Changes must come through the supported central management route instead. This also protects administrators from themselves, for example when an installer script quietly turns off antivirus.

Tamper protection does not make a machine unbreakable. An attacker may still try to exploit a driver or abuse a vulnerability to get around it. So also treat an attempt to disable the sensor as a high-value signal. Alerts such as "security tool tampering" deserve quick attention, because attackers rarely try to turn off protection on a machine they do not intend to attack.

### Protect the console too

Because the console can reach every endpoint, it is as sensitive as a domain administrator account. A person who can isolate hosts can take an entire company offline, and a person who can run live response (lesson 3) can run commands on any machine. Use **role-based access control**: give people the least access they need, for example a read-only role for people who only triage alerts and a response role for a small group. Require multi-factor authentication on every console account. Review who holds the response roles regularly, and remove people who have changed jobs.

### In practice

On a Windows machine you manage, check Defender's local state, including whether tamper protection is on:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected
```

`Get-MpComputerStatus` reports the status of Microsoft Defender Antivirus on this computer, and `Select-Object` keeps three properties. `AMServiceEnabled` says whether the antimalware service is running, `RealTimeProtectionEnabled` whether files are scanned as they are used, and `IsTamperProtected` whether tamper protection is on. All three should be `True`. The command shows only the local antivirus view; the console remains the place to check whether the cloud service is receiving data.

Then work in the console. Open the device inventory and sort by last seen. List devices with no data for seven days and, for each, ask whether it is switched off, retired or broken. Review the role assignments and remove the response role from anyone who only needs to read alerts. Finally, draw the data path for one event for your own network, and mark where a proxy or firewall could block it.

### Common mistakes

- Treating "sensor installed" as "sensor healthy". A sensor that is installed but not reporting protects nothing.
- Leaving tamper protection off because it got in the way of an installer, then forgetting it.
- Blocking the sensor's cloud endpoints at a proxy or firewall, so servers behind it quietly stop reporting.
- Giving every analyst the right to isolate hosts and run live response.

### Key ideas

- EDR has three parts: a sensor on each endpoint, a cloud service that stores and analyses the data, and a console for analysts.
- Events travel from sensor to service over HTTPS, so a blocked network path produces silence, not an error you can see.
- A machine that was never onboarded, or whose sensor is Inactive, is a blind spot.
- Tamper protection blocks attempts to disable security features, and attempts to disable them are worth an alert in themselves.
- The console is a powerful tool; protect it with role-based access and multi-factor authentication.

### Key terms

- **Sensor**: the agent on an endpoint that records activity and carries out response actions.
- **Onboarding**: enrolling a machine so its sensor reports to the EDR service.
- **Tamper protection**: a control that blocks changes to security settings and removal of the sensor.
- **Sensor health state**: whether a device is recently reporting telemetry to the service.
- **Analytics**: the rules, models and threat intelligence that turn raw events into alerts.

## Lesson 2: Querying fleet telemetry with advanced hunting

Alerts only show what the product decided was suspicious. Sometimes a threat report says "attackers are using this technique" and you want to know whether it happened at your company last week, even though no alert fired. **Advanced hunting** lets you ask that question of the telemetry from every onboarded machine at once. In Microsoft Defender it uses Kusto Query Language (KQL). In this lesson you will learn how the data is organised, how to read and write a simple query, and how to think about the result.

### Tables, rows and columns

The telemetry is organised in **tables**, like spreadsheets, where every row is one event and every column is a detail about it. Names starting with `Device` hold endpoint data. A few you will use constantly:

| Table | One row per |
| --- | --- |
| `DeviceProcessEvents` | process that was created, with its command line and parent |
| `DeviceNetworkEvents` | network connection made or received |
| `DeviceFileEvents` | file created, changed or renamed |
| `DeviceRegistryEvents` | registry key or value change |
| `DeviceLogonEvents` | sign-in to a device |
| `DeviceInfo` | device, with operating system and onboarding details |

Tables have different columns, so look at the schema in the console, which lists every table and column with a description, before you guess a name. For example `DeviceProcessEvents` has `FileName` (the program that started), `ProcessCommandLine`, `AccountName`, `DeviceName` and also `InitiatingProcessFileName`, the program that started it, the parent.

### How a KQL query reads

A query starts with a table name and then passes the rows through a series of steps separated by the pipe character `|`, each step working on the output of the one before. You can read it top to bottom like a recipe. The operators you need first are these:

- `where` keeps only rows that match a condition.
- `project` chooses which columns to show.
- `summarize` groups rows and calculates something per group, such as a count.
- `order by` sorts the result.
- `join` combines two tables on a shared column.

Two small details save a lot of time. First, `==` compares text with case, but Windows file names come in any case, so use `=~` for a case-insensitive single match and `in~` for a list. Second, `has` searches for a whole term inside a text column, such as a command line, and is faster than `contains`.

The most useful habit is to **filter by time first**. Every row has a `Timestamp`, and a line such as `where Timestamp > ago(7d)` at the top of the query makes the service read only a week of data instead of everything. Advanced hunting keeps data for 30 days, so you can look back about a month, but a query that scans all of it for a simple question is slow and may reach the service's limits.

### Hunting from a hypothesis

A hunt starts with a **hypothesis**, a testable statement about how an attacker would behave. "Office programs should not normally start PowerShell on our network" is a good one, because it is specific and you can look for it. The query tests it, and the result supports it, disproves it, or tells you the question was too vague.

Take the query below, which tests that hypothesis for our example company:

```kusto
DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessFileName in~ ("winword.exe", "excel.exe", "outlook.exe")
| where FileName in~ ("powershell.exe", "cmd.exe")
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, FileName, ProcessCommandLine
| order by Timestamp desc
```

It reads: look at process-creation events from the last week, keep those where the parent was Word, Excel or Outlook and the child was PowerShell or the command prompt, show six columns, newest first. If it returns nothing, your hypothesis held for the last week on every reporting machine. If it returns three rows, those are leads, not conclusions.

### Judging results with a baseline

A result is only interesting compared with what is normal. Suppose a query for encoded PowerShell returns 400 rows. That might mean a widespread attack, or it might mean a software deployment tool that always runs encoded commands. To tell, count. This query shows how many different machines and how many runs each account has:

```kusto
DeviceProcessEvents
| where Timestamp > ago(7d)
| where FileName =~ "powershell.exe" and ProcessCommandLine has "-enc"
| summarize Machines = dcount(DeviceName), Runs = count() by AccountName
| order by Machines desc
```

If one service account runs it on 300 machines every night, that is almost certainly the deployment tool, and you can exclude that account from future hunts. If a single user account ran it on one machine, once, at 02:00, that is the one to open. The rarest results often matter most, but the context decides: who the user is, what the machine is for, and whether someone was doing planned work.

When a result looks real, **pivot**: take the device name and time from it and query another table. For instance, look in `DeviceNetworkEvents` for connections from that device in the following five minutes. Each answer gives you the next question, and you follow the chain until you understand what happened.

### Limits and good habits

Advanced hunting only reads. A query cannot change any machine, so it is safe to explore. It does only cover what was recorded: a machine whose sensor is Inactive is silent, so "no results" can mean "nothing happened" or "nothing was watching". Check that before you report that the company is clear. Save queries that worked, and when one reliably finds real activity, turn it into a custom detection so it runs for you (lesson 4). Share the good ones with the team as well, because a hunt that only one analyst remembers is lost when that person is on leave.

### In practice

Start with a hypothesis in plain words, write it as a query, run it over seven days, and look at how many machines are involved before you read single rows. If the result is huge, narrow it with another `where`, such as excluding the deployment account you identified. If it is empty, check `DeviceInfo` to see that the machines you care about were reporting in that period. Record the query, the date and what you decided, so that the next person does not repeat the work.

### Common mistakes

- Searching without a time filter and waiting minutes for a slow query.
- Using `==` for file names when case differs; use `=~` or `in~`.
- Calling a rare result malicious without context. Check the user, the machine's role and whether a change was planned.
- Forgetting that a query only covers machines that are reporting. No result can mean no sensor.

### Key ideas

- Advanced hunting searches stored telemetry from every onboarded device, using KQL over tables such as `DeviceProcessEvents` and `DeviceNetworkEvents`.
- A query starts with a table and pipes rows through `where`, `project`, `summarize` and `order by`.
- Filter by time first; Defender keeps hunting data for 30 days.
- Start from a hypothesis, compare with a baseline, and pivot from a finding to the next table.
- Queries are read-only, and an empty result is only as strong as the sensor coverage behind it.

### Key terms

- **Advanced hunting**: searching raw EDR telemetry across the whole fleet with a query language.
- **KQL**: Kusto Query Language, used by Microsoft Defender and Microsoft Sentinel.
- **Hypothesis**: a testable statement about attacker behaviour that guides a hunt.
- **Baseline**: what normal looks like, used to judge whether a result is unusual.
- **Pivot**: using one finding, such as a host or hash, to start the next query.

## Lesson 3: Live response: collecting artefacts remotely

An alert shows that the file server FS02 in Northwind Traders is running a program called `svc_update.exe` from a user's temporary folder, and it is making connections to an unknown address. Telemetry tells you something about it, but you want the file itself, the list of running processes and the open connections, before the attacker finishes or cleans up. The server is in another building. **Live response** is the EDR feature that lets you open a remote command session on the machine through the console. In this lesson you will learn what it can do, in what order to collect, and how to use it without damaging the evidence or creating a new risk.

### What live response is and who may use it

Live response gives an analyst a command-line session to an endpoint through the EDR service. The analyst does not log on to the machine, and the user does not need to be present. In Microsoft Defender for Endpoint an administrator must switch the feature on first, and it is limited to roles with the right permission. It has a basic level, whose commands list and inspect things (and download a file with `getfile`), and an advanced level that adds actions such as running scripts from the library, putting files on the device and remediating items. The device must be online and able to reach the Defender cloud service, directly or through a proxy.

The session is not a normal Windows shell. It has its own set of commands. In Defender the ones you will use most are `processes` and `connections` to list what is running and what is connected, `fileinfo` to see details of a file, `findfile` to look for a file by name, `getfile` to download a file, and, at the advanced level, `run` to execute a script that has been uploaded to a shared library. Check the current command list in the documentation, since vendors add and change commands.

### Collecting in the order of volatility

Evidence does not last equally long. A running process and its network connections vanish the moment the machine reboots or the process ends. A file on disk survives a reboot. Logs may roll over in days. The **order of volatility** is the rule of collecting the most fleeting things first. For FS02, that means listing processes and connections before you download the file, because if the attacker's program exits, its connection details are gone for good.

Think about **isolation** too. Isolating a host cuts its network access so malware cannot spread or send data out, but the sensor keeps its link to the EDR service, so live response still works. If the server may be spreading malware, isolate first, and then collect. If it is a production server whose isolation would stop the business, ask the incident lead, because the harm of isolating is real. Isolation is a decision for the people who own the risk, not only for the analyst.

### A careful sequence

Work through the machine in a deliberate order, and write down each step as you do it. The order below puts the decision about isolation first because it changes what the attacker can do next, then collects the fleeting evidence, then the files, and ends with the paperwork that makes the evidence usable. If you are unsure of a step, stop and ask the incident lead rather than improvise on a live server. Notice that most steps only read information; the two that change something, isolation and the file download, are the ones that need a recorded reason.

1. Decide whether to isolate FS02, with the incident lead.
2. Open a live response session and list the running processes. Note the suspect process's name, ID, path and parent.
3. List the network connections and note which process owns the connection to the unknown address.
4. Look at the file: its size, creation time and path. Take its hash so you can later show that the file you analysed is the file you collected.
5. Download the file with `getfile`, and collect the logs relevant to the time window.
6. Write a note: the time, who you are, which commands you ran and which files you took.
7. Release isolation only when the incident lead agrees.

### Your actions are part of the evidence

Everything done in a live response session is logged by the service, and your actions change the machine: a script writes to disk, a process starts. In an investigation you will later need to separate what the attacker did from what responders did, and a clear record is the only way. Do not browse around "to see what is there". Take defined steps, keep the notes, and use approved tools.

This is also why you use **approved scripts** rather than typing improvised commands. A script that the security team has reviewed and uploaded to the library does the same thing every time, and it has been checked for side effects. You can see the library, run a script from it with `run`, and see the output. Only a few trusted responders should be able to upload to it, because anyone who can upload a script and run it can run code on every endpoint.

### Collect what you need, protect what you collect

Collected files may contain personal or confidential data, and a downloaded malware sample is itself dangerous. Collect what the investigation needs, not everything. Store samples in a restricted evidence location with access limited to the responders. Record who collected each item and when, which is the start of a **chain of custody**: a documented history of who held the evidence. If the case could end up in legal or HR proceedings, that record is what makes the evidence trustworthy.

Live response is a quick, targeted way to gather evidence, not full forensics. If the incident is serious you will need a proper disk or memory image taken to a forensic procedure, covered in the digital forensics module later in this path. Live response tells you enough to decide the next step.

### In practice

A read-only check of the same facts on a Windows host looks like this in PowerShell, which you could package as an approved script:

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, Path
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, RemotePort, OwningProcess
Get-FileHash C:\Users\jsmith\AppData\Local\Temp\svc_update.exe -Algorithm SHA256
```

The first lists the ten processes that have used the most processor time, with the path of each program, which reveals one running from a temp folder. The second lists established connections and the process ID that owns each one, so you can match a suspicious address to a program. The third computes the SHA-256 hash of the file, a fingerprint you can look up and record. None of the three changes anything on the machine. Keep a library of reviewed scripts like these, with a note of what each does.

### Common mistakes

- Running destructive commands such as deleting files before the evidence is saved.
- Collecting everything "just in case" and mixing personal data into the evidence store.
- Forgetting to write down what was done, so later nobody can tell attacker actions from responder actions.
- Letting many people use live response, which gives an attacker with one stolen account a remote shell on every machine.

### Key ideas

- Live response opens a remote command session to an endpoint through the EDR console, with its own commands and role-based access.
- Collect the fleeting evidence first: processes and connections, then files, then logs.
- Isolation stops spread but keeps the EDR link, so live response still works; it is a decision with business impact.
- Every action is logged and changes the machine, so use approved scripts and keep notes.
- Store what you collect securely and record a chain of custody; for serious incidents follow the full forensic procedure.

### Key terms

- **Live response**: a remote command session on an endpoint through the EDR console.
- **Order of volatility**: collecting the evidence that disappears fastest first.
- **Isolation**: cutting the host's network access while keeping its link to the EDR service.
- **Chain of custody**: a record of who held and handled evidence and when.
- **Hash**: a fixed-length fingerprint of a file's contents, used to show it has not changed.

## Lesson 4: Writing custom detections and exclusions safely

The built-in detections of an EDR product know about common attacks, but they know nothing about your company. They will not know that nobody at Northwind Traders should ever run a remote administration tool on a payroll server, and they will flag the backup agent every night. Two tools fix this: **custom detections**, which raise alerts for things specific to you, and **exclusions**, which quiet things that are harmless. Both change what the tool sees, so a careless one makes you less safe. In this lesson you will learn how to write each one safely.

### From a hunting query to a custom detection

A **custom detection rule** is a saved advanced hunting query that the service runs on a schedule. In Microsoft Defender the frequency can range from continuous to every 24 hours. When the query returns rows, the rule creates an alert and can optionally take an action on the devices or files it finds. This is how a hunt that finds something worthwhile becomes protection that runs forever.

The path has stages. First write and test the query as an ordinary hunt. Run it over the full 30 days of data. If it returns thousands of rows, it would flood analysts with alerts, so tune it until the results are rare and meaningful. A good detection looks for behaviour rather than a name an attacker can change: "Office program starts PowerShell with an encoded command" survives a renamed file, while "file called `evil.exe` appears" does not.

Then the rule needs some details. The query must return the columns the service uses to identify the affected device and event. For Defender these include `Timestamp`, `ReportId` and a device identifier such as `DeviceId`, and the documentation lists the exact requirements, so check them before you save. You also give the rule a name, severity, and a description with a short instruction on what the analyst should check first. That last step is easy to skip and valuable at 3 a.m.

### Alert first, automate later

A rule can be set to act on the devices it finds, for example by isolating a device, collecting an investigation package or quarantining a file. This is powerful and risky in equal measure. Suppose a new rule has a flaw and matches your domain controllers. With auto-isolation on, it cuts every domain controller off the network and the company cannot sign in. So begin with alert-only. Watch the rule for a few weeks and read what it finds. Only when it has run cleanly should you add an automatic action, and even then, limit it to cases where speed matters more than the cost of a mistake.

### What exclusions are, and why they are dangerous

An **exclusion** tells the antivirus component not to scan a path, a file type or a process. They exist because scanning has a cost and some software is incompatible with it. Database servers can slow badly if every database file is scanned, and some vendors tell you to exclude their folders.

The danger is that an exclusion is a place where malware is never examined. If you exclude `C:\Temp`, an attacker who can write a file there has found a safe hiding place, and they will look for exactly those folders. Attackers who gain administrator rights may look for the exclusion list to find where to put their tools. So treat every exclusion as a deliberate hole in your defence.

Make exclusions **narrow**: a specific file or process rather than a drive or `C:\Users`. If a backup agent slows scanning of its working folder, exclude that one documented folder rather than the whole data drive. Prefer a process exclusion for a known program over a path exclusion where the product supports it. Use the exclusion lists that vendors publish for their products and roles, instead of inventing broad ones from guesswork.

Every exclusion needs an owner, a reason, a ticket and a review date. Without these, an exclusion outlives the software it was made for, and nobody dares remove it. Keep them in a register or in version control so changes are visible and reviewed, and so that a new exclusion on a machine that is not in the register stands out.

### Suppression and allow rules

Most EDR products also let you suppress alerts or add allow rules for a known-good tool, such as a vulnerability scanner that looks like an attacker. The same discipline applies. Scope the rule to the specific machine, the specific account and the specific behaviour, so it cannot be abused, and remove it when the reason goes away. A broad suppression such as "ignore everything from this account" is an exclusion by another name. **Tuning** means adjusting rules so that they cut false alarms without losing real ones, and it is a continuing job rather than a task you finish.

### In practice

To turn a hunt into a detection, take the tested query, add the identifying columns, set the schedule and severity, and write what the analyst should do first. Then, to review exclusions on a Windows machine, ask Defender what is excluded and compare the lists with your register:

```powershell
$p = Get-MpPreference
$p.ExclusionPath
$p.ExclusionProcess
$p.ExclusionExtension
```

`Get-MpPreference` returns Defender Antivirus's current settings as an object. The three properties print the excluded paths, processes and file extensions. Anything in the output that is not in your register needs an explanation. Note that tamper protection and central management may change who can edit these lists. When a broad one turns up, replace it with a narrow one. If a backup agent has the entire `D:\` drive excluded, change it to the vendor's documented folder and record the ticket number.

### Common mistakes

- Excluding a whole drive or a folder such as `C:\Temp` because a scan was slow.
- Adding an exclusion without recording why, who asked and when to review it.
- Enabling auto-isolation on a new, untested rule.
- Writing a detection that matches a file name an attacker can easily change, instead of the behaviour.

### Key ideas

- A custom detection is a scheduled hunting query that raises alerts, and it should be tested as a hunt and tuned before it is switched on.
- Detect behaviour, not names an attacker can change.
- Start rules as alert-only and add automatic actions only after a clean run.
- An exclusion is a place where nothing is scanned, so keep it narrow, justified, owned and reviewed.
- Suppression and allow rules need the same scoping and an end date.

### Key terms

- **Custom detection**: a scheduled query that raises an alert and can trigger response actions.
- **Exclusion**: a path, process or file type the scanner skips.
- **Suppression**: hiding or lowering alerts that match a condition.
- **Tuning**: adjusting a detection to cut false positives without losing true ones.
- **False positive**: an alert about activity that is actually harmless.

## Lesson 5: Measuring and fixing sensor coverage gaps

Northwind Traders reports that its EDR "covers everything". Then an attacker spends three weeks inside an old file server that nobody remembered, and the EDR never showed a thing, because that server never had a sensor. A tool that covers 90 per cent of machines leaves 10 per cent where an attacker can work unseen, and attackers prefer exactly those machines. This lesson shows how to measure **coverage** instead of assuming it, how to find the gaps, and how to fix them so they stay fixed.

### What coverage means and why you need an independent list

**Coverage** is the share of your real machines that have a healthy sensor reporting recently. The word "real" matters. If you count only the machines the EDR console already lists, you will always get 100 per cent, because a machine the console has never seen cannot appear in it. To find the missing ones you need a second, independent list of what machines exist. Good sources are Active Directory computer accounts, your cloud provider's list of virtual machines, your asset inventory, and the results from your vulnerability scanner. Compare each with the EDR device list. A name that is in one and not the other is a gap or a mistake in your records, and either is worth knowing.

### Where gaps come from

Gaps have a handful of common causes, and recognising them tells you the fix:

| Cause | What it looks like | Usual fix |
| --- | --- | --- |
| Never onboarded | In inventory, absent from the console | Onboard it, and fix the build process |
| Unsupported operating system | Old system that the sensor cannot run on | Compensate with network controls |
| Sensor removed or disabled | Listed in console, state not Active | Re-enable, and check tamper protection |
| Offline or retired | No data because the machine is gone | Remove it from inventory |
| Blocked network path | Installed, but no data reaches the service | Allow the vendor's addresses |

A machine can also be covered in name only. A device may report, yet be **impaired**, or run an old sensor or platform version that lacks recent protections. So track the sensor version and the age of the platform and signatures as well as the reporting state. Read the table as a diagnostic: the symptom in the middle column tells you which cause to suspect, and the right-hand column is the fix to try first. Several causes can apply to one machine, for instance a server that was onboarded years ago and has since been moved behind a new proxy.

### Measuring it in the console

In Defender, the `DeviceInfo` table has one record per device, recorded regularly, with columns including `OnboardingStatus` and `SensorHealthState`. This query keeps the latest record for each device and lists those whose sensor is not Active:

```kusto
DeviceInfo
| where Timestamp > ago(7d)
| summarize arg_max(Timestamp, *) by DeviceId
| project DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp
| where SensorHealthState != "Active"
```

Read it step by step. It looks at a week of device records. `summarize arg_max(Timestamp, *) by DeviceId` keeps only the newest row for each device, so a machine does not appear once for every record. `project` chooses the useful columns, and the final `where` keeps the machines that are Inactive or impaired. The result is a list of devices the console knows about but cannot properly see. `OnboardingStatus` also reveals devices Defender discovered on the network that are not yet onboarded, such as "Can be onboarded".

### Comparing against the independent list

Now find the machines the console does not know at all. Export server accounts from Active Directory:

```powershell
Get-ADComputer -Filter {OperatingSystem -like "*Server*"} -Properties OperatingSystem,LastLogonDate |
  Select-Object Name, OperatingSystem, LastLogonDate
```

`Get-ADComputer` queries the directory. The filter keeps accounts whose operating system contains "Server", `-Properties` asks for two extra attributes, and the final line chooses columns. `LastLogonDate` is useful: a server that last signed in 18 months ago is probably retired and should be removed from the directory, not onboarded. Compare the names with the console list in a spreadsheet or a script. Every server in the first and not the second gets a decision.

### Deciding what to do about each gap

Rank gaps by risk. A domain controller, a server holding sensitive data, and an internet-facing server come before a spare laptop. For each machine choose one of three actions: onboard it, retire it, or record an exception. Machines that truly cannot run a sensor, such as an old industrial controller or an appliance, need other controls: network monitoring, strict segmentation so they cannot reach important systems, and extra logging. Write down the accepted risk with an owner and a review date. An exception without an owner is only a hole nobody is watching.

### Making it stay fixed

If you fix the gaps once and change nothing else, new gaps appear next month, because new machines keep being built without a sensor. Fix the process: put onboarding into the build image or the deployment pipeline, so a machine is covered from the day it exists. Track the **time to coverage**, the days between a machine being created and its sensor reporting, and aim to drive it to zero. Then report coverage to management as a number over time, such as 94 per cent last month and 98 per cent this month, together with the list of exceptions and their owners. A trend shows whether the programme is improving; a single figure does not.

### In practice

Run the `DeviceInfo` query weekly and send the list of non-Active devices to the team that owns them. Run the directory comparison monthly. Keep each month's coverage figure, and for every gap fixed note whether the cause was process, network or machine. If the same cause keeps appearing, fix the cause rather than the machines.

### Common mistakes

- Measuring coverage against the EDR's own device list, which cannot show machines it has never seen.
- Counting a machine as covered when its sensor has not reported for weeks.
- Fixing the gap once but not changing the build process, so new gaps appear every month.
- Leaving exceptions with no owner or review date.

### Key ideas

- Coverage is the share of real machines with a healthy, reporting sensor, measured against an independent list such as Active Directory or the asset inventory.
- Gaps come from machines never onboarded, unsupported systems, disabled sensors, retired machines and blocked network paths.
- The `DeviceInfo` table shows onboarding status and sensor health for each device.
- Rank gaps by risk, then onboard, retire or record an owned exception.
- Put onboarding into the build process and report coverage as a trend.

### Key terms

- **Coverage**: the share of real machines with a healthy, reporting sensor.
- **Blind spot**: a machine or segment where activity is not recorded.
- **Sensor health state**: the console's status for whether a device is reporting normally.
- **Accepted risk**: a recorded, owned decision to live with a known gap.
- **Time to coverage**: how long a new machine takes to get a reporting sensor.
