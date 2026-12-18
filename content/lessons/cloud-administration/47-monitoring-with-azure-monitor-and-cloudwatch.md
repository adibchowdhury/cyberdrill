# Module 47: Monitoring with Azure Monitor and CloudWatch

You cannot run what you cannot see. Cloud providers produce a steady stream of numbers and text about every resource, but they only help if someone collects them, draws them and knows which ones matter. This module covers the two kinds of telemetry, the monitoring services in Azure and AWS, how to get memory and disk numbers out of a VM, how to build a dashboard, and what to watch first.

## Lesson 1: Metrics versus logs

Monitoring data comes in two main shapes. Knowing which one answers your question saves hours.

### Key ideas
- A **metric** is a number sampled over time, such as CPU percentage at 14:05. Metrics are small, cheap, fast to query and good for graphs and alerts. They tell you **that** something is wrong.
- A **log** is a record of an event with text and fields, such as "user admin signed in from 203.0.113.10 and failed". Logs are larger and slower to search. They tell you **why** something went wrong.
- A **trace** follows one request through several services. Application teams use traces; this module focuses on metrics and logs.
- **Observability** is how well you can understand a system from the data it produces. Monitoring is the day-to-day use of that data: watching, alerting and reporting.
- Metrics are kept as a **time series**: a name, a value, a timestamp and often **dimensions** (labels such as the VM name or disk). You can slice a metric by dimension.
- Most metrics are **aggregated** over an interval: average, minimum, maximum, sum or count over each minute or five minutes. A one-second spike can disappear inside a five-minute average, so pick the aggregation to match the question.
- Three sources feed monitoring. **Platform** data comes from the provider about the resource (the hypervisor sees a VM's CPU). **Guest** data comes from inside the operating system (free disk space, memory). **Application** data comes from your own software.

### In practice
- Match the question to the data type:

| Question | Use |
|---|---|
| Is CPU above 90% right now? | Metric |
| What was the CPU trend over the last week? | Metric |
| Who deleted the storage account? | Log (activity log) |
| Which sign-ins failed last night? | Log |
| Why did the service restart at 02:00? | Logs, then metrics for context |

- Start from a symptom on a graph (a metric), then pivot to logs for the same time window to find the cause. Always note the time zone; Azure and AWS store timestamps in UTC.

### Common mistakes
- Searching logs for something a one-line metric alert would catch earlier.
- Reading a five-minute average as if it showed every spike.
- Assuming the provider's numbers include what happens inside the guest operating system. Most do not (lesson 3).
- Comparing graphs in different time zones.

### Key terms
- **Metric**: a numeric measurement sampled over time.
- **Log**: a timestamped record of an event.
- **Dimension**: a label that splits a metric, such as VM name.
- **Aggregation**: how samples are combined over an interval, such as average or maximum.
- **Observability**: how well you can understand a system from its telemetry.

## Lesson 2: Azure Monitor and CloudWatch

Each provider has one main service that stores telemetry, draws graphs and triggers alerts.

### Key ideas
- **Azure Monitor** is the umbrella for Azure's monitoring. It has two main data stores: **Azure Monitor Metrics** (a time-series database) and **Azure Monitor Logs**, whose data lives in a **Log Analytics workspace** (module 49).
- Azure collects **platform metrics** for most resources automatically, with no setup and no charge for collecting them. The **activity log** records control-plane operations such as "VM restarted" or "NSG rule changed" and shows them for 90 days.
- A resource can also send **resource logs** (detailed data about what the service itself does), but only after you create a **diagnostic setting** that points them somewhere: a workspace, a storage account or an event hub.
- **Metrics Explorer** in the portal charts a metric, with filters and splitting by dimension. **Application Insights** (part of Azure Monitor) covers application performance, and **VM insights** adds guest metrics and dependency maps for VMs.
- **Amazon CloudWatch** is the AWS equivalent. **CloudWatch Metrics** stores metrics grouped by **namespace** (for example `AWS/EC2`), **CloudWatch Logs** stores log groups and log streams, and **CloudWatch Alarms** act on metrics. **AWS CloudTrail** records API activity, the counterpart of the Azure activity log.
- The comparison:

| Idea | Azure | AWS |
|---|---|---|
| Metrics store | Azure Monitor Metrics | CloudWatch Metrics |
| Log store | Log Analytics workspace | CloudWatch Logs |
| Who did what (control plane) | Activity log | CloudTrail |
| Collect from inside a VM | Azure Monitor Agent | CloudWatch agent |
| Dashboards | Azure dashboards, Workbooks | CloudWatch dashboards |

- Metrics are kept for a limited time. Azure Monitor Metrics keeps platform metrics for 93 days. CloudWatch keeps metrics for 15 months, but it reduces detail with age: one-minute data points are kept for 15 days, five-minute ones for 63 days and one-hour ones for 455 days.

### In practice
- Read a platform metric from the command line. Azure:

```bash
az monitor metrics list \
  --resource /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.Compute/virtualMachines/vm-erp01 \
  --metric "Percentage CPU" \
  --interval PT5M \
  --aggregation Average Maximum \
  --output table
```

- AWS, for the same idea (times are UTC):

```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc123def4567890 \
  --start-time 2026-12-16T00:00:00Z --end-time 2026-12-16T06:00:00Z \
  --period 300 --statistics Average Maximum
```

- Use the portal for exploring and the CLI or templates for repeating the setup in every environment.

### Common mistakes
- Expecting resource logs to appear without a diagnostic setting.
- Forgetting that the activity log is not detailed OS logging; it records what was done to the resource, not what happened inside the VM.
- Trusting data older than the retention period will still exist. Export what you need to keep.
- Mixing up CloudTrail (who called the API) with CloudWatch Logs (what the software wrote).

### Key terms
- **Azure Monitor**: Azure's service for collecting, analysing and acting on telemetry.
- **Log Analytics workspace**: the store for Azure Monitor Logs.
- **Activity log**: the record of control-plane operations on Azure resources.
- **Diagnostic setting**: the rule that sends resource logs and metrics to a destination.
- **CloudWatch**: AWS's metrics, logs and alarms service.
- **CloudTrail**: AWS's record of API activity.

## Lesson 3: Collecting VM metrics

A provider can see what a VM does from the outside. It cannot see inside the guest operating system, so memory and disk space need an agent.

### Key ideas
- **Host metrics** are measured by the hypervisor: CPU percentage, network in and out, and disk read and write operations. They are free and automatic.
- **Guest metrics** are measured by software inside the VM: memory in use, free space on each volume, process counts and Windows or Linux performance counters. They need an **agent**.
- In Azure the agent is the **Azure Monitor Agent** (AMA), installed as a VM extension. It does nothing until you attach a **data collection rule** (DCR) that says which counters and logs to collect and where to send them.
- A DCR is a separate resource, so one rule can be associated with many VMs. That keeps a fleet consistent.
- In AWS the agent is the **CloudWatch agent**, configured with a JSON file (or a parameter in Systems Manager Parameter Store). It needs an **IAM role** on the instance with permission to write to CloudWatch.
- EC2 sends host metrics every 5 minutes by default (basic monitoring) and every 1 minute if you turn on detailed monitoring, which costs extra. Memory and disk space are not part of the default EC2 metrics.
- Always check that the agent works. A VM that has stopped sending data looks the same on a graph as a VM that is perfectly healthy, until you notice the line ends.
- A **heartbeat** (a small record the agent sends every minute) lets you detect a silent VM.

### In practice
- Install the Azure Monitor Agent on a Windows VM and attach a rule:

```bash
az vm extension set \
  --name AzureMonitorWindowsAgent \
  --publisher Microsoft.Azure.Monitor \
  --resource-group rg-prod --vm-name vm-erp01 \
  --enable-auto-upgrade true

az monitor data-collection rule association create \
  --name dcra-erp01 \
  --resource /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.Compute/virtualMachines/vm-erp01 \
  --rule-id /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.Insights/dataCollectionRules/dcr-windows-perf
```

- A rule for the essentials collects these Windows counters:

```text
\Processor(_Total)\% Processor Time
\Memory\Available MBytes
\LogicalDisk(_Total)\% Free Space
```

- Confirm data is arriving by checking the heartbeat in the workspace (a Kusto query, taught in module 49):

```kusto
Heartbeat
| summarize LastSeen = max(TimeGenerated) by Computer
| order by LastSeen asc
```

- Any computer whose `LastSeen` is more than a few minutes old has a broken agent or is down.
- On a Linux EC2 instance, the CloudWatch agent is started with its configuration file:

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json
```

### Common mistakes
- Looking for memory or disk-space metrics on a VM with no agent.
- Installing the agent but never attaching a data collection rule.
- Leaving out the IAM role on an EC2 instance, so the agent runs but cannot publish.
- Collecting every counter at a 10-second interval, which fills the workspace and the bill.

### Key terms
- **Host metric**: a metric the provider measures from outside the VM.
- **Guest metric**: a metric measured by an agent inside the operating system.
- **Azure Monitor Agent**: the agent that collects data from VMs for Azure Monitor.
- **Data collection rule**: the resource that defines what an agent collects and where it sends it.
- **CloudWatch agent**: the AWS agent for guest metrics and logs.
- **Heartbeat**: a regular signal that shows an agent is alive.

## Lesson 4: Dashboards

A dashboard answers one question for one audience at a glance. A wall of forty graphs answers none.

### Key ideas
- A dashboard is a saved arrangement of **tiles**: charts, single numbers, tables and log query results.
- In Azure, you can use **portal dashboards** (simple tiles pinned from Metrics Explorer and other pages), **Azure Workbooks** (richer, interactive reports with parameters such as a subscription picker) and **Azure Managed Grafana** for teams that already use Grafana.
- In AWS, **CloudWatch dashboards** hold widgets for metrics, logs and alarms. A dashboard can show several regions at once.
- Sharing is permissions. An Azure dashboard is a resource, so you publish it to a resource group and give people an RBAC role there (module 11). A CloudWatch dashboard is shared through IAM permissions or by sharing it with named people or a link, depending on your settings.
- Good design rules: put the most important signal at the top left, use the same time range on every chart, label units, mark thresholds with a line, and show **current status** (a simple healthy or unhealthy tile) next to the trends.
- Define dashboards as code (an ARM or Bicep template, or the JSON that CloudWatch accepts) so they can be rebuilt and kept in source control with everything else.

### In practice
- Build the first version in the portal, then export it. For CloudWatch, a dashboard body is JSON, and you can create it from the command line:

```bash
aws cloudwatch put-dashboard \
  --dashboard-name ops-health \
  --dashboard-body file://dashboard.json
```

- A minimal widget in that file shows one metric with a threshold line:

```json
{
  "widgets": [
    {
      "type": "metric",
      "x": 0, "y": 0, "width": 12, "height": 6,
      "properties": {
        "title": "ERP CPU (%)",
        "region": "us-east-1",
        "metrics": [["AWS/EC2", "CPUUtilization", "InstanceId", "i-0abc123def4567890"]],
        "period": 300,
        "stat": "Average",
        "annotations": { "horizontal": [{ "label": "Warning", "value": 80 }] }
      }
    }
  ]
}
```

- In Azure, open Metrics Explorer for the VM, pick `Percentage CPU`, add a filter or split if needed, choose **Save to dashboard**, then pin to a shared dashboard in the production resource group.
- Show the dashboard to the person who asked. If they cannot tell in ten seconds whether anything is wrong, simplify it.

### Common mistakes
- Putting every available metric on the page.
- Building a private dashboard that nobody else can open.
- Using a different time range on each chart, so the graphs cannot be compared.
- Hiding the unit or the threshold, so a number such as 73 means nothing.

### Key terms
- **Dashboard**: a saved page of charts and numbers for one audience.
- **Tile or widget**: one chart or number on a dashboard.
- **Workbook**: an interactive Azure Monitor report with parameters.
- **Threshold**: the value at which a metric counts as a problem.
- **Dashboard as code**: a dashboard defined in a template or JSON so it can be redeployed.

## Lesson 5: What to monitor first

You cannot watch everything, and you should not try. Start with the signals that show users are hurt, then add detail.

### Key ideas
- Use a simple checklist for any server: **utilisation** (how busy), **saturation** (how much is waiting or nearly full) and **errors**. For a service that users call, add **latency** (how slow) and **traffic** (how much).
- For a VM, the first four are **availability** (is it up and sending data?), **CPU**, **memory** and **disk space**. Add disk latency and network errors once those are covered.
- Disk space deserves special attention because a full disk is slow to fill, easy to predict and very damaging.
- Good thresholds come from the system's normal behaviour. Watch it for a week, note the usual peak, and set the warning above it. A common starting point is a warning at 80% and a critical level at 90% for disk and memory. A short CPU spike is normal; a sustained high average is the signal.
- Monitor from the **user's** point of view too: an **availability test** (a synthetic probe that requests a page every few minutes) finds problems that host metrics miss.
- Watch the monitoring itself: the agent heartbeat, ingestion volume and cost.
- Write down what each signal means and who responds. A dashboard with no owner decays.

### In practice
- A first dashboard for a small fleet:

| Tile | Source | Warning | Critical |
|---|---|---|---|
| Heartbeat age | Agent | 5 minutes | 15 minutes |
| CPU, 5-minute average | Host metric | 80% | 95% |
| Memory available | Guest metric | 20% free | 10% free |
| Disk free space, each volume | Guest metric | 20% free | 10% free |
| Failed sign-ins | Log query | Above normal | Spike |

- Review the page weekly for the first month and remove tiles that nobody used.
- Tell the team where it lives. A short note works:

```text
Production health dashboard: Azure portal > Dashboards > "Prod Health" (rg-monitoring).
Reader access for the IT team. Owner: cloud team. Reviewed monthly.
```

### Common mistakes
- Setting thresholds from a guess and never checking them against real usage.
- Watching host CPU but not disk space, then finding a full disk after the outage.
- Treating no data as healthy. A flat line or a gap is a warning.
- Building a dashboard with no owner, so broken tiles stay broken.

### Key terms
- **Saturation**: how full or backed-up a resource is.
- **Availability test**: a synthetic check that probes a service from outside.
- **Baseline**: the normal range of a metric.
- **Warning and critical thresholds**: two levels that separate "look soon" from "act now".

## Lesson 6: Azure Monitor Agent and data collection rules

Metrics from the host tell you little about what is happening inside a VM. The Azure Monitor Agent (AMA) collects performance counters, event logs and syslog from inside the machine, and a data collection rule (DCR) says what to collect and where to send it.

### Key ideas
- **Azure Monitor Agent** is the current agent for Azure VMs, scale sets and Azure Arc servers. It replaces the older Log Analytics agent (retired in August 2024) and the legacy Azure diagnostics extension.
- The agent collects nothing until a **data collection rule** is **associated** with the machine. Rules and associations are separate objects, so one rule can cover hundreds of machines.
- A DCR has three parts: **data sources** (which counters, event logs or syslog facilities), **destinations** (usually a Log Analytics workspace) and **data flows** (which stream goes to which destination).
- You can **filter** at collection time. A Windows event query such as `System!*[System[(Level=1 or Level=2)]]` collects only critical and error events. Collecting less cuts cost and noise.
- A DCR can include a **transformation**, a short KQL query that changes or drops rows before they are stored.
- The agent uses a **managed identity** to send data, so no workspace key is stored on the VM.
- **Policy** can install the agent and attach the rule to every new VM, which removes the "someone forgot" gap.
- On AWS, the **CloudWatch agent** does the same job. A JSON configuration file, often kept in Systems Manager Parameter Store, says which metrics and logs to send.

### In practice
- Save a small rule as `dcr.json`. It collects CPU and free disk every 60 seconds and sends them to a workspace:

```json
{
  "location": "eastus",
  "properties": {
    "dataSources": {
      "performanceCounters": [{
        "name": "perf60",
        "streams": ["Microsoft-Perf"],
        "samplingFrequencyInSeconds": 60,
        "counterSpecifiers": [
          "\\Processor Information(_Total)\\% Processor Time",
          "\\LogicalDisk(_Total)\\% Free Space"
        ]
      }]
    },
    "destinations": {
      "logAnalytics": [{
        "name": "ws-prod",
        "workspaceResourceId": "/subscriptions/<sub-id>/resourceGroups/rg-monitoring/providers/Microsoft.OperationalInsights/workspaces/law-prod"
      }]
    },
    "dataFlows": [{ "streams": ["Microsoft-Perf"], "destinations": ["ws-prod"] }]
  }
}
```

- Create the rule, install the agent and associate the rule:

```bash
az monitor data-collection rule create --name dcr-prod-vms \
  --resource-group rg-monitoring --location eastus --rule-file dcr.json

az vm extension set --name AzureMonitorWindowsAgent \
  --publisher Microsoft.Azure.Monitor --vm-name vm-web01 --resource-group rg-prod

az monitor data-collection rule association create --name assoc-web01 \
  --rule-id <dcr-resource-id> --resource <vm-resource-id>
```

- Check the data arrived with a query in the workspace: `Perf | where Computer == "vm-web01" | take 10`. Allow a few minutes after the association.

### Common mistakes
- Installing the agent and expecting data, with no rule associated.
- Collecting every event log at full detail, then being surprised by the bill.
- Running the old and new agents on the same machine and collecting every record twice.
- Putting the workspace in a region the team cannot reach, or forgetting who is allowed to query it.
- Never checking for a gap in data, so a stopped agent goes unnoticed.

### Key terms
- **Azure Monitor Agent (AMA)**: the agent that collects data inside a VM.
- **Data collection rule (DCR)**: the definition of what to collect, where to send it and how to shape it.
- **Association**: the link between a DCR and a machine.
- **Log Analytics workspace**: the store that holds collected logs and performance data.
- **CloudWatch agent**: the AWS agent that sends metrics and logs from inside an EC2 instance.
