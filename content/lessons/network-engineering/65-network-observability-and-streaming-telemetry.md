# Module 65: Network Observability and Streaming Telemetry

Module 64 covered the basics of watching a network. This module goes further: how modern devices send their data on their own instead of waiting to be asked, how to find out who is talking to whom, how to test a service before users complain, how to gather logs so events from many devices can be connected, and how to turn all of it into alerts that people trust instead of ignore. The lessons follow one example network, a regional insurance company called Brightwell, with a core router, an internet edge, two branch offices and a monitoring server. All addresses are documentation examples, and all names are invented. Commands and options differ between vendors and software versions, so check your platform's documentation before using them on a real device.

## Lesson 1: SNMP limits and model-driven telemetry with gNMI and YANG

Brightwell's monitoring server asks its core router for interface counters every five minutes. On Tuesday, a backup job saturates the internet link for ninety seconds, users complain, and the graph shows nothing unusual, because the burst began and ended between two questions. This lesson explains why the question-and-answer approach misses things, and how streaming telemetry fixes that. By the end you should be able to explain the difference between polling and streaming, say what YANG and gNMI are, and subscribe to a device's data from a lab.

### The problem with asking on a timer

The oldest and most widespread way to monitor a device is **SNMP** (Simple Network Management Protocol). A monitoring server sends a request to a device asking for the current value of an item, such as the number of bytes that have crossed an interface, and the device replies. Each item has an identifier called an **OID** (object identifier), a long dotted number. The server repeats this for every item, on every device, on a timer. Because the server starts each conversation, this is called **polling**.

Polling works nearly everywhere, which is why it remains common, but it has real limits. Each question costs the device some CPU time, so asking for thousands of values every few seconds can slow down the router. To keep the load low, most teams poll every one to five minutes, and anything that rises and falls between two polls is invisible, as with Brightwell's ninety-second burst. The values themselves are bare numbers, and what a given OID means depends on the vendor's documentation. Finally, SNMP versions 1 and 2c send a **community string**, which works like a password, in clear text across the network. Version 3 adds authentication and encryption and is the one to use where you can.

### Streaming instead of polling

**Streaming telemetry** reverses the arrangement. The monitoring system tells the device once what it wants, and from then on the device pushes the data to a **collector**, a program that receives it. The device can send a value every few seconds, or only when it changes. Since the device does one setup and then streams, short intervals become practical, and Brightwell's burst would appear as a clear spike. The device also does less work for the same data, because it does not parse a new request for every sample.

### YANG: describing the data

For many devices to send data in a form that a program can understand, the data needs a defined shape. **YANG** is a modelling language for exactly this. A YANG model describes the structure of data as a tree of named items, each with a type. For example, the standard OpenConfig models describe an interface as an item that contains a name, a state and a set of counters, such as the number of input and output bytes. A **path** names one place in this tree. The path `/interfaces/interface/state/counters` points at the counters of an interface. Because the path comes from a shared model rather than a vendor's private naming, the same path can mean the same thing on devices from different vendors, if they implement the model. Many devices support both standard models and their own vendor-specific ones, so you check which paths your device offers.

### gNMI: the protocol that carries it

**gNMI** (gRPC Network Management Interface) is a protocol for reading and changing data described by YANG, and for streaming it. It runs over **gRPC**, a framework for efficient connections between programs, and the specification requires the session to be encrypted with TLS. It has four main operations. **Get** reads a value once. **Set** changes configuration. **Capabilities** asks the device which models and encodings it supports. **Subscribe** asks the device to stream chosen paths. A subscription has a mode. In **stream** mode the device keeps sending: either on a timer (**sample** mode, every N seconds), or only when the value changes (**on-change** mode). In **once** mode it sends the data one time and stops. In **poll** mode the collector asks for the next update when it wants one.

Two styles describe who opens the connection. In **dial-in**, the collector connects to the device and subscribes, which is how gNMI works. In **dial-out**, the device connects to the collector on its own, which some platforms provide through their own telemetry configuration. Support differs between vendors and models.

### What receives the stream

