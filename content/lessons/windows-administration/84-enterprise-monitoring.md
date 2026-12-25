# Module 84: Enterprise Monitoring

Most outages are not sudden. A disk fills over three weeks, a service crashes and restarts every night, a certificate counts down to its expiry date. Monitoring is the habit of measuring these things continuously, so that IT hears about a problem before the users do. This module teaches you what to measure on a Windows server estate, how the main monitoring platforms (System Center Operations Manager, PRTG, Zabbix and Azure Monitor) differ, how to set thresholds that raise useful alerts instead of noise, how to build dashboards people actually read, and how Azure Monitor collects data from servers. A small example company runs through the module: Contoso Ltd, with a file server called FS01, a domain controller called DC01 and an intranet web server called WEB01.

## Lesson 1: What to monitor

On Monday morning the finance team cannot save files. FS01's data disk filled up over the weekend, and it has been growing for three weeks. Every number needed to predict this was available, but nobody was looking at it. Monitoring is the answer to that situation: measuring the health of systems continuously, so a person is told about the problem while there is still time to act. By the end of this lesson you will be able to decide what to measure on a server, read a measurement by hand, and explain why a long list is not the same as a good one.

### Four kinds of questions

A server can be in trouble in four different ways, and a good monitoring plan asks one question for each. The first is **availability**: is the thing reachable and working at all? Does the server answer a network test, does the intranet return a page, does the domain controller answer on its ports? Availability is the simplest check and the one users notice first.

The second is **performance**: how well is it running? The core measurements are CPU use, free memory, free disk space, disk speed and network traffic. The third is **services and processes**. A server can be "up" while the single service it exists to run has stopped. FS01 answers a ping perfectly well with its file sharing service switched off, and a ping check would report it healthy.

The fourth is **logs and events**. Numbers miss errors that happen once: a failed backup job, a burst of failed sign-ins, a disk reporting bad blocks. Windows already records these, which is why the event log skills from module 81 feed monitoring directly. A monitoring platform can read the log and alert on a particular event ID.

### Measuring performance with counters

Windows measures its own behaviour with **performance counters**, named measurements organised by object. The name `\LogicalDisk(C:)\% Free Space` means "the percentage of free space on the logical disk C:". The ones you will use most are `\Processor(_Total)\% Processor Time` for CPU, `\Memory\Available MBytes` for free memory, `\LogicalDisk(*)\% Free Space` for every volume and `\LogicalDisk(*)\Avg. Disk sec/Read` for how long a disk takes to answer a read, which is a good sign of a struggling disk. You can read any counter by hand with the PowerShell cmdlet `Get-Counter`. It takes the counter name, and optionally `-SampleInterval` to say how many seconds to wait between readings and `-MaxSamples` to say how many readings to take.

Reading a counter yourself before you trust a tool to collect it is a good habit. If the counter name is wrong or the value is surprising, you find out immediately, not after a week of empty graphs.

### Why a baseline matters

A number only means something next to what is normal. FS01 at 70 percent CPU is alarming if it usually sits at 5 percent, because something is wrong. The same figure on a build server that compiles code all day is routine. The record of what normal looks like for one particular system is its **baseline**. You build one by collecting measurements for a few weeks, including the busy and quiet periods, and noting the usual range. Without it, every threshold you set later is a guess.

### Checking what users actually do

Component checks can all pass while the service is broken. The intranet server WEB01 may be up, with healthy CPU and memory, and still show an error page because it cannot reach its database. A **synthetic check**, also called a business-facing check, runs the thing a user does: it loads the intranet home page and looks for expected text, or sends a test email and confirms it arrives. A failed synthetic check is the strongest signal that someone is affected, so it makes a good first alert even though it tells you little about the cause. The component checks then help you find the cause quickly.

### Choosing a short list

