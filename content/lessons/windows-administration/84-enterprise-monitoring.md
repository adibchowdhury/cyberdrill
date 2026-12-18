# Module 84: Enterprise Monitoring

Most outages are not sudden. A disk fills over three weeks, a service crashes and restarts every night, a certificate counts down to its expiry date. Monitoring is the habit of measuring these things continuously, so that IT hears about a problem before the users do. This module teaches you what to measure on a Windows server estate, how the main monitoring platforms (System Center Operations Manager, PRTG, Zabbix and Azure Monitor) differ, how to set thresholds that raise useful alerts instead of noise, how to build dashboards people actually read, and how Azure Monitor collects data from servers.

## Lesson 1: What to monitor

Monitoring starts with a question: what would we need to know to keep this service running? The answer is rarely "everything". A server that reports a thousand numbers nobody reads is no better than a server that reports nothing.

### Key ideas
- **Availability** asks whether a thing is up. Is the host answering ping, is the web site returning a page, is the domain controller answering on its ports?
- **Performance** asks how well it is running: CPU use, available memory, disk space and disk latency, and network throughput.
- **Services and processes** matter because a server can be "up" while the one service it exists to run has stopped.
- **Logs and events** record errors that numbers miss, such as a failed backup job or repeated sign-in failures. The event log work in module 81 feeds monitoring directly.
- **Business-facing checks** (synthetic checks) test what a user does, such as loading the intranet home page or sending a test email, rather than testing a single component.
- A **baseline** is what normal looks like for that server. A file server at 70 percent CPU is a problem if it normally sits at 5 percent, and routine if it is a build server.
- Useful Windows performance counters include `\Processor(_Total)\% Processor Time`, `\Memory\Available MBytes`, `\LogicalDisk(*)\% Free Space` and `\LogicalDisk(*)\Avg. Disk sec/Read`.

### In practice
- Start with a short list for every server: ping, CPU, available memory, free disk space on each volume and the state of its key services. Add role-specific checks on top, such as replication health for a domain controller or queue length for a mail server.
- Read a counter by hand before you trust a tool to collect it:

```powershell
Get-Counter '\LogicalDisk(C:)\% Free Space'
Get-Counter '\Memory\Available MBytes' -SampleInterval 5 -MaxSamples 3
```

- Check a service the way a monitor would:

```powershell
Get-Service -Name Spooler, W32Time | Select-Object Name, Status, StartType
```

- Write down who depends on each server. The monitoring list should follow the services the business needs, not just the machines in the rack.

### Common mistakes
- Monitoring only whether the host answers ping. A hung application still replies to ping.
- Collecting every counter "just in case", then ignoring all of them.
- Forgetting the unglamorous things that cause real outages: certificate expiry, backup job success and time synchronization.
- Skipping the baseline, so nobody can tell whether a number is normal.

### Key terms
- **Monitoring**: measuring the health and performance of systems continuously.
- **Performance counter**: a named Windows measurement, read with `Get-Counter` or Performance Monitor.
- **Baseline**: the normal range of a measurement for a particular system.
- **Synthetic check**: a scripted test that behaves like a user, such as loading a page.
- **Availability**: whether a system or service is reachable and working.

## Lesson 2: Monitoring platforms

You can read counters by hand on one server. For fifty servers you need a platform that collects the data, stores it, evaluates rules and sends alerts. The choice is mostly about the size of the estate, the budget and the skills of the team.

### Key ideas
- **System Center Operations Manager (SCOM)** is Microsoft's on-premises monitoring product. It uses **management packs**, which are vendor-written bundles of knowledge about a product such as Windows Server, SQL Server or Active Directory: what to watch, the thresholds and the alerts. Agents on the servers report to management servers, and a database stores the results.
- **PRTG** (from Paessler) is a commercial monitoring tool built around **sensors**. Each sensor measures one thing, such as a ping, a disk or a web page. It is quick to install and licensed by the number of sensors.
- **Zabbix** is open-source monitoring. An agent on each host (or SNMP, or an agentless check) sends data to the Zabbix server. **Templates** hold the items, triggers and graphs for a type of host. There is no licence fee, and the cost is the time to run it.
- **Azure Monitor** is Microsoft's cloud monitoring service. It collects metrics and logs from Azure resources and, through an agent, from servers outside Azure as well. Lesson 5 covers it.
- Collection methods differ. **Agent-based** monitoring installs software on the server and gives rich detail. **Agentless** monitoring polls over the network using SNMP, WMI, WinRM or simple port checks and needs nothing installed on the target.
- Most platforms support **auto-discovery**, scanning a network range and adding the hosts and services they find.

