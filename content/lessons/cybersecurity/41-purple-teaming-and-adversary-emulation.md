# Module 41: Purple Teaming and Adversary Emulation

A **red team** plays the attacker and a **blue team** defends. A **purple team** exercise puts them in the same room, with one goal: find out which attacker behaviours the defences see, and fix the ones they do not. The point is not to win. It is to improve detection. This module covers planning an exercise, building an emulation plan from threat intelligence, running atomic tests in a lab you own, recording results as detected, logged or missed, and turning the gaps into a detection backlog. Everything here is done only on systems you own or have written permission to test, and examples use documentation address ranges (192.0.2.0/24 and 198.51.100.0/24).

The lessons follow one made-up exercise at Northgate Logistics, a company with a small security team. The team has written detection rules for a year and wants to know whether they work. They suspect they have rules for things attackers rarely do and nothing for things attackers do all the time. Over the module you will plan their exercise, build its plan, run one test, record the results and turn the gaps into work. The company, hosts and rule numbers are examples.

## Lesson 1: Planning a purple team exercise

Northgate's detection engineer has 140 rules in the SIEM and no idea how many of them would fire on a real intruder. Waiting for a real attack to find out is the worst possible test. A purple team exercise is the alternative: a planned, authorised test in which the people playing the attacker and the people watching the screens work together. By the end of this lesson you should be able to explain why such an exercise exists, name the roles, write a scope that keeps it safe, and choose a goal narrow enough to learn something from.

### Why test your own defences

A detection rule is a guess about what an attacker's activity will look like. Guesses can be wrong in quiet ways. The log source the rule depends on may not be switched on. The rule may look for a command spelled one way while the attacker uses another. An alert may fire but go to a mailbox nobody reads. None of these shows up until someone performs the activity and watches what happens.

Security teams use three terms for this kind of work. A **red team** plays the attacker and tries to reach a goal without being caught, which tests the whole organisation in secret. A **blue team** is the defenders. A **purple team** exercise removes the secrecy: the person running the attacker behaviour tells the defenders what they did and when, and together they check what each tool recorded. The aim is not to beat anyone. It is to learn which behaviours are seen and which are not, and to fix the gap while everyone is still looking at it.

### Who does what

Even a small exercise needs clear roles, because without them the work blurs into confusion. The **emulator** runs the attacker techniques, one at a time, and announces each. The **defenders**, usually two or three SOC analysts and a detection engineer, watch the SIEM and endpoint tools and say what they see. A **facilitator** keeps time, records results and keeps the exercise on plan, so that the emulator and the defenders can concentrate on their own jobs. A **sponsor**, for example the head of security, approves the exercise and accepts responsibility for it.

### Scope and authorisation come first

Running attacker techniques is only acceptable when the owner of the systems has agreed to it in writing. Even your own employer's systems count: a technique that dumps credentials or creates accounts on a live server could trigger a real incident, damage data, or break a rule of the company's contracts. So the first document is a written scope that answers five questions: which systems are included, which techniques will be run, on which dates and times, who must be told, and what is off limits. Typical exclusions are production databases, safety systems, backups, third-party services, anything internet-facing and real user data.

Many teams run the exercise in a **lab**: virtual machines on an isolated network that copy the company's setup, with the same logging and security tools. A lab removes most of the danger. If you must touch production, agree safeguards in advance: a stop signal anyone can use, a rollback plan, and notice to the on-call team and the service desk so that nobody starts a genuine incident response by mistake.

### Choosing a goal and techniques

"Test everything" is a bad goal, because nothing gets examined properly. Choose a **question** the exercise can answer. Northgate picks: "If an attacker controls one ordinary workstation, would we notice them exploring the domain, stealing credentials and moving to a file server?" This is narrow, realistic and matches a common pattern before ransomware.

From the question you pick a handful of **techniques** from MITRE ATT&CK, the public catalogue of attacker behaviours that module 40 covers. Each technique has an ID, such as T1053.005 for creating a scheduled task. Put them in the order an attack would follow, from exploring to spreading (module 2 describes the attack lifecycle). Four to six techniques is plenty for a first exercise.

