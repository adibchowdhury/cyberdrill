# Module 81: Windows Event Logs

When a server restarts at 3:12 in the morning, nobody was watching. The only witness is the event log. Windows records what the system, its applications and its security components do, and a good administrator can read that record to find out what happened and why. This module teaches you to navigate Event Viewer, to recognise the log types and the event IDs that matter most, to filter down to the few events you need, to query logs from PowerShell with `Get-WinEvent`, and to forward events from many servers to one collector with event subscriptions.

## Lesson 1: Event Viewer

**Event Viewer** is the built-in tool for reading logs. You open it by running `eventvwr.msc`, or from Server Manager under **Tools**. It can also connect to another computer, so you can read a remote server's logs.

### Key ideas
- The left pane is a tree. **Windows Logs** holds the classic logs. **Applications and Services Logs** holds logs for individual features and components. **Custom Views** holds saved filters.
- The middle pane lists events. Each row has a **Level**, a **Date and Time**, a **Source**, an **Event ID** and a **Task Category**. Selecting a row shows its details underneath.
- Levels run from **Information** through **Warning** and **Error** to **Critical**. **Verbose** is a more detailed level some logs use.
- The **General** tab of an event shows a readable message. The **Details** tab shows the same event as structured data (XML), which is useful when you want the exact field values, such as the account name or the process.
- The right pane has actions: **Open Saved Log**, **Create Custom View**, **Filter Current Log**, **Clear Log**, **Save All Events As** and **Attach a Task To This Event**.
- Logs have a **maximum size** and a retention behaviour. When a log is full, the default is to overwrite the oldest events, so old events disappear on a busy machine.
- Reading most logs needs administrator rights, and the **Security** log needs extra permission.

### In practice
- Open Event Viewer and select **Windows Logs > System**. Sort by **Date and Time**, and read the events just before the time of a problem.
- Use **Action > Connect to Another Computer** to read the logs of a server without signing in to its desktop.
- Right-click a log and choose **Properties** to see its size and retention. Raise the size of the logs you rely on before an incident, not after.
- To keep evidence, use **Save All Events As** to save the log as an `.evtx` file, and then open it later on any computer with **Open Saved Log**.

### Common mistakes
- Clearing a log to "make it easier to read". You lose the evidence, and clearing the Security log is itself recorded.
- Looking at only the Application log, and missing the System log where the key events are.
- Reading the newest events first when the cause happened earlier. Scroll back from the failure to the events before it.
- Leaving log sizes at the default on a busy server, so events roll over within hours.

### Key terms
- **Event Viewer**: the console for reading Windows event logs.
- **Event**: one recorded occurrence, with a source, an ID, a level and a time.
- **Level**: the severity of an event, from Information to Critical.
- **.evtx**: the file format Windows uses for saved event logs.
- **Custom view**: a saved filter shown in the Event Viewer tree.

## Lesson 2: Log types and event IDs

Windows has many logs, but five of them cover most investigations, and a small set of **event IDs** tells most of the story.

### Key ideas
- **System** records the operating system and its drivers and services: restarts, shutdowns, service failures, disk and hardware errors.
- **Application** records events written by applications and some Windows components.
- **Security** records auditing results: sign-ins, sign-outs, privilege use and changes to accounts. What appears here depends on the **audit policy**.
- **Setup** records installation of updates and roles. **Forwarded Events** holds events collected from other computers (see Lesson 5).
- The same ID can mean different things from different **sources**, so always read the ID together with the source.
- Useful System log events: **41** (Kernel-Power: the system rebooted without cleanly shutting down first), **6005** (the Event Log service started, which marks startup), **6006** (the Event Log service stopped, which marks a clean shutdown), **6008** (the previous shutdown was unexpected), **1074** (a process or user initiated a restart or shutdown, with the reason and the user) and **7034** or **7031** (a service terminated unexpectedly).
- Useful Security log events: **4624** (a successful logon), **4625** (a failed logon), **4634** or **4647** (logoff), **4648** (logon with explicit credentials), **4672** (special privileges assigned), **4720** (a user account was created), **4728**, **4732** and **4756** (a member was added to a security group) and **1102** (the audit log was cleared).
- **Logon types** appear inside 4624 and 4625: 2 is interactive (at the keyboard), 3 is network, 10 is remote desktop (RemoteInteractive).

### In practice
For an unexpected restart, work through this sequence in the **System** log around the time:

1. Find **6005** (startup) and the **6008** just after it. The 6008 says the previous shutdown was unexpected, and gives the time of that shutdown.
2. Look for **41** at the same time. It confirms the machine lost power or crashed. Its details may include a bug check code if Windows crashed.
3. Look for **1074** before the restart. If it exists, someone or something asked for the restart on purpose: an update, an administrator, or a program. The event shows which, and the reason.
4. Read the events in the minutes before. Hardware, disk or driver errors may explain a crash.

### Common mistakes
- Treating 41 as the cause. It says that the system restarted unexpectedly, not why.
- Assuming a restart is a crash when a 1074 shows that Windows Update asked for it.
- Reading an event ID without checking its source.
- Looking for security events that are never logged because the audit policy does not enable them.

### Key terms
- **Event ID**: the number identifying a kind of event within a source.
- **Source**: the component that wrote the event.
- **Audit policy**: the settings that decide which security events Windows records.
- **Logon type**: a number in a logon event that says how the user signed in.
- **Bug check**: a stop error (blue screen) that Windows records with a code.

## Lesson 3: Filters and custom views

A busy server writes thousands of events a day. A **filter** narrows the list to the events you need, and a **custom view** saves that filter so you can use it again.

### Key ideas
- **Filter Current Log** applies a filter to one log until you clear it. **Create Custom View** saves a filter with a name and can include events from several logs at once.
- You can filter by **time period** (such as the last 24 hours), **event level**, **event source**, **event ID** (a list or a range, with a minus sign to exclude an ID), **keywords**, **user** and **computer**.
- The **XML** tab of the filter dialog shows the query behind it. You can edit it directly for more advanced filters, for example to match a value inside an event's data.
- Custom views can be **exported** to an XML file and imported on other servers, so a team can share the same set of views.
- A good view is specific. "All errors in System" is too broad. "Critical or Error events in System and Application, last 24 hours" is better. "Event IDs 41, 6008 and 1074" is best for restart investigations.
- You can attach a **task** to an event or a log: when it happens, Windows can send an email, start a program or show a message. For anything important, prefer a proper monitoring system, but a task is a quick tool for a single server.

### In practice
- Create a view called **Unexpected restarts**: **Create Custom View**, choose **By log**, pick **System**, and type the event IDs `41,1074,6005,6006,6008` in the ID box.
- Add a time range so the view shows only the last seven days.
- For the project, build a view for a day around 3:12 AM using **Custom range**, then check what the events say in order.
- Export the view with **Export Custom View** and keep it with your documentation.

### Common mistakes
- Filtering on **Error** level only. A restart is often logged as Information or Warning.
- Building a view that includes every log, which brings back the noise you were trying to remove.
- Forgetting that a filter on the current log is not saved. If you need it again, make it a custom view.
- Relying on a task attached to an event as the only alerting on a critical server.

### Key terms
- **Filter**: a rule that hides events that do not match.
- **Custom view**: a saved filter, which can combine several logs.
- **XML query**: the underlying query behind a filter or view.
- **Attach a task**: an Event Viewer action that runs a program or sends a message when an event occurs.

## Lesson 4: Query logs with Get-WinEvent

The graphical tool is good for looking around. For repeatable checks, for many servers and for large logs, use PowerShell. **`Get-WinEvent`** reads event logs, including the newer logs that the older `Get-EventLog` cannot read.

### Key ideas
- `Get-WinEvent` can list logs (`-ListLog *`), read one log (`-LogName System`) or read a saved file (`-Path file.evtx`). Use `-ComputerName` to read a remote computer.
- Filtering inside the command is much faster than filtering afterwards. Use **`-FilterHashtable`** with keys such as `LogName`, `ProviderName`, `Id`, `Level`, `StartTime`, `EndTime` and `Data`.
- Levels are numbers: 1 Critical, 2 Error, 3 Warning, 4 Information, 5 Verbose.
- Each event is an object. Useful properties are `TimeCreated`, `Id`, `LevelDisplayName`, `ProviderName`, `Message` and `Properties`.
- `-MaxEvents` limits how many events come back, and `-Oldest` reads from the oldest first.
- Use **`-FilterXPath`** or `-FilterXml` for queries that a hashtable cannot express. A custom view's XML can be reused here.
- If nothing matches, the command raises an error such as "No events were found". Use `-ErrorAction SilentlyContinue` in scripts.
- Reading the Security log needs an elevated PowerShell session.

