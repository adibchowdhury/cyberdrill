# Module 72: Monitoring and Alerting

Checking servers by logging in does not scale, and it finds problems only after users do. Monitoring collects measurements all the time, draws them on dashboards and sends an alert when something needs a person. This module covers what to monitor, collecting metrics with Prometheus and `node_exporter`, dashboards in Grafana, alert rules and thresholds, and the basics of being on call. Prometheus and Grafana are used as examples because they are widely used and open source. Nagios and similar tools follow the same ideas.

Throughout the module one small example carries the lessons: a company called Example Shop runs an online shop on a Linux web server named `web01` (address 192.0.2.10, a documentation address) and a database server named `db01` (192.0.2.11). You will watch them, draw them and get warned when one of them is in trouble.

## Lesson 1: What to monitor

On Monday morning a customer phones Example Shop to say the checkout page shows an error. Nobody at the company knew. The web server had been failing since Saturday night, because its disk filled up with log files. Nobody had logged in to look, so the first the company heard of it was a lost weekend of sales. Monitoring exists so that the server tells you about the problem, and ideally before the customer does. By the end of this lesson you should be able to decide what to watch on a Linux server, and to tell a useful check from a pointless one.

### Two ways of looking at a system

There are two basic ways to check on a service. The first is to behave like a user. A **black-box** check ignores how the system is built and simply tests the outside: it requests the shop's home page every minute and records whether it answered, how quickly and with what status code. If the page stops answering, something is wrong, whatever the cause. The name comes from treating the system as a sealed box that you can only poke from outside.

The second way is to look inside. A **white-box** check reads measurements that the system or the operating system reports about itself: how busy the processor is, how much memory is free, how full the disks are. These tell you why something is happening, and they often warn you before users are affected, because a disk that is 97 percent full still works today.

You need both. The black-box check tells you whether users are hurt right now. The white-box measurements tell you where to look, and sometimes warn you that trouble is coming. A server that answers a ping can still have a dead application, so a ping alone is a weak black-box check. Request the real page and check the real answer.

### The basic resources of a server

For every Linux server, five resources are worth watching, because a shortage of any one of them slows or stops the services on the machine.

**CPU** is the processing capacity. Sustained use close to 100 percent means work is queuing up for a processor. **Memory** is the working space for running programs. The number that matters is the memory that is still **available**, which includes memory the kernel can free by dropping its file cache, and not the figure labelled "free", which ignores the cache and so looks alarmingly small on a healthy machine. **Disk space** is the room left on each filesystem, and you also watch free **inodes**, the records that describe each file, because a filesystem holding millions of tiny files can run out of inodes while plenty of bytes remain. **Disk I/O** is how busy the disks are reading and writing; a slow disk makes everything that waits on it slow. **Network traffic** is the data going in and out, and errors or drops on the interface.

Two more numbers give a quick summary. The **load average** is the average number of tasks that were running or waiting for a processor (and, on Linux, also those waiting for disk) over the last 1, 5 and 15 minutes. It only means something when compared with the number of CPU cores: a load of 4 on a four-core machine is busy but coping, while a load of 4 on a single core means a queue. **Uptime** is how long the machine has been running since its last restart, and an unexpectedly short uptime tells you that it rebooted or crashed.

### Services and what users feel

Machines exist to run services, so list the services that must be running on each one: for `web01`, the web server and the application behind it; for `db01`, the database. The init system, systemd, knows whether each is active, and a monitoring system can record that.

Then move one step outward, to what users feel. The numbers that describe a service from the user's side are whether it is **up**, how long requests take (**latency**) and what share of requests fail (the **error rate**). These matter more than any CPU graph, because a server can run at 90 percent CPU while serving every customer quickly, and another can sit at 5 percent while returning errors to everyone. Lesson 6 returns to this when deciding what should wake a person.

### Metrics, logs and trends

Monitoring mostly works with **metrics**. A metric is a number with a name and a time stamp, such as "root filesystem used: 87 percent at 10:15". Because it is only a number, it is cheap to collect every few seconds and to store for months. A **log** is a line of text about a single event, such as one failed login. Logs are far larger, and are better for finding out why something happened than for noticing that it did. Metrics tell you that the web server's disk is filling; the logs tell you which file is growing.

Storing metrics over time gives you something a one-off check cannot: a **trend**. Disk space is the classic case. A disk rarely goes from healthy to full in a minute; it fills at some rate. If `web01` gains 2 GB of logs a day and has 10 GB free, you have five days to act, and a graph that shows the slope lets you act on Wednesday instead of on Saturday night.

### Deciding who will act

