# Module 81: Windows Event Logs

When a server restarts at 3:12 in the morning, nobody was watching. The only witness is the event log. Windows records what the system, its applications and its security components do, and a good administrator can read that record to find out what happened and why. This module teaches you to navigate Event Viewer, to recognise the log types and the event IDs that matter most, to filter down to the few events you need, to query logs from PowerShell with `Get-WinEvent`, and to forward events from many servers to one collector with event subscriptions. One story runs through all five lessons: a file server called HQ-APP01 restarted by itself at 3:12 AM on 17 December 2026, and your manager wants to know why.

## Lesson 1: Event Viewer

On the morning after the restart, the first thing your manager asks is "what happened?" Nobody sat at the console overnight, so the answer has to come from whatever Windows wrote down. Windows keeps a running diary of its own activity: services starting and stopping, drivers failing, users signing in, updates installing. **Event Viewer** is the built-in tool for reading that diary. By the end of this lesson you will be able to open it, find the right log, read an event, keep evidence safely and look at a server you are not sitting at.

### What an event log is

Every time something noteworthy happens, a program or part of Windows writes a short record called an **event**. Each event has a time, a **source** (the component that wrote it), a number called the **event ID** that identifies the kind of event, a **level** that says how serious it is, and a message. Events are stored in files called **logs**, so that they survive a restart. If they were only kept in memory, the restart at 3:12 AM would have wiped out the evidence.

The levels run from **Information** (something ordinary happened, such as a service starting), through **Warning** (something that may become a problem) and **Error** (something failed) up to **Critical** (something failed badly, such as an unexpected shutdown). Some logs also use **Verbose**, a very detailed level that is normally switched off. Do not read the level as a verdict on its own. A restart is sometimes recorded as Information, and an Error can be harmless noise, so you judge events by their source, ID and message together.

### Opening Event Viewer and finding your way

Run `eventvwr.msc` from the Start menu or the Run box, or open **Server Manager** and choose **Tools > Event Viewer**. The window has three panes. The left pane is a tree of logs. The middle pane lists the events of whichever log you selected. The right pane lists actions you can take on that log.

The tree has several branches. **Custom Views** holds saved filters, which Lesson 3 covers. **Windows Logs** holds the classic logs that have existed for many years: Application, Security, Setup, System and Forwarded Events. **Applications and Services Logs** holds hundreds of smaller logs, one for each feature or component, such as DNS Server or Windows PowerShell. For the 3:12 AM restart you start under **Windows Logs** and open **System**, because the System log records what the operating system, its drivers and its services did.

Click an event in the middle pane and its details appear underneath. The **General** tab shows the message in readable form. The **Details** tab shows the same event as structured data in XML, with every field named. Switch to Details when you need an exact value, such as the account name or the process that caused the event, because the readable message sometimes leaves fields out.

### Reading around the time of a problem

Most mistakes in log reading come from looking at the wrong time. Events are listed newest first by default, so the failure is near the top, but its cause usually happened before it. Click the **Date and Time** column to sort oldest first, find 3:12 AM, and read upwards and downwards from there. A disk error at 3:11 AM, a service crash at 3:11:40 and a restart at 3:12 form a story that one event on its own never tells.

Notice also that you rarely have to look in only one place. Application problems often leave a trace in the Application log and a related one in System. When your first log shows nothing useful, open the other before deciding that nothing was recorded.

### Keeping logs, saving evidence and reading remote servers

Every log has a maximum size. Right-click a log and choose **Properties** to see it and the setting that applies when the log is full. The default is to overwrite the oldest events, so on a busy server a small log can roll over in hours and the 3:12 AM events may be gone by lunchtime. Raise the size of the logs you rely on before you need them. The Security log usually needs the most room, because it records many events.

To keep a record, choose **Save All Events As** and save an `.evtx` file, which is the format Windows uses for logs. Anyone can open that file later with **Open Saved Log**, on any Windows computer, and it will look just as it did when you saved it. Saving a copy is the right step before you do anything risky on the server, and it is the correct way to hand evidence to a colleague.

You do not need to sign in to HQ-APP01's desktop to read its logs. Choose **Action > Connect to Another Computer** and type its name. You need administrator rights on that server, and its firewall must allow remote event log management (the **Remote Event Log Management** rules), or the connection fails. Reading the **Security** log needs additional permission beyond ordinary reading, so run Event Viewer as an administrator.