Do not collect everything. A server that reports a thousand numbers nobody reads is no better than one that reports nothing, and every extra measurement costs storage, attention and often licence money. Start with a short list for every server: availability, CPU, free memory, free space on each volume and the state of its key services. Then add checks for its role, such as replication health for DC01 or queue length for a mail server. Finally, include the unglamorous things that cause real outages: when certificates expire, whether backups succeeded, and whether the clock is synchronised, because Active Directory sign-in breaks when clocks drift too far apart. Let the list follow the business: write down which services people depend on and monitor those first.

### In practice

- Start with the short list on every server, then add role-specific checks.
- Read a counter by hand before you trust a tool to collect it. This reads free space on C: and then takes three memory readings five seconds apart:

```powershell
Get-Counter '\LogicalDisk(C:)\% Free Space'
Get-Counter '\Memory\Available MBytes' -SampleInterval 5 -MaxSamples 3
```

The output lists a timestamp and a `CounterSamples` value. A `% Free Space` value of 12.4 means the disk is nearly full.

- Check a service the way a monitor would:

```powershell
Get-Service -Name Spooler, W32Time | Select-Object Name, Status, StartType
```

`Status` shows `Running` or `Stopped`, and `StartType` shows whether the service starts automatically. A service that is `Stopped` with an `Automatic` start type is a service that should be running and is not.

- Write down who depends on each server. The monitoring list should follow the services the business needs, not just the machines in the rack.

### Common mistakes

- Monitoring only whether the host answers ping. A hung application still replies to ping.
- Collecting every counter "just in case", then ignoring all of them.
- Forgetting the unglamorous things that cause real outages: certificate expiry, backup job success and time synchronisation.
- Skipping the baseline, so nobody can tell whether a number is normal.

### Key ideas

- Ask four questions about every server: is it reachable, how is it performing, are its services running, and what do its logs say.
- Performance counters are named Windows measurements, read with `Get-Counter`.
- A baseline records what normal looks like, so thresholds are not guesses.
- Synthetic checks test what a user does and give the strongest sign that people are affected.
- Keep the list short and follow the services the business needs, including certificates, backups and time.

### Key terms

- **Monitoring**: measuring the health and performance of systems continuously.
- **Performance counter**: a named Windows measurement, read with `Get-Counter` or Performance Monitor.
- **Baseline**: the normal range of a measurement for a particular system.
- **Synthetic check**: a scripted test that behaves like a user, such as loading a page.
- **Availability**: whether a system or service is reachable and working.

## Lesson 2: Monitoring platforms

You can read counters by hand on one server. Contoso has forty. Someone has to collect the readings every minute, store them so you can see last month, compare them to rules, and send a message when a rule is broken. That is the job of a monitoring platform. By the end of this lesson you will know how four common platforms work, what separates agent-based from agentless collection, and how to choose between them for a given company.

### What every platform has to do

Whatever the product, the same four parts appear. Something **collects** measurements from each target. Something **stores** them so trends can be seen. Something **evaluates** them against rules. Something **notifies** people when a rule is broken. The products differ in how those parts are built, what they cost, and how much of the knowledge about Windows, SQL Server or Active Directory they bring with them. Keep the four parts in mind when you compare tools, because a vendor's feature list is easier to judge when you ask of each item which of the four jobs it does. A pretty graph is part of storing and showing data. It does not replace evaluating rules and telling a person, and a platform that only draws graphs leaves the watching to you.

### Agents and agentless collection

There are two ways to collect. **Agent-based** monitoring installs a small program, the agent, on every server. The agent reads local counters, logs and services and sends them to the platform. It gives rich detail and keeps working through some network problems, but you must install, update and secure it everywhere. **Agentless** monitoring installs nothing on the target. The platform asks over the network, using SNMP (a standard protocol that network devices answer), WMI or WinRM (Windows management interfaces), or just opens a port to see if it answers. It is quick to start and suits devices where you cannot install software, such as switches and printers, but it sees less and depends on the network path.

### The four platforms

