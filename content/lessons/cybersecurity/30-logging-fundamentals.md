# Module 30: Logging Fundamentals

Phase 4 turns from preventing attacks to noticing them. Everything in monitoring and detection rests on one thing: records of what happened. This module covers why logs matter, which sources deserve your attention first, how log formats and syslog work, why clocks and retention decide whether logs are usable, and how to stop an attacker from erasing or editing the evidence. It focuses on defence: building a logging standard for systems you are responsible for.

## Lesson 1: Why logs are the defender's memory

A log is a timestamped record that something happened. Without logs, an investigation is guesswork; with them, you can rebuild a timeline.

### Key ideas
- Logs serve several jobs: **detection** (an alert fires on a pattern), **investigation** (what happened, in what order), **troubleshooting** (why did the service fail), **accountability** (who did this) and **compliance** (proving controls work).
- An investigator needs to answer **who, what, when, where from and what changed**. A good log entry carries enough fields to answer them: a time, a source host, an account, an action and an outcome.
- Logs are produced by many layers: operating systems, applications, network devices, security tools and cloud services. No single log tells the whole story, so you correlate across them.
- **Dwell time** is how long an attacker is inside before being found. Good logging shortens it, because there is something to detect and something to look back through.
- Security logging has a cost: storage, network, analyst attention and, for some data, privacy risk. The goal is **the right events, kept long enough and protected**, not everything.
- NIST SP 800-92, *Guide to Computer Security Log Management*, is the standard reference for planning log management. NIST SP 800-53 has an Audit and Accountability (AU) control family that covers the same ground.
- Logs are evidence. If they may be needed in a legal or disciplinary case, handle them carefully and follow your organisation's evidence process.

### In practice
- Read the opening lines of a real log. On a Linux host, view recent authentication events:

```bash
sudo journalctl -u ssh --since "1 hour ago" --no-pager | tail -n 20
```

- On Windows, pull the last few failed logons from the Security log (needs an elevated prompt):

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 5 |
    Select-Object TimeCreated, Id, Message
