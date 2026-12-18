# Module 65: Network Observability and Streaming Telemetry

## Lesson 1: SNMP limits and model-driven telemetry with gNMI and YANG

Traditional monitoring asks devices questions on a timer. Streaming telemetry lets devices send structured data on their own, faster and with less load.

### Key ideas
- **SNMP polling.** A monitoring server asks each device for counters every few minutes. It works almost everywhere, but it is a pull model.
- **Limits of SNMP.** Polling at short intervals is heavy on the device CPU. Data is flat OID values with vendor-specific meaning. Fast events between polls are missed. SNMPv1 and v2c send community strings in clear text, so v3 should be used.
- **Streaming telemetry.** The device pushes data to a collector, either at a fixed interval or whenever a value changes. Intervals of seconds or less are practical.
- **YANG models.** YANG is a language that describes the structure of configuration and operational data. A path such as an interface's counters has the same meaning in a model, whatever the vendor's own naming.
- **gNMI.** The gRPC Network Management Interface is a protocol for reading data (Get), changing it (Set) and streaming it (Subscribe), using YANG paths, over an encrypted gRPC connection.
- **Subscription modes.** A subscription can be sampled (every N seconds), on change, or a one-off.
- **Dial-in and dial-out.** In dial-in the collector connects to the device. In dial-out the device connects to the collector. Support varies by vendor and platform.
- **A pipeline is needed.** A collector receives the stream and writes it to a time series database that dashboards read.

### In practice
The open-source gnmic client can subscribe to interface counters. This example uses a lab address:

```bash
gnmic -a 192.0.2.10:57400 -u lab -p 'labpassword' --insecure \
  subscribe --path "/interfaces/interface/state/counters" \
  --stream-mode sample --sample-interval 10s
```

`--insecure` is for a lab only. In production use TLS with certificates. Supported paths and encodings depend on the platform and software version, so confirm them in the vendor's documentation.

### Common mistakes
- Replacing SNMP everywhere at once. Keep SNMP for older devices and move gradually.
- Subscribing to too many paths at a very short interval, overloading the device or the collector.
- Assuming every vendor implements the same YANG paths. Many support both standard and vendor-specific models.
- Running telemetry without TLS or without access control.

### Key terms
- **Streaming telemetry**: devices pushing data to a collector.
- **YANG**: a data modelling language for network data.
- **gNMI**: a gRPC protocol to get, set and subscribe to YANG-modelled data.
- **Subscription**: a request to stream chosen paths.

## Lesson 2: Flow analysis at scale with NetFlow, IPFIX and sFlow

Counters tell you how much traffic crossed a link. Flow records tell you who was talking to whom.

### Key ideas
- **A flow.** A flow is a set of packets sharing key fields: source and destination address, ports, protocol and often the input interface. A flow record summarises it with bytes, packets and start and end times.
- **NetFlow and IPFIX.** NetFlow originated at Cisco. IPFIX is the IETF standard based on NetFlow version 9. Both have the router or switch export flow records to a collector.
- **sFlow.** sFlow samples one packet in every N, plus interface counters, and exports them. It is common on switches and gives a statistical picture rather than every flow.
- **Sampling.** On fast links, tracking every flow is expensive, so devices sample. A sampling rate of 1 in 1,000 gives accurate totals for large flows but can miss small ones.
- **Flow timeouts.** Long flows are exported periodically, so a flow record can describe part of a conversation.
- **Collectors at scale.** Large networks need collectors that store, aggregate and query billions of records. Aggregating by interval, interface or application keeps storage affordable.
- **What flows answer.** Top talkers, which applications use a link, whether traffic is unexpected, capacity planning, and evidence during a security investigation.
- **Limits.** Flow records carry metadata, not payload, so they show who connected, not what was said.

### In practice
A Cisco IOS style configuration, using a documentation address for the collector, looks like this in outline:

```text
flow exporter EXPORT1
 destination 192.0.2.50
 transport udp 2055
flow monitor MON1
 exporter EXPORT1
 record netflow ipv4 original-input
interface GigabitEthernet0/1
 ip flow monitor MON1 input
```

Exact syntax varies by platform and software version, so check the documentation for your device. On the collector, start with a top-talkers view for a busy link and see whether the names are the ones you expect.

### Common mistakes
- Forgetting to export in both directions, or on every relevant interface, so half of the traffic is missing.
- Trusting small-flow numbers from heavily sampled data.
- Exporting to a collector that cannot keep up and silently drops records.
- Keeping detailed records forever without a retention plan.

### Key terms
- **Flow**: a set of packets sharing the same key fields.
- **IPFIX**: the standard flow export protocol.
- **sFlow**: sampled packet and counter export.
- **Sampling rate**: how many packets are skipped between samples.

## Lesson 3: Synthetic monitoring and SLAs

Passive data shows what real users did. Synthetic monitoring runs scripted tests on a schedule, so you find problems when nobody is using the service.

### Key ideas
- **Synthetic tests.** Probes run on a timer from chosen locations. They may ping, resolve DNS, open a TCP connection, load a web page or run a login transaction.
- **Why use them.** They find outages at night, measure a path before users are on it, and provide the same measurement every time for comparison.
- **Probe locations.** Test from where users are, such as a branch, a cloud region and the internet. A test inside the data centre says little about a remote user's experience.
- **Metrics.** Common measures are availability, latency, packet loss, jitter, DNS resolution time and page or transaction time.
- **SLIs, SLOs and SLAs.** A service level indicator (SLI) is a measurement. A service level objective (SLO) is the internal target. A service level agreement (SLA) is a commitment to a customer, often with penalties.
- **Availability maths.** 99.9 percent availability allows about 43 minutes of downtime in a 30 day month. 99.99 percent allows about 4 minutes.
- **Measure what you promise.** Define clearly what counts as up, how it is measured and what is excluded, such as planned maintenance.
- **Probe fairness.** Synthetic traffic should be light and identified, so it does not cause load or trigger security alerts.

