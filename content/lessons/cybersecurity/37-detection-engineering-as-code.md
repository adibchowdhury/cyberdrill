# Module 37: Detection Engineering as Code

Module 36 taught you to write one good detection. A real security team owns hundreds, and they change every week as attackers, systems and log formats change. **Detection engineering** treats that body of rules like software: tracked, reviewed, tested and measured. This module covers the detection lifecycle and backlog, the Sigma rule format in depth, keeping detections in Git with review and automated tests, testing with replayed telemetry and atomic tests, and measuring quality with precision, coverage and time to detect. Examples use addresses from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24) and tests run only on systems you own.

## Lesson 1: The detection lifecycle and backlog

Imagine a security team at a mid-sized company, which this module calls Brightfield Logistics. After a ransomware incident at another firm in their sector, an analyst writes a rule that alerts when a scheduled task runs a script from a folder any user can write to. The rule works on the day it is switched on, and then nobody looks at it again. Six months later it fires forty times a week on a new backup tool, analysts have learned to close it without reading, and a real attack passes through unnoticed. This lesson explains why that happens and how a team avoids it by treating every detection as something with a life: requested, built, tested, released, watched and eventually retired. By the end you will be able to describe each stage, keep a prioritised backlog of detections still to write, and decide what order to work in.

### Why a detection is never finished

A **detection** is a rule that looks at log events and raises an alert when they match a pattern that suggests an attack. Writing one is the visible part of the work. The longer part comes afterwards, because everything the rule depends on keeps changing. Attackers change their tools. The company installs new software that behaves in the same way as the attack. A logging setting is changed and a field the rule reads disappears. A rule written once and left alone slowly turns into one of two things: noise that analysts ignore, or silence that gives false comfort because it no longer matches anything.

**Detection engineering** is the discipline of managing that whole life on purpose. Module 36 taught you to write one good rule. This module is about owning hundreds of them. The idea is borrowed from software engineering: rules are kept as files, changed through review, tested before release and measured afterwards. The rest of the module takes each of those habits in turn, and this lesson sets the frame they fit into.

### The seven stages of a detection

Teams name the stages slightly differently, but the shape is the same, and Brightfield's scheduled-task rule can be followed through all of them.

1. **Requirement.** Someone states what behaviour must be caught and why. For Brightfield: "ransomware groups in our sector create scheduled tasks to run their encryptor, and we have no alert for it."
2. **Data check.** Before writing anything, confirm you log the behaviour. Windows records scheduled-task creation as Security event 4698, but only if the audit policy for that category is switched on. If it is not, the next step is a logging request (module 30), because no rule can see an event that was never recorded.
3. **Development.** Write the rule, with its description, the technique it maps to and the false positives you already expect.
4. **Testing.** Prove that it fires on the behaviour and stays quiet on look-alikes. Lessons 3 and 4 cover how.
5. **Deployment.** Release it, ideally in a mode where alerts go to the detection team only, so mistakes do not wake the whole security operations centre.
6. **Monitoring and tuning.** Watch how often it fires and how many alerts were real, then adjust. **Tuning** means changing a rule to remove false positives without losing true ones.
7. **Retirement.** Remove or archive the rule when its reason has gone.

Stages are not a one-way street. A failed test sends the rule back to development, and tuning that changes the logic sends it back through testing before the new version is deployed. A rule that skips a stage is not faster, it only moves the discovery of the problem to a worse moment, usually an analyst's night shift.

The order matters. The data check sits before development because the most common wasted effort in detection work is a careful rule on top of a log that does not exist.

### Where requirements come from

A team never runs out of ideas. Requirements arrive from many directions: threat intelligence about groups that target your industry (module 38), the post-mortem of an incident that your tools missed, results from a purple team exercise in which defenders and testers work together (module 41), a red team report, a new technology the company has just adopted, and the gaps shown on an ATT&CK coverage map (module 40). Each one produces a sentence of the form "we should be able to see this".

Those sentences are collected in the **detection backlog**, the ordered list of detections still to be built. It works like any backlog: each entry is small enough to finish, and carries a short description of the behaviour, the ATT&CK technique it covers, the log source it needs, an owner and a priority. Writing the entry in a fixed shape forces the questions that matter early, such as "do we even log this?", rather than after a week of work.

