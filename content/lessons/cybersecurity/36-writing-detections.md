# Module 36: Writing Detections

A SIEM only finds what someone has told it to look for. That instruction is a **detection**: a rule or saved search that turns raw events into an alert. Writing a good one is a skill of its own, because a rule that fires too often is ignored and a rule that never fires gives false comfort. This module covers what makes a detection good, how to choose logic and thresholds, how Sigma rules make detections portable, how the same idea looks in Splunk SPL and Microsoft KQL, how to test, tune and document a rule, and how to detect password spraying in cloud sign-in logs. The running example is password guessing against a Windows server. Addresses come from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: What makes a good detection

Picture a security team lead, Ben, who says: "I want an alert when someone is guessing passwords on our file server." That sounds like a finished request, but it is only a wish. Between the wish and a rule that works are decisions about what counts as guessing, which log records it, how many failures are too many, who will be woken up and what they should do. This lesson explains how to turn a wish into a detection idea worth building, and why most of the work happens before anyone opens a query editor.

### A detection is a question about behaviour

A **detection** is a rule or saved search that runs against your logs and raises an alert when it matches. The useful ones are built on behaviour rather than on a single fact. A rule that says "alert if the address 192.0.2.44 appears" works for one day, until the attacker uses another address. A rule that says "alert when one source fails to log on to many accounts within minutes" keeps working whatever address the attacker uses, because the behaviour is what is hard to change.

A good way to find behaviours is MITRE ATT&CK, a public catalogue of the techniques attackers use. Password guessing is listed as Brute Force, technique T1110, with sub-techniques for password guessing (T1110.001) and password spraying (T1110.003). Naming the technique your rule covers helps in two ways: it gives colleagues a shared description, and it lets you see across all your rules which techniques you cover and which you do not.

### Check the data before writing anything

A detection can only match what the logs record. Before you write logic, check that the behaviour leaves a trace. For failed logons on Windows, the trace is Security event 4625, which you met in the Windows security logs module. That event carries the account name, the source address, the logon type and a status code. If auditing for failed logons is switched off on the file server, there is nothing to match, and the best query in the world finds nothing. The common beginner failure is writing a query first and discovering weeks later that the field it relies on is empty.

So the order is: describe the behaviour, name the log source and event, list the fields you need (user, source address, time and outcome), confirm they exist by looking at a few real events, and only then write the logic.

### Two kinds of error

Every rule makes mistakes in one of two directions. A **false positive** is an alert for something harmless, such as a user who mistyped their password five times. A **false negative** is an attack the rule missed, such as guessing slow enough to stay under the limit. You cannot remove both. Tightening a rule so it fires less often produces fewer false positives and more false negatives, and loosening it does the reverse. The skill is choosing the balance that suits the risk: a rule guarding domain administrator accounts can accept more false positives than one watching a test server.

The cost of false positives is real. Each alert takes an analyst minutes to read and judge. When a rule fires fifty times a day and forty-nine are harmless, people stop looking closely. This is **alert fatigue**, and it is how the one real alert gets missed. A rule is worth having only if the people who receive its alerts will actually act on them.

### What a good detection has

Four qualities separate rules that last from rules that are switched off. A good detection is **specific**: it describes one behaviour, so that an analyst reading the alert understands what happened. It is **actionable**: the alert says what to check first, and someone owns the response. It is **tested**: you have seen it fire on bad behaviour and stay quiet on normal behaviour. And it is **documented**: the purpose, the logic and the reasons are written down, so that the person who inherits it in a year can trust it or retire it.

Applied to Ben's request, the one-sentence version is: "Alert when one source address fails to log on repeatedly and then succeeds, because that may mean a guess worked." That sentence names a behaviour, hints at the log source, and explains why it matters. The rest of this module builds it into a working rule.

### In practice

- Write the idea in one sentence before any code: "Alert when one source address fails to log on to many accounts in a short time, or fails repeatedly and then succeeds."
- List the log source, the event IDs and the fields you need. For this rule: Windows Security log, events 4625 (failure) and 4624 (success), with the account name, source address, logon type and time.
- Look at a handful of real events to confirm those fields are filled in, and note what a normal day looks like.
- Decide who receives the alert and what they do first, for example: check whether the successful logon came from an expected location.

