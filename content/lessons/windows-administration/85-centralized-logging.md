# Module 85: Centralized Logging

Every Windows server keeps its own event logs, and those logs are only useful if someone opens them. When a server is rebuilt, hacked or simply fills its log and overwrites old entries, the evidence goes with it. Centralized logging copies events off each machine to a place that is searched, protected and kept for a defined time. This module covers Windows Event Forwarding, Sysmon for richer endpoint events, sending logs to a SIEM such as Splunk, searching the collected data and deciding how long to keep it.

## Lesson 1: Windows Event Forwarding

Windows Event Forwarding (WEF) is built into Windows and costs nothing extra. Source computers send selected events to a **collector** server, so one place holds the events from many machines.

{{visual:event-collector-to-siem}}

### Key ideas
- A **subscription** on the collector describes which events to collect and from which computers. The collector runs the **Windows Event Collector** service (`wecsvc`).
- In a **source-initiated** subscription, the source computers contact the collector. Group Policy tells them where it is, so new machines join without any change on the collector. This is the usual choice for many computers.
- In a **collector-initiated** subscription, the collector is given a list of named computers and connects to each one. It suits a small, fixed set of servers.
- Events travel over WinRM (Windows Remote Management), by default on TCP 5985 with Kerberos authenticating the machines. Events are encrypted at the message level even over HTTP.
- Collected events land by default in the **Forwarded Events** log on the collector. The original source computer name stays inside each event.
- A subscription uses an XML **query** to select events, for example only Security event IDs 4624, 4625 and 4740. Forwarding everything creates volume nobody can use.
- Delivery can be tuned. **Normal** is balanced, **Minimize Latency** sends within about 30 seconds, and **Minimize Bandwidth** batches events for slow links.

### In practice
- Prepare the collector, then create a subscription from an XML file:

```powershell
wecutil qc /q
wecutil cs C:\WEF\auth-events.xml
wecutil gs "Authentication events"
wecutil gr "Authentication events"
```

`gs` shows the subscription and `gr` shows its runtime status for each source.

- On the sources, a Group Policy under Computer Configuration, Administrative Templates, Windows Components, Event Forwarding, "Configure target Subscription Manager" holds a value such as:

```text
Server=http://wec01.corp.example.com:5985/wsman/SubscriptionManager/WEC,Refresh=60
```

- To forward the Security log, the source computer's **Network Service** account needs permission to read it. Add it to the local **Event Log Readers** group, usually through Group Policy.
- Check the WinRM service on a source with `winrm quickconfig`, and watch the Event Collector log on the collector for subscription errors.

### Common mistakes
- Forwarding every event from every machine, then running out of disk on the collector.
- Forgetting the Event Log Readers permission, so a subscription shows sources as active but no Security events arrive.
- Leaving a single collector with no backup. If it fails, collection stops, and so does visibility.
- Treating the Forwarded Events log as permanent storage. It is a normal event log with a size limit and overwrites old events.

### Key terms
- **Windows Event Forwarding (WEF)**: the built-in feature that copies events from source computers to a collector.
- **Collector**: the server that receives and stores forwarded events.
- **Subscription**: the definition of which events to collect and from whom.
- **Source-initiated**: a subscription type where the sources find the collector, usually through Group Policy.
- **Forwarded Events**: the default log on the collector that holds the received events.

## Lesson 2: Sysmon

The standard Windows logs record that a user signed in or a service stopped. They say little about what ran and where it connected. **Sysmon** (System Monitor), part of the Microsoft Sysinternals suite, fills that gap with detailed endpoint events.

### Key ideas
- Sysmon installs as a service and a kernel driver. It starts early at boot and keeps logging until it is removed.
- Its events go to the **Microsoft-Windows-Sysmon/Operational** log, which WEF or an agent can then forward.
- Commonly used event IDs:
  - **1**: process created, with the full command line, parent process and file hash.
  - **3**: network connection, with the process and the destination address and port.
  - **7**: image (DLL) loaded.
  - **11**: file created.
  - **13**: registry value set.
  - **22**: DNS query.
