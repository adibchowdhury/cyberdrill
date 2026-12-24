# Module 49: Log Analytics and Querying

Metrics tell you that something changed. Logs tell you what happened, when and who did it. When the ERP server goes down at 2 am, the question your manager asks is not "what was the CPU doing?" but "was it us, Windows updates, or the platform?", and only the logs can answer that. This module covers where cloud logs live, how to get them into one place, how to ask them questions with Kusto Query Language (KQL) and CloudWatch Logs Insights, how to find failed sign-ins and the cause of a restart, and how to keep the cost of storing logs under control. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: Workspaces and diagnostic settings

A cloud environment produces a constant stream of records: someone restarts a virtual machine, a firewall blocks a connection, Windows writes an error. Each record is useful on its own, but only if you can find it later. If every resource keeps its own records in its own place, answering "what happened at 2 am?" means visiting a dozen places, and some of those places will have thrown the records away. By the end of this lesson you should know the three kinds of log Azure produces, where they are stored, and how to route them into one searchable store.

### The three kinds of Azure log

Azure separates logs by what they describe. The **activity log** records actions on the resources themselves, the so-called control plane: who created a virtual machine, who restarted it, who deleted a storage account, and whether the request succeeded. It is kept for you automatically. Microsoft's documentation states that entries are held for 90 days, at no charge, and then deleted.

**Resource logs** record what happens inside a resource while it works: a firewall rule matching a packet, a key vault being read, a storage blob being fetched. They describe the data plane, the operations on the contents of a service rather than the service itself. Unlike the activity log, resource logs are not collected until you ask for them, and a resource does not send anything anywhere on its own.

**Guest operating system logs** come from inside a virtual machine: Windows event logs, or syslog on Linux. Azure cannot see these from outside, because it does not look inside your VM. A small program on the VM, the **Azure Monitor Agent**, has to collect them and forward them according to a **data collection rule**, which says what to collect and where to send it.

Keeping the three apart matters because the 2 am question needs more than one. The activity log tells you whether a person or an automation issued a restart. The guest log tells you what Windows thought was happening. Neither alone gives the whole answer.

### Log Analytics workspaces

A **Log Analytics workspace** is the place Azure Monitor stores log data so that you can query it. Think of it as a database for logs. Data in a workspace is organised into **tables**, each holding one kind of record with its own columns: `AzureActivity` holds activity log entries, `Heartbeat` holds a check-in from each monitored machine, `Event` holds Windows events, and `Syslog` holds Linux messages. You ask questions of the tables with KQL, which the next lessons teach. Microsoft Sentinel and Microsoft Defender for Cloud also use workspaces, so the same store can serve operations and security.

Usually you want related resources to log into the same workspace, because a single query can then look across all of them. Separate workspaces are justified by a real requirement, such as data that must stay in a particular region or a team that must not see another team's logs. Splitting them for no reason is a common cause of "I can't find it" later. Access is also a thing to plan: being a reader of a resource does not give you the right to read the workspace.

### Diagnostic settings: routing resource logs

A **diagnostic setting** is the rule that connects a resource to a destination. You pick the log categories to send, optionally the metrics too, and one or more destinations. The destinations are a Log Analytics workspace, which you query; a storage account, which is a cheap archive; an Event Hubs namespace, which streams the data to other tools; or a partner solution. A single resource can have several diagnostic settings, so the same log can go to a workspace and an archive. One setting holds at most one destination of each type, so sending to two workspaces takes two settings.

A diagnostic setting also works on the subscription, where it controls the activity log. This is how you search the activity log with KQL and keep it beyond 90 days: add a diagnostic setting at the subscription that sends the activity log to your workspace. Remember that a diagnostic setting only collects from the moment it exists. Logs from before then were never kept, and cannot be recovered.

Some categories are noisy, and the cost of sending everything on a busy resource grows quickly, so choose the categories you will actually read. A category group named `allLogs` sends every category the resource offers, which is simple and sometimes too much.

### The equivalent in AWS

AWS has the same split under different names. **CloudTrail** records API calls made in your account, and is the counterpart of the activity log. **CloudWatch Logs** collects application and operating system logs. Its containers are **log groups**, each holding **log streams**, where a stream is the sequence of events from one source such as one server. You set retention and access at the log group level. Both services are regional, so you must look in the region where the events happened.

### Checking that the data arrives

After you create a diagnostic setting, wait a few minutes, open the workspace, choose **Logs** and run a query for the table you expect. `AzureActivity | take 10` returns ten activity log rows, and `Heartbeat | take 10` shows machines that have an agent. A query that returns nothing normally means a missing diagnostic setting, a missing agent or a missing data collection rule, not an empty cloud.

{{visual:log-analytics-pipeline}}

Follow the diagram from the sources on the left, through the diagnostic settings and agents that route them, to the workspace tables you query. Every arrow is a configuration someone must have made.