### In practice
- Pick a platform by asking practical questions. How many servers? Are they all on-premises, or a mix with Azure? Who will maintain it? Does the team already know SCOM management packs, or would a lighter tool do?
- Avoid running two overlapping tools with two sets of alerts. If you must, decide which one pages the on-call engineer.
- Whatever you choose, give the monitoring system its own service account with the minimum rights it needs, and protect the account. A monitoring server can read a great deal about your network.
- Check that the monitoring system itself is monitored. If it stops, silence looks exactly like health.

### Common mistakes
- Choosing a tool because it has the longest feature list, then never using most of it.
- Installing agents everywhere with a domain administrator account.
- Leaving auto-discovery results unreviewed, so test machines and printers fill the alert list.
- Never monitoring the monitor.

### Key terms
- **SCOM**: System Center Operations Manager, Microsoft's on-premises monitoring product.
- **Management pack**: a SCOM bundle of monitoring rules for one product.
- **Sensor**: a single PRTG measurement.
- **Template**: a reusable set of checks and alerts applied to many hosts, as in Zabbix.
- **Agentless monitoring**: collecting data over the network without installing software on the target.

## Lesson 3: Thresholds and alerts

An alert is a message that asks a person to do something. If it does not need action, it should not be an alert. Teams that forget this suffer **alert fatigue**: so many warnings that the real one is ignored.

### Key ideas
- A **threshold** is the value at which a measurement becomes a problem, such as free disk space under 15 percent.
- Use two levels. A **warning** says "look at this soon". A **critical** alert says "act now". A disk at 85 percent used might be a warning, and at 95 percent a critical alert.
- A **duration** stops brief spikes from alerting. "CPU above 90 percent for 10 minutes" is a problem. "CPU above 90 percent for one second" is not.
- Alert on **symptoms people care about** (the web site is slow, the backup failed) and on **causes that will become symptoms** (the disk will be full in two days). Trend-based alerts, such as disk fill rate, give more warning than a fixed percentage.
- **Dependencies** prevent floods. If a router is down, every server behind it is unreachable, but you want one alert for the router and not fifty for the servers.
- **Routing** sends each alert to the right place: email for warnings, a pager or phone for critical alerts, a ticket for work that can wait. Many platforms support **escalation**, which tries the next person if nobody acknowledges the alert.
- **Maintenance windows** silence alerts for servers that are being patched on purpose.

### In practice
- The requirements for this module's ticket give a good starting set: disk over 85 percent, a stopped service, and a host that is down.
- Test every alert end to end. Fill a test volume, stop a non-critical service, or unplug a test host, and confirm that the right person receives a message that says what is wrong, where, and what to try first.
- Write the alert text for the person who gets it at 3 a.m. "Disk C: on FS01 is 92 percent full (threshold 85)" is useful. "Alert 4172" is not.
- Review alerts monthly. For each one that fired, ask whether anyone acted. If nobody did, change the threshold or remove the alert.

### Common mistakes
- Setting a threshold once and never revisiting it.
- Alerting on everything by email, so people create a mail rule that hides the lot.
- Using the same urgency for every alert.
- Testing only that the platform can send mail, and never testing a real failure.

### Key terms
- **Threshold**: the value at which a measurement triggers a warning or alert.
- **Alert fatigue**: ignoring alerts because too many of them are not useful.
- **Escalation**: passing an unacknowledged alert to another person or team.
- **Dependency**: a relationship used to suppress alerts that are only a result of another failure.
- **Maintenance window**: a period in which alerts for chosen systems are suppressed.

## Lesson 4: Dashboards

A dashboard shows the state of a service at a glance. Alerts tell you when to act, and dashboards tell you where to look and let you see problems that no alert covers.

