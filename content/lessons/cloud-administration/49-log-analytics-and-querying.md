# Module 49: Log Analytics and Querying

Metrics tell you that something changed. Logs tell you what happened, when and who did it. This module covers where cloud logs live, how to get them into one place, how to ask them questions with Kusto Query Language (KQL) and CloudWatch Logs Insights, how to find failed sign-ins and errors, and how to keep log storage under control.

## Lesson 1: Workspaces and diagnostic settings

Logs only help if they are collected somewhere you can search. In Azure that place is usually a Log Analytics workspace.

{{visual:log-analytics-pipeline}}

### Key ideas
- A **Log Analytics workspace** is a store of log data, organised into **tables**. You query it with KQL. Azure Monitor, Microsoft Sentinel and Microsoft Defender for Cloud can all use workspaces.
- Azure produces three kinds of log. The **activity log** records control-plane actions on resources (who created, restarted or deleted what). **Resource logs** record what happens inside a resource (a firewall rule hit, a storage read). **Guest OS logs** (Windows event logs, Linux syslog) come from inside a VM and need an agent, the Azure Monitor Agent, plus a data collection rule.
- Resource logs are not collected by default. A **diagnostic setting** chooses which log categories and metrics to send, and where: a Log Analytics workspace, a storage account (cheap archive), an Event Hub (streaming to other tools) or a partner solution.
- The activity log is kept for 90 days in the portal. To search it with KQL or keep it longer, add a diagnostic setting on the subscription that sends it to a workspace.
- In AWS, **CloudTrail** records API calls (the equivalent of the activity log) and **CloudWatch Logs** collects application and OS logs into **log groups** made of **log streams**.
- Put logs from related resources in the same workspace so one query can cross them. Use separate workspaces only for a real reason, such as data residency or different access needs.

### In practice
- Create a workspace and connect a resource to it:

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

- Check that data is arriving. Open the workspace, choose **Logs** and run `AzureActivity | take 10` or `Heartbeat | take 10`. An empty result usually means a missing diagnostic setting or agent.
- Pick the log categories you need. "All logs" is simple, but it costs more on busy resources.

### Common mistakes
- Assuming resource logs are on by default. They are not, and logs from before the setting existed cannot be recovered.
- Creating a workspace per resource group and then being unable to query across them.
- Sending logs to a workspace in another region without checking data-transfer cost and residency rules.
- Forgetting that the workspace needs the right access. A reader of a resource does not automatically read the workspace.

### Key terms
- **Log Analytics workspace**: the Azure store and query engine for log data.
- **Diagnostic setting**: a rule that routes a resource's logs and metrics to a destination.
- **Activity log**: the record of control-plane operations on Azure resources.
- **Log group (AWS)**: a CloudWatch container for related log streams.
- **Table**: a named set of log records in a workspace, such as `AzureActivity`.

## Lesson 2: Writing basic KQL queries

KQL reads like a pipeline: start with a table, then pass the rows through steps joined by the pipe character `|`.

### Key ideas
- A query starts with a table name, then each `|` applies an operator to the rows so far.
- The operators you need first: `where` (filter rows), `project` (choose columns), `take` (return a few rows), `sort by` (order), `summarize` (group and count), `extend` (add a calculated column) and `top`.
- Every table has a `TimeGenerated` column. Always filter on time first, for example `where TimeGenerated > ago(24h)`. It makes queries faster, and the time picker in the portal adds its own limit too.
- Text comparison with `==` is case-sensitive. Use `=~` for case-insensitive equality, `contains` for a substring and `in` for a list.
- `summarize count() by Column` counts rows per value. `bin(TimeGenerated, 1h)` groups times into hourly buckets, and `| render timechart` draws the result.
- Read a query from the top down. If the output is wrong, remove steps from the bottom until it looks right.

### In practice
- Show who restarted VMs in the last day:

```kusto
AzureActivity
| where TimeGenerated > ago(1d)
| where OperationNameValue =~ "MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION"
| project TimeGenerated, Caller, ResourceGroup, Resource, ActivityStatusValue
| sort by TimeGenerated desc
```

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
- Putting `project` before a column that a later step needs. A column you dropped is gone.
- Treating KQL as SQL. The order is table first, then operators. There is no `SELECT ... FROM`.