**System Center Operations Manager (SCOM)** is Microsoft's on-premises monitoring product. Agents on servers report to **management servers**, which store results in a database. Its distinctive feature is the **management pack**: a bundle written by the product's vendor that describes what to watch for a product such as Windows Server, SQL Server or Active Directory, including the thresholds and the alerts. You import the pack and get expert monitoring without writing it yourself. SCOM suits a large Microsoft-heavy estate with staff who can run it.

**PRTG**, from Paessler, is a commercial tool built around **sensors**. Each sensor measures one thing, such as a ping, a disk or a web page. It installs quickly and is licensed by the number of sensors, so a small team can be running in an afternoon, and the cost grows as you monitor more.

**Zabbix** is open-source monitoring. An agent on each host, SNMP or an agentless check sends data to the Zabbix server. **Templates** hold the items to collect, the triggers that raise problems and the graphs for a type of host, and you apply a template to many hosts at once. There is no licence fee, but you pay in time to build and maintain it.

**Azure Monitor** is Microsoft's cloud service. It collects data from Azure resources automatically and, through an agent, from servers elsewhere. Lesson 5 covers it.

### Discovering what you have

Most platforms offer **auto-discovery**: you give a network range and the platform scans it, finds hosts and services, and adds them. This is convenient for a first inventory. It also finds things nobody meant to monitor, such as a test laptop or a printer, so review the results and keep only what belongs. Discovery also goes stale: servers are added and retired, so run it again from time to time and compare the result with your list. A host that appears in the platform but no longer exists will raise a permanent "down" alert, and a host that exists but was never added is the one that will fail without anyone being told. Treat the discovered list as a draft to be checked against your inventory, not as the truth.

### Choosing

The choice comes down to practical questions. How many servers are there? Are they all on-premises, or a mix with Azure? Who will maintain the platform, and what do they already know? A small company with ten servers and no dedicated monitoring staff is better served by a light tool such as PRTG than by SCOM. A large organisation with Microsoft products and a team that knows management packs may find SCOM the better fit. A company on a tight budget with Linux skills may prefer Zabbix. A company already moving workloads into Azure will use Azure Monitor whatever else it runs.

Avoid two tools with two sets of alerts for the same servers. If you must run both, decide which one contacts the on-call engineer, or two people will answer the same alert. Give the platform its own service account with only the rights it needs, because a monitoring server can see a great deal about your network. And monitor the monitor. If the platform stops, silence looks exactly like health, so something else should alert when the platform stops reporting.

### In practice

- Pick the platform by asking the practical questions above, and write down the answers. For Contoso's forty servers, a mix of on-premises and a few Azure machines, a quick test of two tools usually settles it.
- Create the platform's service account with the minimum rights, protect its password, and never use a domain administrator account for agents.
- Run auto-discovery against one network range, then review every host it found before you let it alert.
- Add a check, in a second system or an external service, that raises an alert if the monitoring platform itself stops reporting.

### Common mistakes

- Choosing a tool because it has the longest feature list, then never using most of it.
- Installing agents everywhere with a domain administrator account.
- Leaving auto-discovery results unreviewed, so test machines and printers fill the alert list.
- Never monitoring the monitor.

### Key ideas

- Every platform collects, stores, evaluates and notifies.
- Agent-based collection gives detail but needs software on each server. Agentless collection uses SNMP, WMI, WinRM or port checks and needs nothing installed.
- SCOM uses management packs from vendors, PRTG uses sensors and is licensed by their number, Zabbix is open source and uses templates, and Azure Monitor is Microsoft's cloud service.
- Choose by estate size, where the servers run, budget and the team's skills.
- Give the platform a limited service account, and monitor the monitor.

### Key terms

- **SCOM**: System Center Operations Manager, Microsoft's on-premises monitoring product.
- **Management pack**: a SCOM bundle of monitoring rules for one product.
- **Sensor**: a single PRTG measurement.
- **Template**: a reusable set of checks and alerts applied to many hosts, as in Zabbix.
- **Agentless monitoring**: collecting data over the network without installing software on the target.

## Lesson 3: Thresholds and alerts