### In practice

- Create a workspace, then send a Key Vault's logs to it:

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

The first command creates the workspace in a resource group and region. The second attaches a setting named `ds-to-law` to the vault, sending all log categories and all metrics to that workspace.

- Verify data is arriving by running `AzureActivity | take 10` or `Heartbeat | take 10` in the workspace.
- If you would rather limit cost, send only the categories you will use instead of `allLogs`.

### Common mistakes

- Assuming resource logs are on by default. They are not, and logs from before the setting existed cannot be recovered.
- Creating a workspace per resource group and then being unable to query across them.
- Sending logs to a workspace in another region without checking data-transfer cost and residency rules.
- Forgetting that the workspace needs its own access. A reader of a resource does not automatically read the workspace.

### Key ideas

- The activity log records control-plane actions, resource logs record what happens inside a resource, and guest logs come from inside a VM through an agent.
- A Log Analytics workspace stores logs in tables you query with KQL.
- A diagnostic setting routes a resource's logs and metrics to a workspace, a storage account, an Event Hubs namespace or a partner.
- The activity log is kept for 90 days by default. Send it to a workspace to search it with KQL or keep it longer.
- In AWS, CloudTrail records API calls and CloudWatch Logs collects log groups and streams.

### Key terms

- **Log Analytics workspace**: the Azure store and query engine for log data.
- **Diagnostic setting**: a rule that routes a resource's logs and metrics to a destination.
- **Activity log**: the record of control-plane operations on Azure resources.
- **Azure Monitor Agent**: the agent that collects guest logs from a VM.
- **Log group (AWS)**: a CloudWatch container for related log streams.
- **Table**: a named set of log records in a workspace, such as `AzureActivity`.

## Lesson 2: Writing basic KQL queries

Once logs are in a workspace, a table such as `AzureActivity` can hold millions of rows. Nobody reads them one by one. You ask a precise question, such as "who restarted a virtual machine yesterday?", and let the workspace find the matching rows. The language for doing that is **KQL**, Kusto Query Language, used by Log Analytics and several other Azure services. By the end of this lesson you should be able to read a KQL query line by line and write simple ones that filter, select, count and sort.

### A query is a pipeline

A KQL query names a table, and then passes its rows through a series of steps joined by the pipe character `|`. Each step takes the rows produced by the one before it, changes them and passes the result on. Start with the shortest possible query:

```kusto
AzureActivity
| take 5
```

`AzureActivity` is the table. `take 5` returns five rows, any five, which is the standard way to see what columns a table has before you write anything clever. Notice the order: the table comes first and the operations follow. SQL users sometimes reach for `SELECT ... FROM`, which does not exist in KQL.

### Filtering rows with where

`where` keeps only the rows that satisfy a condition. The first condition in almost every query should be on time. Every table has a `TimeGenerated` column that says when the record was created, and `ago()` gives a time relative to now, so `where TimeGenerated > ago(24h)` means "in the last 24 hours". Filtering on time first lets the workspace skip data it does not need, so the query runs faster and, in some plans, costs less. The portal's time picker adds a limit of its own, but write the condition in the query so that it still holds when the query is saved or used in an alert.

Comparing text needs care. `==` is case-sensitive, so `Caller == "Ana"` will not match `ana`. Use `=~` for a case-insensitive match, `contains` to look for a piece of text inside a value, and `in` to match against a list of values. Conditions combine with `and` and `or`.

### Choosing and adding columns

`project` chooses which columns appear, in the order you list them, and drops all the others. This makes results readable and is a good habit before sorting or joining. `extend` adds a new column calculated from existing ones, such as `extend DurationMinutes = Duration / 60`. Be aware that after a `project`, columns you left out are gone, so a later step cannot use them. That is why `project` usually comes late in a query, once every step that needs the other columns has run. Tables such as `AzureActivity` have dozens of columns, so choosing five of them is what makes the output something a person can read in a ticket.

### Ordering and limiting

`sort by TimeGenerated desc` puts the newest rows first. `top 10 by Operations` returns the ten rows with the highest value in one step, and `take` returns a number of rows without any particular order. Use `sort` when the order matters and `take` when you only want a sample. The difference catches beginners: `take 10` on its own may return different rows each time you run it, so never use it to find the latest or the largest. For "the most recent restart", sort by time descending and then take, or use `top 1 by TimeGenerated`.

### Counting with summarize

`summarize` collapses many rows into a result. `summarize count()` gives the number of rows. Adding `by` groups the rows: `summarize count() by Caller` counts the rows for each distinct caller, the same idea as `GROUP BY` in SQL. You can name the result column, as in `summarize Operations = count() by Caller`. To count over time, group by a time bucket with `bin(TimeGenerated, 1h)`, which rounds each time down to the hour, and finish with `| render timechart` to draw the result as a line chart in the portal.

### Building a query step by step

