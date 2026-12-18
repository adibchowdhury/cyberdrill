# Module 37: Detection Engineering as Code

Module 36 taught you to write one good detection. A real security team owns hundreds, and they change every week as attackers, systems and log formats change. **Detection engineering** treats that body of rules like software: tracked, reviewed, tested and measured. This module covers the detection lifecycle and backlog, the Sigma rule format in depth, keeping detections in Git with review and automated tests, testing with replayed telemetry and atomic tests, and measuring quality with precision, coverage and time to detect. Examples use addresses from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24) and tests run only on systems you own.

## Lesson 1: The detection lifecycle and backlog

A detection is never finished when it is first switched on. It has a life: it is requested, built, tested, deployed, watched and eventually changed or retired.

### Key ideas
- A common lifecycle has seven stages: **requirement** (what behaviour must we catch), **data check** (do we log it), **development**, **testing**, **deployment**, **monitoring and tuning**, and **retirement**.
- Requirements come from several places: threat intelligence, incident post-mortems, purple team results (module 41), red team reports, new technologies in the estate, and gaps shown on an ATT&CK coverage map (module 40).
- The **detection backlog** is the ordered list of detections still to write. Like any backlog, each item has a short description, the ATT&CK technique it covers, the log source needed, an owner and a priority.
- Prioritise by **risk**: how likely the technique is against your organisation, how bad the impact would be, and whether you can already see it. A technique used by ransomware groups that target your sector and that you cannot see today goes near the top.
- Some backlog items are blocked by missing data. The right next step for those is a logging request (module 30), not a rule.
- Every detection needs **metadata**: an owner, a status (experimental, test, production, deprecated), the data source, a description of false positives, and a link to the response steps.
- **Retirement** matters. A rule for a product you no longer run, or one that has not fired in two years and cannot be tested, is clutter that costs maintenance.

### In practice
- A backlog entry written as a ticket:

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

- Review the backlog on a fixed rhythm, for example every two weeks, and move items up when an incident or a threat report raises their risk.
- When an alert is closed as a false positive more than a few times, open a tuning ticket instead of silently closing the alerts again.

### Common mistakes
- Writing rules for whatever is interesting this week instead of working through a prioritised backlog.
- Deploying straight to production with no test or "experimental" period.
- Never retiring anything, until nobody knows which rules still matter.
- Leaving no owner on a rule, so nobody tunes it.

### Key terms
- **Detection engineering**: designing, building, testing and maintaining detections as a discipline.
- **Detection backlog**: the prioritised list of detections still to build.
- **Lifecycle**: the stages from request to retirement.
- **Tuning**: adjusting a rule to cut false positives without losing true ones.

## Lesson 2: Sigma in depth: modifiers, correlation rules and conversion

Module 36 introduced Sigma, the open, vendor-neutral format for detection rules. Here you use more of it.

### Key ideas
- A Sigma rule is a YAML file with metadata (`title`, `id`, `status`, `description`, `author`, `date`, `tags`, `level`, `falsepositives`), a `logsource` (what data it applies to) and a `detection` block.
- The `detection` block holds named **selections** and a **condition** that combines them with `and`, `or` and `not`. Condition shortcuts such as `1 of selection_*` and `all of them` keep long rules readable.
- **Field modifiers** change how a value is matched. They follow the field name after a pipe: `contains`, `startswith`, `endswith`, `re` (regular expression), `cidr` (an IP range), `all` (every listed value must match) and `windash` (match either `-` or `/` style command-line switches).
- A list of values under one field means **or**. Several fields in one selection mean **and**.
- Tags map the rule to ATT&CK, for example `attack.execution` for the tactic and `attack.t1059.001` for a technique.
- **Correlation rules** are a newer part of the Sigma specification. They sit on top of ordinary rules and describe relationships over time, such as `event_count` (a rule matched many times), `value_count` (many different values of a field), or `temporal` (several rules matched within a time window). They are how a brute-force or spray pattern is expressed in Sigma. Support varies by backend, so check your tooling.
- A **backend** converts Sigma into a query for a specific platform, and a **pipeline** maps Sigma field names to that platform's field names. The command-line tool is `sigma-cli`, built on the pySigma library.

