# Module 50: Application Observability and SLOs

Metrics and alerts tell you a server is unhealthy. They do not tell you whether users can finish a purchase. This module moves from watching machines to watching applications: collecting telemetry with Application Insights and OpenTelemetry, following one request through many services, setting reliability targets with SLIs, SLOs and error budgets, running managed Prometheus and Grafana for container workloads, and building workbooks with KQL.

## Lesson 1: Application Insights and OpenTelemetry

**Observability** means you can ask new questions about a running system from the data it emits, without changing the code. Application telemetry is the data that makes this possible.

### Key ideas
- **Application Insights** is the application performance monitoring feature of Azure Monitor. It collects requests, dependency calls, exceptions, traces (log messages), custom metrics and page views.
- New Application Insights resources are **workspace-based**: the data is stored in a Log Analytics workspace, so you query it with KQL next to your other logs. The older "classic" model has been retired.
- The three classic signal types are **metrics** (numbers over time), **logs** (events with details) and **traces** (the path of a request). Good observability uses all three.
- **OpenTelemetry** (OTel) is a vendor-neutral, open standard for creating and exporting telemetry. Instrument once, and send the data to Azure Monitor, Prometheus, AWS or another backend.
- Microsoft provides the **Azure Monitor OpenTelemetry Distro** for .NET, Java, Node.js and Python. It is OpenTelemetry plus an exporter and sensible defaults for Azure.
- Some hosts offer **auto-instrumentation**, where you turn on a setting (for example on Azure App Service) and no code change is needed. Code-based instrumentation gives more control, such as custom attributes.
- An application connects to its resource with a **connection string**. Treat it as configuration, not as a secret key, but still keep it in app settings rather than in source code.
- On AWS, the matching tools are **AWS X-Ray** for traces, the **AWS Distro for OpenTelemetry** (ADOT) and **CloudWatch Application Signals**.

### In practice
- Create a workspace-based Application Insights resource with the CLI (it needs the `application-insights` extension):

```bash
az extension add --name application-insights

az monitor app-insights component create \
  --app appi-shop-prod \
  --location uksouth \
  --resource-group rg-prod \
  --workspace /subscriptions/<sub-id>/resourceGroups/rg-monitoring/providers/Microsoft.OperationalInsights/workspaces/log-prod
```

- Instrument a Python app with the distro. Install `azure-monitor-opentelemetry`, then call this once at startup:

```python
import os
from azure.monitor.opentelemetry import configure_azure_monitor

configure_azure_monitor(
    connection_string=os.environ["APPLICATIONINSIGHTS_CONNECTION_STRING"]
)
```

- Deploy, send some traffic, then open **Application Insights > Live metrics** to see requests arrive within seconds.
- Telemetry lands in tables such as `AppRequests`, `AppDependencies`, `AppExceptions` and `AppTraces` in the workspace.

### Common mistakes
- Treating Application Insights as a server monitor. It watches code behaviour, and it complements VM metrics rather than replacing them.
- Hard-coding the connection string in source control.
- Logging personal data, passwords or tokens in traces and exceptions.
- Collecting everything at full volume without thinking about cost (see sampling in lesson 2).

### Key terms
- **Observability**: being able to understand a system's behaviour from its telemetry.
- **Application Insights**: Azure Monitor's application performance monitoring feature.
- **OpenTelemetry**: the open standard for generating and exporting telemetry.
- **Connection string**: the setting that tells an app which Application Insights resource to send data to.
- **Auto-instrumentation**: enabling telemetry through platform settings, without code changes.

## Lesson 2: Distributed tracing across services

One user click can touch a web front end, an API, a queue and a database. A **distributed trace** shows that whole journey in one picture.

### Key ideas
- A **trace** is the full path of one request. It is made of **spans**: one span for each step, such as an incoming HTTP request or a database call. Each span has a start time, a duration, a status and attributes.
- All spans in a trace share one **trace ID**. Each span has its own **span ID** and points to its **parent span**, which gives the tree structure.
- Services pass the trace ID to each other in a header. The W3C standard header is `traceparent`. If one service drops the header, the trace breaks into two pieces.
- In Application Insights, the same trace ID appears as the **operation ID** on requests, dependencies, exceptions and logs, so you can find everything one request did with one query.
- The **Application Map** draws your services and the calls between them, with failure rates and durations on each link. It is the quickest way to see which dependency is the problem.
- The **End-to-end transaction details** view shows one trace as a timeline, so you can see which span took the time.
- Tracing everything is expensive. **Sampling** keeps a share of traces (for example 10%) and controls cost. Good sampling keeps whole traces together and keeps failures.
- Name each service with a **cloud role name** so the map shows `shop-api` and `orders-worker` instead of one blob.
- Queues and message buses need the trace context carried inside the message, otherwise the trace stops at the queue.