The best way to write a query is to build it up a line at a time and look at the output after each line. Suppose you want to know who restarted virtual machines in the last day. Begin with the table and the time filter and look at a few rows. Then discover the value that identifies a restart by inspecting the `OperationNameValue` column, filter on it, and finally `project` only the columns you want to hand to the manager. If the output is wrong at any point, remove steps from the bottom until it looks right again, then find the step that broke it.

### In practice

- Show who restarted VMs in the last day:

```kusto
AzureActivity
| where TimeGenerated > ago(1d)
| where OperationNameValue =~ "MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION"
| project TimeGenerated, Caller, ResourceGroup, Resource, ActivityStatusValue
| sort by TimeGenerated desc
```

Read it from the top: take the activity table, keep the last day, keep restart operations, show five columns, newest first. `Caller` names the user or service that made the request.

- Count operations per caller to see who is most active:

```kusto
AzureActivity
| where TimeGenerated > ago(7d)
| summarize Operations = count() by Caller
| top 10 by Operations
```

- Discover columns first with `AzureActivity | take 5`, then project the ones you need.

### Common mistakes

- Forgetting the time filter and scanning far more data than needed.
- Using `==` on text and getting no rows because the case differs.
- Putting `project` before a step that needs a column it removed.
- Treating KQL as SQL. The table comes first, then operators.

### Key ideas

- A KQL query starts with a table, and each `|` passes the rows to the next operator.
- `where` filters, `project` selects columns, `extend` adds a column, `sort` orders, `take` samples and `top` returns the largest.
- Filter on `TimeGenerated` first.
- `==` is case-sensitive, `=~` is not, `contains` finds a substring and `in` matches a list.
- `summarize ... by` groups and counts, and `bin()` with `render timechart` shows change over time.

### Key terms

- **KQL**: Kusto Query Language, the query language of Log Analytics and Azure Data Explorer.
- **Operator**: one step in a query, such as `where` or `summarize`.
- **Pipe (`|`)**: passes the result of one step into the next.
- **`ago()`**: a function that gives a time relative to now, such as `ago(24h)`.
- **`summarize`**: groups rows and calculates values such as `count()`.

## Lesson 3: CloudWatch Logs Insights

The same question comes up in AWS: what happened on this server, and who did it? There the logs live in CloudWatch Logs, and **CloudWatch Logs Insights** is the tool for searching them. If you learned KQL in the last lesson, you already know the idea, because Insights is also a pipeline, but its commands and names are different. By the end of this lesson you should be able to run an Insights query, translate between KQL and Insights, and use CloudTrail to find out who made a change.

### How an Insights query is run

You do not query "the logs" in general. You choose one or more **log groups** and a **time range** first, and then write a query that runs on those groups. This matters because Insights charges for the amount of log data it scans, so a query over many groups and a long period costs more than a narrow one. Keep both tight, and widen them only when you need to.

The query itself is a series of commands joined with `|`, and each command passes its result to the next. Every log event has automatic fields. `@timestamp` is when the event happened, `@message` is the raw text of the event, `@logStream` names the stream it came from and `@log` names the log group. When your application writes JSON, Insights discovers the fields in it, so you can use them by name without parsing.

### The commands you need

`fields` chooses the columns to show. `filter` keeps only matching events, and a regular expression goes between slashes, as in `filter @message like /ERROR/`. `sort` orders the results and `limit` caps how many come back. `stats` calculates a summary, such as `stats count(*) as errors by bin(5m)`, which counts matching events in five-minute buckets. `parse` extracts a value from text into a new field.

A short example shows how the pieces fit. Suppose the ERP application writes a line such as `2026-12-23T02:03:11Z ERROR payment service timeout` to the log group `/app/erp01`. The query `fields @timestamp, @message | filter @message like /timeout/ | sort @timestamp desc | limit 20` selects the time and text of each event, keeps those containing the word timeout, puts the newest first and stops at twenty. Nothing in it is more difficult than that: each command takes the output of the previous one.

The close match with KQL makes translating easy: KQL `where` is `filter`, `project` is `fields`, `summarize` is `stats`, `take` is `limit`. The structure of the thinking is the same, and only the vocabulary changes.

### Running a query from the command line

The console is convenient, but administrators also script this. Running a query takes two calls: one to start it, which returns a query ID, and one to fetch results with that ID, because a query may take time to complete.

```bash
aws logs start-query \
  --log-group-name /app/erp01 \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, @message | filter @message like /ERROR/ | limit 20'

aws logs get-query-results --query-id <query-id>
```

`--start-time` and `--end-time` are Unix timestamps in seconds, which the `date` commands produce. The first command prints a `queryId`, and you paste it into the second. Asking for the results straight away may return a status of `Running` with partial or no rows, so repeat the second call until the status reads `Complete`. Scripts do this in a loop, while in the console the same wait happens on screen. Keeping the time window small also makes the query finish sooner, which is a second reason to narrow it.