A stream of values is not useful by itself. A normal pipeline has three stages: a collector receives the data, a **time series database** stores each value with its timestamp, and dashboards and alerts read from the database. Keep this in mind when you plan: ten-second samples from many interfaces on many devices add up quickly, so choose the paths and intervals you actually need. Brightwell starts with interface counters and error counts on the core router every ten seconds, and leaves memory and routing tables at a slower rate, because those change slowly and a fast stream would only fill the disk. Start small, check that the dashboards are useful, and add paths when someone has a question that needs them.

### In practice

The open-source client gnmic can subscribe to a device from a lab machine. This example uses a documentation address and sample mode:

```bash
gnmic -a 192.0.2.10:57400 -u lab -p 'labpassword' --insecure \
  subscribe --path "/interfaces/interface/state/counters" \
  --stream-mode sample --sample-interval 10s
```

`-a` is the device's address and gNMI port, `-u` and `-p` are the login, `--insecure` makes the client use a connection without TLS, which only some lab devices accept and which is acceptable only in a lab, and `subscribe` starts the subscription. `--path` is the YANG path, `--stream-mode sample` asks for a value on a timer, and `--sample-interval 10s` sets it to ten seconds. The gnmic documentation lists the stream modes as on-change, sample and target-defined, and sample as the default. The output is a series of updates with the path, the value and a timestamp. If the device refuses the path, ask it what it supports with `gnmic -a 192.0.2.10:57400 -u lab -p 'labpassword' --insecure capabilities`. In production, use TLS with certificates and a login with only read access.

### Common mistakes

- Replacing SNMP everywhere at once. Keep it for older devices and move gradually.
- Subscribing to too many paths at a very short interval, which overloads the device or the collector.
- Assuming every vendor supports the same YANG paths.
- Running telemetry without TLS or without access control.

### Key ideas

- SNMP polling asks each device on a timer. It works almost everywhere but misses anything between polls and loads the device.
- Streaming telemetry lets the device push data at short intervals or on change.
- YANG describes data as a tree, and a path names a place in it.
- gNMI carries Get, Set, Capabilities and Subscribe over gRPC.
- A pipeline of collector, time series database and dashboards makes the data useful.

### Key terms

- **SNMP**: a protocol where a server polls devices for values.
- **Streaming telemetry**: devices pushing data to a collector.
- **YANG**: a data modelling language for network data.
- **gNMI**: a gRPC protocol to get, set and subscribe to YANG-modelled data.
- **Subscription**: a request to stream chosen paths.

## Lesson 2: Flow analysis at scale with NetFlow, IPFIX and sFlow

Brightwell's internet link is full again. The interface counters say 940 Mbps on a 1 Gbps link, which proves the link is busy but not why. The manager wants to know whether it is the backup job, a software download or something no one expects. Counters count bytes; they cannot name who sent them. This lesson explains how flow records answer that question, how the three common formats differ, and how sampling keeps the cost down. By the end you should be able to describe what a flow is, choose between the formats, and read a top-talkers report.

### What a flow is

A **flow** is a set of packets that share the same key fields and pass a point in the network within a time period. In IPFIX's formal definition, the shared properties are called flow keys. The usual keys are the source address, destination address, source port, destination port and protocol, and often the interface the packets came in on. All packets from 10.20.5.14 port 51234 to 203.0.113.9 port 443 over TCP are one flow. The device keeps a **flow record** for it: the keys, plus counters such as the number of packets and bytes, and the start and end times. A flow record holds metadata, not payload. It tells you that 10.20.5.14 sent 4 GB to 203.0.113.9 over HTTPS, not what the data was.

### How flows get from a device to you

The device that watches traffic and builds flow records is the **exporter**. It sends them in messages to a **collector**, which stores them and lets you query them. Collectors usually receive over UDP, so the device does not stall if the collector is slow, though some formats support TCP or SCTP as well. The exporter first sends a **template** that describes the layout of the records, and the collector uses it to decode the data that follows. This is how a format can evolve without breaking collectors.

### NetFlow, IPFIX and sFlow