### Key terms
- **KQL**: Kusto Query Language, the query language of Log Analytics and Azure Data Explorer.
- **Operator**: one step in a query, such as `where` or `summarize`.
- **Pipe (`|`)**: passes the result of one step into the next.
- **`ago()`**: a function that gives a time relative to now, such as `ago(24h)`.
- **`summarize`**: groups rows and calculates values such as `count()`.

## Lesson 3: CloudWatch Logs Insights

CloudWatch Logs Insights is AWS's query tool for log groups. Its syntax is different from KQL but the pipeline idea is the same.

### Key ideas
- You choose one or more **log groups** and a **time range**, then write a query. You pay for the data scanned, so keep the range and the groups tight.
- Insights finds standard fields for you: `@timestamp`, `@message`, `@logStream` and `@log`. JSON logs have their fields discovered automatically.
- The main commands: `fields` (choose columns), `filter` (match rows), `sort`, `limit`, `stats` (aggregate, often `by` something or `by bin(5m)`) and `parse` (pull a value out of text).
- Commands are joined with the pipe character, as in KQL.
- Compare the two: KQL `where` is Insights `filter`, `project` is `fields`, and `summarize` is `stats`.
- CloudTrail answers "who did this" in AWS. Its recent management events can be searched from the console or CLI, and you can send the trail to CloudWatch Logs to query it with Insights.

### In practice
- Show the 20 most recent errors:

```text
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

- Count errors in five-minute buckets:

```text
filter @message like /ERROR/
| stats count(*) as errors by bin(5m)
```

- Run a query from the CLI, then fetch the result with the query id it returns:

```bash
aws logs start-query \
  --log-group-name /app/erp01 \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, @message | filter @message like /ERROR/ | limit 20'

aws logs get-query-results --query-id <query-id>
```

- Find who rebooted an EC2 instance in the last 90 days:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=RebootInstances
```

### Common mistakes
- Running a query over a huge time range and many log groups, then paying to scan it all.
- Looking in the wrong region. Log groups and CloudTrail event history are per region.
- Forgetting the slashes. A regular expression in a `like` filter goes between them, as in `/ERROR/`.
- Expecting CloudTrail to show what happened inside the instance. It shows API calls only.

### Key terms
- **Log group**: a set of log streams that share retention and access settings.
- **Logs Insights**: the CloudWatch query tool for log groups.
- **`stats`**: the Insights command that aggregates, like `summarize` in KQL.
- **CloudTrail**: the AWS service that records API calls.
- **Log stream**: a sequence of log events from one source, such as one instance.

## Lesson 4: Finding failed sign-ins and errors

The most common reason to open the logs is a ticket: someone cannot sign in, a server restarted, or an app is throwing errors. Pick the log that matches the question.

### Key ideas
- **Who changed or restarted a cloud resource?** Use the Azure activity log (or CloudTrail in AWS).
- **What did the operating system do?** Use the guest logs. On Windows, the `Event` table holds System and Application events, and the `SecurityEvent` table holds Security events when that collection is turned on. On Linux, use `Syslog`.
- **Who failed to sign in to Azure or Microsoft 365?** Use the Microsoft Entra sign-in logs (the `SigninLogs` table). They reach a workspace only when a diagnostic setting on Entra ID sends them there. Exporting them needs a Microsoft Entra ID P1 or P2 licence.
- Useful Windows event IDs: **1074** (a shutdown or restart was started by a process or user, with the account named), **6008** (the previous shutdown was unexpected), **41** (Kernel-Power: the system rebooted without a clean shutdown) and **4625** (a failed sign-in).
- In `SigninLogs`, `ResultType` is a text value. `"0"` means success. Anything else is a failure and has a `ResultDescription`.
- A good answer gives the time, the actor, the action and the evidence, and says how sure you are.

### In practice
- Find why a Windows VM restarted:

```kusto
Event
| where TimeGenerated > ago(1d)
| where EventLog == "System" and EventID in (1074, 6008, 41)
| project TimeGenerated, Computer, EventID, RenderedDescription
| sort by TimeGenerated asc
```

- Failed Entra sign-ins, grouped by user and reason:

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

- Join the evidence in time order: the activity log shows whether the portal or CLI was used, event 1074 shows whether the guest started it, and the Windows Update client events show whether patching did.

### Common mistakes
- Blaming "the platform" without checking Resource Health and Service Health for a maintenance event.
- Searching `SecurityEvent` when it is not collected, and deciding there were no failures.
- Reading one log in isolation. A reboot needs the control-plane log and the guest log together.
- Presenting a guess as a cause. Say "event 1074 shows the account X started the restart at 02:03", not "it was probably X".

### Key terms
- **Resource Health**: Azure's view of whether a resource is available and why not.
- **Sign-in log**: the Entra ID record of each sign-in attempt and its result.
- **Event ID**: the number that identifies a type of Windows event.
- **Root cause**: the underlying reason an incident happened, backed by evidence.
- **`Syslog`**: the table holding Linux system log messages.

## Lesson 5: Retention and cost

Logs cost money to ingest and to keep. A good setup keeps what you need and nothing more.

### Key ideas
- In Log Analytics, you are billed mainly for **data ingestion** (per GB) and for **retention** beyond the included period. Check the current Azure Monitor pricing page for the exact rates.
- A workspace has a default retention, 30 days for most tables. You can change it for the workspace or for each table. Each table can also keep data in **long-term retention** at lower cost, and old data can be searched or restored when you need it.
- A **table plan** trades query features for price. Analytics is the full plan. Basic is cheaper to ingest with limited querying and is meant for high-volume, rarely read logs.
- A **daily cap** stops ingestion after a set volume. It protects the budget but also stops logging, so use it with an alert and never to hide a noisy source.
- In AWS, a CloudWatch log group keeps events **forever by default**. Set a retention period on every log group. Archive to S3 for long-term, cheap storage.
- The biggest savings come from not collecting what nobody uses: turn off noisy categories, filter at the source and send archive-only logs to a storage account.
- Keep security and audit logs as long as your rules require, often a year or more. Application debug logs rarely need that.

### In practice
- Set a workspace to keep 90 days, then one table to keep a year in total:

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

### Common mistakes
- Leaving CloudWatch log groups on "never expire" and paying for years of debug output.
- Setting a daily cap with no alert, then finding the logs were off during an incident.
- Cutting retention below what compliance or the incident process needs.
- Collecting everything "just in case" without checking which tables cost the most.

### Key terms
- **Ingestion**: the data sent into a workspace, usually the main cost.
- **Retention**: how long data stays queryable.
- **Long-term retention**: cheaper storage for older data that is rarely queried.
- **Daily cap**: a limit on the data a workspace takes in each day.
- **Table plan**: the pricing and feature level of a table, such as Analytics or Basic.

## Lesson 6: Joins, parse, mv-expand and cross-workspace queries

Basic queries filter and count one table. Real investigations often need to combine tables, pull fields out of free text, unpack lists and search more than one workspace.

### Key ideas
- **`join`** matches rows from two tables on a shared column. The `kind=` decides what is kept: `inner` keeps only rows with a match, `leftouter` keeps every left row, `leftanti` keeps left rows with no match. If you leave `kind` out, KQL uses `innerunique`, which removes duplicate join keys from the left side first and can silently drop rows. Always write the kind.
- Put the smaller table on the **left** of a join. Filter and `project` both sides first so less data is joined.
- **`lookup`** is a lighter way to enrich rows from a small table, such as a list of admin accounts.
- **`parse`** pulls values out of a text column by describing the pattern around them, for example a source address inside a syslog message. `extract()` does the same with a regular expression.
- Some columns hold **dynamic** data (JSON). Read a property with dot notation, and use `parse_json()` or `todynamic()` when the column is stored as text.
- **`mv-expand`** turns a column that holds a list into one row per item. A sign-in with three conditional access policies becomes three rows.
- A **cross-workspace query** reads several workspaces at once. Use `workspace("<name>")` to name each one and `union` to combine them. You need read access to every workspace you query, and queries across many workspaces are slower.
- Use `let` to name a value or a small table at the top of a query, so the query reads top to bottom.

