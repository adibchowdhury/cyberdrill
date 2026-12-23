# Module 49: Log Analytics and Querying

Metrics tell you that something changed. Logs tell you what happened, when and who did it. This module covers where cloud logs live, how to get them into one place, how to ask them questions with Kusto Query Language (KQL) and CloudWatch Logs Insights, how to find failed sign-ins and errors, and how to keep log storage under control.

Throughout the module the example is a company called Contoso, which runs a Windows virtual machine named `vm-erp01` for its accounting application, a Key Vault named `kv-prod01` that holds its secrets, and a central Log Analytics workspace named `law-prod-uks` in the UK South region. Contoso is an example, not a real organisation.

## Lesson 1: Workspaces and diagnostic settings

It is Monday morning and a manager says that `vm-erp01` restarted at 2am and nobody knows why. To answer, you need a record of what happened at 2am. Cloud services do write such records, but they write them in many places: one set for the platform, one for each resource, one inside each virtual machine. Unless somebody gathered them into a single place that can be searched, the record is either gone or scattered. This lesson explains what kinds of log exist in Azure, where they are kept, and how to send them to a Log Analytics workspace so that a question like the manager's can be answered in minutes. By the end you should be able to connect a resource to a workspace and check that data is arriving.

### The three kinds of log in Azure

Azure produces three families of log, and knowing which one holds the answer is half of any investigation. The first is the **activity log**. It records **control-plane** operations, meaning actions taken on the resource itself rather than inside it: someone created a VM, restarted it, resized it, changed a firewall rule or deleted a storage account. Each entry names the operation, the time, the result and the caller, which is the user or application that asked for it. The activity log exists for every subscription automatically, with nothing to switch on, and Azure keeps its entries for 90 days.

The second family is **resource logs**. These record what happens inside a resource while it works: a Key Vault records each secret that was read and by whom, a storage account records each blob request, a firewall records each rule it matched. This is the **data plane**, the part of a service that does its everyday job, as opposed to the control plane that manages it. Resource logs are not collected by default. Until you ask for them they are simply not kept anywhere, and logs from before you asked cannot be recovered.

The third family is **guest operating system logs**. A virtual machine has its own operating system, and that system writes its own records: Windows has event logs such as System, Application and Security, and Linux has syslog. Azure cannot see these from outside, so a small program called the **Azure Monitor Agent** runs inside the VM and forwards them. The agent is told what to collect by a **data collection rule**, which lists the logs to gather and where to send them.

For the Monday-morning question, two of these matter. The activity log shows whether anybody restarted `vm-erp01` through the portal or a command. The guest log shows what Windows itself did, such as installing an update and restarting by itself. Neither alone is the full answer, which is why they need to sit side by side.

### Log Analytics workspaces and tables

A **Log Analytics workspace** is the place Azure gives you to store log data and ask questions of it. Think of it as a database dedicated to logs. Inside it, data is organised into **tables**, each holding one kind of record in rows with named columns. Activity log entries go into a table called `AzureActivity`. Windows event log entries go to `Event`. Heartbeat messages, which the agent sends every minute to say it is alive, go to `Heartbeat`. You query a workspace in Kusto Query Language, which the next lesson teaches.

