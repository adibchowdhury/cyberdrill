# Module 50: Application Observability and SLOs

Metrics and alerts tell you a server is unhealthy. They do not tell you whether users can finish a purchase. This module moves from watching machines to watching applications: collecting telemetry with Application Insights and OpenTelemetry, following one request through many services, setting reliability targets with SLIs, SLOs and error budgets, running managed Prometheus and Grafana for container workloads, and building workbooks with KQL.

## Lesson 1: Application Insights and OpenTelemetry

Picture an online shop called Contoso Shop. Its virtual machines show low CPU and plenty of free memory, and every alert is green, yet customers write in to say that checkout hangs. Machine metrics describe the machine. They cannot tell you that one line of code is waiting on a slow database query. To find that kind of problem you need the application itself to report what it is doing. By the end of this lesson you will know what **observability** means, what an application sends to Application Insights, how OpenTelemetry fits in, and how to connect a small app to an Application Insights resource.

### From monitoring to observability

Module 48 taught you to monitor: you decide in advance what to measure, such as CPU, and you alert when it crosses a line. That works for failures you can predict. Applications also fail in ways nobody predicted, for example only for customers in one country, only when the basket holds more than ten items, or only after the last release. **Observability** is the ability to work out what is going on inside a system by asking questions of the data it emits, including questions you did not think of beforehand. The data an application emits about itself is called **telemetry**.

Telemetry comes in three classic shapes. **Metrics** are numbers measured over time, such as requests per second. They are cheap to store and good for dashboards and alerts. **Logs** are individual events with details, such as "payment declined for order 8841". They are rich but can be bulky. **Traces** record the path of one request as it passes through the code and through other services, with the time spent at each step. No single shape answers every question: a metric shows that checkout got slower, a trace shows which step got slower, and a log shows the error that step raised. Good observability keeps all three and lets you move between them.

### What Application Insights collects

**Application Insights** is the application performance monitoring feature of Azure Monitor. Once an application is connected to it, it records several kinds of telemetry automatically. **Requests** are the calls your app receives, with the URL, the result code, the duration and whether it succeeded. **Dependencies** are the calls your app makes to other things, such as a SQL database, a storage account or another web API. **Exceptions** are the errors your code raises, with the stack trace. **Traces** are the log messages your code writes. It also records custom metrics you define, and page views if you instrument the browser side.

Where the data lives matters, because it decides how you query it. A new Application Insights resource is **workspace-based**: it stores its data in a Log Analytics workspace, the same kind of store you used for logs in module 47. That means you query application telemetry with KQL, in the same place and with the same access controls as your other logs, and you can join the two. The older "classic" model, which kept data in a separate store, has been retired, so you will not create one. In the workspace the data appears in tables with names such as `AppRequests`, `AppDependencies`, `AppExceptions` and `AppTraces`. If you are reading the Application Insights blades in the portal, the same tables are called `requests`, `dependencies`, `exceptions` and `traces`.

### OpenTelemetry: instrument once, send anywhere

An application needs code that notices each request, times each database call and sends the result somewhere. Writing that code is called **instrumentation**. Years ago every monitoring vendor shipped its own library, so changing vendor meant re-instrumenting every app. **OpenTelemetry**, often written OTel, is an open standard that fixes this. It defines how telemetry is created and a common format, OTLP, for sending it. You instrument once with OpenTelemetry, and the data can go to Azure Monitor, to Prometheus, to AWS or to another backend by changing where it is exported, not the code.

Microsoft packages OpenTelemetry for Azure as a **distro**, a distribution: the standard OpenTelemetry pieces, an exporter that talks to Azure Monitor, and sensible defaults so it works with little setup. Microsoft Learn now recommends the Microsoft OpenTelemetry Distro for new .NET, Node.js and Python applications, and the Azure Monitor OpenTelemetry Distro for Java. The earlier Azure Monitor OpenTelemetry Distro keeps working for apps already using it, and Microsoft says those need no action. Do not initialise both distros in the same application. The Python distro needs Python 3.10 or later and the Node.js distro needs Node.js 22 or later. Browser code is the exception: page views from a web page use the Application Insights JavaScript SDK, which does not use OpenTelemetry. In every case, the distro collects requests, dependency calls and logs from common libraries such as web frameworks and HTTP clients without you writing a line per call.

