# Module 34: SIEM Fundamentals

Modules 30 to 33 showed you how single systems record events. A real organisation has thousands of those systems, and nobody can read thousands of log files by hand. A **SIEM** (security information and event management) platform gathers the logs in one place so analysts can search them, link related events and be alerted. This module explains what a SIEM does and does not do, how logs are collected and normalised, how searches and correlation find attacks, how dashboards and reports are used, and how a new log source is onboarded. Examples use Splunk and Elastic, the two tools you will meet most often, and addresses from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: What a SIEM does and does not do

Imagine you work in the security team at Contoso Ltd, a made-up company with 400 laptops, 60 servers, a VPN, a firewall and a cloud email service. On Tuesday a manager reports that an account, `jsmith`, may have been used by someone else. To check, you would need the VPN log, the Windows logon records from the domain controller, the file server's access log and the mail service's audit log. That is four tools, four formats and four clocks. A SIEM exists to turn that chore into a single search. By the end of this lesson you should be able to describe what a SIEM does, what it cannot do, and where it fits among other security tools.

### The problem a SIEM solves

Every system keeps its own records, as modules 30 to 33 showed. Each record on its own is a small fact: a logon succeeded, a file was opened, a connection was allowed. An attack is rarely visible in one fact. It shows up as a story spread across several systems: someone connects to the VPN from an unusual address, logs on to a server a minute later, and then downloads a large number of files. Each step looks ordinary alone. Together they look like data theft.

Reading those logs separately is slow and error-prone, and many logs are kept on the very machines an attacker would compromise first. If the attacker deletes the log on the server, the evidence goes with it. A SIEM solves both problems by copying events to a separate, central system as they happen, so the story can be read in one place and cannot be erased by tampering with the original machine.

### The six jobs of a SIEM

Whatever the product, a SIEM does the same six jobs in the same order. First it **collects** events from many sources. Second it **normalises** them, which means giving the same kind of information the same field name whatever the source called it (lesson 2 explains this). Third it **stores** them, usually for months, so you can look back. Fourth it lets you **search** the stored events. Fifth it **correlates**: it compares events from different sources and flags patterns, such as many failed logons followed by a success. Sixth it **alerts and reports**, which means it tells a person when a pattern matches and produces summaries for managers and auditors.

Think of it as a library for events. Collection brings the books in, normalisation puts them on shelves using one catalogue, storage keeps them, search lets you find a book, correlation notices that three books together say something none of them says alone, and alerts ring a bell when that happens.

### What a SIEM does not do

A SIEM does not stop attacks. It reads records of things that have already happened, so it detects and supports investigation. Prevention is the job of other controls: firewalls that block traffic, patching that removes weaknesses, endpoint protection that stops malware and access control that limits who can do what. Buying a SIEM and believing the organisation is now protected is a classic mistake.

A SIEM also only knows what it is sent. If the file server at Contoso is not forwarding its logs, then nothing that happens on it will ever be visible, however clever the rules are. This is why the logging work in module 30 comes first: if the file server never writes a record of file access, there is nothing to send. And a SIEM does not decide what is malicious. People write the detection rules, tune them and judge each alert. A rule that is never reviewed becomes noise, and noise teaches analysts to ignore the queue.

### Where a SIEM sits among other tools

You will hear three other abbreviations next to SIEM. An **EDR** (endpoint detection and response) product runs on laptops and servers and watches processes, files and connections on each one in detail. A **SOAR** (security orchestration, automation and response) product runs automated response steps, for instance disabling an account or blocking an address once an alert is confirmed. A **SOC** (security operations centre) is the team of people who watch the alerts. They often work together: EDR and firewalls send events to the SIEM, the SIEM raises an alert, the SOC analyst investigates, and a SOAR playbook may carry out the clean-up. Common SIEM platforms include Splunk Enterprise Security, Elastic Security, Microsoft Sentinel, IBM QRadar and Google Security Operations. They differ in query language and price, but the ideas in this module apply to all of them.

### A day with a SIEM

Back to Contoso. An analyst opens the alert queue each morning and picks the oldest high-priority alert, say "VPN logon from a new country, followed by a server logon". She reads the alert, which shows the matching events. She then searches the stored logs for everything `jsmith` did in the last day, and for everything the source address `198.51.100.23` did. She decides whether it is real: perhaps jsmith is travelling and told the help desk. If so, she closes the alert with a note saying why. If not, she escalates it as an incident. The SIEM did not make the decision, but it gave her the evidence in minutes instead of hours.

