# Module 34: SIEM Fundamentals

Modules 30 to 33 showed you how single systems record events. A real organisation has thousands of those systems, and nobody can read thousands of log files by hand. A **SIEM** (security information and event management) platform gathers the logs in one place so analysts can search them, link related events and be alerted. This module explains what a SIEM does and does not do, how logs are collected and normalised, how searches and correlation find attacks, how dashboards and reports are used, and how a new log source is onboarded. Examples use Splunk and Elastic, the two tools you will meet most often, and addresses from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: What a SIEM does and does not do

A SIEM is a tool for people, not a replacement for them. Knowing its limits stops you from trusting it too much.

### Key ideas
- A SIEM does six main jobs: **collect** logs, **normalise** them into common fields, **store** them, **search** them, **correlate** events across sources, and **alert and report**.
- Its value comes from putting different sources side by side: a VPN login, a Windows logon and a file download from the same account tell a story that no single log tells.
- Common platforms are Splunk Enterprise Security, Elastic Security, Microsoft Sentinel, IBM QRadar and Google Security Operations. They differ in query language and price, but the ideas are the same.
- A SIEM does **not** prevent attacks. It detects and supports investigation. Prevention is the job of firewalls, patching, endpoint protection and access control.
- It only knows what it is sent. A host that is not forwarding logs is invisible, and bad logging (module 30) means poor detection.
- It does not decide what is malicious. People write the detection rules, tune them and judge the alerts.
- A SIEM is not a **SOAR** (security orchestration, automation and response), which runs automated response steps, and not an **EDR**, which watches individual endpoints. They often work together with it.

### In practice
- A typical analyst day: open the alert queue, read one alert, search the related logs for the same user and source address, decide whether it is real, then escalate or close it with a note.
- Ask the right question before using a SIEM: "Which log source would show this behaviour?" If the answer is "none", fix the logging first.
- List what is connected. A simple coverage table (source, owner, last event received) shows gaps quickly.

### Common mistakes
- Buying or deploying a SIEM and assuming the organisation is now protected.
- Collecting everything "just in case", which fills storage and buries useful events.
- Treating every alert as an incident, or every quiet day as proof that nothing happened.

### Key terms
- **SIEM**: a platform that collects, searches and correlates security logs.
- **Correlation**: linking events from different sources into one picture.
- **SOAR**: a tool that automates response steps.
- **Coverage**: the share of important systems that send logs.

## Lesson 2: Collecting and normalising logs

Logs arrive in different formats and over different paths. The SIEM must receive them reliably and turn them into something searchable.

In the diagram, raw events from four kinds of source reach one collector, which parses them into named fields before they land in the hot tier; older data later ages into cheaper cold storage.

{{visual:log-collection-pipeline}}

### Key ideas
- **Agents** run on the source and send events: the Splunk Universal Forwarder, Elastic Agent or Beats, and Windows Event Forwarding. They can read files, the Windows event log and the journal, and buffer events if the network drops.
- **Syslog** is the standard way network devices and Linux hosts send messages. Classic syslog over UDP port 514 can lose messages silently; TCP is more reliable; syslog over TLS (RFC 5425, usually port 6514) also protects the content in transit.
- **API and cloud collection** pulls logs from SaaS and cloud services, for example audit logs from a cloud provider or an identity service.
- **Parsing** splits a raw line into fields. **Normalisation** maps those fields to common names, so a failed logon from Windows and one from Linux can be searched the same way. Elastic uses the Elastic Common Schema (ECS, fields such as `source.ip`, `user.name`, `event.outcome`); Splunk uses the Common Information Model (CIM).
- **Timestamps** are critical. Events must carry the correct time and time zone, and sources need synchronised clocks (NTP), or events from different systems will not line up. Store and compare in UTC.
- Raw events are usually kept as well as parsed fields, so you can go back to the original line as evidence.
- Collection needs a plan for **volume**: Splunk licensing is commonly based on data ingested per day, and every platform costs storage and compute as volume grows.

### In practice
- A raw Linux SSH failure and the fields a parser should extract:

```text
Dec 16 09:14:02 web01 sshd[2211]: Failed password for invalid user admin from 198.51.100.23 port 52144 ssh2
```

```text
timestamp = 2026-12-16T09:14:02 (with time zone)   host = web01
event.action = ssh_login   event.outcome = failure
user.name = admin          source.ip = 198.51.100.23
```

- Point a Linux host at a central collector over TCP with rsyslog (a drop-in file such as `/etc/rsyslog.d/90-forward.conf`):

```text
*.* action(type="omfwd" target="192.0.2.50" port="514" protocol="tcp")
```

- Check that events are really arriving, rather than assuming. In Splunk, count events per host in the last hour:

```text
index=* earliest=-1h | stats count by host
```

### Common mistakes
- Using UDP syslog for important sources and never noticing dropped messages.
- Ignoring time zones, so events appear hours off and correlation fails.
- Sending logs unencrypted across untrusted networks.
- Skipping a parsing check, so fields are empty and searches silently find nothing.

