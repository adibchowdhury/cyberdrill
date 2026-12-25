# Module 30: Logging Fundamentals

Phase 4 turns from preventing attacks to noticing them. Everything in monitoring and detection rests on one thing: records of what happened. This module covers why logs matter, which sources deserve your attention first, how log formats and syslog work, why clocks and retention decide whether logs are usable, and how to stop an attacker from erasing or editing the evidence. It focuses on defence: building a logging standard for systems you are responsible for.

## Lesson 1: Why logs are the defender's memory

On Monday morning the owner of Alder & Finch, the accounting firm from earlier modules, asks the IT team a simple question: did anyone get into the file server over the weekend? A client has reported receiving a strange email that quoted a figure from a private spreadsheet. The server looks normal. Nobody saw anything. Whether the team can answer depends entirely on whether the server and the systems around it recorded what happened. By the end of this lesson you will be able to explain what a log is, what questions it must answer, and why the answer to the owner's question is usually "we can tell you, but only if we planned for it".

### What a log is

A **log** is a record that says something happened, with the time it happened. Each record is an **event**: a person signed in, a firewall blocked a connection, a service stopped, a file was deleted. Computers write events constantly and mostly nobody reads them. They matter on the day something goes wrong, because they are the only record of the past. A system without logs has no memory: you can see what it looks like now, but not what was done to it.

Logs are written by every layer of an organisation's technology: operating systems, applications, network devices such as firewalls and switches, security tools such as antivirus and endpoint detection, and cloud services. Each one sees a small part of the picture. A firewall knows that a connection came from outside at 02:14. The file server knows that an account opened a folder at 02:16. The identity system knows how that account signed in. No one of them tells the whole story, which is why the skill of the defender is **correlation**: combining events from different sources, lined up by time and shared details such as an address or account name, into one account of what happened.

### What logs are used for

The same records serve several jobs. **Detection** is the first: a rule watches the stream and raises an alert when it sees a pattern, such as fifty failed sign-ins in a minute. **Investigation** comes after an alert or a report, when you reconstruct what happened and in what order. **Troubleshooting** is the everyday job: why did that service fail at midnight? **Accountability** means knowing who did something, which discourages misuse and settles disagreements. And **compliance** means proving to an auditor or a customer that a control, such as "we review administrator activity", really works.

### The five questions

When you read a log as an investigator you are trying to answer five questions. **Who** did it, meaning which account. **What** did they do, and with what result: success or failure. **When** did it happen. **Where from**: which device or address. And **what changed**: a file, a setting, a permission. A log entry is useful if it carries the fields to answer these. The minimum is a time, the source system, an account, an action and an outcome. An entry that says only "error 5" fails all five questions, and so does one with the time missing. When you judge a log source, test it against this list.

### Time inside the attacker's visit

Defenders measure one number often: **dwell time**, the length of time an attacker is inside a network before being found. Attackers are commonly in for days or months, and the longer they stay, the more they can take. Logging shortens dwell time in two ways. It gives detection rules something to watch, so the visit is noticed sooner. And it gives investigators something to look back through, so that once you find one compromised machine you can work out when the attacker first arrived and where else they went. Without a record from three months ago, you may know that you were breached and still not know how much was lost.

### Logging has costs, and limits

More is not automatically better. Logs take storage, network bandwidth and above all analyst attention: a million events nobody reads protects nobody. They can also contain private information such as usernames, addresses and sometimes passwords typed into the wrong field, so they need protecting like any sensitive data. The goal is therefore the right events, kept long enough and protected, as the rest of the module shows. Two published guides help you plan: NIST SP 800-92, the *Guide to Computer Security Log Management*, and the Audit and Accountability (AU) family of controls in NIST SP 800-53. Finally, logs can be evidence. If they may be used in a disciplinary or legal case, handle them with care and follow your organisation's evidence process, because altered or unexplained logs lose their value.

### In practice

Read some real log lines and test them against the five questions. On a Linux server, show the last hour of sign-in events for the SSH service. `-u ssh` selects the service (it is `sshd` on some distributions), `--since` limits the time, and `--no-pager` prints straight to the screen:

```bash
sudo journalctl -u ssh --since "1 hour ago" --no-pager | tail -n 20
```

On a Windows server, from an elevated PowerShell prompt, show the five latest failed sign-ins. Event ID 4625 is "an account failed to log on", and the second line picks the fields to show:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 5 |
    Select-Object TimeCreated, Id, Message
```

For each line ask which fields answer who, what, when and where from, and which are missing. Then take a past incident, or a case study from earlier modules, and list which logs would have shortened it. That list is the start of a logging standard, which is where the module goes next.

### Common mistakes

- Treating logs as something to look at only after a breach.
- Assuming a security tool "keeps logs" without checking what it records and for how long.
- Logging everything with no plan, then being unable to search it.
- Forgetting that logs can hold sensitive data such as usernames, addresses and sometimes secrets.

### Key ideas

- A log is a timestamped record of an event, and without logs an investigation is guesswork.
- Logs serve detection, investigation, troubleshooting, accountability and compliance.
- A useful entry answers who, what, when, where from and what changed.
- Correlation across sources is needed because no single log tells the whole story.
- Good logging shortens dwell time; the goal is the right events, kept long enough and protected.

### Key terms

- **Log**: a recorded event with a time and details.
- **Event**: something that happened, such as a logon or a firewall block.
- **Correlation**: combining events from different sources to see one story.
- **Dwell time**: how long an attacker stays undetected.

## Lesson 2: What to log: sources and priorities

Alder & Finch has decided to take logging seriously, and the first meeting goes badly. The systems administrator offers to turn on every log everywhere. The result would be millions of lines a day, a storage bill nobody has budgeted, and an analyst who cannot find anything. You cannot collect everything on the first day, and you should not try. This lesson teaches how to decide, by ranking log sources by how much they reveal about an attack and covering the most valuable first.

### Start from how attacks work

The ranking comes from how real intrusions unfold. Most involve a **stolen or misused account**: the attacker phishes a password, guesses one, or reuses one from another breach, and then signs in like an ordinary user. They then move between machines, reach a system with valuable data and take it or lock it. At each step they leave traces somewhere: a sign-in, a network connection, a new process, a file read. A good priority list puts first the places where those traces are clearest and cheapest to keep.

For most organisations the order is the following, and the diagram shows how events from each source travel to storage.

1. **Identity**: domain controllers (the servers that sign users in to a Windows network), the single sign-on provider, and VPN and multi-factor authentication (MFA) logs. Because account misuse is so common, these answer the question "who signed in, from where, and did anything change about their access".
2. **Perimeter and network**: firewalls, VPN gateways, web proxies and **DNS** logs. DNS is the directory that turns names into addresses, so its logs show which names every device tried to reach, including malicious ones.
3. **Endpoints and servers**: Windows Security events, Sysmon (a free Microsoft tool that records detailed process and network activity), Linux authentication and audit logs, and alerts from endpoint detection and response (EDR) software.
4. **Key applications and data stores**: web servers, databases and business-critical applications such as the accounting system.
5. **Email and cloud**: the mail gateway and cloud audit logs, for example AWS CloudTrail, Microsoft Entra ID sign-in logs and Azure Activity logs.

{{visual:log-sources-to-storage}}

Follow one source in the diagram from left to right: it is collected, parsed into named fields, then stored first in fast "hot" storage and later in cheaper archive storage.

### Choose events, not every line

Within a source, you do not need every line, only the events that matter. For identity those are successful and failed sign-ins, password and MFA changes, and changes to roles and group membership. For a firewall, the blocked connections and the allowed traffic into your most sensitive zones. For a server, the creation of accounts and services, and the running of administrative tools. Picking events keeps volume down and detection quality up.

To justify and organise the choices, use published guidance. **MITRE ATT&CK** lists techniques attackers use and, for each, the **data sources** that reveal it, so you can say "we log process creation because it exposes these twenty techniques". The CIS Controls include an Audit Log Management control, and CISA and the UK NCSC publish logging guidance you can use as a baseline instead of inventing your own.

### Visibility gaps

A **visibility gap** is something important that is not being logged. Some are accidents, such as a server nobody added to the collector. Others are limits of the equipment: an old appliance may be unable to send logs at all. Do not leave a gap unmarked. Either isolate that device from the rest of the network, or log the network traffic to and from it instead, so you can still see what it does. List the known gaps in your documentation, so that "we cannot see this" is a decision someone owns and not a surprise. A gap that is written down can be reviewed when the device is replaced; one that is not written down is rediscovered during an incident.

### The logging standard

Write the decisions down in a **logging standard**: for each source, which events are collected, who owns the source, where the logs go and how long they are kept. The owner matters most. When a log source stops sending, which happens whenever someone changes a configuration, the standard says whose job it is to notice. A source without an owner tends to fail unnoticed for months. The standard should also say how long each source's logs are kept, which the next lessons explain, and who may read them, because logs hold personal data.

### A sensible first month

For Alder & Finch, a realistic plan is to do the first two priorities properly before touching the rest. In week one, collect sign-in events from the domain controllers and the single sign-on service, and confirm that you can answer "who signed in to this account, from which address, in the last day". In week two, add the firewall, the VPN and the DNS resolver, so you can see where each device tried to connect. Only then add servers and laptops, with a short list of events each, followed by the accounting application and the cloud audit trail. After every addition, test by performing a harmless action, such as a failed sign-in with a test account, and finding it in the central store. A source you have not tested is a source you only hope is working, and the weekend an incident happens is the wrong time to find out.

### In practice

A simple priority table for a small company might look like this. The numbers in the "Key events" column are Windows event IDs: 4624 and 4625 are successful and failed sign-ins, 4720 is an account created, 4728 and 4732 are additions to security groups, and 1102 is the Security log being cleared.

```text
Priority  Source                  Key events                          Owner
1         Domain controllers      4624/4625/4720/4728/4732/1102       Windows team
1         SSO and MFA             sign-ins, MFA changes, role grants  Identity team
2         Firewall and VPN        denies, VPN logons, config changes  Network team
2         DNS resolvers           queries and responses               Network team
3         Servers and laptops     process creation, new services      Endpoint team
4         Web and database apps   errors, logins, admin actions       App owners
5         Cloud audit logs        console logins, policy changes      Cloud team
```

Check how large a Windows server's Security log is and whether it overwrites quickly. `RecordCount` shows how many events it holds now and `LogMode` says what happens when it is full:

```powershell
Get-WinEvent -ListLog Security | Select-Object LogName, MaximumSizeInBytes, RecordCount, LogMode
```

To see whether a source has useful volume, count today's failed SSH logins on a Linux host:

```bash
sudo journalctl -u ssh --since today | grep -c "Failed password"
```

A zero on an internet-facing server is itself worth checking: either it is unusually quiet, or logging is not working.

### Common mistakes

- Starting with the noisiest, least useful source (such as every web request) and missing identity logs.
- Logging only successes, or only failures. Both matter.
- Having no owner for a log source, so nobody notices when it stops.
- Leaving a small default log size that overwrites events in hours on a busy server.

### Key ideas

- Rank sources by what they reveal: identity first, then perimeter and network (including DNS), endpoints and servers, key applications, email and cloud.
- Collect chosen events within each source, not every line.
- MITRE ATT&CK data sources, CIS Controls and agency guidance give a defensible baseline.
- Name visibility gaps and isolate or compensate for them.
- A logging standard records source, events, owner, destination and retention.

### Key terms

- **Log source**: a system or device that produces logs.
- **Visibility gap**: something important that is not being logged.
- **Baseline**: a starting set of settings or events to collect.
- **Logging standard**: a written rule for what is logged, where it goes and how long it is kept.

## Lesson 3: Log formats, syslog and structured logs

Once logs are flowing, Alder & Finch's analyst finds that every system writes its events differently. The Linux servers write lines of text. The firewall sends short messages in a different layout. The Windows servers write binary records with numbers where the words should be. To search for one user across all of them she would have to know every format. This lesson explains the common formats and the standard way logs travel, so you can read each one, choose between them, and understand why consistent field names matter.

### Plain text

The simplest log is a line of text per event, with fields in a fixed order. A web server's access log is a typical example: the client address, the time, the request, the response code and the size, separated by spaces. Plain text is easy for a person to read and easy to search with ordinary tools such as `grep`. The cost is that a program has to **parse** it, meaning split each line into named fields using a pattern. If the order changes, or a field contains a space the pattern did not expect, the parsing breaks silently and the fields come out wrong.

### Syslog

**Syslog** is the long-standing standard for sending log messages from Unix systems and network devices to another machine. RFC 5424 defines the modern message format, and RFC 3164 describes the older, looser one that many devices still send. A syslog message carries three things beyond its text: a **facility**, which names the type of source, such as `auth` for sign-in messages or `kern` for the kernel; a **severity** from 0 (Emergency) to 7 (Debug); and the text. The facility and severity are combined into one number at the start of the message called the **priority**, written in angle brackets, by multiplying the facility number by 8 and adding the severity.

Here is a message in the RFC 5424 style, using a documentation address:

```text
<38>1 2026-12-16T09:15:02Z host1 sshd 812 - - Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2
```

The `<38>` is the priority: facility 4 (auth) times 8 is 32, plus severity 6 (informational) gives 38. After it come the version, the time, the host name, the program (`sshd`) and its process number, two fields left empty, and then the message: someone tried to sign in as a user called `admin` that does not exist, from 192.0.2.44.

### How syslog travels

The way messages cross the network matters as much as the format. Syslog has commonly been sent over **UDP** on port 514. UDP has no acknowledgement, so if the network is busy or the receiver is down, messages vanish and nobody knows. Sending over **TCP**, which does confirm delivery, avoids that. To protect the content from eavesdropping and tampering on the way, syslog can also run inside **TLS**, which RFC 5425 defines, conventionally on TCP port 6514. For anything important, prefer TCP with TLS. Logs often carry usernames and addresses, so sending them in the clear across a network you do not control is a leak of its own.

### Windows events

Windows does not use syslog. It records events in a binary format called **EVTX**, in channels such as Security, System and Application. Each event has a numeric **event ID** that says what kind of event it is (4625 means a failed logon, for example) and structured XML fields underneath. You read them in Event Viewer or with PowerShell, or you forward them to a central collector with an agent or with Windows Event Forwarding, a built-in feature that has Windows machines send events to a collector server.

### Structured logs and normalisation

A **structured log** stores each field by name instead of by position, usually as **JSON**, a text format of `"name": "value"` pairs. The syslog line above and a JSON version of the same event hold the same facts, but the JSON can be searched for `src_ip` directly, with no pattern to maintain, and it stays correct when fields are added. Some security products send in fixed vendor formats such as **CEF** (Common Event Format) or **LEEF**, which a **SIEM** (security information and event management system, the platform that collects, searches and alerts on logs) can parse.

The final step is **normalisation**: mapping each source's field names onto common names, so one search works across all of them. If the firewall calls it `src`, the proxy `client` and Windows `IpAddress`, a search for one attacker address must name all three, unless the SIEM has renamed them to `src_ip`. Where you control the naming, agree it early.

### In practice

Send a test message through the system logger and find it again. `-p auth.notice` sets the facility and severity, and `-t` sets a tag to search for:

```bash
logger -p auth.notice -t drilltest "test message from logging lab"
sudo journalctl -t drilltest --since "5 minutes ago" --no-pager
```

Compare the same failed sign-in as free text and as JSON, and decide which is easier to filter:

```json
{"time":"2026-12-16T09:15:02Z","host":"host1","app":"sshd","action":"login","outcome":"failure","user":"admin","src_ip":"192.0.2.44"}
```

On a Linux host, rsyslog can forward all messages to a central server over TLS. This sketch of the forwarding rule sends everything to port 6514 over TCP with TLS (`gtls`) and checks the server's certificate name. The certificates and the global trust settings are not shown, and come from your own set-up:

```text
*.* action(type="omfwd" target="logs.example.internal" port="6514" protocol="tcp"
           StreamDriver="gtls" StreamDriverMode="1" StreamDriverAuthMode="x509/name")