### In practice

- Before using a SIEM for any question, ask which log source would show the behaviour. If the answer is "none", fix the logging first.
- List what is connected. A simple coverage table (source, owner, last event received) shows gaps quickly and tells you what the SIEM cannot see.
- At the start of an investigation, write down the account, the address and the time window, then search each of them. This habit keeps a search focused:

```text
index=* user=jsmith earliest=-24h
| stats count by index, sourcetype
```

This Splunk search looks for any event that mentions the user `jsmith` in the last 24 hours and counts the events by where they came from. The result tells you which log sources have something to say about the account. If one expected source is missing from the list, that gap is the first thing to report.

### Common mistakes

- Buying or deploying a SIEM and assuming the organisation is now protected.
- Collecting everything "just in case", which fills storage and buries useful events.
- Treating every alert as an incident, or every quiet day as proof that nothing happened.
- Forgetting that a source which is not sending logs is invisible.

### Key ideas

- A SIEM does six main jobs: collect logs, normalise them into common fields, store them, search them, correlate events across sources, and alert and report.
- Its value comes from putting different sources side by side, because one record rarely shows a whole attack.
- Copying logs to a central system also protects the evidence if an attacker tampers with the original machine.
- A SIEM detects and supports investigation. It does not prevent attacks.
- It only knows what it is sent, and people decide what is malicious.
- SOAR automates response steps and EDR watches individual endpoints. They often work together with the SIEM.

### Key terms

- **SIEM**: a platform that collects, searches and correlates security logs.
- **Correlation**: linking events from different sources into one picture.
- **SOAR**: a tool that automates response steps.
- **EDR**: endpoint detection and response, software that watches activity on each device.
- **SOC**: the security operations centre, the team that watches and handles alerts.
- **Coverage**: the share of important systems that send logs.

## Lesson 2: Collecting and normalising logs

A SIEM is only as good as the data in it, and that data arrives from machines that speak many dialects. A Windows server writes events in a structured format, a Linux host writes text lines, a firewall sends its own message layout and a cloud service offers a web interface from which logs must be fetched. In this lesson you follow a log from the machine that wrote it to the search box in the SIEM, and you learn what can go wrong on the way, so that you can tell a quiet network from a broken pipe.

### How events travel to the SIEM

In the diagram, follow the events from the four kinds of source on the left to the collector in the middle. The collector parses them into named fields before they land in the hot tier, and older data later ages into cheaper cold storage.

{{visual:log-collection-pipeline}}

There are three common ways to get events from a source to the collector. The first is an **agent**: a small program installed on the source that reads its logs and sends them on. Examples are the Splunk Universal Forwarder, Elastic Agent, and Windows Event Forwarding, which is built into Windows. An agent can read files, the Windows event log and the Linux journal, and it can hold events in a buffer if the network is down, so nothing is lost during a short outage.

The second is **syslog**, the standard message format that network devices and Linux hosts use to send log lines to a remote server. Classic syslog travels over UDP port 514, which is fast but gives no guarantee: if a message is dropped, neither side is told. Syslog over TCP is more reliable, because lost data is resent. Syslog over TLS, defined in RFC 5425 and using port 6514 by default, also encrypts the messages so that someone on the network cannot read or change them.

The third is **API collection**. Cloud and software-as-a-service products such as an identity provider or an email service do not let you install an agent. Instead the SIEM, or a connector, calls the service's programming interface on a schedule and downloads the audit log. This works well but depends on credentials, which expire, and on rate limits, which can delay data.

### Parsing: from a line of text to fields

What arrives is usually a raw line of text. **Parsing** is cutting that line into named pieces so it can be searched by meaning. Consider one line from a Linux web server at Contoso:

`Dec 16 09:14:02 web01 sshd[2211]: Failed password for invalid user admin from 198.51.100.23 port 52144 ssh2`

A person sees that someone tried to log on as `admin` over SSH and failed. A computer sees only text until a parser tells it which part is the time, which is the host, which is the user name, which is the address and which is the result. Splunk does this with extractions defined for a source type, and Elastic does it with ingest pipelines or integrations. When parsing works, you can search for `src_ip=198.51.100.23` instead of guessing at text patterns. When it fails, fields come back empty and searches silently find nothing, which is worse than an error because it looks like good news.