### CloudTrail answers "who did this"

CloudWatch Logs holds what your applications and servers write, but it does not know who called the AWS APIs. That is CloudTrail's job. Its event history gives you 90 days of management events in a region, covering actions taken through the console, the CLI and the SDKs. You can search it directly:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=RebootInstances
```

This returns the calls named `RebootInstances`, with the time, the identity that made the call and the details of the request. CloudTrail sees API calls only. If an instance restarted because the operating system crashed, there is no API call to find and you need the instance's own logs. To keep CloudTrail events longer than 90 days or to query them with Insights, create a trail that sends events to a log group.

### Choosing between the tools

Use the activity log in Azure, or CloudTrail in AWS, for "who changed this resource". Use Insights or KQL over guest logs for "what did the software do". Most real incidents need one of each, because an administrator's action and the software's reaction to it are recorded in different places and with different clocks. Make a habit of writing down which log you used for which fact, and in which region or workspace. The next lesson puts them together on a real ticket.

### In practice

- Show the 20 most recent errors in a log group:

```text
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

- Count errors in five-minute buckets to see when a problem began:

```text
filter @message like /ERROR/
| stats count(*) as errors by bin(5m)
```

- When someone asks who rebooted an instance last week, run the `lookup-events` command above in the right region.

### Common mistakes

- Running a query over a huge time range and many log groups, then paying to scan it all.
- Looking in the wrong region. Log groups and CloudTrail event history are per region.
- Forgetting the slashes around a regular expression in `like`.
- Expecting CloudTrail to show what happened inside the instance. It shows API calls only.

### Key ideas

- Insights queries run on log groups you choose and a time range, and are billed by data scanned.
- Automatic fields include `@timestamp`, `@message`, `@logStream` and `@log`, and JSON fields are discovered.
- `fields`, `filter`, `sort`, `limit`, `stats` and `parse` correspond to KQL's `project`, `where`, `sort`, `take`, `summarize` and `parse`.
- CloudTrail event history keeps 90 days of management events per region and shows who made API calls.

### Key terms

- **Log group**: a set of log streams that share retention and access settings.
- **Logs Insights**: the CloudWatch query tool for log groups.
- **`stats`**: the Insights command that aggregates, like `summarize` in KQL.
- **CloudTrail**: the AWS service that records API calls.
- **Log stream**: a sequence of log events from one source, such as one instance.

## Lesson 4: Finding failed sign-ins and errors

Most visits to the logs begin with a ticket: someone cannot sign in, a server restarted, an application is throwing errors. The skill is not the query syntax but choosing the log that can answer the question. A restart needs two logs, and a failed sign-in lives in a third place. By the end of this lesson you should be able to pick the right source for a question, write queries for the most common ones and present an answer that is backed by evidence.

### Match the question to the log

Ask first what kind of fact you need. If the question is who changed or restarted a cloud resource, the answer is in the Azure activity log, or CloudTrail in AWS. If it is what the operating system did, you need the guest logs. In a workspace, Windows System and Application events are in the `Event` table, Windows Security events are in `SecurityEvent` only when you have turned that collection on, and Linux messages are in `Syslog`. If the question is who failed to sign in to Azure or Microsoft 365, the record is in the Microsoft Entra sign-in logs, which reach a workspace as the `SigninLogs` table only when a diagnostic setting on Microsoft Entra ID sends them there. Creating that diagnostic setting needs at least the Security Administrator role in the Microsoft Entra tenant, and the destination can need its own roles and licences, so check your tenant's licensing before you promise anyone this data.

A frequent mistake is searching a table that was never filled and concluding that nothing happened. An empty `SecurityEvent` may mean no failures, or it may mean nobody enabled the collection. Check that the table has data at all before you trust an empty result.

### Reading a restart: the 2 am example

Marcus Webb's question was whether the ERP server restart was caused by people, Windows updates or the platform. Work through it in order. First, the activity log: was a restart or deallocation requested through the portal, CLI or an automation? If an entry exists, it names the caller and the time. If there is none, nobody issued the request through Azure, which already rules out a person using the portal.

Second, the guest log, because the operating system records why it shut down. A few Windows event IDs are worth knowing. Event **1074** is written when a process or user starts a shutdown or restart, and it names the process and account responsible. Event **6008** says the previous shutdown was unexpected. Event **41** from Kernel-Power says the machine restarted without shutting down cleanly first, such as after a crash or a power loss. A 1074 with the update component as the initiator points at patching. A 6008 and a 41 with no 1074 point at a crash.

Third, platform events. Azure's **Resource Health** and **Service Health** pages show whether Microsoft had an incident or planned maintenance affecting that resource. Check them before you blame the platform, and before you rule it out. If a restart lines up with a platform event listed there, that is your explanation. If nothing is listed, the cause is more likely inside the guest or with a person, so continue with the other logs.