### Common mistakes

- Writing a query first and finding out later that the logs do not contain the field.
- Alerting on every failed logon, which fires all day on mistyped passwords.
- Building on one indicator, such as a single IP address, that the attacker can change in seconds.
- Writing a rule with no owner and no response steps.

### Key ideas

- A detection turns events into an alert, and the best ones describe behaviour rather than one indicator.
- ATT&CK names the technique, for example T1110 for brute force, so rules can be compared and coverage understood.
- Check that the log source records the behaviour before writing logic.
- False positives waste time and cause alert fatigue; false negatives miss attacks; tuning trades one for the other.
- A good rule is specific, actionable, tested and documented.

### Key terms

- **Detection**: a rule or search that turns events into an alert.
- **False positive / false negative**: a wrong alert / a missed attack.
- **Alert fatigue**: analysts ignoring alerts because there are too many.
- **MITRE ATT&CK**: a public catalogue of attacker tactics and techniques.

## Lesson 2: Detection logic and thresholds

Ben's sentence says "repeatedly" and "short time", but a SIEM needs numbers. How many failures is repeated? Within how long? Counted per what? Most useful rules are built from three parts: a condition that selects the events, a count, and a time window. This lesson shows how to choose each part, how what you group by decides which attack you see, and how to base the numbers on data instead of guesses.

### Condition, count and window

The condition picks the events that matter: here, event 4625, a failed logon. The count is how many matches are needed before the rule fires. The window is the period in which they are counted. Together they form a **threshold rule**: "10 failed logons within 5 minutes". The window matters as much as the count. Ten failures spread across a month are ordinary typing mistakes, but ten in five minutes are almost certainly a program. A window that is too long lets slow guessing hide among normal mistakes, and one that is too short lets an attacker pause between bursts and never reach the count.

### What you count together

The second decision is the grouping: counted per what? The same events give different answers depending on the answer. If you group by source address, you count how many failures each machine produced, which finds one computer guessing at many accounts. If you group by user name, you count how many failures each account suffered, which finds one account under attack from anywhere.

This choice decides which attack you can see. In classic **brute force**, one source fires many guesses at one account, and both groupings catch it. In **password spraying**, the attacker tries one or two very common passwords against many accounts, then waits, specifically so that no single account fails often enough to be noticed. A per-user count stays at one or two failures for every account and never reaches the threshold. Only a count per source of how many accounts it tried reveals the pattern.

Follow the diagram. On one side, a single host guesses five passwords at one account, and the per-account counter climbs to five. On the other, a host tries one password against five different accounts, and each account's counter sits at one while the source's count of accounts tried reaches five. The lesson is that one threshold does not catch both, and a complete rule set has a rule for each shape.

{{visual:brute-force-vs-spray}}

### Sequences and context

Counting failures alone does not tell you whether the attacker got in. A **sequence** rule looks for events in order: many failures followed by a success from the same source. That is more serious than failures alone, because a success after guessing may mean a password was found. It deserves a higher priority than a plain count of failures, since it is the case where someone must act quickly.

Windows adds context you can use. Event 4625 records a logon type and a status code. Logon type 3 is a network logon, such as reaching a file share, and type 10 is a remote interactive logon, normally Remote Desktop. The type tells you how the attempt arrived, which helps you decide whether it was plausible. A flood of type 3 failures against a file server is a different story from type 10 failures against a workstation that nobody should reach from outside.

### Allow lists

Some sources are expected to produce failures: a vulnerability scanner that probes logons on purpose, or a monitoring service with an old password. An **allow list** excludes known-safe sources so they do not fire the rule every time. It must be narrow and recorded. Excluding a single approved scanner address with a written reason is sound; excluding a whole subnet because one machine was noisy hides every real attacker on that network. Review the list regularly, because machines are retired and addresses reused.

### Choosing numbers from data

The most common mistake is picking a number that sounds right. "Alert at 100 failures" feels safe, but nobody checked what normal looks like, and spraying never reaches 100 from any one address. Instead, count a week of failures per source in five-minute windows and look at the highest normal value. If your busiest honest source peaks at four failures in five minutes, a threshold of 10 leaves a safe margin and still catches guessing early. If you find sources sitting at 8, either the threshold needs raising or those sources need investigating, and now you know which question to ask.