### In practice
- A customer reports a slow checkout. Take a slow request's operation ID from the portal, then follow it across every table:

```kusto
let op = "4bda799d7b9d4b0f9b0e7f5c0d2e3a11";
union AppRequests, AppDependencies, AppExceptions, AppTraces
| where OperationId == op
| project TimeGenerated, Type, AppRoleName, Name, DurationMs, Success
| order by TimeGenerated asc
```

- Read the result as a story: the web request took 4.2 s, 3.9 s of it was a call to the orders API, and 3.7 s of that was one SQL query. You now know where to look.
- Set a cloud role name in the Python distro with the standard OpenTelemetry environment variable:

```bash
export OTEL_SERVICE_NAME=shop-api
```

### Common mistakes
- Running services without role names, so the Application Map is unreadable.
- Using different tracing libraries in each service, so context headers do not match.
- Sampling randomly per span instead of per trace, which leaves traces with holes.
- Forgetting that third-party calls and queues need context propagation.

### Key terms
- **Trace**: the full record of one request across services.
- **Span**: one timed step inside a trace.
- **Trace ID**: the identifier shared by every span in a trace.
- **`traceparent`**: the W3C header that carries trace context between services.
- **Sampling**: keeping only some telemetry to control volume and cost.

## Lesson 3: SLIs, SLOs and error budgets

"The site should be reliable" cannot be measured. Service level objectives turn it into a number the team can agree on and manage.

### Key ideas
- A **service level indicator (SLI)** is a measurement of how the service behaves, usually written as a ratio of good events to all valid events. Examples: the share of requests that succeed, or the share served in under 300 ms.
- A **service level objective (SLO)** is the target for an SLI over a period, for example "99.9% of requests succeed over 30 days".
- A **service level agreement (SLA)** is a contract with customers, often with a refund if it is missed. Set internal SLOs tighter than the SLA you promise.
- The **error budget** is what is left after the SLO: 100% minus the target. A 99.9% target over 30 days leaves a 0.1% budget, which is 43.2 minutes of full outage (30 days is 43,200 minutes).
- Budgets turn arguments into decisions. While budget remains, the team can ship changes and take risks. When it is spent, the team puts reliability work first.
- 100% is the wrong target. It costs a great deal, users cannot tell the difference, and their own networks fail more often than that.
- Choose SLIs from the user's point of view: availability, latency, correctness and freshness. CPU is a cause, not a user experience.
- A **burn rate** says how fast you are spending the budget. A burn rate of 1 uses the whole budget exactly at the end of the period. A burn rate of 14.4 sustained for an hour uses about 2% of a 30-day budget. Alert on burn rate with a short and a long window together, which pages for fast burns and only opens a ticket for slow ones.

### In practice
- Write the objective in plain words so everyone can agree:

| SLI | Good event | SLO | Window |
|---|---|---|---|
| Availability | HTTP request with a status below 500 | 99.9% | 30 days |
| Latency | Request served in under 400 ms | 95% | 30 days |

- Work out the budget from the target. 99.95% over 30 days leaves 0.05% of 43,200 minutes, which is 21.6 minutes. Write the number into the runbook.
- Review the budget monthly. If you are always far under budget, the SLO may be too loose or you may be too cautious about releasing.
- In AWS, CloudWatch Application Signals can define SLOs for services. In Azure, you build the SLI as a KQL query (lesson 5) and alert on it.

### Common mistakes
- Picking SLOs from what the system happens to do today, with no user in mind.
- Setting too many SLOs. Two or three per service is enough.
- Counting planned maintenance or bad client requests as failures (or hiding real failures).
- Having an SLO and never acting on it when the budget runs out.

### Key terms
- **SLI**: a measured ratio describing service quality.
- **SLO**: a target for an SLI over a period.
- **SLA**: a contractual promise to customers, with consequences.
- **Error budget**: the amount of unreliability the SLO allows.
- **Burn rate**: how quickly the error budget is being used.

## Lesson 4: Managed Prometheus and Azure Managed Grafana

Container workloads expose metrics in the **Prometheus** format. Azure runs the storage and query side for you, so you do not manage a Prometheus server.

