# Module 47: Monitoring with Azure Monitor and CloudWatch

You cannot run what you cannot see. Cloud providers produce a steady stream of numbers and text about every resource, but they only help if someone collects them, draws them and knows which ones matter. This module covers the two kinds of telemetry, the monitoring services in Azure and AWS, how to get memory and disk numbers out of a VM, how to build a dashboard, and what to watch first. One example runs through it: Harbor Foods, a food wholesaler whose ordering system runs on a VM named `vm-erp01`, and whose small IT team has to know when something is wrong before the warehouse phones to say so.

## Lesson 1: Metrics versus logs

On a Monday morning the warehouse at Harbor Foods phones IT: the ordering screen is slow. The administrator has two very different kinds of evidence to look at. One is a graph showing the server's processor running flat out since 06:00. The other is a pile of text records, among them an error that says a scheduled job started twice. The graph says that something is wrong and when it began. The text says why. Monitoring data comes in these two main shapes, and knowing which one answers your question saves hours. By the end of this lesson you will be able to tell a metric from a log, understand how metrics are summarised and why that can hide problems, and name the three places monitoring data comes from.

### Metrics: numbers over time

A **metric** is a number that is measured at regular intervals, for example "CPU is at 93% at 14:05, 94% at 14:06". Each reading has a name, a value and a timestamp, and often one or more **dimensions**, which are labels such as the VM name or the disk letter. Dimensions let you slice the same metric: "CPU" can be shown for every VM at once or for `vm-erp01` alone. A series of readings over time is called a **time series**, and it is what produces a line graph.

Metrics are small and simple, so they are cheap to store, fast to query and ideal for graphs and for alerts that must fire quickly. Their weakness is that a number carries little explanation. It tells you that CPU is high, not which program caused it.

### Logs: records of events

A **log** is a record that something happened, with a timestamp and details in text or fields. An example is "user admin failed to sign in from 203.0.113.10". Logs are much larger than metrics and slower to search, but they are where the explanation lives: which user, which file, which error code. You search a log by filtering and querying it, which module 49 teaches for Azure.

A third kind, a **trace**, follows a single request through several services so that developers can see where time is spent. This module concentrates on metrics and logs, which are what an administrator uses daily. Together they feed **observability**, which means how well you can understand what a system is doing from the data it produces. Monitoring is the daily use of that data: watching, alerting and reporting.

### How metrics are summarised

Metric systems rarely keep every raw reading for ever. They **aggregate** readings over an interval: the average, minimum, maximum, sum or count for each minute or each five minutes. You choose the aggregation when you chart or alert, and the choice changes the story. Suppose `vm-erp01` runs at 100% CPU for 30 seconds, then idles. A five-minute average shows about 10%, and the spike has vanished into the average. The maximum for the same five minutes would show it plainly. So match the aggregation to the question: use the average for the general trend and the maximum for spikes, and remember that a graph showing five-minute points cannot reveal what happened in between.

Time matters as well. Azure and AWS store timestamps in UTC. When you compare a graph with a user's report of "around 9 o'clock", convert to the same time zone first, or you will be looking at the wrong hour.

### Where the data comes from

There are three sources. **Platform** data comes from the provider and describes the resource as the provider sees it: the hypervisor, the software that runs VMs, can measure a VM's CPU and network traffic without touching the VM. **Guest** data comes from inside the operating system, such as free disk space and memory in use, which the provider cannot see from outside (lesson 3 shows how to collect it). **Application** data comes from your own software, such as the number of orders processed per minute. A complete picture usually needs all three, and a common mistake is to assume that the provider's numbers already include the guest's.

### Using the two together

The practical workflow is to start with a metric and finish with a log. A graph shows the symptom and its start time. You then search the logs for the same window, a few minutes either side, to find what changed. At Harbor Foods the CPU graph shows the climb starting at 06:00, and the logs for 05:55 to 06:05 show the duplicated scheduled job. The metric found the problem and the log explained it. Going the other way works too: a log message about a failed job can lead you to a metric that shows how often it happens. Either way, the shared timestamp is what links the two, which is why the time zone matters so much.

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

