# Module 85: Centralized Logging

Every Windows server keeps its own event logs, and those logs are only useful if someone opens them. When a server is rebuilt, hacked or simply fills its log and overwrites old entries, the evidence goes with it. Centralized logging copies events off each machine to a place that is searched, protected and kept for a defined time. This module covers Windows Event Forwarding, Sysmon for richer endpoint events, sending logs to a SIEM such as Splunk, searching the collected data and deciding how long to keep it. One example company runs through all five lessons: Contoso, with a domain called `corp.example.com`, about forty servers and a small IT team that has just been asked to answer, within minutes, "what happened on that server last Tuesday?"

## Lesson 1: Windows Event Forwarding

Imagine you are the administrator at Contoso. A file server named FS02 starts behaving oddly, and you want to know who signed in to it during the night. You connect to FS02 and open Event Viewer. The Security log there has been running for months on a busy machine, and it only reaches back two days, because Windows overwrites its oldest entries when a log is full. Worse, if an intruder had gained administrator rights on FS02, clearing that log would take one command. Anything that exists only on the machine you are investigating is evidence you cannot fully trust. This lesson teaches the built-in fix: Windows Event Forwarding, which copies chosen events from many computers to one server, so the record survives and you can read it in one place. When you finish, you will be able to explain how forwarding works, choose between the two subscription types and set up a basic collector.

### How forwarding moves events

Windows Event Forwarding, usually shortened to WEF, is a feature of Windows itself, so it costs no extra licence. It uses two roles. A **source computer** is any machine whose events you want, such as FS02. A **collector** is the server that receives them. At Contoso, one server called `wec01` plays the collector. On the collector, a service named **Windows Event Collector** (`wecsvc`) accepts the incoming events and writes them into an event log of its own.

The instructions that say what to collect are stored in a **subscription**. A subscription answers three questions: which computers to listen to, which events to select, and how quickly to deliver them. A collector can hold many subscriptions, for example one for sign-in events and another for events about services being installed.

Events travel over **WinRM**, Windows Remote Management, the same remote-management service used by PowerShell remoting. WinRM listens on TCP port 5985 for HTTP and 5986 for HTTPS. Inside an Active Directory domain, the two machines prove who they are to each other with Kerberos, and the connection is encrypted with Kerberos by default (NTLM is the fallback, and Group Policy can force Kerberos only) even when the port is the plain HTTP one. That means the usual worry, that "HTTP" means readable on the wire, does not apply in a domain. HTTPS with certificates is for machines that cannot use Kerberos, such as ones outside the domain.

Follow the diagram below from left to right. Events begin in each source computer's own log, flow into the collector, and from there continue to a search system. That last hop is the subject of lesson 3.

{{visual:event-collector-to-siem}}

On the collector, forwarded events land by default in a log called **Forwarded Events**. Each event keeps the name of the computer that produced it, so one log can hold events from forty servers and you can still tell them apart.

### Two ways to build a subscription

There are two kinds of subscription, and the difference is who starts the conversation.

In a **collector-initiated** subscription, you give the collector a list of computers by name, and the collector connects to each one and asks for its events. This suits a short, fixed list: three domain controllers, say. Every machine on the list has to be named and reachable, and the collector must be allowed to read each machine's logs.

In a **source-initiated** subscription, you do not list the machines at all. Instead you tell each source, using Group Policy, where the collector is, and the sources contact the collector themselves. A new server that joins the domain and picks up the policy starts forwarding with no change on the collector. For forty servers, and for any estate that keeps growing, this is the usual choice, and it is the one Microsoft's own guidance for intrusion detection builds on. In that guidance, every device receives a baseline subscription, and a second, more detailed subscription applies only to machines you are watching closely.

Notice what Group Policy supplies for source-initiated forwarding: the address of the collector. It sits in Computer Configuration, Administrative Templates, Windows Components, Event Forwarding, in a setting called "Configure target Subscription Manager". The value names the collector and a refresh interval in seconds, for example `Server=http://wec01.corp.example.com:5985/wsman/SubscriptionManager/WEC,Refresh=60`. Each source asks the collector for the subscriptions that apply to it every 60 seconds.

### Choosing what to forward

A subscription selects events with an XML **query**, the same kind of filter Event Viewer builds when you choose "Filter Current Log". The query names a log, such as Security, and the event IDs you want. Contoso's first subscription might select Security events 4624 (successful sign-in), 4625 (failed sign-in) and 4740 (account locked out) from every server.

