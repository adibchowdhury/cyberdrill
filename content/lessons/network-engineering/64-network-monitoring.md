# Module 64: Network Monitoring

Monitoring means measuring the network all the time, so engineers learn about a problem before users report it. This module covers what to measure, how SNMP collects it, how to set thresholds that raise useful alerts, how dashboards and baselines show what normal looks like, and how the common tools compare. Addresses, names and credentials are invented examples from documentation ranges; never reuse example passwords.

## Lesson 1: What to monitor

A network has thousands of numbers you could collect. Good monitoring picks the ones that tell you whether users can do their work.

### Key ideas
- **Availability.** Is the device or service reachable? Checks use ICMP ping, a TCP connection to a port, or a full test such as an HTTP request or a DNS query.
- **Performance.** Interface utilization, latency, jitter and packet loss show how well traffic is flowing, not just whether it flows.
- **Errors and discards.** Interface input errors, CRC errors and output discards often appear before a cable, optic or duplex problem becomes an outage.
- **Device health.** CPU, memory, temperature, fans and power supplies. A switch with a failed power supply is still up, but one failure from down.
- **Events.** Syslog messages record state changes such as a link going down, a routing neighbour dropping or a login failure. Syslog severity runs from 0 (emergency) to 7 (debug).
- **Flows.** NetFlow, sFlow or IPFIX records who talked to whom and how much, which answers "what is filling this link?".
- **Start from the service.** Decide what the business needs, such as "staff can reach the ERP system", then monitor the devices and links on that path.

### In practice
For a branch office, a small monitoring set is: ping the branch router, check the state and utilization of the WAN interface, watch its error counters, test that DNS answers from inside the branch, and collect the router's syslog. Six checks cover reachability, load, link health, a key service and events.

### Common mistakes
- Monitoring only whether devices answer ping. A device can respond to ping while its uplink is saturated.
- Collecting everything and looking at nothing. Every metric should have a purpose.
- Leaving out the monitoring system itself. If it fails silently, you have no monitoring.
- Monitoring from one place only, so a failure between that place and the target looks like a failure of the target.

### Key terms
- **Availability**: whether a device or service can be reached and works.
- **Utilization**: the share of a link's capacity in use.
- **Syslog**: a standard for sending log messages from devices to a collector.
- **Flow data**: summaries of conversations between hosts, such as NetFlow.

## Lesson 2: SNMP polling and traps

SNMP (Simple Network Management Protocol) is the long-standing standard for reading values from network devices and receiving their alarms.

### Key ideas
- **Manager and agent.** The monitoring server is the manager. Software on each switch, router or firewall is the agent and holds the values.
- **MIB and OID.** A MIB (Management Information Base) describes the values a device offers. Each value has an object identifier (OID), a dotted number such as `1.3.6.1.2.1.1.3.0` for `sysUpTime`.
- **Polling.** The manager sends a Get request on UDP port 161 at a regular interval, commonly one to five minutes, and the agent replies with the value.
- **Traps and informs.** An agent can send an unrequested message to the manager on UDP port 162 when something happens, such as a link going down. A trap is not acknowledged; an inform is, and is resent if lost. Polling finds slow changes and missing devices, traps give speed. Use both.
- **Counters.** Interface traffic is a counter that only goes up. To get a rate, poll twice and divide the difference by the time between polls. Use the 64-bit counters (`ifHCInOctets`, `ifHCOutOctets`) on fast links, because a 32-bit counter wraps after about 34 seconds at 1 Gbps.
- **Versions.** SNMPv1 and v2c send a community string in clear text and offer no encryption. SNMPv3 adds users, authentication and optional encryption. Use v3 with `authPriv` (authentication and encryption).

### In practice
Create an SNMPv3 user on a Cisco IOS device and send traps to a collector at 192.0.2.50:

```text
snmp-server group MONGRP v3 priv read MONVIEW
snmp-server view MONVIEW iso included
snmp-server user monitor MONGRP v3 auth sha <auth-password> priv aes 128 <priv-password>
snmp-server host 192.0.2.50 version 3 priv monitor
snmp-server enable traps snmp linkdown linkup
```

Then test from a Linux monitoring server with the Net-SNMP tools:

```bash
snmpget -v3 -l authPriv -u monitor -a SHA -A '<auth-password>' \
  -x AES -X '<priv-password>' 192.0.2.1 1.3.6.1.2.1.1.3.0
```

A reply with the uptime proves the credentials, the view and the network path all work. Also restrict which hosts may query the device with an access list, because a monitoring account is still a way into the device.

