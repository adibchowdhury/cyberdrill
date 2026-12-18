# Module 36: Writing Detections

A SIEM only finds what someone has told it to look for. That instruction is a **detection**: a rule or saved search that turns raw events into an alert. Writing a good one is a skill of its own, because a rule that fires too often is ignored and a rule that never fires gives false comfort. This module covers what makes a detection good, how to choose logic and thresholds, how Sigma rules make detections portable, how the same idea looks in Splunk SPL and Microsoft KQL, and how to test, tune and document a rule. The running example is password guessing against a Windows server. Addresses come from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: What makes a good detection

Every rule starts with a question about behaviour, not with a query.

### Key ideas
- A good detection is **specific** (it describes one behaviour), **actionable** (an analyst knows what to do when it fires), **tested** and **documented**.
- Start from a behaviour you want to catch, such as repeated failed logons followed by a success. MITRE ATT&CK names this technique Brute Force (T1110), with sub-techniques such as password guessing (T1110.001) and password spraying (T1110.003). Mapping a rule to ATT&CK shows which techniques you cover.
- Check the **data first**. A rule is only possible if a log source records the behaviour: for failed Windows logons that is Security event 4625 (module 31).
- Two kinds of error matter. A **false positive** is an alert for harmless activity. A **false negative** is a missed attack. Tightening a rule trades one for the other.
- Alerts have a cost: every one takes analyst time. Too many cause **alert fatigue**, and real alerts get missed.
- Detect **behaviour** where you can, not a single indicator such as one IP address, because attackers change addresses easily.

### In practice
- Write the idea in one sentence before any code: "Alert when one source address fails to log on to many accounts in a short time, or fails repeatedly and then succeeds."
- List the log source, the event IDs and the fields you need (user, source address, time, outcome).
- Decide who receives the alert and what they should do first, for example check whether the successful logon came from an expected location.

### Common mistakes
- Writing a query first and finding out later that the logs do not contain the field.
- Alerting on every failed logon, which fires all day on mistyped passwords.
- Writing a rule with no owner and no response steps.

### Key terms
- **Detection**: a rule or search that turns events into an alert.
- **False positive / false negative**: a wrong alert / a missed attack.
- **Alert fatigue**: analysts ignoring alerts because there are too many.
- **MITRE ATT&CK**: a public catalogue of attacker tactics and techniques.

## Lesson 2: Detection logic and thresholds

Most useful rules combine a condition, a count and a time window.

In the diagram, one host guesses five passwords at a single account while another tries one password on each of five accounts. The per-account counter flags the first; only the count of accounts tried per source flags the second.

{{visual:brute-force-vs-spray}}

### Key ideas
- A **threshold rule** fires when a count passes a limit inside a window, for example 10 failed logons in 5 minutes.
- **Grouping** decides what is counted together. Grouping by source address finds one machine guessing many accounts; grouping by user finds one account under attack.
- Different attacks need different logic. Classic brute force is many guesses against one account. **Password spraying** tries one or two common passwords against many accounts, so a per-user count stays low and only a per-source count shows it.
- A **sequence** rule looks for events in order, such as many failures followed by a success from the same source. That is more serious than failures alone, because it may mean a guess worked.
- **Allow lists** remove known noise, such as a vulnerability scanner or a monitoring service that is expected to fail logons. Keep each entry documented and reviewed.
- Windows logon failures carry a status code in event 4625. Logon type 3 is a network logon and type 10 is Remote Desktop, so the type tells you how the attempt arrived.
- Choose the window and threshold from real data. Look at normal failure counts per source over a week, then set the limit clearly above them.

### In practice
- Draft the logic as plain steps before choosing a language:

```text
Source:    Windows Security log, events 4625 (failure) and 4624 (success)
Group by:  source IP address
Window:    5 minutes
Fire when: 10 or more failures, then at least 1 success from the same address
Exclude:   198.51.100.50 (approved vulnerability scanner)
```