### Reading failed sign-ins

In `SigninLogs`, each sign-in attempt is a row, with the user, the application, the source IP address and the outcome. The column `ResultType` holds the result as text: `"0"` means success, and any other value is a failure with an explanation in `ResultDescription`. Because it is text, compare it as `!= "0"`, not `!= 0`. On Windows machines, event **4625** in the Security log records a failed sign-in to the machine itself, which is a different thing from a failed Microsoft Entra sign-in. Grouping failures by user and reason shows whether one person mistyped a password or one account is being attacked from many places.

On Linux machines, failed SSH logins appear in the system log. In the `Syslog` table, the `sshd` process writes a "Failed password" message for each failure. Grouping by computer shows which servers are being probed.

### Writing the answer

An investigation is finished when someone else can act on it. A good answer gives the time, the actor, the action and the evidence, and says how sure you are. "Event 1074 on ERP01 at 02:03 shows the Windows Update component started a restart" is evidence. "It was probably patching" is a guess, and a guess presented as a cause causes harm when somebody acts on it. If the evidence is incomplete, say what is missing, such as "the guest security log is not collected, so I cannot rule out a manual sign-in", and name the setting that would close the gap. That honesty is useful to the next person, who learns what to switch on before the next incident.

### In practice

- Find why a Windows VM restarted:

```kusto
Event
| where TimeGenerated > ago(1d)
| where EventLog == "System" and EventID in (1074, 6008, 41)
| project TimeGenerated, Computer, EventID, RenderedDescription
| sort by TimeGenerated asc
```

Sorting oldest first lets you read the events as a story: an unexpected shutdown, then the start-up.

- Failed Entra sign-ins grouped by user and reason:

```kusto
SigninLogs
| where TimeGenerated > ago(24h)
| where ResultType != "0"
| summarize Failures = count() by UserPrincipalName, ResultDescription
| sort by Failures desc
```

- Failed SSH logins on Linux:

```kusto
Syslog
| where TimeGenerated > ago(24h)
| where ProcessName == "sshd" and SyslogMessage has "Failed password"
| summarize Attempts = count() by Computer
```

- Put the evidence in time order: the activity log shows whether the portal or CLI was used, event 1074 shows who started the restart inside the guest, and Resource Health shows platform incidents.

### Common mistakes

- Blaming "the platform" without checking Resource Health and Service Health.
- Searching `SecurityEvent` when it is not collected, and deciding there were no failures.
- Reading one log in isolation. A restart needs the control-plane log and the guest log together.
- Presenting a guess as a cause.

### Key ideas

- Pick the log by the question: activity log or CloudTrail for who changed a resource, guest logs for what the OS did, sign-in logs for who failed to sign in.
- Windows events 1074, 6008 and 41 explain restarts, and 4625 records a failed sign-in.
- In `SigninLogs`, `ResultType` is text and `"0"` is success.
- Check Resource Health and Service Health before blaming the platform.
- A good answer states time, actor, action and evidence, and how sure you are.

### Key terms

- **Resource Health**: Azure's view of whether a resource is available and why not.
- **Sign-in log**: the Entra ID record of each sign-in attempt and its result.
- **Event ID**: the number that identifies a type of Windows event.
- **Root cause**: the underlying reason an incident happened, backed by evidence.
- **`Syslog`**: the table holding Linux system log messages.

## Lesson 5: Retention and cost

Logs are stored and billed like any data, and logging at scale is one of the surprise lines on a cloud bill. The goal is not to collect less for its own sake. It is to keep the logs that someone will read or must keep for a rule, for as long as they are needed, and to stop paying for the rest. By the end of this lesson you should understand what you are charged for, how retention is set in Azure and AWS, and how to find the largest sources of cost.

### What you pay for

In a Log Analytics workspace the main charge is **ingestion**, the volume of data sent into the workspace, priced per gigabyte. Retention beyond the included period is charged as well. Exact rates change, so read the Azure Monitor pricing page for the current figures rather than memorising any number. The practical lesson is that cost follows volume, and volume is decided at the moment of collection: a chatty debug log costs the same whether anyone ever reads it or not. Imagine a web application that logs every request at debug level. Ten servers writing a few hundred lines a minute produce gigabytes a month of text that no one will open unless something breaks, and the bill treats that text like the audit log you could not do without.

### Retention in a workspace

**Retention** is how long data stays available. In a workspace, interactive retention for most tables defaults to 30 days, and a few tables default to 90. You can change it for the whole workspace or for one table. Beyond that, a table can keep data in **long-term retention**, cheaper storage where the data is not directly queryable but can be brought back. Total retention can reach 12 years according to the Azure documentation, although the `az` reference for table updates currently lists a maximum of 2,556 days (seven years) for `--total-retention-time`, so use the portal or API for longer periods. Shortening a table's total retention does not delete data at once: Azure waits 30 days first, so a mistake can be reverted. When you need old data, a **search job** copies matching records into a new table, or a **restore** brings a time range back for full querying.

