# Module 76: Forensic Timelines and Reporting

When an incident is over, someone has to explain what happened: when it started, how the intruder got in, what they touched and what was done about it. The tool for that is the timeline: one ordered list of events built from many sources. This module covers why timelines matter, how to collect events from different systems, how to correlate and order them (including time zones and clock drift), how to find a root cause, and how to write both a technical report and a short executive report. It builds on digital forensics basics (module 57), logging and SIEM (modules 28 to 31) and the incident response lifecycle (module 55). All examples use invented hosts, users and documentation IP ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and describe investigating your own organisation's systems with authorisation.

## Lesson 1: Why timelines matter

A single log line rarely tells a story. A timeline turns scattered facts into an account you can check and defend.

### Key ideas
- A **timeline** is a chronological list of events relevant to an incident, each with a time, a source, and what happened.
- It answers the questions every incident review asks: when did it start, how did the attacker get in (initial access), what did they do next, how far did they get, and when were they stopped?
- Timelines show **dwell time**, the gap between the first malicious activity and detection. Shortening dwell time is a main goal of detection (modules 32 and 35).
- Mapping events to **MITRE ATT&CK** tactics, such as Initial Access, Execution, Persistence and Exfiltration, makes the story easier to explain and shows which defences failed.
- They guide the response. Knowing the first compromised account tells you which credentials to reset and which backups predate the intrusion (modules 56 and 59).
- They support decisions later: whether to notify customers or regulators, whether to involve law enforcement, and what to change afterwards.
- Evidence quality matters. Record where every entry came from so someone else can check it, and keep original evidence unchanged (module 57).

### In practice
- Start the timeline as soon as an incident is opened, in a shared document or spreadsheet, and add to it as you learn more. Do not wait until the end.
- Keep two kinds of rows: confirmed facts with a source, and hypotheses marked clearly as such.

A starter table looks like this:

| Time (UTC) | Source | Host / account | Event | Confidence |
|---|---|---|---|---|
| 2026-03-02 08:14:09 | VPN log | vpn-01 / j.rivera | Login from 203.0.113.50 | Confirmed |
| 2026-03-02 08:21:44 | Windows Security | ws-017 / j.rivera | Logon type 10 (remote) | Confirmed |

### Common mistakes
- Building the timeline from memory or interviews alone and not from logs.
- Mixing confirmed facts and guesses in one column.
- Starting only after the incident, when logs may have rotated out.

### Key terms
- **Timeline**: an ordered record of events in an incident.
- **Dwell time**: how long an intruder was present before being detected.
- **Initial access**: the first way an intruder got into the environment.
- **Indicator of compromise (IoC)**: an observable sign of compromise, such as an IP address, file hash or account name.

## Lesson 2: Collecting events from many sources

Good timelines draw on several sources, because each one sees a different part of the story.

### Key ideas
- Common sources include:
  - **Authentication logs**: Windows Security events, Active Directory, Entra ID sign-in logs, VPN and single sign-on logs.
  - **Endpoint data**: process creation, EDR alerts, PowerShell logs, file system and registry changes.
  - **Network data**: firewall, DNS, proxy, web server logs and flow records.
  - **Application and cloud audit logs**: for example AWS CloudTrail and Microsoft 365 audit logs (module 52).
  - **Email logs and security tool alerts**: phishing reports, SIEM and IDS alerts.
- Some Windows event IDs are especially useful: 4624 (successful logon), 4625 (failed logon), 4648 (logon with explicit credentials), 4672 (special privileges assigned), 4688 (process created, when auditing is on), 4720 (user account created) and 1102 (audit log cleared).
- Linux systems record authentication in `/var/log/auth.log` (Debian and Ubuntu) or `/var/log/secure` (RHEL family), and many systems also use the systemd journal.
- A **SIEM** collects these in one place so you can search them together (module 31). If logs are not centralised, you must collect them from each host before they roll over.
- Preserve before you analyse. Export or copy logs read-only, record a hash of each file, and note who collected it and when. This is the chain of custody (module 57).
- Not every question is answered by logs. Volatile data, such as running processes and network connections, is lost on reboot, so collect it first when the situation allows.