Some hosts go one step further with **auto-instrumentation**: you switch on a setting, for example on Azure App Service, and the platform attaches the instrumentation with no code change. This is the quickest start, and good when you cannot or do not want to touch the code. **Code-based instrumentation**, where you add the distro to the app, takes more effort but lets you add your own detail, such as tagging every request with the customer's plan.

### Connecting an app to its resource

An app knows where to send telemetry through a **connection string**, a value that identifies one Application Insights resource and the endpoints to use. You copy it from the resource's Overview page. Microsoft's guidance is to set it as the environment variable `APPLICATIONINSIGHTS_CONNECTION_STRING` in production, and to put it in code only for local development. The connection string tells data where to go, and it is not a password that grants read access to your telemetry, but keeping it in app settings means you can point a test copy of the app at a test resource without editing the code.

For Contoso Shop's Python API the steps are: create the resource, install the distro, start it before the app handles requests, set the environment variable, deploy, and send some traffic. After a few minutes the **Overview** page shows requests and response times, and **Live metrics** shows requests within seconds. If nothing appears, the usual causes are a wrong or missing connection string, or an app that initialised the distro after its libraries had already loaded.

If two or more services send to the same Application Insights resource, you must give each a **cloud role name**, otherwise they merge into one blob on the Application Map. If you set none, the role name defaults to the name of the Application Insights resource, and the role instance to the machine name. The next lesson returns to this.

On AWS, the matching pieces are **AWS X-Ray** for traces, the **AWS Distro for OpenTelemetry** (ADOT) for collecting OTel data, and **CloudWatch Application Signals** for service-level views.

### In practice

You are asked to add telemetry to the Contoso Shop API. First create a workspace-based resource. The command needs the `application-insights` extension, and `--workspace` takes the full resource ID of an existing Log Analytics workspace:

```bash
az extension add --name application-insights

az monitor app-insights component create \
  --app appi-shop-prod \
  --location uksouth \
  --resource-group rg-prod \
  --workspace /subscriptions/<sub-id>/resourceGroups/rg-monitoring/providers/Microsoft.OperationalInsights/workspaces/log-prod
```

The command prints the new resource as JSON. Copy its `connectionString` value into the app's settings. Then install the Python distro and start it once, at startup, before the app does any work:

```bash
pip install microsoft-opentelemetry
```

```python
import logging
from microsoft.opentelemetry import use_microsoft_opentelemetry

# Name your own logger so the SDK's internal messages are not collected.
logger_name = "shop-api"
use_microsoft_opentelemetry(enable_azure_monitor=True, logger_name=logger_name)

logger = logging.getLogger(logger_name)
logger.setLevel(logging.INFO)
```

`enable_azure_monitor=True` selects Azure Monitor as the destination, and the connection string is read from the environment variable. Deploy, browse the shop, and open **Application Insights > Live metrics** to watch requests arrive. Then check the workspace for the data itself:

```kusto
AppRequests
| where TimeGenerated > ago(15m)
| summarize Requests = count() by ResultCode
```

A table of result codes with counts confirms telemetry is flowing and shows how many of the requests were errors.

### Common mistakes

- Treating Application Insights as a server monitor. It watches what the code does, and it complements VM metrics rather than replacing them.
- Hard-coding the connection string in source control, which makes it hard to use a different resource per environment.
- Logging personal data, passwords or tokens in traces and exceptions. Telemetry is stored and often read by many people.
- Collecting everything at full volume without thinking about cost. Lesson 2 covers sampling.

### Key ideas

- Observability means being able to ask new questions of a running system using the telemetry it emits.
- Metrics, logs and traces answer different questions, and good observability uses all three.
- Application Insights records requests, dependencies, exceptions, traces and custom metrics, and stores them in a Log Analytics workspace that you query with KQL.
- OpenTelemetry is an open standard, so you instrument once and choose the backend later.
- An app finds its resource through a connection string, kept in an environment variable in production.