The retention you choose must match the reason for keeping the data. Audit and security logs are often required for a year or more by company policy or regulation. Application debug logs rarely need more than a few weeks. Setting everything to the longest period is expensive, and cutting the audit log below what the rules require is a compliance failure.

### Controlling ingestion

The biggest saving comes from not collecting what nobody uses. Turn off categories you do not read, filter at the source, and send logs that exist only for audit to cheaper tables or to a storage account. A **daily cap** limits how much a workspace ingests per day, which protects a budget. It applies to tables on the Analytics and Basic plans, not to Auxiliary tables, and Microsoft advises against using it as the main way to cut cost. Use it carefully: when the cap is reached, ingestion stops, so you may have no logs during the incident that caused the spike. If you use a cap, also set an alert that fires well before it is reached.

### Retention in AWS

CloudWatch Logs behaves differently by default: Amazon's documentation says log data is stored indefinitely until you set a retention period on a log group. A group that nobody configured keeps every event forever and is billed for it. Setting a retention period on every log group, as part of how you create them, is the simplest saving in AWS. For long-term, low-cost storage you can export logs to an S3 bucket. The reasoning matches Azure: decide how long each group is useful for, set the period when the group is created and review it when the application changes. A common pattern is thirty days in the group for troubleshooting and a longer archive in S3 for rules that demand it. When you shorten a retention period, events older than the new value are deleted (CloudWatch typically takes up to 72 hours after they pass the limit), so make the change deliberately. An account-level retention policy, if your organisation has one, overrides the setting on the log group.

### Finding what costs the most

Before cutting anything, measure, because the table you assume is expensive often is not. The `Usage` table in a workspace records how much data each type took in, and the query in the examples ranks them by volume over the last month. The top few entries usually account for most of the bill. For each one, ask three questions: who reads it, how often, and whether a rule forces you to keep it. The answers decide whether the table needs a cheaper plan, a filter at the source or a shorter retention, and they give you something concrete to write in the ticket.

### In practice

- Keep 90 days in the workspace and one year in total for the `SecurityEvent` table:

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

The first command sets the workspace default. The second sets that table's interactive period to 90 days and its total retention to 365 days, so the last 275 days are in long-term storage.

- Set retention on an AWS log group:

```bash
aws logs put-retention-policy \
  --log-group-name /app/erp01 \
  --retention-in-days 30
```

- Find which tables use the most data:

```kusto
Usage
| where TimeGenerated > ago(30d) and IsBillable == true
| summarize GB = sum(Quantity) / 1024 by DataType
| sort by GB desc
```

`Quantity` is in megabytes, so dividing by 1024 gives gigabytes.

### Common mistakes

- Leaving CloudWatch log groups on "never expire" and paying for years of debug output.
- Setting a daily cap with no alert, then finding the logs were off during an incident.
- Cutting retention below what compliance or the incident process needs.
- Collecting everything "just in case" without checking which tables cost the most.

### Key ideas

- Log Analytics is billed mainly for ingestion, plus retention beyond the included period.
- Interactive retention defaults to 30 days for most tables, can be set per table, and total retention can be much longer.
- A daily cap protects the budget but stops logging when reached, so pair it with an alert.
- CloudWatch log groups keep data indefinitely until you set a retention period.
- Measure with the `Usage` table before deciding what to cut.

### Key terms

- **Ingestion**: the data sent into a workspace, usually the main cost.
- **Retention**: how long data stays queryable.
- **Long-term retention**: cheaper storage for older data that is rarely queried.
- **Daily cap**: a limit on the data a workspace takes in each day.
- **Search job**: a query that copies matching old records into a new table.

## Lesson 6: Joins, parse, mv-expand and cross-workspace queries

Basic queries filter and count one table. Real investigations are rarely that tidy. You may need to match failed sign-ins against a list of administrator accounts, pull a source address out of a line of free text, look inside a field that holds several values, or search two workspaces at once. This lesson adds the operators for those jobs. By the end you should be able to combine tables, extract values from text, unpack lists and query across workspaces, and avoid the traps that make these queries return wrong answers quietly.

### Naming values with let

A query that does several things is easier to read if the pieces are named. `let` gives a name to a value or to a small table at the top of a query, which then reads top to bottom. For example, `let admins = datatable(UserPrincipalName: string) ["ana.admin@example.com", "raj.admin@example.com"];` defines a tiny table of two accounts that later steps can use. Every `let` statement ends with a semicolon. The same keyword can hold a scalar, such as `let window = 24h;`, which you then reuse as `ago(window)`. Changing the period in one place is safer than editing it in five places, and it makes the query easier for a colleague to adapt.

### Combining tables with join

