# Module 15: EDR Operations and Response at Scale

Module 14 showed what EDR is and how to read one alert. This module is about running EDR across a whole organisation: how the sensor, the cloud service and the console fit together, how to search telemetry from every machine at once, how to collect evidence from a suspect host without walking to it, how to write detections and exclusions without blinding yourself, and how to find the machines that have no working sensor. Examples use Microsoft Defender for Endpoint because its tables and commands are well documented; CrowdStrike Falcon and SentinelOne have the same ideas under different names. Run live response and hunting queries only on systems you own or are authorised to manage.

## Lesson 1: EDR architecture: sensors, cloud analytics and tamper protection

An EDR product is three parts working together: a sensor on every endpoint, a cloud service that stores and analyses what the sensors send, and a console where analysts search, triage and respond. Knowing which part does what tells you where a failure is when something goes quiet.

### Key ideas
- The **sensor** (agent) runs on the endpoint with high privilege. It records process starts, command lines, network connections, file, registry and logon events, and it can run response actions such as isolating the host.
- Telemetry is sent to the **cloud service**, where **analytics** (behaviour rules, machine learning, threat intelligence) turn raw events into alerts. This is why a host that cannot reach the service still records locally but alerts and searches lag until it reconnects.
- **Onboarding** is how a machine joins the service. It is done with a package or a management tool such as Intune, Group Policy or a configuration manager. A machine that was never onboarded is invisible to the console.
- Sensors have a **health state**. Typical states are active, inactive (no recent data), and impaired communications. An inactive sensor on a server is a blind spot, not a quiet server.
- **Tamper protection** stops attackers, and administrators by accident, from turning off security features, changing settings through the registry or PowerShell, or removing the sensor. In Microsoft Defender it protects settings such as real-time protection and cloud protection, and it is managed centrally.
- Attackers who gain administrator rights often try to disable security tools first. Detecting that attempt is itself a high-value alert.
- The console is powerful: whoever can isolate hosts or run commands on all endpoints can do great damage. Use role-based access, separate roles for viewing and responding, and multi-factor authentication.

### In practice
- Check the local state of Defender, including tamper protection, on a Windows machine you manage:

```powershell
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected
```

- Draw the data path for one event: process starts on the laptop, the sensor records it, it travels over HTTPS to the cloud service, analytics evaluate it, and the console shows an alert or lets you query it. Mark where a firewall or proxy could break the path.
- In the console, open the device inventory and sort by last seen. List devices with no data in seven days and ask for each one whether it is switched off, retired or broken.
- Review who holds the response role. Remove it from anyone who only needs to read alerts.

### Common mistakes
- Treating "sensor installed" as "sensor healthy". Installed but not reporting protects nothing.
- Leaving tamper protection off because it got in the way of an installer, then forgetting it.
- Blocking the sensor's cloud endpoints at a proxy or firewall, so servers behind it quietly stop reporting.
- Giving every analyst the right to isolate hosts and run live response.

### Key terms
- **Sensor**: the agent on an endpoint that records activity and carries out response actions.
- **Onboarding**: enrolling a machine so its sensor reports to the EDR service.
- **Tamper protection**: a control that blocks changes to security settings and removal of the sensor.
- **Sensor health**: whether a device is recently reporting telemetry to the service.

## Lesson 2: Querying fleet telemetry with advanced hunting

Advanced hunting lets you ask a question of the telemetry from every onboarded machine, including activity from days ago. In Microsoft Defender it uses Kusto Query Language (KQL) over tables of events.

### Key ideas
- Data lives in **tables**. Commonly used ones are `DeviceProcessEvents` (process creation), `DeviceNetworkEvents` (connections), `DeviceFileEvents`, `DeviceRegistryEvents`, `DeviceLogonEvents` and `DeviceInfo` (one record per device with its OS and onboarding details). Check the schema in the console, because columns differ between tables.
- A query starts with a table and passes rows through operators joined by `|`. The main ones are `where` (filter), `project` (choose columns), `summarize` (group and count), `join` and `order by`.
- **Filter by time first.** Use `where Timestamp > ago(7d)` early so the query reads less data and runs faster. Standard hunting data is kept for 30 days in Defender.
- A hunt starts from a **hypothesis**, for example "Office applications should not start PowerShell on this network". The query tests it; the result either supports it or does not.
- **Baseline before you judge.** Counting how often something happens across all machines shows the normal level. A rare result is more interesting than a common one.
- A good query can be saved and reused, and one that finds real activity can become a **custom detection** (Lesson 4).
- Queries read telemetry only. They do not change any machine.