### Common mistakes
- Leaving the default community strings `public` and `private`, or using SNMP v2c across untrusted networks.
- Granting write access (`rw`) when monitoring only needs read.
- Polling too often on many devices, which loads both the devices and the server.
- Reading a counter as a rate without using the time between polls, or ignoring a counter reset after a reboot.

### Key terms
- **SNMP**: a protocol for reading device values and receiving alarms.
- **MIB / OID**: the description of available values, and the number that names one.
- **Trap / inform**: an unrequested notification from a device; an inform is acknowledged.
- **Community string**: the shared text password in SNMP v1 and v2c.

## Lesson 3: Thresholds and alerting

A threshold turns a measurement into a decision: this value is normal, this one needs someone to act.

### Key ideas
- **Static thresholds.** A fixed limit, such as WAN utilization above 85 percent, or interface errors above zero and rising.
- **Duration.** Alert only when the condition lasts, such as for five minutes or three failed checks in a row. This removes false alarms from a brief spike.
- **Hysteresis.** Raise the alert at 85 percent but clear it only below 75 percent, so a value hovering around the limit does not flap between alert and recovery.
- **Severity.** Separate "wake someone up now" (the only internet link is down) from "look tomorrow" (a redundant power supply failed). Pages are for what needs action now.
- **Dependencies.** If a core switch is down, do not also alert on the 40 devices behind it. Suppress downstream alerts so the one real cause stands out.
- **Alert fatigue.** If most alerts are ignored, the important one will be too. Review noisy alerts and fix or remove them.
- **Actionable messages.** An alert should say what is wrong, where, how bad, and ideally link to a runbook.

### In practice
In Prometheus, with traffic collected by the `snmp_exporter`, an alert for a saturated WAN link looks like this:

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

`ifHighSpeed` is reported in megabits per second, so the division by 1e6 turns it into bits per second to match the bits from `rate(...) * 8`. The `for: 10m` line is the duration rule: a one-minute backup job does not page anyone.

### Common mistakes
- Alerting on every spike, then training the team to ignore alerts.
- One threshold for every device regardless of its role or link speed.
- No dependency awareness, so one failure produces hundreds of alerts.
- Alerts that arrive only by email to a mailbox nobody watches out of hours.

### Key terms
- **Threshold**: a limit that turns a value into an alert.
- **Hysteresis**: using different limits to raise and to clear an alert, to prevent flapping.
- **Alert fatigue**: ignoring alerts because too many are unimportant.
- **Runbook**: written steps for responding to a particular alert.

## Lesson 4: Dashboards and baselines

A dashboard shows the state of the network at a glance. A baseline tells you whether what you see is normal.

### Key ideas
- **Baseline.** A record of typical values over time, such as WAN utilization by hour of day and day of week. Without it, "60 percent" means nothing.
- **Trends.** A graph over weeks shows slow growth, such as a link gaining a few percent a month, long before it becomes an alert. Trends feed capacity planning.
- **Dashboard layers.** An overview shows green, amber and red for sites and services. A click goes to a site, then a device, then an interface graph.
- **Choose the right graph.** Line charts for rates over time, status tiles for up or down, and tables for top talkers. Show units and time ranges clearly.
- **Retention.** Keep detailed data for days or weeks and averaged data for a year or more, to control storage while keeping trends.
- **Compare with changes.** Mark maintenance windows and changes on graphs, so a step in the line has an explanation.

### In practice
A graph shows a branch WAN link outbound at 70 percent at 02:00. The baseline for that hour is 5 percent, because backups run only after midnight on Sundays. Today is Wednesday, so 70 percent at 02:00 is abnormal even though it is below any static threshold. The flow data shows a single host sending to an address on the internet, which turns out to be a misconfigured sync job. Only the baseline made that visible.

### Common mistakes
- Dashboards crowded with dozens of graphs that nobody can read.
- Looking only at averages. A five-minute average can hide short bursts that still drop packets.
- Not keeping history, so there is nothing to compare with.
- Building dashboards for engineers only, with nothing a service desk or manager can read.

### Key terms
- **Baseline**: the normal range of a measurement over time.
- **Trend**: the direction a measurement is moving over a long period.
- **Top talkers**: the hosts or flows using the most bandwidth.
- **Retention**: how long data is kept, and at what level of detail.

## Lesson 5: Monitoring tools compared

No single tool is best. The choice depends on the size of the network, the skills of the team and the budget.