On its first week with a new platform, Contoso's monitoring sent 600 emails. By Friday the admins had made a mail rule that moved all of them to a folder, and on Saturday the one email that mattered went in with the rest. This is **alert fatigue**: so many messages that are not useful that people stop reading all of them. An alert is a message that asks a person to do something. If it does not need action, it should not be an alert. By the end of this lesson you will be able to choose thresholds, avoid floods, route alerts to the right person and test the result.

### Thresholds, warnings and criticals

A **threshold** is the value at which a measurement becomes a problem, such as free disk space below 15 percent. Use two levels. A **warning** says "look at this soon": FS01's data disk at 85 percent used. A **critical** alert says "act now": the same disk at 95 percent. The warning gives you time to extend the disk during the working day, and the critical alert exists in case the warning was missed.

A threshold on its own is too twitchy. CPU touches 100 percent for a second whenever a program starts, and no one needs to be told. Adding a **duration** fixes this: "CPU above 90 percent for 10 minutes" is a real problem, and "above 90 percent at one instant" is not. Most platforms let you say how many consecutive readings must be bad before the alert fires.

### Alert on what people care about, and on what is coming

There are two good things to alert on. The first is a **symptom** people notice: the intranet is slow, the backup failed, nobody can sign in. The second is a **cause that will become a symptom**: the disk will be full in two days. A fixed percentage cannot know how fast a disk is filling. A disk at 80 percent that grows by 1 percent a week is safe. A disk at 80 percent that grows by 5 percent a day is a few days from an outage. An alert based on the **trend**, such as the time left until the disk fills, gives more warning and fewer false alarms than a single percentage.

### Preventing floods with dependencies

If a router goes down, every server behind it is unreachable. You want one alert for the router, not fifty for the servers. A **dependency** tells the platform that the servers depend on the router, so when the router is down it suppresses the alerts that follow from it. Without dependencies, a single failure produces a storm that hides the real cause among the noise. The same idea works inside one server: if the network card is down, the alerts for its services and its web page are only consequences, so the platform should report the card. When you set up checks, draw a small map of what depends on what, such as the switch, then the server, then the service, then the web page, and tell the platform about it. It takes an hour and saves a long night when something at the bottom of the map fails.

### Sending the alert to the right place

**Routing** decides who receives each alert and how. A warning might be an email or a ticket that can wait until morning. A critical alert should contact someone immediately, by pager, phone call or text message. **Escalation** adds a second step: if nobody **acknowledges** the alert (replies to say they are handling it) within, say, fifteen minutes, it goes to the next person. Without escalation, an alert sent to one person who is asleep is silently lost.

During planned work, you do not want alerts for servers you are patching on purpose. A **maintenance window** suppresses the alerts of selected systems for a period. Set it before the work and make sure it ends, or the servers remain unmonitored.

### Writing alerts and testing them

Write the message for the person who reads it at 3 a.m. with no context. "Disk C: on FS01 is 92 percent full (threshold 85 percent)" says what is wrong, where, and by how much. "Alert 4172" says nothing. Add the first step to try, or a link to the runbook.

Think too about who is on call and when. An alert that goes to a person who is not working at that hour is the same as no alert. Decide, for each level, whether it may wait until morning, and keep that decision written down where the whole team can read it. Then test the whole path. Fill a test volume, stop a harmless service or switch off a test host, and confirm that the right person receives a message that is clear. Testing only that the platform can send an email proves nothing about a real failure. Finally, review alerts every month. For each one that fired, ask whether anyone acted. If nobody did, change the threshold or remove the alert.

### In practice

- The requirements for this module's ticket give a good starting set: disk over 85 percent, a stopped service and a host that is down.
- Set a warning at 85 percent and a critical alert at 95 percent for disk use, each with a duration of at least a few readings.
- Route warnings to email or tickets and criticals to the on-call phone, with an escalation step.
- Test every alert end to end, from the failure to the message arriving.
- Review the month's alerts and remove those nobody acted on.

### Common mistakes