Before you collect or alert on anything, ask who will do something about it. A measurement nobody reads is cost with no benefit, and an alert nobody would act on teaches people to ignore alerts. For each server, write a short note: its role, the resources and services that matter, and the person or team told when it breaks. Collect widely, because storage is cheap and you cannot go back and measure last week. Alert narrowly, because a person's attention is not cheap.

### In practice

You are asked to set up monitoring for `web01`. Before installing any tools, run the checks by hand, so you know what the tools will automate and what normal looks like:

```bash
uptime
free -h
df -h
df -i
systemctl is-active nginx
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/
```

`uptime` prints the time since boot and the three load averages. `free -h` shows memory in human-readable units: read the `available` column. `df -h` shows space used on each filesystem and `df -i` shows inode use. `systemctl is-active nginx` prints `active` when the service runs. The `curl` command requests the home page, discards the body (`-o /dev/null`) and prints only the HTTP status code (`-w '%{http_code}\n'`), so `200` means the site answered normally and `502` means the web server is up but its application is not.

If `df -h` shows `/var` at 96 percent and `df -i` shows 12 percent, you have a space problem and not an inode problem, and your first alert should be about disk space on `/var`.

### Common mistakes

- Monitoring only whether the server answers a ping. A server can respond to ping while the application is dead.
- Collecting everything, then looking at nothing. Collect what you can name a reason for.
- Watching memory "free" instead of "available". The kernel uses spare memory as cache, so free memory is normally small.
- Reading a load average without knowing the number of CPU cores.

### Key ideas

- Monitoring is the continuous collection of measurements. Alerting is telling a person when a measurement shows a problem.
- Black-box checks test from outside, as a user would. White-box checks read internal measurements.
- The basic resources to watch are CPU, memory (available), disk space and inodes, disk I/O and network, plus load average, uptime and the state of key services.
- Disks fill gradually, so watch the rate of growth as well as the current figure.
- Monitor what users feel (up, latency, error rate), not only the machine.
- Decide who will act on a measurement before you alert on it.

### Key terms

- **Metric**: a named measurement with a time stamp.
- **Log**: a line of text describing one event.
- **Black-box monitoring**: checking behaviour from outside.
- **White-box monitoring**: checking internal measurements.
- **Load average**: the average number of tasks running or waiting to run over 1, 5 and 15 minutes.
- **Inode**: the record that describes one file on a filesystem.
- **Uptime**: the time a system has been running, or the share of time a service has been available.

## Lesson 2: Exporters and metrics

Now that you know what to measure, you need something that measures it, stores it and lets you ask questions about it. Logging in and typing `df` on every server every few minutes is not an option. This lesson introduces Prometheus, a widely used open-source monitoring system, and the small program that exposes a Linux machine's numbers to it. By the end you will be able to install the exporter on a server, point Prometheus at it, check that it works and read a basic query.

### The pull model

Many monitoring tools install an agent on each server that sends its measurements to a central place. Prometheus works the other way round: it **pulls**. At a fixed interval, commonly every 15 seconds, the Prometheus server makes an ordinary HTTP request to each machine it has been told about and reads the answer. Each such request is a **scrape**. The machines it scrapes are called **targets**, and a group of targets with the same job is a **scrape job**. Prometheus stores what it reads as a **time series**: one value after another with a time stamp.

Pulling has a practical benefit. Prometheus knows which targets it should reach, so if a target does not answer, Prometheus notices the silence and records that the target is down. An agent that pushes data and then dies simply stops talking, which is easy to overlook.

### Exporters and node_exporter

A Linux server does not speak Prometheus's format by itself. An **exporter** is a small program that runs beside the thing being measured, collects its numbers and serves them over HTTP. For Linux machines the standard exporter is `node_exporter`. It reads the kernel's information in `/proc` and `/sys`, such as CPU time, memory, filesystems, disks and network interfaces, and serves it on TCP port 9100 at the path `/metrics`. Other exporters exist for databases, web servers and many other programs, and they all work the same way.

Follow the diagram to see the whole path: the exporter on each server, the Prometheus server that scrapes and stores, and the alerting stage that turns stored numbers into notifications. The last two stages are the subject of the next lessons.

{{visual:monitoring-pipeline-alert}}

### What the numbers look like

Open `http://192.0.2.10:9100/metrics` and you see plain text, one measurement per line:

```text
node_filesystem_avail_bytes{mountpoint="/",device="/dev/sda1",fstype="ext4"} 4.2e+10
node_load1 0.42
node_memory_MemAvailable_bytes 3.1e+09
```