Finally, decide before you start how results will be recorded (lesson 4) and what success means. For Northgate, success is not "everything detected". It is "we know, for each technique, whether we detect it, and we have tickets for the rest".

### A one-page plan

Write the plan on one page so that everyone can read it and the sponsor can sign it:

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

The plan names a question, the exact hosts and the address range, the time window, a stop word anyone can type to pause the work, and an approver. Keep it with the exercise records, because it is also your proof that the testing was authorised. If a colleague later asks why a scheduled task appeared on a lab server, or a manager asks who approved credential-theft tests, the signed plan answers both questions in one document.

### In practice

- Ask who needs to know. The service desk and the on-call team should be told in advance. Keeping the wider SOC unaware can be a legitimate design, but only if management has approved it and the exercise has a way to stop before a real incident process begins.
- Hold a short briefing before and a debrief on the same day. Results are best discussed while the details are fresh.
- Keep the first exercise small. A successful small exercise that produces five tickets beats an ambitious one that produces a confusing spreadsheet.

### Common mistakes

- Starting without written authorisation.
- Choosing too many techniques, so nothing is recorded properly.
- Running in production without a stop signal or a rollback plan.
- Treating a missed detection as the red team's win instead of a finding to fix.

### Key ideas

- A purple team exercise is a planned, authorised collaboration whose goal is better detection and response.
- The roles are emulator, defenders, facilitator and sponsor.
- Scope and authorisation are written down first: systems, techniques, times, contacts and exclusions.
- A narrow question and a handful of ATT&CK techniques, in attack order, make a useful exercise.
- A lab is the safest place. Production testing needs a stop signal, a rollback plan and notice to the teams involved.

### Key terms

- **Purple team**: red and blue teams working together on detection improvement.
- **Red team / blue team**: the attacker role and the defender role.
- **Emulator**: the person running the attacker techniques.
- **Scope**: the agreed systems, techniques and times.
- **Authorisation**: written permission to test.

## Lesson 2: Emulation plans from threat intelligence

Northgate has a question and a list of four techniques, but where did the list come from? If the team picks techniques at random, the exercise will tell them about attacks that may never come. A better method is to copy what the attackers likely to target Northgate actually do. That is **adversary emulation**. This lesson shows how to move from a threat report to an ordered, testable plan, and how to write down what you expect to see before you run anything.

### Emulation versus random testing

Adversary emulation reproduces the observed behaviour of a real threat actor, using techniques taken from intelligence reports, rather than a random collection of attacks. The difference matters for time. A defender can test hundreds of techniques, but only a few dozen are used by the groups that go after companies like yours. Starting from intelligence points the exercise at the gaps that are most likely to be exploited. It also makes the results easier to explain to managers: "this is what the groups that attack companies like ours do, and this is how much of it we see" is a stronger message than "we tried some techniques".

### Choosing who to emulate

Start by asking who is likely to target you. Your sector, your technology and recent reporting answer this (modules 38 and 39 teach how to read it). For Northgate, a logistics firm that runs Windows servers and a VPN, the answer is financially motivated ransomware operators. ATT&CK lists named groups, and for each one the techniques it has been seen to use, and vendor and government reports add detail on how those techniques are carried out.

You do not need the exact group to be right. What you need is a plausible chain of behaviour for the kind of attacker you face. Many ransomware operations share a familiar pattern: they get a foothold on a workstation, look around the domain, obtain credentials, move to servers and then prepare to encrypt data.

### From report to technique list

Reading a report, you extract **behaviours**, not just tool names. A tool name goes out of date, but the behaviour behind it is stable. "The attackers used a utility to list the members of the Domain Admins group" becomes the behaviour "enumerate privileged domain accounts", and that maps to ATT&CK technique T1087.002, Account Discovery: Domain Account.

Do this for every step in the report, then put the techniques in order to form an **attack chain**: the ordered steps of an intrusion. Include the **procedures**, which are the specific ways each technique is carried out. A procedure matters because detections often depend on the exact command or tool. A rule that catches one way of listing domain admins may not catch another, so you need to say which way the plan tests.

### Using public plans

