# Module 43: Threat Hunting Basics

Detections wait for a rule to fire. **Threat hunting** goes the other way: a person assumes an attacker may already be inside, picks a specific idea of what that would look like and searches the data for it. Hunting finds what rules missed, and just as importantly it produces new rules. This module covers what hunting is and is not, how to form a hypothesis from intelligence, the data and tools hunters use, how baselines and outliers expose odd behaviour, and how to document a hunt and turn it into a detection. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented host and user names, and the defensive view only.

## Lesson 1: What threat hunting is and is not

A hunt is a planned search with a question, not a browse through logs.

### Key ideas
- **Threat hunting** is the proactive, human-led search for attacker activity that existing alerts did not catch. It starts from the assumption that a determined attacker may already be in the network (an "assume breach" mindset).
- It is **not** the same as three things it is often confused with. **Alert triage** reacts to something a rule already flagged (module 42). **Incident response** deals with a confirmed compromise. **Vulnerability scanning** looks for weaknesses, not for attackers.
- Hunts come in a few common styles: **hypothesis-driven** (a specific idea about attacker behaviour), **intelligence-driven** (started by a report or indicator, module 38) and **baseline or anomaly-driven** (look for what is unusual compared with normal).
- Every hunt has one of three honest outcomes: it finds an intrusion, it finds a weakness or visibility gap, or it finds nothing. **A hunt that finds nothing is still useful**: it shows the behaviour was searched for and not seen, and it often reveals missing logs.
- The lasting value of a hunt is what it leaves behind: a new detection, a tuned rule, a fixed logging gap or a documented baseline.
- Hunting depends on **data** and **time**. Without searchable logs (module 30) and time away from the alert queue, a team has nothing to hunt with.

### In practice
- Ask "what would I expect to see if an attacker did X here?" before opening any tool.
- Set a time box, for example one day for a small hunt, and write the question down before you begin.
- Keep your scope small enough to finish: one technique, one group of systems, one time range.

### Common mistakes
- Treating hunting as a replacement for good detection and logging. It sits on top of them.
- Searching with no question, finding thousands of unusual things and having no way to judge them.
- Counting a hunt as a failure when it finds nothing.

### Key terms
- **Threat hunting**: a proactive, hypothesis-based search for undetected attacker activity.
- **Assume breach**: planning and searching as if an attacker is already inside.
- **Hypothesis-driven / intelligence-driven / baseline-driven**: the three common ways to start a hunt.
- **Visibility gap**: a behaviour you cannot see because the logs do not exist.

## Lesson 2: Forming a hypothesis from intelligence

A good hypothesis is specific enough to search for and to prove wrong.

### Key ideas
- A **hypothesis** is a testable statement about attacker behaviour in your environment. A useful template is: "If an attacker has [goal] using [technique] on [systems], we would see [evidence] in [data source]."
- Sources for hypotheses include threat reports, advisories, the techniques listed in MITRE ATT&CK (module 40), your own past incidents, red or purple team results and the gaps found in a detection coverage map.
- Choose behaviour over indicators. An address or file hash from a report is quickly out of date, but a technique such as creating a scheduled task to survive a reboot is much harder for an attacker to change (the Pyramid of Pain, module 38).
- Make the hypothesis **narrow**. "Attackers are in the network" cannot be tested. "An attacker uses scheduled tasks for persistence on servers, so we would see new tasks created by unusual accounts or running programs from user-writable folders" can.
- Check that the hunt is **possible** before starting: is the needed data collected, retained long enough and searchable?
- ATT&CK lists scheduled task abuse as technique **T1053.005 (Scheduled Task/Job: Scheduled Task)**, used for execution, persistence and privilege escalation. It is a good example because the activity is also normal, which makes hunting it a test of baselines.

