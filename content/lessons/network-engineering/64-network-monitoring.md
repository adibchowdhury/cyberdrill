# Module 64: Network Monitoring

Monitoring means measuring the network all the time, so engineers learn about a problem before users report it. This module covers what to measure, how SNMP collects it, how to set thresholds that raise useful alerts, how dashboards and baselines show what normal looks like, and how the common tools compare. Addresses, names and credentials are invented examples from documentation ranges; never reuse example passwords.

## Lesson 1: What to monitor

Picture the service desk of an invented company, Brightwater Clinics, at 09:05 on a Monday. Three clinics have phoned to say the appointment system is slow, and the network team learns there is a problem from the people who suffer from it. Monitoring exists to reverse that order. A network gives off thousands of numbers, and the skill is choosing the few that tell you whether people can do their work. By the end of this lesson you should be able to list the kinds of data worth collecting, explain what each one reveals, and design a small, sensible set of checks for a branch office.

### Start from the service, not the device

The most common beginner mistake is to begin with the equipment: add every switch, check everything about it, and hope the useful information is in there somewhere. Start instead with what the business needs. For Brightwater, "reception staff at each clinic can reach the appointment system" is a service. Once the service is written down, you can name the path it depends on: the clinic's switch, its WAN router, the provider's circuit, the data centre firewall, the DNS server and the application itself. Those are the things to monitor, and anything that sits on no important path can wait.

This framing also tells you what a failure means. If a user cannot reach the appointment system, the cause could be any link in the chain, so you want a measurement at more than one link. That lets you point to the broken piece instead of guessing.

### Availability: is it there and does it work?

The simplest check is **availability**: can the device or service be reached? A ping, which sends an ICMP echo request and waits for a reply, tells you that a device is alive and the path to it works. A TCP check opens a connection to a port, for example TCP 443 on a web server, and tells you the service is listening. A full test goes further: an HTTP request for the login page, or a DNS query for a known name, proves the service does its job and not just that it is switched on.

Each level costs a little more and proves more. A device can answer ping while the application on it has crashed, so a ping alone is a weak signal for a service. Use ping for devices and full tests for services that users depend on.

### Performance: how well is traffic flowing?

Reachable does not mean healthy. **Performance** measurements show how well traffic flows. **Utilization** is the share of a link's capacity in use. **Latency** is the time a packet takes to travel to a destination and back. **Jitter** is how much that time varies from packet to packet, and it hurts voice and video more than it hurts file transfers. **Packet loss** is the share of packets that never arrive. A link running at 98 percent utilization with rising latency is technically up and practically unusable, and only these measurements show it.

### Errors and discards: early warning

Every interface keeps counters of the things that went wrong. Input errors, and CRC errors in particular, show frames that arrived damaged, which often means a faulty cable, a dirty or failing optic, or a duplex mismatch between two ends. **Discards** show packets the device dropped on purpose, usually because a queue was full during congestion. These counters tend to rise days before a problem becomes an outage, which makes them valuable. A steadily rising error count on a single interface is a request to look at the cable now, not after it fails.

### Device health and events

Devices have limits of their own. Monitor CPU load, memory, temperature, fans and power supplies. A switch with one failed power supply is still up and still answers ping, but it is one failure from going down, and only a health check tells you that.

The other half is **events**. Devices send log messages, called **syslog** messages, to a central collector when something changes: a link goes down, a routing neighbour is lost, someone logs in or fails to. Each message has a severity from 0 (emergency) to 7 (debug), as defined in RFC 5424, so you can alert on the serious ones and store the rest. Events tell you what happened and when, which the counters alone cannot.

### Flows: what is using the link?

Counters show that a link is busy. They do not show why. **Flow data** records summaries of conversations between hosts: the source and destination addresses, ports, protocol and how many bytes. NetFlow, sFlow and IPFIX are the common formats. When the WAN link fills up, flow data answers the next question directly, "which host is sending the most, and to where?". The device that forwards the traffic, such as a router or firewall, watches each conversation and exports a record of it to a **flow collector**, a server that stores the records and lets you rank them. If a clinic's link is full at 14:00, the collector might show that one workstation sent 4 GB to a file-sharing site in the last hour, which is an explanation no interface counter could give.

### Watching from more than one place

