# Module 41: Purple Teaming and Adversary Emulation

A **red team** plays the attacker and a **blue team** defends. A **purple team** exercise puts them in the same room, with one goal: find out which attacker behaviours the defences see, and fix the ones they do not. The point is not to win. It is to improve detection. This module covers planning an exercise, building an emulation plan from threat intelligence, running atomic tests in a lab you own, recording results as detected, logged or missed, and turning the gaps into a detection backlog. Everything here is done only on systems you own or have written permission to test, and examples use documentation address ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: Planning a purple team exercise

A purple team exercise is a planned, authorised test. It succeeds or fails on its preparation.

### Key ideas
- The purpose is **improving detection and response**: confirm what works, find what does not, and fix it. It is a collaboration, not a contest.
- Roles: the **emulator** (runs the techniques), the **defenders** (watch the SIEM and EDR and say what they see), a **facilitator** (keeps time and notes) and a **sponsor** who approves it.
- **Scope and authorisation** come first and in writing: which systems, which techniques, which dates, who may be contacted, and what is off limits (production databases, safety systems, third-party services, real user data).
- Choose a **goal** that fits a question, for example "Would we notice a ransomware operator who has stolen a standard user's credentials?" A narrow goal beats testing everything.
- Pick **techniques** from ATT&CK (module 40) that match the goal, and put them in an order that follows the attack lifecycle (module 2).
- Prefer a **lab or a test segment**. If testing touches production, agree safeguards in advance: a stop signal, a rollback plan, and notice to the on-call team and the service desk so nobody triggers a real incident response by mistake.
- Decide how you will **record** results (lesson 4) and what **success** means before you start.

### In practice
- A one-page plan:

```text
Exercise: PT-2026-04  Ransomware precursors on file servers
Question: Do we detect discovery, credential access and lateral movement from one workstation?
Scope: lab domain lab.example, hosts WS-LAB01, FS-LAB01, DC-LAB01 (192.0.2.0/24)
Out of scope: production network, backups, any internet-facing system
Techniques: T1087.002, T1003.001, T1021.002, T1053.005 (see emulation plan)
Window: Tue 10:00 to 15:00, stop word "PAUSE" in the exercise channel
People: emulator, two SOC analysts, detection engineer, facilitator
Approved by: head of security (signature on file)
```

- Tell the people who must know and keep the others, such as the wider SOC, deliberately unaware only if that is the agreed design and management has approved it.
- Hold a short briefing and a debrief on the same day while memories are fresh.

### Common mistakes
- Starting without written authorisation.
- Choosing too many techniques, so nothing is recorded properly.
- Running in production without a stop signal or a rollback plan.
- Treating a missed detection as the red team's win instead of a finding to fix.

### Key terms
- **Purple team**: red and blue teams working together on detection improvement.
- **Emulator**: the person running the attacker techniques.
- **Scope**: the agreed systems, techniques and times.
- **Authorisation**: written permission to test.

## Lesson 2: Emulation plans from threat intelligence

An exercise is more useful when it copies the behaviour of attackers who would realistically target your organisation.

### Key ideas
- **Adversary emulation** reproduces the observed behaviour of a real threat actor, using techniques from intelligence reports, rather than random attacks.
- Start with **who is likely to target you**. Use your sector, your technology and recent reporting (module 38 and module 39). ATT&CK lists groups with the techniques linked to each, and vendor and government reports give more detail.
- Turn the intelligence into a **technique list**: extract the behaviours (not just tools), map each to an ATT&CK technique ID, and put them in order as an attack chain.
- Include the **procedures**, which are the specific ways a technique is carried out, because detections often depend on the exact command or tool.
- Public emulation plans exist. MITRE publishes adversary emulation plans in its Center for Threat-Informed Defense library, and Atomic Red Team and similar tools supply tests for individual techniques. Use them as a starting point and adapt them to your environment.
- **Substitute safe actions** for harmful ones. You do not need a real encryptor to test ransomware detection: you test the earlier steps, and for the final step you use a harmless script that touches only test files.
- Record the **expected telemetry** for each step: which log or sensor should show it, and which detection should fire. That is the answer key you compare with later.