Each line has a **name** (`node_load1`), optional **labels** in braces that identify exactly what is measured (which filesystem), and a **value**. Labels are what let one metric name cover many things: the same `node_filesystem_avail_bytes` exists for every mounted filesystem on every server, and the labels select the one you mean. Prometheus adds a label `instance` holding the target's address, so `web01` and `db01` can be told apart.

There are three metric types you need to know. A **gauge** is a value that goes up and down, such as available memory or the current load. A **counter** only ever goes up (or resets to zero when the program restarts), such as the total number of bytes sent or the total seconds the CPU has spent idle. A **histogram** counts how many observations fell into each of several ranges, and is used for things like request duration. The type matters when you query: a counter's raw value is rarely useful, because it is a running total since the last restart. What you want is how fast it is growing.

### Asking questions with PromQL

**PromQL** is Prometheus's query language. The simplest query is a metric name, such as `node_memory_MemAvailable_bytes`, which returns the latest value for every target. A label filter narrows it: `node_filesystem_avail_bytes{mountpoint="/"}` returns only the root filesystem.

For counters you use the `rate()` function, which gives the per-second increase over a window of time. The idle CPU counter grows by one second for each second a core is idle, so `rate(node_cpu_seconds_total{mode="idle"}[5m])` is the fraction of time each core was idle over the last five minutes. The `[5m]` is a **range selector**: it hands the function five minutes of samples. Using `rate()` on a gauge gives meaningless numbers, because a gauge is already a current value.

Prometheus also records a metric called `up` for every target: 1 when the last scrape succeeded and 0 when it failed. The query `up == 0` therefore lists every target that cannot currently be reached, and it is the simplest alert condition you will ever write.

### Other tools, same ideas

Not every site uses Prometheus. **Nagios** and tools related to it run **check plugins** on a schedule; each plugin reports OK, WARNING, CRITICAL or UNKNOWN. **Zabbix** installs an agent on each server. The details differ, but each has the same pieces: things to check (targets), how to collect a value (exporter, plugin or agent), and rules that decide when a value is a problem (thresholds). If you understand those pieces in Prometheus, you can learn the others. The main practical difference is where the work happens: Nagios-style checks run on a schedule and give a verdict directly, while Prometheus stores raw numbers and lets the rules decide afterwards, which makes it easier to ask new questions of old data.

### In practice

On `web01`, which runs Debian or Ubuntu, install the exporter from the distribution's package, confirm that it runs, and read two metrics:

```bash
sudo apt install prometheus-node-exporter
systemctl is-active prometheus-node-exporter
curl -s http://localhost:9100/metrics | grep -E '^node_load1|^node_memory_MemAvailable_bytes'
```

The package installs a systemd service that runs the exporter under its own unprivileged account. If you instead download a release binary from the project, create a dedicated user without a login shell and run it from a systemd unit, and never run it as root.