A check made from one location can be fooled. If the monitoring server cannot reach a clinic router, either the router is down or the path between them is broken. Checking from two places, or checking the provider's side of the circuit as well, separates the two. A **synthetic check**, a test run on a schedule that behaves like a user, gives the most honest view: a small probe inside a clinic that loads the appointment page every minute measures what staff actually experience, including every device in between. Finally, monitor the monitoring system itself. If it stops silently, the dashboard stays green and you believe everything is fine.

### In practice

For a Brightwater branch office, a small and useful set of checks looks like this:

| Check | What it tells you |
| --- | --- |
| Ping to the branch router | The site is reachable |
| WAN interface state and utilization | The link is up and how full it is |
| WAN interface errors and discards | The link is healthy, or about to fail |
| A DNS query answered from inside the branch | A key service works from the user's side |
| An HTTP check of the appointment system | The service users care about works |
| Syslog from the router | What changed and when |

Six checks cover reachability, load, link health, two services and events. You can build them in any tool. Add more only when you can say what decision each one would support.

### Common mistakes

- Monitoring only whether devices answer ping. A device can respond to ping while its uplink is saturated.
- Collecting everything and looking at nothing. Every metric should have a purpose.
- Leaving out the monitoring system itself. If it fails silently, you have no monitoring.
- Monitoring from one place only, so a failure on the path looks like a failure of the target.

### Key ideas

- Begin with the service users need, then monitor the devices and links on its path.
- Availability checks range from ping to a full service test, and a stronger check proves more.
- Utilization, latency, jitter and loss show how well traffic flows.
- Error and discard counters often warn before an outage.
- Syslog records events, flow data shows who is using a link, and device health shows hidden single failures.

### Key terms

- **Availability**: whether a device or service can be reached and works.
- **Utilization**: the share of a link's capacity in use.
- **Latency**: the time a packet takes to reach a destination and come back.
- **Jitter**: the variation in latency from packet to packet.
- **Syslog**: a standard for sending log messages from devices to a collector.
- **Flow data**: summaries of conversations between hosts, such as NetFlow.

## Lesson 2: SNMP polling and traps

To measure interface utilization, device temperature or error counts, your monitoring server must be able to ask the device. Network devices from different vendors need a common language for that, and **SNMP**, the Simple Network Management Protocol, has been that language for decades. This lesson explains how SNMP works, what is inside a request, the difference between asking a device and being told by it, why counters need a little arithmetic, and how to use it securely. By the end you should be able to configure a device for SNMP monitoring and test it from a server.

### Managers, agents and the values they share

SNMP has two roles. The monitoring server is the **manager**. Software running on each switch, router or firewall is the **agent**, and it holds the device's values, such as its uptime, each interface's state and its counters.

The values are organised in a tree. A **MIB**, a Management Information Base, is a description of the values a device offers. Each value has an **object identifier**, or OID, a dotted number that is its address in the tree. For example `1.3.6.1.2.1.1.3.0` is `sysUpTime`, the time since the device's SNMP agent last started, which on most devices is the same as the time since the device last restarted. Humans use names such as `sysUpTime` or `ifInErrors`, and the tools translate them to numbers using the MIB files. To explore what a device offers, the Net-SNMP command `snmpwalk` starts at one OID and prints everything beneath it, which is the quickest way to find the value you want to graph.

### Polling: the manager asks

In **polling**, the manager sends a Get request to the agent at regular intervals, commonly every one to five minutes, and the agent replies with the current value. Requests go to UDP port 161. Polling is how you build graphs: each poll adds one point. It also finds missing devices, since a device that stops answering polls is probably in trouble.

Its weakness is delay. If you poll every five minutes, you could learn about a failure up to five minutes late, and you could miss a problem that begins and ends between polls.

### Traps and informs: the device tells you

The other direction is faster. An agent can send an unrequested message to the manager as soon as something happens, such as a link going down. These go to UDP port 162. A **trap** is sent once with no acknowledgement, so if the network drops it, nobody knows. An **inform** is acknowledged by the manager and resent if no acknowledgement arrives, which makes it more reliable at the cost of extra traffic.

Polling and traps complement each other. Traps give speed, polling gives completeness and finds devices that are too broken to send a trap. Use both.

### Reading counters correctly

Interface traffic is reported as a **counter**, a number of bytes (octets) that only goes up from the time the device started. A single reading is meaningless: it says how many bytes have passed since the last restart, not how busy the link is now. To get a rate, poll twice and divide the difference by the time between the polls. If the counter read 4,000,000,000 and five minutes (300 seconds) later reads 4,150,000,000, the link carried 150,000,000 bytes in 300 seconds, which is 500,000 bytes per second or 4 Mbps. Monitoring tools do this for you, but you need to know it to understand strange results.