### Normalisation: one name for one meaning

Parsing alone leaves each source with its own names. The Linux line calls the address something like `src_ip`, a Windows event calls it `IpAddress` and a VPN log calls it `client_ip`. **Normalisation** maps all of these to one agreed name, for example `source.ip` in Elastic's schema, so one search covers every source. Without it, a rule that looks for failed logons from one address would need a separate version for each product, and every new product would need yet another. Lesson 6 covers the agreed schemas in detail; for now remember the principle: parse first, then map to common names.

### Time: the field everything depends on

Correlation depends on putting events in the right order, and that depends on timestamps. If the VPN log says 09:14 in local time and the Linux host says 09:14 in UTC (Coordinated Universal Time, the world reference time), events that are hours apart will look simultaneous, or the reverse. Two habits prevent this. Keep every clock synchronised with a time service using NTP (Network Time Protocol), and store and compare times in UTC. The SIEM should also record when it received an event as well as when the source says it happened, because a large gap between the two suggests delay or a wrong clock.

### Volume, cost and the raw event

Every event takes storage and processing time, so cost grows with volume. Many Splunk licences are based on the amount of data ingested per day, and every platform charges in storage and computing power one way or another. This is why lesson 5 asks you to decide what to collect instead of sending everything. It is also good practice to keep the **raw event** next to the parsed fields. If a parser is wrong, you can fix it and re-read the original, and in an investigation the original line is the evidence.

### In practice

- After the parser runs, the line above should produce fields like these:

```text
timestamp = 2026-12-16T09:14:02 (with time zone)   host = web01
event.action = ssh_login   event.outcome = failure
user.name = admin          source.ip = 198.51.100.23
```

- To forward a Linux host's logs to a collector, add a rule such as this to a file under `/etc/rsyslog.d/`, for example `90-forward.conf`:

```text
*.* action(type="omfwd" target="192.0.2.50" port="514" protocol="tcp")
```

`*.*` means every facility and severity. The `omfwd` action forwards messages to the target address and port, and `protocol="tcp"` chooses TCP instead of UDP. Restart rsyslog afterwards so it reads the new file.

- Check that events really arrive, instead of assuming. In Splunk, this counts events per host over the last hour:

```text
index=* earliest=-1h | stats count by host
```

A host that you expected to see and that is missing from the list is not sending, or its events are going to a different index.

### Common mistakes

- Using UDP syslog for important sources and never noticing dropped messages.
- Ignoring time zones, so events appear hours off and correlation fails.
- Sending logs unencrypted across untrusted networks.
- Skipping a parsing check, so fields are empty and searches silently find nothing.

### Key ideas

- Events reach a SIEM through agents, syslog or API collection.
- Syslog over UDP can lose messages silently. TCP is more reliable, and TLS (RFC 5425, port 6514 by default) also protects the content.
- Parsing cuts a raw line into fields. Normalisation maps those fields to common names so one search works on every source.
- Clocks must be synchronised with NTP and times compared in UTC, or correlation fails.
- Keep the raw event as well as the parsed fields.
- Volume drives cost, so collect with a plan.

### Key terms

- **Agent**: software on a source that ships logs.
- **Syslog**: the standard message format and protocol for sending log lines from devices and hosts.
- **Parsing**: extracting fields from a raw event.
- **Normalisation**: mapping fields to a common schema such as ECS or CIM.
- **NTP**: Network Time Protocol, which keeps clocks synchronised.
- **Ingest volume**: how much data a SIEM receives, often what limits cost.

## Lesson 3: Searching and correlating events

Once logs are in the SIEM, two skills turn them into answers. Searching is how you ask a question yourself, and correlation is how the SIEM asks questions for you, all day, as detection rules. This lesson teaches the shape of a search, what a correlation rule is, why rules need context, and how to keep the alerts they raise useful. We carry on with Contoso, where the question is whether anyone is guessing passwords.

### The shape of a search

Almost every SIEM search follows the same three steps. First you choose the data: which index or source and which time range. Second you filter, which means keeping only events that match what you care about, such as failed logons. Third you summarise, which means counting, grouping or sorting what is left, such as the number of failures per source address. Different products write these steps differently, but the steps are the same.