### In practice

- Open Event Viewer and select **Windows Logs > System**. Sort by **Date and Time** and read the events just before the time of a problem.
- Use **Action > Connect to Another Computer** to read the logs of HQ-APP01 without signing in to its desktop.
- Right-click a log and choose **Properties** to see its size and what happens when it is full. Raise the size of the logs you rely on before an incident, not after.
- To keep evidence, use **Save All Events As** to save the log as an `.evtx` file, and open it later with **Open Saved Log**.

### Common mistakes

- Clearing a log to "make it easier to read". You lose the evidence, and clearing the Security log is itself recorded.
- Looking at only the Application log and missing the System log where the key events are.
- Reading the newest events first when the cause happened earlier. Scroll back from the failure to the events before it.
- Leaving log sizes at the default on a busy server, so events roll over within hours.

### Key ideas

- An event is one recorded occurrence with a time, source, ID, level and message. Logs store events so they survive restarts.
- Levels run from Information through Warning and Error to Critical. Judge an event by source, ID and message, not by level alone.
- Windows Logs holds the classic logs, Applications and Services Logs holds per-feature logs, and Custom Views holds saved filters.
- The General tab is readable. The Details tab shows the exact fields as XML.
- Logs have a maximum size and overwrite the oldest events when full, so size them before an incident. Save `.evtx` files to keep evidence.
- You can read a remote server's logs with Connect to Another Computer if you have administrator rights.

### Key terms

- **Event Viewer**: the console for reading Windows event logs.
- **Event**: one recorded occurrence, with a source, an ID, a level and a time.
- **Level**: the severity of an event, from Information to Critical.
- **.evtx**: the file format Windows uses for saved event logs.
- **Custom view**: a saved filter shown in the Event Viewer tree.

## Lesson 2: Log types and event IDs

Windows has many logs and thousands of different events, and nobody memorises them all. What experienced administrators know is which five logs matter first and a short list of event IDs that explain most incidents. By the end of this lesson you will be able to choose the right log for a question and recognise the IDs that tell the story of an unexpected restart or a suspicious sign-in.

### The logs you will use most

The **System** log records what the operating system itself does: services starting and failing, drivers and hardware problems, shutdowns and restarts. If a server restarted, start here. The **Application** log records events written by programs, including some Windows components such as the .NET runtime. If one program keeps crashing, look here.

The **Security** log records the results of **auditing**, which means Windows noting who did what: sign-ins, sign-outs, use of special privileges, and changes to accounts and groups. What appears in Security depends on the **audit policy**, the settings that tell Windows which actions to record. A server whose policy does not audit logon events will have no logon events to find, however carefully you look. The **Setup** log records the installation of updates and roles. **Forwarded Events** is empty on most computers, because it only receives events copied from other machines, which Lesson 5 explains.

### Why the source matters as much as the ID

An event ID is only a number, and it is only unique within one source. The same number can mean different things when two different components write it. So you always read the ID together with the **source**, which Event Viewer shows in its own column. For example, event 41 from the source Microsoft-Windows-Kernel-Power is the important one for restarts. Event 41 from another source is probably unrelated. The mistake to avoid is searching the web for "event 7034", reading the first answer and assuming it applies, when your event came from a different source. Check the source column first, then the message, then look the pair up.

### The System events that explain a restart

A short list covers most restart investigations. Event **6005** from the Event Log service means the log service started, which happens early in every boot, so it marks the startup. Event **6006** means the service stopped, which happens at the end of a normal, clean shutdown. Event **6008** is written at startup when the previous shutdown was unexpected, and its message gives the time of that shutdown. Event **41** from Kernel-Power is also written at startup, and means the system rebooted without cleanly shutting down first. Microsoft documents that Windows checks for crash codes during the next startup and puts any it finds in the event, so a Stop error (the technical name for a blue screen) leaves a **bug check code** in event 41's details. Event 41 shows that code in decimal, so 159 means 0x9F, which is how bug check references write it. If the code is zero, the cause was probably not a Stop error: a power loss or a held-down power button leaves zeros. Event **1074** is written when a process or a user starts a restart or shutdown on purpose, and it names the program, the reason and the user. Events **7034** and **7031** from the Service Control Manager say that a service stopped unexpectedly.

