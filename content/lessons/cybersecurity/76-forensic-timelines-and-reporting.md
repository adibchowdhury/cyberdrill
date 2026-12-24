# Module 76: Forensic Timelines and Reporting

When an incident is over, someone has to explain what happened: when it started, how the intruder got in, what they touched and what was done about it. The tool for that is the timeline, one ordered list of events built from many sources. This module covers why timelines matter, how to collect events from different systems, how to correlate and order them (including time zones and clock drift), how to find a root cause, and how to write both a technical report and a short executive report. It builds on digital forensics basics, logging and SIEM, and the incident response lifecycle from earlier modules. All examples use invented hosts, users and documentation IP ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and describe investigating your own organisation's systems with authorisation.

## Lesson 1: Why timelines matter

A single log line rarely tells a story. "User j.rivera logged in at 08:21" could be a normal Monday or the start of a breach. Suppose Northfield Insurance Brokers, an invented company, discovers that a customer spreadsheet was copied off a file server. Staff remember an odd email, the VPN logs are full, and three people give three different accounts of the week. This lesson teaches you what a timeline is, what questions it answers, and how to start one, so that you can replace opinions with evidence you can check.

### What a timeline is

A **timeline** is a list of events in time order, where each row says when something happened, which system recorded it, which host or account was involved, and what happened. Nothing about it is clever. Its power comes from putting events from different systems side by side. The VPN log knows that someone signed in from outside. The Windows Security log knows that a remote desktop session started on a workstation a few minutes later. The proxy log knows what that workstation then downloaded. None of these sources sees the whole intrusion, but together in order they read like a story.

A timeline is also a working tool, not just a report. When you put events in order, gaps and oddities become visible: a sign-in at 03:00 for someone who works office hours, a long silence, or a process that started before the account that supposedly launched it had logged in. Those oddities tell you where to look next.

### The questions it answers

An incident review comes down to a few questions. When did it start? How did the attacker get in, which analysts call **initial access**? What did they do next? How far did they get? When were they stopped? A timeline answers them in order, and each answer has a row you can point to.

It also reveals **dwell time**, the gap between the first malicious activity and the moment someone noticed. If the first malicious sign-in was on 2 March and the alert was on 9 March, dwell time is seven days. Shortening dwell time is one of the main goals of detection work, so this number is useful to report, and the gap shows how much your monitoring missed.

Mapping rows to **MITRE ATT&CK** tactics, the categories in the public catalogue of attacker behaviour, such as Initial Access, Execution, Persistence and Exfiltration, helps in two ways. It gives everyone the same vocabulary, and it shows which stage of the attack your defences failed to catch.

### Why it guides the response and later decisions

The timeline is more than history. While the incident is live, it tells you which account was compromised first, so you know which credentials to reset. It shows when the intruder first appeared, so you know which backups were taken before the intrusion and are safe to restore from. It shows how far the attacker went, which decides which systems need rebuilding.

Later it supports decisions made by other people. Management needs to know whether customer data left the building, to decide about notifying customers or regulators. Lawyers need to know what happened when, and law enforcement may ask for your records. In all of these cases, people will challenge the details, so every row must say where it came from, and the original evidence must be kept unchanged. Anything you cannot trace to a source should be labelled as a guess.

The same discipline helps you when your own memory fails. Months later, you may be asked why you believed the first login was on 2 March, and the row with its source answers that in seconds.

### Starting early, and keeping facts apart from guesses

Start the timeline the moment an incident is opened and add to it as you learn more. A late start is costly for two reasons. Memory fades quickly, and many logs roll over: some systems keep only a few days of history, so what you do not collect now may be gone next week.

Keep confirmed facts and hypotheses separate. If you write "attacker used stolen password" in the same column as "VPN login at 08:14", readers cannot tell what was observed and what was inferred. Add a confidence column, and give hypotheses their own rows labelled as such. When evidence arrives, upgrade the row or delete it.

### In practice

A starter timeline for Northfield could be a shared spreadsheet with these columns:

| Time (UTC) | Source | Host / account | Event | Confidence |
| --- | --- | --- | --- | --- |
| 2026-03-02 08:14:09 | VPN log | vpn-01 / j.rivera | Login from 203.0.113.50 | Confirmed |
| 2026-03-02 08:21:44 | Windows Security | ws-017 / j.rivera | Logon type 10 (remote) | Confirmed |
| 2026-03-02 08:40 | Interview | j.rivera | Says she was not working at this time | Unverified |