Counters have a size. A 32-bit counter wraps back to zero after 4,294,967,295. On a 1 Gbps link at full speed that happens in about 34 seconds, which is shorter than any polling interval, so you lose the count. Use the 64-bit counters, `ifHCInOctets` and `ifHCOutOctets`, on any fast link. A counter also resets when a device reboots, so a drop to a small number means a restart, not negative traffic.

### Versions and security

SNMPv1 and v2c protect access with a **community string**, a shared text password sent in clear text in every request. Anyone who can capture the packets can read it, and the default strings `public` and `private` are among the first things an attacker tries. SNMPv3 fixes this with real users, authentication and optional encryption. It has three levels: `noAuthNoPriv` (nothing), `authNoPriv` (authentication only) and `authPriv` (authentication and encryption). Use v3 with `authPriv` wherever the devices support it.

Treat the monitoring account as a way into the device. Give it read-only access, limit which hosts may use it with an access list, and keep its passwords out of shared files.

### In practice

Create an SNMPv3 user on a Cisco IOS device and send traps to a collector at 192.0.2.50:

```text
snmp-server group MONGRP v3 priv read MONVIEW
snmp-server view MONVIEW iso included
snmp-server user monitor MONGRP v3 auth sha <auth-password> priv aes 128 <priv-password>
snmp-server host 192.0.2.50 version 3 priv monitor
snmp-server enable traps snmp linkdown linkup
```

The first line creates a group that needs authentication and privacy and may read the view `MONVIEW`. The second defines that view as the whole `iso` tree. The third creates the user, with SHA for authentication and AES 128 for encryption, and the fourth sends traps to the collector. The last turns on link-state traps. The angle brackets stand for passwords you must choose.

Then test from a Linux monitoring server with the Net-SNMP tools:

```bash
snmpget -v3 -l authPriv -u monitor -a SHA -A '<auth-password>' \
  -x AES -X '<priv-password>' 192.0.2.1 1.3.6.1.2.1.1.3.0
```

`-l authPriv` selects the security level, `-u` the user, `-a` and `-A` the authentication protocol and password, and `-x` and `-X` the privacy protocol and password. The last two items are the device and the OID. A reply showing the uptime proves the credentials, the view and the network path all work. If you get a timeout, check the access list and the path first, then the credentials.

### Common mistakes

- Leaving the default community strings `public` and `private`, or using v2c across untrusted networks.
- Granting write access when monitoring only needs read.
- Polling too often on many devices, which loads both the devices and the server.
- Reading a counter as a rate without using the time between polls, or ignoring a counter reset after a reboot.
- Using 32-bit counters on fast links.

### Key ideas

- The manager polls agents for values identified by OIDs described in MIBs. Polls use UDP 161 and traps use UDP 162.
- Polling gives complete graphs and finds silent devices, and traps and informs give speed. Use both.
- A traffic counter only goes up, so a rate comes from two polls and the time between them, and fast links need 64-bit counters.
- SNMPv1 and v2c send a clear-text community string, and SNMPv3 with `authPriv` authenticates and encrypts.
- Restrict the monitoring account to read access from known hosts.

### Key terms

- **SNMP**: a protocol for reading device values and receiving alarms.
- **MIB**: the description of the values a device offers.
- **OID**: the dotted number that names one value.
- **Trap**: an unrequested notification from a device, with no acknowledgement.
- **Inform**: a notification that the manager acknowledges.
- **Community string**: the shared text password in SNMP v1 and v2c.

## Lesson 3: Thresholds and alerting

Collecting numbers is not the same as knowing when to act. Nobody watches a graph all day, so the monitoring system must decide, on the team's behalf, when a measurement means that a person has to do something. A **threshold** is the limit that turns a number into that decision. This lesson explains how to choose thresholds, how to avoid the false alarms that make teams ignore their tools, and how to write alerts that someone can act on at three in the morning. By the end you should be able to design an alert and say what it should do and what it should not.

### Static thresholds and their problem

The simplest alert is a fixed limit: WAN utilization above 85 percent, or CPU above 90 percent, or a count of interface errors that is not zero and is rising. Such a **static threshold** is easy to understand and to set up. Its problem is that real measurements are noisy. A backup job fills the link for two minutes and crosses 85 percent, and the alert fires and clears before anyone could look. Do this ten times a day and the team learns that alerts are not worth reading.