```

- For each line, ask the five questions. Which fields answer who, what, when, where from? Which are missing?
- Look at a past incident (or a case study) and list which logs would have shortened it.

### Common mistakes
- Treating logs as something to look at only after a breach.
- Assuming a security tool "keeps logs" without checking what it records and for how long.
- Logging everything with no plan, then being unable to search it.
- Forgetting that logs can hold sensitive data such as usernames, addresses and sometimes secrets.

### Key terms
- **Log**: a recorded event with a time and details.
- **Event**: something that happened, such as a logon or a firewall block.
- **Correlation**: combining events from different sources to see one story.
- **Dwell time**: how long an attacker stays undetected.

## Lesson 2: What to log: sources and priorities

You cannot collect every log on day one. Rank sources by how much they tell you about an attack, and cover the most valuable first.

### Key ideas
- A practical priority order for most organisations:
  1. **Identity**: domain controllers, the identity provider (single sign-on), VPN and MFA logs. Most attacks involve stolen or misused accounts.
  2. **Perimeter and network**: firewalls, VPN gateways, web proxies and **DNS** logs, which show where systems try to connect.
  3. **Endpoints and servers**: Windows Security events, Sysmon, Linux auth and audit logs, and endpoint detection and response (EDR) alerts.
  4. **Key applications and data stores**: web servers, databases and business-critical apps.
  5. **Email and cloud**: mail gateway logs and cloud audit logs (for example AWS CloudTrail, Microsoft Entra ID sign-in logs and Azure Activity logs).
- Within each source, pick **events, not every line**. For identity: successful and failed sign-ins, password and MFA changes, role changes. For firewalls: denies and allowed traffic to sensitive zones.
- Map events to threats. MITRE ATT&CK lists techniques and the **data sources** that reveal them, which helps justify why you log something.
- Fill **visibility gaps** deliberately. A system that cannot be logged (an old appliance, say) should be isolated or have its network traffic logged instead.
- Start with a baseline from a trusted guide: CIS Benchmarks and Controls (the Audit Log Management control), Microsoft's audit recommendations, and agency guidance such as CISA and the UK NCSC.
- Record decisions in a **logging standard**: source, events, owner, destination and retention.

### In practice
- Build a simple priority table for a small company:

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

Once a source is chosen, its events follow the same path to the SIEM: collected, parsed into fields, then stored hot and cold.

{{visual:log-collection-pipeline}}

- Check how big the Security log is and whether it overwrites quickly on a Windows server:

```powershell
Get-WinEvent -ListLog Security | Select-Object LogName, MaximumSizeInBytes, RecordCount, LogMode
```

- Count how many failed SSH logins happened today on a Linux host, to see whether the source has useful volume:

```bash
sudo journalctl -u ssh --since today | grep -c "Failed password"
```

### Common mistakes
- Starting with the noisiest, least useful source (such as every web request) and missing identity logs.
- Logging only successes, or only failures. Both matter.
- Having no owner for a log source, so nobody notices when it stops.
- Leaving a small default log size that overwrites events in hours on a busy server.

### Key terms
- **Log source**: a system or device that produces logs.
- **Visibility gap**: something important that is not being logged.
- **Baseline**: a starting set of settings or events to collect.
- **Logging standard**: a written rule for what is logged, where it goes and how long it is kept.

## Lesson 3: Log formats, syslog and structured logs

Logs only help if a tool, and a person, can read them. Formats decide how easily events can be searched and compared.

### Key ideas
- **Plain text** lines are easy to read but need parsing. Example: an Apache or nginx access log, with a fixed order of fields.
- **Syslog** is the long-standing standard for sending log messages from Unix systems and network devices. RFC 5424 defines the modern message format; RFC 3164 describes the older, looser one that many devices still send.
- A syslog message has a **facility** (the type of source, such as `auth` or `kern`), a **severity** from 0 (Emergency) to 7 (Debug) and the message text. The facility and severity combine into the message's priority value.
- Syslog commonly travels over **UDP 514**, which can lose messages, or over **TCP 514**. **TLS** transport (RFC 5425) uses **TCP 6514** and protects the logs in transit. Prefer TCP with TLS.
- **Windows** records events in the binary **EVTX** format, with numeric event IDs and structured XML fields. You read them in Event Viewer or PowerShell, or forward them with an agent or Windows Event Forwarding.
- **Structured logs**, usually **JSON**, store each field by name (`user`, `src_ip`, `action`). They are easier to search and less prone to parsing mistakes than free text.
- Some security tools use set formats such as **CEF** (Common Event Format) or **LEEF**. A **SIEM** can parse these and **normalise** fields so one search works across sources.
- Pick one agreed field naming where you can, so `src_ip` means the same everywhere.

### In practice
- Send a test syslog message on Linux and find it again:

```bash
logger -p auth.notice -t drilltest "test message from logging lab"
sudo journalctl -t drilltest --since "5 minutes ago" --no-pager
```

- See the severity levels in a syslog line. A sample (documentation address) as sent in RFC 5424 style:

```text
<38>1 2026-12-16T09:15:02Z host1 sshd 812 - - Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2
```

  The `<38>` is the priority: facility 4 (auth) times 8, plus severity 6 (informational).
- Compare the same event as free text and as JSON, and notice which is easier to filter:

```json
{"time":"2026-12-16T09:15:02Z","host":"host1","app":"sshd","action":"login","outcome":"failure","user":"admin","src_ip":"192.0.2.44"}
```

- Configure a Linux host with rsyslog to forward everything to a central server over TLS. A sketch of the forwarding rule (the certificate and trust settings come from your own setup):

```text
*.* action(type="omfwd" target="logs.example.internal" port="6514" protocol="tcp"
           StreamDriver="gtls" StreamDriverMode="1" StreamDriverAuthMode="x509/name")