### Key terms

- **Observability**: being able to understand a system's behaviour from its telemetry.
- **Telemetry**: the metrics, logs and traces a system emits about itself.
- **Application Insights**: Azure Monitor's application performance monitoring feature.
- **OpenTelemetry**: the open standard for generating and exporting telemetry.
- **Distro**: a packaged distribution of OpenTelemetry with an exporter and defaults for a particular backend.
- **Connection string**: the setting that tells an app which Application Insights resource to send data to.
- **Auto-instrumentation**: enabling telemetry through platform settings, without code changes.

## Lesson 2: Distributed tracing across services

When Contoso Shop was one program, a slow checkout meant looking at one program. Now a click on "Pay" reaches the web front end, which calls an orders API, which writes to a queue, which a worker reads before calling a payment service and a database. Each service keeps its own logs, so when a customer says "my payment took ten seconds", nobody can say which service was slow. A **distributed trace** solves this by following one request across every service it touches and presenting it as one story. By the end of this lesson you will know how a trace is built, how services share it, and how to use it to find the slow step.

### Traces and spans

A **trace** is the complete record of one request. It is made of **spans**, and each span is one timed step: an incoming HTTP request, a call to the database, a message sent to a queue. A span records when it started, how long it took, whether it succeeded, and attributes such as the URL or the SQL server name.

Spans form a tree. The first span, for the request arriving at the web front end, is the parent of the span for its call to the orders API, which in turn is the parent of the span for the database query. Every span in one trace carries the same **trace ID**, a long random identifier created when the request first enters the system. Each span also has its own **span ID** and records its parent's span ID. Those two facts, a shared trace ID and a parent pointer, are all that is needed to rebuild the tree from spans that were reported separately by different services.

### How services share a trace

The front end can only share its trace ID with the orders API if it passes it along. Services do this in an HTTP header on every outgoing call. The standard, from the W3C, is a header named `traceparent`, which holds a version, the trace ID, the ID of the calling span and a flags field. A typical value looks like `00-4bda799d7b9d4b0f9b0e7f5c0d2e3a11-00f067aa0ba902b7-01`. The receiving service reads the header, makes its new span a child of the one named in it, and passes the same trace ID on to its own callers. This is called **context propagation**.

Context propagation is also the most common reason traces break. If a service drops the header, or a library does not know the standard, the next service starts a fresh trace, and you see two half-stories instead of one. The same applies to queues and message buses: there is no HTTP header between the producer and the consumer, so the trace context has to be carried inside the message properties. If it is not, the trace stops at the queue. Using OpenTelemetry in every service, as lesson 1 recommended, matters here, because all services then speak the same header format.

### Reading traces in Application Insights

Application Insights stores a trace as ordinary rows in the telemetry tables, linked by an identifier that it calls the **operation ID**. It is the trace ID by another name: the request, its dependency calls, its exceptions and its log lines all carry the same `OperationId`. That means one query can pull everything one request did, across every service that reports to the same resource.

Two portal views draw this for you. The **Application Map** shows each service as a node and each call between them as a line, with the failure rate and average duration on the line. When the whole shop is slow, the map is the quickest way to see which dependency is red. The **End-to-end transaction details** view takes one operation and draws it as a timeline, with the spans nested underneath each other, so you can see at a glance that one span takes most of the width.

For the map to be readable, each service needs a **cloud role name**, the label that says which service emitted a piece of telemetry. With OpenTelemetry you set it through the standard `OTEL_SERVICE_NAME` environment variable, so the map shows `shop-web`, `shop-api` and `orders-worker` rather than one unnamed circle.

### Sampling: keeping the cost under control

Tracing every request in a busy system produces a great deal of data, and you pay for what you ingest. **Sampling** keeps only a share of the traces, for example one in ten. The Azure Monitor distros support fixed-percentage sampling, which keeps a set share, and rate-limited sampling, which keeps up to a set number of requests per second. The Java agent uses rate-limited sampling by default, at five requests per second, so telemetry can be missing above that rate. What matters is how you sample. If each service flips its own coin for each span, a trace may keep its front-end span and lose its database span, which leaves holes that make it useless. Good sampling decides once per trace, at the start, and every service follows that decision. It is also worth keeping every trace that contains an error, because failures are what you will search for later.

