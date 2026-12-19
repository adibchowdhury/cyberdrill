# Module 72: Monitoring and Alerting

Checking servers by logging in does not scale, and it finds problems only after users do. Monitoring collects measurements all the time, draws them on dashboards and sends an alert when something needs a person. This module covers what to monitor, collecting metrics with Prometheus and `node_exporter`, dashboards in Grafana, alert rules and thresholds, and the basics of being on call. Prometheus and Grafana are used as examples because they are widely used and open source. Nagios and similar tools follow the same ideas.

## Lesson 1: What to monitor

You cannot watch everything. Start with what tells you a service is healthy and what predicts trouble.

### Key ideas
- **Monitoring** is the continuous collection of measurements. **Alerting** is telling a person when a measurement shows a problem.
- Two kinds of checks help. **Black-box** checks test from outside, such as "does the website answer?". **White-box** checks read internal measurements, such as CPU, memory and disk use.
- For every server, the basic resources are **CPU, memory, disk space, disk I/O and network traffic**. Add **load average**, **uptime** and the state of key **services**.
- Disks fill up slowly and are a classic outage. Watch free space and free inodes, and watch the rate of growth.
- Monitor what users feel, not only the machine: response time, error rate and whether the service is up.
- A **metric** is a number with a name and a time stamp. A **log** is a line of text about an event. Monitoring mostly uses metrics. Logs are for finding the cause.
- Decide **who will act** on each alert before you create it. If nobody would act, do not alert.

### In practice
- The quick manual checks that monitoring will automate:

```bash
uptime
free -h
df -h
df -i
systemctl is-active nginx
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/
```

- Write a short list for each server: its role, the resources that matter, the services that must run, and who is told when it breaks.

### Common mistakes
- Monitoring only whether the server answers a ping. A server can respond to ping while the application is dead.
- Collecting everything, then looking at nothing.
- Watching memory "free" instead of "available".

### Key terms
- **Metric**: a named measurement with a time stamp.
- **Black-box monitoring**: checking behaviour from outside.
- **White-box monitoring**: checking internal measurements.
- **Uptime**: the time a system has been running, or the share of time a service has been available.

## Lesson 2: Exporters and metrics

Prometheus is a monitoring system that **pulls** metrics from targets over HTTP at regular intervals and stores them as a time series. An **exporter** is a small program that makes a machine's measurements available to it.

{{visual:monitoring-pipeline-alert}}

### Key ideas
- `node_exporter` is the standard exporter for Linux. It reads `/proc` and `/sys` and serves metrics on TCP port 9100 at the path `/metrics`.
- Prometheus itself listens on port 9090. It uses a configuration file, `prometheus.yml`, with a list of **scrape jobs** and **targets**.
- The metrics are plain text lines: a name, optional **labels** in braces, and a value, such as `node_filesystem_avail_bytes{mountpoint="/"} 4.2e+10`.
- The common metric types are a **counter** (only goes up, such as bytes sent), a **gauge** (goes up and down, such as free memory) and a **histogram**.
- **PromQL** is the query language. Use `rate()` on counters to get a per-second change, for example `rate(node_cpu_seconds_total{mode="idle"}[5m])`.
- Distributions package `node_exporter` as `prometheus-node-exporter` (Debian and Ubuntu). The upstream project also publishes release binaries. Run it as a systemd service under a dedicated, unprivileged user.
- Metrics endpoints have no authentication by default. Allow port 9100 only from the monitoring server, with a firewall rule.
- Other tools use other models. **Nagios** and its relatives run **check plugins** on a schedule and report OK, WARNING, CRITICAL or UNKNOWN. **Zabbix** uses agents. The ideas of targets, checks and thresholds are the same.

### In practice
- Install and test the exporter on a Debian or Ubuntu server:

```bash
sudo apt install prometheus-node-exporter
systemctl is-active prometheus-node-exporter
curl -s http://localhost:9100/metrics | grep -E '^node_load1|^node_memory_MemAvailable_bytes'
```

- Add the server to `/etc/prometheus/prometheus.yml` on the monitoring host. The address is a documentation example:

```yaml
scrape_configs:
  - job_name: "linux-servers"
    static_configs:
      - targets: ["192.0.2.10:9100", "192.0.2.11:9100"]
```

- Check the configuration, reload, and view the target status in the web page at `http://monitoring-host:9090/targets`:

```bash
promtool check config /etc/prometheus/prometheus.yml
sudo systemctl reload prometheus
```

### Common mistakes
- Exposing port 9100 to the whole internet.
- A mistake in the YAML (indentation) that stops Prometheus from loading. Always run `promtool check config`.
- Forgetting that `rate()` is for counters. Using it on a gauge gives meaningless values.

### Key terms
- **Exporter**: a program that exposes metrics for a monitoring system to collect.
- **Scrape**: one collection of metrics from a target.
- **Label**: a key and value attached to a metric, such as `mountpoint="/"`.
- **PromQL**: Prometheus's query language.

## Lesson 3: Dashboards