### Key ideas

- A metric is a number sampled over time, with dimensions to slice it. It shows that something is wrong.
- A log is a timestamped record of an event. It shows why.
- Metrics are aggregated over intervals, so a short spike can disappear in an average. Pick the aggregation to match the question.
- Data comes from the platform (outside), the guest (inside the OS) and the application.
- Work from a metric symptom to the logs for the same time window, in the same time zone.

### Key terms

- **Metric**: a numeric measurement sampled over time.
- **Log**: a timestamped record of an event.
- **Dimension**: a label that splits a metric, such as VM name.
- **Aggregation**: how samples are combined over an interval, such as average or maximum.
- **Observability**: how well you can understand a system from its telemetry.

## Lesson 2: Azure Monitor and CloudWatch

Harbor Foods now has a VM in Azure and a few servers in AWS, and the question is where all this data lives and how to look at it. Each provider has one main service that stores telemetry, draws graphs and triggers alerts: Azure Monitor and Amazon CloudWatch. They are built from similar parts under different names, which makes it easy to carry what you learn in one over to the other. This lesson names the parts, explains what each collects automatically and what you must switch on, and notes how long the data is kept.

### Azure Monitor: two data stores

**Azure Monitor** is the umbrella name for Azure's monitoring features. Underneath are two data stores. **Azure Monitor Metrics** is a time-series database for numbers. **Azure Monitor Logs** holds log and performance data in a **Log Analytics workspace**, where you search it with a query language (module 49). Different questions go to different stores: fast graphs and alerts on numbers go to Metrics, and deep investigation goes to Logs.

Most Azure resources produce **platform metrics** automatically. There is nothing to set up and no charge for collecting or storing them, and Azure collects them at one-minute intervals unless a metric says otherwise. Platform metrics are kept for 93 days, which is the first retention limit to remember: if you need to look back further, you must send them elsewhere.

### The activity log and resource logs

Two kinds of logs behave differently, and confusing them causes many "where is my data?" questions. The **activity log** is automatic and records control-plane operations, which are the management actions taken on resources, such as "VM restarted" or "network security group rule changed", along with who did it. Azure keeps it for 90 days. It does not record what happens inside a VM.

**Resource logs** are detailed records of what a service itself is doing, for example a storage account's read requests. They are not collected by default. You must create a **diagnostic setting** on the resource, which says which logs and metrics to send and where: to a Log Analytics workspace, a storage account or an event hub. A diagnostic setting is also how you keep platform metrics or the activity log beyond their retention. Create one per resource, and delete it when you delete the resource.

### Tools you meet in Azure Monitor

**Metrics Explorer** in the portal charts a metric, filters it and splits it by dimension. **Application Insights** watches the performance of applications and can run availability tests from outside. **VM insights** collects guest performance data from your VMs and presents it in prebuilt views. You will see these names in the portal, and all of them are parts of Azure Monitor and use the same stores. When a feature name is unfamiliar, ask two questions: where does its data end up (Metrics or a Log Analytics workspace), and does it need anything installed or switched on. Platform metrics and the activity log need nothing. Resource logs need a diagnostic setting, and guest data from a VM needs an agent.

### CloudWatch in AWS

**Amazon CloudWatch** plays the same role. **CloudWatch Metrics** stores metrics, grouped into **namespaces** that act as containers: EC2's metrics are in the `AWS/EC2` namespace, for example. **CloudWatch Logs** stores logs in **log groups**, each containing **log streams**. **CloudWatch Alarms** watch a metric and act when it crosses a threshold (module 48). The counterpart of the Azure activity log is **AWS CloudTrail**, which records who called which AWS API.