Read it as an analyst would. The VPN login came from an address in a documentation range standing in for an unfamiliar external location, and the user disputes being online. That is a lead, not yet a conclusion, so the third row stays "Unverified" until logs or other evidence support it.

### Common mistakes

- Building the timeline from memory or interviews alone and not from logs.
- Mixing confirmed facts and guesses in one column.
- Starting only after the incident, when logs may have rotated out.

### Key ideas

- A timeline is an ordered record of events with a time, a source, a host or account and a description.
- It answers when it began, how the attacker got in, what they did, how far they got and when they were stopped.
- Dwell time is the gap between first malicious activity and detection.
- It guides the live response and supports later decisions about notification and law enforcement.
- Start early, record the source of every row, and keep facts apart from hypotheses.

### Key terms

- **Timeline**: an ordered record of events in an incident.
- **Dwell time**: how long an intruder was present before being detected.
- **Initial access**: the first way an intruder got into the environment.
- **Indicator of compromise (IoC)**: an observable sign of compromise, such as an IP address, file hash or account name.

## Lesson 2: Collecting events from many sources

A timeline is only as good as the evidence behind it, and no single log sees everything. At Northfield, the file server log shows that the spreadsheet was read, but not who was behind the account. The VPN log shows who connected, but not what they then did. This lesson teaches you which sources to gather, which Windows and Linux records matter most, how to preserve them properly, and how to pull a time window with commands you can run on systems you are authorised to examine.

### Why you need several sources

Each source sees one part of an attack. **Authentication logs** record who signed in, from where and whether it worked: Windows Security events, Active Directory, Microsoft Entra ID sign-in logs, VPN and single sign-on logs. **Endpoint data** records what ran on a machine: process creation events, alerts from endpoint detection and response (EDR) software, PowerShell logs, and changes to files and the registry. **Network data** records conversations between machines: firewall, DNS, web proxy and web server logs, and flow records. **Cloud and application audit logs**, such as AWS CloudTrail and Microsoft 365 audit logs, record what was done to cloud resources and mailboxes. **Email logs and security alerts** show phishing deliveries and detections from a SIEM or intrusion detection system.

A **SIEM** (security information and event management platform) gathers many of these in one searchable place. If your organisation has one, start there, because it saves visiting each machine. If logs are not centralised, you must collect them from each host, and you must do it before they roll over.

### The records that matter most

Some Windows event IDs come up in nearly every case. Event 4624 is a successful logon and 4625 a failed one, and the logon type inside 4624 tells you whether it was local, over the network or remote desktop (type 10). 4648 is a logon using explicit credentials, 4672 means special privileges were assigned to a new logon, which marks administrator-level sign-ins, and 4688 records a process being created, when that auditing is switched on. 4720 means a user account was created, and 1102 means someone cleared the audit log, which is always worth examining.

Linux systems write authentication events to `/var/log/auth.log` on Debian and Ubuntu, or `/var/log/secure` on the Red Hat family. Most also keep a systemd journal that you read with `journalctl`.

### Preserve before you analyse

Investigators sometimes damage the evidence they are collecting. Copy logs read-only, work on the copy, and record a cryptographic hash of every file so you can later show it has not changed. Note who collected each item, from where and when. This record is called the **chain of custody**, and it matters when the findings may be used in an employment case, an insurance claim or a prosecution.

Order matters too. **Volatile data**, such as running processes and open network connections, vanishes when a machine is powered off or rebooted, while log files survive. When the situation allows it, capture volatile data first. Also remember that retention is limited: ask early how long each source keeps data, and ask for exports before they are deleted.

If a system belongs to another team or a supplier, such as a managed firewall or a cloud service, ask for their logs in writing straight away. Delays here are the commonest reason a timeline has a gap in the middle of the incident.

### Choosing the time window

Pull the same window from every source. Begin earlier than the first alert, because the real start of an intrusion is nearly always before anyone noticed it. If the alert came on 9 March, start from a week or two before, then narrow once you know more. A wide window means more noise, but a narrow one risks missing the first entry, which is the most valuable row in the timeline.