### In practice
- Pull the same time window from every source, starting a little before the first alert, since the real start is usually earlier.
- On Windows, query the Security log for logons in a window using PowerShell on a system you are authorised to examine:

```powershell
Get-WinEvent -FilterHashtable @{
  LogName   = 'Security'
  Id        = 4624, 4625
  StartTime = '2026-03-02T08:00:00Z'
  EndTime   = '2026-03-02T10:00:00Z'
} | Select-Object TimeCreated, Id, Message | Export-Csv logons.csv -NoTypeInformation
```

- On Linux, look at authentication events for the same window:

```bash
journalctl --since "2026-03-02 08:00:00" --until "2026-03-02 10:00:00" -u ssh
grep "Accepted" /var/log/auth.log
```

### Common mistakes
- Collecting only the logs from the machine that raised the alert.
- Altering evidence by opening files in ways that change timestamps, or by working on the original instead of a copy.
- Forgetting that log retention is limited. Some sources keep only days of data.

### Key terms
- **Log source**: any system that records events.
- **SIEM**: a platform that gathers and searches logs from many systems.
- **Chain of custody**: a record of who handled evidence and when.
- **Volatile data**: information held in memory that is lost when a system powers off.

## Lesson 3: Correlating and ordering events

Once events are collected, they must be put in the right order and linked together.

### Key ideas
- **Normalise time first.** Convert every timestamp to one reference, usually **UTC**, and record the original zone. A mistake of a few hours breaks the whole story.
- **Clock drift**: systems whose clocks are wrong appear to log events out of order. Check each source against a trusted clock, and record the offset. Time services such as NTP reduce drift but do not remove it.
- **Correlation** links events that belong together using shared fields: an account name, a host, an IP address, a session or logon ID, a process ID or a file hash.
- Follow the pivots. A suspicious sign-in leads to the host it logged into, then to processes started there, then to network connections those processes opened, then to other hosts reached.
- Useful correlation patterns include a successful logon after many failures (password guessing), a logon from a new country followed by mailbox rule changes, a new account created then added to a privileged group, and an unusual process connecting out to a rare destination.
- **Timestomping** is when an attacker alters file timestamps to hide activity. Compare several sources, for example file system times against logs, rather than trusting one.
- Gaps are evidence too. A log that stops at 02:10 or a cleared audit log (event 1102) is worth noting.
- Tools help: spreadsheets, SIEM searches, and open-source timeline tools such as Plaso (log2timeline) for building super timelines from disk images. A spreadsheet is enough for a small case.

### In practice
- Add a `UTC` column and convert everything to it before sorting. Convert with a tool rather than by hand. For example:

```bash
date -u -d "2026-03-02 03:14:09 -0500" +"%Y-%m-%d %H:%M:%S UTC"
```

- Sort by time, then group by host and account. Read it end to end and ask at each row: what happened before this, and what does this make possible next?
- Mark each row with an ATT&CK tactic where you can, for example T1078 (Valid Accounts) for the use of stolen credentials.

### Common mistakes
- Sorting a mix of local times and UTC.
- Taking one source's order as the truth without checking clock offsets.
- Assuming two events are linked because they are close in time.
- Ignoring failed events. A burst of failures is often the earliest clue.

### Key terms
- **UTC**: Coordinated Universal Time, the standard reference for comparing times.
- **Clock drift**: a gradual difference between a system's clock and the real time.
- **Correlation**: linking events from different sources that relate to the same activity.
- **Pivot**: using one clue, such as an account, to find related events.
- **Timestomping**: altering file timestamps to hide activity.

## Lesson 4: Finding root cause

A timeline tells you what happened. Root cause analysis asks why it was possible, so the same thing does not happen again.