CloudWatch keeps metrics for 15 months but reduces the detail as they age: one-minute data points are kept at that resolution for 15 days, then combined into five-minute points kept to 63 days, then into one-hour points kept to 455 days. The consequence is that an old graph is smoother than a recent one, so a spike from last year may no longer be visible.

### How the two compare

The table below lines up the matching parts. Use it as a translation guide: if a colleague who knows AWS says "check CloudTrail", the Azure place to look is the activity log, and "put that in a log group" corresponds to sending the data to a Log Analytics workspace. The names differ but the questions are the same, namely where the numbers live, where the text records live, and how to find out who changed a resource.

| Idea | Azure | AWS |
|---|---|---|
| Metrics store | Azure Monitor Metrics | CloudWatch Metrics |
| Log store | Log Analytics workspace | CloudWatch Logs |
| Who did what (control plane) | Activity log | CloudTrail |
| Collect from inside a VM | Azure Monitor Agent | CloudWatch agent |
| Dashboards | Azure dashboards, Workbooks | CloudWatch dashboards |

Use the portal to explore and the command line or templates to repeat the same setup in every environment.

### What it costs

Cost follows the data. Platform metrics in Azure cost nothing to collect and store, and the activity log is free for its 90 days. Logs are the part that is billed: you pay for the volume of data you send into a Log Analytics workspace or to CloudWatch Logs, and for how long you keep it. That is why you choose carefully what to collect (lesson 3 and lesson 6) and why a diagnostic setting that sends every log category from every resource can become the surprise line on the monthly bill.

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

This asks for the VM's CPU percentage in five-minute steps (`PT5M` is a standard way to write five minutes), giving both the average and the maximum for each step.

- AWS, for the same idea (times are UTC):

```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc123def4567890 \
  --start-time 2026-12-16T00:00:00Z --end-time 2026-12-16T06:00:00Z \
  --period 300 --statistics Average Maximum
```

The namespace and metric name pick the metric, the dimension picks the instance, and the period is in seconds.

- Use the portal for exploring and the CLI or templates for repeating the setup in every environment.

### Common mistakes

- Expecting resource logs to appear without a diagnostic setting.
- Forgetting that the activity log is not detailed OS logging; it records what was done to the resource, not what happened inside the VM.
- Trusting data older than the retention period will still exist. Export what you need to keep.
- Mixing up CloudTrail (who called the API) with CloudWatch Logs (what the software wrote).

### Key ideas

- Azure Monitor has Metrics (time series) and Logs (a Log Analytics workspace). CloudWatch has Metrics, Logs and Alarms.
- Platform metrics are automatic and free to collect, and are kept 93 days in Azure.
- The activity log (Azure) and CloudTrail (AWS) record management actions, not what happens inside a VM.
- Resource logs need a diagnostic setting before they go anywhere.
- CloudWatch keeps metrics 15 months but loses resolution with age.

### Key terms

- **Azure Monitor**: Azure's service for collecting, analysing and acting on telemetry.
- **Log Analytics workspace**: the store for Azure Monitor Logs.
- **Activity log**: the record of control-plane operations on Azure resources.
- **Diagnostic setting**: the rule that sends resource logs and metrics to a destination.
- **CloudWatch**: AWS's metrics, logs and alarms service.
- **CloudTrail**: AWS's record of API activity.

## Lesson 3: Collecting VM metrics

The administrator at Harbor Foods wants an alert before `vm-erp01` runs out of disk space, and opens the VM's metrics in the portal. CPU is there, and so is network traffic, but there is no line for free disk space or memory. This is not a fault. A provider can see what a VM does from the outside, and it cannot see inside the guest operating system. Getting memory and disk numbers needs software running inside the VM. This lesson explains the split between host and guest data, how the Azure and AWS agents work, and how to confirm that they are really sending data.

### Host metrics and guest metrics

**Host metrics** are measured by the hypervisor, the layer of software that runs the VMs on a physical server. It can see how much CPU time the VM uses, how much data goes in and out over the network, and how many disk reads and writes happen. These come free and automatically, with nothing to install.

