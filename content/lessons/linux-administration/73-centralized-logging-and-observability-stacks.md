# Module 73: Centralized Logging and Observability Stacks

One server's logs are a file you can read. Fifty servers' logs are a search problem, and a full disk at 02:00 is only useful if the right person is told with a link to what to do. This module builds that path: journald keeps and forwards logs, shippers send structured data to central storage, Prometheus collects metrics, Alertmanager routes alerts without drowning people, and OpenTelemetry ties the signals together. Tool names and versions change quickly, so check the current documentation for each before you deploy it.

## Lesson 1: journald persistence, rate limits and forwarding

Most Linux services log through `systemd-journald`. Its defaults are good for a laptop and often wrong for a server: logs may vanish at reboot, and a noisy service may lose messages.

### Key ideas
- By default the journal may be **volatile**, stored in `/run/log/journal` in memory and lost at reboot. **Persistent** storage uses `/var/log/journal` on disk.
- The setting is `Storage=` in `/etc/systemd/journald.conf`: `volatile`, `persistent`, `auto` (persistent only if `/var/log/journal` exists) or `none`. Many distributions default to `auto`.
- Size limits (`SystemMaxUse=`, `SystemKeepFree=`, `MaxRetentionSec=`) stop the journal filling the disk.
- **Rate limiting** (`RateLimitIntervalSec=` and `RateLimitBurst=`) drops messages from a service that logs too fast and records that it did, so a flood does not hide everything else.
- **Forwarding** can send entries to a classic syslog daemon (`ForwardToSyslog=`) or be read by an agent. `systemd-journal-remote` and `systemd-journal-upload` exist for pushing journals to a central host.
- Time must be right on every host. Logs with wrong clocks cannot be lined up during an incident.

### In practice
- Turn on persistence and bound the size:

```bash
sudo mkdir -p /var/log/journal
sudo systemd-tmpfiles --create --prefix /var/log/journal
sudo sed -i 's/^#\?Storage=.*/Storage=persistent/' /etc/systemd/journald.conf
sudo systemctl restart systemd-journald
journalctl --disk-usage
```

- Put limits in a drop-in file rather than editing the packaged one, for example `/etc/systemd/journald.conf.d/50-limits.conf`:

```ini
[Journal]
SystemMaxUse=2G
MaxRetentionSec=1month
RateLimitIntervalSec=30s
RateLimitBurst=2000
```

- Read the journal the way an administrator needs:

```bash
journalctl -u nginx --since "1 hour ago" -p warning
journalctl -b -1 -p err          # errors from the previous boot
journalctl _SYSTEMD_UNIT=sshd.service -o json-pretty | head -40
```

- Find suppressed messages: `journalctl -u systemd-journald | grep -i suppressed`.
- Reclaim space by hand with `sudo journalctl --vacuum-size=1G`.

### Common mistakes
- Debugging a crash after a reboot and finding the journal empty because storage was volatile.
- Setting the rate limit so low that real errors are dropped, or so high that one service can fill the disk.
- Relying on logs stored only on the machine that failed.
- Ignoring clock drift between hosts.

### Key terms
- **journald**: the systemd service that collects and stores logs.
- **Persistent storage**: journal kept on disk across reboots.
- **Rate limit**: cap on how many messages a service may log in an interval.
- **syslog**: the traditional logging protocol and format.
- **Retention**: how long logs are kept.

## Lesson 2: Structured logs and shipping to Loki or OpenSearch

Plain text lines are easy to read and hard to query. **Structured logs** carry named fields, so you can ask for "all errors from service checkout on host web-03" instead of searching text.

### Key ideas
- A **structured log** is a record with fields, commonly JSON: timestamp, level, service, host, message and context such as a request ID.
- A **shipper** (or collector, agent) reads logs on each host and sends them to central storage. Common ones are Grafana Alloy, Promtail (being replaced by Alloy), Fluent Bit, Vector and Filebeat.
- Two common storage designs:
  - **Grafana Loki** indexes only labels (such as host and service) and stores the log text compressed. It is cheap, and queries use LogQL.
  - **OpenSearch** (and Elasticsearch) indexes the full content. It searches richly but needs more storage and care.
- Keep label sets small. Labels with unbounded values, such as user ID or request ID, are a mistake in Loki because each distinct combination creates a new stream.
- Never ship secrets. Decide what is logged: tokens, passwords and personal data should be masked or dropped before they leave the host.
- Logs travel over the network, so use TLS and authentication to the central endpoint, and buffer on disk so a short outage does not lose data.

### In practice
- A minimal Fluent Bit configuration reading the journal and sending to Loki:

```ini
[INPUT]
    Name   systemd
    Tag    host.*
    DB     /var/lib/fluent-bit/journal.db

[OUTPUT]
    Name   loki
    Match  host.*
    Host   logs.example.internal
    Port   3100
    Labels job=systemd, host=web-03
```