**NetFlow** began at Cisco. Version 5 has a fixed record layout, and version 9 introduced the template idea, which allows the fields to vary. **IPFIX** (IP Flow Information Export) is the IETF standard in RFC 7011, built from NetFlow version 9; its message header carries version number 10. Because it is a standard, many vendors export IPFIX, and collectors from different makers can read it. **sFlow** is a different design. Instead of tracking every flow, an sFlow agent samples packets: on average, one in every N packets is copied, with its first bytes, to the collector, and the agent also sends interface counters at regular intervals. The collector estimates the totals from the samples. sFlow is common on switches because it needs no flow table in the device, and its default collector port is UDP 6343.

| | NetFlow v9 and IPFIX | sFlow |
| --- | --- | --- |
| Method | Tracks flows and exports records | Samples packets and counters |
| Result | Per-flow records | Statistical estimate |
| Strength | Detailed, complete for tracked flows | Light on the device, simple |
| Standard | IPFIX is an IETF standard | Published by sFlow.org |

### Sampling

On a fast link, building a record for every flow would use too much memory and CPU. Devices therefore sample, looking at one packet in N. A rate of 1 in 1,000 gives dependable totals for large flows, since a flow that carries millions of packets will certainly be sampled, but it can miss small flows entirely, such as a single short connection. Sampling gives a good answer to "what fills this link" and a poor answer to "did this one host ever contact that address". For the second question, as with a security investigation, you want unsampled flow records on the relevant links.

### Timeouts

A long conversation does not wait until it is over to be reported. Exporters send a record at an interval for flows that are still going, and send one after a flow has been idle, so a long backup may appear as many records, each describing a slice. This matters most when you compare two reports. If one tool counts records and another adds bytes, a three-hour backup will look like one event in the first and like dozens in the second, and the numbers will not agree even though the data is the same. Check which timeout your devices use, because shorter timeouts give you fresher data at the price of more records. When you add them up, use the start and end times rather than counting records.

### What flows answer, and what they do not

Flow data answers: which hosts use the most bandwidth (top talkers), which applications fill a link, whether traffic goes somewhere unexpected, how much to plan for next year, and, during an incident, which hosts a compromised machine contacted. It cannot show the contents of conversations, and encrypted traffic would hide them anyway. For Brightwell, a top-talkers view of the internet link shows the backup server at 10.20.8.5 sending most of the bytes to a cloud storage address, which is the answer the manager needed. Moving that job to the night makes the problem go away.

### In practice

A Cisco IOS style configuration, in outline, looks like this. The collector address is a documentation address:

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

The `flow exporter` block says where to send records and over which UDP port. The `flow monitor` ties the exporter to a record layout, here a built-in one for IPv4 traffic. The last two lines turn the monitor on for traffic entering interface GigabitEthernet0/1. Repeat the monitor on each interface where you want to see traffic, and on both inputs and outputs if you need both directions. Exact syntax varies by platform and software version. On the collector, begin with a top-talkers view for the busiest link and check that the hosts are the ones you expect.

### Common mistakes

- Exporting in one direction only, or on only some interfaces, so half the traffic is missing.
- Trusting small-flow numbers from heavily sampled data.
- Exporting to a collector that cannot keep up, so records are silently lost.
- Keeping detailed records forever without a retention plan.

### Key ideas

- A flow is a set of packets sharing key fields, and a flow record summarises it with bytes, packets and times.
- Exporters send records to a collector using NetFlow, IPFIX or sFlow.
- IPFIX is the IETF standard, based on NetFlow version 9. sFlow samples packets.
- Sampling saves resources but hides small flows.
- Flows show who talked to whom, never what was said.

### Key terms

- **Flow**: a set of packets sharing the same key fields.
- **Exporter and collector**: the device that sends flow records and the program that receives them.
- **IPFIX**: the standard flow export protocol.
- **sFlow**: sampled packet and counter export.
- **Sampling rate**: the ratio of packets seen to packets sampled.

## Lesson 3: Synthetic monitoring and SLAs

On Wednesday morning, Brightwell's branch office in the north reports that the claims application is down. The data centre team checks the dashboards and finds nothing wrong, and it turns out the problem began at 02:00, when a provider changed a route. Nobody was using the application at the time, so the real-user data showed nothing until staff arrived. This lesson explains how scripted tests find problems before people do, what to measure, and how to turn measurements into promises. By the end you should be able to design a simple set of probes and explain what 99.9 percent availability actually allows.

### Passive and synthetic data

