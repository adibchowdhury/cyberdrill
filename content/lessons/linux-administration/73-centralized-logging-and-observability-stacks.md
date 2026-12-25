# Module 73: Centralized Logging and Observability Stacks

One server's logs are a file you can read. Fifty servers' logs are a search problem, and a full disk at 02:00 is only useful if the right person is told with a link to what to do. This module builds that path: journald keeps and forwards logs, shippers send structured data to central storage, Prometheus collects metrics, Alertmanager routes alerts without drowning people, and OpenTelemetry ties the signals together. Tool names and versions change quickly, so check the current documentation for each before you deploy it.

## Lesson 1: journald persistence, rate limits and forwarding

When something goes wrong on a server, the first thing you want is its logs: what the system and its services said just before the failure. On a modern Linux server most of those messages pass through one program, `systemd-journald`. Its default settings suit a laptop and are often wrong for a server, so an administrator who has never looked at them can discover during an outage that the evidence is gone. This lesson explains where journald keeps logs, how to make them survive a reboot, how to stop a noisy service from hiding everything else, and how logs get off the machine before it fails.

### What journald does

Services on a systemd system write messages to standard output or to the system's logging interface, and **journald** collects them into a single indexed store called the **journal**. Each entry carries the message plus fields: which unit wrote it, its priority (from `debug` up to `emerg`), the process ID, the time and the boot it belongs to. You read the journal with `journalctl`, and the fields let you ask precise questions such as "errors from nginx since this morning" without searching text files.

Many administrators also know **syslog**, the older logging protocol and the plain-text files under `/var/log` that come with it. journald can hand messages on to a syslog daemon, so both can exist side by side.

### Volatile or persistent: will the logs survive a reboot?

The journal can be stored in two places. **Volatile** storage keeps it under `/run/log/journal`, which lives in memory and is erased at every reboot. **Persistent** storage keeps it under `/var/log/journal` on disk. Imagine a web server crashes and reboots itself at 03:00. If storage was volatile, the logs describing the crash were wiped by the reboot you are now investigating. This is the most common surprise with journald.

The setting is `Storage=` in `/etc/systemd/journald.conf`. The values are `volatile`, `persistent`, `auto` and `none`. With `auto`, journald stores persistently only if the directory `/var/log/journal` already exists, and otherwise behaves like `volatile`. The default differs between systemd versions and distributions, so on one server whether logs survive a reboot may depend on whether someone created a directory. `man journald.conf` states the default for your version. On a server, set `Storage=persistent` explicitly.

### Keeping the journal from filling the disk

Persistent logs need limits, or a chatty service can fill the disk and take the machine down with it. Three settings matter. `SystemMaxUse=` caps the total disk space the journal may use. `SystemKeepFree=` tells journald to leave at least that much free space on the filesystem. `MaxRetentionSec=` removes entries older than a given time. When a limit is reached, journald deletes old archived journal files (it only removes files that have already been rotated, not the one it is writing to), so you lose history, not the machine. By default the journal may use up to 10 percent of the filesystem and must leave 5 percent free, each capped at 4 GB.

Put your changes in a drop-in file under `/etc/systemd/journald.conf.d/` instead of editing the packaged file. Packaged files may be replaced during upgrades, while drop-ins stay put and make it clear what you changed.

### Rate limiting: one noisy service cannot drown the rest

A service in a failure loop can write thousands of lines a second. That floods the disk and buries the one useful line among noise. **Rate limiting** puts a cap on how much any one service may log in an interval. The two settings are `RateLimitIntervalSec=`, the length of the window, and `RateLimitBurst=`, how many messages are allowed in it. Above the limit, journald drops messages and writes one line saying how many it suppressed. The defaults are 10,000 messages per 30 seconds for each service, and setting either value to 0 turns rate limiting off.

There are two ways to get this wrong. A limit that is too low drops real errors from a busy but healthy service. One that is too high lets a single service fill the journal. Choose values from what your busiest services actually log, and look for the "suppressed" notices to learn whether your limit is hurting.

### Getting logs off the machine