`join` combines rows from two tables where a column has the same value. Which rows survive depends on the **kind**. `inner` keeps only rows that have a match on both sides. `leftouter` keeps every row from the left table, with empty values where there is no match. `leftanti` keeps left rows that have no match at all, which answers questions such as "which machines have not sent a heartbeat?".

The trap is the default. If you leave out `kind`, KQL uses `innerunique`, and Microsoft's documentation describes it as an inner join that first removes duplicate values of the join key from the left side. Rows that you expected can vanish without any error. Always write the kind explicitly.

Two habits keep joins fast and correct. Put the smaller table on the left, and filter and `project` both sides before joining, so you combine only the rows and columns you need. For enriching rows from a small reference table, such as a list of admin accounts, `lookup` is a lighter alternative that keeps all rows of the main table.

### Pulling values out of text

Many log fields are free text: a syslog message such as `Failed password for root from 203.0.113.5 port 52814 ssh2`. The source address is in there, but not in a column. `parse` extracts it by describing the text around the part you want: `parse SyslogMessage with * " from " SourceIP " port " *`. The `*` means "anything", the quoted strings are literal anchors, and `SourceIP` becomes a new column holding what sat between them. The `extract()` function does the same with a regular expression when the pattern is more complex.

`parse` works only if the messages are consistent. A line with a different layout produces an empty column, so test on real rows before you count anything.

### Unpacking structured fields

Some columns hold **dynamic** values, meaning JSON: a property bag or a list. You read a property with dot notation, such as `policy.displayName`. If the column arrives as text, convert it with `todynamic()` or `parse_json()` first. When a column holds a list, `mv-expand` turns each item into its own row, so a sign-in that was checked against three conditional access policies becomes three rows that you can filter and count. Remember that the result then has more rows than the original, so counts change. If a sign-in was checked against three policies, a count of rows after `mv-expand` counts policy checks, not sign-ins. Use `dcount()` on a sign-in identifier when you need the number of distinct sign-ins, and say in your answer which of the two you are reporting.

### Querying across workspaces

When logs are spread across workspaces, a **cross-workspace query** reads them together. Name each with `workspace("<name>")` and combine them with `union`. You need read access to every workspace in the query, and the query is slower the more workspaces it touches, so use it when the question really spans them. Where one workspace would have been enough, the fix is usually to consolidate, not to query across. A typical legitimate use is a company with one workspace per region for residency reasons and a security team that needs one view of failed sign-ins across all of them. A query that unions each region's table answers that without moving any data between regions.

### In practice

- Failed sign-ins by a list of admin accounts:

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

- Extract the source address from failed SSH logins and count by address:

```kusto
Syslog
| where TimeGenerated > ago(24h)
| where SyslogMessage startswith "Failed password"
| parse SyslogMessage with * " from " SourceIP " port " *
| summarize attempts = count() by SourceIP
| sort by attempts desc
```

- Count which conditional access policies failed, one row per policy:

```kusto
SigninLogs
| where TimeGenerated > ago(24h)
| mv-expand policy = todynamic(ConditionalAccessPolicies)
| where tostring(policy.result) == "failure"
| summarize hits = count() by tostring(policy.displayName)
```

- Find VMs that have stopped reporting in either of two workspaces:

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
- Using `parse` on messages that vary in format and getting empty columns.
- Comparing `ResultType` to a number instead of text.
- Querying many workspaces by default when one would do.

### Key ideas

- `let` names values and small tables so a query reads top to bottom.
- `join` needs an explicit `kind`, because the default `innerunique` removes duplicate left-side keys.
- `parse` and `extract()` pull values out of text, and `mv-expand` turns a list into rows.
- `workspace()` with `union` queries several workspaces and needs read access to each.
- Filter and project before joining, and keep the smaller table on the left.

### Key terms

- **`join`**: combines rows from two tables that share a value.
- **`parse`**: extracts values from a text column using a pattern.
- **Dynamic column**: a column that holds JSON, a list or a property bag.
- **`mv-expand`**: turns a list in one row into one row per item.
- **Cross-workspace query**: a query that reads data from more than one workspace.

## Lesson 7: Table plans and logging cost

Lesson 5 showed that cost follows volume and that retention can be tuned. Not all logs are worth the same, though. A security audit log is read in an investigation and must be fully searchable, while a firewall flow log is huge, almost never read and kept only in case. Charging both at the same rate wastes money. Table plans let you match the price of a table to the way you use it. By the end of this lesson you should be able to choose a plan for a table, trim data before you pay for it, and use the AWS equivalent.

### The three table plans

Each table in a workspace has a **table plan**. The Azure Monitor documentation compares them like this.

| | Analytics | Basic | Auxiliary |
| --- | --- | --- | --- |
| Best for | High-value data for monitoring and alerting | Medium-touch data for troubleshooting | Low-touch data such as verbose logs and audit data |
| Ingestion cost | Standard | Reduced | Minimal |
| Query price | Included | Charged per query | Charged per query |
| Alerts | Yes | Simple log alerts | No |

