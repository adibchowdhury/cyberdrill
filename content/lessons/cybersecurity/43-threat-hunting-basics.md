# Module 43: Threat Hunting Basics

Detections wait for a rule to fire. **Threat hunting** goes the other way: a person assumes an attacker may already be inside, picks a specific idea of what that would look like and searches the data for it. Hunting finds what rules missed, and just as importantly it produces new rules. This module covers what hunting is and is not, how to form a hypothesis from intelligence, the data and tools hunters use, how baselines and outliers expose odd behaviour, and how to document a hunt and turn it into a detection. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented host and user names, and the defensive view only.

## Lesson 1: What threat hunting is and is not

A security team's alerts come from rules that someone already wrote. A rule can only catch what its author thought of, so an attacker who behaves in a way nobody anticipated passes every rule and leaves no alert behind. Threat hunting is the answer to that blind spot: instead of waiting for the next alert, a person decides what a hidden attacker would look like and goes looking for it. This lesson explains what a hunt is, how it differs from the work it is often confused with, the styles of hunt you will meet, and what a hunt leaves behind even when it finds nothing. The example is a fictional freight company, Brightfield Logistics, whose security team decides to look for attackers who keep access with scheduled tasks.

### What a hunt is

**Threat hunting** is the proactive, human-led search for attacker activity that existing alerts did not catch. Each word of that does work. It is *proactive*: nobody has raised an alarm. It is *human-led*: a person forms an idea and judges the results, even though software does the searching. And it targets activity that is *undetected*: if a rule had caught it, there would be nothing to hunt.

Hunters work from an **assume breach** mindset. Rather than asking "are we secure?", which cannot be answered, they ask "if an attacker were already inside, what would I see?" That question is concrete enough to search for. Brightfield's hunter asks it about persistence, the way an attacker keeps access after a reboot or a password change: "if an attacker wanted to survive a restart on our servers, they might create a scheduled task, and we would see a new task that nobody in IT created."

A hunt is a planned search with a question, a scope and a time limit. It is not browsing through logs to see what looks odd, which produces thousands of unusual things and no way to decide which matter.

### What a hunt is not

Three other activities share a hunter's tools and are easily mistaken for hunting. **Alert triage** is the work of examining an alert a rule already raised and deciding whether it is real (module 42). The trigger is the alert; a hunt has no alert. **Incident response** deals with a compromise that is already confirmed, with the goals of containing it and recovering. A hunt may start an incident response when it finds something, but a hunt on its own is not one. **Vulnerability scanning** looks for weaknesses in systems, such as missing patches, and says nothing about whether anyone is exploiting them. Hunting looks for the attacker, not the open door.

### Three ways to start

Hunts are usually started in one of three ways. A **hypothesis-driven** hunt begins with a specific idea about attacker behaviour, like Brightfield's scheduled-task idea. An **intelligence-driven** hunt begins with a report, advisory or indicator that says an attacker group is active against organisations like yours (module 38), and the hunter checks whether the same behaviour is visible in the company's data. A **baseline-driven**, or anomaly-driven, hunt begins with the data: describe what is normal, then look at what is unusual compared with it. The three overlap in practice. A good hunt often begins with intelligence, turns it into a hypothesis and then uses a baseline to judge the results.

### The three honest outcomes

Every hunt ends in one of three ways. It may find an **intrusion**, in which case it hands over to incident response. It may find a **weakness or visibility gap**: a misconfiguration, or a log that was never collected, so the behaviour could not be searched for at all. Or it may find **nothing**. The last outcome is easy to mistake for failure and is not one. A hunt that finds nothing shows that a specific behaviour was searched for, with named data over a named period, and not seen. That is real information about the estate, and it often exposes missing logs along the way.

Hunts do fail in one way: when nobody can say afterwards what was searched for, in which data, or what the result meant. That is why lesson 5 spends so long on records.

### What a hunt leaves behind

The lasting value of a hunt is not the afternoon's search but what remains: a new detection that runs automatically, a tuned rule, a fixed logging gap or a documented baseline for the next hunter. A team that hunts well turns its manual work into automatic rules, so the hunters can move on to the next idea. If a hunt ends with only a feeling that things are probably fine, it was not finished. Ask at the end of every hunt: what will exist next month that did not exist before, and who will use it?

### What a hunt needs