Local logs have a weakness: they live on the server that may be broken. A disk failure or a ransomware attack takes the evidence with it, and an attacker with root can edit the logs they leave behind. So logs must be copied elsewhere as they are written. Journald supports this in a few ways: it can forward entries to a syslog daemon with `ForwardToSyslog=`, which then sends them to a central syslog server. A log agent can read the journal directly, which lesson 2 covers. And systemd provides `systemd-journal-upload` on each machine and `systemd-journal-remote` on a central host, to push journals over the network.

One more thing makes central logs useful: **correct time on every host**. During an incident you merge logs from several machines to see what happened in which order. If one machine's clock is two minutes off, the story comes out wrong. Run a time synchronisation service such as `chrony` on every server and check it.

### In practice

Turn on persistence and bound the size. The first two commands create the directory and set its ownership and permissions correctly, the `sed` line sets `Storage=persistent` (replacing a commented-out or existing line), the service is restarted, and the last command shows how much disk the journal uses:

```bash
sudo mkdir -p /var/log/journal
sudo systemd-tmpfiles --create --prefix /var/log/journal
sudo sed -i 's/^#\?Storage=.*/Storage=persistent/' /etc/systemd/journald.conf
sudo systemctl restart systemd-journald
journalctl --disk-usage
```

Put limits in a drop-in file rather than editing the packaged one, for example `/etc/systemd/journald.conf.d/50-limits.conf`. This keeps at most 2 GB, deletes entries older than a month, and allows 2,000 messages per service every 30 seconds:

```ini
[Journal]
SystemMaxUse=2G
MaxRetentionSec=1month
RateLimitIntervalSec=30s
RateLimitBurst=2000
```

Read the journal the way an administrator needs. The first command shows warnings and worse from the nginx unit in the last hour. The second shows only errors from the previous boot, which is exactly what you need after a crash. The third shows entries from one unit as JSON so you can see every field:

```bash
journalctl -u nginx --since "1 hour ago" -p warning
journalctl -b -1 -p err
journalctl _SYSTEMD_UNIT=sshd.service -o json-pretty | head -40
```

Find suppressed messages with `journalctl -u systemd-journald | grep -i suppressed`; if lines appear, a service hit the rate limit. If the journal has grown too large, reclaim space immediately with `sudo journalctl --vacuum-size=1G`, which deletes the oldest archived journal files until the journal fits.

### Common mistakes

- Debugging a crash after a reboot and finding the journal empty because storage was volatile.
- Setting the rate limit so low that real errors are dropped, or so high that one service can fill the disk.
- Relying on logs stored only on the machine that failed.
- Ignoring clock drift between hosts.

### Key ideas

- journald collects logs from services into one indexed journal that you read with `journalctl`.
- Volatile storage is lost at reboot; set `Storage=persistent` on servers and do not rely on `auto`.
- Size and retention limits stop the journal filling the disk, and rate limits stop a noisy service drowning the others.
- Put settings in a drop-in file under `/etc/systemd/journald.conf.d/`.
- Copy logs off the machine as they are written, and keep every host's clock correct.

### Key terms

- **journald**: the systemd service that collects and stores logs.
- **Persistent storage**: journal kept on disk across reboots.
- **Rate limit**: cap on how many messages a service may log in an interval.
- **syslog**: the traditional logging protocol and format.
- **Retention**: how long logs are kept.

## Lesson 2: Structured logs and shipping to Loki or OpenSearch

Suppose your company runs an online shop on fifty servers and a customer reports that payment failed at 14:07. You need every error from the checkout service around that time, across whichever servers handled the request. Logging into fifty machines and running `grep` is not an answer. This lesson shows how to make log lines searchable by field, how to move them from every server to one place, and the two common storage designs, Grafana Loki and OpenSearch, with the trade-offs that decide which to use.

### Plain text versus structured logs

A traditional log line is a sentence: `Dec 17 14:07:12 web-03 checkout[912]: payment failed for order 8841`. A person can read it, but a program has to guess which part is the time, the service and the order number, and every application formats its lines differently.