### In practice
- Find Office applications that started PowerShell in the last seven days:

```kusto
DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessFileName in~ ("winword.exe", "excel.exe", "outlook.exe")
| where FileName in~ ("powershell.exe", "cmd.exe")
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, FileName, ProcessCommandLine
| order by Timestamp desc
```

- Count how many machines show a behaviour, to see whether it is normal:

```kusto
DeviceProcessEvents
| where Timestamp > ago(7d)
| where FileName =~ "powershell.exe" and ProcessCommandLine has "-enc"
| summarize Machines = dcount(DeviceName), Runs = count() by AccountName
| order by Machines desc
```

- If a result looks suspicious, pivot: take the device name and time, then query `DeviceNetworkEvents` for the same device in the minutes after.

### Common mistakes
- Searching without a time filter and waiting minutes for a slow query.
- Using `==` for file names when case differs; use `=~` or `in~` for case-insensitive matches.
- Calling a rare result malicious without context. Check the user, the machine's role and whether a change was planned.
- Forgetting that a query only covers machines that are reporting. No result can mean no sensor.

### Key terms
- **Advanced hunting**: searching raw EDR telemetry across the whole fleet with a query language.
- **KQL**: Kusto Query Language, used by Microsoft Defender and Microsoft Sentinel.
- **Hypothesis**: a testable statement about attacker behaviour that guides a hunt.
- **Pivot**: using one finding, such as a host or hash, to start the next query.

## Lesson 3: Live response: collecting artefacts remotely

When an alert looks real, you need evidence from the machine before it changes. Live response opens a remote session on the endpoint through the EDR service, so you can inspect and collect without logging on to the host or moving the user.

### Key ideas
- **Live response** gives a command-line session to a device through the console. In Microsoft Defender it is limited to certain roles and must be turned on by an administrator, and some commands need higher permission levels.
- Typical actions are listing running processes, listing and reading files, collecting a file for download, checking connections and running a script from a library the security team has uploaded.
- **Follow the order of volatility.** Running processes and connections disappear when a host is rebooted or isolated and then changed, so capture those before disk files. Isolating a host cuts it off from the network but keeps the EDR connection, so live response still works.
- Everything you do through live response is **logged**, and your actions change the machine. Use it as a controlled, documented step, and do not poke around.
- Collect only what the investigation needs. Files may contain personal or confidential data, so store them in a restricted evidence location and record who collected what and when.
- Use **approved scripts** from the library, not typed one-off commands, so the same steps run the same way every time and are reviewed in advance.
- Live response is not full forensics. For a disk or memory image of a serious incident, follow your forensic procedure (Module 69).

### In practice
- A suspect server shows an unknown process. A careful order:
  1. Isolate the host if it may be spreading or exfiltrating data.
  2. Open live response and list running processes and network connections. Note the suspect process's path and parent.
  3. Collect the suspect file for analysis, record its hash, and collect relevant logs.
  4. Write a note: time, analyst, commands run and files taken.
  5. Release isolation only when the incident lead agrees.