Hunting depends on two things. The first is **data**: searchable logs with enough history (module 30). A hunter cannot find what was never recorded, and an empty result may only mean no data. The second is **time**: hours away from the alert queue, protected by managers, because a team that is always busy with alerts never gets to hunt. Hunting sits on top of good logging and good detection. It does not replace them. Small teams often start by protecting a few hours every fortnight and choosing one narrow question each time. That rhythm is more valuable than one heroic week a year, because each hunt leaves a baseline, a query or a rule for the next one to build on.

### In practice

- Ask "what would I expect to see if an attacker did X here?" before opening any tool.
- Set a time box, for example one day for a small hunt, and write the question down before you begin.
- Keep your scope small enough to finish: one technique, one group of systems, one time range. Brightfield's hunter chooses one technique, scheduled tasks, on Windows servers, over the last 30 days.

### Common mistakes

- Treating hunting as a replacement for good detection and logging. It sits on top of them.
- Searching with no question, finding thousands of unusual things and having no way to judge them.
- Counting a hunt as a failure when it finds nothing.

### Key ideas

- Threat hunting is a proactive, human-led search for attacker activity that alerts missed, starting from an assume-breach mindset.
- It differs from alert triage, incident response and vulnerability scanning.
- Hunts start from a hypothesis, intelligence or a baseline, and outcomes are an intrusion, a gap or nothing found.
- A hunt that finds nothing is still useful, and its lasting value is the detection, fix or baseline it leaves behind.
- Hunting needs searchable data and protected time.

### Key terms

- **Threat hunting**: a proactive, hypothesis-based search for undetected attacker activity.
- **Assume breach**: planning and searching as if an attacker is already inside.
- **Hypothesis-driven / intelligence-driven / baseline-driven**: the three common ways to start a hunt.
- **Visibility gap**: a behaviour you cannot see because the logs do not exist.

## Lesson 2: Forming a hypothesis from intelligence

"Is there an attacker in our network?" is the question every hunter would like answered, and it cannot be searched for. There is no query for "attacker". What can be searched for is a specific behaviour: a certain kind of log entry, from certain systems, in a certain period. The step that turns the big question into a searchable one is the hypothesis. This lesson shows how to write one, where the ideas come from, why behaviours make better starting points than indicators, and how to check that a hunt is possible before you spend a day on it. Brightfield Logistics, the fictional company from lesson 1, continues as the example.

### What a hypothesis is

A **hypothesis** is a testable statement about attacker behaviour in your environment: one you can prove wrong with the data you have. A useful template is: "If an attacker has [goal] using [technique] on [systems], we would see [evidence] in [data source]." Each blank forces a decision. The goal and technique say what to look for, the systems limit where, the evidence says what a hit looks like, and the data source says where to search.

Filled in for Brightfield: "If an attacker wants to keep access to our servers using scheduled tasks, we would see new tasks created by accounts that are not administrators, or tasks that start programs from folders any user can write to, in the Windows Security log." This can be tested. If the search finds nothing, the hypothesis is not supported in that data and period, and that is a result. "Attackers are in the network" has no such answer.

### Where hypotheses come from

A team never runs short of ideas. Threat reports and advisories describe what groups are doing now. The MITRE ATT&CK knowledge base (module 40) lists techniques and the groups that use them. Your own past incidents show what has already worked against you. Red team or purple team results show what your testers did without being seen, and the gaps on a detection coverage map show behaviour you cannot see today. Brightfield's idea comes from a vendor report on scheduled task persistence, and it matches a red cell on their ATT&CK map.

### Behaviour over indicators

A report usually offers two kinds of material. **Indicators** are specific artefacts, such as an IP address, a domain or a file hash. **Behaviours** are what the attacker does: creating a task, dumping credentials, moving to another server. Indicators are easy to search and just as easy for an attacker to change, since a new address costs almost nothing. Behaviours are far harder to change, because they come from what the attacker needs to do. This is the idea of the Pyramid of Pain in module 38. A hunt built on an indicator list finds yesterday's attack. A hunt built on a behaviour can find tomorrow's.

### Making the hypothesis narrow

Compare two hypotheses. "An attacker has persistence on our servers" is too broad: any result could be called interesting and none can settle it. "An attacker uses scheduled tasks for persistence on servers, so we would see new tasks created by unusual accounts or running programs from user-writable folders" is narrow enough to search and to be wrong about. It names the technique, ATT&CK **T1053.005** (Scheduled Task/Job: Scheduled Task), which attackers use for execution, persistence and privilege escalation.