A **structured log** carries named fields in a fixed format, most commonly JSON, one object per line:

```text
{"time":"2026-12-17T14:07:12Z","level":"error","service":"checkout","host":"web-03","request_id":"abc123","msg":"payment failed"}
```

Now a query can ask for `level` equal to `error` and `service` equal to `checkout`, and the answer does not depend on the exact wording. The `request_id` field is especially valuable: if the same ID appears in the logs of every service the request touched, you can follow one customer's request across the whole system. Structured logging is mostly the developers' job, but you, as administrator, should ask for it and configure the tools that read it.

### Shippers: moving logs to a central place

Something has to carry the logs from each host to central storage. This program is called a **shipper**, collector or agent. It runs on every host, reads logs (from files or from the journal), adds labels such as the host name, and sends them onward. Widely used ones are Grafana Alloy, Promtail (which reached end of life on 2 March 2026, so use Alloy for new setups), Fluent Bit, Vector and Filebeat. They differ in details, but all do the same job: read, tag, buffer and send.

Buffering matters. If the central server is down for five minutes, a good shipper stores the logs on local disk and sends them when the server returns, instead of dropping them. Check that your shipper does this and that its buffer cannot fill the disk.

### Two ways to store logs: Loki and OpenSearch

The central store decides what searching costs. **Grafana Loki** takes the approach of indexing very little. It indexes only **labels**, short tags such as `host` and `service`, and stores the log text itself compressed in chunks. To search, you pick streams by label and then Loki scans the text of those streams. This makes it cheap to run, and its query language, **LogQL**, will feel familiar if you know Prometheus.

**OpenSearch** (and Elasticsearch, from which it was forked) indexes the *full content* of every entry. Searches for any word or field are fast and flexible, and it supports rich analysis, but it needs much more storage and memory, and the cluster needs more care.

Choose Loki when you mostly find logs by where they came from and then read them, and want low cost. Choose OpenSearch when you need to search across any field in huge volumes and are ready to run a larger system. Many teams start with Loki for simplicity.

### Cardinality: the Loki rule you must not break

In Loki, every unique combination of label values creates a separate **stream**. A label such as `host` has a few dozen values; that is fine. A label such as `request_id` or `user_id` has millions, and each would create a new stream, which makes Loki slow and expensive. The number of distinct values is called **cardinality**. Keep labels few and low-cardinality, and leave high-cardinality details such as request IDs inside the log line, where you can still filter on them with a text match, or store them as structured metadata, which Loki keeps with each entry without creating a stream.

### What not to ship

Everything you ship is stored, searchable and readable by anyone with access. So decide what is logged. Passwords, API tokens, session cookies and personal data such as card numbers must be masked or dropped before they leave the host, because once they are in the central store they are a second place to be breached. Shipping debug logs from every service also costs real money in storage and makes the useful lines harder to find.

Finally, protect the pipeline itself. Logs travel over the network, so use TLS and authentication to the central endpoint, restrict who can read the logs, and set retention so old data is deleted: for example 30 days for ordinary logs, longer only where a rule requires it.

### In practice

A minimal Fluent Bit configuration that reads the journal and sends to Loki. The `systemd` input reads the journal and remembers its position in the `DB` file so a restart does not resend everything. The `loki` output sends entries matching the tag to the server, with labels attached. The host name is an example:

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

Always check that it is delivering. On the host, `systemctl status fluent-bit` shows whether the shipper is running, and its own log shows errors. Then query from the other end, in Grafana's Explore view. The first LogQL line selects the stream by labels and keeps lines containing "error". The second counts, per host, how many error lines occurred in each five-minute window:

```text
{job="systemd", host="web-03"} |= "error"
sum by (host) (count_over_time({job="systemd"} |= "error" [5m]))
```

Test a pipeline end to end with `logger -t checkout -p user.err "payment failed"`, which writes a message to the journal; it should appear in Loki within seconds. Applications should write one JSON object per line, as in the example above, instead of free text.

### Common mistakes