### Choosing what to build first

With dozens of entries, the order is a judgement about **risk**. Three questions give a sensible ranking. How likely is the technique to be used against an organisation like ours? How bad would it be if it worked? And can we already see it? An entry that scores high on likelihood and impact and that nobody can currently see belongs at the top. The same technique is low priority if an existing, tested rule already covers it.

Entries blocked by missing data are handled differently. Writing the rule first would only produce something untestable. The correct next action is a ticket to the team that owns logging, and the entry waits. This is why the data check is a stage of its own, and why a good backlog records "data ready: yes or no" beside every item.

Review the backlog on a fixed rhythm, such as every two weeks. New incidents and threat reports move items up, and finished items move out. A backlog that is never reordered becomes a graveyard of good intentions.

### Metadata and retirement

Every detection carries a small set of facts about itself, called **metadata**: an owner, a status, the data source, a description of the false positives to expect, and a link to the steps an analyst should follow when it fires. Status usually runs through experimental, test, production and deprecated. The owner is the most important item. A rule with no owner is never tuned, because nobody feels it is theirs.

Retirement is the stage teams skip, and the cost is real. A rule for a product the company stopped using, or one that has not fired in two years and cannot be tested any more, still has to be maintained through every platform upgrade and still takes space in every review. Marking such rules deprecated and then removing them keeps the collection small enough to understand.

### In practice

A backlog entry written as a ticket:

```text
ID: DET-0142
Behaviour: scheduled task created that runs a script from a user-writable folder
ATT&CK: T1053.005 Scheduled Task/Job: Scheduled Task
Source: Windows Security event 4698, Sysmon event 1
Data ready: yes (4698 enabled on servers, not yet on workstations)
Priority: high (seen in recent ransomware reporting for our sector)
Owner: detection engineering
Status: experimental
```

Read it as a reviewer would. The behaviour is specific, the technique is named, the log source is known, and the gap is honest: workstations do not log the event yet, so the entry is only partly ready and a logging request goes to the owner of workstation audit policy.

- Review the backlog on a fixed rhythm, for example every two weeks, and move items up when an incident or a threat report raises their risk.
- When an alert is closed as a false positive more than a few times, open a tuning ticket instead of silently closing the alerts again.

### Common mistakes

- Writing rules for whatever is interesting this week instead of working through a prioritised backlog.
- Deploying straight to production with no test or "experimental" period.
- Never retiring anything, until nobody knows which rules still matter.
- Leaving no owner on a rule, so nobody tunes it.

### Key ideas

- A detection has a lifecycle: requirement, data check, development, testing, deployment, monitoring and tuning, retirement.
- Requirements come from threat intelligence, incidents, purple team results, red team reports, new technology and ATT&CK coverage gaps.
- The backlog is a prioritised list of entries, each with the behaviour, technique, log source, owner and priority.
- Rank by risk: likelihood, impact and whether you can already see it. Entries with no data need a logging request, not a rule.
- Every rule needs an owner, a status, a data source, expected false positives and a response link, and rules that no longer serve a purpose are retired.

### Key terms

- **Detection engineering**: designing, building, testing and maintaining detections as a discipline.
- **Detection backlog**: the prioritised list of detections still to build.
- **Lifecycle**: the stages from request to retirement.
- **Tuning**: adjusting a rule to cut false positives without losing true ones.

## Lesson 2: Sigma in depth: modifiers, correlation rules and conversion

Every SIEM has its own query language, so a rule written for one is useless on another. Sigma solves this by describing a detection in a neutral YAML format that a tool then translates into the query your platform understands. Module 36 introduced the idea. This lesson goes deeper, because the details decide whether a rule is correct: how values are matched, how conditions combine, how a rule that counts events over time is written, and how conversion can quietly go wrong. By the end you should be able to read a rule line by line, fix a rule that matches too much, and convert it for a platform without losing its meaning.

### The parts of a Sigma rule

A Sigma rule is a YAML file with three kinds of content. The first is **metadata** that describes the rule: `title`, a unique `id`, `status`, `description`, `author`, `date`, `tags`, `level` (how serious a match is) and `falsepositives`. The second is the `logsource`, which says what data the rule applies to, such as process creation events on Windows. The third is the `detection` block, which holds the logic.