### In practice
- Find failed sign-ins by a list of admin accounts:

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

- Pull the source address out of failed SSH logins:

```kusto
Syslog
| where TimeGenerated > ago(24h)
| where SyslogMessage startswith "Failed password"
| parse SyslogMessage with * " from " SourceIP " port " *
| summarize attempts = count() by SourceIP
| sort by attempts desc
```

- Show which conditional access policies failed, one row per policy:

```kusto
SigninLogs
| where TimeGenerated > ago(24h)
| mv-expand policy = todynamic(ConditionalAccessPolicies)
| where tostring(policy.result) == "failure"
| summarize hits = count() by tostring(policy.displayName)
```

- Find which VMs stopped reporting in either of two workspaces:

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

### Key terms
- **`join`**: combines rows from two tables that share a value.
- **`parse`**: extracts values from a text column using a pattern.
- **Dynamic column**: a column that holds JSON, a list or a property bag.
- **`mv-expand`**: turns a list in one row into one row per item.
- **Cross-workspace query**: a query that reads data from more than one workspace.

## Lesson 7: Table plans and logging cost

Ingestion is usually the largest part of a logging bill, and not every log needs the same treatment. Table plans let you match the cost to the value of the data.

### Key ideas
- Each table in a workspace has a **table plan**. The **Analytics** plan is the full one: fast, full KQL, alerts and the highest ingestion price. The **Basic** plan costs less to ingest, keeps data in interactive retention for a short time (30 days at the time of writing), and allows only simple queries on one table, with no joins. Queries on Basic data are charged by the amount of data they scan.
- The **Auxiliary** plan is for very large, rarely read logs, such as network flow records. It is the cheapest to ingest, supports a more limited set of queries and is meant for storage and occasional search.
- Not every table can use every plan. Check which tables support Basic or Auxiliary before you plan around them.
- **Total retention** is separate from the plan. Data can stay in cheap long-term storage for years after its interactive period. Use a **search job** to pull matching records out of old data into a new table, or **restore** a time range to query it fully for a while.
- **Summary rules** run a query on a schedule and save the aggregated result in a new table. You keep a daily count for years and let the detailed rows expire.
- **Transformations** in a data collection rule filter or trim records as they are ingested, so unwanted rows and columns are never billed.
- At higher volumes a **commitment tier** gives a lower price per GB in exchange for paying for a set daily volume.
- CloudWatch has the same idea: a log group can use the **Infrequent Access** log class, which has lower ingestion cost and fewer features than the Standard class.

### In practice
- Find the tables that cost the most before changing anything:

```kusto
Usage
| where TimeGenerated > ago(30d) and IsBillable == true
| summarize GB = round(sum(Quantity) / 1024, 1) by DataType
| sort by GB desc
| take 10
```

- Move a noisy, low-value table to the Basic plan:

```bash
az monitor log-analytics workspace table update \
  --resource-group rg-monitor \
  --workspace-name law-prod-uks \
  --name ContainerLogV2 \
  --plan Basic
```

- Drop debug records at ingestion with a transformation in the data collection rule. The query runs on a table named `source`:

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

- Write the result in the ticket: which tables are large, what plan or filter you chose for each, and what compliance retention you kept.

### Common mistakes
- Moving a table to Basic and then finding that an alert rule or workbook needed it on Analytics.
- Filtering at ingestion and discarding records that an audit or investigation later needs.
- Treating long-term retention as free. It costs less, but it is not free.
- Choosing a commitment tier from a single busy day instead of a typical month.

### Key terms
- **Table plan**: the pricing and feature level of a table (Analytics, Basic or Auxiliary).
- **Search job**: a query that copies matching old records into a new table you can query.
- **Restore**: bringing a time range of archived data back for full querying.
- **Summary rule**: a scheduled query that saves aggregated results in another table.
- **Commitment tier**: a daily data volume you pay for in advance at a lower rate per GB.