Everything you have seen so far is **passive**: it records what real users and devices did. If nobody uses a service, passive data is silent, and silence looks like health. **Synthetic monitoring** adds active tests. A small program, called a probe, runs a scripted check on a schedule from a chosen location and records the result, whether anyone is using the service or not. It is like a night guard walking the corridors, as opposed to a camera that records only when someone walks by.

### What a probe can test

A probe can be as simple or as complete as you need, and each level tells you something different. A ping shows that a host is reachable and measures delay and loss. A DNS query shows that names resolve, and how long that takes. A TCP connection to a port shows that the service accepts connections. An HTTP request to a web page shows that the web server answers and how fast. At the top, a scripted transaction logs in and performs a real step, such as searching for a claim, which proves the whole chain from network to database. When a simple probe passes and a complex one fails, you know roughly where to look, so many teams run several levels for each important service.

### Where to test from

A test from the monitoring server in the data centre says little about what a branch user sees. Place probes where users are: at each branch, in the cloud region the service runs in, and somewhere on the public internet for services that customers reach. Brightwell's probe at the north branch would have failed at 02:00 and raised the alarm six hours earlier than the staff did. Compare probes against each other: if only the north branch fails, the fault lies on the path to that branch.

### What to measure

The common measures are **availability** (the share of tests that succeeded), **latency** (how long a request takes), **packet loss**, **jitter** (how much the delay varies, important for voice and video), DNS resolution time, and page or transaction time. Choose measures that match what the user feels. A claims clerk cares that a search returns within two seconds, not that a ping takes 12 milliseconds. Be cautious with averages: a page that loads in one second on average but takes ten seconds for one request in twenty feels broken to the user. Record the slow end too, for example the 95th percentile, the value that 95 percent of requests beat.

### SLIs, SLOs and SLAs

Three terms describe the move from measurement to promise. A **service level indicator** (SLI) is one measurement, such as "the share of search requests answered in under two seconds". A **service level objective** (SLO) is the internal target for that indicator, such as 99.5 percent over a month. A **service level agreement** (SLA) is a commitment made to a customer or another department, often with penalties if missed. Teams usually set the SLO tighter than the SLA, so they get a warning before they break a promise.

Availability percentages are easier to understand as minutes. A 30-day month has 43,200 minutes. At 99.9 percent, the allowed downtime is 0.1 percent of that, about 43 minutes. At 99.99 percent it is about 4 minutes. Each extra nine is ten times harder, and a team that cannot detect a four-minute outage cannot promise 99.99 percent.

### Measure what you promise

An SLA is only fair if everyone agrees how it is measured. Define what counts as "up", for example that the login transaction succeeds from two of three probe locations. Define the measurement period, and state what is excluded, such as planned maintenance announced in advance. Without these definitions, the first outage becomes an argument about numbers. Write the definition down in the same place as the target, and have the people who receive the SLA read it. If the customer's idea of down is a slow page and yours is a dead server, both of you can be right and still disagree about whether the promise was kept.

### Be a good citizen

Synthetic probes are traffic too. Keep them light, so a probe every minute does not add load to a fragile service, and identify them, for example with a distinctive user-agent text or a dedicated test account, so security tools do not treat them as an attack and so analysts can filter them out of real-user figures. Also protect the credentials a probe uses. A login probe holds a real account, so give it the least access that lets it do its test, store its password in a secrets system rather than in a script on a shared server, and change it on the same schedule as other service accounts.

### In practice

A simple scheduled check from a lab host measures loss and latency to a target, and then times a web request:

```bash
ping -c 20 192.0.2.80
curl -o /dev/null -s -w "dns=%{time_namelookup}s connect=%{time_connect}s total=%{time_total}s\n" https://www.example.com/
```

`ping -c 20` sends twenty packets and then prints the loss percentage and the minimum, average and maximum delay. In the `curl` command, `-o /dev/null` discards the page, `-s` silences the progress meter, and `-w` prints the timings you ask for. Each one is counted from the start of the request: `time_namelookup` is when the DNS lookup finished, `time_connect` is when the TCP connection was complete, and `time_total` is when the whole transfer ended. A result such as `dns=0.020s connect=0.045s total=0.310s` is healthy for a nearby service: the lookup took 20 ms, the connection about 25 ms more, and the rest went on the server's reply. If `dns` is already large, the delay is in name resolution, not the network. Commercial and open-source tools run tests like these from many places and chart the results. Compare synthetic results with real user reports to be sure the tests represent real experience.