- Setting a threshold once and never revisiting it.
- Alerting on everything by email, so people create a mail rule that hides the lot.
- Using the same urgency for every alert.
- Testing only that the platform can send mail, and never testing a real failure.

### Key ideas

- An alert should need an action. Too many useless alerts cause alert fatigue.
- Use a warning and a critical level, and require a duration so short spikes do not fire.
- Alert on symptoms users notice and on trends that will become symptoms, such as time until a disk is full.
- Dependencies suppress follow-on alerts, so one failure gives one alert.
- Routing and escalation make sure the right person is told, and maintenance windows silence planned work.
- Write alerts so a stranger can act on them, test them with real failures and review them monthly.

### Key terms

- **Threshold**: the value at which a measurement triggers a warning or alert.
- **Alert fatigue**: ignoring alerts because too many of them are not useful.
- **Escalation**: passing an unacknowledged alert to another person or team.
- **Dependency**: a relationship used to suppress alerts that are only a result of another failure.
- **Maintenance window**: a period in which alerts for chosen systems are suppressed.

## Lesson 4: Dashboards

Alerts tell you when to act. They do not show you the whole picture, and they say nothing when everything is quietly drifting the wrong way. A **dashboard** is a screen of panels that shows the state of your services at a glance, so you can see where to look and notice problems no alert covers. By the end of this lesson you will be able to design a dashboard for a particular audience, choose the right chart for each question, and tell a dashboard from a report.

### Start with who is looking and what they decide

A dashboard that tries to serve everyone serves no one. A service desk wall display needs to answer "is anything broken right now?" in two seconds from across the room. An engineer troubleshooting FS01 needs detail: disk latency, the busiest processes, recent errors. A manager's monthly summary needs a trend and a total. Each is a different dashboard. So the first step is to write down the audience and the one question the dashboard must answer, for example "are all of Contoso's server roles healthy right now?" Every panel then has to earn its place by helping answer that question.

### Status first, detail one click away

The top of an operations dashboard should show status: a green, amber or red tile for each service or site. Someone glancing at it sees immediately whether anything needs attention. The detail, such as the graph behind a red tile, sits one click below. Put the most important panel at the top left, where people look first, and keep the number of panels small. A dashboard that needs scrolling is rarely read to the end. For Contoso, the top row might hold one tile each for file services, sign-in, the intranet, email and backup. Clicking the red tile for file services would open FS01's disk space, disk latency and recent errors, which are the details an engineer needs to start work.

### Choosing the right chart

Different questions suit different visuals. A **line chart** shows how something changes over time, such as CPU across a day, and lets you see when a problem began. A single large number with a colour suits a count that matters now, such as "servers down: 0". A **table of the worst offenders**, for example the five fullest disks, is often the most useful panel of all, because it points straight at the work to do. Give every chart a unit and a time range, such as "percent used, last 24 hours", so nobody has to guess.

Be careful with averages. A server at 100 percent CPU for two minutes in an hour averages to a harmless number, yet users felt a slow system for those two minutes. Showing the maximum, or a high percentile, alongside the average reveals short serious spikes.

### Colour that everyone can read

Colour carries meaning, so use it consistently: red means act, amber means watch, green means fine, everywhere. Do not rely on colour alone, because some people cannot tell red from green. Add an icon or a text label, such as "OK", "Warning" and "Critical". Do not use many colours with no stated meaning, because the eye will look for a signal that is not there. Be just as careful with thresholds on the colours: if a tile turns amber at a different value than the alert fires at, people will see amber with no alert and wonder which is right. Use the same numbers on the dashboard and in the alert rules.

### Building one panel, step by step

Suppose the service desk wants to know which disks are about to fill. Start with the question: "which volumes have less than 15 percent free space right now?" The data source is the free-space counter you met in lesson 1. The query keeps only the volumes below the line and sorts them with the fullest first. The visual is a table, because the answer is a short list of names and numbers, with one column for the server, one for the volume and one for the percentage free. The refresh interval is a few minutes, because disks do not change second by second, and refreshing faster only adds load. You then colour the percentage amber below 15 and red below 5, and add the same numbers to the alert rules. The result is one panel that answers one question, and you can build the next the same way.