- Always check that it is delivering. On the host: `systemctl status fluent-bit` and its own log. On the server, run a query in Grafana's Explore view with LogQL:

```text
{job="systemd", host="web-03"} |= "error"
sum by (host) (count_over_time({job="systemd"} |= "error" [5m]))
```

- Emit structured logs from your own programs. For a shell test, `logger -t checkout -p user.err "payment failed"` writes to the journal; applications should write one JSON object per line, such as `{"level":"error","service":"checkout","request_id":"abc123","msg":"payment failed"}`.
- Set retention on the central side, for example 30 days for ordinary logs and longer only where a rule requires it, and protect read access.

### Common mistakes
- Shipping everything, including debug logs and secrets, then paying to store and search it.
- High-cardinality labels in Loki that make it slow and costly.
- Parsing multi-line stack traces as separate records. Configure multi-line handling.
- No buffering or retry, so a restart of the central service loses logs.
- Testing the pipeline only with fresh messages. Also check that old files are not re-sent in full after a restart.

### Key terms
- **Structured log**: a log entry with named fields, often JSON.
- **Shipper**: an agent that sends logs from a host to central storage.
- **Label**: a short indexed tag attached to log streams in Loki.
- **LogQL**: Loki's query language.
- **Cardinality**: number of distinct values a label or field can have.

## Lesson 3: Prometheus node_exporter, PromQL and recording rules

Logs record events; **metrics** record numbers over time, such as disk usage or requests per second. Prometheus is the common open source metrics system on Linux.

### Key ideas
- Prometheus **scrapes** (pulls) metrics over HTTP from targets at an interval, usually 15 to 60 seconds, and stores them as time series.
- `node_exporter` runs on each Linux host and exposes system metrics on port 9100, such as `node_cpu_seconds_total`, `node_memory_MemAvailable_bytes` and `node_filesystem_avail_bytes`.
- Metric types: a **counter** only goes up (use `rate()`), a **gauge** goes up and down, and a **histogram** counts observations in buckets.
- **PromQL** is the query language. A time series is identified by a metric name and **labels**.
- A **recording rule** precomputes an expensive query and saves it as a new metric, making dashboards and alerts faster and consistent.
- An **alerting rule** is a PromQL expression with a duration, such as "true for 10 minutes".

### In practice
- A scrape configuration in `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: node
    static_configs:
      - targets: ['web-01:9100', 'web-02:9100', 'db-01:9100']
```

- Useful PromQL examples:

```text
up{job="node"} == 0
100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)
100 * (1 - node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"})
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 24*3600) < 0
```

- The last one predicts the disk will be full in 24 hours, based on the last six hours: a warning with time to act, instead of a page when it is already at 100 percent.
- Rules file with a recording and an alerting rule:

```yaml
groups:
  - name: disk
    rules:
      - record: instance:root_disk_used:percent
        expr: 100 * (1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})
      - alert: RootDiskAlmostFull
        expr: instance:root_disk_used:percent > 90
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "Root disk above 90% on {{ $labels.instance }}"
          runbook_url: "https://wiki.example.internal/runbooks/disk-full"
```

- Check files before reloading: `promtool check config prometheus.yml` and `promtool check rules rules.yml`.

### Common mistakes
- Using a counter directly instead of `rate()`; the raw value only tells you how long the process has run.
- Alerting on a single sample. Use `for:` so short spikes do not page anyone.
- Exposing `node_exporter` on a public interface. Restrict it with a firewall or network policy.
- Averaging across hosts so that one full disk disappears. Group `by (instance)`.
- Forgetting a `runbook_url`, so the person paged does not know what to do.

### Key terms
- **Prometheus**: a metrics collection and alerting system.
- **node_exporter**: agent that exposes Linux host metrics.
- **PromQL**: Prometheus's query language.
- **Counter and gauge**: metric types that only increase, and that move both ways.
- **Recording rule**: a saved, precomputed query.

## Lesson 4: Alertmanager routing and alert fatigue

Prometheus decides that an alert is firing. **Alertmanager** decides who hears about it, how, and how often. Getting this wrong is how teams end up ignoring their pager.

### Key ideas
- Alertmanager receives alerts from Prometheus and then **groups**, **deduplicates**, **routes**, **silences** and **inhibits** them before sending to **receivers** such as email, chat or a paging service.
- **Routing** uses labels. A route matches labels like `severity=page` or `team=storage` and sends them to the right receiver.
- **Grouping** combines related alerts into one notification, so 40 servers failing together is one message, not 40.
- **Inhibition** suppresses lower alerts when a higher one explains them, such as "host down" hiding every service alert on that host.
- A **silence** temporarily mutes matching alerts, for planned maintenance.
- **Alert fatigue** is when people stop responding because alerts are frequent, vague or not actionable. Good practice:
  - Page only on symptoms that need a human now; send the rest to tickets or a channel.
  - Every alert has an owner, a severity and a runbook link.
  - Review noisy alerts regularly and delete or fix them.