- Count a week of failures per source first. If the busiest normal source peaks at 4 failures in 5 minutes, a threshold of 10 leaves a safe margin.

### Common mistakes
- Picking a round number such as 100 without looking at real data.
- Counting only per user and missing password spraying.
- Adding an allow-list entry for a whole subnet when one host was the problem.

### Key terms
- **Threshold**: the count that makes a rule fire.
- **Window**: the period in which events are counted.
- **Password spraying**: trying a few common passwords against many accounts.
- **Allow list**: known-safe sources excluded from a rule.

## Lesson 3: Sigma rules and portability

Every SIEM has its own query language, so a rule written for one is hard to share. **Sigma** is an open, vendor-neutral rule format for log events.

### Key ideas
- A Sigma rule is a YAML file. It describes what to match, and a converter (such as the `sigma-cli` tool with pySigma backends) turns it into a Splunk, Elastic, Sentinel or other query.
- The main fields are `title`, `id` (a UUID), `status`, `description`, `author`, `date`, `tags`, `logsource`, `detection`, `falsepositives` and `level`.
- `logsource` says which data the rule applies to, using `category`, `product` and `service`. Field names in `detection` follow the source's naming, and a **pipeline** maps them to your SIEM's schema.
- `detection` holds named selections and a `condition` joining them, such as `selection and not filter`.
- Sigma rules can carry ATT&CK tags such as `attack.credential-access` and `attack.t1110`.
- Counting over time is done with a **correlation rule**, defined in newer versions of the Sigma specification, that refers to a base rule and sets a group-by field, a timespan and a count condition. Check that your converter and target backend support correlation before relying on it.
- The public SigmaHQ repository holds thousands of community rules, which are a good starting point and a good way to learn. Review and test any rule before deploying it.

### In practice
- A base rule for failed Windows logons, and a correlation rule that counts them:

```yaml
title: Failed Windows Logon
name: failed_logon
id: 6f1c2d84-3b7a-4e55-9c10-5a8d2e7b9f01
status: experimental
description: A failed logon recorded in the Windows Security log.
author: CyberDrill example
date: 2026-12-17
logsource:
  product: windows
  service: security
detection:
  selection:
    EventID: 4625
  condition: selection
level: informational
---
title: Many Failed Logons From One Source
id: 0b3e8a52-7d41-4c9e-a2f6-1d9c4e6b8a73
status: experimental
description: 10 or more failed logons from one source address within 5 minutes.
author: CyberDrill example
date: 2026-12-17
tags:
  - attack.credential-access
  - attack.t1110
correlation:
  type: event_count
  rules:
    - failed_logon
  group-by:
    - IpAddress
  timespan: 5m
  condition:
    gte: 10
falsepositives:
  - Approved vulnerability scanner
  - Users with an expired saved password on a phone or mapped drive
level: medium
```

- Convert a rule to a query with the command line tool, choosing a backend and pipeline: `sigma convert -t splunk -p splunk_windows rule.yml`.

### Common mistakes
- Deploying a downloaded rule without testing it on your own logs.
- Forgetting that field names depend on the log source and pipeline, so a converted query matches nothing.
- Leaving `falsepositives` empty. Every rule has some.

### Key terms
- **Sigma**: an open, vendor-neutral format for detection rules.
- **Backend / pipeline**: the parts that convert a rule to a target SIEM and map its field names.
- **Correlation rule**: a rule that counts or links the matches of other rules.
- **SigmaHQ**: the public collection of community Sigma rules.

## Lesson 4: Search languages: SPL and KQL basics

Whatever format a rule starts in, it ends up as a query in your SIEM's language. You should be able to read and adjust the two you will meet most.