It is also a good first hunt for a reason that matters later: administrators create scheduled tasks all the time, for backups, patching and monitoring. The behaviour is normal and malicious at once, so the hunt tests how well you can describe what normal looks like, which is the subject of lesson 4.

### Checking the hunt is possible

Before starting, ask three questions. Is the data you need collected at all? Is it kept long enough to cover your date range? And can you search it in reasonable time? For Brightfield, the Windows Security event 4698 (a scheduled task was created) exists only if auditing for that category is on. If it is on for only some servers, say so in the hypothesis and limit the scope accordingly, or add the logging first. Discovering halfway through a hunt that the log does not exist wastes the day and tempts you to report nothing found.

### Agreeing scope and manners

Ask a system owner what legitimate use looks like before judging. Backup, patching and monitoring software all create scheduled tasks, and the owner knows which. Agree the scope with your team lead too. Hunting reads large amounts of data and can touch information about employees, so follow your organisation's rules on who may search what. Searching logs can reveal when individual employees signed in and what they ran. Keep your queries to the question you wrote down, and do not follow a curious thread into someone's activity that has nothing to do with the hypothesis. If a hunt touches something sensitive, such as a senior manager's account or a legal hold, tell the team lead before going further, not afterwards.

### In practice

Write the hypothesis on one page with the source that inspired it, the ATT&CK technique, the systems in scope, the data needed, and what would count as suspicious and as normal:

```text
Hypothesis H-2026-014
Source:     Threat report on scheduled task persistence (vendor REP-2026-120)
Technique:  ATT&CK T1053.005 Scheduled Task
Statement:  If an attacker wants to keep access to our servers, we would see
            new scheduled tasks created by non-administrative accounts, or
            tasks that start programs from user-writable folders.
Data:       Windows Security event 4698, Task Scheduler Operational log,
            process creation logs
Scope:      All Windows servers, last 30 days
```

Read it as a reviewer: the source is named, the statement says what a hit looks like, the data is listed and the scope is bounded. Anyone could repeat this hunt from the page.

### Common mistakes

- A hypothesis so broad that every result is "interesting".
- Starting from an indicator list only, which finds yesterday's attack and misses today's.
- Not checking whether the log source exists, then discovering it halfway through.

### Key ideas

- A hypothesis is a specific, testable statement of the form goal, technique, systems, evidence, data source.
- Ideas come from reports, ATT&CK, past incidents, red and purple team results and coverage gaps.
- Prefer behaviours to indicators, because behaviours are harder for attackers to change.
- Keep it narrow, check that the data exists and is retained, and write it on one page with a scope.
- Ask system owners what normal looks like before judging.

### Key terms

- **Hypothesis**: a specific, testable statement about attacker behaviour.
- **Technique (ATT&CK)**: a documented way attackers reach a goal, such as T1053.005.
- **Persistence**: keeping access after a restart or a password change.
- **Scope**: the systems, time range and behaviour a hunt covers.

## Lesson 3: Data and tools for hunting

A hunt is a question put to data, so the answer can never be better than the data. A hunter with a sharp hypothesis and logs that do not contain the evidence will find nothing and learn nothing. This lesson covers where hunting data comes from, which Windows logs carry scheduled-task activity, the tools you search with, how retention limits a hunt, and how to check that a search works before you trust its silence. By the end you should be able to name the sources for a hypothesis, write a first query, and avoid the most common mistake in hunting, which is mistaking an empty result for an all-clear. Brightfield Logistics's scheduled-task hunt continues.

### Where hunting data comes from

Hunting uses the same sources as detection (modules 30 to 33), searched more widely and over longer periods. The most useful groups are **endpoint telemetry**: process creation with command lines, and file and registry changes. Then **authentication logs**, which show who signed in where. **DNS and proxy logs** show what machines contacted, **network flow records** summarise connections, and **cloud audit logs** record what was done in cloud accounts. The skill is matching the hypothesis to the source that would show the behaviour. A hunt for stolen credentials starts in authentication logs. A hunt for persistence starts on the endpoints.

### The scheduled-task trail on Windows

For Brightfield's hypothesis, several Windows sources record scheduled tasks, and they are worth knowing separately because each has a catch.

Security event **4698** means "a scheduled task was created". Windows documents it under the audit subcategory **Other Object Access Events**, and the event is written only if that auditing is switched on. The event carries the name of the task, the account that created it and the task definition itself. Two neighbours are 4699, a task deleted, and 4702, a task updated.