### In practice
Find restart events in the last three days:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName   = 'System'
    Id        = 41, 1074, 6005, 6006, 6008
    StartTime = (Get-Date).AddDays(-3)
} | Select-Object TimeCreated, Id, ProviderName, Message | Format-List
```

Find errors and criticals in the hour before 3:12 AM:

```powershell
$end   = Get-Date '2026-12-17 03:12'
Get-WinEvent -FilterHashtable @{
    LogName   = 'System', 'Application'
    Level     = 1, 2
    StartTime = $end.AddHours(-1)
    EndTime   = $end
} | Sort-Object TimeCreated | Select-Object TimeCreated, LogName, ProviderName, Id, Message
```

Count failed logons by account on a remote server:

```powershell
Get-WinEvent -ComputerName HQ-APP01 -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddDays(-1)} |
    ForEach-Object { $_.Properties[5].Value } |
    Group-Object | Sort-Object Count -Descending
```

Export results for a report:

```powershell
... | Export-Csv C:\Temp\restart-events.csv -NoTypeInformation
```

### Common mistakes
- Using `Where-Object` on a whole log instead of `-FilterHashtable`, which is slow on large logs.
- Reading a property by its position without checking the event's structure, so the wrong field is used.
- Forgetting that dates in a hashtable must be `[datetime]` values, not text.
- Running without elevation and not seeing the Security log.

### Key terms
- **Get-WinEvent**: the PowerShell cmdlet for reading event logs.
- **FilterHashtable**: a set of key-value pairs that filters events as they are read.
- **XPath**: a query language for selecting parts of XML, used here to select events.
- **Provider**: the name of the component that writes events, also called the source.

## Lesson 5: Event subscriptions

Reading logs one server at a time does not scale, and an attacker or a failing disk may destroy the local log. **Event subscriptions** collect events from many computers into one **collector** computer, using **Windows Remote Management (WinRM)** and the **Windows Event Collector** service. The events arrive in the collector's **Forwarded Events** log.

### Key ideas
- A **source computer** sends events. The **collector** receives and stores them. The two parts are connected by a **subscription** that lists which events to collect.
- There are two types: **collector initiated**, where the collector pulls events from a list of named sources, and **source computer initiated**, where the sources are configured by Group Policy to push events to the collector. Source-initiated works better for many computers and for machines that come and go.
- On the collector, run `winrm quickconfig` and `wecutil qc` to prepare the services. On the sources, WinRM must be running.
- In a collector-initiated subscription, add the collector's computer account to the **Event Log Readers** group on each source so that it may read the logs.
- In a source-initiated subscription, a Group Policy setting (**Configure target Subscription Manager**) tells the sources where the collector is.
- A subscription needs a **query** for the events to collect, the same kind as in a custom view. Collect only what you need, such as selected Security events and System events with IDs of interest, not whole logs.
- **Event delivery optimisation** controls how fast events arrive. **Normal** is balanced, **Minimize Bandwidth** sends in larger batches, and **Minimize Latency** sends events quickly.
- Plan the collector's disk, and raise the **Forwarded Events** log size, because it receives events from many machines.

### In practice
On the collector:

```cmd
winrm quickconfig
wecutil qc
```

Create a subscription in Event Viewer: **Subscriptions > Create Subscription**. Name it, choose **Collector initiated**, click **Select Computers** to add the sources, then **Select Events** to choose the events to collect, for example System IDs `41, 1074, 6008`. Check the status with:

```cmd
wecutil gs "Unexpected restarts"
```

Then read the **Forwarded Events** log on the collector. Each event shows which computer it came from.

If events do not arrive, check that WinRM is running on the source, that the collector account is in **Event Log Readers**, that the firewall allows WinRM on TCP 5985, and read the subscription's **Runtime Status** for the error.

### Common mistakes
- Collecting everything and filling the collector's disk.
- Forgetting the permission step, so the subscription shows an access error.
- Leaving the Forwarded Events log at the default size.
- Treating a collector as a backup. Forwarding copies events but does not replace a managed log archive for long-term retention.
- Expecting events from before the subscription was created. It collects new events as they are written.

### Key terms
- **Event subscription**: a rule that collects events from other computers.
- **Collector**: the computer that receives and stores forwarded events.
- **Source computer**: a computer whose events are forwarded.
- **Windows Event Collector (wecsvc)**: the service that manages subscriptions.
- **Forwarded Events**: the log on the collector that holds events from other computers.