**Guest metrics** are measured inside the operating system: memory in use, free space on each volume, the number of running processes, and Windows or Linux performance counters (the operating system's own built-in measurements). The hypervisor cannot see these, because to the hypervisor the guest's memory is just a block it handed over. To collect them you install an **agent**, a small program that reads these values and sends them to the monitoring service.

### The Azure Monitor Agent and data collection rules

In Azure, the agent is the **Azure Monitor Agent (AMA)**, installed on a VM as a **VM extension**, an add-on that Azure installs and manages for you. Installing it is not enough. It does nothing until it is told what to collect, and that instruction comes from a **data collection rule (DCR)**: a separate Azure resource that lists the counters and logs to collect and where to send them. A rule is connected to a VM by an **association**.

Because the rule is separate from the VM, one rule can serve many VMs, and one VM can have more than one rule. That keeps a fleet consistent: change the rule once, and every associated VM follows. The agent fetches its rules from Azure and checks for updates periodically.

AMA replaced the older Log Analytics agent, which Microsoft retired on 31 August 2024. If you meet a machine that still uses the old one, plan to migrate it.

### The CloudWatch agent in AWS

AWS uses the **CloudWatch agent**. It is configured with a JSON file, which can be stored on the instance or in a parameter in Systems Manager Parameter Store, listing the metrics and log files to send. It also needs permission: the EC2 instance must have an **IAM role** that allows writing to CloudWatch, otherwise the agent runs but cannot publish anything.

Be aware of what EC2 sends without an agent. By default, EC2 reports its host metrics every 5 minutes (called basic monitoring), except the status check metrics, which are already one-minute. If you turn on detailed monitoring, the default instance metrics come every 1 minute, and CloudWatch charges for each metric at its standard price. Memory and disk space are not in the default set either way. They need the agent.

### Checking that the agent works

A VM that has stopped sending data is easy to mistake for a healthy one, because a flat line and a missing line look similar at a glance. The defence is a **heartbeat**: a small record that the agent sends about once a minute. If a machine's latest heartbeat is old, either the agent has failed or the VM is down. In Azure, heartbeats are stored in a table called `Heartbeat` in the Log Analytics workspace, and a short query can list the last time each computer was seen. Make this check a routine, and alert on it (module 48).

### Collecting what you need, not everything

Each counter and each sampling interval adds data, and data costs money to ingest and store. Collect the essentials at a sensible interval, such as a minute, and add more only when you have a question that needs it. For `vm-erp01` the essentials are CPU, available memory and free space on each disk.

The arithmetic shows why. A counter sampled every 60 seconds produces 1,440 records per VM per day. Sampled every 10 seconds it produces 8,640, six times as many, and that is for one counter on one VM. Multiply by ten counters and twenty VMs and the difference is large, while free disk space almost never changes meaningfully in ten seconds. Choose the interval from how fast the thing can really change and how quickly you need to know. Linux VMs follow the same pattern with the Linux version of the agent, `AzureMonitorLinuxAgent`, which collects Linux performance counters and syslog messages according to the rule.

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

The first command installs the agent extension, and `--enable-auto-upgrade` lets Azure keep it current. The second connects the VM to the rule `dcr-windows-perf`.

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

This takes every heartbeat record, finds the newest time for each computer and lists the oldest first. Any computer whose `LastSeen` is more than a few minutes old has a broken agent or is down.

- On a Linux EC2 instance, the CloudWatch agent is started with its configuration file:

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json
```

`fetch-config` loads the configuration, `-m ec2` says the instance is an EC2 machine, and `-s` starts the agent with it.

### Common mistakes

- Looking for memory or disk-space metrics on a VM with no agent.
- Installing the agent but never attaching a data collection rule.
- Leaving out the IAM role on an EC2 instance, so the agent runs but cannot publish.
- Collecting every counter at a 10-second interval, which fills the workspace and the bill.

### Key ideas

- Host metrics (CPU, network, disk operations) are measured outside the VM and are automatic. Guest metrics (memory, disk space) need an agent inside.
- In Azure, the Azure Monitor Agent collects only what an associated data collection rule says.
- In AWS, the CloudWatch agent needs a configuration file and an IAM role. EC2 host metrics arrive every 5 minutes by default.
- A heartbeat shows whether the agent is alive. Check it, because a silent VM looks like a quiet one.
- Collect what you need at a sensible interval to control cost.

### Key terms

- **Host metric**: a metric the provider measures from outside the VM.
- **Guest metric**: a metric measured by an agent inside the operating system.
- **Azure Monitor Agent**: the agent that collects data from VMs for Azure Monitor.
- **Data collection rule**: the resource that defines what an agent collects and where it sends it.
- **CloudWatch agent**: the AWS agent for guest metrics and logs.
- **Heartbeat**: a regular signal that shows an agent is alive.

## Lesson 4: Dashboards

The operations manager at Harbor Foods does not want to open Metrics Explorer, pick a resource and choose a time range. She wants to glance at one page in the morning and know whether anything needs attention. That page is a dashboard. A dashboard answers one question for one audience at a glance, and a wall of forty graphs answers none. In this lesson you will learn what a dashboard is made of, which dashboard tools Azure and AWS provide, how sharing works, how to design a page people can read in seconds, and why it is worth defining dashboards as code.

### What a dashboard is

A dashboard is a saved arrangement of **tiles** (AWS calls them **widgets**): line charts of metrics, single numbers, tables and the results of log queries. The value is not in any single tile but in the choice and the layout: the few signals that tell this audience whether things are well. The operations manager needs "orders are being processed and the server is healthy". An engineer investigating a slowdown needs CPU, disk latency and error counts side by side. They are different dashboards.

### Dashboard tools in Azure

Azure has several options. **Portal dashboards** are the simplest: you pin charts from Metrics Explorer, and other portal pages, onto a page as tiles. **Azure Workbooks** are richer, interactive reports. They combine text, charts and log queries and support parameters such as a drop-down to pick the subscription or the time range, so one workbook can serve many people and many environments. **Azure Managed Grafana** is a hosted version of Grafana, a popular open-source dashboard tool, for teams that already use it.

A portal dashboard is itself an Azure resource, which has a consequence for sharing. When you share it, you publish it to a resource group and give people an Azure role there, such as Reader (module 11). A dashboard you merely save privately can be seen only by you, which is the usual reason colleagues say they cannot open the page.

### Dashboards in AWS

**CloudWatch dashboards** hold widgets for metrics, logs and alarms. A single dashboard can show data from several Regions, which helps when a service spans them. Access is controlled through IAM permissions, and CloudWatch also lets you share a dashboard with named people or through a link, depending on how you configure sharing. Dashboards can include alarm widgets, which show whether an alarm is currently in its normal or alarm state, so the page shows "is anything wrong now" next to the trends. A dashboard is stored in CloudWatch and has a name, which is why the `put-dashboard` command later in this lesson can both create it and update it.

### Which tool to choose

Start simple. A portal dashboard or a CloudWatch dashboard with six to ten tiles is enough for a small team's daily check. Move to a Workbook when you need the same report to work for several subscriptions or environments, when you want a parameter such as a time-range picker or a VM selector, or when you want to mix charts with explanatory text and log query results. Choose Managed Grafana only if people already know Grafana or you need to combine data from many sources. A more powerful tool is not a better dashboard, and the simplest one that serves the audience is the right one.

### Designing a page people can read

A few rules make the difference between a dashboard that is used and one that is ignored. Put the most important signal at the top left, where the eye starts. Use the same time range on every chart so the graphs can be compared line by line, because a spike at 09:00 on one chart and a different window on the next hides the connection. Always show units, and draw a line at the threshold, so that "73" becomes "73% against a warning at 80%". Show current status, such as a simple healthy or unhealthy tile, next to the trends, because a person arriving cold wants "is it OK now?" before "how has it been?". Finally, limit the number of tiles. If someone cannot tell in ten seconds whether anything is wrong, simplify it.

### Dashboards as code

A dashboard built by clicking in a portal exists in one place and is easy to lose or to drift from what other environments have. Both clouds let you describe a dashboard in a file: an ARM or Bicep template for Azure, JSON for CloudWatch. Keep that file in source control with the rest of your infrastructure so you can rebuild the dashboard in a new environment, review changes and roll them back. A practical route is to build the first version by hand in the portal, then export it.

### In practice

- Build the first version in the portal, then export it. For CloudWatch, a dashboard body is JSON, and you can create it from the command line:

```bash
aws cloudwatch put-dashboard \
  --dashboard-name ops-health \
  --dashboard-body file://dashboard.json
```

`put-dashboard` creates the dashboard, or replaces one of the same name, from the JSON file.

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

The `x`, `y`, `width` and `height` place the widget on the grid, `metrics` names the metric and its instance, and `annotations` draws the warning line at 80.

- In Azure, open Metrics Explorer for the VM, pick `Percentage CPU`, add a filter or split if needed, choose **Save to dashboard**, then pin to a shared dashboard in the production resource group.
- Show the dashboard to the person who asked. If they cannot tell in ten seconds whether anything is wrong, simplify it.

### Common mistakes

- Putting every available metric on the page.
- Building a private dashboard that nobody else can open.
- Using a different time range on each chart, so the graphs cannot be compared.
- Hiding the unit or the threshold, so a number such as 73 means nothing.

### Key ideas

- A dashboard is a saved page of tiles chosen for one audience and one question.
- Azure offers portal dashboards, Workbooks (interactive, with parameters) and Managed Grafana. AWS has CloudWatch dashboards, which can span Regions.
- Sharing is permissions: an Azure dashboard is a resource that needs a role on its resource group; CloudWatch uses IAM and sharing settings.
- Design for a glance: key signal top left, one time range, units, threshold lines, current status, few tiles.
- Define dashboards as code so they can be rebuilt and version-controlled.

### Key terms

- **Dashboard**: a saved page of charts and numbers for one audience.
- **Tile or widget**: one chart or number on a dashboard.
- **Workbook**: an interactive Azure Monitor report with parameters.
- **Threshold**: the value at which a metric counts as a problem.
- **Dashboard as code**: a dashboard defined in a template or JSON so it can be redeployed.

## Lesson 5: What to monitor first

A new administrator at Harbor Foods opens the metrics list for `vm-erp01` and finds dozens of choices. The temptation is to chart them all. The result is a page nobody can read, and the one signal that matters is hidden among the rest. You cannot watch everything and should not try. This lesson gives you a short, reliable order: start with the signals that show users are being hurt, set thresholds from real behaviour and not from guesses, and add detail only when you have a reason.

### A checklist that works for any server

Three ideas cover most servers. **Utilisation** is how busy the resource is, for example CPU at 70%. **Saturation** is how much work is waiting or how full something is, such as a disk at 95% or a queue of requests that cannot be served. **Errors** are things going wrong, such as failed requests or disk errors. For a service that users call, add two more: **latency**, how long a request takes, and **traffic**, how many requests arrive. These come from the way site reliability engineers think about services, and they apply to a VM as well as to a web application.

### The first signals for a VM

For a single VM, start with four. **Availability**: is it up and still sending data? This is the heartbeat from lesson 3. **CPU**: how busy is the processor? **Memory**: how much is left? **Disk space**: how much free space does each volume have? Add disk latency and network errors once those four are in place.

Disk space deserves special attention. A disk fills slowly, so the problem is easy to predict, but a full disk is brutal: databases stop, logs cannot be written and services fail, often in a confusing way. Few failures are cheaper to prevent.

### Setting thresholds from the system's behaviour

A **threshold** is the value at which a metric counts as a problem. The common mistake is to pick a round number without looking at the data. Instead, watch the system for about a week and note its normal peaks. Its normal behaviour is its **baseline**. Set the warning above the baseline peak, so it fires only when something unusual happens. A reasonable starting point for disk and memory is a warning at 80% used and a critical level at 90%. CPU is different: a short spike is normal and harmless, and the signal is a sustained high average, so alert on the average over several minutes and not on a single reading.

Use two levels. **Warning** means "look at this soon" and **critical** means "act now". Having both means the team is told early and does not learn about a problem only when it becomes an outage.

### The user's view and the monitoring system itself

Host metrics can all look healthy while users cannot use the application, perhaps because a certificate has expired or a dependency is down. An **availability test**, a synthetic check that requests a page or an endpoint from outside every few minutes, catches this. In Azure these are provided by Application Insights, which now offers Standard tests (the older URL ping tests are deprecated and scheduled for removal on 30 September 2028, so build new checks as Standard tests); in AWS you can use CloudWatch Synthetics, which runs scripts called canaries on a schedule.

Also watch the monitoring itself: the heartbeat, the amount of data being ingested, and its cost. A monitoring system that has silently stopped is worse than none, because it reassures people falsely. Treat missing data as a warning and not as good news.

### Ownership

Write down what each signal means and who responds. A dashboard with no owner decays: tiles break, thresholds drift and nobody notices. Put the owner, the reviewers and the location of the page where people will find it, and review it on a schedule. The same applies to every alert you add on top of these signals (module 48): each one should name who gets it and what they are expected to do, otherwise it becomes noise that people learn to ignore.

### Symptoms and causes

When deciding what to alert on, prefer symptoms to causes. A symptom is what the user feels: the application is slow, pages return errors, the service is unreachable. A cause is a possible reason: CPU is high, memory is low, a disk is filling. Symptom signals tell you that people are affected, so they are worth waking someone for. Cause signals help you diagnose and are best used as warnings and dashboard tiles, because high CPU may be perfectly healthy during a batch job. Disk space is the exception that straddles both: a disk about to fill is a cause that will certainly become a symptom, so it earns an alert before the symptom appears.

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

### Key ideas

- For any server, watch utilisation, saturation and errors. For a service, add latency and traffic.
- For a VM, start with availability, CPU, memory and disk space.
- Set thresholds from a week of normal behaviour, with a warning level and a critical level. Alert on sustained CPU, not single spikes.
- Add an availability test to see the service as users do, and monitor the monitoring.
- Missing data is a warning. Every dashboard needs an owner.

### Key terms

- **Saturation**: how full or backed-up a resource is.
- **Availability test**: a synthetic check that probes a service from outside.
- **Baseline**: the normal range of a metric.
- **Warning and critical thresholds**: two levels that separate "look soon" from "act now".

## Lesson 6: Azure Monitor Agent and data collection rules

Lesson 3 introduced the Azure Monitor Agent and its data collection rules in outline. Harbor Foods now has twenty Windows VMs and wants all of them to send the same counters and the same important event-log entries, and wants every new VM to do so without anyone remembering. That is what rules, associations and policy are for. In this lesson you will look inside a data collection rule, learn how to keep what you collect small and useful, and see how to roll the setup out to a whole fleet. The AWS counterpart appears at the end.

### What the agent covers

The Azure Monitor Agent runs on Azure VMs, virtual machine scale sets and servers outside Azure that are connected through Azure Arc, which brings them under Azure management. It collects performance counters, Windows event logs and Linux syslog (the standard Linux log messages) from inside the machine. It replaces the older Log Analytics agent, which Microsoft deprecated as of 31 August 2024. The agent authenticates to Azure with a **managed identity** (module 14), so no workspace key has to be stored on the VM.

### Inside a data collection rule

A data collection rule has three main parts. **Data sources** say what to collect: which performance counters, which event logs or which syslog facilities, and how often. **Destinations** say where the data goes, usually a Log Analytics workspace. **Data flows** connect the two, by saying which stream of data goes to which destination. In the example later in this lesson, the `Microsoft-Perf` stream of performance data flows to a workspace named in the rule.

A rule is only configuration. The data itself does not pass through it, and the agent applies the rule on the machine. A rule has no effect on a VM until an **association** connects them, and each association links one rule to one machine. Because rules and associations are separate objects, one rule can cover hundreds of machines, and a VM can have several rules, such as a company-wide baseline plus an extra rule for machines that run the ERP system. Create a new rule when the collection needs differ, not merely because you have another machine.

### Filtering at the source

Collecting everything is the fastest way to a large bill and a workspace full of noise. You can filter at collection time. For Windows event logs the rule can contain an XPath query, a short expression that selects only matching events. The query `System!*[System[(Level=1 or Level=2)]]` collects only critical and error events from the System log, and leaves out the informational ones. For Linux syslog you choose the facilities and the minimum severity.

A rule can also include a **transformation**, which is a short query written in the same language as Log Analytics (KQL) that runs on each record on its way to the workspace. It can drop rows you do not want or remove or add columns. Dropping data before it is stored means you never pay to ingest it.

### When no data arrives

If the workspace stays empty, work through the chain in order. Is the extension installed and running on the VM? Is there an association between the rule and this VM? Does the rule's destination point at the right workspace, and does the agent's identity have permission to send to it? Has enough time passed, since a new association can take several minutes to produce the first data? The Heartbeat query from lesson 3 helps to separate "the agent is alive but the rule is wrong" from "the agent is not running at all". Checking in this order is quicker than guessing, because each step rules out one link in the chain.

### Rolling it out to every VM

Doing this by hand for each VM invites gaps. Azure Policy, the service that enforces rules across a subscription (module 7 introduced it), has built-in policies that install the agent and create the association automatically, including for VMs created later. That removes the "someone forgot" gap, and it is the right approach once you have more than a handful of machines.

Avoid running the old and new agents on the same machine at the same time, because both collect the same data and you pay for every record twice.

### The AWS equivalent

On AWS, the **CloudWatch agent** does the same job on EC2 instances. Its JSON configuration file, often kept in Systems Manager Parameter Store so that many instances read the same one, says which metrics and log files to send, and an IAM role gives it permission to do so. The principle is the same: one definition of what to collect, applied to many machines. In practice that means the CloudWatch agent configuration is the AWS counterpart of the data collection rule, and the instance profile that grants write access to CloudWatch plays the part that the managed identity plays in Azure. Keeping one shared configuration in Parameter Store has the same benefit as one shared rule: change it once and the whole fleet follows the next time its agents fetch the configuration.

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

The `dataSources` block lists the counters and the 60-second interval, `destinations` names the workspace, and `dataFlows` sends the performance stream there.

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

### Key ideas

- The Azure Monitor Agent collects from inside Azure VMs, scale sets and Arc-connected servers, using a managed identity.
- A rule has data sources, destinations and data flows, and it works only when associated with a machine. One rule can serve many machines.
- Filter at collection time, with event queries or a transformation, to keep cost and noise down.
- Use Azure Policy to install the agent and attach rules to every VM, including new ones.
- The CloudWatch agent with a shared JSON configuration does the same on AWS.

### Key terms

- **Azure Monitor Agent (AMA)**: the agent that collects data inside a VM.
- **Data collection rule (DCR)**: the definition of what to collect, where to send it and how to shape it.
- **Association**: the link between a DCR and a machine.
- **Log Analytics workspace**: the store that holds collected logs and performance data.
- **CloudWatch agent**: the AWS agent that sends metrics and logs from inside an EC2 instance.