You do not have to start from nothing. MITRE's Center for Threat-Informed Defense publishes adversary emulation plans for named groups in an open library, and MITRE Caldera is a free platform that can automate emulation. The open-source Atomic Red Team library provides small tests for individual techniques (lesson 3 uses it). Treat all of these as starting points and adapt them to your environment, because a plan written for a different network may use tools or paths that do not exist in yours.

### Safe substitutes

An emulation plan tests whether you detect the behaviour, not whether you can survive a real attack. So **substitute safe actions for harmful ones**. You do not need real ransomware to test whether you notice a ransomware operator. You test the earlier steps in the chain, where detection is most valuable, and for the final step you use a harmless script that touches only a folder of test files. Never use real malware or live attack tools in an exercise. If a step cannot be performed safely, leave it out and note why.

### Writing the answer key

For each step, write down the **expected telemetry**: which log or sensor should show it, and which detection, if any, should fire. This is the answer key that you compare with reality later. Without it, every result becomes an argument. With it, a result is simply "expected X, saw Y".

Here is an excerpt from Northgate's plan:

```text
Step  Technique                                      Test action (lab only)              Expected telemetry / detection
1     T1087.002 Account Discovery: Domain Account    List domain admins with net group   Sysmon 1 / 4688 command line; rule DET-0087
2     T1003.001 OS Credential Dumping: LSASS Memory  Run the approved atomic test        Sysmon 10 (process access); EDR alert
3     T1021.002 Remote Services: SMB/Windows Admin Shares  Admin share connection to FS-LAB01  Security 5140 / 4624 type 3; rule DET-0112
4     T1053.005 Scheduled Task/Job: Scheduled Task   Create task on FS-LAB01             Security 4698; rule DET-0142
```

Step 2 deserves an explanation because it is the most serious technique here. LSASS is the Windows process that holds users' credentials in memory. Credential dumping means reading that memory to steal them. Defenders cannot see the memory itself, but they can see another process asking to open `lsass.exe`, which Sysmon records as event 10 (process access). The test action is therefore an approved, lab-only atomic test, and the expected evidence is that event and an alert from the endpoint tool. The learner's job in an emulation is to detect and analyse this, not to build tooling for it.

Event 4688 is the Windows Security log's "a new process has been created", Sysmon event 1 records the same with more detail, 5140 records access to a network share, 4624 type 3 is a network logon, and 4698 records the creation of a scheduled task.

### Check the data exists

Before the exercise, check each technique against the data you actually collect. If Sysmon is not installed on the lab host, no Sysmon-based rule can fire, and the exercise would measure missing logs instead of detection. Add the sensor first (module 19 covers it), so that a miss means what you think it means. Keep the plan under version control next to your detection rules (module 37), so you can see how it changes over time. A plan that lives in a shared drive as a document tends to drift away from the rules it was meant to test, while one kept beside them can be updated whenever a rule changes.

### In practice

- Write each step as: technique ID, behaviour in plain words, the exact lab action, and expected telemetry. If you cannot fill one box, the step is not ready.
- Keep the order realistic. Credential theft before discovery would be an odd chain, and a plan that looks wrong teaches the wrong lesson.
- Ask the defenders to read the plan's expected detections before the exercise, but not the order of the tests if you want some surprise.

### Common mistakes

- Copying a plan for a group that has no reason to target your organisation.
- Listing tool names instead of behaviours.
- Using real malware, or live attack tools against systems outside scope.
- Not writing down what should be detected, so every result becomes an argument afterwards.

### Key ideas

- Adversary emulation reproduces a real actor's behaviour, chosen because that actor is likely to target you.
- Extract behaviours from reports, map each to an ATT&CK technique and put them in attack-chain order.
- Include procedures, because a detection may depend on the exact command.
- Substitute safe actions for harmful ones and never use real malware.
- Write the expected telemetry and detection for every step before the exercise, and confirm the log source exists.

### Key terms

- **Adversary emulation**: reproducing a real actor's techniques to test defences.
- **Procedure**: the specific way a technique is carried out.
- **Attack chain**: the ordered steps of an intrusion.
- **Expected telemetry**: the evidence a step should leave.
- **LSASS**: the Windows process that holds sign-in credentials in memory.