### In practice
- Write the hypothesis on one page with: the source that inspired it, the ATT&CK technique, the systems in scope, the data needed, and what would count as suspicious and what as normal.
- Ask a system owner what legitimate use looks like before you judge. Backup, patching and monitoring software all create scheduled tasks.
- Agree the scope with your team lead. Hunting reads large amounts of data and may touch employee activity, so follow your organisation's policies.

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

### Common mistakes
- A hypothesis so broad that every result is "interesting".
- Starting from an indicator list only, which finds yesterday's attack and misses today's.
- Not checking whether the log source exists, then discovering it halfway through.

### Key terms
- **Hypothesis**: a specific, testable statement about attacker behaviour.
- **Technique (ATT&CK)**: a documented way attackers reach a goal, such as T1053.005.
- **Persistence**: keeping access after a restart or a password change.
- **Scope**: the systems, time range and behaviour a hunt covers.

## Lesson 3: Data and tools for hunting

The hunt can only be as good as the data behind it.

### Key ideas
- Hunting uses the same sources as detection (modules 30 to 33), searched more widely. The most useful are **endpoint telemetry** (process creation, command lines, file and registry changes), **authentication logs**, **DNS and proxy logs**, **network flow records** and **cloud audit logs**.
- For scheduled tasks on Windows, relevant sources include Security event **4698** (a scheduled task was created; also 4699 deleted, 4702 updated). These events appear only if the audit policy **Other Object Access Events** is enabled. The **Microsoft-Windows-TaskScheduler/Operational** log records task registration (event 106) and task start, but that log is **disabled by default** and must be turned on. Task definitions are stored as XML files under `C:\Windows\System32\Tasks`.
- Tools include the **SIEM** (module 34) with its search language, **EDR** consoles, free endpoint monitoring such as Sysmon (process creation is event ID 1), command-line tools and notebooks or scripts for larger analysis (module 45).
- Normal tools show normal context. `schtasks /query /fo LIST /v` on a host lists its tasks with their actions, and `Get-ScheduledTask` does the same in PowerShell.
- **Retention** limits a hunt. If logs are kept for seven days, you cannot look back a month.
- Hunting reads many logs, so protect the **results**: hunt output can hold usernames, hostnames and commands, and should be stored where only the security team can read it.

### In practice
- Start with the narrowest search that could prove the hypothesis, then widen it. Check the number of results first so you know what you are dealing with.
- Save useful queries with comments, and note the time range and the log sources they cover.
- Check the search itself: run it against a test host where you created a harmless scheduled task, and make sure it appears. A query that cannot find a known example is worthless.

```text
index=wineventlog EventCode=4698
| rex field=Message "Task Name:\s+(?<task_name>[^\r\n]+)"
| stats count dc(host) AS hosts values(Subject_Account_Name) AS creators BY task_name
| sort count
```

The same idea in KQL for Microsoft Sentinel:

```kusto
SecurityEvent
| where EventID == 4698
| summarize creations = count(), hosts = dcount(Computer) by SubjectUserName
| order by creations asc
```

Field names depend on how your SIEM parses the event, so check them against your own data before trusting a result.

### Common mistakes
- Assuming a log source is on because the documentation says it exists. Verify with a real event.
- Running one huge query across all hosts and all time, which times out or hides the signal.
- Forgetting that an empty result may mean "no data" rather than "no activity".

### Key terms
- **Telemetry**: data about activity collected from systems.
- **Event 4698**: Windows Security event recording the creation of a scheduled task.
- **Sysmon**: a free Microsoft Sysinternals tool that logs detailed endpoint events, such as process creation.
- **Retention**: how long logs are kept and searchable.

## Lesson 4: Baselines and spotting outliers

You cannot call something unusual until you know what usual looks like.