### Duration: ask for proof

The first fix is to require the condition to last. Alert when utilization stays above 85 percent for ten minutes, or when three checks in a row fail. A short spike is ignored, and a real problem is still caught, only a few minutes later. Choose the duration from the cost of waiting. A router that is down for one minute may deserve a faster alert than a link that is slightly busy, because a busy link usually still carries traffic and a dead router carries none. A common pattern is a short duration for hard failures such as a device not answering, and a long one for soft conditions such as high utilization.

### Hysteresis: stop the flapping

Suppose utilization hovers around 85 percent, at 84 then 86 then 84 again. A simple alert would fire, clear and fire repeatedly, called **flapping**. **Hysteresis** uses two limits: raise the alert at 85 percent but clear it only when the value drops below 75 percent. The gap absorbs small movements, so one problem produces one alert and one recovery. Without it, a link bouncing around the limit could send a dozen notifications in an hour, each saying the same thing, and the team would learn to skim them. The same idea applies to interfaces that flap up and down: many tools can hold an alert until the state has been stable for a set time before they report recovery.

### Severity: not everything is an emergency

Not every problem needs a person at once. Divide alerts into levels by the action needed. "The only internet link is down" needs someone now, so it pages the on-call engineer. "A redundant power supply failed" needs attention, but tomorrow morning is fine, so it creates a ticket. "Disk on the log server is 70 percent full" might be a note for the weekly review. Pages should be rare enough that people trust them. If everything pages, nothing does. A useful test is to ask whether waiting until morning would make the problem worse, and if not, it is a ticket and not a page.

### Dependencies: one cause, one alert

Networks are layered. When a core switch fails, every device behind it becomes unreachable too, and a naive system sends one alert for each, perhaps forty at once. The real cause is buried in the noise. Tell the monitoring system the topology, which devices depend on which, and it can suppress the alerts for everything behind a failed parent. The on-call engineer then sees a single alert: the core switch is down. This is one of the most valuable features of a mature system.

### Alert fatigue

**Alert fatigue** is what happens when people receive so many unimportant alerts that they stop reading them. Then the one that matters is ignored. It is a serious operational risk, because it quietly defeats the purpose of monitoring. The cure is discipline: review every alert that fired in the past week, and for each one ask whether anyone needed to act. If not, change the threshold, add a duration, lower the severity or remove it. Keep a count: a team that receives more than a handful of pages a week that need no action has a tuning problem, not a network problem.

### Writing alerts people can use

An alert should answer, without further digging: what is wrong, where, how bad, and what to do first. "WAN link Gi0/0/1 at Brightwater Clinic 4 is 91% outbound for 10 minutes; see runbook link" is useful. "Threshold exceeded" is not. A **runbook** is a short written procedure for responding to a particular alert, and linking it from the message saves the engineer from remembering or searching at night. Finally, send alerts to a place that someone is watching, such as an on-call paging tool, and not only to an inbox.

### In practice

In Prometheus, with interface data collected by the `snmp_exporter`, a rule for a saturated WAN link looks like this:

```yaml
groups:
  - name: wan
    rules:
      - alert: WanLinkSaturated
        expr: 100 * rate(ifHCOutOctets{ifName="Gi0/0/1"}[5m]) * 8 / ifHighSpeed{ifName="Gi0/0/1"} / 1e6 > 85
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "WAN link over 85% outbound for 10 minutes"
```

`rate(...[5m])` converts the counter into bytes per second averaged over five minutes, and `* 8` turns bytes into bits. `ifHighSpeed` reports the link speed in megabits per second, so dividing by `1e6` as well gives the share of capacity, and `100 *` turns it into a percentage. The `for: 10m` line tells Prometheus to wait until the condition has held for ten minutes before it counts the alert as firing, which is the duration rule in practice. Note that this example has one threshold. Prometheus has no built-in hysteresis, so a separate rule or the alert routing tool handles repeated notifications.

When you design a new alert, write down what the on-call person should do when it fires. If the answer is "nothing", it is not an alert.

### Common mistakes

- Alerting on every spike, then training the team to ignore alerts.
- One threshold for every device regardless of its role or link speed.
- No dependency awareness, so one failure produces hundreds of alerts.
- Alerts that arrive only by email to a mailbox nobody watches out of hours.
- Messages with no location, no severity and no next step.

### Key ideas