Sampling changes the counts in your data. If only one trace in ten is stored, counting rows undercounts requests by ten. Application Insights keeps an item count on sampled telemetry so that totals can be corrected, and lesson 5 shows where this matters.

### In practice

A customer reports that checkout took ten seconds. Support gives you the time and the order number. You find one slow request in the **Failures** or **Performance** blade and copy its operation ID. Then you follow it through every table:

```kusto
let op = "4bda799d7b9d4b0f9b0e7f5c0d2e3a11";
union AppRequests, AppDependencies, AppExceptions, AppTraces
| where OperationId == op
| project TimeGenerated, Type, AppRoleName, Name, DurationMs, Success
| order by TimeGenerated asc
```

`union` stitches the four tables together, `where OperationId == op` keeps only this one request, and `project` picks the columns worth reading. Read the result as a story from top to bottom. Suppose it shows that the web request took 4,200 ms, that 3,900 ms of that was a call to the orders API, and that 3,700 ms of the API's time was one SQL dependency. Now you know where to look, and the investigation takes minutes rather than a day of reading each service's logs.

To name a service for the map, set the standard variable in its configuration before it starts:

```bash
export OTEL_SERVICE_NAME=shop-api
```

### Common mistakes

- Running services without role names, so the Application Map is unreadable.
- Using different tracing libraries in each service, so their context headers do not match.
- Sampling randomly per span instead of per trace, which leaves traces with holes.
- Forgetting that third-party calls and queues need context propagation, so the trace stops at the boundary.

### Key ideas

- A trace is the full path of one request, made of timed spans in a parent and child tree.
- All spans in one trace share a trace ID, and Application Insights shows it as the operation ID.
- Services pass the trace to each other in the `traceparent` header, and queues need it inside the message.
- The Application Map finds the faulty service, and the end-to-end view finds the slow step.
- Sample whole traces, not single spans, and keep the failures.

### Key terms

- **Trace**: the full record of one request across services.
- **Span**: one timed step inside a trace.
- **Trace ID**: the identifier shared by every span in a trace.
- **`traceparent`**: the W3C header that carries trace context between services.
- **Context propagation**: passing the trace identifiers from one service to the next.
- **Cloud role name**: the label that says which service produced a piece of telemetry.
- **Sampling**: keeping only some telemetry to control volume and cost.

## Lesson 3: SLIs, SLOs and error budgets

Contoso Shop's product owner says, "The site must be reliable." The engineers hear a request to be perfect, and the finance team hears an open-ended bill. Nobody can tell whether the site is reliable enough today, so every outage becomes an argument. Service level objectives replace the vague word with a number that everyone has agreed in advance. By the end of this lesson you will be able to choose a good indicator, set an objective, work out the error budget in minutes, and explain how a budget settles the argument between shipping features and fixing reliability.

### Measuring what users feel

A **service level indicator (SLI)** is a measurement of how the service is behaving. The most useful form is a ratio: good events divided by all valid events, as a percentage. "Requests that returned a status below 500, divided by all requests" is an availability SLI. "Requests served in under 400 ms, divided by all requests" is a latency SLI. Because it is a ratio, it moves between 0% and 100%, and it is the same kind of number whether the shop serves a hundred requests or a hundred million.

Choose indicators from the user's side. Availability, latency, correctness (did the user get the right answer?) and freshness (how old is the data they see?) are things a user can feel. CPU at 90% is not: it may be harmless, or it may be the cause of slowness, but the user never experiences CPU. Treat resource metrics as causes to investigate, and keep the SLI for what the user would complain about.

### From indicator to objective

A **service level objective (SLO)** is a target for an SLI over a period of time. "99.9% of requests succeed over 30 days" is an SLO. The period matters, because the same percentage means very different things measured over a day or a quarter. Two or three SLOs per service are plenty; a long list means nobody remembers them.