## Lesson 3: Running atomic tests in a lab you own

The plan is written, and now someone has to perform step 4, creating a scheduled task on the file server, without breaking anything. Doing it by hand is slow and easy to get wrong. This lesson introduces atomic tests, small labelled actions that each produce the evidence of one technique, and shows how to run one safely, in order: prepare the lab, read the test, run it while noting the time, let the defenders search, and clean up.

### What an atomic test is

An **atomic test** does one thing, such as creating a scheduled task, and is mapped to a single ATT&CK technique. **Atomic Red Team** is a widely used open library of these tests, with several tests for most techniques. Each test says what it does, what it needs, the commands it runs and how to undo it. You can run them by hand or with a PowerShell module called Invoke-AtomicRedTeam, which this lesson uses.

Atomic tests are deliberately small. That is what makes them good for detection work: when one test creates one scheduled task, you know exactly which log lines belong to it, and you can match your evidence to a single action.

### Prepare the lab

Run atomic tests only in an **isolated lab you own**. A suitable lab is a set of virtual machines on a network segment that has no route to production, with the same logging and security tools as production, so that the results apply to the real network. Having the same tools is important: if the lab has no endpoint protection or lacks the audit settings production has, a "detected" result in the lab proves little.

Take a **snapshot** of every virtual machine before you begin. A snapshot is a saved state you can return to. Tests can leave behind accounts, tasks, files and registry entries, and a snapshot is the guaranteed way to remove them. Tell the defenders the machines you will touch.

### Read before you run

Never run a test you have not read. The details option shows exactly what the test will do, its requirements and its cleanup commands. Skip any test that is destructive, that deletes data outside the lab, or that reaches outside it. If a test needs a tool to be downloaded, ask whether that is acceptable in your lab, and where the download comes from. Atomic tests also have input arguments with default values, such as file paths and names. Read those too, because a default path that makes sense on a generic machine may collide with something real in your lab.

### The run

For Northgate's step 4, the sequence on the lab file server looks like this:

```powershell
# On the lab VM, after taking a snapshot
Import-Module "C:\AtomicRedTeam\invoke-atomicredteam\Invoke-AtomicRedTeam.psd1" -Force
Invoke-AtomicTest T1053.005 -ShowDetails
Invoke-AtomicTest T1053.005 -CheckPrereqs
Get-Date -Format o          # note the start time
Invoke-AtomicTest T1053.005 -TestNumbers 1
# defenders now search for the activity
Invoke-AtomicTest T1053.005 -TestNumbers 1 -Cleanup
```

Reading it line by line: `Import-Module` loads the module into the PowerShell session. The path shown is the one Red Canary's documentation uses for a default installation, so use the folder where you installed it. `-Force` reloads the module if it is already loaded. `-ShowDetails` prints what each test for the technique does, so you can pick one and read it. `-CheckPrereqs` checks whether the machine has what test needs, such as a required file or setting, without running anything. `Get-Date -Format o` prints the current time in a standard format, which you copy into your notes. `-TestNumbers 1` runs only the first test for the technique, rather than all of them. Finally, `-Cleanup` runs the test's undo commands.

Notice the order. The time is noted before the test runs, and the defenders are told, so they can match what they see to what you did.

### What the defenders do

While the emulator waits, the defenders search for the activity. Scheduled tasks are created with a program called `schtasks.exe`, so a Splunk search on Sysmon process-creation events (event code 1) is a natural place to start:

```text
index=sysmon EventCode=1 host=FS-LAB01 earliest=-15m
| search Image="*\\schtasks.exe"
| table _time, User, CommandLine
```

This looks in the Sysmon data for the last 15 minutes on FS-LAB01, keeps events where the program that started was `schtasks.exe`, and shows the time, the user and the full command line. If the search returns the test's command, the telemetry exists. Whether an alert also fired is a separate question that the defenders check in their alert queue.

### When security tools react

Some tests set off endpoint protection, which may block or quarantine them. That is a useful result: record it. If you need the test to continue so you can see what else is logged, create a documented, temporary exclusion in the lab only, and remove it afterwards. Never weaken protection on production machines for an exercise. Make a note of every exclusion in the exercise record at the moment you add it, so that the removal is on a checklist and not left to memory.