Splunk's language is **SPL** (Search Processing Language). A search starts with the data and filters, and then commands are chained with the pipe character `|`, each command working on the output of the one before. Elastic offers **KQL** (Kibana Query Language) for simple filters in Kibana, and ES|QL for longer queries that also summarise. Microsoft Sentinel uses KQL (the Kusto Query Language), a different language with a similar name. Learn the three steps first and any of them becomes easier to pick up.

Always set a **time range**. A search over all time is slow, costs resources on a shared system and returns so much that the pattern you want is lost. Start narrow, such as the last hour, and widen only if you need to.

### From a search to a correlation rule

A search answers one question once. A **correlation rule** is a saved search that runs automatically, say every five minutes, and raises an alert when its logic matches. The logic usually takes one of three forms. A **threshold** matches when a count passes a limit, for instance ten failed logons. A **sequence** matches when events happen in a certain order, such as failures followed by a success. A **cross-source** rule matches when two sources agree, such as a VPN logon from one country and a badge entry in another within the hour.

The classic example is password guessing. Someone tries many passwords against one account, and eventually one works. Each failure alone is normal, because people mistype. Many failures from one address in a few minutes, followed by a success for the same account from that address, is not. A rule that watches for exactly this pattern is far more useful than one that alerts on every failure.

### Context makes alerts meaningful

The same event means different things in different places. Ten failed logons for a service account from an internal server may be a broken script. Ten failures for the chief executive's account from a new country is a different matter. To tell them apart a rule needs **context**: is the account privileged, is the source internal or external, is the host a server or a laptop, is the user on holiday? SIEMs add this through lookup tables and asset lists, which are simple tables that link an address or account name to extra information. A rule that raises its priority when the target is an administrator saves analysts from treating everything equally.

### False positives, tuning and alert fatigue

No rule is perfect. A **false positive** is an alert for harmless activity, such as the broken script above. A **false negative** is real malicious activity that no rule caught, which is harder to see because there is no alert. Every rule trades one against the other: a low threshold catches more attacks and raises more false alarms.

**Tuning** is the ongoing work of adjusting a rule so the balance is right. You raise a threshold after seeing what normal looks like, add an exception for a known scanner, or retire a rule that never produces anything useful. If you skip this, analysts see hundreds of false alerts per day and start ignoring the queue, which is called **alert fatigue**. The real attack is then missed in the noise.

### Tying rules to attacker behaviour

Good rules describe what attackers do, not just what looked odd once. The MITRE ATT&CK framework catalogues attacker behaviour as techniques with identifiers. Password guessing is Brute Force, technique T1110. Tagging each rule with the technique it detects lets you list which behaviours you cover and which you do not, which is how a team decides what to write next. For example, if the list shows rules for Brute Force but none for Valid Accounts (T1078), where an attacker uses a stolen but correct password, the team knows that successful logons from unusual places are a blind spot. Without this map, coverage is a feeling, and feelings are a poor basis for deciding where to spend a week of rule writing.

### In practice

- Find failed SSH logins by source address in the last 24 hours. Field names depend on how your data is parsed:

```text
index=linux sourcetype=linux_secure "Failed password" earliest=-24h
| stats count by src_ip
| sort - count
```

The first line picks the data and filters it to failure messages in the last day. `stats count by src_ip` groups them and counts per address, and `sort - count` puts the largest count first. The top lines are your most active guessers.

- The same question in Kibana with KQL, using the standard Elastic field names:

```text
event.category : "authentication" and event.outcome : "failure"
```

- The brute-force rule in plain words: if one `source.ip` has 10 or more failures against `user.name` within 10 minutes, and a success for that user follows from the same address within 30 minutes, raise a high-priority alert and include both events.
- Triage the alert: look up the source address, check whether the account normally logs on from there, and search the user's other activity.

### Common mistakes

- Setting a threshold from guesswork and never looking at what normal looks like.
- Writing rules on fields that are not parsed for every source.
- Closing an alert without recording why, so the same false positive returns tomorrow.
- Alerting on single events when the real signal is a sequence.

### Key ideas

- A search picks data and a time range, filters it, then summarises it.
- Splunk uses SPL. Elastic uses KQL for filters and ES|QL for longer queries. Sentinel uses KQL (Kusto).
- A correlation rule is a saved search that raises an alert on a threshold, a sequence or agreement between sources.
- Context such as account type and source location turns an event into a useful alert.
- Tuning balances false positives against missed attacks. Too many false alerts cause alert fatigue.
- Mapping rules to ATT&CK techniques shows what you can and cannot detect.