- A threshold turns a measurement into a decision, and a static limit alone produces false alarms.
- A required duration removes brief spikes, and hysteresis stops an alert flapping around the limit.
- Severity separates alerts that need a person now from those that can wait.
- Dependency awareness suppresses the alerts of everything behind a failed device.
- Alert fatigue defeats monitoring, so review and prune alerts regularly and write messages people can act on.

### Key terms

- **Threshold**: a limit that turns a value into an alert.
- **Hysteresis**: using different limits to raise and to clear an alert, to prevent flapping.
- **Flapping**: an alert or interface switching repeatedly between two states.
- **Alert fatigue**: ignoring alerts because too many are unimportant.
- **Runbook**: written steps for responding to a particular alert.
- **On-call**: the engineer responsible for responding to alerts out of hours.

## Lesson 4: Dashboards and baselines

An alert tells you that something has crossed a line. A **dashboard** shows the state of the whole network at a glance, so someone can look at one screen and know whether things are well. But a number on a screen is only meaningful if you know what is usual. This lesson explains how to design a dashboard that people can use, and how a **baseline**, a record of normal behaviour, turns raw numbers into information. By the end you should be able to explain why 60 percent can be a perfectly healthy value for one link at one time and an emergency for another.

### Why a number needs context

Suppose a graph shows the WAN link of a Brightwater clinic at 70 percent utilization. Is that bad? If the link is always at 70 percent on weekday mornings, it is normal. If it is usually at 5 percent at that time, something has changed. A static threshold set at 85 percent would notice neither case in time. Only a record of what is typical for that link at that hour lets you tell the difference. The same is true in the other direction: a link that is quiet at 11:00 on a working day may mean the clinic has lost its connection or its users have given up and gone home.

### Building a baseline

A baseline is a record of typical values over time, taken from the history your monitoring already stores. A useful baseline respects the rhythm of the business. A clinic is busy from 08:00 to 18:00 on weekdays and quiet at night and on weekends, so the baseline is a set of values by hour of day and day of week. Collecting at least several weeks of data lets you see the pattern and the normal range around it. A year shows seasonal effects.

Once you have a baseline, you can compare today with it. The comparison catches problems that never cross a fixed threshold: a link that is unusually busy at 02:00, a server that is unusually quiet at noon, or a sudden rise in errors on an interface that has had none.

### Trends: where are we heading?

A **trend** is the direction a measurement moves over a long period. A graph covering several months might show a link gaining a few percent each month. That is invisible in a daily view, and no alert will fire until the day the link fills. Looking at trends lets you plan capacity ahead of demand, which the next lesson turns into numbers. To see a trend, draw the graph over three to twelve months rather than a day, and smooth it by using daily peaks or percentiles, so ordinary daily swings do not hide the slope. A line that climbs steadily month after month is growth, while a flat line with one sudden step is a change that happened on a particular date.

### Designing a dashboard people use

A good dashboard has layers, because different readers need different detail. The top level is an overview: each site and key service shown as a green, amber or red tile. A glance answers "is anything wrong?". Clicking a tile opens a site view, then a device, then an interface graph, so detail is available without crowding the first screen.

Choose each visual for its job. Use line charts for rates over time, status tiles for up or down, and tables for ranked lists such as the top talkers, the hosts using the most bandwidth. Always show units and the time range, because a graph labelled "traffic" with no unit helps nobody. Mark maintenance windows and changes on the graphs, so a step in the line has an explanation: "03:00, WAN circuit upgraded" explains why the graph changes.

Think about the audience. Engineers want interface graphs, but the service desk wants to know whether a clinic is affected, and a manager wants to know whether the service is meeting its target. One dashboard for everyone usually serves nobody well. A few simple ones do better.

### Averages hide bursts

Most tools store values averaged over an interval, such as five minutes. An average can hide short bursts. A link that carries 100 percent for 20 seconds and nothing for the rest of the five minutes reports 7 percent, yet users saw dropped packets during the burst. For links where short bursts matter, look at the peak value as well as the average, and at the discard counters, which reveal drops the average conceals. Shorter polling intervals reveal more bursts, but cost more storage and load on the devices, so use them only on the few links that need them.

### Retention: how long to keep data

Detailed data takes storage. Most systems keep full-resolution values for days or weeks and averaged, lower-resolution values for a year or more. This control keeps the cost down while still preserving trends. Decide how long you need history before the first measurement is collected, since a baseline cannot be built from data that was thrown away. A common pattern is five-minute values for a month, hourly averages for a year, and daily peaks for several years, which keeps the disk use small while leaving enough to plot a long trend.