The **Microsoft-Windows-TaskScheduler/Operational** log records the Task Scheduler service's own activity, including a task being registered (event 106) and started. That log may not be enabled (many guides report that it is off by default, though Microsoft's documentation does not say so), so check on a real machine whether it holds anything before you rely on it.

In practice a single source is rarely enough, and the combination is what makes a hunt reliable: the event says who created the task and when, the XML file says what it runs, and the process creation log says how it was created. When two sources disagree, for example a task XML file with no matching 4698 event, that disagreement is itself a lead, because it may mean auditing was off at the time or the task was created in an unusual way.

Task definitions are also stored as XML files under `C:\Windows\System32\Tasks`. They are useful for looking at what a task actually runs, and they exist even when auditing is off, though they do not tell you who created the task or when. Finally, **process creation** logs from Sysmon (event 1) or an endpoint product show `schtasks.exe` being run and with what command line.

### Tools: where you search

Most searching happens in the **SIEM** (module 34) with its query language. Endpoint detection and response consoles (module 14) search endpoint telemetry directly and often allow a live check of a host. Sysmon, a Sysinternals tool from Microsoft that you install as a service and driver, adds detailed endpoint events where the standard logs are thin. For the live state of one machine, two command-line tools help: `schtasks /query /fo LIST /v` lists the machine's tasks with their actions in plain text, and the PowerShell cmdlet `Get-ScheduledTask` returns the same information as objects you can filter. For analysis too large for a console, hunters use scripts or notebooks (module 45).

### Retention and the limits of a hunt

**Retention** is how long logs are kept and searchable. If logs are kept for seven days you cannot hunt across a month, however good your question is. State the available date range in the hunt record. If the range is shorter than the behaviour needs, the honest conclusion is "not enough data", not "nothing found". Also remember that hunting reads a great deal of data, and the results, with usernames, hostnames and command lines, belong in a place that only the security team can read.

### Search narrow first, and test the search

Start with the narrowest query that could prove the hypothesis, look at how many results it returns, and widen it only if you need to. One huge query across every host and all time tends to time out or to bury the signal under noise.

Then test the search itself. Create a harmless scheduled task on a test server, run the query and confirm that it appears. A query that cannot find a known example proves nothing when it finds no others. This single habit prevents more false conclusions than any other.

### In practice

Save useful queries with a comment describing the question, the time range and the log sources. Two examples follow. The first is Splunk's search language, SPL:

```text
index=wineventlog EventCode=4698
| rex field=Message "Task Name:\s+(?<task_name>[^\r\n]+)"
| stats count, dc(host) AS hosts, values(Subject_Account_Name) AS creators BY task_name
| sort count
```