The detection block is built from named **selections** and one **condition**. A selection is a set of field tests with a name you choose, such as `selection_image`. The condition combines the names using `and`, `or` and `not`. Two rules about layout are worth memorising. Several fields inside one selection must all match, which is an implicit **and**. A list of values under one field means any of them may match, which is an implicit **or**. Brightfield's encoded PowerShell rule uses both: either program name satisfies `selection_image`, and the rule fires only when `selection_image` and `selection_flag` are both true.

Conditions have shortcuts for long rules. `1 of selection_*` means at least one selection whose name starts with `selection_` matched, and `all of selection_*` means every one did. The forms `1 of them` and `all of them` are also valid, but the Sigma documentation advises against them in rules you plan to share, because they hide which selections are meant.

### How a value is matched: field modifiers

By default a field is compared for equality. A **modifier** changes that. Modifiers are written after the field name, separated by a pipe, and they can be chained from left to right.

| Modifier | Meaning | Example use |
| --- | --- | --- |
| `contains` | the value appears anywhere in the field | a switch inside a command line |
| `startswith` | the field begins with the value | a path prefix |
| `endswith` | the field finishes with the value | a program file name |
| `all` | every listed value must match, instead of any | several flags that must all be present |
| `re` | the value is a regular expression | a pattern too complex for wildcards |
| `cidr` | the value is an IP range such as 192.0.2.0/24 | a network source address |
| `windash` | matches the Windows switch styles | `-enc`, `/enc` and dash variants |

The difference between `contains` and `endswith` is the most common source of bad rules. Suppose you want to find PowerShell. `Image|contains: 'powershell'` matches any program whose full path includes that word, so a file called `powershell-notes.exe` in a user's Downloads folder triggers it. `Image|endswith: '\powershell.exe'` matches only a program whose path finishes with that file name. Choose the weakest modifier that is still precise.

The `windash` modifier exists because Windows programs usually accept either `-` or `/` before a switch. An attacker who writes `/enc` instead of `-enc` would slip past a rule that checks only the dash form. With `windash`, one value covers the hyphen, the slash and the en dash, em dash and horizontal bar that some programs also accept. You can see this in the converted query below.

### Rules that count: correlation

An ordinary Sigma rule looks at one event. Some attacks only show as a pattern across many events, such as a password spray: no single failed logon is suspicious, but a hundred in a few minutes is. Newer versions of the Sigma specification add **correlation rules** for this. A correlation rule does not look at logs itself. It refers to one or more ordinary rules by name and sets conditions on how often and how they match within a time window, called the `timespan`. Fields in `group-by` define what is counted together, for example per user.

The specification lists several types. `event_count` counts matches of the referenced rule. `value_count` counts the distinct values of a field, which suits "one source tried many accounts". `temporal` matches when all the referenced rules fire within the timespan, and `temporal_ordered` also requires them in the listed order. A condition such as `gte: 10` then sets the threshold. Two cautions apply. The key is spelled `group-by` with a hyphen, and a misspelling is silently ignored. And the base rule the correlation refers to must be supplied at conversion time, usually by putting both in one file separated by `---`.

### From Sigma to your SIEM: backends and pipelines

Conversion has two parts. A **backend** knows how to write queries for a platform, for example Splunk. A **pipeline**, also called a processing pipeline, adjusts the rule for your data, most importantly by renaming fields. Sigma uses generic names such as `Image` and `CommandLine`, while your SIEM might store the same information as `process.executable` and `process.command_line`. Without the mapping, the query is valid but looks for fields that do not exist and returns nothing.

The command-line tool is `sigma-cli`, built on the pySigma library. Backends are plug-ins, installed with `sigma plugin install splunk`. Conversion looks like this:

```bash
sigma convert -t splunk -p splunk_windows rules/powershell_encoded_command.yml
```

The `-t` option picks the backend and `-p` picks the pipeline, and `-p` can be repeated to apply several. Current versions of sigma-cli refuse to convert a rule without any pipeline unless you add `--without-pipeline`, precisely because the output would use unmapped field names. Older workflows, and other tools, may convert silently, so the lesson stays the same: never trust a query you have not read.

### Reading the converted query

