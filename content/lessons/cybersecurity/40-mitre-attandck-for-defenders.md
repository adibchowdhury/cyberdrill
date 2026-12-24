# Module 40: MITRE ATT&CK for Defenders

Security teams need a shared way to say what an attacker did. **MITRE ATT&CK** is a public knowledge base of attacker behaviour, built from real incidents and reports and maintained by the MITRE Corporation. It gives defenders a common vocabulary, a way to check which behaviours their detections cover, and a way to plan what to improve next. This module covers how ATT&CK is organised, how techniques link to the data you need to see them, how to map detections to techniques, how to show coverage in the ATT&CK Navigator, and how to prioritise gaps and test them with a purple team. It is a defensive framework: use it to decide what to detect, not as a guide to attack systems you do not own.

## Lesson 1: How ATT&CK is organised

Two analysts at the same company look at the same alert. One writes in the ticket, "Attacker got in and set up something to come back later." The other writes, "Scheduled task persistence, T1053.005." The second note can be searched, counted, compared with last month's incidents and understood by a security team at another company. That shared language is what MITRE ATT&CK provides. This lesson explains how the knowledge base is laid out, so that you can find your way around it, read any technique page and use its vocabulary correctly. Throughout, the example is a fictional freight company, Brightfield Logistics, whose small security team is learning to describe attacks this way.

### What ATT&CK is, and what it is not

ATT&CK stands for Adversarial Tactics, Techniques, and Common Knowledge. It is a public, free knowledge base maintained by the MITRE Corporation and published at attack.mitre.org. Its entries are written from real incident reports, malware analyses and research, so it describes behaviour that attackers have actually been seen to use.

Two limits are worth fixing in your mind at the start. ATT&CK is not a checklist of everything that can go wrong, because attackers invent new methods and the matrix only holds what has been documented. And it is not a score. Nobody is "ATT&CK compliant", and a technique appearing in an alert does not prove an attack, because administrators use PowerShell and scheduled tasks every day. A technique is a behaviour to examine, not a verdict.

### Tactics: the goal

The top level of ATT&CK is the **tactic**, the attacker's goal at one stage of an intrusion. It answers "why is the attacker doing this?" The Enterprise matrix, which covers Windows, macOS, Linux, cloud, identity, network devices and containers, currently has 15 tactics. In the version current when this lesson was written, ATT&CK v20 (October 2026), they run in roughly the order of an attack, the lifecycle you met in module 2:

Reconnaissance and Resource Development (the attacker's preparation), Initial Access, Execution, Persistence, Privilege Escalation, Stealth, Defense Impairment, Credential Access, Discovery, Lateral Movement, Collection, Command and Control, Exfiltration and Impact.

Persistence, for example, means the attacker is trying to keep a foothold so that rebooting a machine or changing a password does not end the intrusion. Credential Access means stealing account names and passwords. The set of tactics has changed between versions: Stealth and Defense Impairment are recent additions that replaced a single older tactic, so always check the current list on the site instead of relying on a memorised one.

### Techniques and sub-techniques: the method

Beneath each tactic sit **techniques**, the ways an attacker achieves that goal. It answers "how?" Each has an identifier starting with `T`. T1110 is Brute Force, a technique for Credential Access: guessing passwords repeatedly. T1053 is Scheduled Task/Job, a technique that serves Execution, Persistence and Privilege Escalation at once.

Many techniques are split into **sub-techniques**, more specific variants with a suffix after a dot. T1110 has four, including T1110.001 Password Guessing, T1110.003 Password Spraying and T1110.004 Credential Stuffing. T1053.005 is Scheduled Task on Windows, one of several sub-techniques of T1053 (the others cover `cron` and `at` on Linux, systemd timers and container jobs). Use the most specific ID that is true. If you cannot tell which variant happened, use the parent technique and say so.

### Reading the matrix

The **matrix** lays the tactics out as columns, left to right in roughly attack order, with the techniques listed under each. The same technique can appear under several columns, because the same method serves several goals: T1053 shows up under Execution, Persistence and Privilege Escalation. There are separate matrices for Enterprise, Mobile and ICS (industrial control systems), and this module uses Enterprise.

Use the two levels as a pair of questions when you read an alert. The tactic asks what the attacker is trying to do, and the technique asks how. Brightfield's monitoring shows "forty failed logons on one account, then a success". The goal is Credential Access, and the method is Brute Force, probably the Password Guessing sub-technique, because one account was hit many times.

### What else is on a technique page

A technique page holds more than a definition. It lists the platforms the technique applies to, the groups and software known to use it, real **procedures** (examples of exactly how a named group or tool carried it out), **mitigations** (preventive controls) and a section on detection. Beyond techniques, ATT&CK also tracks **groups**, named sets of intrusion activity, **software**, meaning malware and tools, and **campaigns**, specific operations over a period of time. These are the parts you will use in lessons 2 and 5 and in threat intelligence work (module 38).

### In practice

- Open the page for T1110 Brute Force. Read in this order: the description, the platforms, the sub-techniques, the mitigations and then the detection section. Each section answers a question you will be asked at work.
- Use ATT&CK vocabulary in tickets and reports so other teams understand them without a long explanation: "Credential Access, T1110.003" is shorter and clearer than a paragraph.
- Check IDs against the site before you publish them. Names and numbers are revised between versions.

### Common mistakes

- Treating tactics and techniques as the same thing. A tactic is a goal; a technique is a method.
- Using a memorised ID without checking it on the site, because IDs and names are revised between versions.
- Thinking a technique name proves an attack. Administrators use PowerShell too, so a technique is a behaviour to examine, not a verdict.

### Key ideas

- ATT&CK is a free knowledge base of observed attacker behaviour, not a checklist and not a score.
- Tactics are goals (why), techniques are methods (how), and sub-techniques are specific variants, written `T1110.003`.
- The Enterprise matrix has 15 tactics in v20, in roughly attack order; one technique can sit under several tactics.
- Technique pages hold platforms, groups, software, procedures, mitigations and detection guidance.
- ATT&CK also tracks groups, software and campaigns.

### Key terms

- **Tactic**: the attacker's goal at one stage, such as Persistence.
- **Technique**: a method for reaching a tactic, with a `T` number.
- **Sub-technique**: a more specific version of a technique.
- **Matrix**: the table of tactics and techniques.

## Lesson 2: Techniques, sub-techniques and data sources

Knowing that an attacker might use a scheduled task is only useful if you can see one being created. That depends on logging, not on cleverness: if the event is never recorded, no rule, however well written, will ever fire. A technique page in ATT&CK is therefore also a shopping list for telemetry, the logs and sensor data that show what happened. This lesson teaches you to read a technique page for what to collect, to separate the data you need from the data you have, and to find the gaps in logging before you try to fill the gaps in detection. Brightfield Logistics's team uses the scheduled-task technique T1053.005 as the running example.

### Reading a technique page for detection

Open T1053.005, Scheduled Task. Its description explains how an attacker abuses the Windows Task Scheduler: with the `schtasks` command, with the Task Scheduler window, or through PowerShell and Windows Management Instrumentation (WMI), the management interface that lets programs query and control Windows. The task can run a program at startup or on a schedule, which gives the attacker persistence, and it can run as the powerful SYSTEM account. The page also notes that tasks can be hidden from some listings. It lists the platforms (Windows only), the tactics it serves (Execution, Persistence and Privilege Escalation), mitigations and, in the detection section, what to look for.

ATT&CK changed how detection guidance is written in version 18, in October 2025. Older material, and many older books and posts, speak of **data sources**: types of telemetry such as Process, File or Logon Session. MITRE has deprecated those. The current model has three layers, and you will see all of them on the site. A **detection strategy** (an ID starting `DET`) is a high-level approach to detecting a technique. It contains **analytics** (IDs starting `AN`), each describing in plain terms what to look for on one platform. And each analytic is built from **data components**, the individual kinds of telemetry that show the behaviour. For T1053.005 the page lists a detection strategy for suspicious scheduled task creation and execution on Windows, with one analytic describing creation, modification or deletion of tasks through Task Scheduler, WMI, PowerShell or API calls. Names and counts change between releases, so use the page itself, not a remembered list.

### From a data component to a log you can collect

A data component is an idea, such as "a scheduled job was created". It becomes useful only when you can name the log that carries it. For Windows scheduled tasks, two sources are common. The Windows Security log records event 4698, "a scheduled task was created", but only when the audit policy for the right category is switched on (module 31). Sysmon, the Microsoft Sysinternals logging tool, records process creation as event 1 (module 19), which shows `schtasks.exe` and its command line. Linux has other sources: `auditd` for `cron` changes, and network logs from module 26 for the traffic a technique creates.

This mapping is the bridge between the ATT&CK vocabulary and your own estate. The technique page tells you what is worth seeing, and your logging inventory tells you whether you can.

### Procedures and why the same technique looks different

A **procedure** is the specific way a named group or tool carries out a technique. The T1053.005 page lists procedure examples from real malware and campaigns. This matters because one technique can look very different in the logs depending on the tool. One tool might call `schtasks /create` on the command line. Another might create the task through WMI or a PowerShell cmdlet, which leaves no `schtasks.exe` process at all. A rule that only watches for the command line catches the first and misses the second. A rule built on the task-creation event, 4698, catches both. When you design a detection, read several procedures and choose the data that all of them share.

### Sub-techniques and what you must see

Sub-techniques differ in what you need to observe. T1110.001 Password Guessing and T1110.003 Password Spraying both appear as failed logons, but you count them differently: guessing is many failures against one account, and spraying is one or a few attempts against many accounts (module 36). The data is the same, the detection logic is not. Choose the sub-technique first and then the way you count. The same applies in other families: Valid Accounts has separate sub-techniques for domain, local and cloud accounts, and each is visible in a different log. Reading the sub-technique list before you write anything stops you building one rule for what are really three different problems.

### Platforms and mitigations

Check each technique's **platforms** line. A Windows registry technique is irrelevant to a Linux-only estate, and copying a Windows rule onto a Linux server produces a rule that can never fire. Read the **mitigations** too. A mitigation is a preventive control, such as multi-factor authentication or restricting who can create tasks. Detection is not the only answer, and sometimes the cheapest fix for a gap is to stop the behaviour. Brightfield may find that no one outside the IT team ever needs to create scheduled tasks on servers. Removing that right closes the gap more reliably than any alert, and the detection then becomes a second line of defence for the rare case where someone with the right gets abused.

### In practice

Take T1053.005 and ask three questions, in this order. Do we collect Windows Security event 4698? Do we collect process creation events with command lines? And do those events reach the SIEM? If the answer to the first is no, there is a logging gap before there is a detection gap, and the fix is an audit policy change, not a new rule.

Keep a short table of the techniques you care about, with the data you need for each and whether you have it:

```text
Technique              Data needed                  Collected?
T1110 Brute Force      Security 4625/4624           Yes
T1059.001 PowerShell   Process creation, script     Partly (no script block logs)
                       block logging
T1053.005 Sched. Task  Security 4698, Sysmon 1      No
```

Read the table as a plan. The first row is ready for detection work. The second needs script block logging switched on before the rules can see what scripts ran. The third needs the audit policy for task creation changed first. Sort your work by the third column before the first.

### Common mistakes

- Writing detections for techniques whose data you do not collect.
- Reading only the title of a technique and skipping the detection and mitigation sections.
- Ignoring platform: copying a Windows detection for a Linux server.

### Key ideas

- A technique page tells you what to look for; your logging decides whether you can see it.
- Since ATT&CK v18, detection guidance uses detection strategies, analytics and data components. Older data sources are deprecated.
- Link each data component to a real log, such as Security event 4698 or Sysmon event 1.
- Procedures show how the same technique appears differently, so build rules on data every variant shares.
- Check platforms and mitigations before investing in a detection.

### Key terms

- **Data component**: a kind of telemetry that can show a technique.
- **Detection strategy / analytic**: a high-level approach to detecting a technique, and the platform-specific description inside it.
- **Procedure**: the specific way a tool or group performs a technique.
- **Mitigation**: a control that prevents or reduces a technique.

## Lesson 3: Mapping detections to techniques

A SIEM with two hundred rules is hard to reason about. Which attacker behaviours do those rules actually watch for? Which do they miss? Mapping answers both questions by attaching each rule to the ATT&CK technique it observes, so that the whole collection can be read as a picture instead of a list of names. This lesson teaches how to choose the right technique for a rule, how to record the mapping, how to rate coverage without fooling yourself, and how to build the inventory a team keeps up to date. The example is Brightfield Logistics, which has just inherited a folder of rules nobody documented.

### What mapping means

To **map** a detection is to decide which attacker behaviour it observes, find the technique or sub-technique that best describes that behaviour, and record the identifier with the rule. The record matters as much as the choice. In Sigma, rules carry ATT&CK identifiers in the `tags` field, written in lower case with a dot, such as `attack.t1110.001`, alongside a tag for the tactic such as `attack.credential-access`.

Start from the behaviour, never from the tool. A rule that looks for one named malware file maps to very little, because the next sample will have a different name. A rule that fires when an unusual process reads the memory of the Windows credential-handling process, LSASS, maps to credential dumping, because that is the behaviour, whatever the tool is called. When you find yourself writing a malware name in the mapping, ask what it was doing and map that.

### One rule, several techniques, and the reverse

Mappings are rarely one to one. A single rule can touch several techniques. A rule on `schtasks.exe` creating a task that runs from a user's temporary folder relates to Scheduled Task, and to running a program from an unusual location. List the main one, and add the others only when the rule really observes them.

The reverse is more important. One technique usually needs several rules, because attackers have many ways to do the same thing. Scheduled Task can be created with `schtasks`, with a PowerShell cmdlet, through WMI or by writing task files directly. A rule that watches only `schtasks` command lines covers one of those procedures. This is why coverage is a matter of degree.

### Coverage is not yes or no

It is tempting to mark a technique "covered" the moment any rule mentions it. That is false comfort. A more honest scale has three levels:

| Level | Meaning |
| --- | --- |
| None | No rule, or no data to run one on |
| Partial | A rule exists, but covers only some procedures, or has not been tested |
| Good | The rule fired in a real test, covers the common procedures, and the log data is reliable |

Write a short note beside each rating about what is missing. "Partial: catches `schtasks /create`, misses tasks created through WMI" tells the next engineer exactly what to build. Be equally careful about claims from outside. A vendor dashboard that says "fully covered" is a claim, not evidence. Count a technique as covered only when you have seen the detection work in your own environment.

### Mapping alerts as well as rules

Mapping is also useful in the moment of an incident. When an analyst triages an alert (module 42) and labels it with a technique, they can place it in the attack lifecycle. An alert for Credential Access tells them the attacker has probably already got in, and that lateral movement may be the next step. Looking up the technique's page then shows what else to check. The labels also let the team count which techniques it sees most often, and that count is real evidence for the backlog: if Credential Access alerts dominate the month, a better password-spraying rule is worth more than a rule for something that never appears. Labels must be applied consistently, so agree who chooses them and write down the sub-technique when you can tell which one it was.

### Keeping the mapping honest over time

Mappings drift. ATT&CK is revised several times a year: techniques are renamed, split into sub-techniques or deprecated, and tactics change. A rule mapped to a technique in 2023 may point to something with a different name today. Record the ATT&CK version you used when you mapped, and review the inventory when a major version appears. A short check each time is enough: open each mapped technique, confirm it still exists with the same name, and note any new sub-technique that fits your rule better than the old parent.

Finally, keep the mapping where the team can see it. An inventory held in one engineer's head disappears when that person goes on leave.

### In practice

Build an inventory of your existing detections with these columns: rule name, data source, technique ID, coverage level, owner and last tested date. Brightfield's first three rows might read:

```text
Rule                         Data            Technique     Coverage  Owner      Last tested
Repeated failed logons       Security 4625   T1110.001     Partial   SOC team   2026-11-02
Spray across many accounts   Security 4625   T1110.003     None      SOC team   never
Task created from Temp       Sysmon 1        T1053.005     Partial   SOC team   never
```

Sigma tags for a password-guessing rule:

```yaml
tags:
  - attack.credential-access
  - attack.t1110.001
```

Be critical in review. If a rule is mapped to a technique but has never been tested, mark it "untested" or "partial" rather than "good". In the table above, the repeated-failed-logons rule is only partial because it counts failures per account, which fits guessing but misses spraying, a different sub-technique that needs its own rule.

### Common mistakes

- Mapping a rule to every technique it might loosely relate to, which inflates coverage.
- Counting a technique as covered because a vendor product claims to cover it, without evidence from your own environment.
- Leaving the inventory in someone's head instead of a shared document.

### Key ideas

- Mapping links a rule to the technique it observes, recorded in the rule, for example as Sigma `attack.t1110.001` tags.
- Map the behaviour, not the tool name.
- One rule can touch several techniques, and one technique usually needs several rules.
- Rate coverage as none, partial or good, with a note on what is missing, and count it only on your own tested evidence.
- Alerts are mapped too, to place an incident in the attack lifecycle. Record the ATT&CK version used.

### Key terms

- **Mapping**: linking a rule, alert or incident to ATT&CK techniques.
- **Coverage**: how much of a technique your detections would actually catch.
- **Rule inventory**: a maintained list of detections with their technique and status.

## Lesson 4: Using ATT&CK Navigator to show coverage

A table of two hundred rules and their techniques is correct and unreadable. The chief operating officer, a manager or a customer's auditor will not read it, but they will look at a picture of the ATT&CK matrix coloured by how well you cover each technique, and they will see the gaps at once. ATT&CK Navigator is the free tool made for that. This lesson explains what it is, what a layer file contains, how to combine layers to ask a useful question, and how to present the result without overstating it. By the end you should be able to turn the inventory from lesson 3 into a coverage picture that is honest.

### What Navigator does

**ATT&CK Navigator** is a free, open-source web application from MITRE that displays the matrix and lets you colour, score and annotate techniques. It runs entirely in your browser, and MITRE states that layer files opened on its hosted copy are not stored on the server. Even so, a coverage map is sensitive, so many teams host their own copy and keep their files inside the organisation. Section "A map is an attacker's gift" below says why.

Navigator does not collect any data. It shows what you give it, and its value comes from the quality of the scores and comments you enter. If every cell is green because a product is installed, the picture is wrong in an attractive way.

### Layers: the files behind the picture

What Navigator saves is a **layer**, a plain JSON file that stores the scores, colours, comments and view settings, plus the ATT&CK version and the matrix it applies to. Layers can be saved, shared, compared and kept in Git, which makes them useful for tracking change. A small layer looks like this:

```json
{
  "name": "Detection coverage",
  "versions": { "attack": "20", "navigator": "5.3.2", "layer": "4.5" },
  "domain": "enterprise-attack",
  "techniques": [
    { "techniqueID": "T1110", "score": 100, "comment": "Rule: repeated failed logons" },
    { "techniqueID": "T1053.005", "score": 0, "comment": "No task-creation logging" }
  ]
}
```

The `domain` says which matrix (Enterprise, here). Each entry names a technique by its ID, gives a numeric `score` and carries a comment. The numbers mean whatever you decide, and Navigator turns them into colours with a gradient you define, so write the scale down. The `versions` block should match the version of ATT&CK and the layer format your copy of Navigator uses, so check a layer exported from your own copy before you generate files by script.

### Three kinds of layer

Most teams keep three. A **detection coverage** layer scores what you can see. A **mitigation coverage** layer scores what you can prevent. A **threat** layer highlights the techniques used by a particular group or campaign, which you take from a threat report or from the group's ATT&CK page (module 38). The threat layer says nothing about you. It says what an adversary of interest does. The three layers answer different questions, and they are only useful side by side: a good score in detection and a bad score in mitigation means you can see the behaviour but cannot stop it, while the reverse means you may block it without ever knowing someone tried. Keep them as separate files with clear names, so nobody confuses one for another in a meeting.

### Overlay: asking where you would be blind

The real value comes from combining layers. Navigator lets you create a new layer from the scores of two others. Put a threat layer for a group that targets your industry on top of your detection layer, and the techniques that group uses but you score zero stand out. That picture answers the question leaders actually ask: "If this group attacked us, where would we be blind?" It is also a good way to choose what to build next, which lesson 5 turns into a method.

### Making the map honest

Keep the colours simple. Three or four steps on a legend, such as 0 none, 1 partial and 2 good, are easier to defend than a rainbow, and never rely on colour alone: add scores and comments, because some people cannot distinguish certain colours and because a screenshot loses detail. Every coloured cell should trace back to a rule that exists, has an owner and was tested on a stated date. A heat map is a summary of the inventory, not proof of anything by itself.

### A map is an attacker's gift

A coverage layer is a precise list of what you cannot detect. Publishing it outside the organisation, in a slide shared with a vendor or posted online, hands that list to an attacker. Share the picture with the people who need it, store layer files with the access controls you give other security documents, and keep it current. A map made once and never updated is worse than none, because people go on trusting it. Put an update date in the layer's name, review it whenever a rule is added, retired or tested, and store old versions in Git so you can show progress over time. Showing leaders that the red area shrank from last quarter to this one is the most convincing use of the picture.

### In practice

Make a layer from the inventory in lesson 3: score each technique, add a comment naming the rule and the test date, and save the JSON file beside the inventory in Git. Because a layer is plain JSON, a short script can generate it from a spreadsheet, which keeps the picture in step with the table.

Present it by starting with the leaders' question, showing the overlay, and ending with the three gaps you recommend closing and what each costs. For Brightfield, the overlay shows that the group in the threat report uses Scheduled Task (T1053.005) and Password Spraying (T1110.003), and both are red in the detection layer. That is a short, concrete story, and it leads straight to the plan in lesson 5.

### Common mistakes

- Colouring a whole matrix green because a product is installed.
- Publishing a detailed coverage map outside the organisation. It tells an attacker exactly where you are blind.
- Making a map once and never updating it.

### Key ideas

- Navigator is a free MITRE tool that displays the matrix and lets you score, colour and comment on techniques.
- A layer is a JSON file with the ATT&CK version, the domain, and each technique's score and comment.
- Keep detection, mitigation and threat layers, and overlay a threat layer on your detection layer to find blind spots.
- Use a simple, documented scale, add scores and comments, and tie every cell to a tested rule.
- Treat the map as sensitive and keep it up to date.

### Key terms

- **ATT&CK Navigator**: a tool for viewing, scoring and comparing sets of techniques.
- **Layer**: a saved Navigator file of scores, colours and comments.
- **Overlay**: combining layers, such as threat techniques over your detection coverage.

## Lesson 5: Prioritising gaps and testing with purple teaming

By now Brightfield Logistics has a map with many red cells. It cannot fix all of them this quarter, and some may never be worth fixing. This lesson teaches two things that turn a map into an improvement. First, how to choose the few gaps to close first, by thinking about how likely, how harmful and how cheap each one is. Second, how to prove that a new detection actually works by testing it with a purple team exercise, in which attackers' behaviour is simulated safely and defenders watch what their tools see. By the end you will be able to rank gaps with reasons, plan a safe test and record the result so that the next test is better.

### Choosing which gaps to close

Four questions rank a gap. **Likelihood**: is this technique used by the threats that target organisations like ours? Your threat layer from lesson 4 answers this. **Impact**: what could the attacker do next if this succeeds? A technique that leads to ransomware matters more than one that leads to nothing. **Feasibility**: do we already collect the data? If the log exists, a rule can be written this week. If not, a logging project comes first. **Cost**: how much work is involved and who must do it?

Put these together and the first choices are usually obvious. Techniques that appear in many intrusions, such as phishing delivery, credential abuse and persistence through scheduled tasks or services, rank high on likelihood. If you already collect their logs, they are cheap too. A rare, exotic technique with no logging and a large effort belongs at the bottom, however interesting it is. Beware of choosing a gap because it is fascinating. Choose by risk.

### Why an untested rule is not coverage

A detection that has never fired may not work. The log field may be misspelled, the logging may be off on half the servers, or the rule may sit behind a parser that drops the event. You only know when someone performs the behaviour and the alert appears. This is why testing is part of coverage, and why the "good" rating in lesson 3 is reserved for tested rules. A common surprise is a rule that works perfectly in the lab and never fires in production, because the production servers log less. Test on the same kind of machine the rule will protect, and when that is impossible, check the logging settings on the real machines by hand.

### Purple teaming

A **purple team** exercise is a joint effort between the people who simulate attacker behaviour, the red team, and the defenders, the blue team. They work through techniques together, one at a time, and both sides watch what happens. The red side performs a safe action, the blue side checks whether the logs recorded it, whether an alert fired and how quickly, and together they note what was seen, what was missed and why. The aim is learning and better detections, not winning. It differs from a red team engagement, where testers try to remain unseen and the defenders learn the result at the end. Purple teaming shares information at every step, so each result can change the next test.

### Safe ways to test

Tests are built from small, labelled actions mapped to techniques. **Atomic Red Team**, an open-source library from Red Canary, has one or more small tests for most techniques. T1053.005 has several, for example one that creates a scheduled task from the command line and one that does it through a PowerShell command. Each test lists what it does and how to undo it. Apache Caldera, an open-source platform that began at MITRE, automates adversary emulation: it runs chains of such actions through agents on test machines. Both are made for authorised testing.

The ground rules do not change. Test only systems you own or have written permission to test, in a scope agreed in advance, and preferably in a lab or a small set of controlled machines. Tell the people who monitor those systems, so a planned test is not mistaken for an attack, and so that no one wastes an afternoon on it. Do not use these tools anywhere else.

### Recording results and repeating

After each step, record one of three results: **detected** (the alert fired), **logged but not alerted** (the telemetry exists but no rule fired) or **not seen** (no telemetry at all). The three need different fixes. Logged but not alerted calls for a new or corrected rule. Not seen is a logging gap, which has to be fixed before any rule. Fix the gap, then run the same test again to prove the repair works, and update the Navigator layer with the date. One successful test of one procedure does not make a whole technique covered, so schedule further tests with other procedures of the same technique.

### In practice

Choose three gaps, and for each write down the technique, why it matters, the data needed, the proposed rule, the owner and how you will test it:

```text
Gap 1: T1053.005 Scheduled Task creation
Why:   used for persistence in many intrusions; we collect no task events
Fix:   enable audit policy for 4698, add rule, route to the SIEM
Test:  create a harmless scheduled task on a lab server; expect an alert in 5 min
Owner: SOC engineer      Re-test date: after rule goes live
```

Run a purple-team step in this order:

1. Agree on the technique and a safe test, and the machines it will run on.
2. The red side runs the test and says exactly when.
3. The blue side checks whether the alert fired and how long it took.
4. Both sides record what the logs showed.
5. The blue side fixes or tunes the rule.
6. The test is run again to confirm the fix.

Then update the Navigator layer, with the test date in the comment.

### Common mistakes

- Running a test on production systems without approval or without telling the monitoring team.
- Counting a technique as covered after one successful test of one procedure.
- Treating purple teaming as a one-off report instead of a repeating cycle.
- Choosing gaps by how interesting the technique is rather than how likely it is to affect you.

### Key ideas

- Rank gaps by likelihood, impact, feasibility and cost, and start with common techniques you already have logs for.
- A detection that has never been tested is not proven coverage.
- Purple teaming has attackers and defenders work together step by step to test and improve detections.
- Use small tools such as Atomic Red Team or Caldera, only on systems you own or are authorised to test, with the monitoring team told.
- Record detected, logged but not alerted, or not seen; fix, retest and update the map.

### Key terms

- **Gap**: a technique you cannot detect or prevent well enough.
- **Purple team**: red and blue teams working together to improve detection.
- **Adversary emulation**: safely reproducing attacker behaviour to test defences.
- **Atomic Red Team / Caldera**: open-source tools that run small, technique-mapped tests.