The first thing to understand is that 41 and 6008 describe an effect and not a cause. They only say the shutdown was not clean. To find out why, you look at the events before it, and at whether a 1074 exists, because a 1074 means somebody or something, such as Windows Update, asked for the restart and so it was not a crash at all.

### The Security events that describe sign-ins and account changes

Event **4624** records a successful logon and **4625** a failed one. Both contain a **logon type**, a number that says how the person signed in. Type 2 is interactive, at the keyboard. Type 3 is a network logon, such as opening a file share. Type 10 is a Remote Desktop sign-in. A pile of 4625 events with logon type 3 from one address suggests someone guessing passwords across the network. Events **4634** and **4647** record a sign-out. Event **4648** records a logon where someone supplied explicit credentials, for example with `runas`. Event **4672** records that special privileges were assigned to a new logon, which happens whenever an administrator signs in. Event **4720** records that a user account was created. Events **4728**, **4732** and **4756** record that a member was added to a security group, for global, local and universal groups respectively. Finally, event **1102** records that the Security log was cleared, and it is usually the most worrying one on the list, because clearing the audit log is a common way to hide activity. Clearing the System log produces event 104 instead.

### Putting it together on HQ-APP01

Here is how the 3:12 AM restart reads in practice. You find **6005** at 3:13, which is the startup after the restart. Just before it, at 3:13 as well, there is **6008**, saying the previous shutdown at 3:12 was unexpected. Event **41** appears with it, and its details show a bug check code. There is no 1074 in the minutes before, so nobody asked for this restart. That points away from Windows Update and towards a crash, and the events before 3:12 show what failed. You have moved from "it restarted" to a specific lead without guessing.

### In practice

For an unexpected restart, work through this sequence in the **System** log around the time:

1. Find **6005** (startup) and the **6008** just after it. The 6008 says the previous shutdown was unexpected and gives the time of that shutdown.
2. Look for **41** at the same time. It confirms the machine lost power or crashed. Its details may include a bug check code if Windows crashed.
3. Look for **1074** before the restart. If it exists, someone or something asked for the restart on purpose: an update, an administrator or a program. The event shows which, and the reason.
4. Read the events in the minutes before the restart. Hardware, disk or driver errors may explain a crash.

For a suspicious sign-in, open the **Security** log and look for 4625 events and the 4624 that follows them. The logon type and the account name tell you whether it came from the keyboard, the network or Remote Desktop.

### Common mistakes

- Treating 41 as the cause. It says that the system restarted unexpectedly, not why.
- Assuming a restart is a crash when a 1074 shows that Windows Update asked for it.
- Reading an event ID without checking its source.
- Looking for security events that are never logged because the audit policy does not enable them.

### Key ideas

- System covers the operating system and services, Application covers programs, Security covers auditing, Setup covers updates and roles, and Forwarded Events holds events from other computers.
- Read the ID together with the source, because the same number can mean different things from different sources.
- For restarts: 6005 marks startup, 6006 a clean shutdown, 6008 an unexpected previous shutdown, 41 a restart without a clean shutdown, and 1074 a deliberate restart with a reason.
- For security: 4624 and 4625 are successful and failed logons, 4672 is special privileges, 4720 is a new account, 4728, 4732 and 4756 are group additions, and 1102 is the audit log cleared.
- Logon types say how someone signed in: 2 at the keyboard, 3 over the network, 10 over Remote Desktop.
- Security events appear only if the audit policy records them.

### Key terms

- **Event ID**: the number identifying a kind of event within a source.
- **Source**: the component that wrote the event.
- **Audit policy**: the settings that decide which security events Windows records.
- **Logon type**: a number in a logon event that says how the user signed in.
- **Bug check**: a stop error (blue screen) that Windows records with a code.

## Lesson 3: Filters and custom views

A busy server writes thousands of events a day, and almost all of them are routine. Scrolling for the one that matters wastes time and hides the answer. In Lesson 2 you learned which events explain a restart. This lesson shows you how to make Event Viewer show only those events, and how to save the result so you or a colleague can use it again. By the end you will be able to build a filter, save it as a custom view, edit its underlying query and share it.