If you cannot get everything at once, collect in order of how quickly the evidence disappears. Memory and network connections go first, then logs on systems with short retention such as firewalls and busy proxies, then logs that rotate daily, and last the data that stays for months, such as email archives and cloud audit trails. Writing the order down at the start of the case stops you spending the first day on sources that would still have been there next week.

### In practice

On a Windows host you are authorised to examine, this command pulls logon events in a two-hour window into a file:

```powershell
Get-WinEvent -FilterHashtable @{
  LogName   = 'Security'
  Id        = 4624, 4625
  StartTime = '2026-03-02T08:00:00Z'
  EndTime   = '2026-03-02T10:00:00Z'
} | Select-Object TimeCreated, Id, Message | Export-Csv logons.csv -NoTypeInformation
```

`Get-WinEvent` reads the log, and the hash table filters it by log name, event IDs and time range, which is far faster than reading everything and filtering afterwards. The `Z` on the times means UTC. `Select-Object` keeps only the fields you need, and `Export-Csv` writes them to a file you can open in a spreadsheet. The `-NoTypeInformation` switch stops Windows PowerShell 5.1 adding a `#TYPE` line at the top of the file. PowerShell 7 leaves that line out by default, so the switch is harmless there.

On a Linux host, look at authentication events for the same period:

```bash
journalctl --since "2026-03-02 08:00:00" --until "2026-03-02 10:00:00" -u ssh
grep "Accepted" /var/log/auth.log
```

The first line asks the journal for the SSH service's messages between two times. On some distributions the unit is named `sshd`, so use whichever your system has. The `journalctl` times are in the machine's local time zone unless you say otherwise, so check that before you compare them with other sources (lesson 3). The second line lists successful logins, which show who connected, with which method and from which address.

### Common mistakes

- Collecting only the logs from the machine that raised the alert.
- Altering evidence by opening files in ways that change timestamps, or by working on the original instead of a copy.
- Forgetting that log retention is limited. Some sources keep only days of data.

### Key ideas

- Authentication, endpoint, network, cloud and email sources each show a different part of the attack.
- A SIEM puts many sources in one place. Without one, collect from each host before logs roll over.
- Events 4624, 4625, 4672, 4688, 4720 and 1102, and the Linux authentication logs, appear in most cases.
- Preserve evidence first: copy read-only, record hashes and keep a chain of custody.
- Capture volatile data early, and pull the same wide time window from every source.

### Key terms

- **Log source**: any system that records events.
- **SIEM**: a platform that gathers and searches logs from many systems.
- **Chain of custody**: a record of who handled evidence and when.
- **Volatile data**: information held in memory that is lost when a system powers off.

## Lesson 3: Correlating and ordering events

You now have rows from the VPN, from Windows and from the file server, and they do not line up. The VPN says 08:14, the workstation says 03:21, and the file server says 08:52 but its clock is known to be slow. Before the rows tell a story, they must be put on one clock and linked together. This lesson teaches you how to normalise time, handle clocks that are wrong, link events that belong together, and avoid the mistakes that make a timeline misleading.

### Put every row on one clock

Different systems record time in different ways. A cloud service may log in UTC, a workstation in local time, and a firewall in whatever zone someone configured years ago. If you sort a mix, the order is wrong, and everything built on it is too. So convert every timestamp to **UTC** (Coordinated Universal Time), the common reference, and keep the original value and zone in another column so someone can verify your conversion.

Do the conversion with a tool and not in your head, since daylight saving changes make hand calculations fail twice a year. On Linux, `date` converts between zones:

```bash
date -u -d "2026-03-02 03:14:09 -0500" +"%Y-%m-%d %H:%M:%S UTC"
```

Here `-u` asks for UTC output, `-d` supplies the time to convert with its offset from UTC (here five hours behind), and the last argument sets the output format. The result is 08:14:09 UTC, which matches the VPN row in lesson 1.

### Clocks that are wrong

Even with the right zone, a system's clock can be off. **Clock drift** is the gradual difference between a computer's clock and real time. Time services such as NTP keep clocks close, but a server that lost contact with its time source, or a virtual machine paused for a while, can be minutes or even hours out. If the file server runs four minutes slow, events there look as though they happened before the VPN login that caused them.