Be selective. Forwarding everything from every machine produces a flood that fills the collector's disk and that nobody can read. Start from the questions you will need to answer, choose the events that answer them, and widen the query later. By default a subscription forwards only events written after the source received it, unless you turn on the "read existing events" option. Remember also that WEF is passive. It only reads events that a machine already writes. It cannot turn on an audit policy, enlarge a log or enable a disabled log. If the Security log on FS02 is not recording failed sign-ins because the audit policy is off, no subscription will ever deliver them.

### Delivery and what can go wrong

A subscription also sets how quickly events move. **Normal** is the default: it favors reliable delivery and sends events in batches of five, or after a batch timeout of 15 minutes. **Minimize Latency** uses a timeout of 30 seconds, which is the right choice for alerts and critical events. **Minimize Bandwidth** uses a timeout of six hours and suits slow links. Pick the slowest option your use can tolerate.

Two limits are worth knowing now. While a source is offline or cannot reach the collector, the source's own log is the buffer, so a log that is too small drops events before they ever leave. And if events are lost that way, the collector gets no notice and shows no gap. Collection is dependable only as long as the sources keep sensible log sizes, which lesson 5 returns to.

### In practice

- Prepare the collector, then create a subscription from an XML file and check its health:

```powershell
wecutil qc /q
wecutil cs C:\WEF\auth-events.xml
wecutil gs "Authentication events"
wecutil gr "Authentication events"
```

`qc` (quick config) enables the Forwarded Events log if it is off, sets the collector service to delayed start and starts it. `cs` creates a subscription from your XML file. `gs` displays its settings, and `gr` shows its runtime status for each source: active, or an error you can read.

- On the sources, the Group Policy setting "Configure target Subscription Manager" holds the collector address shown above. The sources also need the WinRM service running.
- To forward the Security log, the source computer's **Network Service** account must be allowed to read it. Add that account to the local **Event Log Readers** group, usually through Group Policy, then restart or wait for the policy to refresh.
- When a source seems silent, read the forwarding plugin's Operational log on the source (Microsoft's documentation names it Eventlog-forwardingPlugin/Operational) and the event collector's Operational log on the collector. Both record errors for subscriptions.

### Common mistakes

- Forwarding every event from every machine, then running out of disk on the collector.
- Forgetting the Event Log Readers permission, so a subscription shows sources as active but no Security events arrive.
- Leaving a single collector with no backup. If it fails, collection stops, and so does visibility.
- Treating the Forwarded Events log as permanent storage. It is a normal event log with a size limit and overwrites old events.

### Key ideas
- WEF copies chosen events from source computers to a collector, so a record survives on a machine other than the one being investigated.
- A subscription describes which computers, which events and how fast. The Windows Event Collector service (`wecsvc`) runs it.
- Source-initiated subscriptions suit many computers, because Group Policy points them at the collector. Collector-initiated ones suit a short, fixed list.
- Events travel over WinRM, port 5985 (HTTP) or 5986 (HTTPS), encrypted with Kerberos inside a domain.
- Events land in the Forwarded Events log, which keeps each event's source computer name.
- An XML query selects the events. WEF cannot enable audit policies or logs, so the sources must already record what you want.
- Delivery options are Normal, Minimize Latency and Minimize Bandwidth.

### Key terms
- **Windows Event Forwarding (WEF)**: the built-in feature that copies events from source computers to a collector.
- **Collector**: the server that receives and stores forwarded events.
- **Subscription**: the definition of which events to collect and from whom.
- **Source-initiated**: a subscription type where the sources find the collector, usually through Group Policy.
- **Forwarded Events**: the default log on the collector that holds the received events.

## Lesson 2: Sysmon

Contoso now collects Windows' standard logs in one place, and the next question arrives straight away. A server was running a suspicious program. The Security log can say that user `svc-backup` signed in, and the System log can say a service started. Neither says what program ran, what command line it was given, or which address it contacted. The standard logs record that things happened to the system. They say little about what ran inside it. Sysmon closes that gap. By the end of this lesson you will know what Sysmon records, why a configuration file is essential, and how to install it, read it and keep its volume under control.

### What Sysmon is and what it records