### Filtering the log you are looking at

Select a log, such as System, and choose **Filter Current Log** from the right pane. A dialog opens with several boxes. **Logged** sets the time period, for example the last 24 hours or a custom range with a start and end. **Event level** ticks the severities to include. **By log** or **By source** chooses where events come from. The box labelled **Includes/Excludes Event IDs** takes a comma-separated list of numbers and ranges, such as `41,1074,6005,6006,6008`. A number with a minus sign in front excludes it, so `1-100,-50` means IDs 1 to 100 except 50. Further boxes narrow by task category, keywords, user and computer.

For HQ-APP01 you type the restart IDs, set the range to the last seven days, and click OK. The thousands of routine events disappear and only the handful about restarts remain. Click **Clear Filter** to see everything again.

### Saving a filter as a custom view

A filter on the current log is temporary. When you close Event Viewer, or open a different log, it is gone. A **custom view** is the same filter saved under a name, and it appears in the tree under **Custom Views**. Create one with **Create Custom View**. The dialog is the same as the filter dialog, with one important addition: a view can include events from several logs at once. You choose **By log**, tick System and Application, and the view lists their events together in time order. That is useful for the 3:12 AM investigation, because a crash in an application and the restart that followed it are in different logs but belong in one story.

Give the view a clear name, such as "Unexpected restarts", and a description. A name like "Mike's view 2" helps nobody, including Mike in a month.

### Writing a good view

How narrow to make a view is a judgement. "All errors in System" is too broad, because a long-running server collects many harmless errors. "Critical or Error events in System and Application in the last 24 hours" is a sensible daily check. "Event IDs 41, 6008 and 1074 in System" is ideal for restart investigations because every event in it matters. Keep one view for one question.

Be careful with the **Event level** boxes. Filtering on Error alone would hide the evidence you want, because the key restart events, such as 1074 and 6005, are logged at Information level, and 41 is Critical. If you know the IDs, filter by ID and leave the level boxes alone.

### The XML behind a filter

Every filter and custom view is stored as a query written in XML, and the dialog has an **XML** tab that shows it. Tick **Edit query manually** and you can change it directly. This is how you do things the dialog cannot, such as matching a value inside an event's data, for example a particular account name in a logon event, or combining several conditions. The query uses a language called **XPath**, which selects parts of an XML document. You do not need to learn XPath to use views, but it helps to know the XML tab is where advanced filters live, and that the same query text works in PowerShell, as the next lesson shows.

### Sharing views and acting on events

A custom view can be exported with **Export Custom View** to an XML file and imported on another server with **Import Custom View**. A team can keep a standard set of views, for example restarts, failed logons and service crashes, and load it onto every server it manages. Keep the exported file with your documentation.

Event Viewer can also react to an event. **Attach a Task To This Event** lets Windows start a program, send an email or show a message when a matching event is written. This is handy on a single server when you need a quick notification. For anything important across many servers, a monitoring system is the better tool, because a task lives on one machine and stops working if that machine stops.

### In practice

- Create a view called **Unexpected restarts**: choose **Create Custom View**, pick **By log**, tick **System**, and type `41,1074,6005,6006,6008` in the event ID box.
- Set the **Logged** option to the last seven days, or to a **Custom range** around 3:12 AM on 17 December when you investigate one incident, then read the events in time order.
- Add the **Application** log to the same view when you suspect a program caused the crash.
- Export the view with **Export Custom View** and keep it with your documentation, so you can import it on the next server.

### Common mistakes

- Filtering on **Error** level only. A restart is often logged as Information or Warning.
- Building a view that includes every log, which brings back the noise you were trying to remove.
- Forgetting that a filter on the current log is not saved. If you need it again, make it a custom view.
- Relying on a task attached to an event as the only alerting on a critical server.

### Key ideas

- Filter Current Log narrows one log until you clear it. A custom view saves the filter under a name and can combine several logs.
- You can filter by time, level, source, event IDs (lists, ranges and exclusions), keywords, user and computer.
- A good view answers one question. Filter by event ID when you know it, and be careful with the level boxes.
- The XML tab shows the XPath query behind a view and lets you edit it for conditions the dialog cannot express.
- Views can be exported and imported, so a team can share them.
- A task attached to an event can notify you on one server but is not a replacement for monitoring.