### In practice

A graph shows a branch WAN link outbound at 70 percent at 02:00. The baseline for that hour is 5 percent, because backups run only after midnight on Sundays, and today is Wednesday. So 70 percent at 02:00 is abnormal even though it is below the 85 percent threshold. The flow data shows a single host sending to an address on the internet, which turns out to be a misconfigured sync job. Only the baseline made it visible.

To set up a baseline, pick a link, export its 95th percentile or average values by hour and weekday for the last month, and write the typical range next to each. Many tools can chart "same hour last week" on the same graph, which is a quick baseline.

### Common mistakes

- Dashboards crowded with dozens of graphs that nobody can read.
- Looking only at averages. A five-minute average can hide short bursts that still drop packets.
- Not keeping history, so there is nothing to compare with.
- Building dashboards for engineers only, with nothing a service desk or manager can read.
- Leaving out units and time ranges.

### Key ideas

- A value means little without a baseline of what is normal for that link at that time.
- A baseline reflects the daily and weekly rhythm of the business.
- Trends over weeks and months show slow growth that no alert catches.
- A good dashboard has layers from an overview down to an interface, and uses the right chart for each job.
- Averages can hide bursts, and retention decides whether history is available later.

### Key terms

- **Dashboard**: a screen that summarises the state of the network.
- **Baseline**: the normal range of a measurement over time.
- **Trend**: the direction a measurement is moving over a long period.
- **Top talkers**: the hosts or flows using the most bandwidth.
- **Retention**: how long data is kept, and at what level of detail.

## Lesson 5: Monitoring tools compared

You now know what to measure, how SNMP collects it and how to alert. The next question is practical: which tool do you run? Dozens exist, and none is best for every network. The right choice depends on the size of the network, the skills of the team and the budget, and on what the team already operates. This lesson describes the families of tools, what each does well, and the questions to ask before choosing. By the end you should be able to recommend a tool for a given organization and justify it.

### What every tool must do

Whatever the product, a monitoring system performs the same jobs. It **discovers** devices, which means finding them and their interfaces so you do not type each one in by hand. It collects data by polling, receiving traps, reading syslog and processing flows. It stores the data, ideally in a **time-series database** built for values recorded over time. It evaluates rules and sends alerts, and it draws graphs and dashboards. Tools differ in how many of these they do themselves and how many you assemble from separate parts.

### All-in-one open-source tools

Several open-source tools bundle most of the jobs. Zabbix includes polling, SNMP, traps, templates for common devices, alerting and dashboards in one package, and suits teams that want a single system for servers and network. Nagios, and its fork Icinga, is built around checks that return a status of OK, warning or critical, and has a very large library of plugins. It is strong at "is this service up?" and needs more work for graphs. LibreNMS is built specifically for SNMP network devices. It discovers devices automatically and graphs their interfaces with little setup, which makes it a quick start for a network team.

### The Prometheus and Grafana approach

Prometheus takes a different shape. It is a time-series database that pulls metrics from small programs called **exporters**, evaluates alert rules, and sends the alerts on to Alertmanager. Grafana draws the dashboards. A network device is reached through the `snmp_exporter`, which translates SNMP into the format Prometheus reads. This is a strong choice where the organization already runs Prometheus for servers, because network and servers then share one place for alerts and dashboards. It takes more assembly and more skill to maintain than an all-in-one tool.

### Commercial platforms

Products such as PRTG, SolarWinds and Datadog charge a licence or subscription. They offer automatic discovery, network maps, support contracts and often a cloud-hosted option, which reduces the work of running the system yourself. The cost is the fee, and sometimes a dependence on a vendor. For a small team with little time to run a tool, paying can be sensible. Read the licensing model carefully before you buy, because many products charge by the number of monitored devices, sensors or interfaces, and a bill that looked small for twelve switches can grow quickly when you add every port and every cloud resource. Ask what is included, what the support covers and how you would export your data if you ever left.

### Cloud networks need their own sources

Cloud providers measure their own networks. Amazon CloudWatch and Azure Monitor collect metrics, and flow logs record traffic between cloud resources. A tool that sees only the physical network misses half of a hybrid environment. A good setup brings these cloud sources into the same alerting and dashboards, so an engineer sees one view of the application's path from the clinic through the WAN and into the cloud network. Without that, a slow application can bounce between the cloud team and the network team because each can only see its half.