### Key ideas
- A **baseline** describes normal behaviour: which tasks exist on a server, which accounts create them, which programs they run and when. Baselines are built from data over a representative period, long enough to include month-end jobs and patch cycles.
- An **outlier** is a value that stands out against the baseline. Outliers are leads, not verdicts: most turn out to be legitimate and unusual.
- Useful techniques include **stacking** (count how often each value appears and read the rarest ones, sometimes called least-frequency or long-tail analysis), **grouping** (compare similar hosts, such as all web servers) and **time analysis** (activity at odd hours or at unusual intervals).
- Rare is not the same as bad, and common is not the same as safe. Attackers sometimes blend in by copying the name of a genuine task, so look at what a task actually runs and who created it, not just its name.
- Strong clues for scheduled tasks include: a task that runs a script interpreter or command shell with encoded or hidden arguments, an action in a user-writable folder such as a temporary directory, a task created by an unexpected account or on a host that never normally has new tasks, and a task created shortly after an unusual logon.
- Judge the full picture. A task is more suspicious when several clues combine, for example a rare name, run from a user folder, created at 03:00 by a standard user.

### In practice
- Build the baseline first, from the same data you will hunt in, and record the date range.
- Work through the rare items in order and write a short verdict on each: explained (with the source of the explanation), unexplained or suspicious.
- Ask the owner. "Task Cleanup_Temp_Files runs a script from D:\Tools on HR-APP-01. Did you set it up?" settles many leads in a minute.
- If something looks malicious, stop hunting and follow the escalation steps (module 42). Do not delete the task or investigate the host in ways that destroy evidence.

```text
Stacked result: new tasks in 30 days (servers)
Count  Task name                    Creator          Hosts
 412   BackupNightly                svc-backup         38     expected: backup agent
 380   AVUpdate                     SYSTEM             38     expected: security software
  36   PatchWindow                  svc-patching       36     expected: patch tooling
   1   OneDriveSyncHelper           jlee                1     UNEXPLAINED: standard user, server
   1   Cleanup_Temp_Files           jordan.admin        1     explained: owner confirmed
```

### Common mistakes
- Baselining a period that already contained the attack, which makes the attack look normal.
- Chasing every rare item with the same effort instead of ranking by the clues above.
- Marking a lead "explained" without recording who explained it.

### Key terms
- **Baseline**: a record of normal activity to compare against.
- **Outlier**: a value that stands out from the baseline.
- **Stacking (long-tail analysis)**: counting values and examining the rarest.
- **Lead**: an unusual finding that needs checking.

## Lesson 5: Documenting hunts and converting them to detections

A hunt that is not written down cannot be repeated, reviewed or trusted.

### Key ideas
- A **hunt record** should contain: the hypothesis and its source, the ATT&CK technique, the scope and date range, the data sources and their gaps, the queries run, the results (including the leads checked and their verdicts), the conclusion, and the actions that follow.
- Record **negative results** the same way as positive ones. "No tasks matching these conditions in 30 days across 120 servers, with the Task Scheduler Operational log enabled on 80 of them" is a precise and valuable statement.
- Record **gaps** honestly. If 40 servers did not log event 4698, the hunt covered 80 servers, not 120, and the gap becomes a ticket to fix the logging.
- **Convert findings to detections.** If a search was precise and its normal results are few, schedule it as a rule: it runs automatically and alerts on new matches. Apply the practices from module 36: set a threshold, add an allow-list for known good tasks, test it and write the response steps.
- Not every hunt becomes a rule. A search that depends on a person's judgment across noisy data may remain a recurring hunt run monthly.
- Feed the results back: new indicators to the intelligence team, baselines to the detection engineers, and lessons to the playbooks (module 42). A rule written from a hunt should record its origin, for example the hunt ID.
- If a hunt finds a real intrusion, it becomes an **incident**: hand over the evidence and your notes and let the incident process take over.

### In practice
- Write the record while you work, not afterward. Paste the query and the result count each time you change the search.
- Review a draft detection by running it against the hunt's historic data. It should reproduce your findings and should not fire constantly on normal tasks.
- Share the result in a short summary for non-technical readers: what was asked, what was found, what changes.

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