### Clean up and revert

After each test run its cleanup, and after the exercise revert the virtual machines to their snapshots, or delete them. Then check that no test accounts, scheduled tasks or files remain. A lab VM that was not cleaned will give misleading results the next time it is used. The cleanest approach is to revert, not to rely on the cleanup commands alone, because a cleanup command removes only what its author remembered to remove. Reverting the snapshot also removes any side effects nobody noticed, such as a changed setting or a log cleared by the test.

### In practice

- Run one test at a time and say the time aloud or type it in the exercise channel before and after the run.
- Keep a copy of the exact command you ran, so the result can be reproduced and retested after a fix.
- Never use these tests, or the techniques behind them, against a system you do not own or have permission to test. The tests are real techniques, and running them elsewhere may be a crime.

### Common mistakes

- Running a test without reading it first.
- Using a lab with different logging from production, so the results do not apply.
- Forgetting the time of each action, which makes matching evidence slow.
- Leaving test artefacts behind or reusing a lab VM that is not clean.

### Key ideas

- An atomic test is a small, scripted action for one ATT&CK technique. Atomic Red Team is an open library of them.
- Run tests only in an isolated lab you own, with production-like logging, after taking snapshots.
- Read each test first, run one at a time and record the exact time.
- The defenders search for the evidence while you note whether an alert also fired.
- Clean up each test and revert the lab afterwards.

### Key terms

- **Atomic test**: a small scripted action for one technique.
- **Snapshot**: a saved state of a virtual machine you can return to.
- **Prerequisites**: what a test needs before it can run.
- **Cleanup**: removing what the test created.
- **Isolated lab**: virtual machines on a network with no route to production.

## Lesson 4: Recording results: detected, logged or missed

The four tests are finished and the defenders are tired. Everyone has an opinion on how it went, and the opinions do not agree. One analyst says "we caught most of it". Another says "I didn't see the task". Without a shared way to record results, the exercise turns into a debate. This lesson gives you a simple scale for every step, the facts to write down, and a way of reading the results so they lead to the right fix.

### Three honest outcomes

For each technique you run, there are three outcomes, and each points to a different fix.

**Detected** means an alert fired and the right people saw it. Record which rule fired, how long after the action it appeared, and whether the alert was clear enough to act on.

**Logged** means the activity is visible in the logs, but no alert fired. The evidence exists, so the fix is to write or tune a detection. The data is already there, which makes this the cheapest kind of gap to close.

**Missed** means nothing useful was recorded. The log source is absent, disabled or not collected, so the first fix is logging, not a rule. A rule cannot be written for events that were never recorded.

The distinction between logged and missed is the most valuable part of the scale. It tells you whether to ask the detection engineer or the systems administrator for the fix.

Some teams add **blocked**, meaning a preventive control stopped the action, and **partial**, meaning only some variants were seen. Blocked is a good outcome, but still note whether the attempt was also logged and alerted. A control that blocks silently leaves defenders unaware that someone is trying.

### What to record for each step

A result with no detail cannot be acted on, so record the same fields for every step: the technique ID, the exact action and the time you ran it, the expected telemetry, the actual result, the alert name and the time it fired, and a short note. From the times you can work out **time to detect**, the gap between the action and the alert. This matters because an alert that fires 40 seconds after an action is very different from one that fires three hours later, even though both are "detected".

### Judging quality, not only existence

An alert can exist and still be poor. If it shows only "suspicious activity" with no user, no host and no command line, the analyst must dig through logs to find out what happened. When you mark something as detected, look at the alert itself and note what is missing. A detection that technically fires but cannot be acted on needs improvement, and your note should say what to add. For example, if the 40-second LSASS alert did not name the host's owner, the analyst has to look the owner up before deciding whether to isolate the machine. That lookup costs minutes in a real incident, so it belongs in the notes as a concrete improvement.

### Northgate's results

Here is how the results for the four steps looked:

```text
Step  Technique   Result    Alert / evidence                      TTD     Next action
1     T1087.002   Logged    4688 present, no rule                  n/a     New detection DET-0087
2     T1003.001   Detected  EDR alert "LSASS access", 40 s         40 s    Add host owner to alert
3     T1021.002   Logged    5140 present on FS-LAB01 only          n/a     Enable 5140 on all servers
4     T1053.005   Missed    4698 not enabled on workstations       n/a     Logging change request
```

Read each line. Step 1 is logged: process creation events were recorded, but no rule looked for the command. Step 2 is detected, in 40 seconds, but the alert lacks the owner of the host, so a note asks for that. Step 3 is logged, and also shows a partial logging problem: the share access event exists on one server only. Step 4 is missed because the audit setting that creates event 4698 is not enabled on workstations, so there was nothing to detect.

A summary in simple counts is enough: one detected, two logged and one missed out of four. Keep the table with the exercise record.

### Watching for false results

Take care at the edges of the scale. Do not call a result "detected" because a tool blocked the action, if nobody was alerted. Do not call it "missed" before checking the logs, because the evidence may exist and the defenders may simply have searched the wrong place. Settle disagreements by looking at the data together, which is the point of a purple team. If the emulator says the task was created at 11:02 and the defenders can show a log line at 11:02, the result is at least logged, whatever anyone remembers. The times you noted during the run are what make this kind of settlement quick and friendly.

### Report without blame

Present results as findings about the system, not about people. A missed technique means the environment lacks something, such as an audit setting or a rule. If defenders fear being blamed, they will hide misses, and the exercise will lose its value. The facilitator can help by opening the debrief with the point that every miss found in the lab is a miss that did not happen to a real incident, and by thanking people for reporting gaps honestly. For the same reason, avoid treating a high detection rate as the goal. A team that is scored on its pass rate will choose easy tests.

### In practice

- Have the facilitator fill in the table live, during the exercise, instead of reconstructing it afterwards from memory.
- Take a screenshot or copy of the alert and the log line for each result, so the evidence can be checked later.
- For every **missed** item, file a **logging request**, and for every **logged** item, file a **detection ticket**. Lesson 5 shows how these become a backlog.

### Common mistakes

- Calling a result "detected" because the tool blocked it but nobody was alerted.
- Marking a result "missed" without checking whether the data was in the logs.
- Not recording times, so detection speed cannot be measured.
- Presenting a pass rate as the goal, which tempts people to hide misses.

### Key ideas

- Each step ends as detected (alert fired), logged (evidence but no alert) or missed (no useful evidence).
- Logged gaps need a detection. Missed gaps need logging first.
- Record the technique, action, time, expected and actual results, alert, and time to detect.
- Judge the quality of an alert, not just whether it exists.
- Report findings about the system, without blame.

### Key terms

- **Detected / logged / missed**: alert fired / evidence exists but no alert / no evidence.
- **Time to detect**: the time from the action to the alert.
- **Finding**: a gap or weakness recorded for action.
- **Telemetry**: the data a system or sensor produces.

## Lesson 5: Turning gaps into a detection backlog

The results table is only paper until someone acts on it. Many exercises end with a good report and no change, and six months later the same gaps are still there. This lesson shows how to turn each finding into a ticket with an owner and a date, how to decide what to fix first, and how to retest so that you know a fix really worked.

### From findings to tickets

Every logged or missed result becomes a ticket, and the type of ticket follows from the result. A **logged** result becomes a **detection task**: the data exists, so someone writes a rule. A **missed** result becomes a **logging task** first, because the data does not exist, and a detection task follows once it arrives. A detected result may still produce a small ticket if the alert needs improvement.

Add each ticket to your **detection backlog**, the prioritised list of detections to build (module 37 covers how to manage it). Put in the technique, the source, the evidence from the exercise and a priority, so that whoever picks it up does not need to ask what it was about.

### Deciding what to fix first

You will find more gaps than you can fix at once, so prioritise by risk. Ask three questions of each gap. How likely is this technique for the actors in your emulation plan? How severe would the damage be if it went unseen? How easy is the fix? A gap that is likely, severe and cheap to fix goes first. Enabling one audit setting on all workstations, like the one that produces event 4698, costs little and opens up many detections, so it is an obvious early win. If a single audit policy would turn three missed results into three logged ones, that one ticket does more for your coverage than writing three new rules for data that does not exist yet.