### Key ideas
- **SPL** (Search Processing Language) is Splunk's language. A search names the data, then pipes it through commands: `search`, `where`, `stats`, `eval`, `table`, `sort`.
- **KQL** (Kusto Query Language) is used in Microsoft Sentinel, Defender and Azure Data Explorer. A query starts with a table name and pipes through operators: `where`, `summarize`, `extend`, `project`, `order by`.
- Both follow the same pattern: pick the data, filter it, group and count, filter the counts, show the result.
- Field names differ by environment. Splunk field names come from the add-on or the data model in use, and Sentinel's `SecurityEvent` table uses names such as `EventID`, `IpAddress` and `TargetUserName`. Always check the real field names with a small search first.
- Use a time window in the search itself, and make the rule's schedule match it, so events are not counted twice or missed.

### In practice
- The brute-force idea in SPL (field names depend on your Windows add-on; these match the Splunk Add-on for Microsoft Windows):

```text
index=wineventlog sourcetype="WinEventLog:Security" (EventCode=4625 OR EventCode=4624)
| bin _time span=5m
| stats count(eval(EventCode=4625)) AS failures count(eval(EventCode=4624)) AS successes BY _time, Source_Network_Address
| where failures >= 10 AND successes >= 1
```

- The same idea in KQL for Microsoft Sentinel:

```kusto
SecurityEvent
| where TimeGenerated > ago(1h)
| where EventID in (4625, 4624)
| summarize Failures = countif(EventID == 4625),
            Successes = countif(EventID == 4624)
    by IpAddress, bin(TimeGenerated, 5m)
| where Failures >= 10 and Successes >= 1
```

- Note what both versions leave out: they count successes in the same window but do not prove the success came after the failures. A stricter rule would also check the order of the events.

### Common mistakes
- Copying a query from the internet without checking field names and index or table names in your own environment.
- Searching "all time", which is slow and expensive, instead of a short window.
- Forgetting that a window boundary can split an attack in two. Overlapping windows or a longer window help.

### Key terms
- **SPL**: Splunk's search language.
- **KQL**: the Kusto Query Language used in Microsoft's security products.
- **Pipe**: passing the output of one command to the next.
- **Aggregation**: grouping events and counting or summarising them (`stats`, `summarize`).

## Lesson 5: Testing, tuning and documenting rules

A rule is not finished when it runs. It is finished when you know how it behaves.

### Key ideas
- **Test with data.** Run the query over historical logs and count how often it fires. Then test it against a sample of the attack: in a lab you own, generate a few failed logons to a test account, or replay saved sample events.
- A rule should be tested for both cases: it fires on the bad behaviour and stays quiet on normal behaviour.
- **Tuning** means adjusting thresholds, windows and allow lists using what testing and real alerts show. Change one thing at a time and record why.
- Review the alerts a rule produces. Count how many were real, how many were harmless and how long each took. A rule that is almost always a false positive needs changing or retiring.
- **Document** each rule: purpose, ATT&CK technique, log source, logic, threshold and why it was chosen, known false positives, owner, response steps and a version history.
- Keep rules in version control (for example Git), so changes are reviewed and can be undone. This is often called **detection as code**.
- Detections age. Logging changes, software updates change event fields and attackers change methods, so rules need regular review.

### In practice
- A short record that goes with the rule:

```text
Rule:        Many failed logons then success, one source
ATT&CK:      T1110 Brute Force
Source:      Windows Security 4625 / 4624
Logic:       >= 10 failures and >= 1 success per source in 5 minutes
Tested:      7-day history: 3 alerts, all a known scanner (now allow-listed)
             Lab test: 12 failed logons then 1 success, alert fired in 4 minutes
Response:    Check the account, source and time. Reset the password if the
             logon was not expected, and escalate if the source is external.
Owner:       Security team lead         Next review: 2027-03-17
```

- A lab test needs permission. Only generate failed logons against systems you own or are explicitly authorised to test.

### Common mistakes
- Deploying a rule without ever seeing it fire.
- Tuning by raising the threshold until the alerts stop, which may also stop real detection.
- Leaving rules undocumented, so nobody knows why they exist or whether they still work.

### Key terms
- **Tuning**: adjusting a rule to reduce false positives while keeping detection.
- **Detection as code**: managing rules as version-controlled files with review.
- **Rule documentation**: a record of a rule's purpose, logic, tests and response steps.
- **Retire**: remove a rule that no longer gives value.