### In practice
- A rule for suspicious encoded PowerShell, using modifiers:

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

- Convert it for a platform with `sigma-cli`, choosing the backend and the pipeline for your data:

```bash
sigma convert -t splunk -p splunk_windows rules/powershell_encoded_command.yml
```

- Always read the converted query. Check that field names match your data and that the logic survived conversion.

### Common mistakes
- Writing `contains` where `endswith` is meant, so the rule matches far too much.
- Forgetting the pipeline, so field names in the converted query do not exist in your SIEM.
- Assuming every backend supports every modifier and every correlation type.
- Copying a public rule into production without testing it on your own data.

### Key terms
- **Sigma**: an open YAML format for detection rules.
- **Modifier**: a suffix such as `contains` that changes how a field is matched.
- **Correlation rule**: a Sigma rule that combines other rules over time or counts.
- **Backend / pipeline**: the converter for a platform, and the field mapping it uses.

## Lesson 3: Detections in Git: review, CI tests and versioning

Rules kept only inside a SIEM's web console have no history and no review. Rules kept in a Git repository do.

### Key ideas
- **Detection as code** means each rule is a text file in version control, deployed to the SIEM from the repository rather than edited by hand in production.
- Git gives you a **history** (who changed what, when and why), the ability to **roll back**, and **branches** for work in progress.
- Changes go through a **pull request** (or merge request): another engineer reviews the logic, the false-positive notes and the tests before merge. This catches both mistakes and rules that are too noisy.
- **Continuous integration (CI)** runs checks automatically on every pull request. Useful checks are: YAML is valid, required metadata is present, the `id` is a unique UUID, tags are valid ATT&CK identifiers, the rule converts to your backend without errors, and test cases pass (lesson 4).
- **Versioning** can be as simple as a `modified` date and a changelog line in the pull request, plus Git tags for releases that are deployed together.
- **Deployment** is also automated: after merge, a pipeline converts the rules and pushes them to the SIEM using its API. Start new rules in an experimental or "alert only to the detection team" mode.
- Protect the repository. Anyone who can merge a rule can switch off a detection, so require reviews and limit write access.

The diagram follows one new rule from the author's laptop to production.

{{visual:detection-ci-pipeline}}

### In practice
- A repository layout:

```text
detections/
  rules/windows/process_creation/powershell_encoded_command.yml
  rules/linux/auditd/...
  tests/powershell_encoded_command.json
  pipelines/splunk_windows.yml
.github/workflows/validate.yml
README.md
```

- A pull request check, written for GitHub Actions:

```yaml
name: validate-rules
on: pull_request
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install sigma-cli
      - run: sigma check rules/
      - run: sigma convert -t splunk -p splunk_windows rules/ > /dev/null
```

- A good pull request description says what behaviour is detected, which log source it uses, the expected false positives, and how it was tested.

### Common mistakes
- Editing rules directly in the SIEM, so the repository no longer matches production.
- Merging with no reviewer because "it is only a small change".
- Checks that only validate YAML but never test whether the rule fires.
- Keeping credentials for the SIEM API in the repository instead of the pipeline's secret store.

### Key terms
- **Detection as code**: managing detection rules as versioned files.
- **Pull request**: a proposed change that others review before it is merged.
- **CI**: automated checks run on each change.
- **Deployment pipeline**: automation that pushes approved rules to the SIEM.

## Lesson 4: Testing with replayed telemetry and atomic tests

A rule that looks right can still fail on real data. Testing proves the rule fires when it should and stays quiet when it should not.