### In practice
- A routing configuration for a disk-full alert going to an on-call channel:

```yaml
route:
  receiver: team-chat
  group_by: ['alertname', 'instance']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: ['severity="page"']
      receiver: oncall
receivers:
  - name: team-chat
    slack_configs:
      - channel: '#ops-alerts'
        api_url_file: /etc/alertmanager/slack_url
  - name: oncall
    webhook_configs:
      - url: 'https://pager.example.internal/hook'
inhibit_rules:
  - source_matchers: ['alertname="HostDown"']
    target_matchers: ['severity=~"warning|page"']
    equal: ['instance']
```

- Validate it: `amtool check-config /etc/alertmanager/alertmanager.yml`.
- Test the route without sending: `amtool config routes test --config.file=alertmanager.yml severity=page alertname=RootDiskAlmostFull`.
- Create a silence for a maintenance window: `amtool silence add instance=web-03 --duration=2h --comment="kernel patching"`.
- Put the runbook link in the alert annotations (as in Lesson 3) and include it in the receiver template, so the message says what to check first.
- Keep webhook URLs and tokens in files with restricted permissions, not in the repository.

### Common mistakes
- Paging on causes (high CPU for a minute) instead of symptoms users feel.
- Sending every alert to one channel, so important ones are lost in noise.
- Very short `repeat_interval` values that nag people about the same issue.
- Silences with no expiry or comment, forgotten for months.
- Never testing the path end to end. Fire a test alert and confirm the right person receives it.

### Key terms
- **Alertmanager**: component that routes and manages Prometheus alerts.
- **Receiver**: a destination for notifications, such as email or chat.
- **Inhibition**: suppressing alerts that a more important one already explains.
- **Silence**: a time-limited mute of matching alerts.
- **Alert fatigue**: loss of attention caused by too many low-value alerts.

## Lesson 5: OpenTelemetry at a high level

Logs, metrics and **traces** are the three common telemetry signals. A trace follows one request across many services. **OpenTelemetry** (OTel) is a vendor-neutral standard and set of tools for producing and moving all three.

### Key ideas
- A **trace** is made of **spans**: one span per operation (an HTTP call, a database query), each with a start time, duration and a parent. Together they show where a slow request spent its time.
- Context propagation passes a trace ID between services, usually in an HTTP header such as `traceparent`, so spans from different services join into one trace.
- OpenTelemetry defines:
  - **APIs and SDKs** in many languages, for instrumenting applications.
  - **OTLP**, the protocol used to send telemetry (ports 4317 for gRPC and 4318 for HTTP by default).
  - The **Collector**, a service that receives, processes and exports telemetry to back ends.
- A Collector pipeline has **receivers**, **processors** (batching, filtering, adding attributes, masking data) and **exporters**.
- Putting a trace ID in log lines lets you jump from a log entry to the trace that produced it.
- Its logs and metrics support has matured at different speeds; check the status of each signal in your language and version before depending on it.

### In practice
- A small Collector configuration that receives OTLP and sends metrics and traces onward:

```yaml
receivers:
  otlp:
    protocols:
      grpc:
      http:
processors:
  batch:
exporters:
  prometheus:
    endpoint: "0.0.0.0:8889"
  otlp:
    endpoint: tracing.example.internal:4317
service:
  pipelines:
    metrics:
      receivers: [otlp]
      processors: [batch]
      exporters: [prometheus]
    traces:
      receivers: [otlp]
      processors: [batch]
      exporters: [otlp]
```

- Applications are pointed at the Collector with standard environment variables, for example in a systemd drop-in:

```ini
[Service]
Environment=OTEL_SERVICE_NAME=checkout
Environment=OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
```

- Check the Collector: `systemctl status otelcol` and its listening ports with `ss -ltnp | grep -E '4317|4318'`.
- As a sysadmin you usually run and secure the Collector and set sampling, while developers add instrumentation. Agree on service names and attributes up front.
- Sampling keeps cost down by storing a fraction of traces, preferably keeping every slow or failing one.

### Common mistakes
- Treating OpenTelemetry as a storage product. It collects and moves data; you still need back ends.
- Leaving OTLP ports open to untrusted networks without authentication or TLS.
- Recording personal data or secrets in span attributes.
- Keeping every trace and paying for storage no one reads.
- Inconsistent service names, making one application look like three.

### Key terms
- **OpenTelemetry**: vendor-neutral standard and tooling for telemetry.
- **Trace and span**: the record of one request, and one step within it.
- **OTLP**: the OpenTelemetry protocol for sending data.
- **Collector**: service that receives, processes and exports telemetry.
- **Sampling**: choosing which traces to keep.