### Key terms

- **SPL / KQL**: the query languages of Splunk and Elastic (and Microsoft Sentinel, for Kusto KQL).
- **Correlation rule**: logic that raises an alert when events match a pattern.
- **False positive**: an alert for harmless activity.
- **False negative**: malicious activity that raised no alert.
- **Tuning**: adjusting rules to reduce noise while keeping detection.
- **Alert fatigue**: analysts ignoring alerts because too many are false.

## Lesson 4: Dashboards and reports

Searches are for analysts who ask questions. Dashboards and reports are for everyone else, and for the analyst's own quick look at the start of a shift. In this lesson you learn what a dashboard is for, how to choose a chart for a question, which authentication panels most teams build first, why a panel about the health of the data itself matters, and what scheduled reports add. The running example is the authentication dashboard Contoso's team builds for the security operations room.

### A dashboard answers a question for a reader

A **dashboard** is a page of saved searches shown as charts, tables and single numbers, refreshed automatically. The mistake most beginners make is to start from the data and show everything. Start from the reader instead. A SOC analyst needs live information: how many alerts are open, which source addresses are most active right now. A security manager needs trends and coverage: is the number of failed logons rising this month, which systems send no logs. An auditor needs evidence over a period: proof that administrator activity was reviewed every week. The same data feeds all three, but the panels differ.

Give every panel a title that states its question, such as "Failed logons by hour, last 24 hours", and a note about what a worrying value looks like. A panel that a reader cannot interpret does not help them.

### Choosing the chart for the question

The chart follows from the question. For "how does this change over time" use a **time chart**, a line or column chart with time along the bottom. For "which are the top users or addresses" use a bar chart or a sorted table. For "are we above or below a target" use a single number, perhaps coloured when it crosses a limit. Pie charts rarely help in security work, because comparing slices is hard and the interesting items are often small.

Numbers also need a **baseline**, an idea of what normal looks like. Five hundred failed logons in an hour means nothing until you know that a normal hour has about forty. A time chart over several weeks gives the baseline for free, because the reader can see the new peak against the usual pattern.

### A first authentication dashboard

Authentication is a good place to begin because the events are plentiful and attackers need accounts. Most teams start with panels like these: failed and successful logons over time; top source addresses for failures; top targeted accounts; logons outside working hours; and new accounts or changes to privileged groups. At Contoso, a sudden peak in failures in the early hours from one address on the time chart, a single targeted account in the table and a success from the same address on the next panel would send an analyst straight to the alert queue.

### The panel people forget: data health

Every dashboard depends on the logs actually arriving. If the domain controller stopped forwarding at midnight, a failed-logon chart will show a calm, flat line, which looks like good news. A **data health** panel prevents this by listing, for each source, the last time an event arrived. A source that has gone quiet stands out, and a source that has gone quiet is itself a finding to report to the system's owner. Put this panel on the first dashboard you build, not the last.

### Keeping dashboards fast

Each panel runs a search whenever the page loads or refreshes. Many panels over long time ranges on a busy system can slow the SIEM for everyone. Limit time ranges, reuse saved searches instead of copying them, and refresh less often for panels that change slowly. A weekly trend does not need to refresh every ten seconds. If a panel is slow, check whether its search scans more data than it needs: filtering by index and event type at the start of the search is far cheaper than filtering at the end.

### Reports and the numbers that go in them

A **scheduled report** runs a search at a fixed time, such as every Monday morning, and stores or emails the result. Reports provide evidence: for audits and compliance requirements, a saved weekly report of administrator logons is proof that someone looked. Reports also carry the metrics managers ask about, such as mean time to detect (how long from the start of an attack to the first alert) and mean time to respond. Agree the definitions in advance. If "detect" means the moment the attack began for one person and the moment the alert fired for another, the numbers cannot be compared, and a metric that is rewarded tends to be gamed.

### In practice

- A Splunk query behind a "failed logons per hour" panel. Event ID 4625 is the Windows failed logon event:

```text
index=windows EventCode=4625 earliest=-24h
| timechart span=1h count
```

`timechart span=1h count` counts events in one-hour buckets, which gives the time chart its shape.

- A "top targeted accounts" panel:

```text
index=windows EventCode=4625 earliest=-24h
| stats count by Account_Name
| sort - count
| head 10
```

`head 10` keeps only the first ten rows after sorting, so the panel shows the ten accounts with the most failures.

- A data health panel that shows the last time each host sent an event:

```text
index=* earliest=-24h
| stats latest(_time) as last_seen by host
| convert ctime(last_seen)
```

`latest(_time)` finds the newest event per host, and `convert ctime` turns the raw number into a readable date and time. Sort by oldest first to see the quiet hosts at the top.

### Common mistakes

- Filling a dashboard with charts nobody uses.
- Showing counts with no baseline, so no one can tell whether 500 failures is normal.
- Forgetting to mention the time range or time zone.
- Building dashboards on sources that have stopped sending data, with no data health panel to show it.

### Key ideas

- A dashboard answers a question for a particular reader: analyst, manager or auditor.
- Choose the chart by the question: time chart for change, bar chart or table for top items, single number for a target.
- A number needs a baseline to mean anything.
- A data health panel shows which sources have gone quiet, and a quiet source is a finding.
- Limit time ranges and reuse saved searches so dashboards stay fast.
- Scheduled reports are evidence for audits, and metrics need agreed definitions.

### Key terms

- **Dashboard**: a page of saved searches shown as charts and tables.
- **Baseline**: what normal looks like for a metric.
- **Data health**: whether each source is still sending events.
- **Scheduled report**: a search run regularly and delivered or archived.
- **Mean time to detect**: the average time from the start of an attack to the first alert.

## Lesson 5: Onboarding a new log source

Sooner or later someone asks the security team to "add the new HR system to the SIEM". Doing that well takes planning, because a badly onboarded source costs money, fills the index with noise, may expose personal data to people who should not see it, and can fail silently. This lesson walks through the checklist a security team lead expects to see before a new system's logs go live, using a new HR application at Contoso as the example.

### Start with the purpose

Ask first what questions these logs should answer. For the HR application the team might want to detect misuse of administrator accounts and bulk exports of employee records. A source with no use case only costs storage and attention, and an analyst who sees HR events with no related rule has no reason to read them. Writing down the purpose also lets you judge success later, because you can check whether the source helped detect anything. If a year later the source has produced no detections and no investigation has searched it, that is a good reason to ask whether it is worth its storage cost, and the written purpose is what makes that conversation possible.

### Choose which events to send

Applications can write a great deal. Usually the priority is authentication (successes and failures), administrative changes such as roles being granted, errors that suggest an attack or a fault, and access to sensitive data such as an export. Verbose debug output is rarely worth sending. Deciding this together with the application owner is useful, since they know which actions matter. If the application does not log something important, such as who exported a report, the first finding of the onboarding is that the application needs to change.

### Choose the method

The collection methods from lesson 2 give the options. A server application can use an agent that reads its log file. An appliance usually uses syslog. A software-as-a-service product uses its API. Prefer a method that encrypts data in transit and confirms receipt, so that logs cannot be read or silently lost on the way. Open the firewall only for the specific addresses and ports needed. Also decide who receives the data: logs sent straight to the SIEM's collector are easier to secure than logs relayed through several intermediate servers, each of which is another place where events can be delayed, changed or dropped. Write down which team looks after the agent or connector, because when a software update breaks it, someone has to be responsible for fixing it.

### Protect sensitive data

Logs often contain more than their authors intended: employee numbers, email addresses, session tokens or even passwords typed into a URL. Once in the SIEM, they can be read by every analyst who can search that index. Decide before onboarding what must be masked or removed, and restrict who can search the index using **role-based access control**, which gives each user a role and ties permissions to the role. Also check data protection obligations that may limit how long personal data may be kept or where it may be stored.

### Check parsing and time

A source is not onboarded until its events are parsed correctly. Send a few sample events and check that the important fields appear: user, source address, action, outcome. Check that the time zone is right and the host's clock is synchronised with NTP. Map the fields to the schema your platform uses (lesson 6). Parsing problems are the most common reason a source is "connected" and yet useless. Compare at least one event in the SIEM with the original line in the application's own log: the user, address and time should match exactly. If the HR application writes its time in local time without a zone marker, the parser needs to be told which zone, or every event will land hours away from the truth.

### Plan volume and retention