### How to choose

Ask questions in this order. How many devices and interfaces must be monitored? Does the tool support SNMPv3, flow data and syslog? Can it send alerts to the on-call tool the team uses? Who will maintain it, patch it and keep its data healthy, and does that person exist? What does it cost, counting the time to run it and not just the licence? A free tool with nobody to look after it often costs more than a paid one.

Pilot with a small part of the network before committing. Discover a few devices, build one dashboard and one alert, and see whether the team likes using it.

### Where to run it

Monitoring must outlive what it monitors. If the monitoring server shares the hardware and network of the systems it watches, one failure silences both. Place it where a failure of the monitored network will not take it down, and consider a small second copy or an external check that watches the monitoring system itself, a so-called dead man's switch: the monitoring system sends a regular "I am alive" signal to an outside service, and the outside service raises the alarm when the signal stops. Protect it too: default admin passwords and unpatched software make the monitoring server a rich target, because it holds credentials for every device.

### In practice

A 30-person company with 12 switches and two firewalls picks LibreNMS. It discovers the devices by SNMPv3, graphs the interfaces without hand-built templates and emails alerts. One person looks after it for an hour a month. A larger company already running Prometheus for servers adds the `snmp_exporter`, writes its alert rules next to the server rules and reuses Grafana and Alertmanager, so servers and network appear in one place.

When you evaluate a tool, test the three things that matter most to you: how it discovers your actual devices, how it alerts your actual on-call process, and how long it takes to add a new device. Marketing pages cannot tell you that.

### Common mistakes

- Choosing a tool by feature list and ignoring who will maintain it.
- Running monitoring on the same network and hardware it watches, so one failure removes both.
- Leaving the tool with default admin credentials and unpatched.
- Starting with discovery of everything and no plan, which creates the noise lesson 3 warned about.
- Ignoring cloud networks in a hybrid environment.

### Key ideas

- Every tool discovers, collects, stores, alerts and displays, and tools differ in how much they bundle.
- Zabbix, Nagios and Icinga, and LibreNMS are open-source tools that bundle most jobs, and Prometheus with Grafana is assembled from parts.
- Commercial platforms trade a fee for support and less work to run.
- Cloud providers have their own metrics, and a good setup brings them into the same alerting.
- Choose by size, features, who maintains it and total cost, and run it where a network failure will not silence it.

### Key terms

- **Discovery**: automatically finding devices and their interfaces.
- **Time-series database**: storage designed for values recorded over time.
- **Exporter**: a small program that exposes a system's metrics to a monitoring tool.
- **NMS**: network management system, a tool for monitoring and managing network devices.
- **Alertmanager**: the Prometheus component that groups alerts and sends them to people.

## Lesson 6: Baselining and capacity trending

Lesson 4 introduced baselines and trends. This lesson turns them into numbers you can act on. The question every network owner eventually faces is "when will this link be full, and when must we order more?". A link that runs out of capacity causes slow applications and dropped calls, and an upgrade can take weeks or months to arrive, so the answer has to come well before the problem. By the end of this lesson you should be able to summarise a link's usage with a percentile, work out how fast it is growing, and calculate the date by which you must order an upgrade.

### Why averages mislead

A link's day has a busy period and a quiet one. A daily average of 30 percent can hide a busy hour at 90 percent, and capacity is judged on the busy hour, not on the whole day. Planning on averages is how a link ends up saturated every afternoon while the report says it is a third full. For capacity, look at the busy period, and at the highest sensible value rather than the mean. Users do not experience the average. They experience the afternoon when the appointment system crawls.

### The 95th percentile

The **95th percentile** is the standard way to summarise a busy period without being fooled by a one-off spike. Take all the measurements for a period, often the five-minute samples over a month, and sort them from lowest to highest. Discard the top 5 percent, and read the highest value that remains. That number says "95 percent of the time the link was at or below this". It ignores brief spikes, such as a one-off large download, while still reflecting regular busy periods. Many transit providers bill by this method, and it is a common planning figure.

Keep the maximum too. The 95th percentile can hide a short burst, such as a few seconds that overflows a queue and drops packets. Track both the percentile and the peak, and use interface discards and queue drops to confirm whether bursts actually hurt users.

### Measuring growth

With a monthly 95th percentile you can measure how fast demand grows. If the value was 40 percent last month and 46 percent this month, growth is about 6 percentage points a month. Calculate the same figure for several months and look at how steady it is. A seasonal business, such as one that is busy before a holiday, needs a year of history before any rate is trusted, since one quiet month can make growth look slower than it is.