- Sysmon is driven by an **XML configuration**. With no filtering it produces a very large number of events. A good configuration includes what matters and excludes known noise.
- Community configurations, such as the SwiftOnSecurity sysmon-config and Olaf Hartong's sysmon-modular, are a sensible starting point. Read and test them before deploying, because every environment is different.
- Sysmon records activity. It does not block anything. Blocking is the job of tools like AppLocker or an EDR product.

### In practice
- Install Sysmon with a configuration, on a test machine first:

```powershell
.\Sysmon64.exe -accepteula -i .\sysmonconfig.xml
```

- Update the configuration on a running install and view the active one:

```powershell
.\Sysmon64.exe -c .\sysmonconfig.xml
.\Sysmon64.exe -c
```

- Read recent process creation events:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName = 'Microsoft-Windows-Sysmon/Operational'
    Id      = 1
} -MaxEvents 5 | Select-Object TimeCreated, Message
```

- Deploy at scale with a software distribution tool or Group Policy startup script, and keep the configuration file in version control so changes are reviewed.

### Common mistakes
- Installing Sysmon with no configuration or with an unfiltered one, then filling disks and a SIEM licence in a day.
- Never updating the configuration, so new noisy software buries useful events.
- Assuming Sysmon prevents attacks. It only records them.
- Forgetting that the Sysmon log needs its own size limit and forwarding.

### Key terms
- **Sysmon**: a Sysinternals service and driver that logs detailed process, network and file activity.
- **Event ID 1**: the Sysmon process creation event.
- **Event ID 3**: the Sysmon network connection event.
- **Configuration file**: the XML that tells Sysmon which events to record and which to ignore.
- **Hash**: a fixed-length fingerprint of a file, recorded so the same file can be found on other machines.

## Lesson 3: Send logs to a SIEM

A **SIEM** (security information and event management) system collects logs from many sources, stores them, and lets you search them and raise alerts. Splunk is a widely used example. Others include Microsoft Sentinel, Elastic and Graylog.

### Key ideas
- Data flows in three steps: a **forwarder** or agent collects it from the source, an **indexer** or ingest service stores it, and a **search head** or console is where people search.
- The **Splunk Universal Forwarder** is a small agent installed on a Windows machine. It reads event logs and files and sends them to Splunk indexers.
- Forwarders are configured with text files. **inputs.conf** says what to read, and **outputs.conf** says where to send it.
- The Splunk indexer commonly receives forwarder data on TCP 9997. Use TLS between the forwarder and the indexer where possible.
- Data goes into an **index**, a named store such as `wineventlog`. Separate indexes make it easy to set different retention and access for different data.
- Each event gets a **sourcetype**, which tells Splunk how to parse it. Parsing decides whether fields like the account name are searchable.
- You can install the forwarder on every machine, or install it only on the WEF collector and forward the Forwarded Events log. The second design needs far fewer agents.
- A SIEM is only as good as its **log sources**. Domain controllers, VPN, firewalls and the Sysmon and Security logs are high-value starting points.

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

- Check that the forwarder service account has permission to read the logs, and that the firewall allows the indexer port.

### Common mistakes
- Sending everything on day one, then exceeding the daily ingest licence or storage budget.
- Not checking that data arrives. A silent forwarder looks the same as a quiet server.
- Skipping time synchronization. Events with wrong clocks cannot be lined up in an investigation.
- Giving every analyst access to every index, including data that holds sensitive information.

### Key terms
- **SIEM**: a platform that collects, stores, searches and alerts on security logs.
- **Forwarder**: the agent that reads logs on a machine and sends them on.
- **Indexer**: the SIEM component that stores and indexes the incoming data.
- **Index**: a named data store within the SIEM, with its own retention and access.
- **Sourcetype**: the label that tells the SIEM how to parse a kind of event.

## Lesson 4: Search centralized logs

Collecting logs is half the job. The value comes when you can ask a question and get an answer in seconds across every machine.

### Key ideas
- Start with a question, such as "Which accounts had failed sign-ins on server X today?", not with the search box.
- Useful Windows Security event IDs to know:
  - **4624**: a successful sign-in. **4625**: a failed sign-in.
  - **4740**: an account was locked out.
  - **4720**: a user account was created. **4728** and **4732**: a member was added to a security-enabled global or local group.
  - **1102**: the Security log was cleared.
- In Splunk, a search is a pipeline. You choose events, then pass them through commands such as `stats`, `table` and `sort`, separated by the pipe character.
- Narrow by **index** and **time range** first. This is the biggest speed gain.
- **Correlation** joins clues from different sources: a failed VPN sign-in, then a successful one, then a new process on a server. One event rarely tells the story.
- A good search can become a saved **alert** or a **dashboard** panel, so the question is asked automatically.
- Compare against a baseline. Fifty failed sign-ins matters if the normal is two.

### In practice
- Failed sign-ins by account and machine over the last day, in Splunk:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count by Account_Name, host
| sort - count
```