Treat conversion as a draft. After converting Brightfield's rule, read the output and check three things. Do the field names exist in your SIEM? Did the logic survive, with the `and` between the two selections intact? And did every modifier become something the platform supports? Not every backend implements every modifier or correlation type, and the Sigma documentation says so for the newer aggregation types. A rule that converts without error can still be wrong, because the converter checks that the rule is well formed, not that it is a good idea. Keep the converted query with the rule's test results, so a later reviewer can see what was actually deployed and compare it with what the author intended.

### In practice

A rule for suspicious encoded PowerShell, using modifiers:

```yaml
title: PowerShell Started With Encoded Command
id: 5f1d3b7e-0c2a-4a9e-9b6d-2d7c1e4a8f10
status: experimental
description: Detects PowerShell launched with an encoded command, which is common in malicious scripts but also used by some management tools.
logsource:
  category: process_creation
  product: windows
detection:
  selection_image:
    Image|endswith:
      - '\powershell.exe'
      - '\pwsh.exe'
  selection_flag:
    CommandLine|contains|windash:
      - ' -enc '
      - ' -EncodedCommand '
  condition: selection_image and selection_flag
falsepositives:
  - Software deployment tools that pass encoded scripts
level: medium
tags:
  - attack.execution
  - attack.t1059.001
```

Converted for Splunk with the `splunk_windows` pipeline, the first half of the query reads `Image IN ("*\\powershell.exe", "*\\pwsh.exe")`, and the second half is a list of `CommandLine="* -enc *"` tests joined by OR, one for each dash style. That is the rule's logic, written out in the platform's language.

A correlation rule, with its base rule in the same file:

```yaml
title: Windows Failed Logon Event
name: failed_logon
logsource:
  product: windows
  service: security
detection:
  selection:
    EventID: 4625
  condition: selection
---
title: Multiple failed logons for a single user
correlation:
  type: event_count
  rules:
    - failed_logon
  group-by:
    - TargetUserName
  timespan: 5m
  condition:
    gte: 10
```

- Always read the converted query. Check that field names match your data and that the logic survived conversion.

### Common mistakes

- Writing `contains` where `endswith` is meant, so the rule matches far too much.
- Forgetting the pipeline, so field names in the converted query do not exist in your SIEM.
- Assuming every backend supports every modifier and every correlation type.
- Copying a public rule into production without testing it on your own data.

### Key ideas

- A rule has metadata, a `logsource` and a `detection` block of named selections plus a condition.
- Several fields in a selection mean and; a list of values under one field means or.
- Modifiers such as `contains`, `endswith`, `all`, `re`, `cidr` and `windash` change how a value is matched. Pick the most precise one.
- Correlation rules count or sequence matches of other rules over a timespan, grouped by chosen fields.
- A backend writes the platform's query, a pipeline maps field names, and the converted output must always be read and tested.

### Key terms

- **Sigma**: an open YAML format for detection rules.
- **Modifier**: a suffix such as `contains` that changes how a field is matched.
- **Correlation rule**: a Sigma rule that combines other rules over time or counts.
- **Backend / pipeline**: the converter for a platform, and the field mapping it uses.

## Lesson 3: Detections in Git: review, CI tests and versioning

Picture the opposite of good practice. A SIEM has three hundred rules, all edited by hand in its web console. One afternoon an analyst, annoyed by noisy alerts, loosens a condition on a rule. A month later an attack slips past it. Nobody can say who changed the rule, when, or why, and nobody can restore the old version because it was never saved anywhere. This lesson shows how keeping rules as files in a Git repository, with review and automatic checks, removes that whole class of problem. By the end you should understand what each part of the workflow protects, be able to read a simple CI check, and know how a rule travels from an engineer's laptop to production.

### What "detection as code" means

**Detection as code** means each rule is a text file kept in version control, and the SIEM is updated from the repository rather than by hand. Sigma suits this well, because a rule is already a YAML file. Git is the version control system most teams use. It stores every change as a **commit**: a saved snapshot with an author, a time and a message. That gives three things the console never did. There is a **history**, so you can see who changed a line and read why. You can **roll back**, returning a rule to any earlier state in seconds. And **branches** let an engineer work on a change in a separate line of history without disturbing the rules that are live.

Follow the example through Brightfield's repository. The encoded PowerShell rule lives in one file. When an engineer wants to reduce its false positives, they create a branch, edit the file, and commit the change with a message such as "Exclude ManageAgent from encoded PowerShell rule". Nothing in production has changed yet.