### Key ideas
- **Zabbix.** Open-source, with polling, SNMP, traps, templates, alerting and dashboards in one package.
- **Nagios and its forks (Icinga).** Open-source, centred on checks that return OK, warning or critical, with a large plugin library.
- **LibreNMS.** Open-source, built for SNMP network devices, with automatic discovery and device graphs.
- **Prometheus with Grafana.** Prometheus stores time-series metrics and evaluates alert rules. Grafana draws the dashboards. Network devices are reached through the `snmp_exporter`. Strong where the team already runs it for servers.
- **Commercial platforms.** Products such as PRTG, SolarWinds and Datadog offer discovery, maps, support and cloud-hosted options for a licence fee.
- **Selection questions.** How many devices and interfaces? Does it support SNMPv3, flows and syslog? Can it alert to the on-call tool? Who maintains it? What does it cost including the time to run it?
- **Cloud networks.** Cloud providers have their own metrics and flow logs (such as Amazon CloudWatch and Azure Monitor); a good setup brings these into the same alerting.

### In practice
A 30-person company with 12 switches and two firewalls picks LibreNMS: it discovers the devices by SNMPv3, graphs interfaces without hand-built templates and emails alerts. A larger company already running Prometheus for servers adds the `snmp_exporter` and reuses Grafana and Alertmanager, so servers and network appear in one place.

### Common mistakes
- Choosing a tool by feature list and ignoring who will maintain it.
- Running monitoring on the same network and hardware it watches, so one failure removes both.
- Leaving the tool with default admin credentials and unpatched.
- Starting with discovery of everything and no plan, which creates the noise lesson 3 warned about.

### Key terms
- **Discovery**: automatically finding devices and their interfaces.
- **Time-series database**: storage designed for values recorded over time.
- **Exporter**: a small program that exposes a system's metrics to a monitoring tool.
- **NMS**: network management system, a tool for monitoring and managing network devices.

## Lesson 6: Baselining and capacity trending

Lesson 4 introduced baselines and trends. This lesson turns them into numbers you can act on: how to summarise a link's usage, how fast it is growing, and when it will run out of room.

### Key ideas
- **Peaks matter more than averages.** A daily average of 30 percent can hide a busy hour at 90 percent. Capacity is judged on the busy period, not the whole day.
- **95th percentile.** Sort the measurements for a period (often five-minute samples over a month), discard the top 5 percent and read the highest value left. It ignores brief spikes while still reflecting regular busy periods. Many providers bill transit by this method, and it is a common planning figure.
- **Keep the maximum too.** The 95th percentile can hide a short burst that drops packets. Track both the percentile and the peak, and use interface discards and queue drops to confirm whether bursts hurt.
- **Growth rate.** Compare the same measure month over month. If the monthly 95th percentile rose from 40 to 46 percent, growth is about 6 percentage points a month. Seasonal businesses need a year of history before any rate is trusted.
- **Headroom and lead time.** Set a planning limit below the physical limit, often 70 to 80 percent of the busy period, to leave room for failover and growth. Then subtract the lead time for an upgrade (circuit orders can take weeks or months) to find the date you must start.
- **Plan for failure.** On a redundant pair, each link must be able to carry both links' traffic. Two links at 60 percent each are already over the limit if either one fails.
- **Resources besides bandwidth.** Trend firewall sessions, NAT table use, DHCP lease pools, wireless clients per access point and device CPU and memory in the same way.
- **Explain the steps.** A sudden jump is a change (a new site, a cloud migration, a backup job), not organic growth. Mark changes on the graph and do not fit a growth line through them.

### In practice
A branch WAN link is 100 Mbps. Its 95th percentile outbound usage over the last four months was 42, 47, 51 and 56 Mbps, so it grows by about 5 Mbps a month. The team's planning limit is 70 Mbps, and a circuit upgrade takes about 10 weeks to deliver.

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

Here `wan_p95_outbound_mbps` is a recording rule that stores a daily 95th percentile of outbound usage in Mbps, and 86400 is the number of seconds in a day. Because it fires a ticket and not a page, someone plans the upgrade during working hours. A straight line is only an estimate, so check the result against known projects such as a new office opening.

### Common mistakes
- Planning on averages, then finding the link saturated every afternoon.
- Forecasting from too little history, or from a period that includes a one-off change.
- Ignoring failover: the link looks fine until its partner fails.
- Starting an upgrade when the alert fires, with no allowance for delivery time.
- Looking only at bandwidth and missing the firewall session table or DHCP pool that fills first.

### Key terms
- **95th percentile**: the value that 95 percent of samples in a period are at or below.
- **Headroom**: unused capacity kept in reserve below the physical limit.
- **Lead time**: how long it takes to get more capacity once it is ordered.
- **Capacity planning**: forecasting demand so resources are added before they run out.