### Dashboards and reports

A **report** summarises a period instead of showing the present: availability for last month, how many alerts fired and how many were acted on, how much disk each server used and how fast it grew. Reports feed **capacity planning**, which means using trends to decide when more disk, memory or servers will be needed, and they support service reviews with the business. The dashboards in SCOM, PRTG, Zabbix and Azure Monitor are built from the same ingredients: a data source, a query or sensor, a visual and a **refresh interval** that says how often it updates.

### In practice

- Write the question first, then build one panel for each part of the answer and delete everything else.
- Put the status tiles at the top left and the worst-offenders table beside them.
- Label every chart with its unit and time range.
- Show the maximum next to the average for CPU and disk latency.
- Ask the people who will use it. If the service desk never looks at it, change it.
- Review the dashboard when servers are added or retired, so it never shows machines that no longer exist.

### Common mistakes

- Building a dashboard with every metric available and no clear question.
- Using many colours with no stated meaning.
- Showing only averages, which hide short serious spikes.
- Leaving a stale dashboard up that no longer matches the servers.

### Key ideas

- Decide the audience and the one question before choosing panels.
- Put status tiles first, with detail one click below, and keep the number of panels small.
- Use lines for change over time, a big number for a current count, and a table for the worst offenders.
- Use colour consistently and add labels so it does not carry the meaning alone.
- Dashboards show now. Reports summarise a period and support capacity planning.

### Key terms

- **Dashboard**: a screen of panels showing current health.
- **Panel**: one chart, number or table on a dashboard.
- **Refresh interval**: how often a dashboard updates its data.
- **Report**: a summary of monitoring data for a period.
- **Capacity planning**: using trends to decide when more resources will be needed.

## Lesson 5: Azure Monitor

Contoso keeps most servers on-premises but has started moving some workloads to Azure. It wants one place to see all of them, and it does not want to build a monitoring platform from scratch. **Azure Monitor** is Azure's built-in monitoring service, and it can watch machines in Azure and machines in your own datacentre. By the end of this lesson you will understand what it collects, how data gets from a server into it, how to query that data, and how an alert reaches a person.

### Metrics and logs

Azure Monitor collects two kinds of data. **Metrics** are numbers sampled over time, such as CPU percentage, stored so they are quick to chart and to alert on. **Logs** are records: events, performance counters, and text. They are kept in a **Log Analytics workspace**, a store you create in your subscription, and you search them with queries. Azure resources send their platform metrics to Azure Monitor with no setup, so a new Azure virtual machine shows CPU and network graphs on its first day.

What the platform sees from outside has limits. For an Azure VM, it can see the host's measurements but not what happens inside the guest operating system, such as the Windows event log or a particular counter. To see inside, you need an agent on the machine.

### The agent and data collection rules

The **Azure Monitor Agent (AMA)** is the program that collects data from inside a machine and sends it to Azure Monitor. Microsoft calls it the supported agent for collecting guest operating system data and treats the older Log Analytics agent as legacy, with a migration guide, so use AMA for new work. It runs on VMs in Azure, in other clouds and on-premises.

Installing the agent does not collect anything by itself. What it collects is decided by a **data collection rule (DCR)**. A DCR says which data to collect, for example selected performance counters and Windows event log entries, and where to send it, such as a particular workspace. You associate the rule with machines, and the agent fetches it and checks for updates periodically. One rule can apply to hundreds of machines, which means a single change updates them all. Microsoft's documentation describes the DCR as configuration, not a place data passes through: the rule instructs, and the agent and the service do the work.

Servers outside Azure, such as Contoso's on-premises FS01, are connected through **Azure Arc**, which represents them in Azure as resources so the agent and the rules can be applied in the same way. Azure Arc is the subject of module 78. **VM insights** is a ready-made feature that gives performance and dependency views for virtual machines without you building the charts.