### Key terms

- **Filter**: a rule that hides events that do not match.
- **Custom view**: a saved filter, which can combine several logs.
- **XML query**: the underlying query behind a filter or view.
- **Attach a task**: an Event Viewer action that runs a program or sends a message when an event occurs.

## Lesson 4: Query logs with Get-WinEvent

Event Viewer is good for looking around one server. It is slow when you need to repeat the same check every morning, ask the same question of twenty servers, or search a log with a million events. For that you use PowerShell, which can run a query in a script, on remote computers, and send the answer to a file. By the end of this lesson you will be able to read logs with **`Get-WinEvent`**, filter efficiently, and turn the result into a report.

### What Get-WinEvent returns

`Get-WinEvent` is the PowerShell cmdlet for reading event logs. It reads the classic logs, such as System and Application, and the newer logs under Applications and Services Logs. Its older relative, `Get-EventLog`, only reads the classic logs and does not exist in PowerShell 7, so use `Get-WinEvent`. Microsoft's documentation also notes that if PowerShell is not running as an administrator you may see errors about logs you cannot read, so open an elevated window to read the Security log.

Each event comes back as an object, and objects have properties you can select, sort and group. The useful ones are `TimeCreated`, `Id`, `LevelDisplayName`, `ProviderName` (the source), `LogName`, `Message` and `Properties`, which holds the event's specific data values. By default the newest events come first, and `-Oldest` reverses that. `-MaxEvents` limits how many come back, which is wise when you are exploring.

To see what logs exist and how big they are, run `Get-WinEvent -ListLog *`. To read a log, use `-LogName System`. To read a saved file, use `-Path C:\Temp\system.evtx`. To read a remote computer, add `-ComputerName HQ-APP01`.

### Filtering where it is fast: FilterHashtable

The slow way to find events is to read a whole log and pipe it to `Where-Object`, which makes PowerShell fetch and build an object for every event. The fast way is to ask Windows for only the events you want. The parameter for that is **`-FilterHashtable`**, which takes a list of key-and-value pairs written as `@{ Key = Value }`. The keys include `LogName`, `ProviderName`, `Id`, `Level`, `StartTime`, `EndTime` and `Data`. Values may be lists, so `Id = 41, 1074, 6008` means any of those three.

Levels are numbers in this query: 1 is Critical, 2 is Error, 3 is Warning, 4 is Information and 5 is Verbose. Dates must be real date values, such as `(Get-Date).AddDays(-3)`, and not text. If the command finds nothing, it writes an error that says no events were found. That is not a failure of the tool. It means your filter matched nothing, so in scripts you add `-ErrorAction SilentlyContinue` when an empty result is acceptable.

### Using XPath and XML for harder questions

A hashtable cannot express everything. For richer conditions, use **`-FilterXPath`** with a query like the ones in a custom view's XML tab, or **`-FilterXml`** with a whole structured query. You can copy the XML from a custom view you built in Lesson 3 and run it in PowerShell. That gives you one tested query for both the graphical tool and your scripts. To do it, open the custom view's XML tab, copy the query, save it as an XML document in a variable, and pass it to `-FilterXml`. The benefit is that you test the filter visually first, where you can see at once whether the right events appear, and only then automate it. If the script ever returns something different from the view, you know the problem is in the script and not in the query.

### Reading the details inside an event

The `Message` property is text meant for humans. When you need a specific value, such as the account name in a failed logon, use the `Properties` list, which holds the values in a fixed order for that event type. For event 4625, the target account name is at index 5. The order differs between event IDs, so check the event's Details tab in Event Viewer before you rely on a position. Taking a wrong index gives you the wrong field without any error, which is a quiet way to get a wrong answer.

### From query to report