A **service level agreement (SLA)** is different. It is a contract with customers, usually with a refund or credit if it is broken. The two are often confused. The SLO is the target your team steers by. If you promise customers 99.9% in an SLA, you should aim for a tighter internal SLO such as 99.95%, so you notice trouble before you owe anyone money.

You might ask why not aim for 100%. The reason is that 100% is almost impossible and very expensive, and users cannot tell the difference. Their own home networks, phones and browsers fail more often than 99.999% of the time, so extra reliability beyond a point is invisible to them while still costing the team features it could have built.

### The error budget

If the SLO is 99.9%, the system is allowed to be bad 0.1% of the time. That allowance is the **error budget**: 100% minus the target. Turn it into time to make it concrete. A 30-day period has 30 × 24 × 60 = 43,200 minutes, and 0.1% of that is 43.2 minutes of complete outage. At 99.95% the budget halves to 21.6 minutes. Each extra "nine" cuts the budget by a factor of ten, and the engineering cost of keeping inside it grows quickly.

The budget turns an argument into a decision. While plenty of budget remains, the team can release often and take sensible risks, because a bad release will not break the promise. Once the budget is spent, the rule agreed in advance applies: pause risky releases and put reliability work first until the budget recovers. The product owner and the engineers no longer debate feelings. They read the same number.

### Alerting on how fast the budget burns

Waiting until the budget is gone before reacting is too late. A **burn rate** says how fast you are spending it. A burn rate of 1 means that, if it continued, the budget would be used up exactly at the end of the period. A burn rate of 14.4 sustained for one hour uses 14.4 ÷ 720 = 2% of a 30-day budget, since a 30-day period has 720 hours. That is fast enough to deserve a page to the on-call engineer. A burn rate of 1 over several days is slow, and a ticket is enough.

Good practice is to alert on burn rate using two windows at once: a short one, such as five minutes, to confirm the problem is happening now, and a long one, such as an hour, to confirm it is not a blip. Both must be over the threshold for the alert to fire. That pages people for fast burns and keeps slow ones in the ticket queue, which fits the alert design you learned in module 48.

### In practice

You are asked to define Contoso Shop's checkout objectives. Write them in plain words first so everyone can agree:

| SLI | Good event | SLO | Window |
| --- | --- | --- | --- |
| Availability | Checkout request with a status below 500 | 99.9% | 30 days |
| Latency | Checkout request served in under 400 ms | 95% | 30 days |

Then work out the budgets and write the minutes into the runbook. For availability it is 43.2 minutes a month. For the 95% latency target, 5% of requests may be slow, which is a share of requests rather than minutes. Agree the rule for a spent budget at the same time, for example "no feature releases for checkout until the 30-day figure is back above target".

In Azure there is no single SLO object to click. You build the SLI as a KQL query on your telemetry, which lesson 5 shows, and alert on it with a log alert. In AWS, CloudWatch Application Signals can define SLOs for services directly. Review the numbers monthly. If you are always far under budget, either the SLO is too loose or the team is more careful about releasing than it needs to be.

### Common mistakes

- Picking an SLO from what the system happens to deliver today, with no user in mind.
- Setting too many SLOs, so none is watched.
- Counting planned maintenance or invalid client requests as failures, or hiding real failures by narrowing the definition.
- Having an SLO and doing nothing when the budget is spent.

### Key ideas

- An SLI is a measured ratio of good events to valid events, chosen from the user's point of view.
- An SLO is a target for an SLI over a period, and an SLA is a contract with consequences, kept looser than the SLO.
- The error budget is 100% minus the SLO. At 99.9% over 30 days it is 43.2 minutes.
- A budget turns reliability arguments into a rule: ship while there is budget, fix reliability when it is gone.
- Burn rate alerts with a short and a long window catch fast burns without paging for blips.

### Key terms

- **SLI**: a measured ratio describing service quality.
- **SLO**: a target for an SLI over a period.
- **SLA**: a contractual promise to customers, with consequences.
- **Error budget**: the amount of unreliability the SLO allows.
- **Burn rate**: how quickly the error budget is being used.