### In practice

- Draft the logic as plain steps before choosing a query language:

```text
Source:    Windows Security log, events 4625 (failure) and 4624 (success)
Group by:  source IP address
Window:    5 minutes
Fire when: 10 or more failures, then at least 1 success from the same address
Exclude:   198.51.100.50 (approved vulnerability scanner)
```

- Count a week of failures per source first. If the busiest normal source peaks at 4 failures in 5 minutes, a threshold of 10 leaves a safe margin.
- Write the second rule for spraying separately: group by source address and count the distinct accounts tried, for example 10 different accounts in 10 minutes.
- Record the reason for every number, so the next person can adjust it knowingly.

### Common mistakes

- Picking a round number such as 100 without looking at real data.
- Counting only per user and missing password spraying.
- Adding an allow-list entry for a whole subnet when one host was the problem.
- Treating failures and a success after failures as the same alert, instead of giving the second a higher priority.

### Key ideas

- A threshold rule is a condition, a count and a time window.
- Grouping by source finds one machine guessing; grouping by user finds one account attacked; spraying needs a count of distinct accounts per source.
- A sequence of failures then success is more serious than failures alone.
- Logon type and status code in event 4625 show how the attempt arrived.
- Allow lists must be narrow, documented and reviewed.
- Set thresholds above what normal data shows.

### Key terms

- **Threshold**: the count that makes a rule fire.
- **Window**: the period in which events are counted.
- **Password spraying**: trying a few common passwords against many accounts.
- **Allow list**: known-safe sources excluded from a rule.

## Lesson 3: Sigma rules and portability

Ben's team uses Splunk. A partner company uses Microsoft Sentinel, and a third uses Elastic. A detection written in Splunk's query language is useless to the others, and every team ends up rewriting the same rules by hand. **Sigma** solves this by describing a detection once in a neutral format that a tool then translates into each SIEM's language. This lesson explains how a Sigma rule is built, how counting over time works in it, and how to use the public rule collection safely.

### The idea: write once, convert many times

A Sigma rule is a text file in YAML, a simple format of indented `key: value` lines. It does not run anywhere itself. Instead it says what to match, and a converter turns it into a query for the product you choose. The usual converter is the `sigma-cli` tool with plug-ins called backends, one for each SIEM. This is the same idea as a document format that many programs can open: the rule is the shared description, and the queries are what each product needs.

### The parts of a rule

A rule has descriptive fields and logic fields. `title`, `id` (a unique identifier in UUID form, so the rule can be referred to without confusion), `status` (for example `experimental` until it is proven), `description`, `author`, `date` and `level` (how serious a hit is) explain the rule to people. `falsepositives` lists what harmless activity may trigger it, and `tags` carry ATT&CK labels such as `attack.credential-access` and `attack.t1110`.

The logic lives in two places. `logsource` says which data the rule applies to, by `product` (windows), `service` (security) and sometimes `category`. This is how a converter knows to search the Windows Security log. `detection` holds one or more named blocks, conventionally called `selection` or `filter`, that list the field values to match, and a `condition` that combines them in a sentence, such as `selection and not filter`. Field names in `detection` follow the source's own names, such as `EventID`. Because each SIEM stores those fields under its own names, a **pipeline** maps Sigma's names to your system's names during conversion. If the mapping is missing, the converted query is valid but matches nothing.

### Counting over time with correlation rules

Before correlation, a Sigma rule is only a description of what one event looks like, which is why it cannot express "ten of them in five minutes" on its own. That gap matters because most behaviour-based detections, including every rule in this module, depend on volume or order rather than on a single event.

A basic Sigma rule matches single events: "event 4625 happened". The threshold ideas from the last lesson need counting over time, which newer versions of the Sigma specification handle with a **correlation rule**. A correlation rule does not look at logs directly. It refers to a base rule by its `name` or `id`, picks a field to group by (the key is spelled `group-by`, with a hyphen, and a misspelling is silently ignored), sets a time span and states a count condition: "at least 10 matches of the failed-logon rule per source address within five minutes". In the time span, units are case-sensitive: `5m` is five minutes, while `5M` would be five months. Support depends on the converter and backend you use, so check that yours handles correlation before relying on it, and test the output.