### Querying logs with KQL

You search the workspace with **Kusto Query Language (KQL)**. A query starts with the name of a table and sends the result through a series of steps joined by the pipe character `|`, much like PowerShell. Performance counters collected by the agent arrive in a table called `Perf`. The query below finds C: drives whose most recent reading shows less than 15 percent free space:

```text
Perf
| where ObjectName == "LogicalDisk" and CounterName == "% Free Space" and InstanceName == "C:"
| summarize arg_max(TimeGenerated, CounterValue) by Computer
| where CounterValue < 15
```

Read it line by line. The first line picks the table. The second keeps only the rows for the C: drive's free-space counter. The third groups the rows by computer and, for each, keeps the row with the latest `TimeGenerated`, along with its value, using the `arg_max` function that Microsoft documents for returning the row that maximises an expression. The fourth keeps only the computers whose latest value is below 15. The order matters: if you filtered for low values first, a disk that was low yesterday and has since been cleaned up would still appear, because its last low reading would be the latest one left. The result is one line per server in trouble right now.

### From a query to an alert

An **alert rule** combines the resources it watches (its scope, such as a workspace or a VM) with a condition (a metric above a threshold, or the result of a log query). You attach an **action group** to it, which says who is told and how. Microsoft lists notifications such as email, SMS and push messages, and automation such as runbooks, webhooks and Azure functions. When the condition is met the alert fires and runs the action group, and when the condition clears the alert is marked resolved. If a rule watches several resources, it is evaluated for each one separately. A rule with no action group still fires, but nobody is told, which is why it is a common mistake.

Display is done with **workbooks**, which are interactive reports built from queries, and with Azure dashboards. All of it follows the ideas of lesson 4.

### Watching the cost

Logs are billed by the amount of data **ingested** and how long it is **retained**. A workspace that receives every counter every few seconds from every server can be a surprise on the invoice. Collect what you need, choose sensible sampling intervals, and review the data volume after the first week. A counter sampled every 15 seconds produces four times as much data as one sampled every minute, and for slow-moving values such as free disk space a reading every few minutes tells you the same thing. The workspace also lets you choose how long data is kept, and older data can be kept for less. Decide how long each kind of data is useful before you accept the default.

### In practice

To monitor a server:

1. Create a Log Analytics workspace.
2. Create a data collection rule that collects the counters and events you need and sends them to the workspace.
3. Associate the rule with the machines, which installs the agent where needed. For FS01, connect it with Azure Arc first.
4. Create an alert rule on the KQL result above, with an action group that emails the on-call mailbox.
5. Test the alert by filling a test volume, and confirm that the email arrives.
6. After a week, check the workspace's data volume and remove collection you do not use.

### Common mistakes

- Installing the agent but never creating a data collection rule, so no data arrives.
- Sending every counter and every event to the workspace and being surprised by the bill.
- Creating alert rules with no action group, so alerts fire silently.
- Assuming an alert condition works without testing it.

### Key ideas

- Azure Monitor collects metrics (time-series numbers) and logs (records kept in a Log Analytics workspace).
- Azure resources send platform metrics automatically. To see inside a machine, install the Azure Monitor Agent.
- A data collection rule says what the agent collects and where it goes, and one rule can apply to many machines.
- Servers outside Azure join through Azure Arc.
- KQL queries start with a table and pipe results through steps.
- An alert rule combines a scope and a condition, with an action group attached, and logs cost money by the data ingested and stored.

### Key terms

- **Azure Monitor**: the Azure service that collects metrics and logs and raises alerts.
- **Log Analytics workspace**: the store where Azure Monitor keeps log data.
- **Azure Monitor Agent (AMA)**: the agent that collects data from a machine.
- **Data collection rule (DCR)**: a definition of what to collect and where to send it.
- **KQL**: Kusto Query Language, used to query logs.
- **Action group**: the list of people and actions an alert notifies.