To handle this, compare each source with an event you can trust. If the same action appears in two logs, the difference between their times is the offset. Record the offset for each source and apply it, noting that you did so. Where you cannot measure it, keep the rows in order of what must have happened first, such as a login before the actions of that session, and say that the exact gap is uncertain.

### Linking events: correlation

**Correlation** means joining events that belong to the same activity using something they share: an account name, a host, an IP address, a logon session ID, a process ID or a file hash. The skill is to follow these links, which analysts call **pivoting**. A suspicious VPN login gives you an address. You search other logs for that address and find a remote desktop session on `ws-017`. You search the process events on that host for the session and find a command that copied files to a share. You then look at the share's logs for who opened the spreadsheet, and where the data went next.

Some patterns are worth knowing because they come up often. Many failed logons followed by a success suggest password guessing. A sign-in from a new country followed shortly by new mailbox rules suggests a taken-over email account. A new account created and then added to a privileged group suggests the attacker is setting up their own access. An unusual process connecting to a rare external address suggests command-and-control or data theft.

### What can mislead you

Close in time does not mean connected. Two events a second apart on a busy server may have nothing to do with each other, so link events by a shared identifier where you can, and mark time-only links as weak.

Attackers can also tamper with the record. **Timestomping** is changing a file's timestamps so it looks old and blends in. Compare several sources, such as file system times against logs and against the Amcache and Prefetch records from the Windows forensics module, rather than trusting one. Also treat gaps as evidence: a log that stops at 02:10, or an event 1102 showing the audit log was cleared, may mean the attacker covered their tracks, and it belongs in the timeline as a row.

For a small case, a spreadsheet is enough. For a large one, a SIEM search or an open-source tool such as Plaso, which can build a combined timeline from a disk image, saves hours.

### In practice

Add a UTC column and convert everything before sorting. Then sort by time and group by host and account, and read from top to bottom, asking at each row what happened before this and what it makes possible next. Where you can, label each row with an ATT&CK technique. For example, T1078 (Valid Accounts) fits the use of stolen credentials, so the VPN row from j.rivera gets that label once you have evidence the password was not hers to use.

### Common mistakes

- Sorting a mix of local times and UTC.
- Taking one source's order as the truth without checking clock offsets.
- Assuming two events are linked because they are close in time.
- Ignoring failed events. A burst of failures is often the earliest clue.

### Key ideas

- Convert every timestamp to UTC, keeping the original and the zone, using a tool.
- Measure each source's clock offset against events that appear in two logs, and record it.
- Correlate with shared fields such as account, host, address, session and hash, and pivot from one clue to the next.
- Closeness in time is a weak link. Timestomping and log gaps are signs of tampering.
- A spreadsheet suits small cases. Larger ones need SIEM searches or tools such as Plaso.

### Key terms

- **UTC**: Coordinated Universal Time, the standard reference for comparing times.
- **Clock drift**: a gradual difference between a system's clock and the real time.
- **Correlation**: linking events from different sources that relate to the same activity.
- **Pivot**: using one clue, such as an account, to find related events.
- **Timestomping**: altering file timestamps to hide activity.

## Lesson 4: Finding root cause

The timeline says that on 2 March a stolen VPN login led to a remote session, a file copy and a data transfer. It tells you what happened. It does not yet tell you why the company was so exposed, and unless you find out, the same thing happens next month. This lesson teaches you what a root cause is, how to reach one with the five whys, how to separate the different kinds of cause, and how to be honest about what the evidence can and cannot show.

### What a root cause is

The **root cause** is the underlying weakness without which the incident would not have happened, or would have been much smaller. It is rarely "a user clicked a link". People click links every day, and a sound environment survives it. The deeper question is why one click, or one reused password, was enough to lose customer data.

Stopping at the first cause found is the commonest failure. A phishing email arriving is where the story starts, not the reason it ended badly. Ask what should have stopped it at each step and why it did not.

### The five whys

A simple method is to ask "why" repeatedly, usually about five times, until you reach something the organisation can change. Applied to the Northfield case, it runs like this:

1. Why was the spreadsheet copied? The attacker used a domain admin account on the file server.
2. Why did they have that account? Its password was captured from an administrator's everyday laptop.
3. Why was an admin account used on that laptop? There was no separate admin workstation and no separation between everyday and administrator accounts.
4. Why was that allowed? No policy required it and no control enforced it.
5. Why was there no policy? Nobody owned privileged account standards.

The answers move from technical detail towards process and ownership, which is where lasting fixes live. The exact number of whys does not matter. Stop when the answer is something you can assign and fix.

Check each answer against evidence from your timeline. A why that rests on a guess should be marked as one, and you should look for the log or interview that would confirm it. It is also fine for the chain to branch: the same incident may have one chain for how the attacker got in and another for why nobody noticed.

### Three kinds of cause

An incident usually has more than one cause, and it helps to separate them. **Initial access** is how the attacker got in: here, a VPN account protected only by a password that had been reused from another site. **Contributing factors** are what let them move and do damage: a flat network, administrator accounts used on ordinary machines, missing patches, weak monitoring. **Detection gaps** explain why nobody noticed for seven days: logons from an unusual country raised no alert, and file server access was not logged.

Fixes differ for each. Initial access is closed by multi-factor authentication, contributing factors by segmentation and privilege changes, and detection gaps by new alerts and logging. Also write down what worked, such as an EDR alert that stopped the attacker's second tool. Controls that did their job deserve credit and should be kept.

### Be honest about what you do not know

Evidence is often incomplete. If the file server's access auditing was never enabled, you cannot prove which files were read, and no clever analysis will change that. Say so: write "most likely" for a conclusion the evidence leans towards, and list what is missing and what would settle it. A confident wrong answer is worse than a stated unknown, because the organisation will fix the wrong thing and feel safe.

Look for a second intrusion too. Incidents sometimes hide a different attacker who used the same weakness, or an old backdoor found during the response, and a root cause that explains only one of them is incomplete.

When you have a draft, test it with a simple question: if this weakness had been fixed beforehand, would the incident have been prevented or much smaller? If the answer is no, you have found a contributing factor, not the root cause, and you should keep asking. Also ask whether the fix you are about to propose would have mattered on the day. A new policy that nobody enforces would not have stopped the attacker, so recommend something that changes what the systems actually do.

### Systems, not people

The review must focus on systems and processes. Naming an employee as the root cause teaches everyone to hide mistakes, and you then lose the honest accounts you need next time. This is the idea behind **blameless** post-incident reviews: the person made a reasonable choice given what the system allowed, so the question is why the system allowed a mistake to be so costly.

Finally, turn each cause into an action with an owner and a due date, so findings lead to change.

### In practice

Write the root cause as a single clear sentence, then list contributing factors. For example: "An internet-facing VPN account without multi-factor authentication was used with a password reused from an earlier breach (T1078)." For each factor, note the timeline rows that support it, so a reader can check your reasoning from evidence to conclusion.

### Common mistakes

- Stopping at the first cause found, such as the phishing email, instead of asking why defences did not stop it.
- Naming a person as the root cause.
- Presenting hypotheses as facts.
- Missing a second intrusion that happened at the same time.

### Key ideas

- The root cause is the underlying weakness that made the incident possible or large.
- The five whys moves from the technical event towards process and ownership.
- Separate initial access, contributing factors and detection gaps, since each needs a different fix.
- Record what worked and state honestly what the evidence cannot show.
- Review systems, not people, and give every cause an owner and a date.

### Key terms

- **Root cause**: the fundamental weakness that allowed an incident.
- **Contributing factor**: a condition that made the incident easier or worse.
- **Five whys**: asking "why" repeatedly to reach a root cause.
- **Blameless review**: a review that focuses on system and process causes rather than individuals.

## Lesson 5: Writing the technical and executive reports

The investigation is finished and two groups want answers. The IT team and the auditor want enough detail to check and repeat your work. The managing director wants to know, in two pages, how bad it was and what the company must do. One document cannot serve both. This lesson teaches you what each report contains, how to write facts precisely, how to handle sensitive details, and how to check a report before it leaves your hands.

### The technical report

The **technical report** is for responders, IT staff and auditors. It should let a competent peer follow your reasoning and check each claim. Typical sections are:

- **Summary**: what happened, in a few sentences.
- **Scope and sources**: the systems, accounts and time range covered, and what evidence you examined.
- **Timeline**: the key events in order, in UTC, each with its source.
- **Findings**: initial access, what the attacker did, and which data and systems were affected.
- **Root cause and contributing factors**, as in lesson 4.
- **Indicators of compromise**: addresses, domains, hashes and account names that others can use to search for the same activity.
- **Containment and recovery actions** taken.
- **Recommendations**, each with an owner and a due date.
- **Limitations**: what could not be determined and why.

Indicators in a report should be **defanged**, altered so they cannot be clicked or run by mistake. Write `203[.]0[.]113[.]50` instead of `203.0.113.50`, and `hxxp://` for `http://`. A colleague pasting a live link into a browser while reading the report is a common accident.

Give the reader a way to check you. Where you quote an event, put the row number from the timeline and the name of the log file or system it came from. Include the hash of each evidence file you relied on. A technical report is judged by whether a second analyst, given the same evidence, would reach the same conclusion, so anything that makes that easier is worth including, and a table of evidence items with their hashes and locations takes little space.

### The executive report

The **executive report** is for managers and the board, who must decide about money, customers and priorities. It runs to one or two pages and uses plain language: what happened, the business impact (what was affected, for how long, what data was involved), what has been done, what risk remains, what decisions or funding are needed, and the next steps. Leave out command output, tool names and long indicator lists. A manager does not need to know the event ID. They need to know whether customer data was taken, whether it could happen again, and what it will cost to fix.

Both reports must tell the same story. The executive report is a summary of the technical report and not a different version, and if a figure such as the number of affected records differs between them, readers lose trust in both.

### Writing precisely

Separate what you observed from what you judge. "The account j.rivera was used from address 203[.]0[.]113[.]50 at 08:14 UTC" is an observed fact with a source. "The attacker probably used a reused password" is a judgement, and should be marked as one, with the reason you believe it. Avoid vague words such as "hacked" and "compromised" without saying what that means for which system. State estimates as estimates, and give the range where you can.

Say what you do not know. A section listing limitations is a strength: it shows the reader where the conclusions end, and it protects you if a missing log is later found to matter.

It also helps to name the confidence behind each finding in plain words. "Confirmed" can mean you saw it in two independent sources. "Likely" can mean one source plus a reasonable inference. "Possible" means it fits the evidence but nothing proves it. Using the same three words throughout the report, and explaining them once near the start, lets readers weigh each claim without guessing what you meant.

### Handling the report safely

Reports hold sensitive material: weaknesses in your own defences, account names and sometimes personal data. Mark each with a handling label such as "Confidential" so readers know who may see it, and share it only with those who need it. Involve legal counsel before it leaves the response team, particularly when personal data is involved or an outside party such as an insurer or regulator may receive it. Keep secrets such as passwords or keys out entirely, and refer to people by role or an ID where the name is not needed.

### Checking before you send

A second person should read the report and check each claim against the timeline. They will find a time written in local time, a count that does not match, or a conclusion that goes further than the evidence. Fix those before the report is final, because a report may be read years later by someone who was not there. Keep the final version, the evidence list and the review notes together, so that if the incident returns in a legal, audit or insurance question, you can show what you knew and when you knew it.

### In practice

Draft the executive summary first, in five sentences. If you cannot, you do not yet understand the investigation, and that is better to learn now than in the meeting. Then use a standard template for both documents, so reports from different incidents can be compared, and keep a copy with the case file together with the evidence hashes.

### Common mistakes

- Writing one report for both audiences.
- Burying the conclusion on page eight.
- Leaving out the limits of what is known.
- Sharing live, clickable indicators or raw logs containing personal data widely.

### Key ideas

- The technical report lets a peer check your work. The executive report gives leaders the impact, the risk and the decisions needed.
- Both reports must agree, with the executive one summarising the technical one.
- Defang indicators, state facts precisely and label estimates and judgements.
- State the limits of what is known.
- Label reports, involve legal counsel before sharing, and have a second person check every claim.

### Key terms

- **Technical report**: a detailed record for responders and auditors.
- **Executive report**: a short business-focused summary for leaders.
- **Defanging**: altering indicators so they cannot be activated by mistake.
- **Handling label**: a marking, such as Confidential, that shows who may read a document.