- Shipping everything, including debug logs and secrets, then paying to store and search it.
- High-cardinality labels in Loki that make it slow and costly.
- Parsing multi-line stack traces as separate records. Configure multi-line handling.
- No buffering or retry, so a restart of the central service loses logs.
- Testing the pipeline only with fresh messages. Also check that old files are not re-sent in full after a restart.

### Key ideas

- Structured logs carry named fields, usually JSON, so you can query by field instead of searching text.
- A shipper on each host reads, labels, buffers and sends logs to central storage.
- Loki indexes only labels and is cheap; OpenSearch indexes full content and is more flexible but heavier.
- Keep Loki labels few and low-cardinality; put values such as request IDs in the line.
- Mask secrets and personal data before shipping, use TLS and authentication, and set retention.

### Key terms

- **Structured log**: a log entry with named fields, often JSON.
- **Shipper**: an agent that sends logs from a host to central storage.
- **Label**: a short indexed tag attached to log streams in Loki.
- **LogQL**: Loki's query language.
- **Cardinality**: number of distinct values a label or field can have.

## Lesson 3: Prometheus node_exporter, PromQL and recording rules

Logs tell you what happened. They are poor at answering questions such as "is the disk filling up?", "how busy is the CPU right now?" or "how many requests per second are we serving?" Those are numbers that change over time, and the tool for them is **metrics**. This lesson introduces Prometheus, the common open source metrics system on Linux, and walks through the full path from a server exposing numbers to an alert that warns you before the disk is full.

### Metrics, and how Prometheus collects them

A **metric** is a number measured repeatedly, such as the bytes free on a filesystem at this moment. Collected every 15 to 60 seconds and stored with timestamps, it becomes a **time series** that you can graph and analyse. Metrics are tiny compared with logs, so you can keep months of them cheaply.

Prometheus works by **scraping**, which means pulling. It does not wait for servers to send data. At a regular interval it makes an HTTP request to each configured **target** and reads the numbers from the response. Pulling has a useful side effect: if a target does not answer, Prometheus knows immediately, and records it as a metric called `up` with the value 0.

### node_exporter: what a Linux host exposes

Linux does not offer a Prometheus endpoint by itself. The **node_exporter** program runs on each host and translates kernel statistics into the Prometheus format, available on port 9100. It exposes CPU time (`node_cpu_seconds_total`), available memory (`node_memory_MemAvailable_bytes`), disk space (`node_filesystem_avail_bytes`, `node_filesystem_size_bytes`), network traffic and much more. Open `http://web-01:9100/metrics` in a browser or with `curl` and you see plain text lines, one per series.

Every series is identified by a metric name plus **labels** in braces: `node_filesystem_avail_bytes{instance="web-01:9100", mountpoint="/", fstype="ext4"}`. The labels are what let you pick out one host, one disk or one service.

### Counters, gauges and histograms

Prometheus metrics come in types, and using them correctly is the main skill. A **gauge** is a value that moves up and down, such as free memory or temperature; you read it as is. A **counter** only goes up, resetting to zero when the program restarts, such as total requests served or CPU seconds used. The raw value of a counter is not useful: it says only how many requests have happened since the process started. What you want is the *rate*, requests per second over a recent window, which you get from the `rate()` function. A **histogram** counts observations in buckets, for example how many requests took under 0.1 seconds, under 0.5 seconds and so on, so you can work out percentiles of response times.

### PromQL: asking questions of the data

**PromQL** is the query language. A query that names a metric returns the latest value of every matching series, and braces narrow it by label. Functions then transform it. `rate(node_cpu_seconds_total{mode="idle"}[5m])` takes the idle-CPU counter over the last five minutes and turns it into a per-second rate. Operators combine series: `100 * (1 - avail / size)` converts two disk metrics into "percent used". `avg by (instance)` groups the result per host, which keeps one server's problem visible instead of averaging it away.