### Review: a second pair of eyes

A change reaches the main branch only through a **pull request**, called a merge request in some tools. This is a proposal: "here are my commits, please review them before they are merged." A second engineer reads the logic and asks the questions the author may have stopped seeing. Is `contains` broader than it needs to be? Is the false-positive note honest? Is there a test? Does the exclusion hide the very behaviour the rule exists to catch?

The last question explains why review matters more for detections than for most code. A wrong web page breaks visibly. A wrong detection breaks silently, as a missing alert. Because anyone who can merge a rule can also weaken or switch one off, repositories for detections are protected: reviews are required, direct pushes to the main branch are blocked, and write access is limited to the team.

### Automatic checks with continuous integration

Reviewers are good at judgement and poor at tedious checking. **Continuous integration**, or CI, runs a set of checks by machine each time a pull request is opened or updated, and reports pass or fail next to the proposal. For Sigma rules, useful checks include:

- the YAML parses, and required metadata such as `title`, `id`, `status` and `level` is present;
- the `id` is a valid UUID that no other rule uses;
- the ATT&CK tags are real identifiers;
- the rule converts for your backend and pipeline without errors;
- the test cases from lesson 4 pass: positive events fire the rule and negative events do not.

The last check is the one that matters most. A pipeline that only confirms the YAML is valid will happily approve a rule that never fires. Keep the checks fast, ideally a minute or two, because engineers who wait twenty minutes for feedback start to work around the process, and a failing check should print a message that tells the author exactly what to fix.

### Versioning and release

Git already tracks every change, but teams also want a lighter label that tells an analyst which version of a rule produced an alert. A common approach is a `modified` date in the rule and a one-line changelog entry in the pull request. When rules are deployed together, a Git **tag** such as `2026-12-23` marks the exact set that went live, so a bad release can be reverted by redeploying the previous tag. In an incident review this is very useful: when someone asks "was this rule live on the night of the attack, and in which form?", the tag and the history give a precise answer instead of a guess.

### Deployment as the last step

After the pull request is merged, a **deployment pipeline** takes over. It converts the Sigma files for the target platform and sends them to the SIEM through its API, instead of a person pasting queries. This keeps production and the repository identical, so the repository is always the truth. New rules should go out in a quiet mode first, such as alerting only the detection team or marked experimental, and be promoted once their false-positive rate is known. The credentials the pipeline uses to reach the SIEM belong in the pipeline's secret store, never in the repository, which many people can read.

Follow one change through the diagram below: the engineer's branch, the pull request, the CI checks, the reviewer, the merge, and the deployment. Notice that a failure at any step stops the change before it reaches production.

{{visual:detection-ci-pipeline}}

### In practice

A repository layout:

```text
detections/
  rules/windows/process_creation/powershell_encoded_command.yml
  rules/linux/auditd/...
  tests/powershell_encoded_command.json
  pipelines/splunk_windows.yml
.github/workflows/validate.yml
README.md
```

Rules are grouped by platform and log source, tests sit beside them with matching names, and the CI definition lives in the repository too. A pull request check, written for GitHub Actions:

```yaml
name: validate-rules
on: pull_request
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install sigma-cli
      - run: sigma plugin install splunk
      - run: sigma check rules/
      - run: sigma convert -t splunk -p splunk_windows rules/ > /dev/null
```

Line by line: `on: pull_request` runs the job whenever a pull request changes; `actions/checkout` copies the repository onto the build machine; the next steps install `sigma-cli` and the Splunk backend; `sigma check` validates the rules; and `sigma convert` fails the job if any rule cannot be converted, with the output discarded because only the exit status matters. Treat the version tags (`@v4`) as something to review occasionally, because the build depends on them. Some Sigma commands fetch reference data, for example `sigma analyze attack` downloads the MITRE ATT&CK data once and caches it, so check what your build machine needs to reach and keep a local copy where it has no internet access.

A good pull request description says what behaviour is detected, which log source it uses, the expected false positives and how it was tested. A reviewer who has to guess any of these will either approve blindly or ask, and both cost time.

### Common mistakes