On Analytics you get the full set of features, and queries cost nothing extra. Basic and Auxiliary lower the ingestion price, in exchange for fewer features and a charge for every query that you run. Retention behaves differently too: Analytics data is interactive for the analytics retention period, 30 days by default for most tables, whereas Basic data can be queried for 30 days and Auxiliary data can be queried for its whole retention period, although more slowly. Not every table can use every plan. Check that the table supports the plan before you plan savings around it, and check the current feature list, because the documentation changes as the plans do.

The decision is about how the data is used. If an alert rule, workbook or Sentinel detection needs a table, it should stay on Analytics. If the data is only looked at during investigations, Basic fits. If it is kept for audit and almost never queried, Auxiliary fits. Take network flow logs as an example: they can be enormous, and you consult them only when investigating a specific connection. Paying the Analytics ingestion price for them every day is poor value, while Auxiliary keeps them available for a search when the investigation comes. The opposite case is the sign-in log that feeds an alert for impossible travel, which has to stay where alerts work.

### Keeping old data useful

Data does not have to stay in the interactive period to be usable. Total retention is separate from the plan and can run for years. When you need old data, a **search job** copies the matching records into a new table, and a **restore** brings back a time range for full querying where the plan allows it. Both cost money and take time, so they suit rare, planned needs such as an audit.

**Summary rules** are a way to keep the trend and let the detail expire. A summary rule runs a query on a schedule and saves the aggregated result in a new table. For example, you can keep a daily count of failed sign-ins per application for years and delete the individual events after a few months.

### Trimming before you pay

The cheapest log record is the one never stored. A **transformation** in a data collection rule runs a query on incoming data before it is saved, so it can drop rows, remove columns or reduce a message. In the query, the incoming data is called `source`. If debug records are never read, dropping them at ingestion saves their cost entirely. Be careful: data removed at ingestion is gone, so do not drop what an audit or incident review might need.

At larger volumes, a **commitment tier** lowers the price per gigabyte if you agree to pay for a fixed daily volume. Choose it from a typical month's data, not from a single busy day, because you pay for the committed volume even on days that you use less.

### The AWS equivalent

CloudWatch Logs has a similar choice at the log group level, called the **log class**. The Standard class has the full feature set. The class originally named Infrequent Access has lower ingestion cost and fewer features, and Amazon's documentation now says it has been renamed **Essentials**, with both `INFREQUENT_ACCESS` and `ESSENTIALS` accepted as values. The class cannot be changed after the log group is created, so choose it when you create the group. As with Azure's plans, check the feature table before you choose, because the lower-cost class leaves out some features that the Standard class has, such as facets and Live Tail, and an application team that relies on them will notice. Choose it for logs that are written in bulk and read rarely, and keep Standard for the ones people query every day.

### In practice

- Find the tables that cost the most before changing anything:

```kusto
Usage
| where TimeGenerated > ago(30d) and IsBillable == true
| summarize GB = round(sum(Quantity) / 1024, 1) by DataType
| sort by GB desc
| take 10
```

- Move a noisy table to the Basic plan:

```bash
az monitor log-analytics workspace table update \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --name ContainerLogV2 \
  --plan Basic
```

- Drop debug records at ingestion with a transformation. The query runs on the incoming data, named `source`:

```kusto
source
| where SeverityLevel != "Debug"
```

- Create an infrequent-access log group in AWS:

```bash
aws logs create-log-group \
  --log-group-name /app/erp01/debug \
  --log-group-class INFREQUENT_ACCESS
```

- In the ticket, write which tables are large, what plan or filter you chose for each, and what retention you kept for compliance.

### Common mistakes

- Moving a table to Basic and then finding that an alert rule or workbook needed it on Analytics.
- Filtering at ingestion and discarding records that an audit or investigation later needs.
- Treating long-term retention as free. It costs less, but it is not free.
- Choosing a commitment tier from a single busy day instead of a typical month.

### Key ideas

- Table plans (Analytics, Basic, Auxiliary) trade query features for a lower ingestion price.
- Keep data that feeds alerts and detections on Analytics.
- Search jobs and restore bring old data back, and summary rules keep trends after the detail expires.
- Transformations drop unwanted data before it is billed, but the data is gone for good.
- CloudWatch log classes make the same trade, and the class is fixed when the group is created.

### Key terms

- **Table plan**: the pricing and feature level of a table (Analytics, Basic or Auxiliary).
- **Search job**: a query that copies matching old records into a new table you can query.
- **Restore**: bringing a time range of archived data back for full querying.
- **Summary rule**: a scheduled query that saves aggregated results in another table.
- **Commitment tier**: a daily data volume you pay for in advance at a lower rate per GB.