### Key terms
- **Agent**: software on a source that ships logs.
- **Parsing**: extracting fields from a raw event.
- **Normalisation**: mapping fields to a common schema such as ECS or CIM.
- **Ingest volume**: how much data a SIEM receives, often what limits cost.

## Lesson 3: Searching and correlating events

Searching is how you answer questions. Correlation is how the SIEM asks them for you, all day, as detection rules.

### Key ideas
- Searches follow one pattern: pick the data (source, index, time range), filter to the events you want, then summarise (count, group, sort).
- Splunk uses SPL, where commands are chained with a pipe. Elastic offers KQL for simple filters in Kibana, and ES|QL and others for more powerful queries.
- Always set a **time range**. A search over all time is slow and mostly noise.
- A **correlation rule** matches a pattern across events: a count over a threshold, a sequence, or two sources agreeing. The classic example is many failed logons from one source followed by a success for the same account.
- Rules need **context** to be useful: is the account privileged, is the source internal, is the host a server? Lookup tables and asset lists add that context.
- Every rule produces some false positives. **Tuning** adjusts thresholds, adds exceptions for known good activity and retires rules that never help. Too many false alerts cause **alert fatigue**, and real attacks get missed.
- Good rules map to attacker behaviour, for example a technique from MITRE ATT&CK such as Brute Force (T1110), so you can check which behaviours you can and cannot detect.

### In practice
- Failed SSH logins by source in the last 24 hours (the field names depend on how your data is parsed):

```text
index=linux sourcetype=linux_secure "Failed password" earliest=-24h
| stats count by src_ip
| sort - count
```

- The same idea in Kibana with KQL, using ECS fields:

```text
event.category : "authentication" and event.outcome : "failure"
```

- The logic of a brute-force correlation rule, in plain words: if one `source.ip` has 10 or more failures against `user.name` within 10 minutes, and any success for that user follows from the same address within 30 minutes, raise a high-priority alert and include both events.
- Triage the alert: look up the source address, check whether the account normally logs in from there, and search that user's other activity.

### Common mistakes
- Setting a threshold from guesswork and never looking at what normal looks like.
- Writing rules on fields that are not parsed for every source.
- Closing an alert without recording why, so the same false positive returns tomorrow.
- Alerting on single events when the real signal is a sequence.

### Key terms
- **SPL / KQL**: the query languages of Splunk and Elastic (and Microsoft Sentinel, for KQL).
- **Correlation rule**: logic that raises an alert when events match a pattern.
- **False positive**: an alert for harmless activity.
- **Tuning**: adjusting rules to reduce noise while keeping detection.

## Lesson 4: Dashboards and reports

Dashboards turn searches into pictures that people can read quickly. Reports turn them into something you can hand to someone else.

### Key ideas
- A dashboard answers a question for a particular audience. A SOC analyst wants live alert counts and top sources; a manager wants trends and coverage; an auditor wants evidence over a period.
- Pick the chart for the question: a **time chart** for change over time, a **bar chart** or table for top sources and users, a single number for a count against a target.
- Good starting dashboards for authentication: failed and successful logons over time, top source addresses for failures, top targeted accounts, logons outside working hours, and new accounts or group changes.
- Show **data health** too. A panel that lists the last event time for each source reveals a source that has gone quiet, which is itself a finding.
- A dashboard built from slow or unbounded searches wastes resources. Limit time ranges and reuse saved searches.
- **Reports** run on a schedule and are kept as evidence for audits and compliance requirements, such as showing that administrator activity is reviewed.
- Metrics such as time to detect and time to respond need honest definitions agreed in advance, or they are gamed or misread.

### In practice
- A Splunk query behind a "failed logons per hour" panel:

```text
index=windows EventCode=4625 earliest=-24h
| timechart span=1h count
```

- A "top targeted accounts" panel:

```text
index=windows EventCode=4625 earliest=-24h
| stats count by Account_Name
| sort - count
| head 10
```

- A data-health panel that shows the last time each host sent an event:

```text
index=* earliest=-24h
| stats latest(_time) as last_seen by host
| convert ctime(last_seen)
```

- Give every panel a title that states the question ("Failed logons by hour, last 24 hours") and a note on what a worrying value looks like.

### Common mistakes
- Filling a dashboard with charts nobody uses.
- Showing counts with no baseline, so no one can tell whether 500 failures is normal.
- Forgetting to mention the time range or time zone.
- Building dashboards on sources that have stopped sending data.

### Key terms
- **Dashboard**: a page of saved searches shown as charts and tables.
- **Baseline**: what normal looks like for a metric.
- **Data health**: whether each source is still sending events.
- **Scheduled report**: a search run regularly and delivered or archived.

## Lesson 5: Onboarding a new log source

Adding a source well takes planning. The checklist below is what a security team lead expects before a new system's logs go live.