- Editing rules directly in the SIEM, so the repository no longer matches production.
- Merging with no reviewer because "it is only a small change".
- Checks that only validate YAML but never test whether the rule fires.
- Keeping credentials for the SIEM API in the repository instead of the pipeline's secret store.

### Key ideas

- Detection as code keeps rules as versioned files and deploys them from the repository.
- Git gives history, rollback and branches; a pull request puts a reviewer between an idea and production.
- CI runs automatic checks on every change, and the most valuable check runs the rule against test events.
- Tags and a modified date identify which version of a rule is live.
- Deployment is automated, starts new rules in a quiet mode, and the repository is protected because merging can switch off a detection.

### Key terms

- **Detection as code**: managing detection rules as versioned files.
- **Pull request**: a proposed change that others review before it is merged.
- **CI**: automated checks run on each change.
- **Deployment pipeline**: automation that pushes approved rules to the SIEM.

## Lesson 4: Testing with replayed telemetry and atomic tests

A rule can read perfectly and still fail. The field name may be spelled differently in your logs, the logging setting that produces the event may be switched off, or a harmless program may match it a hundred times a day. Testing is how you find these problems before an attacker or a busy analyst does. By the end of this lesson you will be able to design positive and negative tests for a rule, replay stored events through it, safely produce fresh telemetry in a lab with an atomic test, and work out which link in the chain broke when a rule stays silent.

### What a good test proves

Every rule needs two kinds of test. A **positive test** is an event that must raise an alert. A **negative test** is a similar event that must not. Brightfield's encoded PowerShell rule shows why you need both. The positive test is `powershell.exe -enc SQBFAFgA`, which the rule must catch. The negative test is `powershell.exe -File C:\Scripts\backup.ps1`, ordinary administration that looks similar. A rule that fires on both is too broad and will bury analysts, and a rule that fires on neither is blind. Testing only the positive side is the most common mistake, because it is the satisfying one: you watch your rule fire and stop.

There is a third check worth adding when a rule covers several spellings of the same thing. A second positive test using `pwsh.exe /enc` would have caught a rule that only matches `-enc` and `powershell.exe`. Each test you can name is a mistake you can prevent.

### Replaying stored events

The cheapest way to test is to save example events as a file and run the rule against them. This is called **replayed telemetry**. It needs no attack and no lab machine, so it can run on every pull request in CI. The events can be captured from your own systems after removing personal data, written by hand from the field names of your log source, or taken from public datasets of recorded security events, such as the Mordor datasets from the Security Datasets project. Check a dataset's licence before using it, and never load data that contains real people's information.

Sigma's command-line tool can do this directly. The `sigma match` command reads events from a file and reports which rules they trigger. Given a file with one JSON event per line:

```bash
sigma match -e events.jsonl --product windows --category process_creation rules/powershell_encoded_command.yml
```

The `-e` option names the events file, and `--product` and `--category` tell the tool what log source the events come from, so it knows which rules apply. It prints the events that matched and the rules they triggered, and on standard error it adds a summary of how many events matched. Two options help in a pipeline: `--fail-on-match` makes the command exit with code 1 when any rule matched, and `-f` sets the file format (JSON Lines is the default, so `events.jsonl` needs no flag). The Sigma documentation says the command is meant for testing and offline analysis, not for high-volume production use. Because it matches on Sigma field names, it tests the rule's logic. It does not test conversion or your SIEM's field mapping, so treat it as the first layer of testing, not the last.

### Producing real telemetry with atomic tests

Replay proves the logic. It does not prove that your systems actually log the behaviour. For that you need the behaviour to happen. **Atomic tests** are small scripted actions, each mapped to one ATT&CK technique, that you run on a machine to create the matching telemetry. Atomic Red Team, from Red Canary, is the best-known library, and its PowerShell runner is the Invoke-AtomicRedTeam module. Each test does one small thing, for example creating a scheduled task, so you can see which log events it produces.

The rule for using them is absolute: run atomic tests **only on systems you own and are authorised to test**, such as an isolated lab virtual machine. Take a snapshot first so you can restore it. Never run them on production or on a shared machine without an approved change. Some tests really do change the system, by creating accounts, tasks or registry keys, and that is the point.

### Tracing a failure link by link

Suppose you run the atomic test for scheduled-task creation (technique T1053.005) and the rule does not fire. There are three places the fault can be, and they are checked in order, because each has a different fix.