A particularly useful function is `predict_linear`. Given the last six hours of free disk space, it extends the trend and tells you what free space will be in 24 hours. A rule that fires when the prediction goes below zero gives you a *warning with time to act*, instead of a page when the disk is already full. Be aware of the method's limit: it draws a straight line through recent data, so a sudden jump from a runaway log file is not predicted until it has started. Use it for the slow, steady growth that causes most full disks, and keep a plain threshold alert as well for the sudden kind. Likewise, choose the window to match the behaviour you want to catch; six hours of data smooths over the daily rhythm of a busy server, while ten minutes would react to every burst.

### Recording and alerting rules

Complex queries can be slow when many dashboards and alerts repeat them. A **recording rule** evaluates the query regularly and saves the result as a new, simple metric, so everything that needs "disk used percent" reads one cheap series, and every dashboard agrees on how it is calculated.

An **alerting rule** is a PromQL expression plus a duration. When the expression is true for the whole duration (`for: 10m`), the alert fires. The duration is important: without it, a one-minute spike would page someone. Alerts carry labels such as `severity`, used for routing in lesson 4, and annotations such as a summary and a link to a runbook.

### In practice

A scrape configuration in `prometheus.yml` listing three targets that run node_exporter. The host names are examples:

```yaml
scrape_configs:
  - job_name: node
    static_configs:
      - targets: ['web-01:9100', 'web-02:9100', 'db-01:9100']
```

Useful PromQL examples. The first lists targets that failed their last scrape; the second gives CPU percent used per host (100 minus the idle percentage); the third gives the root filesystem's percent used, ignoring in-memory `tmpfs` volumes; the fourth predicts whether the disk will be full within 24 hours, using the last six hours of data:

```text
up{job="node"} == 0
100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)
100 * (1 - node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"})
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 24*3600) < 0
```

A rules file with a recording rule and an alerting rule. The recording rule saves root disk usage as `instance:root_disk_used:percent`. The alert fires when that stays above 90 percent for ten minutes, and its annotations tell the responder which host and where the runbook is:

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

Check files before you reload Prometheus, so a typo does not break monitoring: `promtool check config prometheus.yml` and `promtool check rules rules.yml`.

### Common mistakes

- Using a counter directly instead of `rate()`; the raw value only tells you how long the process has run.
- Alerting on a single sample. Use `for:` so short spikes do not page anyone.
- Exposing `node_exporter` on a public interface. Restrict it with a firewall or network policy.
- Averaging across hosts so that one full disk disappears. Group `by (instance)`.
- Forgetting a `runbook_url`, so the person paged does not know what to do.

### Key ideas

- Metrics are numbers over time; Prometheus scrapes them over HTTP from targets at a regular interval.
- `node_exporter` exposes Linux host metrics on port 9100, and a failed scrape shows as `up == 0`.
- A counter only rises and needs `rate()`; a gauge moves both ways; a histogram counts observations in buckets.
- PromQL selects series by name and labels and transforms them with functions such as `rate()` and `predict_linear()`.
- Recording rules save expensive queries as new metrics; alerting rules add a duration so that brief spikes do not fire.

### Key terms

- **Prometheus**: a metrics collection and alerting system.
- **node_exporter**: agent that exposes Linux host metrics.
- **PromQL**: Prometheus's query language.
- **Counter and gauge**: metric types that only increase, and that move both ways.
- **Recording rule**: a saved, precomputed query.

## Lesson 4: Alertmanager routing and alert fatigue

Prometheus can detect that a disk is nearly full. Detecting it is the easy half. The harder half is telling the right person, once, in a way they can act on, without waking the whole team for a symptom that a single failed host caused forty times. A team that gets this wrong ends up ignoring its pager, and the alert that matters is lost among the ones that did not. This lesson explains how Alertmanager turns raw alerts into useful notifications and the habits that keep an on-call rota sustainable.

### From firing alert to notification

Prometheus evaluates the rules and sends firing alerts to **Alertmanager**. Alertmanager does not decide whether something is wrong; it decides who hears about it, through which channel, and how often. It does this with a small set of ideas.

**Routing** uses the labels on an alert. A route matches labels such as `severity="page"` or `team="storage"` and sends matching alerts to a **receiver**, which is a destination: an email address, a chat channel, a paging service or a webhook. Routes form a tree. Anything that does not match a more specific route falls to the default at the top.