## Lesson 6: Detecting password spraying in cloud identity logs

Brute force hammers one account with many passwords. **Password spraying** does the opposite: an attacker tries one or two common passwords against many accounts, then waits, so no single account fails often enough to lock. The thresholds from lesson 2 that count failures per user miss it completely. Cloud identity providers such as Microsoft Entra ID log every sign-in, so you can detect it by counting differently.

### Key ideas
- **Change what you count.** A per-user failure count stays low in a spray. Count the number of *distinct accounts* that fail from one source (or one network range) in a time window.
- **Pick the right failure.** Sign-in logs record a result code for each attempt. In Entra ID, `50126` means invalid username or password, `50034` means the user does not exist, and `50053` means the account is locked. A spray often produces many `50126` results and some `50034` results, because attackers guess names too. Check the current codes in Microsoft's documentation before you rely on them.
- **Success after spraying is the real alarm.** One valid password among many failures means an account may now be compromised. Join failures and a later success from the same source, and give that alert a higher priority.
- **Sources change.** Attackers rotate addresses or use cloud hosting and anonymising services. Group by IP address, but also look at user agent, country and the app being targeted, and treat a pattern across several sources as one campaign.
- **Slow sprays need long windows.** A spray spread over hours or days slips under a five-minute rule. Run a second, slower rule over 24 hours with a lower threshold.
- **Know your noise.** Many users behind one office network address, a misconfigured mail client or a service account with an expired password can look like a spray. Allow-list known egress addresses with a recorded reason, as lesson 5 describes.

### In practice
- A KQL starting point for Microsoft Sentinel, using the `SigninLogs` table. It looks for one source address failing against many different accounts in an hour:

```kusto
SigninLogs
| where TimeGenerated > ago(1h)
| where ResultType in ("50126", "50034")
| summarize
    DistinctUsers = dcount(UserPrincipalName),
    Attempts = count(),
    Apps = make_set(AppDisplayName, 5)
    by IPAddress
| where DistinctUsers >= 10
| order by DistinctUsers desc
```

- To raise priority when a spray succeeds, collect the addresses from the query above and look for successful sign-ins (`ResultType == "0"`) from the same address afterwards:

```kusto
let sprayers = SigninLogs
| where TimeGenerated > ago(1h)
| where ResultType in ("50126", "50034")
| summarize DistinctUsers = dcount(UserPrincipalName) by IPAddress
| where DistinctUsers >= 10
| project IPAddress;
SigninLogs
| where TimeGenerated > ago(1h)
| where ResultType == "0"
| where IPAddress in (sprayers)
| project TimeGenerated, UserPrincipalName, IPAddress, AppDisplayName
```

- Test it the way lesson 5 describes: run it over historical logs to see how often it fires, then confirm it fires on sample data. Only generate failed sign-ins against a test tenant you own or are authorised to use.
- Response for a hit with a success: confirm with the user, revoke their sessions, reset the password, check recent activity and mailbox rules, and make sure multifactor authentication is required. Block or rate-limit the source address if that is possible.
- The best long-term defence is not a rule. Multifactor authentication, blocking legacy authentication, banned-password lists and smart lockout all make a spray far less likely to succeed, and the rule tells you when someone is trying.

### Common mistakes
- Reusing a per-user brute-force threshold, which a spray stays under by design.
- Alerting only on failures and ignoring the success that follows, which is the event that matters most.
- Building the rule with a single short window, so slow sprays over days are never seen.
- Allow-listing a whole country or cloud provider range to quiet the alerts, which also hides real attacks.

### Key terms
- **Password spraying**: trying a few common passwords against many accounts to avoid lockouts.
- **Distinct count**: the number of different values, here different accounts, seen in a window.
- **Sign-in log**: the identity provider's record of each authentication attempt, with its result code.
- **Smart lockout**: a feature that locks out a sign-in source after repeated failures while letting the real user continue.