```

After setting this up, send a `logger` test message and confirm it arrives on the central server. Never trust a forwarding set-up you have not tested end to end.

### Common mistakes

- Sending logs over UDP for important sources and silently losing events.
- Forwarding logs in clear text across untrusted networks.
- Changing a log's field names or order and breaking the parser.
- Logging passwords, tokens or card numbers inside application messages.

### Key ideas

- Plain text is readable but needs parsing, which breaks when the layout changes.
- Syslog messages have a facility, a severity and text; priority is facility times 8 plus severity.
- Prefer syslog over TCP with TLS (conventionally port 6514) to UDP 514, which can lose messages.
- Windows uses EVTX with numeric event IDs and is forwarded by an agent or Windows Event Forwarding.
- Structured JSON logs and normalised field names make searching across sources reliable.

### Key terms

- **Syslog**: a standard protocol and message format for sending logs.
- **Facility and severity**: the source type and importance of a syslog message.
- **Structured log**: a log stored as named fields, often JSON.
- **Normalisation**: mapping fields from different sources to common names.

## Lesson 4: Time synchronisation and retention

When Alder & Finch finally reconstructs the weekend, the timeline will not line up. The firewall says the suspicious connection arrived at 02:14. The file server says the folder was opened at 02:09, five minutes before the connection that must have caused it. Either the story is wrong or one of the clocks is. This is the first of two settings that turn a pile of logs into a usable record: accurate clocks. The second is keeping logs for long enough to be useful. This lesson covers both.

### Why clocks matter

An investigation depends on **order**: what happened first, and what followed. If two servers disagree about the time by five minutes, events from the two sources cannot be put in order, and conclusions drawn from the order may be wrong. Every system that produces logs therefore needs a clock set to the same correct time.

The protocol for this is **NTP**, the Network Time Protocol, which runs on UDP port 123. The usual design is a small number of trusted internal time servers that synchronise with reliable external sources, with everything else on the network synchronising from them. On Linux the time service is commonly **chrony** or systemd-timesyncd, and on Windows it is the Windows Time service, known as **W32Time**. In an Active Directory domain, computers take their time from a domain controller, and the domain controller holding the **PDC emulator** role in the forest root domain is, by default, the best time source for the whole forest. Time affects sign-in too: Kerberos, the authentication protocol Active Directory uses, rejects a request by default when the clocks of the two sides differ by more than five minutes, so a clock problem can appear as a sign-in problem.

Two practices keep time trustworthy. First, record logs in **UTC**, Coordinated Universal Time, the common world reference, or at least record the time zone with every entry, and use an unambiguous format such as ISO 8601 or RFC 3339, for example `2026-12-16T09:15:02Z`, where the `Z` means UTC. Logs in mixed local times, with daylight saving changes on top, are a reliable source of errors in timelines. Second, **monitor drift**, the slow movement of a clock away from true time. A system that falls out of sync should raise an alert, because drift ruins evidence and attackers sometimes alter clocks to confuse the record. Remember the devices people forget: network equipment, cameras and appliances often have no time service configured at all.

### What retention is

**Retention** is how long you keep logs before deleting them. The right period comes from three inputs. The first is how long it takes to discover a problem. Intrusions are often found months after they began, and a log that you have already deleted cannot help. The second is your organisation's own policy. The third is legal or contractual rules. As one example of the third, PCI DSS, the standard for organisations handling payment cards, requires keeping audit log history for at least 12 months, with the most recent three months immediately available for analysis. Other rules differ, so check the ones that apply to you.

Retention has a counterweight in **privacy**. Logs hold personal data, and keeping them forever is a risk of its own. The principle is to keep what you need, protect it, and delete it when the period ends.

### Storing logs in tiers

Keeping everything in fast search storage is expensive, so organisations use tiers. **Hot** storage holds recent logs, for example the last one to three months, where searches return in seconds. **Warm or cold** archives hold older logs in cheaper, slower storage, to be restored when needed. When the retention period ends, the logs are deleted. This arrangement meets a twelve-month rule without paying for twelve months of fast search. The trade-off is time: restoring a cold archive can take hours, so an investigator who needs last spring's logs should know in advance how long that takes and who is allowed to ask.

### Capacity planning

Retention only works if the storage exists, so estimate it. Multiply the events per second by the average size of an event, then by the seconds in a day, then by the days you keep. The estimate is rough, and compression helps, but it tells you whether the plan is an affordable one or a hopeful one. Remember that events per second varies: a Monday morning, when everyone signs in at once, or a day with an attack in progress, can multiply the rate several times, so leave headroom instead of sizing for the average. Do this before agreeing a retention period with the business, not after the disks are full.

### In practice

Check time synchronisation on Windows: the first command shows the state of the service and the last sync, and the second names the source it uses.

```powershell
w32tm /query /status
w32tm /query /source
```

On Linux with systemd, `timedatectl` shows whether the clock is synchronised, and on a machine running chrony, `chronyc tracking` shows how far off it is:

```bash
timedatectl status
chronyc tracking
```

Look at the Security log's settings, then read its oldest event to learn how far back you can actually look. If the answer is "two days", the retention you assumed does not exist:

```powershell
wevtutil gl Security
Get-WinEvent -LogName Security -Oldest -MaxEvents 1 | Select-Object TimeCreated
```

A worked storage estimate: 5,000 events a second at an average of 500 bytes each is 2.5 MB a second, which is about 216 GB a day before compression, so a year is tens of terabytes before tiering.

### Common mistakes

- Assuming every device syncs time because "it is on the network", especially network gear, cameras and appliances.
- Mixing time zones in logs and mis-ordering events across sites.
- Setting retention by what storage is available today instead of what investigations and rules require.
- Letting the default Security log size (20 MB on many Windows versions) overwrite old events within hours or days on a busy server.

### Key ideas

- Investigations depend on event order, so all clocks must be synchronised with NTP.
- Log in UTC or record the zone, use ISO 8601 or RFC 3339 times, and alert on drift.
- Kerberos rejects requests when clocks differ by more than five minutes by default.
- Retention comes from investigation needs, policy and legal rules, balanced against privacy.
- Use hot and cold tiers, and estimate capacity from events per second and event size.

### Key terms

- **NTP**: Network Time Protocol, which keeps clocks accurate.
- **Time drift**: a clock slowly moving away from the true time.
- **UTC**: Coordinated Universal Time, the common reference for logs.
- **Retention**: how long logs are kept.

## Lesson 5: Protecting log integrity

Imagine the attacker at Alder & Finch has gained administrator access to the file server. Before leaving, a careful one deletes the server's logs, so that Monday's investigation finds an empty record. The defender's question then becomes: could the logs have survived? If a log lives only on the machine that wrote it, the answer is no, and the attacker has erased the evidence. Protecting logs is part of the design from the start. This lesson explains how to keep logs available and unaltered, and how to notice when someone tries to tamper with them.

### Why attackers go for logs

Attackers who gain administrator or root access often try to clear or change the logs, a technique MITRE ATT&CK lists as T1070, Indicator Removal. It follows a simple logic: the attacker's actions are in the logs, and if the logs go, so does the proof. The consequence is that logs held on a machine cannot be fully trusted once that machine may be compromised. Whatever an attacker with full control can reach, they can change. Cloud services show the same pattern: an attacker with enough rights in an account can try to switch off its audit trail, so those switches are among the settings you alert on.

### Forward logs off the machine

The strongest defence is to **forward logs off the system** to a central collector as events happen. If the file server sends each event to another machine within seconds, the attacker may delete the local copy but cannot recall the copy that has already left. Only the events in the last few seconds before the compromise may be lost. This is why the forwarding and TLS transport in lesson 3 are security controls and not only a convenience.

The central store then becomes one of the most valuable systems you own, and it needs protection to match. Give it separate administrator accounts from the systems it watches, require MFA, limit which networks can reach it, and monitor it. Control **access** in three layers. Few people can read the logs, since they hold sensitive data. Fewer can change retention settings. Nobody can edit past entries. Apply **least privilege**, meaning each person has only the access the job needs, and split duties, so the administrators who run the servers do not also control the logs that record what they did. An administrator who can edit the logs of their own actions is not being watched.

### Make archives tamper-evident

For long-term archives, use storage that cannot be changed. **Write once, read many (WORM)** storage, such as cloud object storage with immutability settings, lets data be written and read but not altered or deleted during its retention period, even by an administrator. Add **integrity checks**: calculate a hash, a fixed-length fingerprint of a file that changes if any byte changes, for each archived file, and keep the hash somewhere else, or sign it with a key. Later, recalculating the hash and comparing proves that the file has not changed. Some systems chain entries together so each entry's hash includes the one before, which makes an edit in the middle visible. Store the hash apart from the file: if both sit in the same folder, an attacker who can change one can change the other.

### Notice tampering

Prevention is not complete without detection. Alert on the signs of tampering. On Windows, event **1102** in the Security log means it was cleared, and event **104** in the System log records that a log was cleared. A stopped logging service is another sign, as is a log source that goes quiet, or a sudden drop in the volume of events. Silence needs to be treated as data: a server that normally sends ten thousand events an hour and suddenly sends none is either broken or being hidden. On Linux, the audit system, `auditd`, can be put into an immutable mode with `-e 2`, which stops its rules being changed until the machine restarts, and `journalctl --verify` checks the journal files for damage.

Last, protect the protection, because a team that trusts its logs without testing them is trusting a single point of failure. The log platform needs its own backup, and you need to test that a restore works, because a log archive you cannot restore is not an archive.

### In practice

Search for cleared logs on a Windows server. The first command looks for the Security log being cleared (1102), the second for another log being cleared (104); `-ErrorAction SilentlyContinue` stops an error if there are no such events, which is the good outcome:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=1102} -MaxEvents 5 -ErrorAction SilentlyContinue
Get-WinEvent -FilterHashtable @{LogName='System'; Id=104} -MaxEvents 5 -ErrorAction SilentlyContinue
```