Because the output is objects, you can finish with `Sort-Object` to order events, `Group-Object` to count them, `Select-Object` to pick columns, `Format-List` to read long messages and `Export-Csv` to write a file you can attach to a ticket. A typical investigation of HQ-APP01 uses the pattern below: ask Windows for the narrow set, select the columns you need and sort them. Remember that a script run on many servers should have the same filter everywhere, so keep the query in one place. When you run a query against a remote server, the work of filtering happens on that server, so a narrow filter also spares the network from carrying thousands of events you will throw away.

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
$end = Get-Date '2026-12-17 03:12'
Get-WinEvent -FilterHashtable @{
    LogName   = 'System', 'Application'
    Level     = 1, 2
    StartTime = $end.AddHours(-1)
    EndTime   = $end
} | Sort-Object TimeCreated | Select-Object TimeCreated, LogName, ProviderName, Id, Message
```

Count failed logons by account on a remote server (index 5 is the target account name for event 4625):

```powershell
Get-WinEvent -ComputerName HQ-APP01 -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddDays(-1)} |
    ForEach-Object { $_.Properties[5].Value } |
    Group-Object | Sort-Object Count -Descending
```

Export results for a report:

```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,6008; StartTime=(Get-Date).AddDays(-30)} |
    Select-Object TimeCreated, Id, Message |
    Export-Csv C:\Temp\restart-events.csv -NoTypeInformation