### Key ideas
- **Prometheus** is an open-source monitoring system. It pulls (scrapes) metrics from endpoints and stores them as time series, and you query them with **PromQL**.
- **Azure Monitor managed service for Prometheus** is a hosted Prometheus-compatible store. Metrics go into an **Azure Monitor workspace**, which is separate from a Log Analytics workspace.
- It is most often enabled on **AKS**. A collector in the cluster scrapes the standard targets (kubelet, cAdvisor, node exporter and others) and sends the data to the workspace. You can add your own scrape targets for application metrics.
- **Azure Managed Grafana** is a hosted Grafana for dashboards. It connects to the Azure Monitor workspace, Log Analytics and other sources, and signs users in with Microsoft Entra ID.
- **Prometheus rule groups** hold recording rules (precomputed queries) and alert rules in the managed service, and alerts route through the same action groups as other Azure alerts.
- The AWS equivalents are **Amazon Managed Service for Prometheus** and **Amazon Managed Grafana**.
- The trade-off against Application Insights: Prometheus is strong at numeric metrics from clusters and exporters, while Application Insights is strong at requests, traces and exceptions. Many teams use both.
- Watch **cardinality**. A label with many distinct values (such as a user ID) multiplies the number of time series and the cost.

### In practice
- Turn on managed Prometheus for an existing AKS cluster and create a Grafana instance (the Grafana command needs the `amg` extension):

```bash
az aks update \
  --name aks-prod --resource-group rg-prod \
  --enable-azure-monitor-metrics

az extension add --name amg
az grafana create \
  --name grafana-prod --resource-group rg-monitoring
```

- Link the cluster's Prometheus data to Grafana, and open one of the Azure-provided Kubernetes dashboards. Check that nodes and pods appear.
- A PromQL query for the per-second request rate by status code, over 5 minutes (the metric name depends on what your app exports):

```promql
sum by (status_code) (rate(http_requests_total[5m]))
```

- Use the rate of 5xx responses divided by the rate of all responses as an availability SLI, and graph it against the SLO from lesson 3.

### Common mistakes
- Putting high-cardinality labels on metrics.
- Expecting Prometheus data to be in a Log Analytics workspace. It lives in the Azure Monitor workspace.
- Granting everyone Grafana Admin instead of Viewer or Editor roles.
- Building dashboards with no purpose, instead of ones that answer "is the service healthy?".

### Key terms
- **Prometheus**: an open-source metrics system that scrapes and stores time series.
- **PromQL**: the Prometheus query language.
- **Azure Monitor workspace**: the store for managed Prometheus metrics.
- **Azure Managed Grafana**: a hosted Grafana service integrated with Azure.
- **Cardinality**: the number of distinct time series a metric creates.

## Lesson 5: Workbooks and KQL for application telemetry

Raw telemetry becomes useful once it is turned into answers: how many requests failed, how slow is the slowest 5%, and what changed after the last deployment.

### Key ideas
- **Azure Workbooks** combine text, KQL queries, charts, parameters and links into an interactive report. Application Insights ships with templates, and you can build your own and share them.
- Workbooks suit incident reviews, service health pages and SLO reports, because the person reading can change a time range or pick a service from a drop-down.
- Application telemetry lives in tables such as `AppRequests` (with `Success`, `ResultCode` and `DurationMs` columns), `AppDependencies` and `AppExceptions`.
- Use **percentiles**, not averages, for latency. An average hides the slow tail. The 95th percentile (p95) is the time that 95% of requests beat.
- Use `summarize` with `bin()` to turn events into a time series. Use `countif()` to count the failures inside the same query.
- Compare **before and after** a deployment. Most incidents follow a change.
- A KQL query that computes an SLI can feed a **log alert** (module 48), so the same number drives both the dashboard and the alert.
- Pin queries and charts to an Azure Dashboard or Grafana for the people who only need a glance.
- AWS's counterpart is **CloudWatch Logs Insights** and CloudWatch dashboards.

### In practice
- Availability and latency per service in 5-minute steps:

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

- Find the slowest dependencies in the last hour:

```kusto
AppDependencies
| where TimeGenerated > ago(1h)
| summarize Calls = count(), P95Ms = percentile(DurationMs, 95) by Target, Type
| top 10 by P95Ms desc
```

- Build a workbook: add a time range parameter, put the first query in a chart, and add a text block that states the SLO and links to the runbook.
- Save the workbook in a shared resource group so the team can open it, and control who may edit it with Azure RBAC.

### Common mistakes
- Using `avg(DurationMs)` and missing a slow tail.
- Computing a percentage with no guard against zero requests in a time bin.
- Building a workbook that nobody uses because it answers no real question.
- Forgetting that sampling changes counts. If telemetry is sampled, use the item count in the data, not a raw row count, when reporting totals.

### Key terms
- **Workbook**: an interactive Azure Monitor report built from queries and text.
- **Percentile**: the value below which a given share of measurements fall.
- **`summarize`**: the KQL operator that groups rows and calculates aggregates.
- **`bin()`**: a KQL function that rounds times into fixed buckets.
- **Dashboard**: a pinned set of tiles for at-a-glance status.