**Grouping** combines related alerts into one notification. If an entire rack loses power and 40 servers each fire `HostDown`, grouping by `alertname` sends one message listing the 40 instead of 40 messages. Two timers shape it: `group_wait` is how long Alertmanager waits to collect alerts before the first notification, and `group_interval` is how long it waits before notifying about new alerts in the same group. A short `group_wait` such as 30 seconds is enough to batch a burst.

**Deduplication** means that the same alert, sent repeatedly by Prometheus, becomes one notification. And `repeat_interval` controls how often a still-firing alert is repeated; four hours is reasonable, while five minutes becomes nagging.

### Inhibition and silences

**Inhibition** suppresses alerts that a more important one already explains. If a host is down, then "nginx is down", "disk check failed" and "high latency" on that host are consequences, not separate problems. An inhibit rule says: while `HostDown` is firing for an instance, mute the warning and page alerts that share the same `instance`. The person paged sees the cause, not twenty symptoms. Alertmanager never lets an alert inhibit itself, so if `HostDown` also carries `severity="page"` it still fires; choose matchers so that no alert matches both the source and the target side.

A **silence** is a deliberate, time-limited mute. When you patch a server and expect alerts for the next two hours, you create a silence matching that instance, with a duration and a comment. After it expires, alerting resumes by itself. Silences with no clear owner or end are a hazard: a forgotten one hides a real alert for months.

### Alert fatigue

**Alert fatigue** is what happens when people receive too many alerts that are vague, repetitive or not actionable. They learn that most alerts do not matter, and begin to ignore all of them, including the one that does. It is a human problem more than a tool problem, so the fix is in what you choose to alert on.

Page a human only for something that needs a human *now*, and is a symptom that affects users: the site is failing health checks, the error rate is high, the disk will be full within hours. High CPU for one minute is a cause, not a symptom. It may need nobody's attention. Send lower-urgency information to a ticket queue or a chat channel to read during working hours. Every alert should have an **owner**, a **severity** and a **runbook** link that says what to check first. An alert without a runbook leaves a person paged at 03:00 to work out what it means.

Then keep the system healthy. Once a month, list which alerts fired most often and which were ignored or closed without action. Fix the cause, change the threshold, or delete the alert. Deleting a bad alert improves safety, because the remaining ones are trusted.

### Testing the whole path

An alert path has many links: the rule, Prometheus, Alertmanager, the receiver and the person. Any link can be broken without you knowing. Test it end to end by firing a deliberate test alert and confirming the right person receives it with the right information. Repeat after you change routes, rotate tokens or change on-call tools. A webhook token that expired last month, or a chat channel that was renamed, fails silently: Alertmanager logs an error that nobody reads, and the first sign is the real incident that nobody heard about. Alertmanager also exposes its own metrics, including counts of failed notifications, so you can alert on the alerting system itself. Many teams add one alert that always fires, called a watchdog or dead man's switch, and an external service that complains when it stops arriving, which catches the case where the whole monitoring stack is down.

### In practice

A routing configuration. Everything goes to the team chat by default; alerts labelled `severity="page"` go to the on-call receiver. Alerts are grouped by name and instance, the first notification waits 30 seconds, new alerts in a group wait 5 minutes, and repeats come every 4 hours. The inhibit rule hides warning and page alerts for an instance while `HostDown` is firing for the same instance:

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

The `api_url_file` option reads the chat webhook URL from a file, so the secret stays out of the configuration and out of version control. Keep that file's permissions restricted.

Validate it with `amtool check-config /etc/alertmanager/alertmanager.yml`. Test where an alert would go without sending anything: `amtool config routes test --config.file=alertmanager.yml severity=page alertname=RootDiskAlmostFull` prints the receiver it would reach. Create a silence for a maintenance window with `amtool silence add instance=web-03 --duration=2h --comment="kernel patching"`; the comment tells the next person why it exists.

Put the runbook link in the alert annotations (as in lesson 3) and include it in the receiver's message template, so the notification says what to check first.