### Common mistakes
- Keeping queries only in browser history or in someone's head.
- Turning a hunt into a rule without an allow-list, flooding the SOC with known-good tasks.
- Reporting "nothing found" without saying what was and was not covered.

### Key terms
- **Hunt record**: the written account of a hunt, with its question, method, results and actions.
- **Negative result**: a hunt outcome in which nothing was found, recorded with its coverage.
- **Allow-list**: known-good values excluded from a rule to cut false positives.
- **Detection**: a rule or saved search that raises an alert when the behaviour appears.

## Lesson 6: Stack counting and long-tail analysis

Some hunts have no single indicator to search for. Instead you ask a different question: of everything this field contains across the estate, what is rare? **Stack counting**, also called frequency analysis or least-frequency-of-occurrence, answers that by counting how often each value appears and reading the bottom of the list.

### Key ideas
- **Count, sort, read the tail.** Group events by one field, such as process name, command line, service name, scheduled task path or parent-child process pair. Sort by count. Software that runs on every machine sits at the top. The **long tail** holds values seen on one or two hosts, and that is where unusual activity often shows up.
- **Rare is not malicious.** Rare means different. A developer's build tool, a newly installed driver and a one-off admin script all land in the tail. The count tells you where to look, not what you found.
- **Choose the field with the hypothesis.** For a hunt on scheduled task abuse, count task actions by the program they run, or by the folder it runs from. For a hunt on persistence, count autorun entries or new services. A good field has a limited number of normal values.
- **Count hosts, not events.** One noisy machine can generate thousands of events for a single value. Count the number of *distinct hosts* per value, so a value on 1 host of 500 stands out and a loud common one does not.
- **Stack on more than one field.** Counting the parent and child process together (for example `winword.exe` with `powershell.exe`) is more precise than counting either alone. Adding the user, the path or the signature status helps separate the harmless from the odd.
- **Baseline and time matter.** Compare today's tail with last month's. A value that has always been rare on one server is probably its role. A value that is new this week on many hosts may be a software rollout, or a spreading intrusion.
- **Attackers hide in the head too.** A malicious file named like a common one (such as `svchost.exe` run from a user folder) will not be rare by name. Stack on the full path, the signer or the hash as well as the name.

### In practice
- A KQL example for endpoint process events (the table and column names depend on your product, here Microsoft Defender's `DeviceProcessEvents`). It counts how many hosts ran each scheduled-task command in the last 30 days and lists the rarest:

```kusto
DeviceProcessEvents
| where Timestamp > ago(30d)
| where FileName =~ "schtasks.exe"
| where ProcessCommandLine has "/create"
| summarize Hosts = dcount(DeviceName), Runs = count() by ProcessCommandLine
| where Hosts <= 2
| order by Hosts asc, Runs desc
```

- The same idea in SPL, counting distinct hosts per parent and child pair:

```text
index=endpoint EventCode=1
| stats dc(host) as hosts count by ParentImage Image
| where hosts <= 2
| sort hosts
```

- Work through the tail one value at a time: who ran it, from where, on which host, what happened before and after, and is it signed? Record each as expected, explained or needs escalation, as lesson 5 describes.
- Turn confirmed benign tail values into an allow list so the next hunt starts with a shorter list, and turn a confirmed malicious pattern into a detection rule.

### Common mistakes
- Treating every rare value as an incident, which wastes time and teaches the team to distrust hunts.
- Counting events rather than distinct hosts, so one chatty machine hides everything else.
- Stacking on a field with millions of unique values, such as a full command line with timestamps in it, so every row is rare. Normalise or choose another field.
- Ignoring the common values. Attackers who copy a popular name can hide at the top of the list.

### Key terms
- **Stack counting**: grouping events by a field and counting them to see what is common and what is rare.
- **Long tail**: the many values that appear only a few times in a count.
- **Least frequency of occurrence**: reviewing the rarest values first.
- **Distinct count**: the number of different hosts or accounts that show a value.