**Sysmon**, short for System Monitor, is a free tool from Microsoft's Sysinternals collection. It installs as a Windows service together with a kernel driver, so it runs from early in the boot process and keeps running across restarts. Its job is only to watch and write: for each kind of activity it observes, it writes an event to its own log, **Microsoft-Windows-Sysmon/Operational**, which lives under Applications and Services Logs in Event Viewer. Sysmon's timestamps are in UTC, which matters later when you line up events from different machines.

Each event type has a number. These are the ones you will meet most often:

| ID | What it records | Why it helps |
| --- | --- | --- |
| 1 | A process was created | Shows the program, its full command line, the program that started it and a hash of the file |
| 3 | A network connection | Links a program to a destination address and port |
| 7 | A DLL (a code library) was loaded | Shows which code a program pulled in |
| 11 | A file was created or overwritten | Catches programs dropped into startup or download folders |
| 13 | A registry value was set | Shows changes to autostart keys |
| 22 | A DNS name lookup | Shows which names a program tried to resolve |

Event 1 is the most valuable. Suppose Contoso's standard log shows only that `powershell.exe` started. Sysmon's event 1 adds the command line, for example a long encoded string, and the parent process, say `winword.exe`. A PowerShell window opened by Word is an entirely different story from one opened by an administrator. The event also holds a **hash** of the program file: a fixed-length fingerprint calculated from its contents. If the same hash shows up on a second server, you know the same file ran there, even if it was renamed.

Reading an event 1 takes practice, so work through one. Suppose Contoso's collector shows a process creation on FS02 with the image `C:\Users\jsmith\AppData\Local\Temp\update.exe`, started by `cmd.exe`, which was started by `outlook.exe`. Nothing about the program name is alarming, but the chain is: a mail client launched a command prompt that launched a program from a temporary folder. Sysmon gives you every link of that chain through the parent process fields, and the **ProcessGuid**, a unique identifier for that one process, lets you find everything else the same process did: the files it created, the addresses it connected to and the registry keys it changed. Windows reuses ordinary process numbers over time, which is why the GUID, not the number, is the reliable key for following one process.

### Why the configuration file matters

Out of the box, Sysmon logs process creation and a few other events, and a number of types, including network connections (3) and image loads (7), are off until a configuration turns them on. Its default hash algorithm is SHA1, which the configuration file can change. Switch everything on and a single busy server can write millions of events a day, most of them routine activity from Windows itself. That would fill disks, and, once forwarded, would overwhelm whatever receives them.

So Sysmon is driven by an **XML configuration file** with rules for each event type. A rule either includes events that match a condition or excludes them. A rule might say: log network connections only to ports 80 and 443, except those made by a particular browser. An exclusion beats an inclusion for the same event type, so you can say "log everything except this known noise". The file also chooses the hash algorithms (SHA256 is a sensible choice).

You rarely write the first version from nothing. Well-known community configurations, such as the SwiftOnSecurity `sysmon-config` project and Olaf Hartong's `sysmon-modular`, are widely used starting points. Treat them as a draft. Read the rules, install them on a test machine, look at the volume they produce and adjust them to your own software, because every environment has its own noise. Keep the file in version control, so every change is reviewed and you can tell which version of the rules was active when an event was written.

### What Sysmon does not do

Sysmon is a recorder. It does not analyze events, and Microsoft states that it does not attempt to hide itself from attackers. The service runs as a protected process, which blocks many interactions from user mode, but you should not count on a record that an intruder with full control of the machine could still try to interfere with. This is another reason to forward Sysmon events away from the machine, as lesson 1 described, because a copy on the collector survives even if the local service is stopped. The collector still holds everything written before the stop, and a sudden silence from one server is itself a clue.

Sysmon is mainly about recording, not defense. Some newer event types can block file operations, such as event 27 for blocking executable file creation. Even so, treat prevention as the work of other tools, such as AppLocker or an endpoint protection product. Think of Sysmon as the security camera and those tools as the lock.

### In practice

- Install Sysmon with a configuration on a test machine first. `-accepteula` accepts the license without a prompt, and `-i` installs the service and driver, optionally loading a configuration file:

```powershell
.\Sysmon64.exe -accepteula -i .\sysmonconfig.xml
```

- Update the configuration on a running install, or print the one that is active when no file is given:

```powershell
.\Sysmon64.exe -c .\sysmonconfig.xml
.\Sysmon64.exe -c
```