Metrics endpoints have no login by default, and they reveal details of your system. Allow port 9100 only from the monitoring server, with a firewall rule. For example, with `ufw` (Ubuntu's firewall front end), assuming the monitoring server is 192.0.2.50:

```bash
sudo ufw allow from 192.0.2.50 to any port 9100 proto tcp
```

On the monitoring host, tell Prometheus about both servers by adding a scrape job to `/etc/prometheus/prometheus.yml`:

```yaml
scrape_configs:
  - job_name: "linux-servers"
    static_configs:
      - targets: ["192.0.2.10:9100", "192.0.2.11:9100"]
```

YAML depends on indentation, so a wrong number of spaces can stop Prometheus from loading the file. Check the file before you apply it, then reload:

```bash
promtool check config /etc/prometheus/prometheus.yml
sudo systemctl reload prometheus
```

`promtool` ships with Prometheus and reports success when the file is valid, or prints the error and its line when it is not. Prometheus reloads its configuration when it receives a `SIGHUP` signal (or an HTTP request to `/-/reload`, which works only if it was started with `--web.enable-lifecycle`). The `systemctl reload` command used here works only if the service's unit file maps reload to `SIGHUP`, as the Debian and Ubuntu package does; if it reports that reload is not supported, restart the service instead, or send the signal yourself. Then open `http://monitoring-host:9090/targets`. Each target should show state `UP`. If one shows `DOWN`, the page gives the error, which is usually a firewall rule or a wrong address. Finally open the **Graph** tab and run `up`; you should see a 1 for each target.

### Common mistakes

- Exposing port 9100 to the whole internet. Restrict it to the monitoring server.
- A mistake in the YAML (indentation) that stops Prometheus from loading. Always run `promtool check config` first.
- Using `rate()` on a gauge, or graphing a raw counter. Counters need `rate()`; gauges do not.
- Running the exporter as root when an unprivileged account is enough.

### Key ideas

- Prometheus pulls metrics from targets over HTTP at a regular interval; each pull is a scrape.
- An exporter exposes a system's measurements. `node_exporter` does this for Linux on port 9100 at `/metrics`.
- A metric line has a name, labels and a value. Labels pick out exactly which thing is measured.
- A gauge goes up and down, a counter only goes up, and a histogram counts observations in ranges.
- PromQL queries the stored series. Use `rate()` on counters, and `up` shows whether a target answered its last scrape.
- Always validate configuration with `promtool` before reloading, and firewall the metrics port.

### Key terms

- **Exporter**: a program that exposes metrics for a monitoring system to collect.
- **Scrape**: one collection of metrics from a target.
- **Target**: a machine or service that Prometheus scrapes.
- **Label**: a key and value attached to a metric, such as `mountpoint="/"`.
- **Counter**: a metric that only increases, apart from resets.
- **Gauge**: a metric that can go up and down.
- **PromQL**: Prometheus's query language.

## Lesson 3: Dashboards

Prometheus now holds weeks of numbers about `web01` and `db01`. Numbers in a query box are hard to read. When a colleague asks, "was the web server busy before it fell over?", you want a graph, not a table with 40,000 rows. A dashboard turns stored numbers into pictures that a person can read at a glance. By the end of this lesson you will be able to connect Grafana to Prometheus, build useful panels from queries and design a dashboard that someone can use during an incident.

### What Grafana does

**Grafana** is a web application that draws dashboards. It does not store metrics itself. It connects to a **data source**, such as Prometheus, runs queries on your behalf and draws the answers. A **dashboard** is a page made of **panels**, and each panel is one graph, gauge, table or single number defined by a query. Because Grafana only draws, you can add other data sources later, such as a log system, and show them on the same page.

Grafana listens on TCP port 3000. The first time you open it, you sign in as `admin` with the password `admin`, and Grafana asks you to set a new one. Do that immediately. If the dashboard can be reached by anyone beyond your own workstation, put it behind HTTPS (a reverse proxy such as nginx can do this) so that passwords do not cross the network in clear text.

### Connecting the data source

In Grafana, add a data source of type Prometheus and give it the address of the Prometheus server, for example `http://localhost:9090` when both run on the same machine. Select **Save & test**. A green message means that Grafana reached Prometheus. If the test fails, the usual causes are a wrong address, a firewall between the two or Prometheus not running.
 Because the data source is only a stored address and login, you can change it later without rebuilding any dashboard, and a second Prometheus server, for example one per site, can be added alongside the first.

### Building panels from queries

Each panel is a query plus a choice of how to draw it. Test the query first in Prometheus's own Graph tab, because it is quicker to fix there, and then paste it into the panel. Three queries cover the basics for a server.

CPU used, in percent. The idle counter is turned into a rate, averaged across the cores of each machine, then subtracted from 100:

```text
100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)
```

Memory available, in percent of the total:

```text
node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes * 100
```

Root disk used, in percent:

```text
100 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} * 100)
```

Read the last one from the inside out: available bytes divided by total size gives a fraction free, multiplying by 100 makes it a percentage, and subtracting from 100 turns "free" into "used". Notice that all three answer a plain question. A good panel does exactly that, and has a title that states the question ("Root disk used, %") and a unit on the axis. A graph without a title or unit makes the reader guess.

Choose the panel type to suit the question. A time-series graph shows how something changed. A gauge or single-number panel shows the current state against limits, such as a disk's fill level with red above 90. A table suits listing every server's free space side by side.

### Choosing the time range

The same graph tells different stories at different ranges. The last hour shows what is happening now and is what you open during an incident. The last 24 hours shows whether a spike was a one-off or recurs each night when a backup runs. The last 30 days shows trends, such as disk use that climbs 1 percent a day. Grafana lets the viewer change the range, so choose a sensible default for the dashboard and let people zoom. When you zoom out, remember that Prometheus stores samples at the scrape interval, so a spike lasting a few seconds can vanish from a month-long graph; use the short range to confirm such events.

### Designing for the person who needs it

A dashboard is read by someone in a hurry, often during an incident. Put the answer to "is it healthy?" at the top, in a few large panels: is the service up, the error rate and the response time. Put the detailed resource graphs below for when you need to dig. Forty panels of everything makes a dashboard nobody can use. A short dashboard per service, with the same layout each time, is much easier to learn.

Community dashboards for `node_exporter` can be imported from grafana.com by their ID number and give you a quick start. Treat them as a draft: open each panel and check that it shows data. A dashboard written for a different version of the exporter may query metric names that yours does not produce, and those panels stay blank.

### In practice

Install Grafana from the official repository for your distribution (the installation steps are on grafana.com), then start it and make it start at boot:

```bash
sudo systemctl enable --now grafana-server
systemctl is-active grafana-server
```

`enable --now` both starts the service immediately and enables it at boot. Open `http://monitoring-host:3000` in a browser, change the password, add the Prometheus data source and import a `node_exporter` dashboard. Then create a small dashboard of your own for Example Shop with four panels: whether `web01` and `db01` are up (from the `up` metric), CPU used, memory available and root disk used. Set the time range to the last six hours and save it.

### Common mistakes

- Dashboards with 40 panels that nobody understands.
- Graphs with no units or title, so the reader cannot tell what a number means.
- Leaving the default Grafana password.
- Trusting an imported dashboard without checking that its queries match the metrics your exporter produces.
- Putting an untested query on a panel. Try it in Prometheus first.

### Key ideas

- Grafana draws dashboards from data sources such as Prometheus. It does not store the metrics.
- A dashboard holds panels, and each panel is a query drawn as a graph, gauge or table.
- Good panels answer one question, with a clear title and unit.
- Pick the time range for the question: an hour for a current problem, a month for a trend.
- Put health at the top of a dashboard and details below.
- Change the default admin password at first login and protect Grafana with HTTPS.

### Key terms

- **Dashboard**: a page of panels showing metrics.
- **Panel**: one graph, gauge or table.
- **Data source**: the system Grafana reads data from.
- **Time range**: the span of time a dashboard shows.

## Lesson 4: Alerts and thresholds

A dashboard only helps when someone is looking at it. Nobody stares at a screen at 3 a.m., and an outage rarely waits for office hours. An alert makes the monitoring system act as your eyes: when a condition becomes true, it tells a person. But a system that tells you about everything is as useless as one that tells you about nothing, because people stop reading it. By the end of this lesson you will be able to write a Prometheus alert rule, choose a sensible threshold, and explain how Alertmanager delivers the message.

### From query to alert

In Prometheus, an alert starts as a query with a condition. The query `100 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} * 100)` gives the percentage of the root disk that is used. Adding `> 85` turns it into a condition, and Prometheus returns a result only for servers where the condition is true. An **alert rule** is that expression plus some settings, saved in a rules file that Prometheus evaluates every minute or so.

Each rule has a name, the expression (`expr`), a `for` duration, **labels** such as `severity`, and **annotations**, which are human-readable text such as a summary. When the expression becomes true, the alert is first **pending**; once it has stayed true for the whole `for` duration it becomes **firing**, and Prometheus sends it on. When the expression stops being true, the alert **resolves**.

### Choosing a threshold

A **threshold** is the value at which the alert fires. Picking it is a judgement and should come from evidence, not from a guide that happens to say 80. Ask three questions. What is normal for this system, which you know from the dashboards? At what point are users hurt or a failure certain? And how long will the person need to react once they are told?

Disk space shows why the same percentage does not suit every server. A warning at 85 percent and a critical alert at 95 percent are common starting points. On a 20 GB disk that gives 3 GB of room at 85 percent used, which a busy log file might fill in an hour. On a 10 TB disk, 85 percent still leaves 1.5 TB, which could last for weeks. The second server probably needs a later warning and the first an earlier one, or a better rule that looks at how fast the disk is filling.

### The for duration and flapping

A server's CPU might touch 100 percent for ten seconds while a backup script starts, and then drop again. If the rule fires at the first moment the value passes the threshold, a person is woken for something that fixed itself. The `for` setting asks Prometheus to wait: the condition must stay true for, say, 10 minutes before the alert fires. This prevents **flapping**, where a value hovering around the threshold sends "firing" and "resolved" messages again and again. The cost of `for` is delay, so choose it by how quickly a real problem hurts. Ten minutes is reasonable for a disk and far too slow for a service that is completely down.

### Alerts that predict

Most threshold alerts react after the fact. Some can warn earlier. The function `predict_linear()` takes recent samples of a metric and extends their trend line into the future. The expression `predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 4 * 3600) < 0` asks: based on the last six hours, will the free space be below zero in four hours? A yes means that the disk is filling quickly enough to run out inside your reaction time, even if it is only 60 percent full today. This kind of rule suits disks and certificates, where there is a deadline and the trend is steady, and does not suit measurements that jump around.

### Severity and alert fatigue

Not every problem is equally urgent, so rules carry a `severity` label. A common split is: **critical** or **page**, meaning a person must act now, even at night (a service is down); and **warning** or **ticket**, which can wait until the next working day (a certificate expires in three weeks). Use the label to decide where each alert goes.

The danger is **alert fatigue**. If a person's phone buzzes ten times a night for things that need no action, they will mute it, and they will miss the one that matters. Before you add an alert, check that it is actionable (a person has something to do), urgent (it cannot wait until the morning, if it pages) and has an owner. Delete or downgrade any alert that fails those tests.

### Alertmanager

Prometheus decides that an alert is firing, but it does not send emails. A separate program, **Alertmanager**, receives the firing alerts, **groups** related ones into a single message, **deduplicates** repeats, and sends them to a **receiver**: email, a chat channel or a paging service. It can also **silence** alerts during planned work, so that rebooting `web01` for maintenance does not page anyone. By default, Alertmanager listens on port 9093, and Prometheus is told where it is in its own configuration.

### In practice

A rule that raises a warning when the root filesystem has been more than 85 percent full for 10 minutes, saved as `/etc/prometheus/rules/disk.yml`:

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

The text `{{ $labels.instance }}` is replaced by the address of the server concerned, so the message says which one. Tell Prometheus to load the file by listing it in `prometheus.yml`:

```yaml
rule_files:
  - "/etc/prometheus/rules/*.yml"
```

Check the rules, then reload:

```bash
promtool check rules /etc/prometheus/rules/disk.yml
sudo systemctl reload prometheus
```

Now test it. An alert that has never fired may not work. Temporarily lower the threshold (for example, to `> 10`), reload, and watch the **Alerts** page in Prometheus move from inactive to pending to firing, then confirm the notification arrives where you expect it. Put the real threshold back and reload again.

### Common mistakes

- A threshold copied from a guide that does not suit your disk size. Ninety percent of a 10 TB disk leaves much more room than ninety percent of 20 GB.
- No `for` duration, so every short spike sends a message.
- Sending alerts to an email address nobody reads.
- Never testing an alert. If it has never fired, you do not know that it works.
- Making everything critical. If every alert pages, none of them stands out.

### Key ideas

- An alert rule is a query with a condition, a `for` duration, labels and annotations. It moves from pending to firing to resolved.
- Choose thresholds from evidence: your normal values, the point of harm and the reaction time.
- `for` prevents flapping, at the price of a delay.
- `predict_linear()` can warn that a resource will run out before it does.
- Severity decides who is woken and who waits until morning.
- Alertmanager groups, deduplicates, silences and routes alerts to people.
- Test every alert once.

### Key terms

- **Alert rule**: a condition that, when true, raises an alert.
- **Threshold**: the value that triggers an alert.
- **Flapping**: an alert that switches rapidly between firing and resolved.
- **Alert fatigue**: ignoring alerts because there are too many.
- **Alertmanager**: the program that groups, silences and delivers alerts from Prometheus.
- **Severity**: a label saying how urgent an alert is.

## Lesson 5: On-call basics

It is 03:10 on a Sunday and the `DiskAlmostFull` alert fires for `web01`. Somebody has to read it, decide what to do and do it, and that person needs to have been chosen in advance. Alerts are only useful if a person sees them and knows what to do. On-call is the practice of arranging that. By the end of this lesson you will understand how an on-call rota works, what to do in the first minutes after being paged, and how a team learns from incidents so that they happen less often.

### What on-call means

**On-call** means being the person who responds to alerts outside normal working hours. A team shares it on a **rota**: this week it is you, next week a colleague. Nobody carries it all the time, and the rota says who to call at any hour. A paging or messaging service delivers each alert to the person who is on call, and it **escalates** if nothing happens: if you do not **acknowledge** the page within, say, ten minutes, the service tries the next person, such as a team lead. Acknowledging tells everyone else that you have it, so that they do not all start work on the same problem.

### The first minutes

When a page arrives, the order of work matters. First acknowledge it. Next judge the **impact**: who is affected, and how badly? A warning that a disk will fill in a day is not an emergency. A shop that cannot take orders is. The answer decides how much help you call and how fast you move.

Then **restore service before you hunt for the root cause**. If restarting a hung application brings the shop back, restart it, and find out later why it hung. The one rule is to save evidence first: take a minute to capture what you saw (`systemctl status`, the end of the log, the output of `df -h`), because a restart erases what it would have told you. Fix the symptom quickly, then look for the cause in daylight.

### Runbooks

At 03:10 you are tired and may never have seen this alert before. A **runbook** is a short document for one alert, written in advance, saying what the alert means, how to check it, the safe fixes, and when and whom to escalate to. A good runbook lets a person who has never handled the problem act correctly. It links from the alert itself (see lesson 6) and it is kept up to date: after each incident, whoever used it fixes any step that was wrong.

### Communication and records

While you work, people are waiting. Tell those affected what is wrong and when you will next update them, even if the update is "still working". Keep a short **timeline** as you go: the time each thing happened and what you did. It is much easier to write down at the time than to remember afterwards, and you will need it for the review. A line such as "03:18 disk at 96 percent, found 18 GB of old logs" is enough. The same notes let a colleague take over at the end of your shift without asking you to repeat everything.

### Learning afterwards

A day or two after a serious incident, the team holds a **post-incident review**. It is **blameless**: the question is never "who made the mistake?" but "what allowed this to happen, and what will we change?". People who fear blame hide facts, and then the same incident returns. A good review records how the problem started, how it was detected, how long it took to fix, what helped and what hindered, and a short list of actions with owners: a missing alert, an unclear runbook, a service that is fragile. Actions that nobody owns are not done.

### Looking after the people

On-call is a burden, and a rota that wakes someone every night will fail: tired people make mistakes and leave. Track how often the on-call person is paged, and treat a noisy rota as a defect to fix by removing or improving the alerts that cause it. Share the load fairly, give people time to rest after a bad night, and make sure that nobody is the only person who can fix something. A useful measure of a healthy rota is how many pages a person gets per shift and how many of those needed action; if most did not, the alerts, and not the people, need fixing.

### In practice

A runbook for the `DiskAlmostFull` alert on `web01`, as the on-call person would find it:

```text
Alert: DiskAlmostFull (warning)
Meaning: root filesystem is over 85% full.
Check:  df -h /   and   sudo du -xh / --max-depth=2 | sort -h | tail -n 15
Common causes: old logs in /var/log, package caches, a runaway application file.
Fix:   sudo journalctl --vacuum-time=7d ; sudo apt clean
Escalate if: over 95%, or you cannot find what is growing. Contact: storage owner.
```

Follow it. `df -h /` confirms the figure. The `du` command measures directories on that filesystem only (`-x` stays on one filesystem), two levels deep, and `sort -h | tail -n 15` shows the 15 largest. Suppose it shows `/var/log` at 18 GB. `journalctl --vacuum-time=7d` deletes journal entries older than seven days, and `apt clean` empties the package download cache. Both are safe, but note that they delete data, so confirm that nobody needs those logs for an investigation before you run them.

Afterwards, write down the time it started, how it was detected, what you did and what will change, for example "add log rotation for the application's log file".

### Common mistakes

- Acknowledging an alert and then doing nothing, which stops the escalation.
- No runbook, so every incident starts from nothing.
- Deleting files in a hurry without knowing what they are.
- Restarting a service before saving the evidence of what was wrong.
- Blaming a person in the review instead of fixing the process.

### Key ideas

- On-call is a shared rota for responding to alerts outside working hours, with escalation if nobody answers.
- Acknowledge first, judge the impact, then restore service before finding the root cause, saving evidence before you restart anything.
- A runbook per alert lets a tired person act correctly.
- Communicate with those affected and keep a timeline.
- Blameless reviews turn incidents into changes, with owners for each action.
- A rota that pages people constantly is a defect to fix.

### Key terms

- **On-call**: the duty of responding to alerts outside working hours.
- **Rota**: the schedule saying who is on call when.
- **Escalation**: passing an alert to someone else when it is not acknowledged or cannot be solved.
- **Acknowledge**: tell the paging system that you have taken an alert.
- **Runbook**: step-by-step instructions for handling a known alert.
- **Post-incident review**: a blameless review of an incident to learn from it.

## Lesson 6: Symptom-based versus cause-based alerts and runbook links

Suppose that Example Shop sets an alert on every resource it can measure: CPU above 80 percent, memory below 20 percent, disk above 85 percent, load above 4, a service restarting. The pager now goes off several times a week, and most of the time the shop is working perfectly. Lesson 4 covered thresholds. This lesson is about what to alert on, and the answer is: page people for what users feel, and use internal causes for tickets, dashboards and diagnosis. By the end you will be able to sort an alert into the right kind, write both kinds in Prometheus and attach a runbook to each.

### Symptoms and causes

A **symptom-based alert** fires on something a user or the business would notice: requests returning errors, pages taking too long, the service not answering. A **cause-based alert** fires on an internal condition that might lead to such a problem: high CPU, low memory, a full disk, a process that keeps restarting.

The difference is the question each answers. A symptom alert says, "Customers are hurt right now." A cause alert says, "Something is unusual, and it might hurt customers." A server at 95 percent CPU may be serving everyone quickly, because it has been sized to run hot. A server at 20 percent CPU may be returning an error to every request because its database connection is broken. A cause alert would page you for the first and say nothing about the second.

### Why symptoms should page

Page a person on symptoms, for three reasons. The symptom tells you that users are affected now, whatever the cause turns out to be, so every page is about something that matters. It also catches failures that you did not predict, because you cannot list every cause in advance, but you can always measure the user-facing result. And it keeps the number of pages low: a dozen different causes of slow checkout all show up as one symptom, "checkout is slow", and produce one alert and not twelve.

Use causes for the other jobs. They belong on the dashboard that the on-call person opens after the page, because there they answer "why?". They can open a **ticket** for the next working day when something is unusual but nobody is hurt.

### The exception: causes with a deadline

Some causes do deserve an alert, because they predict an outage that is certain and has a deadline. A disk that will be full in four hours will break the shop at a known time unless somebody acts. A certificate that expires in seven days will stop the site from loading securely on a known date. These are alerts about something that will become a symptom. Whether they page or only open a ticket depends on how much time is left: a disk filling in four hours may justify a page at night, while a certificate with three weeks to run is a ticket.

### The tests for a page

Every alert that pages a person should pass three tests. It must be **actionable**: a person has something to do, and not just something to know. It must be **urgent**: it cannot wait until the working day. And it must be **real**: it is not a false alarm. An alert that fails any test trains people to ignore the pager, which is **alert fatigue**, and the next real page is then missed. Review your alerts regularly: for every page in the last month, ask whether a person needed to act. If not, lower it to a ticket or remove it.

### Alerts need runbooks

An alert should arrive with the means to handle it. Put a link to the **runbook** (lesson 5) in the alert itself, in its annotations, so that the person paged opens it with one click and does not have to search a wiki at 3 a.m. Good alert text also names the symptom, the affected service and the severity, so that "More than 5% of web requests are failing" is what the person reads, and not "Server problem". The annotation `summary` is what appears on the phone, so write it as a sentence that a half-awake person understands at once, and keep the longer explanation in the runbook.

A good test of your alert set is to take the last real outage and ask which alert would have paged first. If the answer is a cause alert that fired after users were already complaining, or no alert at all, add the symptom alert that would have caught it. If three alerts paged together, keep the symptom and demote the others to tickets or dashboard panels. Doing this review after every incident steadily improves the set.

### In practice

A symptom alert that pages when more than 5 percent of web requests have failed for 10 minutes. The expression divides the rate of failed requests (status codes from 500 to 599, matched by the regular expression `5..`) by the rate of all requests, and compares the fraction with 0.05:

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

This assumes the web application exports a counter called `http_requests_total` with a `status` label, which it will only do if it has been set up to; `node_exporter` alone does not provide it. A predictive cause alert that opens a ticket and does not page, using the last six hours of data to find a disk that will be full within 24 hours:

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

Check the rules before you reload Prometheus:

```bash
promtool check rules /etc/prometheus/rules/web.yml
```

Alertmanager then routes by the `severity` label: `page` goes to the paging service and `ticket` to the team's ticket queue. The page says that users are hurt, and the runbook links to a dashboard whose cause panels (CPU, memory, disk, restarts) help you find out why.

### Common mistakes

- Paging on "CPU above 80%" for a server that is serving users fine. It wakes people for nothing.
- Having only cause alerts, so an outage from a cause nobody predicted never pages anyone.
- Writing a runbook and not linking it from the alert, so it cannot be found at 3 a.m.
- Leaving alerts that fire daily and are always ignored. Fix the cause, change the threshold or delete the rule.
- Alerting on the symptom and five of its causes, so one incident sends six pages.

### Key ideas

- A symptom alert fires on what users or the business notice. A cause alert fires on an internal condition that may lead to a symptom.
- Page on symptoms: they matter now and catch failures you did not predict.
- Use causes for dashboards, diagnosis and tickets.
- A cause with a certain deadline, such as a disk that will fill in hours or a certificate about to expire, deserves an alert, and the time left decides between page and ticket.
- Every page must be actionable, urgent and real, or it feeds alert fatigue.
- Link each alert to its runbook in the annotations, and review alerts regularly.

### Key terms

- **Symptom-based alert**: an alert on something users or the business notice, such as errors or slowness.
- **Cause-based alert**: an alert on an internal condition, such as CPU or memory use, that may lead to a symptom.
- **Alert fatigue**: people ignoring alerts because too many are noisy or not actionable.
- **Runbook link**: a reference in the alert to the instructions for handling it.
- **Actionable alert**: an alert that needs a human to do something now.