### In practice
A simple scheduled check from a lab host measures loss and latency to a target:

```bash
ping -c 20 192.0.2.80
curl -o /dev/null -s -w "dns=%{time_namelookup}s connect=%{time_connect}s total=%{time_total}s\n" https://www.example.com/
```

Commercial and open-source tools run such tests from many places and chart the results. Compare synthetic results with real user reports, so you know whether the tests represent real experience.

### Common mistakes
- Testing only from inside the network and missing outages that users see.
- Promising an SLA that the monitoring cannot measure.
- Treating one failed probe as an outage. Require several failures in a row before alerting.
- Forgetting to monitor the monitoring system itself.

### Key terms
- **Synthetic monitoring**: scheduled, scripted tests of a service.
- **SLI**: a measured indicator, such as latency.
- **SLO**: an internal reliability target.
- **SLA**: a contractual service commitment.

## Lesson 4: Logs to SIEM and correlation

Devices produce logs about logins, configuration changes, link flaps and denied traffic. A SIEM brings them together so events from many devices can be connected.

### Key ideas
- **Syslog.** Network devices commonly send logs using syslog, which carries a facility, a severity from 0 (emergency) to 7 (debug), a timestamp and a message.
- **Reliable transport.** Classic syslog uses UDP, so messages can be lost. TCP or TLS transport is better where the device supports it.
- **Centralise.** Local logs on a device can be lost in a reboot or wiped by an attacker. Sending them to a central system preserves evidence.
- **Time must agree.** Correlation depends on accurate timestamps, so every device needs NTP and a consistent time zone, preferably UTC.
- **Parsing and normalising.** Different vendors write different messages. A SIEM parses them into common fields such as source, user, action and result.
- **Correlation.** A rule links events, for example a failed login series on a switch followed by a successful login and a configuration change from the same address.
- **Enrichment.** Adding context, such as the device's role, the owner of an IP address or a known bad address list, makes alerts easier to judge.
- **Retention.** Keep logs long enough for investigations and for any rules your organisation must follow.

### In practice
On a Linux collector running rsyslog, a rule to receive logs over TCP and write them per device can look like this:

```text
module(load="imtcp")
input(type="imtcp" port="514")
template(name="PerHost" type="string" string="/var/log/network/%HOSTNAME%.log")
*.* action(type="omfile" dynaFile="PerHost")
```

Restrict which sources may send to the collector with a firewall rule. Then search for an event, for example every configuration change in the last day, and check that each device's timestamp matches reality.

### Common mistakes
- Collecting logs but never writing rules or reviewing results.
- Devices with wrong clocks, so events cannot be ordered.
- Logging at debug level everywhere and filling the SIEM with noise and cost.
- Letting anyone on the network send data to the collector.

### Key terms
- **Syslog**: the standard log message protocol for network devices.
- **SIEM**: a system that collects, correlates and alerts on log data.
- **Correlation**: linking related events across sources.
- **Normalisation**: converting different log formats into common fields.

## Lesson 5: Alert design and on-call fatigue

Monitoring is only useful if the right person is told about the right problem in time. Too many alerts teach people to ignore them.

### Key ideas
- **Alert on symptoms.** Page when users are affected or about to be, such as a site down or a link saturated. Causes such as a single high CPU reading belong on dashboards.
- **Every page needs an action.** If the person on call cannot do anything, it should not be a page.
- **Severity levels.** Separate pages for urgent issues, tickets for work during business hours and logs for information.
- **Thresholds and duration.** Require a condition to hold for several minutes to avoid alerts from brief spikes. Use a different threshold for each kind of link.
- **Deduplicate and group.** One failed uplink can trigger hundreds of alerts for the devices behind it. Dependency awareness and grouping turn them into one incident.
- **Alert fatigue.** A flood of low-value alerts causes people to miss real ones, and wears out the team.
- **Runbooks.** Each alert should link to what it means, how to check it and what to do first.
- **Review regularly.** Count alerts per week, which ones were acted on and which were ignored. Delete or tune the noisy ones.
- **On-call practice.** Fair rotations, clear escalation paths and handover notes keep the service safe and the team healthy.

### In practice
An example alert rule in a Prometheus style language fires when an interface error rate stays high for ten minutes:

```text
- alert: InterfaceErrorsHigh
  expr: rate(ifInErrors[5m]) > 10
  for: 10m
  labels:
    severity: ticket
  annotations:
    summary: "Input errors on {{ $labels.instance }} {{ $labels.interface }}"
    runbook: "https://wiki.example.com/runbooks/interface-errors"
```

The metric name and thresholds depend on your exporter and links. After a month, review which alerts led to action and adjust the rest.

### Common mistakes
- Paging for conditions that fix themselves.
- Alerts with no owner or no runbook.
- Never removing old alerts for decommissioned devices.
- Setting one threshold for every link regardless of its normal level.

### Key terms
- **Alert fatigue**: ignoring alerts because there are too many.
- **Runbook**: written steps for handling an alert.
- **Escalation**: passing an unresolved alert to the next person.
- **Deduplication**: merging repeated alerts into one.