## Lesson 4: Managed Prometheus and Azure Managed Grafana

Contoso Shop has moved its API to containers on Azure Kubernetes Service (AKS). Containers start and stop all the time, so you care less about one machine and more about numbers such as requests per second across all copies of the API. The container world has a standard tool for that: Prometheus. This lesson explains what Prometheus is, what Azure runs for you, and how Grafana turns the numbers into dashboards. By the end you should be able to enable managed Prometheus on a cluster, connect Grafana to it, and write a basic query.

### How Prometheus works

**Prometheus** is an open-source monitoring system and the usual choice for Kubernetes. It works by **scraping**: every few seconds or minutes it makes an HTTP request to a list of endpoints, usually at the path `/metrics`, and each endpoint answers with its current numbers as plain text. Prometheus stores them as **time series**, a series being one metric with one set of labels, for example `http_requests_total` with `status_code="500"`. Labels are the key-value tags that let you slice a metric. You query the data with its own language, **PromQL**.

Running Prometheus yourself means looking after a server, its disk, its upgrades, its high availability and what happens when it fills up. **Azure Monitor managed service for Prometheus** removes that work. Microsoft runs a Prometheus-compatible store, keeps the data for 18 months, upgrades it and scales it. You keep the parts you care about: what is scraped, what you query and what alerts.

### Where the data goes

Managed Prometheus stores metrics in an **Azure Monitor workspace**. Be careful with this, because it is a different resource from the Log Analytics workspace that holds your logs and Application Insights data. If you search a Log Analytics workspace for Prometheus metrics, you will find nothing. Pricing is based on ingestion and query volume, and creating the workspace itself is free.

On AKS, you turn the feature on and Azure installs a collector in the cluster, using the Azure Monitor agent and a data collection rule that says where to send data. The collector scrapes the standard targets, including the kubelet, cAdvisor (container resource usage) and node exporters. To collect your own application's numbers you add a scrape configuration that points at its `/metrics` endpoint.

### Dashboards with Azure Managed Grafana

Numbers in a table are hard to read, so teams plot them. **Grafana** is a widely used open-source dashboard tool, and **Azure Managed Grafana** is a hosted version. It connects to the Azure Monitor workspace as a data source, and to Log Analytics and other sources, so one dashboard can show cluster metrics next to application logs. Users sign in with Microsoft Entra ID, and you give them Grafana roles through Azure role assignments, so you do not manage a separate set of passwords.

Because Grafana reads the same workspace as the alerts, the number on the dashboard and the number that pages someone cannot drift apart. Prometheus data can also be reached through the Azure portal, for example in metrics explorer with PromQL, and in Azure Workbooks.

### Rules and alerts

**Recording rules** precompute an expensive query and store the result as a new series, so dashboards load quickly. **Alert rules** test a query and fire when it is true. In managed Prometheus both are held in **Prometheus rule groups** inside the Azure Monitor workspace. Alerts from them route to the same action groups you built in module 48, so on-call people receive Prometheus alerts and Azure Monitor alerts in the same way. A typical alert rule for Contoso Shop would fire when the share of 5xx responses stays above 2% for ten minutes, and its `for` duration stops a single bad scrape from waking anyone. Recording rules are worth adding for any query that dashboards and alerts both use, because the heavy calculation then runs once instead of every time someone opens a page.

### Metrics or Application Insights?

Both are useful, and they answer different questions. Prometheus is strong at numeric metrics from clusters and exporters, such as node pressure, pod restarts and request rates. Application Insights is strong at individual requests, traces and exceptions. A typical team uses Prometheus to notice that error rate has risen and Application Insights to find which request failed and why. AWS offers the same pairing as **Amazon Managed Service for Prometheus** and **Amazon Managed Grafana**.

One danger to know early is **cardinality**, the number of distinct time series a metric creates. Every unique combination of label values is a separate series. A label with a few values, such as `status_code`, is fine. A label with a value per user, such as a user ID, can create millions of series, which slows queries and raises the bill.

### In practice