1. **Did the action produce the log?** Look on the machine itself, in Event Viewer or the local log, for event 4698. If it is missing, the audit policy is off. The fix is a logging change, not a rule change.
2. **Did the log reach the SIEM?** Search the SIEM for the event. If the machine has it but the SIEM does not, the collection agent, a forwarding filter or the parser is at fault.
3. **Did the rule fire?** Only when the event is in the SIEM, with the fields you expect, do you look at the rule's logic.

Working in this order saves hours. Many "bad rules" are really missing logs, and rewriting the rule never fixes them. This is also why a rule that fires in the lab can still fail in production: the lab may log command lines and the production servers may not.

### Testing the quiet side

After a positive test, run the harmless software that resembles the behaviour. For the PowerShell rule, that is your deployment tool, which Brightfield knows runs encoded commands. If it triggers the rule, you have found a **false positive** before an analyst did. Decide what to do about it deliberately: exclude the tool by its exact path and parent process, lower the level, or accept the noise. Write the decision down in the rule's false-positive notes.

Keep tests small and repeatable, and store them beside the rule in Git, so the next person can rerun them and CI can too.

### In practice

A test case file stored with a rule:

```json
{
  "rule": "powershell_encoded_command",
  "positive": [
    {"Image": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
     "CommandLine": "powershell.exe -enc SQBFAFgA"}
  ],
  "negative": [
    {"Image": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
     "CommandLine": "powershell.exe -File C:\\Scripts\\backup.ps1"}
  ]
}
```

Running one atomic test on a lab VM with the Invoke-AtomicRedTeam module, using a technique ID from your backlog (T1053.005 here, scheduled task creation):

```powershell
Invoke-AtomicTest T1053.005 -ShowDetailsBrief
Invoke-AtomicTest T1053.005 -TestNumbers 1
Invoke-AtomicTest T1053.005 -TestNumbers 1 -Cleanup
```

The first command lists the tests for that technique without running anything, so read it first. The second runs test number 1. The third undoes what test 1 changed. Always run the cleanup, and snapshot the lab VM beforehand so you can restore it.

### Common mistakes

- Only testing that the rule fires, never that it stays quiet.
- Running atomic tests on a production or shared machine without approval.
- Declaring success when the rule fires in the lab but the production log source is configured differently (no command-line logging, for example).
- Forgetting cleanup and leaving test persistence on a machine.

### Key ideas

- Every rule needs positive tests that must alert and negative tests that must not.
- Replaying stored events tests the rule's logic cheaply and can run in CI; `sigma match` does this for Sigma rules.
- Atomic tests create real telemetry for one technique and are run only on authorised lab systems, with a snapshot and cleanup.
- When a rule is silent, check the log, then collection, then the rule, in that order.
- Test look-alike harmless software too, and record what you decide about it.

### Key terms

- **Positive / negative test**: an event that must alert / one that must not.
- **Replay**: running stored events through a rule.
- **Atomic test**: a small scripted action that mimics one technique.
- **Cleanup**: undoing the changes a test made.

## Lesson 5: Measuring detection quality: precision, coverage and time to detect

After a year of writing rules, Brightfield's security lead asks a fair question: are we any better at catching attacks than we were? Counting rules does not answer it. A hundred rules that nobody trusts are worse than ten that analysts act on. This lesson teaches a few measurements that do answer it, what each one can and cannot tell you, and how to turn a number into an action. By the end you should be able to calculate precision, explain why recall is hard to know, describe coverage honestly, and report time to detect.

### Precision: how many alerts were real

**Precision** is the share of a rule's alerts that were real attacks or real policy violations. Divide the true positives by all alerts. If the encoded PowerShell rule raised 25 alerts last month and 5 were genuine, its precision is 5 divided by 25, which is 20 percent. Four alerts out of five sent an analyst chasing something harmless.

Low precision is costly in a way that grows. Each false alert takes time, and analysts who see a rule be wrong repeatedly begin closing its alerts quickly. That is **alert fatigue**, and it makes the rule's real alerts the most likely to be ignored. Measuring precision per rule shows where the time is going. Two related figures help: the number of false positives per rule, and the number of alerts each analyst handles per shift.

### Recall: how many real events were caught