A dashboard turns stored numbers into graphs that a person can read at a glance. Grafana is the usual tool to draw them from Prometheus.

### Key ideas
- **Grafana** connects to a **data source**, such as Prometheus, and draws **panels** of graphs, gauges and tables on a **dashboard**.
- Add Prometheus as a data source in Grafana: give it the Prometheus URL, such as `http://localhost:9090`, and use Save & test.
- Grafana listens on port 3000. Change the default administrator password at first login and put the service behind HTTPS if it is reachable by others.
- Community dashboards exist for `node_exporter` and can be imported by ID from grafana.com. Check what a dashboard shows before you trust it.
- A good panel answers one question. Examples: CPU use (percent), memory used and available, disk space remaining per mount point, network throughput and load average against the CPU count.
- Useful example queries:
  - CPU used, in percent: `100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)`
  - Memory available, in percent: `node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes * 100`
  - Root disk used, in percent: `100 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} * 100)`
- Choose a time range that matches the question. The last hour shows a current problem. The last 30 days shows a growth trend.
- Keep dashboards simple. A dashboard for the on-call person should show health first and details below.

### In practice
- Install Grafana from the official repository (see grafana.com for your distribution), then:

```bash
sudo systemctl enable --now grafana-server
systemctl is-active grafana-server
```

- Open `http://monitoring-host:3000`, log in, add the Prometheus data source, and import a node exporter dashboard.
- Test a query first in Prometheus's web page, in the Graph tab, before you put it on a panel.

### Common mistakes
- Dashboards with 40 panels that nobody understands.
- Graphs with no units or title.
- Leaving the default Grafana password.
- Trusting an imported dashboard that uses metric names your exporter version does not produce, so some panels stay empty.

### Key terms
- **Dashboard**: a page of panels showing metrics.
- **Panel**: one graph, gauge or table.
- **Data source**: the system Grafana reads data from.

## Lesson 4: Alerts and thresholds

An alert should mean "a person needs to do something". Too many alerts teach people to ignore them.

### Key ideas
- An **alert rule** is a query plus a condition. In Prometheus a rule is written in a rules file and has an `expr` (the condition), a `for` duration (how long it must stay true) and labels and annotations.
- A **threshold** is the value that triggers an alert. Pick it from evidence: your baseline, the point where users are hurt, and how long you need to react. For disks, 85 percent used is a common warning level and 95 percent a critical level, but the right numbers depend on the size and growth of the disk.
- The `for` clause prevents **flapping**, where short spikes send an alert and a recovery again and again.
- **Severity** separates what needs waking someone (the service is down, the disk will be full within hours) from what can wait until the morning (a certificate expires in 21 days).
- Alerts that predict are better than alerts that only react. `predict_linear()` can warn that a disk will fill within four hours at the current rate.
- **Alert fatigue** happens when many unimportant alerts hide the important ones. Each alert should be actionable, and have a clear owner and a named next step.
- **Alertmanager** receives alerts from Prometheus, groups and deduplicates them, and sends them to email, chat or a paging service.

### In practice
- A rule that fires when the root filesystem is more than 85 percent full for 10 minutes, saved as `/etc/prometheus/rules/disk.yml`:

```yaml
groups:
  - name: disk
    rules:
      - alert: DiskAlmostFull
        expr: 100 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} * 100) > 85
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Disk over 85% on {{ $labels.instance }}"
```

- Load the rule file by listing it in `prometheus.yml` under `rule_files:`, then check and reload:

```bash
promtool check rules /etc/prometheus/rules/disk.yml
sudo systemctl reload prometheus
```

- Test it safely by temporarily lowering the threshold, or by filling a test filesystem, so you see the alert in Prometheus's Alerts page and in the notification. Then put the real value back.

### Common mistakes
- A threshold copied from a guide that does not suit your disk size. Ninety percent of a 10 TB disk leaves a lot more room than ninety percent of 20 GB.
- No `for` duration, so every short spike sends a message.
- Alerts sent to an email address nobody reads.
- Never testing an alert. An alert that has never fired may not work.

### Key terms
- **Alert rule**: a condition that, when true, raises an alert.
- **Threshold**: the value that triggers an alert.
- **Flapping**: an alert that switches rapidly between firing and resolved.
- **Alert fatigue**: ignoring alerts because there are too many.

## Lesson 5: On-call basics

Alerts are only useful if someone sees them and knows what to do. On-call is the practice of making sure that happens.

### Key ideas
- **On-call** means being the person who responds to alerts outside normal hours, usually on a rota shared by the team, so nobody carries it all the time.
- A paging or messaging service delivers alerts to the on-call person, and **escalates** to someone else if nobody acknowledges within a set time.
- **Acknowledge** quickly, so others know you have it. Then decide the impact: who is affected, and how badly.
- A **runbook** is a short document for each alert: what it means, how to check, how to fix and when to escalate. A good runbook lets a tired person act correctly at 3 a.m.
- First **restore service**, then find the root cause. A restart that brings the site back is fine as a first step, as long as you record what you saw before restarting.
- **Communicate**: tell the people affected what is wrong and when you will update them. Keep a short timeline of what you did.
- Afterwards, hold a **post-incident review** that is blameless. Ask what happened, what helped, and what to change: a missing alert, an unclear runbook, a fragile service.
- Look after the people. A rota that wakes someone every night will fail. Remove noisy alerts, and share the load.