### Common mistakes

- Testing only from inside the network and missing outages that users see.
- Promising an SLA that the monitoring cannot measure.
- Treating one failed probe as an outage. Require several failures in a row before alerting.
- Forgetting to monitor the monitoring system itself.

### Key ideas

- Passive data is silent when nobody is using a service. Synthetic probes test on a schedule regardless.
- Probes range from ping to full transactions. Place them where users are.
- An SLI is a measurement, an SLO an internal target, and an SLA a commitment.
- 99.9 percent allows about 43 minutes of downtime in a 30-day month, and 99.99 percent about 4.
- Define how availability is measured and what is excluded.

### Key terms

- **Synthetic monitoring**: scheduled, scripted tests of a service.
- **SLI**: a measured indicator, such as latency.
- **SLO**: an internal reliability target.
- **SLA**: a contractual service commitment.
- **Jitter**: variation in delay between packets.

## Lesson 4: Logs to SIEM and correlation

A Brightwell switch in the claims office has its configuration changed at 03:12 on Thursday, and a port that was blocked is now open. The switch's own log shows the change but not who made it from where, and the login server shows a successful sign-in at 03:10 from an address nobody recognises. Separately, each is a small fact. Together, they are an incident. This lesson explains how logs travel from devices to a central system, why the clocks must agree, and how a SIEM joins the facts. By the end you should be able to set up a simple log collector and describe what correlation adds.

### What devices log

Network devices write a log entry for events: logins and failed logins, configuration changes, interfaces going up and down, spanning tree changes, and traffic denied by a rule. Each entry is useful alone. The skill is in combining them, which needs the logs in one place. Some of these are routine and some are urgent, and the device does not know which: a port going down might be a user unplugging a laptop or a cable cut. The device also records only its own view. It knows that an interface changed state, but not that the login server saw a stranger an hour earlier. Only a person or a system that holds all the logs can connect those facts.

### Syslog

The standard way for devices to send log messages is **syslog**, described in RFC 5424. Each message starts with a priority number made from a **facility** and a **severity**. The facility says which part of the system produced the message, for example the kernel or one of the "local use" categories that network devices commonly use. The severity runs from 0 to 7: emergency, alert, critical, error, warning, notice, informational and debug. A low number is more serious. The message also carries a timestamp, the name of the device and the text. A switch might send: "Config change by user admin from 198.51.100.77", with severity notice.

### Reliable transport

Classic syslog is sent over UDP. UDP does not retransmit, so if the network or the collector is busy, messages vanish with no warning, often during exactly the incident you want to study. RFC 5424 says that implementations must support syslog over TLS, which is defined in RFC 5425, and recommends deployments to use it, while UDP, defined in RFC 5426, is something they should support. Where a device allows it, send over TCP or TLS. TLS also protects the log content from being read or altered in transit.

### Why centralise

Logs kept only on the device are fragile. A reboot can clear them, a small device may overwrite old entries quickly, and an attacker who gains control of a device can delete the evidence of what they did. A central collector holds a copy elsewhere, where the attacker cannot reach it, and lets you search across devices at once. When Brightwell's analyst needs every configuration change across forty switches during one night, a central collector answers with one search, where without it the analyst would have to log into each switch in turn and hope the entries are still there. Central logs also make it possible to alert on patterns that no single device can see.

### Clocks must agree

When Brightwell's analyst lines up the switch log and the login server, the order of events matters: did the sign-in come before the configuration change or after it? That works only if both clocks are right. Every device should get its time from a trusted source using **NTP** (Network Time Protocol, covered earlier in the path), and logs should be stored in one time zone, preferably UTC. A device that is five minutes slow puts its events in the wrong order and can make a correlation rule fail.

### From raw text to a SIEM

A **SIEM** (security information and event management system) collects logs from many sources, stores them and applies rules. Different vendors write different message text for the same event, so the SIEM first **parses** each message to pull out fields, and **normalises** them into common names such as source address, user, action and result. After that, a rule can say "failed login" and match it on every make of device.