### Key ideas
- The **root cause** is the underlying weakness without which the incident would not have happened or would have been much smaller. It is rarely "a user clicked a link".
- Ask "why" repeatedly, a method called the **five whys**:
  1. Why were files encrypted? Ransomware ran on the file server.
  2. Why did it run there? The attacker had a domain admin account.
  3. Why? The credentials were taken from a shared admin laptop.
  4. Why was that account used on a laptop? There was no separate admin workstation or tiering (module 48).
  5. Why? It was never required by policy or enforced by controls.
- Separate **initial access** (how they got in), **contributing factors** (what let them move, such as flat networks, weak monitoring, missing patches) and **detection gaps** (why it was not caught sooner).
- Include what worked. Controls that stopped the attacker part-way deserve credit and should be kept.
- Be honest about uncertainty. When the evidence cannot prove a cause, say "most likely" and list what is missing, such as logs that were not enabled. A confident wrong answer is worse than a stated unknown.
- Focus on systems and processes, not blame. A review that blames individuals teaches people to hide mistakes. This is the idea behind blameless post-incident reviews.
- Turn each cause into an action with an owner and date (module 62).

### In practice
- Write the root cause as one clear sentence plus a short list of contributing factors. For example: "An internet-facing VPN account without MFA was used with a password reused from an earlier breach (T1078)."
- For each factor, note the evidence reference (timeline row numbers) that supports it.

### Common mistakes
- Stopping at the first cause found, such as the phishing email, instead of asking why defences did not stop it.
- Naming a person as the root cause.
- Presenting hypotheses as facts.
- Missing a second intrusion that happened at the same time.

### Key terms
- **Root cause**: the fundamental weakness that allowed an incident.
- **Contributing factor**: a condition that made the incident easier or worse.
- **Five whys**: asking "why" repeatedly to reach a root cause.
- **Blameless review**: a review that focuses on system and process causes rather than individuals.

## Lesson 5: Writing the technical and executive reports

The same investigation needs two documents, for two different readers.

### Key ideas
- The **technical report** is for responders, IT and auditors. It should let a competent peer check and repeat your work. Typical sections:
  - **Summary**: what happened in a few sentences.
  - **Scope and sources**: systems, accounts and time range, and what evidence was examined.
  - **Timeline**: the key events in order, in UTC, each with its source.
  - **Findings**: initial access, actions on objective, affected data and systems.
  - **Root cause and contributing factors.**
  - **Indicators of compromise**: IP addresses, domains, hashes and account names, defanged (written as `203[.]0[.]113[.]50` and `hxxp://`) so they cannot be clicked by accident.
  - **Containment and recovery actions taken.**
  - **Recommendations**, each with an owner and due date.
  - **Limitations**: what could not be determined and why.
- The **executive report** is for managers and the board. It is one or two pages: what happened in plain language, the business impact (what was affected, how long, what data), what has been done, what the remaining risk is, what decisions or funding are needed, and the next steps. Leave out jargon, command output and long lists of indicators.
- Both reports must agree. The executive version is a summary of the technical one, not a different story.
- State facts, mark estimates, and separate observed evidence from your judgement. Use precise words: "the account was used from address X at 08:14 UTC", not "the attacker probably hacked in".
- Legal and privacy aspects: involve legal counsel before sharing reports outside the team, particularly when personal data is involved (module 64). Mark reports with a handling label such as "Confidential".
- Finish with a review: a second person reads the report and checks each claim against the timeline.

### In practice
- Draft the executive summary first, in five sentences. If you cannot, the investigation is not understood yet.
- Keep reports free of secrets and unnecessary personal data. Refer to accounts by role or an ID where you can.
- Use a standard template so reports from different incidents compare easily, and keep a copy with the case file.

### Common mistakes
- Writing one report for both audiences.
- Burying the conclusion on page eight.
- Leaving out the limits of what is known.
- Sharing live, clickable indicators or raw logs containing personal data widely.

### Key terms
- **Technical report**: a detailed record for responders and auditors.
- **Executive report**: a short business-focused summary for leaders.
- **Defanging**: altering indicators so they cannot be activated by mistake.
- **Handling label**: a marking, such as Confidential, that shows who may read a document.