### Matching values inside a selection

Inside a `selection` block, the way you write the values decides the logic. Several fields in one block must all match, as if joined by "and": `EventID: 4625` together with `LogonType: 3` means failed network logons only. A list of values for one field means any of them may match, as if joined by "or": `LogonType: [3, 10]` matches network and Remote Desktop logons. A modifier after a field name changes how the comparison works, so `CommandLine|contains: 'whoami'` matches any command line that includes that word instead of requiring an exact value. Reading these small conventions is most of what it takes to understand a rule written by someone else.

### Using community rules safely

The public SigmaHQ repository holds thousands of rules written by the community, which makes it a good place to start and a good way to learn how experienced people describe behaviour. A downloaded rule is not a finished one, though. It was written against someone else's logging and someone else's noise. Convert it, run it over your own historical logs, look at the hits, and tune it as the next lessons describe before it alerts anyone. Treat the rule's `level` and `falsepositives` fields as the author's opinion from their own network, and replace them with what you observe in yours.

### In practice

- A base rule for failed Windows logons, and a correlation rule that counts them:

```yaml
title: Failed Windows Logon
name: failed_logon
id: 6f1c2d84-3b7a-4e55-9c10-5a8d2e7b9f01
status: experimental
description: A failed logon recorded in the Windows Security log.
author: HackLynx example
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
author: HackLynx example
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

The first document defines what a failure is. The second, after the `---` line, refers to it by name and says how many are needed. Splitting them lets other rules reuse the same base.

- Convert a rule to a query by choosing a backend and a pipeline: `sigma convert -t splunk -p splunk_windows rule.yml`. Check the pipeline names for your version with `sigma list pipelines`.
- Always open the converted query and read it before deploying. You should recognise the logic you wrote.

### Common mistakes

- Deploying a downloaded rule without testing it on your own logs.
- Forgetting that field names depend on the log source and pipeline, so a converted query matches nothing.
- Leaving `falsepositives` empty. Every rule has some.
- Assuming every backend supports correlation rules.

### Key ideas

- Sigma describes a detection once in YAML, and a converter produces a query for each SIEM.
- `logsource` chooses the data; `detection` holds named selections and a `condition`.
- A pipeline maps Sigma field names to your SIEM's.
- Correlation rules count and group matches of other rules over a time span.
- Community rules are a starting point and must be tested on your own data.

### Key terms

- **Sigma**: an open, vendor-neutral format for detection rules.
- **Backend / pipeline**: the parts that convert a rule to a target SIEM and map its field names.
- **Correlation rule**: a rule that counts or links the matches of other rules.
- **SigmaHQ**: the public collection of community Sigma rules.

## Lesson 4: Search languages: SPL and KQL basics

Whether a rule starts life as a Sigma file or an idea on paper, it ends up running as a query in your SIEM's own language, and analysts constantly read, adjust and write these queries by hand. Two languages cover most of the market: SPL in Splunk, and KQL in Microsoft Sentinel and Defender. They look different, but they share a structure, and once you see it you can read either. This lesson teaches that structure with the brute-force rule as the example.

### Both languages are pipelines

Each language reads left to right as a conveyor belt. Data enters at the left, and each step, separated by the pipe character `|`, filters, changes or summarises what the previous step produced. The same five steps appear in nearly every detection: choose the data, filter to the events you want, group and count, filter the counts, show the result.

**SPL**, Splunk's Search Processing Language, starts with a search naming the data, such as an index and a source type, and the first words can already filter. Later commands include `where` (filter on a calculated value), `stats` (group and aggregate), `eval` (create or change a field), `table` (choose columns) and `sort`. **KQL**, the Kusto Query Language, starts with a table name, for example `SecurityEvent`, then pipes through operators such as `where`, `summarize` (group and aggregate), `extend` (add a field), `project` (choose columns) and `order by`. The names differ, but `stats` and `summarize` do the same job, as do `eval` and `extend`, and `table` and `project`.

### Reading the brute-force query

Take the rule from lesson 2: failures then a success, from one source, in five minutes. The SPL version, shown below in practice, selects the Windows Security events 4625 and 4624, slices time into five-minute buckets with `bin`, and then `stats` counts failures and successes for each bucket and source address. The final `where` keeps only the rows with at least 10 failures and at least one success. The KQL version does the same: `where` limits the events, `summarize` counts each type per address and five-minute `bin`, and a final `where` filters the counts.

Notice what both versions leave out. They count successes in the same window but do not prove the success came after the failures; a success at the start of the window followed by ten failures would match. A stricter rule checks the order, using a sequence feature of the product. Knowing what your query does not prove is as important as knowing what it does.

### Field names are not universal

The queries above use field names that exist in a particular setup. In Splunk, field names come from the add-on or data model that parses the logs; the Splunk Add-on for Microsoft Windows, for instance, exposes `EventCode` and `Source_Network_Address`. In Sentinel, the `SecurityEvent` table uses names such as `EventID`, `IpAddress` and `TargetUserName`. A query copied from a blog post fails quietly when its field names do not exist in your environment: it runs, returns nothing, and looks like a healthy quiet network. Always run a small search first and look at the real fields.

### Building a query step by step

Nobody writes a long query correctly in one go. Write the first line, run it, and look at a few raw results to confirm that the data is the data you expect. Then add one pipe, run it again, and check that the output changed in the way you intended. If the count suddenly drops to zero after adding a filter, you know exactly which line caused it. This habit works in both languages, and it also explains why a detection engineer reads queries slowly: each pipe is a claim about the data that can be wrong.

### Time windows and schedules

Set the time range inside the query, and make the rule's run schedule match it. If a rule looks at the last hour but runs every five minutes, the same events are counted and alerted repeatedly. If it looks at the last five minutes but runs every hour, there are blind gaps. Both mistakes are common, and both come from forgetting that a scheduled rule is a query plus a repeat interval. A related problem is that an attack straddling a window boundary may be split in two, with each half below the threshold. Overlapping windows, or a longer window with a higher threshold, close that gap.

### In practice

- The brute-force idea in SPL. Field names depend on your Windows add-on; these match the Splunk Add-on for Microsoft Windows:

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

- Before trusting either, run only the first lines and look at a few raw results to confirm that the field names exist and hold addresses.

### Common mistakes

- Copying a query from the internet without checking field names and index or table names in your own environment.
- Searching "all time", which is slow and expensive, instead of a short window.
- Forgetting that a window boundary can split an attack in two.
- Letting the schedule and the search window disagree.

### Key ideas

- Both languages are pipelines: choose data, filter, group and count, filter the counts, show the result.
- `stats`, `eval` and `table` in SPL correspond to `summarize`, `extend` and `project` in KQL.
- A query proves only what it states: check what it leaves out, such as the order of events.
- Field and table names differ per environment, so look at the real data first.
- The search window and the run schedule must be chosen together.

### Key terms

- **SPL**: Splunk's search language.
- **KQL**: the Kusto Query Language used in Microsoft's security products.
- **Pipe**: passing the output of one command to the next.
- **Aggregation**: grouping events and counting or summarising them (`stats`, `summarize`).

## Lesson 5: Testing, tuning and documenting rules

Ben's rule now runs, which feels like the end. It is the middle. A rule that has never been seen to fire is a guess, and a rule nobody can explain is a liability for whoever inherits it. This lesson covers the three habits that turn a query into a dependable detection: testing it on data, tuning it with evidence, and writing it down, and why rules need looking after over time.

### Test it two ways

Testing answers two separate questions. First: does the rule stay quiet on normal behaviour? Run the query over a period of historical logs, say a week, and count how often it fires. If it produces 300 alerts, it will bury the team, and you have found that before it cost anyone anything. Look at each kind of hit and ask whether a person would want to be told.

Second: does it fire on the bad behaviour? A rule can be quiet because it is well tuned or because it is broken, and only a positive test tells them apart. In a lab you own, generate a few failed logons followed by a success against a test account, or replay saved sample events, and watch the rule fire. Only ever do this on systems you own or have written permission to test. Note how long the alert took to appear, because a rule that fires thirty minutes after the event may be too slow to help.

### Tune with evidence

**Tuning** adjusts thresholds, windows and allow lists using what testing and real alerts show. The discipline that matters is changing one thing at a time and recording why, so you can tell which change had which effect. If the week of history shows three alerts, all from the scanner that Ben's team runs on Tuesdays, the right fix is a narrow allow-list entry for that scanner with a note, not a higher threshold for everyone.

The tempting shortcut is to raise the threshold until the alerts stop. That silences the noise and also the real detection: an attacker who stays just below your new number is now invisible. Treat any change that reduces alerts as a risk to be examined, and ask what attack you can no longer see.

Keep measuring after launch. Count how many alerts the rule produced, how many were real, and how long each took to judge. A rule that is almost always a false positive needs changing or retiring. A rule that never fires may be fine, or may be broken because a log field changed, which is why testing is repeated and not done once.

### Re-test when something changes

A rule that passed its tests in December can fail in March without anyone editing it. An operating system update may rename a field, an administrator may switch off a logging policy, or the collection agent may be replaced and drop events. Keep your lab test as a repeatable procedure with the exact steps and the expected alert, and run it after any change to logging, to the SIEM or to the rule. Some teams also run a small scheduled check that confirms the log source is still sending events at all, because a silent log source makes every rule built on it silently useless.

### Document the rule

A rule record answers the questions an analyst will have at three in the morning, or a new colleague will have a year later. It states the purpose, the ATT&CK technique, the log source, the logic and the threshold with the reason for the number. It lists known false positives, the response steps, the owner and the history of changes. Without it, nobody dares change the rule or delete it, and the analyst who receives its alert cannot tell what to check first.

### Detection as code and ageing

Many teams keep rules as files in version control, such as Git, which records who changed what and when, lets a second person review a change before it goes live and allows a bad change to be undone. This is often called **detection as code**, and Sigma files suit it well because they are plain text. Rules also age. Logging settings change, software updates rename event fields, networks are reorganised and attackers change methods, so a rule that worked last spring may silently stop working. Schedule a review, and retire rules that no longer give value, because every rule you keep costs maintenance.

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

- Run the historical test first and read each hit before changing anything.
- A lab test needs permission. Only generate failed logons against systems you own or are explicitly authorised to test.
- Put the rule file and its record in version control, and ask a colleague to review the change before it is enabled.

### Common mistakes

- Deploying a rule without ever seeing it fire.
- Tuning by raising the threshold until the alerts stop, which may also stop real detection.
- Changing several settings at once, so nobody knows which one mattered.
- Leaving rules undocumented, so nobody knows why they exist or whether they still work.

### Key ideas

- Test both ways: quiet on normal history, and firing on a safe, authorised sample of the attack.
- Tune with evidence, one change at a time, and ask what you can no longer see after each change.
- Measure real alerts after launch: how many were real, harmless and how long each took.
- Document purpose, logic, threshold reasons, false positives, response and owner.
- Keep rules in version control and review them, because detections age.

### Key terms

- **Tuning**: adjusting a rule to reduce false positives while keeping detection.
- **Detection as code**: managing rules as version-controlled files with review.
- **Rule documentation**: a record of a rule's purpose, logic, tests and response steps.
- **Retire**: remove a rule that no longer gives value.

## Lesson 6: Detecting password spraying in cloud identity logs

So far the rule watched a Windows server. Most organisations now also sign in to cloud services such as email and file sharing through an identity provider like Microsoft Entra ID, and attackers know it. Those sign-in pages face the whole internet, so the guessing never stops. This lesson applies everything so far to that setting: why per-account counts fail against password spraying, what to count instead, how to read the result codes, and how to raise the priority when a guess succeeds.

### Why the old threshold misses it

Brute force hammers one account with many passwords, and most systems answer it with lockout after a few failures. Attackers adapted. **Password spraying** tries one or two very common passwords, such as a season and a year, against many accounts, then waits before the next round. Each account sees one failure, nowhere near a lockout, and a rule that counts failures per user never fires. The attacker only needs one person out of hundreds to have chosen a weak password.

The answer is to change what you count. Instead of failures per account, count the number of **distinct accounts** that failed from the same source (or the same network range) in a time window. A source that fails against ten or twenty different accounts in an hour is not a person who forgot a password. A distinct count, the number of different values in a set, is the tool for this, and both SPL and KQL provide one (`dcount` in KQL).

### Reading sign-in results

Identity providers write one record per sign-in attempt, with a result code that says what happened. In Entra ID, code `0` means success, `50126` means an invalid username or password, `50034` means the user does not exist in the directory, and `50053` means the account is locked. A spray typically produces many `50126` results, plus some `50034` results because attackers also guess at names that do not exist. The exact codes and their meanings can change, so check Microsoft's current documentation of sign-in error codes before you depend on them.

The same record tells you the source IP address, the application that was targeted, the user agent and the location. These extra fields help you decide what you are looking at: failures against one application from an unexpected country are different from failures against the main sign-in page from your office.

### The success is the alarm

The real danger of a spray is the one that works. After a run of failures, one valid password produces a success, and that account may now be in an attacker's hands. So the detection has two levels. A lower-priority alert says "this source is spraying", which prompts blocking and closer monitoring. A high-priority alert says "this source was spraying and a sign-in from it then succeeded", which prompts immediate action on that account. Joining the two is what turns a noisy signal into an actionable one.

### Evasion and noise

Careful attackers rotate addresses, use cloud hosting or anonymising services and spread attempts over days. Group by IP address, but also look at the user agent, country and targeted application, and treat a pattern across several sources as one campaign. Because a slow spray slips under a five-minute rule, run a second rule over 24 hours with a lower threshold. On the other side, know your noise. Many staff behind one office address can look like one source with many users, a misconfigured mail client may retry old passwords, and a service account with an expired password fails constantly. Allow-list known egress addresses with a recorded reason, as lesson 5 describes, and never whole countries or cloud ranges, which would hide real attackers.

### Telling a spray from honest mistakes

Thinking about the people behind the numbers helps you tune. On a Monday morning, many staff return from holiday and mistype passwords, so failures rise but they come from known office addresses and are spread across the day. A spray looks different: the failures arrive in a tight burst from one outside address, against account names in alphabetical or list order, often including accounts that have left the company. Checking those details in the hit, such as whether the targeted names include non-existent ones, whether the user agent is an unusual script and whether the same address appears again tomorrow, lets you answer quickly whether it is an attack or an office with a stuck mail client.

### Defence matters more than detection

A detection tells you someone is trying; it does not stop them. The stronger protection is to make a guessed password worthless. Multifactor authentication means a correct password alone does not sign anyone in. Blocking legacy authentication closes older protocols that cannot ask for a second factor. Banned-password lists stop the very common choices, and smart lockout, which locks out the sign-in source after repeated failures while letting the real user continue, slows the guessing. The rule's job is to tell you when those defences are being tested.

### In practice

- A KQL starting point for Microsoft Sentinel using the `SigninLogs` table. It finds one source address failing against many different accounts in an hour:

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

- To raise priority when a spray succeeds, collect the addresses from the query above and look for successful sign-ins (`ResultType == "0"`) from the same address:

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

### Common mistakes

- Reusing a per-user brute-force threshold, which a spray stays under by design.
- Alerting only on failures and ignoring the success that follows, which is the event that matters most.
- Building the rule with a single short window, so slow sprays over days are never seen.
- Allow-listing a whole country or cloud provider range to quiet the alerts, which also hides real attacks.

### Key ideas

- A spray tries few passwords across many accounts, so count distinct accounts per source, not failures per account.
- Result codes such as 50126 and 50034 mark failed attempts; confirm current codes in Microsoft's documentation.
- A success from a spraying source is the high-priority event.
- Add a slower, longer-window rule for patient attackers, and allow-list narrowly.
- Multifactor authentication, blocking legacy authentication, banned passwords and smart lockout prevent the damage; the rule shows the attempt.

### Key terms

- **Password spraying**: trying a few common passwords against many accounts to avoid lockouts.
- **Distinct count**: the number of different values, here different accounts, seen in a window.
- **Sign-in log**: the identity provider's record of each authentication attempt, with its result code.
- **Smart lockout**: a feature that locks out a sign-in source after repeated failures while letting the real user continue.