You are asked to get cluster metrics onto a dashboard. Enable managed Prometheus on the existing cluster. With no workspace named, this creates an Azure Monitor workspace and installs the collector. Add `--azure-monitor-workspace-resource-id` to use an existing workspace, and `--grafana-resource-id` to link a Grafana instance in the same step:

```bash
az aks update \
  --name aks-prod --resource-group rg-prod \
  --enable-azure-monitor-metrics
```

Then create a Managed Grafana instance. The command needs the `amg` extension:

```bash
az extension add --name amg
az grafana create \
  --name grafana-prod --resource-group rg-monitoring
```

Link the cluster's workspace to Grafana, open one of the Kubernetes dashboards, and check that your nodes and pods appear. Then try a PromQL query for the per-second request rate by status code over the last five minutes. The metric name depends on what your app exports:

```promql
sum by (status_code) (rate(http_requests_total[5m]))
```

Read it from the inside out: `http_requests_total` is a counter that only goes up, `rate(...[5m])` turns it into a per-second rate over a five-minute window, and `sum by (status_code)` adds the rates of all pods together for each status code. Dividing the rate of 5xx responses by the rate of all responses gives you an availability SLI you can graph against the SLO from lesson 3.

### Common mistakes

- Putting high-cardinality labels, such as user IDs, on metrics.
- Expecting Prometheus data in a Log Analytics workspace. It lives in the Azure Monitor workspace.
- Granting everyone Grafana Admin instead of Viewer or Editor.
- Building dashboards with no purpose instead of ones that answer "is the service healthy?".

### Key ideas

- Prometheus scrapes numeric metrics from endpoints, stores them as time series and is queried with PromQL.
- Managed Prometheus runs the store for you, and keeps data in an Azure Monitor workspace.
- Azure Managed Grafana gives you dashboards over that workspace and others, with Entra ID sign-in.
- Rule groups hold recording and alert rules, and alerts use the same action groups as other Azure alerts.
- Labels with many values multiply series and cost, so keep cardinality low.

### Key terms

- **Prometheus**: an open-source metrics system that scrapes and stores time series.
- **PromQL**: the Prometheus query language.
- **Azure Monitor workspace**: the store for managed Prometheus metrics.
- **Azure Managed Grafana**: a hosted Grafana service integrated with Azure.
- **Cardinality**: the number of distinct time series a metric creates.

## Lesson 5: Workbooks and KQL for application telemetry

Raw telemetry is millions of rows. Nobody reads it. People need answers: how many checkouts failed in the last hour, how slow is the slowest 5%, and did anything change after the last release? This lesson shows how to turn the tables from lesson 1 into those answers with KQL, and how to put the answers in a workbook the whole team can open. By the end you should be able to write a query that gives availability and latency per service, and explain why it uses percentiles instead of averages.

### The shape of a telemetry query

KQL, the Kusto Query Language, reads as a pipeline. You name a table, then pass its rows through operators separated by `|`, each of which filters, adds or summarises. For application telemetry the main tables are `AppRequests`, with columns such as `Success`, `ResultCode`, `DurationMs` and `AppRoleName`, then `AppDependencies` for outgoing calls, and `AppExceptions` for errors. Most useful queries follow the same pattern: narrow the time range with `where TimeGenerated > ago(24h)`, group with `summarize`, and sort the result.

The operator you will use most is `summarize`, which groups rows and calculates a value for each group, like a pivot table. To see change over time, group by `bin(TimeGenerated, 5m)`, which rounds every timestamp down to a five-minute bucket and so turns events into a time series ready to chart. `countif(Success == false)` counts only the failed rows inside the same grouping, which gives you failures and totals in a single pass.

### Why latency needs percentiles

Suppose 100 requests are served: 95 take 100 ms and 5 take 10 seconds. The average is about 595 ms, a number that matches no one's experience. Most users saw 100 ms and a few users saw a terrible wait. An average blends the two and hides the slow tail, which is exactly what customers complain about. A **percentile** answers a better question. The 95th percentile, p95, is the time that 95% of requests beat. In the example, p95 is still 100 ms, and p99 would reveal the 10-second tail. Use percentiles for latency, and pick the one that matches your SLO.