- A simple read-only check you might run on a Windows host through the session:

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, Path
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, RemotePort, OwningProcess
```

- Keep a library of reviewed collection scripts and let only a few responders upload to it.

### Common mistakes
- Running destructive commands such as deleting files before the evidence is saved.
- Collecting everything "just in case" and mixing personal data into the evidence store.
- Forgetting to write down what was done, so later nobody can tell attacker actions from responder actions.
- Letting many people use live response, which gives an attacker with one stolen account a remote shell on every machine.

### Key terms
- **Live response**: a remote command session on an endpoint through the EDR console.
- **Order of volatility**: collecting the evidence that disappears fastest first.
- **Isolation**: cutting the host's network access while keeping its link to the EDR service.
- **Chain of custody**: a record of who held and handled evidence and when.

## Lesson 4: Writing custom detections and exclusions safely

Built-in detections will not know your environment. Custom detections catch what is specific to you, and exclusions stop noise. Both change what the tool sees, so both need care.

### Key ideas
- A **custom detection rule** is a saved query that runs on a schedule, in Microsoft Defender at intervals from continuously to every 24 hours. When it returns rows it creates an alert and can take response actions on the matching devices or files.
- A rule's query must return the columns the rule needs to identify the device and event, such as `DeviceId` and `Timestamp`. Check the documentation for the exact requirements.
- **Test as a hunt first.** Run the query over the last 30 days. If it returns thousands of rows, tune it before turning it into an alert.
- **Start with alert only.** Add automatic actions such as isolating a device only after the rule has run cleanly for a while. A wrong automatic isolation of a server is an outage.
- An **exclusion** tells the antivirus component not to scan a path, file type or process. It is also a place for malware to hide. Anything under an excluded path is not scanned, so an attacker who can write there is not stopped by the scanner.
- Exclusions should be **narrow**: a specific file or process, not a whole drive or `C:\Users`. Each one needs an owner, a reason, a ticket and a review date.
- Vendors publish exclusions for their own products. Use those lists for the right product and role instead of inventing broad ones.
- Alert **suppression** and **allow rules** are similar: keep them as specific as the evidence allows, and remove them when the reason ends.

### In practice
- Turn a hunt into a detection: take a tested query, add the identifying columns, set a schedule, set severity, and write a short description with what the analyst should check first.
- Review current Defender antivirus exclusions on a machine and compare them with your approved list:

```powershell
$p = Get-MpPreference
$p.ExclusionPath
$p.ExclusionProcess
$p.ExclusionExtension
```

- Replace a broad exclusion with a narrow one. For example, instead of excluding a whole data drive for a backup agent, exclude only the vendor's documented folder, and record the ticket number.
- Keep exclusions in version control or a register so changes are visible and reviewed.

### Common mistakes
- Excluding a whole drive or folder such as `C:\Temp` because a scan was slow.
- Adding an exclusion without recording why, who asked and when to review it.
- Enabling auto-isolation on a new, untested rule.
- Writing a detection that matches a file name an attacker can easily change, instead of the behaviour.

### Key terms
- **Custom detection**: a scheduled query that raises an alert and can trigger response actions.
- **Exclusion**: a path, process or file type the scanner skips.
- **Suppression**: hiding or lowering alerts that match a condition.
- **Tuning**: adjusting a detection to cut false positives without losing true ones.

## Lesson 5: Measuring and fixing sensor coverage gaps

A tool that covers 90 per cent of machines leaves 10 per cent where an attacker can work unseen, and attackers prefer those machines. Coverage is something you measure and report, not assume.

### Key ideas
- **Coverage** is the share of your real machines that have a healthy, reporting sensor. To measure it you need an independent list of machines, such as Active Directory, your cloud accounts, your asset inventory or your vulnerability scanner, to compare with the EDR device list.
- Gaps have common causes: machines never onboarded, an unsupported operating system, a sensor that was removed or disabled, a machine that is offline or retired, and a network path that blocks the cloud service.
- Rank gaps by risk. Servers, domain controllers and machines holding sensitive data come before a spare laptop.
- Track the **time to coverage**: how long a new machine takes from build to a reporting sensor. Add EDR onboarding to the build image or the deployment process so it is automatic.
- Sensors that report but are **impaired** or out of date also leave gaps. Track sensor version and signature or platform age.
- Decide what to do with machines that cannot run a sensor, such as old systems or appliances. Use network monitoring, isolation on the network and extra logging instead, and record the accepted risk with an owner.
- Report coverage as a number over time to management, with the list of exceptions.

### In practice
- Compare inventory with the EDR list. In KQL, find devices reported in the last seven days and look at their onboarding and health details through the `DeviceInfo` table:

```kusto
DeviceInfo
| where Timestamp > ago(7d)
| summarize arg_max(Timestamp, *) by DeviceId
| project DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp
| where SensorHealthState != "Active"
```

- Export the Active Directory computer list and compare names with the console:

```powershell
Get-ADComputer -Filter {OperatingSystem -like "*Server*"} -Properties OperatingSystem,LastLogonDate |
  Select-Object Name, OperatingSystem, LastLogonDate
```

- For each missing server, decide: onboard it, retire it, or record an exception. Re-measure after the fix and keep the before and after numbers.

### Common mistakes
- Measuring coverage against the EDR's own device list, which cannot show machines it has never seen.
- Counting a machine as covered when its sensor has not reported for weeks.
- Fixing the gap once but not changing the build process, so new gaps appear every month.
- Leaving exceptions with no owner or review date.

### Key terms
- **Coverage**: the share of real machines with a healthy, reporting sensor.
- **Blind spot**: a machine or segment where activity is not recorded.
- **Sensor health state**: the console's status for whether a device is reporting normally.
- **Accepted risk**: a recorded, owned decision to live with a known gap.