Estimate how many events per day the source will produce, either from a test period or from the application's vendor, and check the number against the licence or storage budget. Then set **retention**, the length of time events are kept. Retention should match company policy and any legal or regulatory requirement, and longer retention costs more, so a common arrangement keeps recent data in fast storage and older data in cheaper storage. For the HR application the team might keep 90 days where searches are quick and the rest of the year in cold storage, since most investigations look at recent events. Remember that deleting data is a decision too: once events pass retention they cannot be searched, so an incident discovered late may have no evidence left.

### Test, then monitor

Prove it works by generating known events: for example three failed logons and one successful one, and an export. Find them in the SIEM and confirm the fields and timestamps match what you did. Only then call the source onboarded. Finally, add a health alert that fires when the source sends nothing for longer than expected, and record an owner to contact. Without this, a feed that breaks after a software update can stay broken for weeks before anyone notices.

### In practice

- Keep a short onboarding record in the ticket:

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

- Verify that the new source is parsed, by counting its events by the fields you care about:

```text
index=hr sourcetype=hr:audit earliest=-1h
| stats count by event_action, event_outcome
```

If either column is empty, the parser is not extracting that field, and no rule that uses it will work.

- Finish by building one dashboard panel and one detection from the use case, and attach both to the ticket.

### Common mistakes

- Turning the source on and never checking that the fields parse.
- Letting sensitive data into the SIEM where far more people can read it.
- Not telling the application team that a logging change could break parsing.
- No health alert, so the feed fails quietly and no one notices for weeks.

### Key ideas

- Start from the purpose: the questions and detections the source supports.
- Choose the events, the method and an encrypted, acknowledged transport.
- Check for sensitive data and restrict who can search it.
- Confirm parsing and time before calling the source done.
- Plan volume and retention against licence, storage and policy.
- Test with known events, then add a health alert and a named owner.

### Key terms

- **Onboarding**: connecting a new source and proving its data is usable.
- **Use case**: a specific question or detection a source supports.
- **Retention**: how long events are kept.
- **Role-based access control**: limiting what each user can search or see.

## Lesson 6: Data models and schemas: ECS, OCSF and ASIM