### Key ideas
- Start with the **purpose**. Which questions should these logs answer, and which detections will use them? A source with no use case only costs money.
- Choose the **events** to send. Authentication, administrative changes, errors and access to sensitive data are usually the priority; verbose debug output is not.
- Choose the **method**: an agent for servers, syslog or an API for appliances and SaaS. Prefer an encrypted, acknowledged transport.
- Check **data sensitivity**. Logs can contain personal data, tokens or passwords in URLs. Remove or mask them, and restrict who can search the index (role-based access control).
- Confirm **parsing and time**: fields extracted correctly, the right time zone, and a clock synchronised with NTP.
- Plan **volume and retention**: estimate events per day, check licence or storage limits, and set retention to match policy and legal requirements.
- **Test** before declaring it done: generate known events, find them in the SIEM, and confirm that the fields and timestamps match.
- Add **health monitoring**, so you are alerted if the source goes silent, and name an **owner** who will be contacted when it does.

### In practice
- A short onboarding checklist for a new HR application, kept in the ticket:

```text
Source: HR application, host hr-app01, owner: HR Systems team
Purpose: detect misuse of admin accounts and bulk record exports
Events: logon success and failure, role changes, export actions
Method: agent reading /var/log/hr-app/audit.log, TLS to the collector
Sensitive data: employee ID is masked; no salary fields in logs
Time: UTC, NTP verified
Volume: about 2 GB per day estimated; retention 12 months
Tests: 3 failed and 1 successful logon, 1 export, all found with correct fields
Health alert: no events for 30 minutes
```

- A sample verification search, showing that the new source is parsed:

```text
index=hr sourcetype=hr:audit earliest=-1h
| stats count by event_action, event_outcome
```

- Finish by building the first dashboard panel and one detection from the use case, and attach both to the ticket.

### Common mistakes
- Turning the source on and never checking that the fields parse.
- Letting sensitive data into the SIEM where far more people can read it.
- Not telling the application team that a logging change could break parsing.
- No health alert, so the feed fails quietly and no one notices for weeks.

### Key terms
- **Onboarding**: connecting a new source and proving its data is usable.
- **Use case**: a specific question or detection a source supports.
- **Retention**: how long events are kept.
- **Role-based access control**: limiting what each user can search or see.

## Lesson 6: Data models and schemas: ECS, OCSF and ASIM

Lesson 2 showed that normalisation gives every source the same field names. A **data model** (or **schema**) is the published agreement about what those names and values are. Choosing one means detections and dashboards written for one source keep working when a different source, or a different product, is added.

### Key ideas
- Without a schema, each source names things differently: one log says `src`, another `SourceAddress`, a third `client_ip`. A search for one source address then needs three spellings.
- A schema defines **field names**, **types** (an IP address is not free text) and **categories** of event, such as authentication, network session or process creation.
- **Elastic Common Schema (ECS)** is the field set used by Elastic. Examples: `@timestamp`, `source.ip`, `user.name`, `host.name`, `event.category`, `event.action` and `event.outcome`. Its field definitions were also contributed to the OpenTelemetry project as semantic conventions.
- The **Open Cybersecurity Schema Framework (OCSF)** is an open, vendor-neutral schema launched in 2022 by AWS and Splunk with other security vendors. It groups events into **categories** and **classes** (for example an Authentication class), and Amazon Security Lake stores data in it.
- **Advanced Security Information Model (ASIM)** is Microsoft Sentinel's normalisation layer. It provides **parsers** for schemas such as Authentication, DNS and Network Session, so one query can read many sources.
- **Splunk's Common Information Model (CIM)** does the same job for Splunk: data models such as Authentication and Network Traffic, with fields and tags that sources are mapped to.
- A schema does not fix bad data. If the original log lacks a field, the model cannot invent it, and unmapped values stay empty.

### In practice
- The same failed logon, before and after mapping to ECS-style names:

```text
Raw Windows event:   TargetUserName=jsmith  IpAddress=192.0.2.15  EventID=4625
Raw VPN log:         user=jsmith  client_ip=192.0.2.15  result=denied

Normalised fields:   user.name=jsmith
                     source.ip=192.0.2.15
                     event.category=authentication
                     event.outcome=failure
```

- A detection written against normalised fields works for both sources. In Elastic's ES|QL:

```text
FROM logs-*
| WHERE event.category == "authentication" AND event.outcome == "failure"
| STATS failures = COUNT(*) BY source.ip, user.name
| WHERE failures > 10
```

- When onboarding a source (lesson 5), map its fields to the schema your platform uses and record the mapping in the ticket. Check it by searching for a test event under the normalised names, not the raw ones.
- Keep the **raw event** as well as the normalised fields, so an investigator can see exactly what the source sent.
- If you move data between tools, check whether both sides use the same model; if not, plan a field mapping rather than hoping the names match.

### Common mistakes
- Mapping only some of the sources, so a detection written on normalised fields silently misses the rest.
- Mapping a field to the wrong meaning, for example treating the destination address as the source.
- Letting the schema drift: a vendor changes its log format, the parser breaks, and the field goes empty without anyone noticing.
- Discarding the raw event after normalising it.

### Key terms
- **Schema / data model**: an agreed set of field names, types and event categories.
- **ECS**: Elastic Common Schema, used in the Elastic stack.
- **OCSF**: Open Cybersecurity Schema Framework, a vendor-neutral security schema.
- **ASIM**: Advanced Security Information Model, Microsoft Sentinel's normalisation layer.
- **Parser**: code that turns a raw log line into named fields.