### In practice
- An excerpt from an emulation plan, with expected detections:

```text
Step  Technique                                 Test action (lab only)               Expected telemetry / detection
1     T1087.002 Account Discovery: Domain       List domain admins with net group    Sysmon 1 / 4688 command line; rule DET-0087
2     T1003.001 OS Credential Dumping: LSASS    Run the approved atomic test         Sysmon 10 (process access); EDR alert
3     T1021.002 Remote Services: SMB/Windows    Admin share connection to FS-LAB01   Security 5140 / 4624 type 3; rule DET-0112
4     T1053.005 Scheduled Task                  Create task on FS-LAB01              Security 4698; rule DET-0142
```

- Check each technique against the data you actually collect. If Sysmon is not installed on the lab host, add it first (module 19) so the exercise measures detection, not missing logs.
- Keep the plan version-controlled with your detections (module 37).

### Common mistakes
- Copying a plan for a group that has no reason to target your organisation.
- Listing tool names instead of behaviours.
- Using real malware, or live attack tools against systems outside scope.
- Not writing down what should be detected, so every result becomes an argument afterwards.

### Key terms
- **Adversary emulation**: reproducing a real actor's techniques to test defences.
- **Procedure**: the specific way a technique is carried out.
- **Attack chain**: the ordered steps of an intrusion.
- **Expected telemetry**: the evidence a step should leave.

## Lesson 3: Running atomic tests in a lab you own

Atomic tests are small, labelled actions that each produce the evidence of one technique. They are how you run an emulation plan one step at a time.

### Key ideas
- An **atomic test** does one thing, such as creating a scheduled task, and is mapped to an ATT&CK technique. **Atomic Red Team** is a widely used open library of them, run with the PowerShell module Invoke-AtomicRedTeam or by hand.
- Run them **only in an isolated lab you own**: virtual machines that are snapshotted, on a network segment with no route to production, with realistic logging and your security tools installed.
- **Snapshot first**, then test, then **clean up** and revert. Test actions can leave accounts, tasks and files behind.
- Some tests trip endpoint protection. That is a useful result: record it and, where you need to continue, create a documented, temporary exclusion in the lab only.
- Read what a test does **before** running it. Use the details option to see the commands and requirements, and skip any test that is destructive or reaches outside the lab.
- Run one test at a time, **note the exact time**, and tell the defenders so they can match what they see to what you did.
- Never use these tests, or the techniques behind them, against a system you do not own or have permission to test.

### In practice
- Preparing and running one test in the lab with PowerShell:

```powershell
# On the lab VM, after taking a snapshot
Import-Module Invoke-AtomicRedTeam
Invoke-AtomicTest T1053.005 -ShowDetails
Invoke-AtomicTest T1053.005 -CheckPrereqs
Get-Date -Format o          # note the start time
Invoke-AtomicTest T1053.005 -TestNumbers 1
# defenders now search for the activity
Invoke-AtomicTest T1053.005 -TestNumbers 1 -Cleanup
```

- Defender search for the same step, here as a Splunk search on Sysmon data:

```text
index=sysmon EventCode=1 host=FS-LAB01 earliest=-15m
| search Image="*\\schtasks.exe"
| table _time, User, CommandLine
```

- After the exercise, revert the VMs to their snapshots, or delete them, and check that no test accounts or scheduled tasks remain.

### Common mistakes
- Running a test without reading it first.
- Using a lab with different logging from production, so the results do not apply.
- Forgetting the time of each action, which makes matching evidence slow.
- Leaving test artefacts behind or reusing a lab VM that is not clean.

### Key terms
- **Atomic test**: a small scripted action for one technique.
- **Snapshot**: a saved state of a virtual machine you can return to.
- **Prerequisites**: what a test needs before it can run.
- **Cleanup**: removing what the test created.

## Lesson 4: Recording results: detected, logged or missed

For every technique you run, there are three honest outcomes. Recording them consistently turns an exercise into evidence.