**Correlation** is where the value lies. A correlation rule links events across sources and time. One rule for Brightwell would be: several failed logins to a switch, followed within ten minutes by a successful login and a configuration change from the same address. No single log line looks alarming, but the sequence is a strong sign of someone guessing a password. **Enrichment** adds context to the event, such as which team owns the address, what role the device has, or whether the source appears on a list of known bad addresses, so the analyst can decide quickly whether it matters.

### Keep what you need, for as long as you need

Logs cost money to store and search, and debug-level logging from every device quickly buries the useful lines. Log at informational or notice level in general, and turn on debug only for a specific fault. Set a retention period that suits investigations, which often start weeks after the event, and any legal or regulatory rules your organisation follows. A common plan is to keep recent logs on fast storage for quick searches, and older logs on cheaper storage for the rare investigation. Also decide who may read the logs, because they contain user names, addresses and sometimes sensitive details, and treat access to them with the same care as access to the devices themselves.

### In practice

On a Linux collector running rsyslog, this configuration receives logs over TCP and writes them to a file per device:

```text
module(load="imtcp")
input(type="imtcp" port="514")
template(name="PerHost" type="string" string="/var/log/network/%HOSTNAME%.log")
*.* action(type="omfile" dynaFile="PerHost")
```

The first line loads the module that accepts TCP syslog. The second makes it listen on port 514. The `template` builds a file name from each message's host name, and the last line writes every message to that file. Restrict which sources may send to the collector with a firewall rule, since otherwise anyone on the network can write to your logs. Then search for an event, for example every configuration change in the last day, and check that each device's timestamp matches reality. If entries are hours out, fix the clock before trusting any correlation.

### Common mistakes

- Collecting logs but never writing rules or reviewing results.
- Devices with wrong clocks, so events cannot be ordered.
- Logging at debug level everywhere and filling the SIEM with noise and cost.
- Letting anyone on the network send data to the collector.

### Key ideas

- Syslog carries a priority (facility and severity), a timestamp, a host name and text.
- UDP syslog can lose messages. Prefer TCP or TLS where possible.
- Central logs survive a device reboot or a device being tampered with.
- Accurate time on every device is needed to order events.
- A SIEM parses, normalises, correlates and enriches logs.

### Key terms

- **Syslog**: the standard log message protocol for network devices.
- **SIEM**: a system that collects, correlates and alerts on log data.
- **Normalisation**: converting different log formats into common fields.
- **Correlation**: linking related events across sources.
- **Enrichment**: adding context to an event.

## Lesson 5: Alert design and on-call fatigue

Brightwell now has telemetry, flows, probes and logs, and each can raise alerts. In the first month the on-call engineer receives 340 alerts. Most are brief spikes that clear themselves, many are the same failed uplink reported once for every device behind it, and some are for switches retired last year. On the night a real link fails, the engineer has learned to ignore the phone. This lesson explains how to design alerts that deserve attention, how to protect the people who answer them, and how to keep the set healthy over time. By the end you should be able to decide whether a condition should page someone and write a sound alert rule.

### Alert on symptoms, not on every cause

The most useful rule is to page a person when users are affected or about to be: a service is down, a link is saturated, a probe from a branch fails. A cause, such as one CPU reading at 90 percent, belongs on a dashboard, because most of the time it means nothing, and when it does matter a symptom alert will fire too. Alerting on every possible cause creates large numbers of alerts, most of which need no action. Brightwell's engineer needs to be paged when claims users cannot work, and can look at the CPU graph while diagnosing.

### Every page needs an action

Before you create an alert, ask what the person who receives it will do. If the honest answer is "look at it and do nothing", it should not wake anyone. If it needs work but not tonight, make it a ticket. If it is only information, write it to a log. Three levels are enough for most teams: a **page** for urgent issues needing a person now, a **ticket** for work in business hours, and a **log** for the record.

### Thresholds, duration and flapping