- Read the five most recent process creation events:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName = 'Microsoft-Windows-Sysmon/Operational'
    Id      = 1
} -MaxEvents 5 | Select-Object TimeCreated, Message
```

`-FilterHashtable` asks Windows to filter by log name and event ID before returning results, which is far faster than reading every event and filtering afterwards.

- Deploy to many servers with your software distribution tool or a Group Policy startup script. Then add the Sysmon log to your WEF subscription, so the events leave the machine.

### Common mistakes

- Installing Sysmon with no configuration or with an unfiltered one, then filling disks and a SIEM licence in a day.
- Never updating the configuration, so new noisy software buries useful events.
- Assuming Sysmon prevents attacks. It records them.
- Forgetting that the Sysmon log needs its own size limit and forwarding.

### Key ideas
- Standard logs say what happened to a system. Sysmon adds what ran: process, command line, parent, hash, connections and files.
- It is a service plus a driver, writes to the Microsoft-Windows-Sysmon/Operational log and starts early at boot.
- Event 1 is process creation, 3 a network connection, 7 an image load, 11 a file created, 13 a registry value set, 22 a DNS query.
- An XML configuration decides what is logged. Without filtering, the volume is far too large.
- Community configurations are starting points to test, never to deploy blindly.
- Sysmon records. It does not hide itself and it is not a replacement for prevention tools, so forward its events off the machine.

### Key terms
- **Sysmon**: a Sysinternals service and driver that logs detailed process, network and file activity.
- **Event ID 1**: the Sysmon process creation event.
- **Event ID 3**: the Sysmon network connection event.
- **Configuration file**: the XML that tells Sysmon which events to record and which to ignore.
- **Hash**: a fixed-length fingerprint of a file, recorded so the same file can be found on other machines.

## Lesson 3: Send logs to a SIEM

Contoso now has a collector full of Windows events. That solves safekeeping but not searching. The firewall, the VPN and the cloud services keep their own logs elsewhere, and an investigation usually needs several of them side by side. A **SIEM**, which stands for security information and event management, is the system built for that. It gathers logs from many sources, stores them, makes them searchable and can raise alerts. This lesson explains how data gets into a SIEM, using Splunk as the worked example, and how to decide what to send. You will be able to describe the path an event takes and set up a basic forwarder.

### The three stages of a SIEM

Whatever product you use, data passes through three stages. First, a **forwarder** or agent, a small program on the source, reads logs and sends them. Second, an **indexer**, or an ingest service in a cloud product, receives them, parses them into fields and stores them so they can be found quickly. Third, a **search head** or console is the web page where analysts type searches and see charts. In a small Splunk installation these roles may share a single server. In a large one they are separate machines.

Splunk's own agent for this job is the **Universal Forwarder**. It is a lightweight program you install on a Windows machine. It reads event logs and files and sends them to the indexers, by default to a port the indexer is configured to listen on, conventionally TCP 9997. Use TLS between forwarder and indexer where you can, because security logs are sensitive.

Other products follow the same pattern with different names. Microsoft Sentinel, Elastic and Graylog each have an agent, a place that stores data and a place you search. Learn the pattern once and the product-specific names become easier.

### Where to install the forwarder

You have a design choice that comes straight from lesson 1. You can install a forwarder on all forty Contoso servers, and each sends its own logs. Or you can use WEF to bring events to `wec01` and install the forwarder only there, sending the Forwarded Events log onward. The second design needs one agent to manage instead of forty and keeps the central load predictable. The first reads logs that WEF does not forward and works for machines that are not in the domain. Many organizations combine them: WEF for the Windows security events, an agent where something special is needed.

### Configuring what is read and where it goes

The forwarder is configured with plain text files. **inputs.conf** says what to read. **outputs.conf** says where to send it. In `inputs.conf`, each block names a source, such as `[WinEventLog://Security]`, plus the index that will hold the data. An **index** is a named store inside Splunk. Separate indexes let you give different data different retention and different access: authentication logs in one, verbose application logs in another.

When an event arrives, Splunk assigns a **sourcetype**, a label saying what kind of data it is, so it knows how to parse it. Parsing is what turns a block of text into searchable fields such as the account name and the machine. If the sourcetype is wrong, the text arrives but the fields do not, and searches that depend on them return nothing. For Windows events, use the Splunk Add-on for Microsoft Windows, which supplies the right parsing rules, and check the field names it produces in your own data before copying a search from the internet.

### What to send first

A SIEM is only as good as the sources feeding it, and licences are often priced by the volume ingested per day. So start with sources that answer the most important questions: domain controllers' Security logs, which hold sign-ins and account changes; the VPN and the firewall; and the Sysmon log from servers and sensitive workstations. Add more only when you know what question each source answers. Sending everything on the first day is a reliable way to exceed the licence and to bury the useful events.

Time is the other basic requirement. Every event carries a timestamp, and an investigation lines up events from different machines by that clock. If one server's clock is five minutes wrong, its events appear in the wrong place in the story. Domain-joined computers synchronize time with their domain controllers, so confirm that the controllers themselves have a reliable time source.

### In practice

- A forwarder `inputs.conf` that reads the Security and Sysmon logs:

```ini
[WinEventLog://Security]
index = wineventlog
disabled = 0

[WinEventLog://Microsoft-Windows-Sysmon/Operational]
index = wineventlog
renderXml = true
disabled = 0
```

`renderXml = true` sends the event as XML, which keeps every field of a Sysmon event intact.

- An `outputs.conf` pointing to an indexer:

```ini
[tcpout]
defaultGroup = primary

[tcpout:primary]
server = splunk01.corp.example.com:9997
```

- After installing, confirm the service is running and data is arriving:

```powershell
Get-Service SplunkForwarder
```

Then search in Splunk for the host name to see whether events appear.

- If nothing arrives, check that the forwarder's service account is allowed to read the logs and that the firewall allows the indexer port.

### Common mistakes

- Sending everything on day one, then exceeding the daily ingest licence or storage budget.
- Not checking that data arrives. A silent forwarder looks the same as a quiet server.
- Skipping time synchronization. Events with wrong clocks cannot be lined up in an investigation.
- Giving every analyst access to every index, including data that holds sensitive information.

### Key ideas
- A SIEM collects, stores, searches and alerts on logs from many sources, not only Windows.
- Data flows from a forwarder or agent, to an indexer or ingest service, to a search head or console.
- The Splunk Universal Forwarder is configured by `inputs.conf` (what to read) and `outputs.conf` (where to send it). Indexers conventionally listen on TCP 9997.
- An index is a named store with its own retention and access. A sourcetype tells Splunk how to parse an event.
- Forward from every machine, or from the WEF collector only. The second needs far fewer agents.
- Begin with high-value sources, verify arrival and keep clocks in sync.

### Key terms
- **SIEM**: a platform that collects, stores, searches and alerts on security logs.
- **Forwarder**: the agent that reads logs on a machine and sends them on.
- **Indexer**: the SIEM component that stores and indexes the incoming data.
- **Index**: a named data store within the SIEM, with its own retention and access.
- **Sourcetype**: the label that tells the SIEM how to parse a kind of event.

## Lesson 4: Search centralized logs

Collecting logs is half the job. The value arrives when you can ask a question and get an answer across every machine in seconds. At Contoso, the manager reports that an account named `jsmith` was locked out three times this morning. Was it a forgotten password, or someone guessing? To answer, you need to know which events mean what, how to turn a question into a search, and how to judge what the result tells you. This lesson teaches all three.

### Start with a question and the right events

The most common beginner mistake is to open the search box with no question. Begin instead with a sentence: "Which machines recorded failed sign-ins for `jsmith` this morning, and from where?" The question tells you which events to look for.

A handful of Windows Security event IDs answer most account questions, and they are worth learning by heart:

| Event ID | Meaning |
| --- | --- |
| 4624 | An account signed in successfully |
| 4625 | A sign-in failed |
| 4740 | An account was locked out |
| 4720 | A user account was created |
| 4728 | A member was added to a security-enabled global group |
| 4732 | A member was added to a security-enabled local group |
| 1102 | The Security log was cleared |

For `jsmith`, you want 4625 (the failures) and 4740 (the lockout). For a domain account, the lockout event is logged on the domain controller, and it carries the Caller Computer Name, the computer the attempts came from, which tells you where to look next. Read the fields carefully. A 4625 event contains two account names: the account that reported the failure, often the machine itself, and the account that the sign-in attempted to use. Confusing the two sends you hunting for the wrong person.

### How a search works

In a SIEM such as Splunk, a search is a pipeline. You begin by selecting events, then pass the result through commands, separated by the pipe character `|`, each of which reshapes it. A search might select failed sign-ins, count them per account, and sort the counts. Each step takes the previous step's output as its input, which is how a long search stays readable: you can run it one step at a time and see what each step produced.

Two habits make searches fast and accurate. First, always limit by **index** and **time range** before anything else. A search over all data for all time is slow and returns too much to read. Second, filter early and aggregate late: narrow to the events you need, then count or group them.

Finally, field names depend on how the data was parsed. The example searches here use names such as `Account_Name`. In your own data the add-on might use a different name, so run a plain search first and look at the fields it shows.

### From one event to a story

A single event rarely proves anything. Fifty failed sign-ins for `jsmith` from one workstation, followed by a lockout, looks like a person mistyping a password after changing it, or an old saved credential in a mapped drive. Fifty failures across forty different accounts from the same address, followed by one success, looks like a password-guessing attack that worked. The events are the same type; what separates the two is the pattern.

**Correlation** means joining clues from different sources to see the pattern: a failed VPN sign-in, then a successful one from a new country, then a new process on a server. This is why centralization matters. Each source alone holds a fragment, and only when the fragments sit in one searchable place can you line them up by time.

Compare against a **baseline**, the normal level for that account or machine. Fifty failed sign-ins matter if the normal count is two, and are routine for a service account that retries by design. Learn the baseline during quiet days, so that unusual stands out.

### From search to alert

When a search answers a question you will ask again, save it. A saved search can run on a schedule and notify someone when its condition is met, which is an **alert**. A set of saved searches shown as charts and tables is a **dashboard**. Good alerts are specific: "more than ten failed sign-ins for one account within five minutes" is useful, while "any failed sign-in" fires all day and teaches the team to ignore alerts. Give every saved search a clear name, an owner and a note on what a hit means and what to do about it, so the next person on shift understands it.

One last discipline: a search result is a lead, not proof. Before acting on it, for example disabling an account, confirm it against the source system, because a parsing problem or a wrong time range can make a quiet day look like an attack.

### In practice

- Failed sign-ins by account and machine over the last day, in Splunk. `stats count by` groups the events and counts each group, and `sort - count` puts the largest first:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count by Account_Name, host
| sort - count
```

Field names depend on the add-on in use, so check the fields shown in your own data.

- Find when a Security log was cleared, and on which machine:

```text
index=wineventlog EventCode=1102 earliest=-7d
| table _time, host
```

- The same kind of check without a SIEM, on one machine. This reads the 20 newest failed sign-in events from the local Security log:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 20
```

- Save a useful search with a clear name and a short note about what it means.

### Common mistakes

- Searching all time on all indexes, which is slow and hides the answer in noise.
- Alerting on a single failed sign-in. That produces alerts nobody trusts.
- Writing searches nobody else can read, with no name or comment.
- Treating a search result as proof. Confirm it against the source system before acting.

### Key ideas
- Start with a question, then pick the events that answer it.
- Know the main Security event IDs: 4624 and 4625 for sign-ins, 4740 for lockouts, 4720, 4728 and 4732 for account and group changes, and 1102 for a cleared log.
- A search is a pipeline of commands joined by the pipe character. Limit by index and time range first.
- Patterns matter more than single events. Correlation joins clues from different sources, and a baseline shows what is normal.
- Save repeat questions as alerts or dashboards, with a clear name and owner.
- A result is a lead to confirm, not proof.

### Key terms
- **Search**: a query that selects events and can transform them with commands.
- **Event ID 4625**: the Windows event for a failed sign-in.
- **Correlation**: linking events from different sources into one story.
- **Alert**: a saved search that notifies someone when its condition is met.
- **Dashboard**: a page of saved searches shown as charts and tables.

## Lesson 5: Log retention

Everything so far depends on logs still existing when you need them. Contoso learns this the hard way: a customer reports a problem that began six weeks ago, and the team finds that debugging logs were deleted after seven days, while the sign-in records they actually wanted were kept for ninety. Logs cost storage and can hold sensitive data, but deleting them too soon destroys evidence. **Retention** is the policy that decides how long each kind of log is kept and where. This lesson shows how to set that policy from real needs rather than guesses, how local and central retention differ, and how to protect the logs while they wait.

### How long is long enough

Start from need, not habit. Three things set the minimum. The first is investigations: an intrusion is often noticed weeks or months after it began, so logs that only reach back a few days cannot show how it started. The second is company policy. The third is legal or regulatory rules, which can require specific records for a stated period. You will not know those rules from the technical side. Ask the compliance or legal team for the requirement and write down the answer rather than guessing.

A single period for everything wastes money or loses evidence. Authentication logs from domain controllers are small and valuable, and are worth keeping long. Verbose application debugging is large and useful only briefly. So retention is set per kind of log. A table, like the example below, makes the decisions visible and reviewable.

Consider what a design without these steps looks like. If Contoso keeps domain controller sign-in logs for ninety days and an auditor asks about an account change from last January, the honest answer is that the evidence no longer exists. If the policy said twelve months and the archive was never tested, the answer may be the same, discovered only when the question arrives. Settling these numbers in advance, with the people who will be asked the questions, is cheaper than discovering the gap during an incident.

### Local logs and central storage

Retention happens in two places, and each has its own limit. On the machine, every Windows event log has a **maximum size**. When the log is full, Windows by default overwrites the oldest events. The default size for the Security log is small for a busy server, and a domain controller can fill it in hours. Because forwarding reads from that local log, a log that is too small drops events before they leave the machine. Raise the size on sources, and do it by Group Policy so every machine gets the same value.

Central storage, in the SIEM or on the collector, is where long retention happens. Large data is usually kept in tiers. **Hot** storage is recent data on fast disks, which searches read in seconds. **Warm or cold** storage holds older data more cheaply and more slowly. The oldest data is **archived**, usually as compressed files on cheap storage, or deleted when its time is up. A policy might say 90 days hot, then twelve months archived. Estimate the daily volume, multiply by the days kept in each tier and add headroom, and you have a storage plan you can price.

### Keeping logs trustworthy

Length is only half the question. **Integrity** means the logs have not been altered or removed. Anyone with administrator rights on a machine can clear its local logs, and Windows records that as event 1102 for the Security log, which is why forwarding events off the machine quickly matters so much: the copy survives. The same thinking applies to the central store. Limit who can delete from it, record every deletion, and for the most important logs require a second person's approval.

Logs also contain personal data. User names, computer names and IP addresses can identify people, and some events carry more. Keep no more than you need, and restrict access, for example by giving analysts only the indexes they work on. Retention rules often have to balance two duties: keep records long enough to investigate, and not keep personal data longer than necessary.

### Proving it works

A retention policy that has never been tested is a hope. Choose an old date inside your retention period and try to find events from that day, including from the archive. Many teams find at that moment that archived data cannot be searched without a slow, manual restore, or that nobody knows how. Test restores on a schedule, and write down how long each one took. Review the policy every year and after any incident that needed data older than you had.

### In practice

- Check and raise the local Security log size. `wevtutil gl` (get-log) shows a log's configuration, and `sl` (set-log) changes it. `/ms` sets the maximum size in bytes:

```powershell
wevtutil gl Security
wevtutil sl Security /ms:1073741824
```

The value above is 1 GB. Group Policy can set the same limit across many servers, which is the better way to do it.

- Plan the storage: estimate daily volume in the SIEM, multiply by retention days and add headroom.
- Write the policy down in a table:

```text
Log source              Hot     Archive    Reason
Domain controller auth  90 d    12 mo      investigations, policy
Sysmon                  30 d    6 mo       hunting, volume
Application debug       7 d     none       troubleshooting only
```

The numbers above are examples. Your own come from your requirements.

- Review the policy each year and after every incident that needed older data than you had.

### Common mistakes

- Keeping the default local log size and losing events within hours on a busy server.
- Setting one retention period for everything, which wastes storage or deletes important logs.
- Letting administrators delete central logs without any record or second approval.
- Archiving data and never checking that it can be searched again.

### Key ideas
- Retention comes from need: investigations, company policy and legal or regulatory rules. Ask compliance for the required period.
- Different logs get different retention.
- Each local Windows log has a maximum size and overwrites its oldest events when full, so raise it on sources.
- Central storage is tiered: hot, then warm or cold, then archive or delete.
- Integrity matters as much as length: forward logs off the machine and limit who can delete from the central store.
- Logs can hold personal data, so keep no more than needed and control access.
- A restore that has never been tested is not retention.

### Key terms
- **Retention**: how long data is kept before it is deleted or archived.
- **Hot, warm, cold**: storage tiers ordered from fast and expensive to slow and cheap.
- **Archive**: long-term, low-cost storage of old data.
- **Log integrity**: assurance that logs have not been altered or removed.
- **Overwrite**: the default behavior where a full log replaces its oldest events.