Read it line by line. The first line selects event 4698 from the Windows event index. The second extracts the task name from the message text into a field called `task_name` (the pattern assumes the rendered message contains a `Task Name:` line, as Microsoft's field description for event 4698 does). The third counts the events for each task name, counts distinct hosts with `dc(host)`, and lists the creating accounts. The field name `Subject_Account_Name` depends on how your Splunk add-on extracts the event, so check it against your own data. The last line sorts by count, so the rarest tasks are easy to find. The same idea in KQL for Microsoft Sentinel:

```kusto
SecurityEvent
| where EventID == 4698
| summarize creations = count(), hosts = dcount(Computer) by SubjectUserName
| order by creations asc
```

This one counts creation events and distinct computers per account (`dcount` returns an estimate, which is close enough for ranking), with the accounts that create the fewest tasks first. Field names depend on how your SIEM parses the event, so check them against your own data before trusting a result.

### Common mistakes

- Assuming a log source is on because the documentation says it exists. Verify with a real event.
- Running one huge query across all hosts and all time, which times out or hides the signal.
- Forgetting that an empty result may mean "no data" rather than "no activity".

### Key ideas

- Hunting uses endpoint, authentication, DNS and proxy, network and cloud data, chosen to match the hypothesis.
- Scheduled tasks leave traces in Security event 4698 (needs Other Object Access auditing), the Task Scheduler Operational log (may be off, so check), task XML files and process creation logs.
- Tools include the SIEM, endpoint consoles, Sysmon, `schtasks` and `Get-ScheduledTask`.
- Retention limits how far back you can hunt, and results must be stored securely.
- Search narrow first, and prove the query can find a known example.

### Key terms

- **Telemetry**: data about activity collected from systems.
- **Event 4698**: Windows Security event recording the creation of a scheduled task.
- **Sysmon**: a Microsoft Sysinternals tool that logs detailed endpoint events, such as process creation, to the Windows event log.
- **Retention**: how long logs are kept and searchable.

## Lesson 4: Baselines and spotting outliers

A hunter opens a list of every scheduled task created on the company's servers in the last month and sees five hundred rows. Which ones matter? Without knowing what is normal, there is no way to say. A task called `BackupNightly` on every server is clearly routine, but is a task called `OneDriveSyncHelper` on one server routine too? This lesson teaches how to describe normal, how to find what stands out from it, and how to judge a lead without either ignoring it or chasing every oddity. By the end you will be able to build a baseline from log data, read a stacked result, rank leads using clues and handle a suspicious find without damaging evidence. The scheduled-task hunt at Brightfield Logistics continues.

### What a baseline is

A **baseline** is a description of normal behaviour, built from data. For scheduled tasks on servers it answers questions such as which tasks exist, which accounts create them, which programs they run and when they run. The word to hold on to is *representative*. A baseline built from one quiet week will miss the month-end reporting job and the quarterly patch cycle, which would then appear as new and suspicious. Use a period long enough to include them, and record its dates. Build the baseline from the same data you will hunt in, so the two can be compared directly.

A baseline must also be free of the attack. If an intruder was already creating tasks during the baseline period, their tasks would be counted as normal. One reason hunters ask system owners questions, rather than relying only on the data, is to guard against that.

### Outliers are leads, not verdicts

An **outlier** is a value that stands out from the baseline: a task that appears on one server out of a hundred, or one created at 03:00 by an account that never creates tasks. Treat it as a **lead**, something to check. Most leads turn out to be legitimate and unusual: a developer's script, a one-off maintenance job. A hunter who treats every outlier as an attack soon loses the team's trust, and one who ignores them all finds nothing.

### Three ways to find outliers

**Stacking** counts how often each value appears and reads the rarest ones. It is also called least-frequency or long-tail analysis, and lesson 6 covers it in detail. **Grouping** compares similar machines. All the web servers should have almost the same tasks, so a task on only one of them deserves a look. **Time analysis** looks at when things happen: activity at odd hours, or a task that fires at an unusual interval. A task that runs every few minutes through the night, when the server is otherwise idle, is a different kind of lead from one that runs once a month, even if the program is the same. Time analysis works best on top of a stack, to rank the rare items you have already found.

### Rare is not bad, and common is not safe

Two warnings protect against opposite mistakes, and a hunter needs both in mind at once. Rare is not the same as bad: a new backup product has few installs at first and will look like an outlier. And common is not the same as safe: attackers often name their task after a genuine one, such as a Microsoft-sounding name, hoping to hide in a long list. So look at what a task actually *runs* and *who created it*, not only at its name. A genuine task nearly always runs a program from a system folder or a known software directory and was created by the software's own account. A fake one tends to differ in one of those details, and reading the definition is how you notice.

### Clues that raise suspicion

For scheduled tasks, several clues are worth checking. A task that runs a script interpreter or command shell, such as `powershell.exe` or `cmd.exe`, with encoded or hidden arguments. An action in a folder any user can write to, such as a temporary directory or a user profile. A task created by an unexpected account, or on a server that never normally gets new tasks. A task created shortly after an unusual sign-in to that server.

No one clue proves anything. Judge the whole picture. A task is far more suspicious when several clues combine: a rare name, run from a user folder, created at 03:00 by a standard user.

### Asking the owner

A short question settles many leads. "Task `Cleanup_Temp_Files` runs a script from `D:\Tools` on `HR-APP-01`. Did you set it up?" If the owner says yes and describes the script, the lead is explained, and you record who explained it, and ideally keep their reply with the record. If the owner has never heard of it, that is a stronger finding than any query result. Ask neutrally: describe what you saw and ask whether it is theirs, rather than suggesting an answer. An owner who is asked "this is yours, right?" will often agree to be helpful, and the lead is then wrongly closed.

### If something looks malicious

Stop hunting and follow the escalation steps in your procedure (module 42). Do not delete the task, restart the server or browse the host in ways that destroy evidence. The first job is to preserve what is there and pass it to the people who handle incidents. Record the exact time you saw the task, the host, the task name and the query that found it, and take a copy of the task's XML definition if your procedure allows. Deleting the task would remove the clearest evidence of how the attacker got in, and tell them they have been noticed.

### In practice

Build the baseline first and record the date range. Work through the rare items in order, and write a short verdict on each: explained (with who explained it), unexplained, or suspicious. Here is a stacked result for new tasks over 30 days:

```text
Stacked result: new tasks in 30 days (servers)
Count  Task name                    Creator          Hosts
 412   BackupNightly                svc-backup         38     expected: backup agent
 380   AVUpdate                     SYSTEM             38     expected: security software
  36   PatchWindow                  svc-patching       36     expected: patch tooling
   1   OneDriveSyncHelper           jlee                1     UNEXPLAINED: standard user, server
   1   Cleanup_Temp_Files           jordan.admin        1     explained: owner confirmed
```

Read it from the bottom. The last two rows are the long tail. `Cleanup_Temp_Files` was explained by its owner, so it is done. `OneDriveSyncHelper` is created by a standard user on a server, with a name that imitates a well-known product: two clues together, so it is a lead worth escalating. The top rows are routine and account for almost all the volume, which shows why reading the tail first saves time.

### Common mistakes

- Baselining a period that already contained the attack, which makes the attack look normal.
- Chasing every rare item with the same effort instead of ranking by the clues above.
- Marking a lead "explained" without recording who explained it.

### Key ideas

- A baseline describes normal behaviour from a representative period, free of the attack.
- An outlier is a lead to check, not a verdict.
- Find outliers by stacking, grouping similar hosts and time analysis.
- Look at what a task runs and who created it, and weigh several clues together.
- Ask the owner, record who explained a lead, and preserve evidence if something looks malicious.

### Key terms

- **Baseline**: a record of normal activity to compare against.
- **Outlier**: a value that stands out from the baseline.
- **Stacking (long-tail analysis)**: counting values and examining the rarest.
- **Lead**: an unusual finding that needs checking.

## Lesson 5: Documenting hunts and converting them to detections

At the end of a long day, the hunter at Brightfield Logistics has run a dozen queries, found one odd task and cleared the rest. If all of that stays in a browser history and a memory, the work is nearly worthless: nobody can repeat it, a reviewer cannot check it, and in three months nobody knows whether scheduled tasks were ever searched. Writing the hunt down, and turning what it taught into automatic detections, is what makes hunting accumulate instead of evaporate. This lesson shows what a hunt record contains, how to record negative results and gaps honestly, how to turn a good search into a rule and what to do when a hunt finds a real intrusion.

### What a hunt record contains

A **hunt record** is the written account of one hunt. It should hold the hypothesis and where it came from, the ATT&CK technique, the scope and date range, the data sources used and their gaps, the queries run, the results including each lead and its verdict, the conclusion, and the actions that follow. Each part answers a question a later reader will ask. Why was this hunted? What exactly was searched? Could the answer be wrong because of missing data? What was done about it?

Write the record while you work, not afterwards. Paste each query and its result count as you change the search. Reconstructing a day's work from memory on a Friday afternoon produces a vague record, and vagueness is exactly what the record is meant to remove.

### Recording nothing found, and recording gaps

Negative results deserve the same care as positive ones. "No tasks matching these conditions in 30 days across 120 servers, with the Task Scheduler Operational log enabled on 80 of them" is a precise and useful statement. "Found nothing" is not: it does not say what was searched or where.

Gaps belong in the record too. If 40 of the 120 servers did not log event 4698, the hunt covered 80 servers, not 120, and the record must say so. The gap then becomes a ticket to fix the logging, which is one of the most valuable outputs of a hunt. A record that overstates its coverage is dangerous, because the next reader will assume those 40 servers were checked.

### Turning a hunt into a detection

The best hunts produce a rule. If a search was precise and its normal results were few, it can be scheduled so that it runs automatically and alerts on new matches. The practices from module 36 apply: set a threshold, add an **allow-list** of known-good tasks so that the backup and patching tools do not alert every night, test the rule and write the steps for the analyst who receives the alert. Brightfield's stacking query becomes a rule, "a new scheduled task created by an account that is not on the approved list", with the backup and patch accounts allow-listed.

Test the draft the way lesson 4 of module 37 describes: run it against the hunt's historic data. It should reproduce what the hunter found, and it should not fire constantly on normal tasks. A rule written from a hunt should also record its origin, for example the hunt ID, so that anyone who tunes it later can read what it was designed to catch.

Not every hunt becomes a rule. A search that depends on a person's judgement across noisy data may stay a recurring hunt, run monthly and reviewed by a human, because automating it would flood the team with alerts.

### Feeding results back

A hunt produces knowledge that other teams can use. New indicators go to the threat intelligence team. Baselines go to the detection engineers, who can use them to set thresholds. Lessons about how the team responded go into the playbooks (module 42). Visibility gaps go to whoever owns logging. A hunt whose findings stay with the hunter helps once. One whose findings reach these teams helps every later hunt. Make this concrete by listing in the record's actions who was told and what they were given, so that the loop can be checked later and nothing falls between teams.

### When a hunt finds a real intrusion

If a hunt finds something that looks like a real compromise, it stops being a hunt and becomes an **incident**. Stop searching, write down exactly what you found and where, hand over the evidence and your notes, and let the incident process take over. Resist the urge to investigate the host yourself in ways that could destroy evidence or warn the attacker. Your hunt record then becomes part of the incident's timeline, which is a good reason to keep it accurate.

### In practice

Write the record as the hunt proceeds, and review a draft detection against historic data before it goes live. Share a short summary for non-technical readers: what was asked, what was found and what changes. A complete record for Brightfield's hunt looks like this:

```text
HUNT RECORD H-2026-014 - Scheduled task persistence on servers
Hypothesis:  New tasks by non-admin accounts or running from user-writable paths
Technique:   T1053.005       Date range: 2026-11-17 to 2026-12-16 (UTC)
Scope:       120 Windows servers; event 4698 available on 80 (gap: 40)
Queries:     Q1 stack of task names by creator; Q2 actions in user-writable paths
Results:     1 unexplained task (OneDriveSyncHelper on APP-07), escalated as INC-4101
Conclusion:  Hypothesis supported on one host. Gap on 40 servers left unsearched.
Actions:     Enable audit policy on the 40 servers; new rule R-218 (new task by
             non-admin account) created from Q1; baseline stored for next hunt.
```

Notice what the record gives the next reader: the exact period and scope, the honest gap of 40 servers, the incident ID the finding was escalated under, and the rule that came out of it. Six months later, anyone can see that scheduled tasks were hunted, where, and what changed as a result.

### Common mistakes

- Keeping queries only in browser history or in someone's head.
- Turning a hunt into a rule without an allow-list, flooding the SOC with known-good tasks.
- Reporting "nothing found" without saying what was and was not covered.

### Key ideas

- A hunt record holds the hypothesis, technique, scope, data and gaps, queries, results, conclusion and actions.
- Record negative results and gaps as precisely as findings.
- Turn precise, low-noise searches into rules with thresholds and allow-lists, tested on historic data, and record the hunt ID.
- Some hunts stay recurring human reviews.
- Feed results to intelligence, detection engineering, playbooks and logging, and hand a real intrusion to incident response.

### Key terms

- **Hunt record**: the written account of a hunt, with its question, method, results and actions.
- **Negative result**: a hunt outcome in which nothing was found, recorded with its coverage.
- **Allow-list**: known-good values excluded from a rule to cut false positives.
- **Detection**: a rule or saved search that raises an alert when the behaviour appears.

## Lesson 6: Stack counting and long-tail analysis

Some hunts have no single thing to search for. There is no known bad file name, address or command, only a suspicion that something unusual is running. The method for that situation is as simple as it is useful: take every value a field holds across the whole estate, count how often each appears, and read the bottom of the list. Software that runs on every machine sits at the top, and the values seen on one or two machines sit at the bottom, in what is called the **long tail**. That is where odd activity often hides. This lesson teaches stack counting step by step, with the choices that make it work: which field to count, what to count, how to combine fields and how to avoid its traps. It builds on the baseline thinking in lesson 4.

### Count, sort, read the tail

**Stack counting**, also called frequency analysis or least-frequency-of-occurrence analysis, has three steps. Group events by one field, for example the name of the program a scheduled task runs. Count how many times each value appears. Then sort and read from the rare end. In a healthy environment the list is dominated by a few values everywhere, such as the backup agent and the antivirus updater, and ends in a tail of oddities. The hunter reads the tail, because an attacker's tool is likely to exist on one or two machines, not on hundreds.

The count tells you where to look, not what you found. A developer's build tool, a newly installed driver and a one-off administrator script all land in the tail. Rare means *different*, not *malicious*. Every tail value is a lead that needs a verdict, as in lesson 4.

### Choosing the field

The field should come from the hypothesis. For a hunt on scheduled task abuse, count task actions by the program they run, or by the folder it runs from. For a hunt on persistence, count autorun entries or new services. A good field has a limited number of normal values, so that abnormal ones stand out. A field with millions of unique values, such as a full command line that contains a timestamp, makes every row rare, and the technique stops working. When that happens, normalise the field (remove the timestamp) or choose another one.

### Count hosts, not events

Counting events misleads. One noisy machine can produce thousands of events for a single value, which makes that value look common even though it exists on only one host. Instead count **distinct hosts** per value, the distinct count. A value on 1 of 500 hosts is rare whether it appeared once or ten thousand times, and a value on 400 hosts is routine however quiet it is. Show the event count as a second column, because a value that is rare by hosts but runs constantly is itself informative.

### Stacking on more than one field

A single field gives a blunt picture, and combining two or three sharpens it. Counting the parent and child process together, for example `winword.exe` starting `powershell.exe`, is far more precise than counting either alone: PowerShell is common and so is Word, but the pair on a normal workstation is not. Adding the user, the path or the signature status separates the harmless from the odd. Each field you add makes the tail longer, so add them one at a time, only as needed.

### Time and comparison

Compare today's tail with last month's, because a single stack is only a snapshot. A value that has always been rare on one server is probably part of that server's role. A value that is new this week on many hosts may be a software rollout, or an intrusion spreading. A baseline of earlier stacks makes both readings possible, and it is a reason to save the stacked results of each hunt. Date each saved result and store it with the hunt record. When the same hunt is run again next quarter, the difference between the two lists, new values and values that vanished, is often more informative than either list alone.

### The head hides things too

Attackers know defenders read the tail, so some hide at the top by borrowing a popular name. A malicious program called `svchost.exe` but run from a user's folder is not rare by name, because every machine has genuine copies. Stacking by name alone misses it. Stack on the full path, the signer or the file hash as well, and the fake stands out as the one `svchost.exe` in a strange place. In the same way, a task named like a Microsoft task but run by a non-Microsoft program can only be found by stacking the task name together with the action it runs.

### In practice

A KQL example for endpoint process events (the table and column names depend on your product; here Microsoft Defender's `DeviceProcessEvents`). It counts how many hosts ran each scheduled-task creation command in the last 30 days and lists the rarest:

```kusto
DeviceProcessEvents
| where Timestamp > ago(30d)
| where FileName =~ "schtasks.exe"
| where ProcessCommandLine contains "/create"
| summarize Hosts = dcount(DeviceName), Runs = count() by ProcessCommandLine
| where Hosts <= 2
| order by Hosts asc, Runs desc
```

The first lines narrow the data to `schtasks.exe` runs that create tasks. `summarize` groups by command line and counts hosts (`dcount`, an estimate of the distinct count) and events (`count`). `where Hosts <= 2` keeps only the tail, and the last line puts the rarest first. The same idea in SPL, counting distinct hosts per parent and child pair:

```text
index=endpoint EventCode=1
| stats dc(host) as hosts, count by ParentImage, Image
| where hosts <= 2
| sort hosts
```

Here `EventCode=1` is Sysmon process creation (the index name and the field names `ParentImage` and `Image` depend on how your Sysmon events are ingested; `sysmon -s` prints Sysmon's own schema), `stats` groups by the parent program and the program it started, and the rest keeps the pairs seen on two hosts or fewer.

Work through the tail one value at a time: who ran it, from where, on which host, what happened before and after, and is it signed? Record each as expected, explained or needing escalation, as lesson 5 describes. Turn confirmed benign tail values into an allow-list so the next hunt starts with a shorter list, and turn a confirmed malicious pattern into a detection rule.

### Common mistakes

- Treating every rare value as an incident, which wastes time and teaches the team to distrust hunts.
- Counting events rather than distinct hosts, so one chatty machine hides everything else.
- Stacking on a field with millions of unique values, such as a full command line with timestamps in it, so every row is rare. Normalise or choose another field.
- Ignoring the common values. Attackers who copy a popular name can hide at the top of the list.

### Key ideas

- Stack counting groups events by a field, counts them and reads the rare values first.
- Rare means different, not malicious: every tail value is a lead needing a verdict.
- Choose the field from the hypothesis, one with a limited number of normal values.
- Count distinct hosts, and combine fields to sharpen the result.
- Compare with earlier stacks, and also check the head, because fakes can borrow common names.

### Key terms

- **Stack counting**: grouping events by a field and counting them to see what is common and what is rare.
- **Long tail**: the many values that appear only a few times in a count.
- **Least frequency of occurrence**: reviewing the rarest values first.
- **Distinct count**: the number of different hosts or accounts that show a value.