On Linux, check the journal's integrity and whether it is stored on disk. If `/var/log/journal` does not exist, the journal may be kept only in memory and lost at every reboot:

```bash
sudo journalctl --verify
ls -ld /var/log/journal
```

Hash an archived log and verify it later. Store the `.sha256` file on a different system from the archive:

```bash
sha256sum auth-2026-12-15.log.gz > auth-2026-12-15.log.gz.sha256
sha256sum -c auth-2026-12-15.log.gz.sha256
```

Then write the protection section of your logging standard: where logs are forwarded, who can read them, who can delete them, how archives are made immutable, and which alerts fire if a source goes quiet.

### Common mistakes

- Keeping logs only on the machine that produced them.
- Letting the same administrators who run servers also control and delete the central logs.
- Never checking that a log source is still sending, so a silent gap goes unnoticed for weeks.
- Storing the hash next to the file it protects, where an attacker could change both.

### Key ideas

- Attackers with administrator access try to clear logs (T1070), so local logs cannot be fully trusted.
- Forward logs to a central collector as events happen, and protect that collector as a high-value system.
- Use least privilege and split duties so monitored people do not control the logs.
- Use immutable (WORM) storage and separately stored hashes to make archives tamper-evident.
- Alert on cleared logs (events 1102 and 104), stopped services and sources that go quiet.