```

### Common mistakes
- Sending logs over UDP for important sources and silently losing events.
- Forwarding logs in clear text across untrusted networks.
- Changing a log's field names or order and breaking the parser.
- Logging passwords, tokens or card numbers inside application messages.

### Key terms
- **Syslog**: a standard protocol and message format for sending logs.
- **Facility and severity**: the source type and importance of a syslog message.
- **Structured log**: a log stored as named fields, often JSON.
- **Normalisation**: mapping fields from different sources to common names.

## Lesson 4: Time synchronisation and retention

Two settings turn a pile of logs into a usable record: accurate clocks, and keeping logs for long enough.

### Key ideas
- If two servers disagree by five minutes, you cannot tell which event came first. A timeline across systems needs **synchronised clocks**.
- Use **NTP** (UDP 123) to sync every system to a small set of trusted internal time servers, which in turn sync to reliable external sources. Linux commonly uses **chrony** or systemd-timesyncd. Windows uses the Windows Time service (**W32Time**).
- In an Active Directory domain, clients sync from their domain controller, and the domain controller holding the **PDC emulator** role is the authoritative source for the forest. Kerberos also depends on time: by default it rejects a request when clocks differ by more than **5 minutes**, so bad time also causes sign-in failures.
- Log in **UTC**, or at least record the time zone, using a clear format such as ISO 8601 / RFC 3339 (`2026-12-16T09:15:02Z`). Mixed local times make daylight saving changes a trap.
- Monitor time drift. A system that falls out of sync should raise an alert, because attackers sometimes tamper with time, and drift ruins evidence.
- **Retention** is how long you keep logs. Decide it from three inputs: how long investigations take to start (attackers are often found months later), your company policy, and legal or contractual rules.
- A common pattern is **hot** storage (recent logs, quickly searchable), **warm or cold** archives (cheaper, slower) and then deletion. As an example of a rule, PCI DSS requires keeping audit log history for at least 12 months, with the most recent 3 months immediately available for analysis. Check the rules that apply to you.
- Retention and **privacy** pull in opposite directions: keep what you need, protect it and delete it when the period ends.
- Plan **capacity**: estimate events per day and size per event to see how much storage a retention period needs.

### In practice
- Check time sync on Windows, and see which source it is using:

```powershell
w32tm /query /status
w32tm /query /source
```

- Check time sync on Linux with systemd and with chrony:

```bash
timedatectl status
chronyc tracking
```

- Look at the Security log's current settings, then read the oldest event to find how far back you can look:

```powershell
wevtutil gl Security
Get-WinEvent -LogName Security -Oldest -MaxEvents 1 | Select-Object TimeCreated
```

- Work out a rough storage need: 5,000 events a second, at an average of 500 bytes each, is about 2.5 MB a second, or roughly 216 GB a day before compression.

### Common mistakes
- Assuming every device syncs time because "it is on the network", especially network gear, cameras and appliances.
- Mixing time zones in logs and mis-ordering events across sites.
- Setting retention by what storage is available today instead of what investigations and rules require.
- Letting the default Security log size (20 MB on many Windows versions) overwrite old events within hours or days on a busy server.

### Key terms
- **NTP**: Network Time Protocol, which keeps clocks accurate.
- **Time drift**: a clock slowly moving away from the true time.
- **UTC**: Coordinated Universal Time, the common reference for logs.
- **Retention**: how long logs are kept.

## Lesson 5: Protecting log integrity

If an attacker can edit or delete logs, they can hide what they did. Protecting logs is part of the design, not an extra.

### Key ideas
- Attackers who gain administrator or root access often try to **clear or alter logs** (MITRE ATT&CK T1070, Indicator Removal). Logs on the compromised machine cannot be fully trusted.
- The strongest defence is to **forward logs off the system** to a central collector as events happen. The attacker may delete local copies, but the copy elsewhere survives.
- Treat the central log store as a high-value system: separate admin accounts, MFA, restricted network access and its own monitoring.
- Control **access**: few people can read logs (they hold sensitive data), fewer can change retention settings, and nobody can edit past entries. Use **least privilege** and split duties, so the people being monitored do not control the logs.
- Use **write-once or append-only** storage for archives where possible, such as object storage with immutability settings (often called WORM, write once read many).
- Add **integrity checks**: hash archived log files and store the hashes separately, or sign them, so tampering can be detected. Some systems chain entries together with hashes.
- **Alert on tampering**: Windows event **1102** (Security log cleared) and **104** (a log cleared in the System or Application logs), a stopped logging service, a log source that goes quiet, or a sudden drop in volume.
- On Linux, `auditd` can be locked with the immutable setting (`-e 2`) so rules cannot change until reboot, and `journalctl --verify` checks the journal files for corruption.
- Include **backup and recovery** for the log platform, and test that restore works.

### In practice
- Alert on cleared Windows logs. Search for the events directly:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=1102} -MaxEvents 5 -ErrorAction SilentlyContinue
Get-WinEvent -FilterHashtable @{LogName='System'; Id=104} -MaxEvents 5 -ErrorAction SilentlyContinue
```