A threshold sets the level at which an alert fires, and getting it right means knowing what is normal. A branch link that normally runs at 70 percent during the working day should not alert at 70 percent, while a quiet link at 70 percent might be unusual. Use a different threshold for each kind of link. Add a duration as well: require the condition to hold for several minutes, so a two-second spike does not page anyone. Prometheus, a widely used monitoring system, has a `for` setting in its alert rules for exactly this, and an alert waits in a pending state until the condition has lasted that long. A related problem is **flapping**, when a value moves back and forth across the threshold and the alert fires and clears again and again. A duration, and a setting such as Prometheus's `keep_firing_for`, which keeps an alert firing for a time after the condition clears, reduce it.

### Deduplicate and group

When Brightwell's core uplink fails, every branch device behind it also becomes unreachable, and a naive system sends one alert for each. The engineer receives eighty messages about one fault. **Deduplication** merges identical alerts, and **grouping** combines related alerts into one incident. Dependency awareness goes further: if the monitoring system knows that the branch switches sit behind the uplink, it can suppress their alerts while the uplink is down and report the single root cause. Without it, the engineer spends the first minutes of the outage working out that all eighty messages mean one thing, and that time is the most valuable the team has. Good grouping also keeps the message short: one incident, one cause, a list of what is affected.

### Alert fatigue

**Alert fatigue** is what happens when people receive so many low-value alerts that they stop reacting to any of them. It is a safety problem, because the real alert arrives among the noise, and a human one, because broken sleep from false alarms wears a team out. The cure is not asking people to try harder. It is sending fewer, better alerts. Measure it directly: a team that is paged more than a few times a week for things that need no action has a tuning problem, and it should be treated as work to fix, not as part of the job. Fixing it also protects the response to real incidents, because people who trust their alerts react to them quickly.

### Runbooks

Each alert should link to a **runbook**, short written instructions that say what the alert means, how to check it and what to do first. At 03:00 the person answering may not be the expert on that system. A good runbook for a link alert says to look at the interface state and error counters, to check whether the provider has reported a fault, and when to escalate. Writing the runbook also tests the alert: if you cannot say what to do, the alert probably should not exist.

### Review and tune

Alerts need regular maintenance. Each month, count how many alerts fired, how many led to action and how many were ignored. Delete or tune the noisy ones, and remove alerts for devices that no longer exist. Make someone the owner of each alert, so there is a person to ask whether it still matters. When a device is decommissioned or a service moves, the alert should be removed in the same change, and a regular review catches the ones that slip through. A short monthly meeting with the on-call team, looking at the noisiest alerts of the month, is enough to keep the list from growing without limit.

### On-call practice

A fair rotation spreads the burden. Define who is first on call, who is second and when an alert escalates to the next person if nobody acknowledges it. Hold a short handover at each change of shift, covering open issues and anything that looks fragile. A team that is rested and clear about its role responds better than a team worn down by noise. Make sure there is a way to say that a week was too hard, and adjust: after a night with several pages, the person should be able to start later the next day, or hand over the next shift. These are practical measures, because a tired engineer makes mistakes on a live network.

### In practice

This Prometheus alert rule fires when an interface's input error rate stays high for ten minutes:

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

`expr` is the condition: the per-second rate of input errors over the last five minutes is above 10. `for: 10m` makes the alert wait ten minutes before firing. `labels` attach a severity, here `ticket`, so this alert opens a ticket and does not page anyone. `annotations` carry the human text, and the double braces insert the device and interface names from the alert's labels. The metric name and threshold depend on your exporter and links, so adjust them to your own. After a month, review which alerts led to action and tune the rest.

### Common mistakes

- Paging for conditions that fix themselves.
- Alerts with no owner or no runbook.
- Never removing old alerts for decommissioned devices.
- Setting one threshold for every link regardless of its normal level.

### Key ideas

- Page on symptoms that affect users. Keep causes on dashboards.
- Every page needs an action. Otherwise use a ticket or a log.
- Use thresholds with a duration, and group and deduplicate related alerts.
- Alert fatigue makes real alerts get missed, so fewer and better alerts are the goal.
- Give each alert a runbook and an owner, and review them regularly.

### Key terms

- **Alert fatigue**: ignoring alerts because there are too many.
- **Runbook**: written steps for handling an alert.
- **Escalation**: passing an unresolved alert to the next person.
- **Deduplication**: merging repeated alerts into one.
- **Flapping**: an alert repeatedly firing and clearing around a threshold.