### Common mistakes

- Paging on causes (high CPU for a minute) instead of symptoms users feel.
- Sending every alert to one channel, so important ones are lost in noise.
- Very short `repeat_interval` values that nag people about the same issue.
- Silences with no expiry or comment, forgotten for months.
- Never testing the path end to end. Fire a test alert and confirm the right person receives it.

### Key ideas

- Alertmanager receives alerts from Prometheus and decides who hears about them: it groups, deduplicates, routes, silences and inhibits.
- Routes match on labels and send to receivers such as email, chat or a pager.
- Grouping turns many related alerts into one notification, and inhibition hides symptoms that a cause already explains.
- Silences mute alerts for planned work and must have an end and a comment.
- Page only for urgent, user-facing symptoms; give every alert an owner, severity and runbook, and prune noisy alerts regularly.

### Key terms

- **Alertmanager**: component that routes and manages Prometheus alerts.
- **Receiver**: a destination for notifications, such as email or chat.
- **Inhibition**: suppressing alerts that a more important one already explains.
- **Silence**: a time-limited mute of matching alerts.
- **Alert fatigue**: loss of attention caused by too many low-value alerts.

## Lesson 5: OpenTelemetry at a high level

Logs say what happened and metrics say how much, but neither answers a common question in a system made of many services: why was *this* request slow? A customer's order goes through a web front end, a checkout service, a payment service and a database. If it takes eight seconds, which of those spent the time? This lesson introduces **traces**, the third kind of telemetry, and OpenTelemetry, the open standard for producing and moving all three. You will leave knowing the pieces, what an administrator is usually responsible for, and the mistakes to avoid.

### The three signals

The word **telemetry** means data a system emits about itself. Three types are in common use. Logs are records of events. Metrics are numbers over time. A **trace** records the path of one request through the system, as a tree of steps. They complement one another: a metric alert tells you the error rate rose, a trace shows which service in the chain is failing, and the logs of that service explain why. Consider the order of a typical investigation. Your pager goes off because the checkout error rate crossed a threshold, which is a metric. You open a slow, failing trace from the same minute and see that the payment span is the one that ends in an error. You then read the payment service's logs for that trace ID and find the exact message. Each signal answers a different question, and none of the three can replace the others.

### Traces and spans

A trace is made of **spans**. A span is one operation, such as an HTTP call to the payment service or a database query, with a start time, a duration, a name and a parent span. Together the spans form a tree that shows exactly where the eight seconds went: maybe 7.5 of them in one database query.

For spans from different services to belong to one trace, the services must pass along a shared identifier. This is **context propagation**. When the front end calls the checkout service, it adds the trace ID to an HTTP header, usually named `traceparent`. The checkout service reads it and attaches its own spans to the same trace, and does the same when it calls the next service. The same trace ID can also be written into log lines, so that from a log entry you can jump straight to the trace that produced it.

### What OpenTelemetry is

**OpenTelemetry**, often written OTel, is a vendor-neutral standard and set of tools for creating and moving telemetry. It is not a place to store or view data. It defines:

- **APIs and SDKs** in many programming languages, which developers use to instrument applications, creating spans and metrics.
- **OTLP**, the OpenTelemetry protocol for sending telemetry between components. By default it uses port 4317 for gRPC and 4318 for HTTP.
- The **Collector**, a standalone service that receives telemetry, processes it and sends it onward to back ends.

The point is freedom of choice. Applications are instrumented once, to one standard, and you decide separately where the data goes: Prometheus for metrics, Grafana Tempo or Jaeger for traces, Loki for logs. Changing back ends means changing the Collector, not every application. This addresses an older problem: before a common standard, each monitoring product shipped its own agent and its own instrumentation libraries, so switching products meant changing the code of every application. The Collector is optional, since applications can send OTLP straight to a back end that accepts it, but a Collector in between is the usual design because it gives you one place to filter, mask and route.

### The Collector pipeline