Be wary of one trap: fixing only the easy gaps for ever and never reaching the difficult but high-risk ones. Review the list now and then and check that the high-risk items are moving.

### Not every gap needs a detection

Sometimes a different response fits better. A **preventive control** may stop the technique outright. For example, an attack surface reduction rule (module 14) can block a behaviour, which is stronger than alerting on it. Sometimes the risk is small enough that the owner decides to accept it. That is a legitimate outcome, provided it is a recorded decision by the person responsible, called **risk acceptance**, with a review date. An unrecorded decision to ignore a gap is just forgetting. Risk acceptance is about being honest on paper: someone with authority has seen the gap, understood it and signed it off.

### Owners and dates

A ticket with no owner and no date will not be done. Give each ticket one owner, the team that can make the change, and a due date. If a finding needs two teams, such as a Group Policy change followed by a rule, split it into two tickets so each team has its own.

Here is a ticket for Northgate's missed step:

```text
ID: DET-0142  Source: purple team PT-2026-04, step 4
Technique: T1053.005 Scheduled Task
Result: Missed (Security 4698 not enabled on workstations)
Fix 1: Group Policy change to audit Other Object Access Events (logging request LR-311)
Fix 2: Enable rule DET-0142 for workstations once data arrives
Retest: rerun atomic test T1053.005 test 1 in the lab; expect Detected
Owner: endpoint team (fix 1), detection engineering (fix 2)  Due: 2027-01-31
```

Fix 1 explains why the step was missed: the Windows audit setting called "Audit Other Object Access Events" has to be turned on for the system to record scheduled task creation as event 4698. Fix 2 comes after, because the rule can only work once the events exist. The retest line says how closure will be proved.

### Retest to close the loop

A fix is not finished until it has been proved. After the change, run the same atomic test again, with the same test number, and confirm the result moved from missed or logged to detected. Only then close the ticket. This is what turns an exercise into a measured improvement. A fix that nobody retests may have been applied to the wrong group of machines, or have a typo in the rule. Retesting also protects you later: the same test can be kept as a regression check, so that if someone changes the Group Policy or edits the rule, you find out when the test starts failing instead of during an attack.

### Report and repeat

Write a short report (module 82 covers report writing) with the goal, what was tested, the results table, the top fixes and the dates. Keep it to a page or two, because its readers are the sponsor and the teams who own the fixes. Lead with the answer to the question the exercise asked, so the sponsor learns in the first sentence whether Northgate would have noticed the intrusion.

Update your **coverage map**, a view of which ATT&CK techniques you can detect and how well, with the outcome of each test. MITRE's free ATT&CK Navigator is one tool for colouring techniques on a matrix. Then plan the next exercise from what you learned, and repeat on a schedule. Attackers change, the network changes and rules break, so one exercise is a snapshot rather than a guarantee.

### In practice

- Review open exercise tickets at a regular meeting and report how many were closed and retested.
- Link each ticket to the exercise ID, so that later you can show which improvements came from which exercise.
- Add the retest to the lab's routine, so that it is repeated whenever a rule is changed, not only after the exercise.

### Common mistakes

- Producing a report and no tickets.
- Closing a ticket without rerunning the test.
- Writing detections for a technique before checking the data exists.
- Fixing the easy gaps for ever and never the high-risk ones.

### Key ideas

- Logged results become detection tasks. Missed results become logging tasks first.
- Prioritise by likelihood, severity and ease of fix.
- Prevention or recorded risk acceptance can be better answers than a new alert.
- Every ticket needs an owner and a date.
- Retest with the same atomic test to prove each fix, then update the coverage map and plan the next exercise.

### Key terms

- **Detection backlog**: the prioritised list of detections to build.
- **Retest**: running the same test again to confirm a fix.
- **Risk acceptance**: a recorded decision, by the owner, not to fix a gap.
- **Coverage map**: a view of which techniques you can detect and how well.