### Key ideas
- **Detected**: an alert fired and the right people saw it. Record the rule, the time it took, and whether the alert was clear and had the useful context.
- **Logged**: the activity is visible in the logs, but no alert fired. A detection can be written, and the data already exists.
- **Missed**: nothing useful was recorded. The log source is absent, disabled or not collected, so the first fix is logging, not a rule.
- Some teams add **blocked** (a preventive control stopped it) and **partial** (only some variants were seen). Blocked is good, but note whether it was also logged and alerted.
- For each step, record: technique ID, exact action and time, expected telemetry, actual result, alert name and time, and a short note. Add **time to detect**, from the action to the alert.
- Watch for the **quality** of a detection, not only its existence. An alert with no user, host or command line is hard to act on.
- Report results without blame. A missed technique is a finding about the system, not about a person.

### In practice
- A results table:

```text
Step  Technique   Result    Alert / evidence                      TTD     Next action
1     T1087.002   Logged    4688 present, no rule                  n/a     New detection DET-0087
2     T1003.001   Detected  EDR alert "LSASS access", 40 s         40 s    Add host owner to alert
3     T1021.002   Logged    5140 present on FS-LAB01 only          n/a     Enable 5140 on all servers
4     T1053.005   Missed    4698 not enabled on workstations       n/a     Logging change request
```

- Summarise as simple counts, for example 1 detected, 2 logged, 1 missed out of 4, and keep the table with the exercise record.
- File a **logging request** for every missed item and a **detection ticket** for every logged one.

### Common mistakes
- Calling a result "detected" because the tool blocked it but nobody was alerted.
- Marking a result "missed" without checking whether the data was in the logs.
- Not recording times, so detection speed cannot be measured.
- Presenting a pass rate as the goal, which tempts people to hide misses.

### Key terms
- **Detected / logged / missed**: alert fired / evidence exists but no alert / no evidence.
- **Time to detect**: the time from the action to the alert.
- **Finding**: a gap or weakness recorded for action.
- **Telemetry**: the data a system or sensor produces.

## Lesson 5: Turning gaps into a detection backlog

An exercise only pays off when its findings are fixed and retested.

### Key ideas
- Every **logged** or **missed** result becomes a ticket. Logged results become detection tasks; missed results become logging tasks first, and detection tasks after the data arrives.
- Add the tickets to the **detection backlog** (module 37) with the technique, the source, the evidence from the exercise and a priority.
- **Prioritise** using risk: how likely the technique is for the actors in your emulation plan, how severe the impact is, and how easy the fix is. Cheap, high-value fixes such as enabling one audit policy go first.
- Not every gap needs a detection. Sometimes a **preventive control** is better (for example an ASR rule, module 14), or the risk is accepted by the owner and recorded.
- Give each ticket an **owner and a date**. Without both, findings drift.
- **Retest** to close the loop: after the fix, run the same atomic test again and confirm the result changed to detected. Only then close the ticket.
- Write a short **report** (module 82): the goal, what was tested, the results table, the top fixes and the dates. Plan the next exercise from what you learned, and repeat on a schedule.

### In practice
- A backlog ticket from the earlier table:

```text
ID: DET-0142  Source: purple team PT-2026-04, step 4
Technique: T1053.005 Scheduled Task
Result: Missed (Security 4698 not enabled on workstations)
Fix 1: Group Policy change to audit Other Object Access Events (logging request LR-311)
Fix 2: Enable rule DET-0142 for workstations once data arrives
Retest: rerun atomic test T1053.005 test 1 in the lab; expect Detected
Owner: endpoint team (fix 1), detection engineering (fix 2)  Due: 2027-01-31
```

- Review the open items at a regular meeting and report how many were closed and retested.
- Update your ATT&CK coverage map from the results, marking each technique as tested and with what outcome.

### Common mistakes
- Producing a report and no tickets.
- Closing a ticket without rerunning the test.
- Writing detections for a technique before checking the data exists.
- Fixing the easy gaps forever and never the high-risk ones.

### Key terms
- **Detection backlog**: the prioritised list of detections to build.
- **Retest**: running the same test again to confirm a fix.
- **Risk acceptance**: a recorded decision, by the owner, not to fix a gap.
- **Coverage map**: a view of which techniques you can detect and how well.