Lesson 2 showed that normalisation gives every source the same field names. A **data model**, also called a **schema**, is the published agreement about what those names and values are. Choosing one means detections and dashboards written for one source keep working when a different source, or even a different product, is added. This lesson explains why a schema is needed, what one contains, and how the four you will meet most often (ECS, OCSF, ASIM and Splunk's CIM) compare.

### Why one name for one thing matters

Suppose Contoso has three sources that all record a failed logon. The Windows event stores the account in `TargetUserName` and the address in `IpAddress`. The VPN log calls them `user` and `client_ip`. A cloud identity service uses `userPrincipalName` and `ipAddress`. A detection that looks for ten failures from one address must know all three spellings. Each new product adds another variation, and the rule becomes long, fragile and easy to get wrong.

With a schema, each source is mapped once, at the time it is onboarded, to a standard name such as `source.ip`. Every detection and dashboard then uses only the standard names, and a new source that has been mapped works with all of them at once. The work moves from every rule to one mapping per source.

### What a schema contains

A schema defines three things. The first is **field names**, such as `user.name`. The second is **types**: an address is an IP address, not free text, and a count is a number, which allows the platform to compare and sort it correctly. The third is **categories** of event, such as authentication, network session or process creation, so that a rule can ask for "all authentication failures" without knowing which products supply them. Many schemas also say how a value should be written, for example that the outcome of a logon is either success or failure, not "OK", "denied" or "0x0".

### The Elastic Common Schema

The **Elastic Common Schema (ECS)** is the field set used by the Elastic stack. Its fields are grouped by topic and written with dots: `@timestamp`, `source.ip`, `user.name`, `host.name`, and the event fields `event.category`, `event.action` and `event.outcome`. A failed logon is recorded with `event.category` set to authentication and `event.outcome` set to failure, whichever product produced it. Elastic's ingest integrations map common products to ECS for you, and you can write your own mapping for others. The schema also says what values are allowed. `event.category` takes values from a fixed list such as authentication, network, process and file, and `event.outcome` is success, failure or unknown, so a rule can rely on the spelling and never has to cover "denied", "fail" and "0" as well.

### The Open Cybersecurity Schema Framework

The **Open Cybersecurity Schema Framework (OCSF)** is an open, vendor-neutral schema developed by a group of security vendors, with AWS and Splunk among those who started it. It organises events into **categories**, such as Identity and Access Management, Network Activity or Findings, and each category contains **classes**, such as Authentication, which has a numeric identifier. A class lists the attributes an event of that type carries. OCSF is the format Amazon Security Lake uses for the data it stores, so a team that uses that service will read OCSF whether it chooses to or not.

### Microsoft Sentinel's ASIM

The **Advanced Security Information Model (ASIM)** is Microsoft Sentinel's normalisation layer. It defines schemas for event types, including Authentication, DNS Activity, Network Session, Process Event and others, and it provides **parsers** that map each source to a schema. A parser is a saved function: given the raw table, it returns the same data under the standard names. Analysts write one query against the Authentication schema and it reads every source that has a parser, including ones added after the query was written. Sentinel can apply parsers when you run a query, which leaves stored data untouched and lets you fix a parser later, or when data is ingested, which makes queries faster.

### Splunk's Common Information Model

Splunk's **Common Information Model (CIM)** serves the same purpose. It defines data models such as Authentication and Network Traffic, each with standard fields. To fit a source into the model you give its data the right tags and field names, and then searches against the model, including those in Splunk Enterprise Security, work across every source that fits. In Splunk the connection happens through tags: a source type that is tagged as authentication and has fields named `user`, `src` and `action` appears in the Authentication data model automatically. This means Contoso's analysts can use the same dashboard for Windows, Linux and VPN logons, so long as each source type was fitted to the model when it was onboarded.

### What a schema cannot fix

A schema is a naming agreement, not a data repair. If a log never recorded the user name, mapping cannot invent one, and the standard field stays empty. Rules written on standard names then miss that source without any error. This is why you test each mapping by searching for known test events under the normalised names, and why you monitor for empty fields after a vendor changes its log format. A simple check is to count how many events in each source have the field empty: a sudden rise from almost none to nearly all is the sign that a format change broke the parser.

### In practice

- The same failed logon from two sources, before and after mapping to ECS-style names:

```text
Raw Windows event:   TargetUserName=jsmith  IpAddress=192.0.2.15  EventID=4625
Raw VPN log:         user=jsmith  client_ip=192.0.2.15  result=denied

Normalised fields:   user.name=jsmith
                     source.ip=192.0.2.15
                     event.category=authentication
                     event.outcome=failure
```

- A detection written against the normalised fields works for both sources. In Elastic's ES|QL:

```text
FROM logs-*
| WHERE event.category == "authentication" AND event.outcome == "failure"
| STATS failures = COUNT(*) BY source.ip, user.name
| WHERE failures > 10
```

`FROM logs-*` reads every index that matches the pattern, the first `WHERE` keeps authentication failures, `STATS` counts them per address and user, and the last `WHERE` keeps only pairs with more than ten.

- When onboarding a source (lesson 5), map its fields to the schema your platform uses and record the mapping in the ticket. Check it by searching for a test event under the normalised names, not the raw ones.
- If you move data between tools, check whether both sides use the same model. If not, plan a field mapping instead of hoping the names match.

### Common mistakes

- Mapping only some of the sources, so a detection written on normalised fields silently misses the rest.
- Mapping a field to the wrong meaning, for example treating the destination address as the source.
- Letting the schema drift: a vendor changes its log format, the parser breaks, and the field goes empty without anyone noticing.
- Discarding the raw event after normalising it.

### Key ideas

- A schema is an agreed set of field names, types and event categories, so one rule works across many sources.
- ECS, OCSF, ASIM and Splunk's CIM are the four you will meet. They solve the same problem for different platforms.
- Each source is mapped once, when it is onboarded.
- ASIM parsers can run at query time or at ingest time.
- A schema cannot supply data the log never recorded, so test mappings and watch for empty fields.
- Keep the raw event next to the normalised fields.

### Key terms

- **Schema / data model**: an agreed set of field names, types and event categories.
- **ECS**: Elastic Common Schema, used in the Elastic stack.
- **OCSF**: Open Cybersecurity Schema Framework, a vendor-neutral security schema.
- **ASIM**: Advanced Security Information Model, Microsoft Sentinel's normalisation layer.
- **CIM**: Splunk's Common Information Model.
- **Parser**: code that turns a raw log line into named fields.