### Key terms

- **Log integrity**: confidence that logs have not been altered or deleted.
- **Immutable storage**: storage that cannot be changed or deleted during its retention period.
- **WORM**: write once, read many.
- **Indicator removal**: an attacker technique of deleting or altering evidence.

## Lesson 6: Log pipelines and cost

A year into its logging project, Alder & Finch receives two surprises on the same day. The monthly bill from the log platform has doubled, and an analyst finds that a detection for failed sign-ins has not matched anything for three weeks because a software update changed the format of the events and they stopped parsing. Both problems come from the same place: the **log pipeline**, the path an event takes from its source to storage and search. This lesson explains its stages, and how to design it so that logs arrive, stay readable and remain affordable.

### The stages

An event passes through several stages on its way. **Collection** is the first: an agent on the machine, a syslog receiver, or a call to a service's API gets the event. **Transport** moves it across the network, normally protected by TLS. **Parsing** splits the raw text into named fields, and **normalisation** maps those fields onto common names, as lesson 3 described. **Enrichment** adds context the event did not carry, such as the owner of the asset that produced it or the country of an address. **Routing** decides where the event goes next: the fast search platform, a cheap archive, or both. Finally **storage** holds it.

Many designs place a **collector or forwarder** between the sources and the platform. It receives events from many sources, and does the filtering, buffering and routing in one place. The buffer is the part that saves you in an outage: if the platform is down for an hour, the collector holds the events and sends them when it returns, instead of losing them.