### Key ideas
- A good rule has at least one **positive test** (an event that must alert) and one **negative test** (a similar harmless event that must not).
- **Replayed telemetry** means saving real or recorded events as files and running the rule against them, in CI or in a lab SIEM. It tests the logic without needing to attack anything.
- Public datasets of recorded security events exist, for example the Mordor datasets (Security Datasets project). Always check a dataset's licence and never load data that contains real people's information.
- **Atomic tests** are small, scripted actions, each mapped to one ATT&CK technique, that you run on a machine to create the matching telemetry. Atomic Red Team is the best-known library. Run them **only on systems you own and have authorised for testing**, such as an isolated lab VM, never in production without a change approval.
- After an atomic test, check three things in order: did the action produce the **log** (data source), did the log reach the **SIEM** (collection and parsing), and did the **rule fire** (logic). A failure at each step has a different fix.
- Test the **negative side** too: run the normal software that resembles the behaviour, such as your deployment tool, and confirm it does not alert, or is excluded on purpose.
- Keep tests small and repeatable, and store them beside the rule in Git.

### In practice
- A test case file stored with a rule:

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

- Running one atomic test on a lab VM with the Invoke-AtomicRedTeam module, using a technique ID from your backlog (T1053.005 here, scheduled task creation):

```powershell
Invoke-AtomicTest T1053.005 -ShowDetailsBrief
Invoke-AtomicTest T1053.005 -TestNumbers 1
Invoke-AtomicTest T1053.005 -TestNumbers 1 -Cleanup
```

- Always run the cleanup command, and snapshot the lab VM beforehand so you can restore it.

### Common mistakes
- Only testing that the rule fires, never that it stays quiet.
- Running atomic tests on a production or shared machine without approval.
- Declaring success when the rule fires in the lab but the production log source is configured differently (no command-line logging, for example).
- Forgetting cleanup and leaving test persistence on a machine.

### Key terms
- **Positive / negative test**: an event that must alert / one that must not.
- **Replay**: running stored events through a rule.
- **Atomic test**: a small scripted action that mimics one technique.
- **Cleanup**: undoing the changes a test made.

## Lesson 5: Measuring detection quality: precision, coverage and time to detect

You cannot improve what you do not measure. A few simple numbers tell you whether your detections are helping.

### Key ideas
- **Precision** is the share of alerts that were real: true positives divided by all alerts. Low precision means analysts waste time and learn to ignore the rule.
- **Recall** (also called detection rate) is the share of real events the rule caught. It is hard to measure because you do not know what you missed. Testing with atomic tests and purple team exercises is how you estimate it.
- **False positive rate** per rule, and alerts per analyst per shift, show workload and alert fatigue.
- **Coverage** compares your detections with a list of techniques, usually on an ATT&CK matrix. Coverage by count is misleading: one weak rule for a technique is not the same as being well covered, so record a **confidence** level for each technique (none, partial, tested).
- **Time to detect (TTD)** is the time from the malicious action to the alert, and **time to respond** is from the alert to containment. Use incident timelines (module 76) to measure them.
- **Data health** is also a metric: the share of log sources sending events on time. A rule on a silent source gives false comfort.
- Metrics can be gamed. Counting the number of rules rewards writing many weak ones. Prefer outcomes: precision, tested coverage and TTD.

### In practice
- A small monthly table per rule:

```text
Rule                          Alerts  True  Precision  Last tested   Status
powershell_encoded_command      40     6      15%      2026-11-02    tune
scheduled_task_user_folder      12     9      75%      2026-12-01    keep
ssh_password_spray               3     3     100%      2026-10-20    keep
```

- Act on it: a 15 percent precision rule gets a tuning ticket, an exclusion for a known tool, or a downgrade in severity, then is measured again next month.
- Colour an ATT&CK matrix by tested confidence, and use the gaps to refill the detection backlog from lesson 1.
- Report to management with a few numbers and one sentence on what changed, as in module 82.

### Common mistakes
- Treating the number of rules as a measure of security.
- Reporting alerts closed, with no view of how many were real.
- Marking a technique "covered" because a rule exists, even if it was never tested.
- Measuring precision once and never again, while the environment changes.

### Key terms
- **Precision**: true positives as a share of all alerts.
- **Recall**: the share of real events that were detected.
- **Coverage**: how many relevant techniques have a tested detection.
- **Time to detect**: how long between the action and the alert.