Field names depend on the add-on in use, so check the fields shown in your own data.

- Find who cleared a Security log:

```text
index=wineventlog EventCode=1102 earliest=-7d
| table _time, host
```

- The same check without a SIEM, on one machine:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 20
```

- Save a useful search with a clear name, an owner and a note about what it means, so the next shift understands it.

### Common mistakes
- Searching all time on all indexes, which is slow and hides the answer in noise.
- Alerting on a single failed sign-in. That produces alerts nobody trusts.
- Writing searches nobody else can read, with no name or comment.
- Treating a search result as proof. Confirm it against the source system before acting.

### Key terms
- **Search**: a query that selects events and can transform them with commands.
- **Event ID 4625**: the Windows event for a failed sign-in.
- **Correlation**: linking events from different sources into one story.
- **Alert**: a saved search that notifies someone when its condition is met.
- **Dashboard**: a page of saved searches shown as charts and tables.

## Lesson 5: Log retention

Logs cost storage and can hold sensitive data, but deleting them too soon destroys evidence. Retention is the policy that decides how long each kind of log is kept and where.

### Key ideas
- Retention is set by **need**: investigations (often weeks or months pass before an intrusion is noticed), company policy, and **legal or regulatory rules**. Ask the compliance or legal team for the required period instead of guessing.
- Local logs on a server are the shortest-lived. Each Windows event log has a maximum size and, by default, overwrites the oldest events when full. The default Security log size is small for a busy server.
- Central storage usually has tiers. Recent data is **hot** (fast to search), older data is **warm or cold** (cheaper, slower), and the oldest is **archived** or deleted.
- Different data can have different retention. Authentication logs from domain controllers may be kept longer than verbose application logs.
- **Integrity** matters as much as length. Logs that an attacker with admin rights can erase locally are why you forward them off the machine quickly. Limit who can delete from the central store.
- Logs often contain usernames and IP addresses, which can be personal data. Retention should keep no more than needed, and access should be controlled.
- Test **restores**. An archive nobody can search is not retention.

### In practice
- Check and raise the local Security log size:

```powershell
wevtutil gl Security
wevtutil sl Security /ms:1073741824
```

The value is in bytes, so this sets 1 GB. Group Policy can set the same value for many servers.

- Plan storage: estimate the daily volume in the SIEM, multiply by the retention days, and add headroom.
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

### Key terms
- **Retention**: how long data is kept before it is deleted or archived.
- **Hot, warm, cold**: storage tiers ordered from fast and expensive to slow and cheap.
- **Archive**: long-term, low-cost storage of old data.
- **Log integrity**: assurance that logs have not been altered or removed.
- **Overwrite**: the default behavior where a full log replaces its oldest events.