```

### Common mistakes

- Using `Where-Object` on a whole log instead of `-FilterHashtable`, which is slow on large logs.
- Reading a property by its position without checking the event's structure, so the wrong field is used.
- Forgetting that dates in a hashtable must be `[datetime]` values, not text.
- Running without elevation and not seeing the Security log.

### Key ideas

- `Get-WinEvent` reads classic and newer logs, saved `.evtx` files and remote computers.
- Filter inside the command with `-FilterHashtable` (keys such as `LogName`, `Id`, `Level`, `StartTime`, `EndTime`) so Windows returns only what you need.
- Levels are numbers: 1 Critical, 2 Error, 3 Warning, 4 Information, 5 Verbose.
- Events are objects, so you can sort, group, select and export them.
- Use `-FilterXPath` or `-FilterXml` for queries a hashtable cannot express.
- Check an event's structure before reading a value from `Properties` by position.

### Key terms

- **Get-WinEvent**: the PowerShell cmdlet for reading event logs.
- **FilterHashtable**: a set of key-value pairs that filters events as they are read.
- **XPath**: a query language for selecting parts of XML, used here to select events.
- **Provider**: the name of the component that writes events, also called the source.

## Lesson 5: Event subscriptions

Your investigation of HQ-APP01 worked because its log survived the restart. Imagine instead that the cause was a failing disk, or that an intruder cleared the log before leaving. Reading logs one server at a time also does not scale to a datacentre. **Event subscriptions** solve both problems by copying selected events from many computers to one central computer. By the end of this lesson you will understand how forwarding works, choose between the two subscription types, set one up and fix one that does not deliver.

### The idea: sources, a collector and a subscription

The computer that produces events is the **source computer**. The computer that gathers them is the **collector**. A **subscription** is the rule that connects them: it says which events to copy from which sources. Events arrive in the collector's **Forwarded Events** log, the one you saw empty in Lesson 2, and each event still names the computer it came from.

Two services make it work. **Windows Remote Management (WinRM)** is the remote-administration service that carries the events across the network, using TCP port 5985 for HTTP by default. The **Windows Event Collector** service (`wecsvc`) runs on the collector and manages subscriptions. Forwarding is useful because it gives you one place to search, and because a copy of an event survives if the source is wiped or its log is cleared.

### Collector initiated or source initiated

In a **collector initiated** subscription, the collector has a list of named sources and reaches out to read their events. You build the list on the collector, so it suits a small, fixed set of servers. In a **source computer initiated** subscription the collector holds a subscription without a list, and the sources are told through Group Policy where the collector is, and they push events to it. Microsoft's documentation describes this model as the one to use when many computers should forward events without being listed one by one. It suits a large estate, and machines that come and go, because new computers join by receiving the policy.

### Preparing the collector and the sources

On each source computer, run `winrm quickconfig` to set up WinRM. On the collector, run `wecutil qc` to set up the Event Collector service and start it automatically. If you choose the **Minimize Bandwidth** or **Minimize Latency** delivery setting, which Microsoft describes below, run `winrm quickconfig` on the collector too. In a source initiated setup Microsoft's steps run both commands on the collector. All of these need an elevated prompt, and Microsoft's own examples use `winrm qc -q` and `wecutil qc /q` to run them without prompting.

On the sources of a collector initiated subscription, WinRM must be running, and the collector's computer account must be allowed to read the logs. You grant that by adding the collector's computer account to the **Event Log Readers** group on each source. On the sources of a source initiated subscription, you enable the Group Policy setting under **Computer Configuration > Administrative Templates > Windows Components > Event Forwarding** that configures the target **Subscription Manager** (Microsoft's policy text is "Configure the server address, refresh interval, and issuer certificate authority of a target Subscription Manager") and enter the collector's address. To forward the Security log from a source initiated subscription, Microsoft also says to add the **NETWORK SERVICE** account to the **Event Log Readers** group on the source. After the policy applies, which you can force with `gpupdate /force`, the source contacts the collector.

### Choosing what to collect

Every subscription has a **query** that says which events to copy. It is the same kind of query as a custom view, and you can build it with the same dialog. Collect only what you need, such as the restart events from Lesson 2 and selected Security events, and not whole logs. Copying everything fills the collector's disk and buries the events you care about. Plan the collector's capacity, and raise the maximum size of its Forwarded Events log, because that log receives events from every source. Its default is about 20 MB, small for many machines.

The **event delivery optimisation** setting controls how quickly events travel. **Normal** balances speed and network use. **Minimize Bandwidth** sends events in larger batches less often, which suits slow links. **Minimize Latency** sends events almost at once, which suits events you want to react to quickly.

### Creating and checking a subscription

In Event Viewer, choose **Subscriptions** in the left tree and then **Create Subscription**. Give it a name, choose **Collector initiated**, click **Select Computers** to add the sources, and click **Select Events** to choose the events. The check from the command line is `wecutil gs` followed by the subscription name, which prints its settings and the status for each source. When a source shows as active, read the **Forwarded Events** log on the collector.

A subscription normally collects events as they are written after it starts. Microsoft's subscription format has a `ReadExistingEvents` option that can bring in older events, but do not count on it: set the subscription up before you need it, because it cannot be relied on to help you investigate something that already happened. It also does not replace a proper log archive for long-term retention.

### When events do not arrive

Work down a short list. Check that WinRM is running on the source. Check that the collector's computer account is in **Event Log Readers** on the source. Check that the firewall allows WinRM, which listens on TCP 5985, between the two computers. Then open the subscription's **Runtime Status** in Event Viewer, which shows the error for each source. Most failures are one of the first three. When the Runtime Status shows an access error, the cause is nearly always the missing group membership. When it shows that the computer cannot be reached, suspect the firewall or a stopped WinRM service. Fix one thing at a time and watch the status after each, so you know which change worked, and remember that a subscription can take a few minutes to retry after you correct the problem.

### In practice

On each source computer, and on the collector if you use Minimize Bandwidth or Minimize Latency:

```cmd
winrm quickconfig
```

On the collector:

```cmd
wecutil qc
```

Create a subscription in Event Viewer: **Subscriptions > Create Subscription**. Name it **Unexpected restarts**, choose **Collector initiated**, click **Select Computers** to add the sources, then **Select Events** to choose the events to collect, for example System IDs `41, 1074, 6008`. Check its status with:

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
- Expecting events from before the subscription was created. It normally collects new events as they are written.

### Key ideas

- A subscription copies selected events from source computers to a collector, where they appear in the Forwarded Events log.
- WinRM carries the events and the Windows Event Collector service manages subscriptions.
- Collector initiated subscriptions list the sources on the collector. Source initiated subscriptions use Group Policy to point sources at the collector and suit large or changing estates.
- Run `winrm quickconfig` on the sources and `wecutil qc` on the collector. For collector initiated subscriptions, add the collector's computer account to Event Log Readers on each source.
- Collect only the events you need and size the Forwarded Events log for them.
- A subscription normally collects new events, and it is not a long-term archive.

### Key terms

- **Event subscription**: a rule that collects events from other computers.
- **Collector**: the computer that receives and stores forwarded events.
- **Source computer**: a computer whose events are forwarded.
- **Windows Event Collector (wecsvc)**: the service that manages subscriptions.
- **Forwarded Events**: the log on the collector that holds events from other computers.