**Recall**, also called the detection rate, is the opposite question: of all the real attacks that happened, how many did the rule catch? It is hard to measure, because the ones you missed are by definition the ones you did not see. You estimate it by creating known events on purpose. Atomic tests (lesson 4) and purple team exercises, in which defenders and testers work together, give you a sample of real behaviour and show how many your rules caught. A rule that caught 3 of 4 tested variants has an estimated recall of 75 percent, and the missed variant becomes a backlog item.

Precision and recall pull against each other. A rule can be made quieter, which raises precision, by narrowing it so it misses more. The skill is knowing which direction the risk lies for each technique. For a rare, serious behaviour such as clearing event logs, accept some noise to catch every case. For a common, low-risk behaviour, accept a lower recall.

### Coverage: how much of the map is tested

**Coverage** compares your detections with a list of techniques, usually the ATT&CK matrix (module 40). The simple version counts techniques that have a rule, and it is misleading. A single weak rule for a technique with many variants does not mean you are covered. A better record gives each technique a **confidence** level: none, partial (a rule exists but is untested or covers only some variants), or tested (the rule fired on a real test and was checked against quiet cases). Colour the matrix by confidence, and the gaps stand out at once.

The gaps feed the backlog from lesson 1. That closes the loop that this module is about: measurement produces requirements, requirements produce rules, and rules are measured again.

### Time to detect and time to respond

An alert that arrives three days after the attack is worth much less than one that arrives in three minutes. **Time to detect** is the time from the malicious action to the alert, and **time to respond** is the time from the alert to containment. You measure them from incident timelines, which module 76 teaches you to build. For one incident, the first malicious event might be at 02:14 and the alert at 02:19, giving a time to detect of five minutes. Averages hide bad cases, so also look at the slowest incidents and ask what delayed them: a log that arrives hourly, a rule that needs a long window, or an alert that waited in a queue.

### Data health: the quiet failure

Every rule depends on a log source, and a source can fail without any alarm. A forwarder stops, a service is rebuilt with auditing off, a parser breaks after an update. The rules on that source stay in place and never fire, which looks exactly like a quiet network. **Data health** is the share of expected log sources that are sending events on time. Track it, and alert on a source that goes silent, because a detection with no data is false comfort.

### Metrics that mislead

Any measurement can be gamed, usually without meaning to. If a team is rewarded for the number of rules, it writes many weak ones. If it is rewarded for alerts closed, it closes alerts quickly without checking them. Prefer outcomes: precision, tested coverage and time to detect. When you report to management (module 82), give a few numbers and one sentence on what changed and what you will do next, not a dashboard of everything you can count. A short report is read, and a report that is read is the only kind that changes what the team does next.

### In practice

A small monthly table per rule:

```text
Rule                          Alerts  True  Precision  Last tested   Status
powershell_encoded_command      40     6      15%      2026-11-02    tune
scheduled_task_user_folder      12     9      75%      2026-12-01    keep
ssh_password_spray               3     3     100%      2026-10-20    keep
```

Read it as a manager would. The first rule costs 34 false alerts a month and was last tested more than a month ago, so it needs attention. The second is useful. The third is accurate but fires rarely, so its tests matter more than its precision. For the 15 percent rule, open a tuning ticket, add an exclusion for the known deployment tool or lower the severity, retest, and measure again next month.

- Colour an ATT&CK matrix by tested confidence, and use the gaps to refill the detection backlog from lesson 1.
- Report to management with a few numbers and one sentence on what changed, as in module 82.

### Common mistakes

- Treating the number of rules as a measure of security.
- Reporting alerts closed, with no view of how many were real.
- Marking a technique "covered" because a rule exists, even if it was never tested.
- Measuring precision once and never again, while the environment changes.

### Key ideas

- Precision is true positives divided by all alerts; low precision causes alert fatigue.
- Recall is the share of real events caught. It can only be estimated, with atomic and purple team tests.
- Coverage means tested coverage by confidence level, not a count of rules.
- Time to detect runs from the malicious action to the alert; time to respond from the alert to containment.
- Watch data health, prefer outcome metrics, and turn every number into an action.

### Key terms

- **Precision**: true positives as a share of all alerts.
- **Recall**: the share of real events that were detected.
- **Coverage**: how many relevant techniques have a tested detection.
- **Time to detect**: how long between the action and the alert.