### Volume is not value

Most log platforms charge by the amount of data collected or stored, so decisions made in the pipeline appear directly in the bill. The key idea is that **volume is not value**. A few sources, such as authentication, endpoint process creation, DNS and firewall denies, carry most of the detection value. A great deal of the volume comes from debug messages and routine health checks that no detection ever uses.

So the discipline is to trim at the pipeline, not by turning logging off at the source. Drop duplicate and empty events, remove fields nobody uses, and send high-value events to fast, searchable storage and bulk data to cheaper storage. Switching off logging at a source is a blunt change that is easily forgotten and removes data permanently. Trimming in the pipeline can be reviewed and reversed. Test every filter on a copy of the data first, to be sure it does not remove something a detection needs.

### Tiers and retention revisited

Tiered storage, from the previous lesson, is where much of the saving comes from. Recent data, perhaps the last 30 to 90 days, stays in the fast tier where analysts search it. Older data moves to cheap archive storage that is slower to search, but meets the retention rule. Keep the retention period your policy and regulations require, and no longer. A practical way to choose the line is to look at how far back investigations actually reach. If nobody has needed logs older than 60 days in a year of cases, the hot tier does not need 180 days, although the archive still has to meet the legal period. Revisit the split once a year, as the sources and the bill change.

### Watching the pipeline itself