The Collector is where administrators spend most of their time. It is organised as **pipelines** of three kinds of component. **Receivers** accept data, for example an `otlp` receiver listening for applications. **Processors** change data on the way through: batching it for efficiency, filtering out unwanted entries, adding attributes such as the environment name, or masking sensitive values. **Exporters** send the data out, to Prometheus, a trace store or another Collector. Each signal gets its own pipeline built from these parts.

Running one Collector near the applications has benefits: applications send data to a local address and are not concerned with back-end details, and you can add masking and sampling in one place.

### Sampling and cost

A busy system produces enormous numbers of traces. Storing all of them costs a lot and most are uninteresting. **Sampling** keeps only a fraction. Simple sampling keeps, say, one trace in ten at random. Better policies keep every trace that was slow or failed, plus a small share of normal ones, because those are the ones you will want when investigating. A decision made at the start of a request, called head sampling, is simple and cheap but cannot know yet whether the request will turn out slow. A decision made after the whole trace is complete, called tail sampling, can keep every slow or failed trace, but the Collector must hold the spans in memory until the trace ends, which costs more. Learn which your setup uses, because it determines what is missing when you look for a particular trace later.

### Maturity and who does what

OpenTelemetry's three signals have matured at different speeds, and support differs by language and version, so check the status of each signal for your language before depending on it. As a sysadmin you usually run and secure the Collector, decide sampling, and make sure data reaches the back ends, while developers add instrumentation to the code. Agree early on naming: if the same application appears as `checkout`, `Checkout` and `checkout-svc`, it looks like three services and the traces are hard to read.

### In practice

A small Collector configuration. It accepts OTLP over gRPC and HTTP, batches data, and sends metrics to be scraped by Prometheus on port 8889 and traces to a trace back end over OTLP. The host name is an example. The `insecure: true` line turns TLS off for the connection to the trace back end, which suits a lab only; in production, give the exporter a `ca_file` instead. The `0.0.0.0` address makes the Prometheus endpoint reachable on every network interface, so restrict it with a firewall or bind it to `127.0.0.1` if Prometheus runs on the same host:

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
    tls:
      insecure: true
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

Read the `service` section last: it connects the parts. Metrics flow from the `otlp` receiver through `batch` to the `prometheus` exporter, and traces go to the second exporter.

Applications are pointed at the Collector with standard environment variables, for example in a systemd drop-in. `OTEL_SERVICE_NAME` names the service in every span, `OTEL_EXPORTER_OTLP_ENDPOINT` says where to send data, and `OTEL_EXPORTER_OTLP_PROTOCOL` says how. The default protocol depends on the SDK, and port 4318 expects OTLP over HTTP, so set `http/protobuf` to match it (gRPC clients use port 4317):

```ini
[Service]
Environment=OTEL_SERVICE_NAME=checkout
Environment=OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
Environment=OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
```

Check the Collector with `systemctl status otelcol`, which assumes the service is called that on your system, and its listening ports with `ss -ltnp | grep -E '4317|4318'`.

### Common mistakes

- Treating OpenTelemetry as a storage product. It collects and moves data; you still need back ends.
- Leaving OTLP ports open to untrusted networks without authentication or TLS.
- Recording personal data or secrets in span attributes.
- Keeping every trace and paying for storage no one reads.
- Inconsistent service names, making one application look like three.

### Key ideas

- Logs record events, metrics record numbers over time, and traces record the path of one request; they work best together.
- A trace is a tree of spans, and context propagation passes the trace ID between services, usually in the `traceparent` header.
- OpenTelemetry defines instrumentation APIs and SDKs, the OTLP protocol (ports 4317 and 4318) and the Collector; it does not store data.
- A Collector pipeline connects receivers, processors and exporters.
- Sampling keeps cost down, ideally keeping every slow or failing trace.
- Administrators run and secure the Collector; developers instrument the code.

### Key terms

- **OpenTelemetry**: vendor-neutral standard and tooling for telemetry.
- **Trace and span**: the record of one request, and one step within it.
- **OTLP**: the OpenTelemetry protocol for sending data.
- **Collector**: service that receives, processes and exports telemetry.
- **Sampling**: choosing which traces to keep.