A workspace is a shared resource, not private to the service that fills it. Azure Monitor, Microsoft Sentinel (Microsoft's security monitoring product) and Microsoft Defender for Cloud can all read from the same workspace. That is a reason to keep related logs together. If the activity log, the Key Vault logs and the VM logs for production all sit in `law-prod-uks`, one query can look across all of them. If every resource group has its own workspace, you cannot easily connect "who restarted the VM" with "what the VM logged", and you pay the overhead of managing many workspaces. Use separate workspaces only for a real reason, such as a legal requirement to keep one country's data in that country, or a team that must not be able to read another team's logs.

Access is a separate matter. Being able to read a resource does not let you read the workspace that holds its logs. Reading the workspace needs a role such as Log Analytics Reader, which is why a person can sometimes see a VM yet find the Logs page empty or refused.

### Diagnostic settings: choosing what to send and where

How do resource logs get into the workspace? Each resource has **diagnostic settings**, and a diagnostic setting is a rule that says: take these log categories and metrics from this resource and send them to these destinations. Without one, a resource's logs go nowhere.

You choose the log categories to send, either by naming categories one at a time or by picking a category group such as `allLogs`. You also choose the destinations. There are four. A Log Analytics workspace is the one you will use most, because it is searchable. A storage account is the cheapest place to keep logs for a long time when you rarely need to read them, such as an audit archive. An Event Hub is a streaming service used to pass logs to other tools, such as a security product outside Azure. A partner solution sends them straight to a third-party monitoring service. A single diagnostic setting can send to several destinations at once, and a resource can have up to five settings. For resources that live in one region, a storage account or Event Hub destination must be in the same region as the resource, whereas a workspace can be in another region.

Diagnostic settings also bring the activity log into a workspace. The portal only keeps the activity log for 90 days and offers limited searching. If you add a diagnostic setting at subscription level that sends the activity log to `law-prod-uks`, entries from then on are searchable with KQL in the `AzureActivity` table and stay for as long as the workspace retains them.

A choice that matters for cost is "all logs" against selected categories. Sending everything is simple and a sensible start on a quiet resource, but a busy resource such as a firewall or a Kubernetes cluster can produce enormous volumes. The lessons on retention and table plans later in this module come back to this.

### How logs flow, and how to check they arrived

Follow the diagram from left to right. The sources on the left, such as the Monitor agent on a VM, a Key Vault and the activity log, each produce records. A diagnostic setting, or the agent guided by its data collection rule, carries them to the workspace, where the tables fill up. From there an analyst can run a KQL query and read the result, and an alert rule can run a query on a schedule and notify an action group, which phones, emails or pages the on-call person, when it finds something such as a run of failed sign-ins. This lesson covers the first half, getting the data in; the rest of the module is about querying it.

{{visual:log-analytics-pipeline}}

After you set this up, never assume it works; check. Open the workspace in the portal, choose **Logs**, and run a short query such as `AzureActivity | take 10` or `Heartbeat | take 10`. The word `take` asks for any ten rows. If rows come back, the pipeline works. If the result is empty, the usual causes are that the diagnostic setting is missing or points at a different workspace, that the agent is not installed or its data collection rule is not attached to the VM, or that you simply have not waited long enough. A few minutes of delay between an event and its appearance in the workspace is normal.

### In practice

Contoso's administrator creates the workspace, then connects the Key Vault to it:

```bash
az monitor log-analytics workspace create \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --location uksouth

az monitor diagnostic-settings create \
  --name ds-to-law \
  --resource /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.KeyVault/vaults/kv-prod01 \
  --workspace law-prod-uks \
  --logs '[{"categoryGroup":"allLogs","enabled":true}]' \
  --metrics '[{"category":"AllMetrics","enabled":true}]'
```

The first command creates a workspace in a resource group, in the UK South region. The second creates a diagnostic setting called `ds-to-law`. `--resource` is the full identifier of the resource being monitored, `--workspace` names the destination, `--logs` turns on every log category in the `allLogs` group, and `--metrics` also sends the numeric metrics. Replace `<sub-id>` with the subscription's ID.

Then check that data is arriving. In the workspace, run `AzureActivity | take 10` and `Heartbeat | take 10`. Rows in `AzureActivity` show the activity-log setting works; rows in `Heartbeat` show a VM's agent is reporting. An empty `Heartbeat` for `vm-erp01` tells you the agent or its data collection rule needs attention, before you waste time querying logs that were never sent.

In AWS the same ideas have different names. **CloudTrail** records API calls and corresponds to the activity log. **CloudWatch Logs** collects application and operating system logs into **log groups**, and each log group holds **log streams**, one per source such as one instance.

### Common mistakes

- Assuming resource logs are on by default. They are not, and logs from before the setting existed cannot be recovered.
- Creating a workspace per resource group and then being unable to query across them.
- Sending a storage account or Event Hub destination to a different region from a regional resource. Azure requires them to match.
- Forgetting that the workspace needs the right access. A reader of a resource does not automatically read the workspace.

### Key ideas

- The activity log records control-plane actions, resource logs record activity inside a resource, and guest logs come from inside a VM through the Azure Monitor Agent.
- A Log Analytics workspace stores logs in tables and is queried with KQL. Related logs belong together so one query can cross them.
- A diagnostic setting routes a resource's logs and metrics to a workspace, storage account, Event Hub or partner solution. Resource logs exist only after one is created.
- The portal keeps the activity log for 90 days, so send it to a workspace to search it with KQL or keep it longer.
- Always test with a short query such as `Heartbeat | take 10`. In AWS, CloudTrail and CloudWatch Logs play the same roles.

### Key terms

- **Log Analytics workspace**: the Azure store and query engine for log data.
- **Diagnostic setting**: a rule that routes a resource's logs and metrics to a destination.
- **Activity log**: the record of control-plane operations on Azure resources.
- **Resource logs**: records of what happens inside a resource, collected only after a diagnostic setting asks for them.
- **Azure Monitor Agent**: the program inside a VM that forwards its operating system logs.
- **Data collection rule**: the instruction that tells the agent what to collect and where to send it.
- **Log group (AWS)**: a CloudWatch container for related log streams.
- **Table**: a named set of log records in a workspace, such as `AzureActivity`.

## Lesson 2: Writing basic KQL queries

Once logs are in a workspace, they are only useful if you can ask them a precise question: who restarted `vm-erp01` yesterday, how many failed sign-ins happened last night, which caller is making the most changes. The language you use for this in Azure is Kusto Query Language, or **KQL**. It is also used by Azure Data Explorer and Microsoft Sentinel, so the skill carries well beyond one screen. This lesson teaches you to read and write the queries you will use every day, so that you can start from a question and end with a short, correct table of rows.

### A query is a pipeline of steps

A KQL query starts with the name of a table and then passes its rows through a series of steps. Each step is joined to the previous one by the pipe character `|`, and each takes the rows it receives, does one thing to them and hands the result on. Think of a conveyor belt: the table puts every row on the belt, and each step removes rows, trims columns or adds something, until what reaches the end is the answer.

If you know SQL, notice the order. SQL starts with `SELECT` and puts the table in the middle. KQL starts with the table and the steps follow in the order they happen. That makes a query easy to read from the top down, and easy to debug: if the answer looks wrong, delete steps from the bottom one at a time until the output looks right, then work out which step changed it.

Before you filter anything, find out what the table holds. Run `AzureActivity | take 5`. The `take` step returns that many rows, in no particular order, which is enough to see the column names and typical values. Every table also has a column called `TimeGenerated`, the moment the record was created, and you will use it in nearly every query.

### The steps you need first

A small set of steps covers most daily work. `where` keeps only the rows that meet a condition. `project` chooses which columns to show and in what order, and drops the rest. `sort by` orders the rows, with `desc` for newest or largest first. `take` returns a number of rows. `extend` adds a new column that you calculate, for instance a duration. `top 10 by Operations` returns the ten rows with the biggest value, a shorter way to sort and then take. `summarize` groups rows and calculates a value for each group, and it is the step you will use most for counting.

For example, `summarize Operations = count() by Caller` produces one row per caller with the number of their rows in a new column called `Operations`. Without the `by` part, it produces a single row for the whole table. To count per hour instead, use `summarize count() by bin(TimeGenerated, 1h)`. The function `bin` rounds each time down to the start of its hour, so all records from the same hour land in the same group. Adding `| render timechart` at the end draws the result as a line chart, which is the quickest way to spot a sudden spike.

### Filtering by time, and comparing text

Always filter on time first, for example `where TimeGenerated > ago(24h)`. The function `ago()` gives a moment relative to now, so `ago(24h)` is 24 hours before this instant, `ago(7d)` is a week before. Putting this filter near the top makes the query faster and cheaper, because Azure does not have to read old data, and it matches what you are really asking. The portal also has a time-range picker that adds its own limit, so the two work together.

Comparing text has a few forms that catch beginners. `==` means exactly equal, including upper and lower case, so `"restart"` does not equal `"RESTART"`. `=~` means equal while ignoring case. `contains` matches a substring anywhere in the text, `startswith` matches only the start, and `has` matches a whole word, which is faster than `contains`. `in ("a", "b")` matches any value in a list. Numbers compare with `>`, `<`, `>=` and so on. Combine conditions with `and` and `or`.

Operation names in the activity log are stored in capitals, such as `MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION`, which is why the first example below uses `=~`.

### Reading a whole query

Look at this query step by step. It answers "who restarted a VM in the last day?":

```kusto
AzureActivity
| where TimeGenerated > ago(1d)
| where OperationNameValue =~ "MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION"
| project TimeGenerated, Caller, ResourceGroup, Resource, ActivityStatusValue
| sort by TimeGenerated desc
```

The belt starts with every row of `AzureActivity`. The first `where` keeps only the last day. The second keeps only restart operations. `project` keeps the five columns a person needs and discards dozens of others. `sort by TimeGenerated desc` puts the latest first. Order matters: if you wrote `project` before the second `where` and left out `OperationNameValue`, the filter would fail, because a column you dropped is gone for every later step.

### In practice

Contoso's help desk asks who has been changing things most in production this week. Count by caller and keep the top ten:

```kusto
AzureActivity
| where TimeGenerated > ago(7d)
| summarize Operations = count() by Caller
| top 10 by Operations
```

The result is a two-column table with the caller on the left and the number of operations on the right. A single caller with thousands of operations is usually an automation account, such as a deployment pipeline, rather than a person, and the next step is to check what it did.

To see activity over time instead, group into hours and draw it:

```kusto
AzureActivity
| where TimeGenerated > ago(1d)
| summarize Operations = count() by bin(TimeGenerated, 1h)
| render timechart
```

A flat line with one spike at 02:00 tells you something happened at that time. You would then return to the first query, narrowed to that hour, to see exactly what.

### Common mistakes

- Forgetting the time filter and scanning far more data than needed.
- Using `==` on text and getting no rows because the case differs. Use `=~`.
- Putting `project` before a step that needs a column it drops.
- Treating KQL as SQL. The table comes first and the steps follow. There is no `SELECT ... FROM`.

### Key ideas

- A KQL query is a table followed by steps joined with `|`, each working on the rows the one before produced.
- The first steps to learn are `where`, `project`, `sort by`, `take`, `extend`, `top` and `summarize`.
- Filter `TimeGenerated` first, using `ago()`. Count with `summarize count() by`, group times with `bin()`, and draw with `render timechart`.
- `==` is case-sensitive, `=~` is not. `contains`, `has` and `in` match parts or lists.
- Start by exploring a table with `take`, build the query one step at a time, and remove steps from the bottom to debug.

### Key terms

- **KQL**: Kusto Query Language, the query language of Log Analytics and Azure Data Explorer.
- **Operator**: one step in a query, such as `where` or `summarize`.
- **Pipe (`|`)**: passes the result of one step into the next.
- **`ago()`**: a function that gives a time relative to now, such as `ago(24h)`.
- **`summarize`**: groups rows and calculates values such as `count()`.
- **`bin()`**: rounds a value, usually a time, down to a bucket size so rows can be grouped.

## Lesson 3: CloudWatch Logs Insights

AWS keeps application and operating system logs in CloudWatch Logs, and it has its own query tool for them, called **CloudWatch Logs Insights**. If Contoso ran a second application on AWS, you would need to answer the same sort of question there: how many errors did the app log in the last hour, and when did they start? The query language is not KQL, but if you finished the last lesson the ideas will feel familiar, because it is also a pipeline of steps joined by `|`. This lesson teaches how logs are laid out in CloudWatch, how to write the main commands, and how to run a query from the console or the command line without paying for more scanning than you need.

### How CloudWatch Logs is organised

The two terms to learn first are **log group** and **log stream**. A log stream is a sequence of log events from one source, for example one EC2 instance or one container. A log group is a set of streams that belong together and share settings such as retention and access. Contoso's application might write to a log group named `/app/erp01`, and each server adds its own stream inside it. Every log event is stored with a timestamp and a message.

Two settings of the log group matter later. One is retention, how long events are kept, which the retention lesson covers. The other is the Region: log groups live in one AWS Region, and the console only shows you the Region you have selected. Many "my logs have disappeared" tickets turn out to be someone looking at the wrong Region, so check the Region selector before anything else when a query returns nothing.

### Running a query

To use Logs Insights you choose one or more log groups, set a time range and write a query. You are charged for the amount of log data the query scans, so both choices matter. Pick only the groups you need and the shortest time range that answers the question. The console shows how much data a query scanned after it runs, which is a useful habit to watch.

Logs Insights finds fields for you. Every event has `@timestamp`, `@message` (the whole text), `@logStream` and `@log` (the log group). If your application writes its logs as JSON, Insights also discovers the JSON fields, so a log line such as `{"level":"ERROR","user":"ana"}` gives you fields called `level` and `user` that you can use directly. Fields discovered by Insights are reachable by name; fields that Insights adds begin with `@`.

### The commands

The main commands are these. `fields` chooses the columns to show, like `project` in KQL. `filter` keeps only matching events, like `where`; it takes a condition such as `@message like /ERROR/`, where the text between slashes is a pattern, usually just a word to look for. `sort` orders the events, `limit` caps how many come back, and `stats` calculates counts and other totals, optionally `by` a field or by a time bucket such as `bin(5m)`. `parse` takes a piece of text out of the message and gives it a field name, for example to pull a user name out of a log line that is not JSON. Commands are joined by `|`.

If you have used KQL, here is the translation: `where` is `filter`, `project` is `fields`, and `summarize` is `stats`. The idea is the same. What changes is the spelling, and Insights has no table to name first, because the log groups you chose take that role.

### Finding out who did something in AWS

Application logs show what the program did. They do not show who changed the cloud account itself. For that AWS has **CloudTrail**, the equivalent of the Azure activity log. CloudTrail's event history keeps the past 90 days of management events in each Region, free to view, and you can search it from the console or the command line. If you want to query CloudTrail with Insights, set up a trail that sends its events to a CloudWatch log group.

CloudTrail answers questions about API calls: who rebooted an instance, who changed a security group. It cannot tell you what happened inside the instance. If the question is "why did the operating system restart", you need the instance's own logs, which is the same lesson as the Azure activity log against the guest log.

### In practice

Show Contoso's 20 most recent errors in the `/app/erp01` log group:

```text
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

Read it from the top: choose two columns, keep only events whose message contains ERROR, newest first, and stop after twenty. Next, count errors per five-minute bucket to see when the problem started:

```text
filter @message like /ERROR/
| stats count(*) as errors by bin(5m)
```

You can also start a query from the CLI. `start-query` returns a query id, and `get-query-results` collects the result once the query has finished:

```bash
aws logs start-query \
  --log-group-name /app/erp01 \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, @message | filter @message like /ERROR/ | limit 20'

aws logs get-query-results --query-id <query-id>
```

The start and end times are Unix times, the number of seconds since 1 January 1970, which is why the command uses `date +%s`. And to find who rebooted an EC2 instance in the past 90 days:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=RebootInstances
```

This returns the matching events, each with the user or role that made the call and the time. Remember to run it in the Region where the instance lives.

### Common mistakes

- Running a query over a huge time range and many log groups, then paying to scan it all.
- Looking in the wrong Region. Log groups and CloudTrail event history are per Region.
- Forgetting the slashes. A pattern in a `like` filter goes between them, as in `/ERROR/`.
- Expecting CloudTrail to show what happened inside the instance. It shows API calls only.

### Key ideas

- CloudWatch Logs holds events in log streams, grouped into log groups that share retention and access settings, per Region.
- Logs Insights queries chosen log groups over a time range, and you pay for the data scanned, so keep both tight.
- The main commands are `fields`, `filter`, `sort`, `limit`, `stats` and `parse`, joined with `|`. They correspond to KQL's `project`, `where`, `sort`, `take`, `summarize` and `parse`.
- CloudTrail records who made API calls and is the AWS equivalent of the activity log. Event history covers 90 days of management events per Region.
- From the CLI, `start-query` gives a query id and `get-query-results` returns the answer.

### Key terms

- **Log group**: a set of log streams that share retention and access settings.
- **Logs Insights**: the CloudWatch query tool for log groups.
- **`stats`**: the Insights command that aggregates, like `summarize` in KQL.
- **CloudTrail**: the AWS service that records API calls.
- **Log stream**: a sequence of log events from one source, such as one instance.

## Lesson 4: Finding failed sign-ins and errors

Most of the time you open the logs because of a ticket: someone cannot sign in, a server restarted, an application is throwing errors. The query language is the easy part. The harder part is knowing which log holds the answer, because the same event can leave traces in several places and each place tells part of the story. This lesson teaches you to start from the question, choose the right log, write the query, and present an answer that the reader can trust. We will use the Monday-morning ticket from the start of the module: `vm-erp01` restarted at 2am and nobody knows why.

### Start with the question, then choose the log

Match the question to the log that records it. Who changed or restarted a cloud resource through the portal, a command or a pipeline? That is the control plane, and the Azure activity log (CloudTrail in AWS) answers it. What did the operating system do, for example install an update or crash? That is the guest log, collected by the Azure Monitor Agent. On Windows the `Event` table holds the System and Application event logs. A separate table, `SecurityEvent`, holds Security events, but it is filled only when that collection has been set up, often through Microsoft Defender for Cloud or Microsoft Sentinel. On Linux the `Syslog` table holds system messages. Who failed to sign in to Azure or Microsoft 365? That is identity, and the Microsoft Entra sign-in logs answer it, in the `SigninLogs` table.

Be careful with the last one. Entra sign-in logs do not arrive in a workspace by themselves. You must create a diagnostic setting on Microsoft Entra ID that sends them there, and exporting them needs a Microsoft Entra ID P1 or P2 licence. If the table is empty, check that setup before you decide nobody failed to sign in.

### Windows events worth knowing

Windows labels each event with a numeric **event ID**, and a few of them solve a large share of "why did it restart" tickets. Event **1074** says a shutdown or restart was started by a process or a user, and it names the account and the program, and a reason. Event **6008** says the previous shutdown was unexpected. Event **41**, from the Kernel-Power source, says the system rebooted without shutting down cleanly first, typical of a crash or power loss. Event **4625** is a failed sign-in attempt on that machine, with a reason code, which lives in the Security log.

Reading them together gives a story. A 1074 entry by `NT SERVICE\TrustedInstaller` shortly before the reboot suggests a Windows update. A 1074 naming a named administrator's account suggests that person restarted it. A 41 with a 6008 and no 1074 suggests the machine crashed or lost power.

### Sign-in results

Each row in `SigninLogs` is one attempt to sign in, with the user, the application, the IP address and a result. `ResultType` is the result code and is stored as text, not as a number. `"0"` means success. Any other value is a failure, and `ResultDescription` says why, for example a wrong password or a blocked sign-in. A burst of failures against one account from many addresses, or many accounts from one address, is worth a closer look, which later lessons build on.

### Join the evidence and state how sure you are

The 2am ticket is a good example of why one log is not enough. The activity log tells you if anyone used the portal or a command to restart the VM. If it shows nothing, the restart did not come from the control plane. Event 1074 in the guest log then says whether the operating system started it, and by whom. Windows Update client events, in the same log, tell you if patching was the reason. Before you blame the platform itself, look at Resource Health and Service Health in the portal. Resource Health shows whether Azure considered the VM unavailable and why, and Service Health lists planned maintenance and incidents.

Keep the order of events straight, because causes come before effects. If the activity log shows a restart command at 01:58 and event 1074 shows the shutdown at 01:58 too, the two are the same event seen from two sides. If 1074 appears with no matching control-plane entry, the restart began inside the VM.

A good answer to the manager has four parts: the time, the actor, the action and the evidence. It also says how certain you are. "Event 1074 shows the account `svc-patch` started a restart at 02:03 after installing updates" is an answer. "It was probably patching" is a guess, and the next incident will repeat the question.

### In practice

Find why a Windows VM restarted overnight. The `in` list holds the three event IDs above:

```kusto
Event
| where TimeGenerated > ago(1d)
| where EventLog == "System" and EventID in (1074, 6008, 41)
| project TimeGenerated, Computer, EventID, RenderedDescription
| sort by TimeGenerated asc
```

Sorting oldest first lets you read the events as a timeline. Read down the column of event IDs and the descriptions: a 1074 followed by a restart is deliberate, a lone 41 is not.

For a ticket "I cannot sign in", group the failures by user and reason:

```kusto
SigninLogs
| where TimeGenerated > ago(24h)
| where ResultType != "0"
| summarize Failures = count() by UserPrincipalName, ResultDescription
| sort by Failures desc
```

For Linux servers, count failed SSH logins per machine:

```kusto
Syslog
| where TimeGenerated > ago(24h)
| where ProcessName == "sshd" and SyslogMessage has "Failed password"
| summarize Attempts = count() by Computer
```

Then write the ticket note: what you queried, what you found, and what you could not see. If `SecurityEvent` is not collected, say that, rather than saying there were no failures.

### Common mistakes

- Blaming "the platform" without checking Resource Health and Service Health for a maintenance event.
- Searching `SecurityEvent` when it is not collected, and deciding there were no failures.
- Reading one log in isolation. A reboot needs the control-plane log and the guest log together.
- Presenting a guess as a cause. Say "event 1074 shows the account X started the restart at 02:03", not "it was probably X".

### Key ideas

- Pick the log from the question: the activity log for who changed a resource, the guest logs for what the operating system did, and the Entra sign-in logs for who failed to sign in.
- Entra sign-in logs reach a workspace only after a diagnostic setting is created, and exporting them needs an Entra ID P1 or P2 licence.
- Windows events 1074, 6008 and 41 explain most restarts, and 4625 is a failed sign-in.
- In `SigninLogs`, `ResultType` is text and `"0"` is success.
- Join the logs in time order and report the time, actor, action and evidence, with how sure you are.

### Key terms

- **Resource Health**: Azure's view of whether a resource is available and why not.
- **Sign-in log**: the Entra ID record of each sign-in attempt and its result.
- **Event ID**: the number that identifies a type of Windows event.
- **Root cause**: the underlying reason an incident happened, backed by evidence.
- **`Syslog`**: the table holding Linux system log messages.

## Lesson 5: Retention and cost

Collecting every log forever sounds safe until the invoice arrives. Logs cost money twice: when they are taken in, which is called **ingestion**, and when they are kept for a long time. On the other side, throwing logs away too early means that when an incident is discovered three months later, the evidence is gone. A sound setup keeps what you will need for as long as you will need it and does not collect what nobody reads. This lesson explains what you pay for, how retention works in Log Analytics and CloudWatch, and how to find and reduce the biggest costs.

### What you pay for in Log Analytics

In Log Analytics the main charge is for ingestion, priced per gigabyte of data that enters the workspace. That is why a busy firewall or a verbose application can cost more than all your other logs together. Keeping data also costs: every table has a period during which data is kept for fast, full querying, and a total period, after which it is deleted. The exact prices change and differ by region and plan, so always read them from the current Azure Monitor pricing page rather than from a lesson. Some tables are free to ingest, such as `AzureActivity` and `Heartbeat`, which is one more reason to send the activity log to a workspace.

You can see which tables cost the most, and you should do this before changing anything. The `Usage` table records how much billable data each table received:

```kusto
Usage
| where TimeGenerated > ago(30d) and IsBillable == true
| summarize GB = sum(Quantity) / 1024 by DataType
| sort by GB desc
```

`Quantity` is measured in megabytes, so dividing by 1024 gives gigabytes. The top rows are where savings are. A table that costs a lot and that nobody queries is the best candidate.

### Retention: interactive and total

Each table has two retention numbers. **Interactive retention**, called analytics retention in the portal, is how long data stays in the fast tier where you can query it normally. By default it is 30 days for most tables, and a few tables keep 90 days. You can set it for the whole workspace and override it for individual tables. **Total retention** is how long the data stays at all, up to 12 years. Data between the end of interactive retention and the end of total retention sits in **long-term retention**, which costs much less to store but cannot be queried directly. When you need it, you either run a search job or restore it, as the last lesson of this module explains.

Shortening retention is not instant. When you reduce a table's total retention, Azure waits 30 days before removing the data, so that a mistake can be undone.

Choose a retention period from requirements, not habit. Security and audit logs are often kept for a year or more because rules or the incident process require it. Debug logs from an application rarely need more than a few weeks. Writing the periods down in a table and agreeing them with the security team prevents both waste and regret.

### Controlling volume

The biggest saving is not collecting what nobody uses. Three tools help. Choose log categories carefully in diagnostic settings, instead of "all logs" on every resource. Filter at the source with a transformation in the data collection rule, which drops unwanted rows or columns before they are billed. And send logs you must keep but rarely read to a storage account, which is far cheaper than a workspace.

A **daily cap** sets a maximum volume that a workspace takes in per day. When it is reached, ingestion of billable data stops until the daily reset, a time that differs per workspace and cannot be changed. A cap protects the budget, but while it is in effect nothing is logged, and that could be during an incident. Treat the cap as a last resort alongside an alert that tells you when it is near, and never use it to hide a source that is simply too noisy.

### Retention in AWS

CloudWatch Logs works the other way round: a new log group keeps its events forever by default. They stay, and are billed for storage, until you say otherwise. Setting a retention period on every log group is therefore one of the first clean-up jobs in an AWS account. Choose a value from the same requirements as in Azure, such as 30 days for application logs and longer for audit trails, and apply it to every group, including the ones that applications create automatically. For cheap long-term keeping, export or stream the logs to Amazon S3, and let them expire from CloudWatch after a short time.

### In practice

Contoso's administrator sets the workspace to keep 90 days, then lets the `SecurityEvent` table keep a year in total:

```bash
az monitor log-analytics workspace update \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --retention-time 90

az monitor log-analytics workspace table update \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --name SecurityEvent \
  --retention-time 90 \
  --total-retention-time 365
```

The first command sets the default interactive retention in days for the whole workspace. The second sets `SecurityEvent` to keep 90 days interactive and 365 days in total, so the last 275 days sit in long-term retention. In AWS, the application log group is limited to 30 days:

```bash
aws logs put-retention-policy \
  --log-group-name /app/erp01 \
  --retention-in-days 30
```

Run the `Usage` query above first, so you know which tables to look at, and record in the ticket what you changed and why.

### Common mistakes

- Leaving CloudWatch log groups on "never expire" and paying for years of debug output.
- Setting a daily cap with no alert, then finding the logs were off during an incident.
- Cutting retention below what compliance or the incident process needs.
- Collecting everything "just in case" without checking which tables cost the most.

### Key ideas

- Log Analytics bills mainly for ingestion per gigabyte, plus long retention. Check the pricing page for rates.
- Each table has interactive retention (30 days by default for most) and a longer total retention of up to 12 years. The part in between is cheaper and not directly queryable.
- Use the `Usage` table to find the costly tables before changing anything.
- Reduce volume by choosing categories, filtering at ingestion and archiving to storage. A daily cap is a last resort and stops logging.
- CloudWatch log groups keep events forever by default, so set a retention period on each.

### Key terms

- **Ingestion**: the data sent into a workspace, usually the main cost.
- **Retention**: how long data stays queryable.
- **Long-term retention**: cheaper storage for older data that is rarely queried.
- **Daily cap**: a limit on the data a workspace takes in each day.
- **Total retention**: how long data is kept in all, including the long-term part.

## Lesson 6: Joins, parse, mv-expand and cross-workspace queries

Basic queries filter and count one table. Real investigations soon need more. A failed sign-in log tells you the account, and a separate list tells you which accounts are administrators, so you want to combine them. A syslog message holds the attacker's address buried in a sentence, so you want to cut it out. A sign-in record lists three conditional access policies in one cell, so you want one row per policy. And the logs you need may live in more than one workspace. This lesson teaches the KQL tools for each of these, and, just as important, the traps that make a query return less than the truth without any error.

### Joining two tables

A **join** combines rows from two tables where a chosen column has the same value in both. Suppose one table holds failed sign-ins with a `UserPrincipalName` column, and another holds the names of your admin accounts. Joining on `UserPrincipalName` produces only the failed sign-ins that belong to admins. The syntax is `LeftTable | join kind=inner RightTable on Column`, where the table before the pipe is the left side.

The `kind=` decides which rows survive. With `inner`, only rows that have a match on both sides are kept. With `leftouter`, every left row is kept, and the right-side columns are empty where there is no match. With `leftanti`, you keep only left rows that have no match at all, which answers questions such as "which VMs did not send a heartbeat?". There are others, but these three cover most needs.

Now the trap. If you leave `kind` out, KQL uses `innerunique`, which first removes duplicate join keys from the left table and then does an inner join. For a left table with many rows per key, such as many sign-ins per user, this quietly returns far fewer rows than you expect, with no warning. Always write the kind explicitly. For speed, put the smaller table on the left and filter and `project` both sides before joining, so that less data is compared.

If you only want to add a few columns from a small table, `lookup` is a lighter alternative, and it is a good fit for enriching rows with a short list such as admin accounts or office locations.

### Naming things with let, and building small tables

A `let` statement gives a name to a value or a small table at the top of the query, followed by a semicolon. It lets the query read from top to bottom: define the list of admins, then use it. A table can be built by hand with `datatable`, giving column names and types and the rows in square brackets, as in the example below. This is how you bring a short list into a query without any other table.

### Pulling values out of text with parse

Many logs put useful information inside a sentence. A Linux syslog message for a failed login looks like `Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2`. The address is in there, but not in a column of its own, so you cannot count by it. The `parse` step fixes this. You describe the text around the value, and KQL cuts out the pieces and gives them names: `parse SyslogMessage with * " from " SourceIP " port " *`. The stars mean "anything", the quoted text marks where to cut, and `SourceIP` becomes a new column. The function `extract()` does the same with a regular expression, which is more flexible but harder to read.

Parsing only works if the messages share a shape. If some messages differ, the new column will be empty for those rows. Test on a few real rows with `take` before building anything on top.

### Dynamic columns and mv-expand

Some columns are not simple text or numbers. They hold structured data, usually JSON, and are of type **dynamic**. In `SigninLogs`, the `ConditionalAccessPolicies` column holds a list of every policy that applied, with each policy's name and result. You read a property with dot notation, such as `policy.displayName`. When the column is stored as text rather than as structured data, convert it first with `todynamic()` (or `parse_json()`), and wrap an extracted property in `tostring()` if you want to compare or group by it.

A list in a single cell is awkward to count. **`mv-expand`** solves this by turning a column that holds a list into one row per item. A sign-in with three policies becomes three rows, each identical except for the policy. After that, ordinary `where` and `summarize` steps work on each policy.

### Querying more than one workspace

Normally a query reads the workspace you opened. A **cross-workspace query** reads several, using `workspace("name")` to name each one and `union` to stack their rows together. You need read access to every workspace you name, and such queries are slower and can cost more, so use them only when the data really is split. A common good reason is a central security team that reads logs from workspaces owned by several regional teams. If you find yourself doing this often, the workspaces were probably split without a real reason, which is the point made in the first lesson.

### In practice

Find failed sign-ins by Contoso's admin accounts. The `datatable` builds the short list and `join` keeps only matching rows:

```kusto
let admins = datatable(UserPrincipalName: string)
[
    "ana.admin@example.com",
    "raj.admin@example.com"
];
SigninLogs
| where TimeGenerated > ago(24h) and ResultType != "0"
| join kind=inner admins on UserPrincipalName
| summarize failures = count() by UserPrincipalName, IPAddress
| sort by failures desc
```

Pull the source address out of failed SSH logins and count by address:

```kusto
Syslog
| where TimeGenerated > ago(24h)
| where SyslogMessage startswith "Failed password"
| parse SyslogMessage with * " from " SourceIP " port " *
| summarize attempts = count() by SourceIP
| sort by attempts desc
```

See which conditional access policies failed, one row per policy:

```kusto
SigninLogs
| where TimeGenerated > ago(24h)
| mv-expand policy = todynamic(ConditionalAccessPolicies)
| where tostring(policy.result) == "failure"
| summarize hits = count() by tostring(policy.displayName)
```

Find VMs that stopped reporting in either of two workspaces, one in UK South and one in North Europe. Any computer whose last heartbeat is older than 15 minutes is a suspect:

```kusto
union
    workspace("law-prod-uks").Heartbeat,
    workspace("law-prod-neu").Heartbeat
| summarize lastSeen = max(TimeGenerated) by Computer
| where lastSeen < ago(15m)
```

### Common mistakes

- Using the default join and losing rows without noticing.
- Joining two huge tables without filtering first, so the query times out.
- Using `parse` on messages that vary in format and getting empty columns. Check the results on a few real rows first.
- Forgetting that `ResultType` is text, so the comparison must be `!= "0"`, not `!= 0`.
- Querying many workspaces by default when one would do.

### Key ideas

- `join` combines two tables on a shared column. Always set `kind=`: `inner`, `leftouter` or `leftanti`. The default `innerunique` can silently drop rows.
- Put the smaller table on the left and filter both sides first. Use `lookup` to enrich rows from a small table, and `let` and `datatable` to name values and short lists.
- `parse` and `extract()` cut values out of text so you can count by them.
- Dynamic columns hold JSON. Read properties with dot notation, convert text with `todynamic()`, and use `mv-expand` to make one row per list item.
- `workspace()` with `union` queries several workspaces, but it needs access to each and is slower.

### Key terms

- **`join`**: combines rows from two tables that share a value.
- **`parse`**: extracts values from a text column using a pattern.
- **Dynamic column**: a column that holds JSON, a list or a property bag.
- **`mv-expand`**: turns a list in one row into one row per item.
- **Cross-workspace query**: a query that reads data from more than one workspace.

## Lesson 7: Table plans and logging cost

Ingestion is usually the largest part of a logging bill, and the lesson before showed how to find the costly tables. The next question is what to do about them without losing the logs you need. Not every log deserves the same treatment: a table that feeds alerts must be fast and fully searchable, while a table of verbose network records that someone reads once a quarter does not. Azure lets you match cost to value with **table plans** and several related tools. This lesson explains each, and when it helps and when it backfires.

### Table plans

Every table in a workspace has a **table plan**, which decides what you pay to ingest data and which features you get. New Azure tables default to the **Analytics** plan: full KQL, alerting, and the highest ingestion price. It is the right plan for tables that drive alerts, dashboards and day-to-day investigation.

The **Basic** plan is cheaper to ingest and is meant for troubleshooting data you search occasionally. Data stays available for queries for a short, fixed period of 30 days, supports a more limited set of queries on that one table, with no joins to other tables, and queries are charged by the amount of data they scan. The third plan, shown in the portal as **Auxiliary / Lake** and called Auxiliary in some tools, is for very large, verbose, rarely read data, such as network flow records, and is the cheapest to ingest. Queries are more limited still, and it is meant for storage and occasional search.

Not every table can use every plan. All tables support Analytics, but support for Basic and Auxiliary varies, so check the documentation for the table you have in mind before planning around it. Moving a table from Analytics to a cheaper plan also has consequences: alerts stop working for an Auxiliary table, and queries and summary rules that read it are billed separately.

### Searching and restoring old data

Total retention is separate from the plan. Data can stay in cheap long-term storage for years after its interactive period, but it cannot be queried in the usual way. Two tools bring it back. A **search job** runs a search over the old data and copies the matching records into a new table that you can then query normally. It suits questions like "find every record that mentions this IP address in the past two years". A **restore** brings back a whole time range of a table into a temporary table for full querying while you work, which suits a wider investigation. Both cost something, which is why you should not use them as a substitute for sensible retention.

### Summary rules and transformations

Two tools reduce volume without discarding information that matters. A **summary rule** runs a query on a schedule and saves the aggregated result in a new table. Instead of keeping a billion raw connection records for three years, you save a daily count per application and keep that for years, and let the detailed rows expire quickly.

A **transformation** is a query attached to a data collection rule that runs as records arrive, filtering out rows and removing columns before they are stored, so unwanted data is never billed. It is the most direct way to stop paying for debug records. The cost is that anything you filter out is gone for good, so apply it only to data nobody would need in an audit or an investigation.

### Commitment tiers

If a workspace ingests a steady, large volume of Analytics data, a **commitment tier** gives a lower price per gigabyte in return for paying for a fixed daily amount, starting at 100 GB a day. It applies only to Analytics ingestion, not to Basic or Auxiliary. Pick a tier from a typical month of data, not from one unusually busy day, or you pay for volume you do not use. If your volume later falls well below the tier, you still pay for the committed amount, so review it when the workload changes.

### The same idea in AWS

CloudWatch has a similar choice at log-group level, the **log class**. The Standard class has the full feature set. The class AWS used to call Infrequent Access, now renamed **Essentials**, has lower ingestion cost and fewer features: for example, metric filters are not available, though Logs Insights queries are. Storage and Insights query costs are the same in both classes; only the ingestion price differs. That makes it a good fit for debug output you rarely read but want to be able to search after an incident. The CLI still accepts `INFREQUENT_ACCESS` as a value, and `ESSENTIALS` is also accepted.

### In practice

List the ten most costly tables over 30 days before changing anything:

```kusto
Usage
| where TimeGenerated > ago(30d) and IsBillable == true
| summarize GB = round(sum(Quantity) / 1024, 1) by DataType
| sort by GB desc
| take 10
```

Suppose `ContainerLogV2`, container logs from Contoso's Kubernetes cluster, tops the list and is only read during troubleshooting. Move it to the Basic plan:

```bash
az monitor log-analytics workspace table update \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --name ContainerLogV2 \
  --plan Basic
```

Before you do, check that no alert rule, workbook or dashboard reads that table, because they need the Analytics plan. To drop debug records at ingestion instead, a transformation in the data collection rule uses a query on a table named `source`:

```kusto
source
| where SeverityLevel != "Debug"
```

For an AWS debug log group that is rarely read, create it with the cheaper class:

```bash
aws logs create-log-group \
  --log-group-name /app/erp01/debug \
  --log-group-class INFREQUENT_ACCESS
```

Finish by writing in the ticket which tables are large, what plan or filter you chose for each and why, and what retention you kept for compliance.

### Common mistakes

- Moving a table to Basic and then finding that an alert rule or workbook needed it on Analytics.
- Filtering at ingestion and discarding records that an audit or investigation later needs.
- Treating long-term retention as free. It costs less, but it is not free.
- Choosing a commitment tier from a single busy day instead of a typical month.

### Key ideas

- Each table has a plan: Analytics (full features, highest cost), Basic (cheaper, short query window, limited queries) or Auxiliary / Lake (cheapest, most limited). Support for the cheaper plans varies by table.
- Search jobs and restores bring back old data from long-term retention when you need it.
- Summary rules save aggregated results, and transformations drop unwanted records before they are billed.
- A commitment tier lowers the Analytics price per GB for a fixed daily volume, starting at 100 GB a day.
- In CloudWatch, the cheaper log class has fewer features and the same storage and query costs. Always find the costly tables first, and check what depends on a table before changing its plan.

### Key terms

- **Table plan**: the pricing and feature level of a table (Analytics, Basic or Auxiliary).
- **Search job**: a query that copies matching old records into a new table you can query.
- **Restore**: bringing a time range of archived data back for full querying.
- **Summary rule**: a scheduled query that saves aggregated results in another table.
- **Transformation**: a query in a data collection rule that filters records as they are ingested.
- **Commitment tier**: a daily data volume you pay for in advance at a lower rate per GB.