A sudden jump is different. A new site coming online, a cloud migration or a nightly backup job moves usage in a step, which is a change, not organic growth. Mark such changes on the graph and do not fit a growth line through them. Fit it to the period after the step.

### Headroom and lead time

A link should never be planned to run at 100 percent. Choose a planning limit below the physical limit, often 70 to 80 percent of the busy period, so there is **headroom** for bursts, for growth between planning cycles and for failover. Then add the **lead time**: how long it takes to get more capacity once you order it. A circuit from a telecommunications provider can take weeks or months. The date you must order is the date you expect to reach the planning limit, minus the lead time.

### Plan for failure

Redundant links add a trap. Two links that each run at 60 percent look comfortable, but if one fails, the other must carry both loads, which would be 120 percent. For a redundant pair, size each link to carry the total, so check capacity against the case where one is down. Add the two links' busy-period figures together and compare the sum with one link's planning limit. If the sum is over the limit, the redundancy is real on paper only: when one link fails, the other will be saturated at the moment you can least afford it, and users will see the same slow, dropping network they would have had with no backup at all. Fix this on a calm day, with an upgrade, instead of discovering it during an outage.

### More than bandwidth

Bandwidth is only one resource that runs out. Trend the number of sessions in a firewall, the use of the NAT table, the share of a DHCP address pool in use, the wireless clients on each access point, and the CPU and memory of devices, in exactly the same way. A DHCP pool that fills up stops new devices from joining as surely as a full link stops traffic, and often it fills up first. The method is unchanged: pick a measure, record its busy-period value over time, set a planning limit, and compute when you will reach it. A `/24` guest wireless pool with 254 addresses that reaches 220 leases at its busiest and grows by ten a month has about three months left, which is a task for the planning calendar and not a surprise for the service desk.

### In practice

A Brightwater branch WAN link is 100 Mbps. Its 95th percentile outbound usage over the last four months was 42, 47, 51 and 56 Mbps, so it grows by about 5 Mbps a month. The team's planning limit is 70 Mbps, and a circuit upgrade takes about 10 weeks to deliver.

- Room left before the limit: 70 - 56 = 14 Mbps.
- Time to reach it: 14 / 5, about 3 months.
- Order the upgrade at least 10 weeks (about 2.5 months) before that date, so the order goes in within a few weeks.

Monitoring tools can draw the same projection. In Prometheus, `predict_linear` fits a straight line to recent samples and extends it:

```yaml
- alert: WanLinkFillingUp
  expr: predict_linear(wan_p95_outbound_mbps[30d], 90 * 86400) > 70
  for: 1d
  labels:
    severity: ticket
  annotations:
    summary: "WAN link forecast to pass 70 Mbps within 90 days"
```

`predict_linear(v, t)` predicts the value `t` seconds from now using linear regression over the range of samples `v`, so `90 * 86400` asks about 90 days ahead, since 86400 is the number of seconds in a day. Here `wan_p95_outbound_mbps` is a recording rule you define that stores a daily 95th percentile of outbound usage in Mbps. Because the alert creates a ticket and does not page anyone, an engineer plans the upgrade during working hours. A straight line is only an estimate, so check the result against known projects such as a new office opening.

### Common mistakes

- Planning on averages, then finding the link saturated every afternoon.
- Forecasting from too little history, or from a period that includes a one-off change.
- Ignoring failover: the link looks fine until its partner fails.
- Starting an upgrade when the alert fires, with no allowance for delivery time.
- Looking only at bandwidth and missing the firewall session table or DHCP pool that fills first.

### Key ideas

- Judge capacity on the busy period, not the daily average.
- The 95th percentile summarises a busy period while ignoring brief spikes, and the maximum shows bursts the percentile hides.
- Growth is the month-on-month change of that figure, and steps from known changes are not growth.
- Plan to a limit below the physical maximum and order the upgrade early enough to cover the lead time.
- For redundant links, check capacity with one link down, and trend other resources such as sessions and address pools.

### Key terms

- **95th percentile**: the value that 95 percent of samples in a period are at or below.
- **Headroom**: unused capacity kept in reserve below the physical limit.
- **Lead time**: how long it takes to get more capacity once it is ordered.
- **Capacity planning**: forecasting demand so resources are added before they run out.
- **Planning limit**: the usage level at which more capacity must already be in place.