### In practice
- A small runbook for the `DiskAlmostFull` alert:

```text
Alert: DiskAlmostFull (warning)
Meaning: root filesystem is over 85% full.
Check:  df -h /   and   sudo du -xh / --max-depth=2 | sort -h | tail -n 15
Common causes: old logs in /var/log, package caches, a runaway application file.
Fix:   sudo journalctl --vacuum-time=7d ; sudo apt clean
Escalate if: over 95%, or you cannot find what is growing. Contact: storage owner.
```

- After the incident, write down the time it started, how it was detected, what you did and what will change.

### Common mistakes
- Acknowledging an alert and then doing nothing.
- No runbook, so each incident starts from nothing.
- Deleting files in a hurry without knowing what they are.
- Blaming a person in the review instead of fixing the process.

### Key terms
- **On-call**: the duty of responding to alerts outside working hours.
- **Escalation**: passing an alert to someone else when it is not acknowledged or cannot be solved.
- **Runbook**: step-by-step instructions for handling a known alert.
- **Post-incident review**: a blameless review of an incident to learn from it.

## Lesson 6: Symptom-based versus cause-based alerts and runbook links

Lesson 4 covered thresholds. This lesson is about **what** to alert on. An alert for every possible cause produces noise. An alert for what users actually feel produces pages that matter.

### Key ideas
- A **symptom-based alert** fires on something a user or the business would notice: errors returned, requests too slow, a service unreachable. A **cause-based alert** fires on an internal condition that might lead to a problem: high CPU, low memory, a full disk, a process restarting.
- Page a person on **symptoms**. The symptom tells you that users are affected now, whatever the cause turns out to be, and it catches failures you did not predict.
- Use causes for **tickets, dashboards and diagnosis**. High CPU on a server with no user impact can wait until morning. Do not wake someone for it.
- Some causes still deserve an alert because they predict an outage with a deadline, such as a disk that will fill in four hours or a certificate that expires in seven days. These are alerts about something that **will** become a symptom.
- Each page needs to be **actionable** (a person must do something), **urgent** (it cannot wait) and **real** (it is not a false alarm). Alerts that fail these tests train people to ignore them, which is called **alert fatigue**.
- Every alert should link to a **runbook** from the alert itself, so the person paged opens it with one click. Put the link in the alert's annotations.
- Good alert text names the symptom, the affected service, the severity and how to start. Avoid vague names such as "Server problem".
- Use the `for:` duration on a Prometheus alert rule so a short blip does not page anyone.

### In practice
- A symptom alert in Prometheus format, paging when more than 5% of web requests have failed for 10 minutes, with a runbook link:

```yaml
groups:
  - name: web-symptoms
    rules:
      - alert: WebHighErrorRate
        expr: |
          sum(rate(http_requests_total{job="web",status=~"5.."}[5m]))
            / sum(rate(http_requests_total{job="web"}[5m])) > 0.05
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "More than 5% of web requests are failing"
          runbook_url: "https://wiki.example.com/runbooks/web-high-error-rate"
```

- A predictive cause alert that opens a ticket and does not page, using `predict_linear` to find a disk that will fill within 24 hours, based on the last 6 hours of data:

```yaml
      - alert: RootDiskFillingUp
        expr: predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 24 * 3600) < 0
        for: 30m
        labels:
          severity: ticket
        annotations:
          summary: "Root filesystem will be full within 24 hours"
          runbook_url: "https://wiki.example.com/runbooks/disk-filling-up"
```

- Check the rules before reloading Prometheus:

```bash
promtool check rules /etc/prometheus/rules/web.yml
```

- Review alerts regularly. For each page in the last month, ask: did a person need to act? If not, lower it to a ticket or remove it.
- Keep the **cause** metrics on the dashboard that the runbook links to. The page says that users are hurt, and the dashboard helps you find why.

### Common mistakes
- Paging on "CPU above 80%" for a server that is serving users fine. It wakes people for nothing.
- Having only cause alerts, so an outage from a cause nobody predicted never pages anyone.
- Writing a runbook and not linking it from the alert, so it is not found at 3 a.m.
- Leaving alerts that fire daily and are always ignored. Fix the cause, change the threshold or delete the rule.
- Alerting on both the symptom and five causes of it, so one incident sends six pages.

### Key terms
- **Symptom-based alert**: an alert on something users or the business notice, such as errors or slowness.
- **Cause-based alert**: an alert on an internal condition, such as CPU or memory use, that may lead to a symptom.
- **Alert fatigue**: people ignoring alerts because too many are noisy or not actionable.
- **Runbook link**: a reference in the alert to the instructions for handling it.
- **Actionable alert**: an alert that needs a human to do something now.