### Key ideas
- Decide the **audience** first. A service desk wall display, an engineer's troubleshooting view and a monthly report for managers need different dashboards.
- Show **status first**: green, amber and red tiles for each service or site, with detail one click below.
- Use the **right chart**. A line shows change over time, such as CPU across a day. A single large number with a colour suits "servers down now". A table of the worst offenders, such as the five fullest disks, is often the most useful panel.
- Keep the number of panels small. A dashboard that needs scrolling is rarely read.
- Colour carries meaning, so use it consistently, and do not rely on colour alone, because some viewers cannot tell red from green. Add an icon or a label.
- **Reports** summarise a period: availability for the month, or how many alerts fired and how many were acted on. They support capacity planning and service reviews.
- Dashboards in SCOM, PRTG, Zabbix and Azure Monitor are all built from the same ideas: a data source, a query or sensor, a visual and a refresh interval.

### In practice
- Start with the question the dashboard must answer, for example "are all server roles healthy right now?" Build one panel for each part of that answer and remove everything else.
- Put the most important panel at the top left, where people look first.
- Show units and time ranges on every chart, such as "percent used, last 24 hours".
- Ask the people who will use it. If the service desk never looks at it, change it.

### Common mistakes
- Building a dashboard with every metric available and no clear question.
- Using many colours with no stated meaning.
- Showing only averages, which hide short serious spikes.
- Leaving a stale dashboard up that no longer matches the servers.

### Key terms
- **Dashboard**: a screen of panels showing current health.
- **Panel**: one chart, number or table on a dashboard.
- **Refresh interval**: how often a dashboard updates its data.
- **Report**: a summary of monitoring data for a period.
- **Capacity planning**: using trends to decide when more resources will be needed.

## Lesson 5: Azure Monitor

**Azure Monitor** is Azure's built-in monitoring service. It collects two kinds of data: **metrics** (numbers sampled over time, stored in a time-series database) and **logs** (records such as events and performance counters, stored in a **Log Analytics workspace**). It watches Azure resources automatically and can also monitor Windows servers in your own datacentre.

### Key ideas
- Azure resources send **platform metrics** to Azure Monitor with no setup. To see inside a virtual machine, such as event logs and performance counters, you install the **Azure Monitor Agent** (AMA). AMA replaced the older Log Analytics agent, which Microsoft has retired.
- A **data collection rule** (DCR) says what the agent collects (for example selected performance counters and Windows event log entries) and which workspace receives it. One rule can apply to many machines.
- Servers outside Azure can be connected through **Azure Arc**, which lets Azure treat them as resources and install the agent on them.
- **VM insights** gives ready-made performance and dependency views for virtual machines.
- You query logs with **Kusto Query Language** (KQL). A query starts with a table and pipes the result through operators.
- An **alert rule** has a condition (a metric threshold or a log query result), a scope (what it watches) and an **action group**. The action group says who is told and how: email, SMS, a voice call, a webhook or an automation runbook.
- **Workbooks** and Azure dashboards display the data.
- Collected data has a cost, and logs are billed by volume ingested and retained, so collect what you need.

### In practice
- A simple KQL query for low free space on Windows servers, using the `Perf` table:

```text
Perf
| where ObjectName == "LogicalDisk" and CounterName == "% Free Space" and InstanceName == "C:"
| where CounterValue < 15
| summarize arg_max(TimeGenerated, CounterValue) by Computer
```

- To monitor a server, create a workspace, create a data collection rule with the counters and events you need, and associate the rule with the machines. Then create an alert rule on the result and attach an action group that emails the on-call mailbox.
- Test the alert the same way as in lesson 3, and check that the email arrives.
- Review the workspace's data volume after a week and trim collection you do not use.

### Common mistakes
- Installing the agent but never creating a data collection rule, so no data arrives.
- Sending every counter and every event to the workspace and being surprised by the bill.
- Creating alert rules with no action group, so alerts fire silently.
- Assuming an alert condition works without testing it.

### Key terms
- **Azure Monitor**: the Azure service that collects metrics and logs and raises alerts.
- **Log Analytics workspace**: the store where Azure Monitor keeps log data.
- **Azure Monitor Agent (AMA)**: the agent that collects data from a machine.
- **Data collection rule (DCR)**: a definition of what to collect and where to send it.
- **KQL**: Kusto Query Language, used to query logs.
- **Action group**: the list of people and actions an alert notifies.