- Verify the integrity of the systemd journal and check that the journal is stored on disk:

```bash
sudo journalctl --verify
ls -ld /var/log/journal
```

- Hash an archive and store the checksum somewhere else:

```bash
sha256sum auth-2026-12-15.log.gz > auth-2026-12-15.log.gz.sha256
sha256sum -c auth-2026-12-15.log.gz.sha256
```

- Write the protection section of your logging standard: where logs are forwarded, who can read them, who can delete them, how archives are made immutable and which alerts fire if a source goes quiet.

### Common mistakes
- Keeping logs only on the machine that produced them.
- Letting the same administrators who run servers also control and delete the central logs.
- Never checking that a log source is still sending, so a silent gap goes unnoticed for weeks.
- Storing the hash next to the file it protects, where an attacker could change both.

### Key terms
- **Log integrity**: confidence that logs have not been altered or deleted.
- **Immutable storage**: storage that cannot be changed or deleted during its retention period.
- **WORM**: write once, read many.
- **Indicator removal**: an attacker technique of deleting or altering evidence.

## Lesson 6: Log pipelines and cost

Logs only help if they arrive, are readable and are affordable to keep. A log pipeline is the path an event takes from the source to storage and search. Most SIEM and log platforms charge by the amount of data collected or stored, so design decisions made here show up directly in the bill.

### Key ideas
- A typical pipeline has stages: **collection** (an agent, syslog or an API pull), **transport** (often TLS), **parsing and normalisation** (turning text into fields), **enrichment** (adding context such as asset owner or geolocation), **routing** and **storage**.
- A **collector or forwarder** between sources and the platform lets you filter, buffer and route in one place. If the platform is down, a buffer holds events instead of losing them.
- **Volume is not value.** A few sources, such as authentication, endpoint process creation, DNS and firewall denies, carry most of the detection value. Debug logs and noisy health checks carry little.
- **Filter and trim at the pipeline**, not by turning logging off at the source. Drop duplicate or empty events, remove unused fields, and send high-value events to fast searchable storage and bulk data to cheaper storage.
- **Tiered storage**: recent data (for example the last 30 to 90 days) in a fast, searchable tier; older data in cheap archive storage that is slower to search but meets retention rules. Keep the retention period your policy and regulations require, and no more.
- **Measure ingestion** per source, per day. A sudden rise can mean a misconfigured device or an attack; a sudden drop can mean a broken source or a log-clearing attacker.
- Parse failures matter. If a new log format does not parse, events arrive as raw text and detections that rely on fields silently stop matching.
- Treat pipeline configuration as code: store it in version control, review changes and test with sample logs before deploying.

### In practice
- List each log source, its daily volume, what detections or investigations use it and how long you keep it. Sources with high volume and no use are candidates to trim.
- Check which sources have gone quiet. A simple idea in any platform: for each source, compare the last event time with now and alert if the gap exceeds what is normal for that source.
- Test a filter on a copy of the data before applying it, to make sure it does not remove events a detection needs. For example, drop successful health-check requests from a load balancer, but never drop authentication failures.
- Forward a sample event and follow it through each stage, checking that its time, host and user fields are correct at the end.

### Common mistakes
- Collecting everything at the highest detail "just in case", then switching sources off in a panic when the bill arrives.
- Filtering by guesswork and removing the events a detection needs.
- Having no alert for a source that stops sending.
- Changing a parser or filter in production without testing.
- Keeping all data in the expensive tier for the whole retention period.

### Key terms
- **Log pipeline**: the path an event takes from source to storage and search.
- **Normalisation**: mapping events from different sources into a common set of fields.
- **Enrichment**: adding context to an event, such as the asset owner.
- **Tiered storage**: keeping recent data in fast storage and older data in cheaper storage.