The pipeline is a system that can fail, so measure it. Track the **ingestion** of each source per day. A sudden rise can mean a misconfigured device logging in debug mode, or an attack generating events. A sudden drop can mean a broken source, or an attacker who has switched logging off. Alert when a source goes quiet for longer than is normal for it.

Parsing failures are quieter and more dangerous. If a source changes its format, perhaps after an update, and the parser no longer understands it, events still arrive but as raw text. Detections that rely on fields such as `user` or `src_ip` silently stop matching. Nothing visibly breaks, and protection ends. Watch for events that failed to parse, and check detections against sample logs after any software update.

Because the pipeline configuration decides what you can see, treat it as code. Keep it in version control, review changes before they go live, and test with sample logs before deploying. That way a change that removes an important event is caught by a colleague and not by an incident.

### In practice

Make a table of every log source with its daily volume, the detections or investigations that use it, and how long it is kept. A source with high volume and no use is a candidate to trim; a source with low volume and high use is one to protect.

Check for quiet sources. In any platform the idea is the same: for each source compare the time of its last event with now, and alert if the gap exceeds what is normal for that source. A domain controller that has sent nothing for ten minutes needs attention, while a backup server that logs once a night does not.

Test a filter before applying it. For example, you may drop successful health-check requests from a load balancer, because they number in the millions and show nothing, but never drop authentication failures. Run the filter on a copy of a day's data and compare which events disappeared.

Finally, forward a sample event and follow it through each stage, checking that its time, host and user fields are correct at the end. Do this again after any change to a source or a parser.

### Common mistakes

- Collecting everything at the highest detail "just in case", then switching sources off in a panic when the bill arrives.
- Filtering by guesswork and removing the events a detection needs.
- Having no alert for a source that stops sending.
- Changing a parser or filter in production without testing.
- Keeping all data in the expensive tier for the whole retention period.

### Key ideas

- A pipeline runs from collection and transport through parsing, normalisation, enrichment and routing to storage.
- A collector between sources and platform filters, buffers and routes in one place.
- Volume is not value: trim and route in the pipeline, never by blindly switching logging off.
- Tiered storage keeps recent data searchable and older data cheap while meeting retention rules.
- Monitor ingestion and parse failures, and manage pipeline configuration like code.

### Key terms

- **Log pipeline**: the path an event takes from source to storage and search.
- **Normalisation**: mapping events from different sources into a common set of fields.
- **Enrichment**: adding context to an event, such as the asset owner.
- **Tiered storage**: keeping recent data in fast storage and older data in cheaper storage.