### Turning telemetry into an SLI

The availability SLI from lesson 3 is just one more calculation: requests that succeeded divided by all requests. In KQL you compute the failed count with `countif`, then extend each row with a percentage. Guard against a time bin with no requests, because dividing by zero gives a meaningless result. The same query can feed a log alert from module 48, so the dashboard and the alert use one definition of "good".

Sampling affects these counts. If lesson 2's sampling keeps one trace in ten, a raw row count is one tenth of the real traffic. Sampled telemetry carries an item count, so when you report totals you should sum the item count rather than count rows. For rates, such as the availability percentage, the sampling mostly cancels out, which is why ratios are safer than raw counts.

### Comparing before and after a change

Most incidents follow a change, so the most useful question after an alert is "what was different before?". KQL makes the comparison easy because a time series can be charted with a marker at the deployment time, or you can run the same query over two windows and put them side by side. For example, compute p95 latency for the hour before a release and the hour after it, and look at the difference per service. If only the orders API moved, the release notes for that service are the first place to read. This habit shortens incidents more than any dashboard does, because it replaces guessing with a measured change.

### Workbooks for sharing the answers

A query in the Logs blade helps one person once. **Azure Workbooks** make the answers reusable. A workbook is an interactive report that combines text, KQL queries, charts, parameters and links. Parameters, such as a time range or a drop-down to pick a service, let the reader change the view without editing a query. Application Insights ships with workbook templates, and you can build your own and share them.

Workbooks suit incident reviews, service health pages and SLO reports. Compare before and after a deployment, because most incidents follow a change. For people who only want a glance, pin a chart to an Azure Dashboard or show it in Grafana. AWS offers **CloudWatch Logs Insights** and CloudWatch dashboards for the same job.

### In practice

You are asked for an hourly view of availability and latency per service. In the workspace, run:

```kusto
AppRequests
| where TimeGenerated > ago(24h)
| summarize
    Requests = count(),
    Failed   = countif(Success == false),
    P95Ms    = percentile(DurationMs, 95)
    by AppRoleName, bin(TimeGenerated, 5m)
| extend AvailabilityPct = round(100.0 * (Requests - Failed) / Requests, 3)
| order by TimeGenerated asc
```

Read it step by step. The `where` line limits the data to the last day. `summarize` builds one row per service per five-minute bucket, with the request count, the failed count and the 95th percentile duration. `extend` adds the availability percentage, and `order by` puts the buckets in time order. Charted, it shows when each service dipped below the SLO.

To find the slowest dependencies in the last hour:

```kusto
AppDependencies
| where TimeGenerated > ago(1h)
| summarize Calls = count(), P95Ms = percentile(DurationMs, 95) by Target, Type
| top 10 by P95Ms desc
```

To build the workbook, create a new workbook in Azure Monitor, add a time range parameter, add the first query as a chart that uses it, and add a text block that states the SLO and links to the runbook. Save it in a shared resource group and control who may edit it with Azure RBAC, as you do for other resources.

### Common mistakes

- Using `avg(DurationMs)` and missing a slow tail.
- Computing a percentage with no guard against zero requests in a time bin.
- Building a workbook that nobody uses because it answers no real question.
- Forgetting that sampling changes counts. Use the item count in the data when you report totals.

### Key ideas

- Telemetry queries start from a table, filter by time, then group with `summarize`.
- `bin()` makes time series and `countif()` counts failures within the same grouping.
- Percentiles describe latency honestly, because an average hides the slow tail.
- The same query can drive a chart, a workbook and a log alert, so there is one definition of the SLI.
- Workbooks make queries shareable and interactive.

### Key terms

- **Workbook**: an interactive Azure Monitor report built from queries and text.
- **Percentile**: the value below which a given share of measurements fall.
- **`summarize`**: the KQL operator that groups rows and calculates aggregates.
- **`bin()`**: a KQL function that rounds times into fixed buckets.
- **Dashboard**: a pinned set of tiles for at-a-glance status.
