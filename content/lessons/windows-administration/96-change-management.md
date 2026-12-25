# Module 96: Change Management

Most outages are caused by something somebody changed. Change management is the habit of making changes on purpose, with a record, a review, a plan and a way back. It does not exist to slow people down. It exists so that a patch, an upgrade or a new firewall rule does not become next Monday's incident. This module teaches you to write a clear change request, assess risk and impact, win approval from a change board, schedule a maintenance window, write a rollback plan with a go/no-go point, and handle emergency changes and zero-day patching when there is no time for the normal process. One change runs through the whole module: upgrading the file server HQ-FS01, which holds the shared folders of 400 staff, to Windows Server 2025 on a Saturday night.

## Lesson 1: Change requests

Picture the IT director asking you to upgrade HQ-FS01 on Saturday. You could simply do it. Many outages start exactly that way: one capable person, a good idea, no one else aware. If the upgrade fails at midnight, nobody knows what was done, who to call or how to return to the old state. A **change request** is the written proposal that prevents this. By the end of this lesson you will be able to say what counts as a change, name the three common types, and write a request that a colleague could carry out without asking you a single question.

### What counts as a change

A **change** is any addition, modification or removal that could affect a service. The word covers more than people expect. Installing a patch, editing a Group Policy Object, adding a firewall rule, renewing a certificate and upgrading a server are all changes. Even a small one belongs on the list if it can affect users, because the test is the effect and not the effort. A firewall rule takes thirty seconds to add and can cut off an entire department.

The reason to record changes is that outages usually follow them. In the previous module you saw that the first question in an incident is "what changed recently?". A change record is the document that answers it. Without one, an investigator has to reconstruct the history from event logs and memory while users wait.

### Three types of change

Changes are usually sorted into three types so that each gets the right amount of attention.

A **standard change** is low-risk, well understood and repeatable, so it is approved once in advance and then carried out whenever needed. Creating a user account is the usual example: the steps never vary and the risk is tiny. A **normal change** is anything else that is planned, and it goes through assessment and approval. Upgrading HQ-FS01 is a normal change. An **emergency change** is needed urgently to fix a serious problem or prevent serious harm, and it follows a shortened route, which the last lesson of this module covers.

Sorting matters because the process has a cost. If every account creation needed a board meeting, people would stop following the process. If a server upgrade were treated as routine, nobody would review it.

### What a good request says

A request answers a fixed set of questions: what will change, why, who is affected, when, how it will be done, how it will be tested, and how it will be undone. The last one is the one most often left out, and its absence is a warning sign. If you cannot explain how to undo a change, you do not yet understand it well enough to make it.

Each request also gets a unique **identifier**, such as CHG-2085, issued by the ticketing system. The identifier is what lets an engineer search an event log, an email thread or a postmortem months later and find the same change. The request names the **configuration items** involved, meaning the tracked components such as the server HQ-FS01, so that a search for the server finds every change ever made to it.

Over its life the record also grows to show who requested the change, who approved it, who carried it out and what actually happened, including anything that differed from the plan. That history is as valuable as the plan.

### Where the request fits in the life of a change

A request is the first step of a short life cycle, and knowing the whole sequence tells you why the request has to be complete. First the change is requested and recorded. Next it is assessed for risk and impact, which the next lesson covers. Then it is approved, scheduled and carried out. Finally it is reviewed: did it work, did it match the plan, and what should change next time? Every later step reads the request. The assessor uses it to judge risk, the approver to decide, the engineer to do the work and the reviewer to compare plan with result. A vague request therefore damages every step after it, and a clear one makes each of them faster.

### Writing the steps exposes the gaps

Writing the plan down is a test of your own understanding. When you try to list the steps for the upgrade, you may notice that you do not know how long the in-place upgrade takes, or whether the backup software supports the new version. Finding that out on paper costs a few minutes. Finding it out at midnight costs the weekend. A useful rule: if you cannot explain the steps clearly enough for a colleague to follow them, you are not ready to run them.

### In practice

A concise change request for the upgrade:

```text
Change ID:    CHG-2085
Title:        Upgrade HQ-FS01 to Windows Server 2025
Requested by: Priya Raman, IT Director
Reason:       Current OS is ageing; newer SMB and security features needed.
Systems:      HQ-FS01 (file server, 400 users)
Planned:      Saturday 22:00-02:00
Steps:        1 Back up and snapshot  2 Run in-place upgrade  3 Install patches  4 Verify shares and permissions
Testing:      Open shares from 3 client PCs; check event logs; run a backup job
Backout:      Restore the snapshot or backup if verification fails by 00:30
```

- Read it as a stranger would. The reason says why the work is worth doing, the testing line says how success is judged, and the backout line says when to give up.
- Link related items: the ticket that asked for the upgrade, and any change that must happen first, such as updating the backup agent.
- Raise the request before the work, early enough to be reviewed, and not afterwards to record what already happened.

### Common mistakes

- Writing "upgrade server" with no detail about steps, timing or testing.
- Leaving out the people and services that will be affected.
- Raising the request after the work is done, to record it rather than to review it.
- Forgetting the backout plan because "it will work".

### Key ideas

- A change is anything that could affect a service, however small the work.
- Standard changes are pre-approved and repeatable, normal changes need review, and emergency changes follow a faster route.
- A request says what, why, who, when, how, how it is tested and how it is undone, and carries a unique identifier and the configuration items involved.
- The record shows who requested, approved and carried out the change, and what really happened.
- Writing the plan down exposes gaps while they are still cheap to fix.

### Key terms

- **Change request**: a formal proposal to make a change.
- **Standard change**: a low-risk, pre-approved, repeatable change.
- **Normal change**: a change that needs assessment and approval.
- **Emergency change**: an urgent change made to fix or prevent serious harm.
- **Configuration item**: a component, such as a server, that is tracked and managed.

## Lesson 2: Risk and impact

The change request for HQ-FS01 is written. Before anyone approves it, the question is how careful the organisation needs to be. Creating an account and upgrading the server that holds everyone's files are both "changes", but they do not deserve the same scrutiny. **Risk** and **impact** are the tools that decide how much testing, review and preparation a change needs. This lesson shows you how to assess both, how to reduce them, and how to explain them to people who are not engineers.

### Impact, likelihood and risk

**Impact** is how bad the effect is if the change goes wrong. It depends on how many users are affected, how critical the service is and how long the problem lasts. **Likelihood** is how probable it is that something does go wrong. **Risk** is the two combined: a very bad outcome that is almost certain to be avoided can be lower risk than a modest outcome that happens often.

A simple matrix helps. Score likelihood and impact each as low, medium or high, and read the result: high impact with high likelihood is a high-risk change that needs more testing, more approval and a tighter plan. Do not treat the matrix as a calculation. It is a way to make people say out loud what they believe, so that the assessment can be questioned.

### Finding what depends on the thing you change

Impact is easy to underestimate because you can see the system you are changing and not what relies on it. Ask what depends on it. A change to a domain controller touches logins, DNS and Group Policy. A change to a file server touches every user and every application that maps one of its shares, as well as scheduled jobs that write reports to it. The upgrade of HQ-FS01 therefore reaches far beyond the server.

You can discover dependencies instead of guessing. Ask the owners of business applications. Look at who is connected right now and which shares exist. Look at scheduled jobs that run on or against the server. The commands in the practice section do this on Windows.

Timing is part of impact. The same change has different consequences in a quiet week and on the day before payroll, at month-end, during a product launch or before a holiday. Look at the business calendar before you pick a date.

### Using evidence for likelihood

Likelihood should rest on evidence, not feeling. Ask what has gone wrong before. If a previous in-place upgrade on a similar server failed because of an old storage driver, that is the best predictor you have. Ask whether the change has been done before, whether it was rehearsed and whether the vendor documents known problems. A change you have never tried should not be marked "low likelihood" just because it seems simple. If you truly have no evidence, say that, and treat the uncertainty as a reason to rehearse before you decide. An honest "unknown, so we will test it on a clone first" is a better answer than a confident guess.

Be honest in the record. A change marked low risk to avoid review is a risk to the organisation, because the review exists to catch what you did not think of.

### Reducing the risk

Risk is not fixed; you can lower it. **Testing first** in a lab or on a clone shows problems before they reach users. A **pilot** applies the change to a small group first. **Smaller changes** limit the damage of any one failure: patching ten servers in two waves is safer than patching all of them at once. **Backups or snapshots** make failure recoverable. **People on hand**, including the specialists who could fix a problem, shorten any outage.

After you apply these measures, assess the change again. Rehearsing the upgrade on a cloned virtual machine may lower the likelihood from medium to low, which is worth stating in the request.

### Explaining it to the board

Describe impact in the terms the business uses. "Impact: high" means little to a finance manager. "If this fails and we must restore, shares will be unavailable for up to four hours" does. Plain statements like that let approvers decide whether the risk is acceptable and whether the timing is right. Give a figure where you have one, and say so when you are estimating, because a board that hears "about four hours, based on the rehearsal" trusts the number more than one that hears "a few hours". Also say what the business loses in that time, such as invoices that cannot be produced, since that is what the approvers are really weighing.

### In practice

Assess the file server upgrade:

- Impact: high. Every user depends on shared folders, and an outage stops work.
- Likelihood: medium. In-place upgrades usually succeed, but old drivers and third-party software can cause problems.
- Risk: high enough to need approval, testing and a rollback plan.
- Reduce it: rehearse the upgrade on a cloned VM, check that the backup restores, list the applications that use the server, and schedule the work outside business hours.

Check what depends on the server:

```powershell
Get-SmbSession | Group-Object ClientComputerName | Measure-Object
Get-SmbShare
Get-ScheduledTask | Where-Object State -ne 'Disabled' | Select-Object TaskName
```

`Get-SmbSession` lists the clients connected to this server right now, and grouping by `ClientComputerName` and counting shows how many different computers are using it. `Get-SmbShare` lists the shares the server offers, which are the paths people and applications map. The last line lists scheduled tasks that are not disabled, so you can look for ones that read from or write to the server.

### Common mistakes

- Judging risk by how easy the change feels to you rather than by its effect on others.
- Forgetting dependent systems and finding them during the outage.
- Treating every change as high risk, so people stop taking the process seriously.
- Not testing, then reporting "low likelihood" without evidence.

### Key ideas

- Risk combines how likely a failure is with how bad it would be.
- Impact depends on dependent systems and on timing, not only on the system you change.
- Base likelihood on evidence such as past failures, rehearsals and vendor notes.
- Testing first, pilots, smaller steps, backups and standby people all reduce risk.
- Record the assessment honestly and express impact in plain business terms.

### Key terms

- **Risk**: the combination of likelihood and impact of something going wrong.
- **Impact**: the size of the effect if a change fails.
- **Likelihood**: the chance that a problem occurs.
- **Pilot**: a trial of a change on a small group before wider rollout.
- **Dependency**: a system or service that relies on the thing being changed.

## Lesson 3: Approvals and the change board

The risk of the HQ-FS01 upgrade is high, so it should not go ahead on one engineer's judgement. **Approval** means someone other than the requester has looked at the change and agreed it is acceptable. The group that does this for significant changes is the **change board**. This lesson explains who sits on it, how decisions are made, how to prepare so the meeting is short, and why approval does not remove your own responsibility.

### Why a second pair of eyes

The person who plans a change is the person least able to see what is wrong with it. They know what they meant to do, so they read the plan as they intended it. Reviewers read what is written. They ask what happens if the upgrade overruns, whether the finance team knows, and whether the backup has been restored before. Many failed changes were failures of review, not of skill.

A related idea is **separation of duties**: the person who requests or implements a change should not be the only one who approves it. It protects both sides. It stops one person from making a risky change unobserved, and it protects that person from carrying the whole blame.

### Who is on the board

A **Change Advisory Board (CAB)** is a group of people from IT and from the business who review proposed changes, assess risk and give advice or approval. It should include people who understand the technical impact and people who speak for those affected, such as the owner of the business service. Smaller organisations may not have a standing board; one change manager or a regular review meeting does the same job.

Approval levels follow risk. Standard changes are pre-approved. Normal changes go to the board or a manager. High-risk changes may need senior or business approval as well. An **emergency CAB** is a small group that can be reached quickly to approve urgent changes, which the last lesson returns to.

### How decisions work

Boards run on a timetable. Many set a **cut-off**, such as submitting by Wednesday for the Thursday meeting, so members have time to read. A request that arrives an hour before the meeting is asking the board to approve without reviewing, and good boards refuse. If a change genuinely cannot wait for the next meeting, that is what the emergency route is for, and it has stricter rules of its own, so it is not a shortcut for badly planned work.

The board's decision is usually one of four. **Approved** means go ahead. **Approved with conditions** means go ahead provided something is done, for example "notify the finance team by Friday". **Rejected** means the change should not happen as proposed. **Deferred** means more information or a different date is needed. Each decision is **recorded** in the ticket with the name and the date. A verbal "go ahead" in a corridor protects nobody, least of all you.

### Preparing so the meeting is short

Arrive with what the board needs to decide. A one-paragraph summary that a manager can read in thirty seconds. The risk and impact assessment. The test results. The rollback plan and the point at which you decide to roll back. The name of who will be on call during the work. If you hand in the pieces that answer the obvious questions, the meeting takes minutes.

Expect the usual questions and have answers: What if it overruns? What do users do meanwhile? Who decides to roll back? Present risks as well as benefits. A request that lists only advantages makes reviewers suspicious and they will go looking.

### After approval

Approval is not the end of your duties. Note any conditions and make sure they are done. Check that the approval covers the plan you are about to run: if the plan changes materially after approval, for example a different date or a new step, return to the board. And remember that approval does not transfer responsibility. The board agreed that the plan is acceptable; you are still responsible for carrying it out as planned. If something unexpected happens during the work, you decide and act within the plan's limits and report back, rather than waiting for a board that is not in the room. And if the change is rejected or deferred, do not look for a way around the board. Ask what would make it acceptable, fix that, and bring it back.

### In practice

- For CHG-2085, send the board a half-page pack: summary, assessment, results of the rehearsal on a cloned VM, the rollback plan with its 00:30 decision point, and the names of the two engineers on call.
- Suppose the board approves "with conditions": notify the finance team by Friday and keep the old server's snapshot for three days. Add both to the ticket as tasks with dates, and tick them off.
- If, on Friday, you learn that the vendor's backup agent needs a driver update first, add that step and tell the board. Do not quietly run a different plan.

### Common mistakes

- Submitting at the last minute and pressing the board to approve without time to review.
- Presenting only the benefits and leaving out the risks.
- Treating approval as handing responsibility to the board. The implementer is still responsible for doing the work as planned.
- Changing the plan after approval without telling anyone.

### Key ideas

- A reviewer sees what the author cannot, which is why significant changes need approval.
- Separation of duties means no one person controls every step of a risky change.
- A board has IT and business members, a cut-off and four possible decisions, and approval levels follow risk.
- Decisions and conditions are recorded in the ticket.
- Prepare a short pack with risks included, and return to the board if the plan changes.

### Key terms

- **Change Advisory Board (CAB)**: a group that reviews and approves significant changes.
- **Emergency CAB**: a small group that approves urgent changes.
- **Approval**: recorded agreement that a change may proceed.
- **Separation of duties**: not letting one person control every step of a risky action.
- **Cut-off**: the deadline for submitting a request for a board meeting.

## Lesson 4: Maintenance windows

CHG-2085 is approved. The upgrade will make HQ-FS01 unavailable for hours, so the remaining question is when. A **maintenance window** is a period agreed in advance when planned work may disrupt service. Choosing it well and communicating it clearly keeps surprise to a minimum, and a good plan for the window itself means the time is spent on the change and not on finding the installer. This lesson covers choosing the time, writing a runbook, preparing in advance and closing the window properly.

### Choosing the time

Pick the window when the impact is lowest. Nights and weekends are the common choice, but check before assuming. A company with staff in several time zones has no quiet hour, and shift workers may be at their busiest on Saturday night. Check the business calendar too, so the window does not fall on month-end processing. Some systems have a **change freeze**, a period when changes are not allowed, such as during year-end close, and your window must respect it.

The window has a **start**, an **end** and a **hard stop**. The hard stop is the time by which the work must be finished or reversed. Plan the work to finish well before it, and leave time for verification and, if needed, rollback. A plan that uses every minute of the window has no margin for the one thing that always goes slowly.

### Communicating early and clearly

Users forgive planned downtime far more readily than surprise. Tell affected people what will be unavailable, when, for how long and who to contact. Send the first notice days ahead, a reminder shortly before, and a message when the work is complete. Write for the reader, not for the engineer: "The shared drives will be unavailable from 22:00 Saturday until 02:00 Sunday" says what they need.

Do not forget systems that talk to the server. A reporting application that reads from a share, or a backup job scheduled during the window, may fail in ways that nobody notices until Monday. The dependency checks from the risk lesson tell you whom to warn. Send the notice to the owners of those systems directly as well as to the general list, because people who run an application do not always read broadcast emails about the file server.

### The runbook

A **runbook** is a numbered set of steps with the expected result of each, the time it should take and the person responsible. It also holds the contact list and the points at which you communicate. It exists so that the work does not depend on what one person remembers at 01:00. Anyone on the team can pick it up, and a missed step is visible.

Write the steps so each one can be checked: "Run the upgrade; the server restarts and the sign-in screen appears within 45 minutes" is better than "upgrade". If a step does not produce what the runbook says, that is information, and it may be the first sign that a rollback is needed.

### Preparing before the window

Do everything you can beforehand, so the window is spent on the change itself. Take the backup and confirm it succeeded. Copy installers to the server. Check free disk space, since an in-place upgrade needs room. Confirm that you can sign in with the accounts you will use. Arrange for the people on call to be reachable. A window that begins with "where is the installer?" has already lost half an hour.

Put monitoring into **maintenance mode** so the planned downtime does not raise alarms or wake the on-call engineer, and remember to switch it back on afterwards. A server left in maintenance mode will fail silently later, because nobody will be alerted.

### Closing the window

When the work is done, verify service from the user's side before you close. Open shares from a client computer and check that an application can save a file. Then restore monitoring, send the completion notice and record what happened against the plan: the real start and end times, any deviations and the final result. That record feeds the next plan, because it tells you how long the upgrade really takes. Keep a note of anything that surprised you as well: a step that ran long, a warning you had not expected, a person who could not be reached. A short review the following week, with the people who were on the call, turns one night's experience into a better runbook for the next change.

### In practice

A timeline for the four-hour window, Saturday 22:00 to 02:00:

```text
21:30  Team joins call; confirm backup and snapshot succeeded
22:00  Notice sent; users signed off; monitoring in maintenance mode
22:15  Step 1: stop dependent services and take a final backup
22:45  Step 2: run the in-place upgrade
00:15  Step 3: patch and reboot
00:30  GO / NO-GO decision point
00:30  Step 4: verify shares, permissions, backups and event logs
01:30  Re-enable monitoring; send completion notice
02:00  Window closes
```

- The team joins half an hour early, so a failed backup is found before the window opens.
- The decision point at 00:30 leaves ninety minutes, enough to roll back or to verify.
- Monitoring comes back at 01:30 as a planned step, so it cannot be forgotten.

### Common mistakes

- Planning to use the whole window with no time left to roll back.
- Telling users only after they have found the system down.
- Skipping the preparation, then discovering a missing installer at 22:30.
- Forgetting to re-enable monitoring or to send the completion notice.

### Key ideas

- Choose a window of lowest impact, respecting time zones, shifts and freeze periods.
- Define a start, an end and a hard stop, and leave margin for verification and rollback.
- Communicate before, shortly before and after, in the reader's words.
- A runbook gives steps, expected results, owners and contacts, so the work does not rest on memory.
- Prepare in advance, use maintenance mode for monitoring, verify from the user's side and record what really happened.

### Key terms

- **Maintenance window**: an agreed time for planned, potentially disruptive work.
- **Runbook**: a step-by-step procedure with owners and expected results.
- **Change freeze**: a period in which changes are not allowed.
- **Hard stop**: the time by which work must be complete or reversed.
- **Maintenance mode**: a monitoring state that suppresses alerts during planned work.

## Lesson 5: Rollback plans

It is 00:30 on Saturday night. The upgrade of HQ-FS01 has finished, but the shares will not open from the test computer. Everyone is tired, and someone suggests one more try. This is the moment the rollback plan is for. A **rollback plan**, also called a backout plan, explains how to return to the previous working state if the change fails, and defines when to use it. A plan you have never tested is a hope. This lesson covers the methods of going back, the go/no-go point, the decision rules and the testing that makes a plan real.

### Why every change needs a way back

Every change needs a way back, or a clear statement that it cannot be reversed and why. A change that cannot be undone, such as deleting data or upgrading a database schema, carries higher risk and needs extra approval, because a mistake is permanent. The plan answers the question "what do we do if this does not work?" while everyone is calm, instead of during the failure when pressure is highest. It also forces an honest look at the change itself: if the only way back is a four-hour restore, the change is riskier than it looked, and the board should know that before it approves.

### Ways to go back

The method depends on the change. **Restoring from backup** returns data and system state to a saved point, at the cost of time, since the restore must complete. **Reverting a snapshot or checkpoint** is a saved state of a virtual machine, and returning to it is usually faster than a restore. **Uninstalling an update** reverses a patch. **Reapplying the old configuration** works for settings you saved before the change. **Failing over** to an unchanged system, such as a second server, avoids repairing the first at all.

Snapshots need a caution. They are convenient for short periods around a change, but they are not backups: they sit on the same storage as the machine, and a long-lived snapshot slows the virtual machine. Keep one for the agreed observation period, then remove it.

### The go/no-go point

A **go/no-go point** is the time and the conditions at which you decide to continue or to roll back. Choose it so that rollback still fits in the window. If rolling back takes ninety minutes and the window ends at 02:00, the point cannot be later than 00:30. A decision point set too late is the same as having no rollback at all, because you will be forced to continue.

Set **clear criteria** in advance and write them down: "If shares cannot be opened from a test client by 00:30, roll back." Criteria decided under pressure are usually worse, because tired people become optimistic and sunk effort makes stopping feel like waste. Name **who decides**. One person, usually the change owner or the incident lead, calls the rollback, so that the team does not debate it while the clock runs.

### Testing the rollback

Test the rollback before the window. Prove that the backup restores and that the checkpoint works. A backup that has never been restored may not be usable, and discovering that at 00:30 is the worst time. Restoring to a test location and opening a few files takes less time than the argument you will have without it.

Think about data written after the change. If users saved files on the upgraded server for an hour, rolling back to the snapshot discards them. Decide in advance how to handle that: block user access during the work, or note the time and plan to copy changes back.

### Rolling back cleanly

When the criteria are met, roll back completely and promptly. Half a rollback leaves a system in a mixed state that is harder to understand than either the old or the new one. After you restore, run the same verification checks you would have run after success, so you know the old state is working. Tell users, update the change record with the outcome and keep the failed state's logs for the investigation. A rolled-back change is not a failure of the process; it is the process working. The failure would be carrying on with a broken server. Plan the next attempt from what the logs show, and bring it back to the board as a new or revised change.

### In practice

Prepare and check the rollback before the window:

```powershell
# Take a Hyper-V checkpoint of the VM and confirm it exists
Checkpoint-VM -Name HQ-FS01 -SnapshotName "pre-CHG-2085"
Get-VMSnapshot -VMName HQ-FS01

# Confirm the latest backup completed
Get-WBSummary
```

`Checkpoint-VM` creates a checkpoint of the virtual machine named by `-Name`, and `-SnapshotName` gives it a label that links to the change. `Get-VMSnapshot` lists the checkpoints of a VM, so you can see that it exists. Microsoft's cmdlet names still say snapshot, because checkpoints were called snapshots before Windows Server 2012 R2. `Get-WBSummary` shows the history of Windows Server Backup on this computer, including details of the last successful backup. These commands apply when HQ-FS01 is a Hyper-V virtual machine and Windows Server Backup is the backup tool; run `Checkpoint-VM` and `Get-VMSnapshot` on the Hyper-V host.

Write the rollback steps as clearly as the forward steps:

1. Announce the decision to roll back.
2. Stop the services and shut down the VM.
3. Restore the checkpoint (`Restore-VMSnapshot`) or the backup.
4. Start the system and run the same verification checks.
5. Tell users and update the change record with the outcome.

### Common mistakes

- Having a rollback plan on paper that nobody has tried.
- Setting the go/no-go point too late to roll back in time.
- Rolling back half-way and leaving the system in a mixed state.
- Forgetting to remove old snapshots and slowing the server later.

### Key ideas

- Every change needs a way back, or an explicit statement that it is irreversible, with extra approval.
- Methods include restoring a backup, reverting a checkpoint, uninstalling an update, reapplying old settings and failing over.
- The go/no-go point must leave time for rollback to finish within the window.
- Decide the criteria and the decision maker in advance.
- Test the rollback, plan for data written after the change, and roll back completely.

### Key terms

- **Rollback (backout) plan**: the steps to return to the previous state.
- **Go/no-go point**: the moment when you decide to continue or reverse a change.
- **Checkpoint (snapshot)**: a saved state of a virtual machine.
- **Restore test**: proving that a backup can really be restored.
- **Failover**: switching to a standby system that was not changed.

## Lesson 6: Emergency changes and zero-day patching

On a Tuesday afternoon a security alert arrives: a flaw in a component that runs on your file servers is being exploited by attackers, and the vendor has released a fix only hours ago. The next board meeting is on Thursday. Waiting could mean a breach; patching now means a change made without the usual review. An **emergency change** keeps the discipline of change management but moves faster. This lesson shows how to decide, what to keep even when time is short, and how to respond to a zero-day.

### What makes a change an emergency

An **emergency change** responds to an incident that is causing serious harm, or to an immediate threat such as an actively exploited vulnerability. The word "urgent" is not enough. A change is an emergency when delay will cause harm that the normal route cannot avoid, not merely when someone is impatient. If every request is declared an emergency, the normal process is weakened and the emergency route loses its meaning.

A **zero-day** is a vulnerability that is being exploited, or is public, before a fix is generally available or applied. Defenders therefore often have a **mitigation** first: a measure that reduces risk without fully fixing the flaw, such as a registry setting, a firewall block or turning off the affected feature. The **patch** comes later. Often you will apply the mitigation immediately and the patch after testing.

### Emergency does not mean no process

Keep the essentials. Raise a record. Get approval from the emergency CAB or a named senior person, and say it in the record. Describe both risks: the risk of acting and the risk of not acting. Acting carries the risk of an untested change breaking a service. Not acting carries the risk of attackers using the flaw. Your security team and the vendor's guidance tell you how urgent it is, for example whether exploitation has been confirmed and whether your systems are exposed.

If the situation leaves no time to write the record first, act and document straight afterwards. Complete the record within a day, and review it afterwards. A change with no record at all is the thing change management exists to prevent.

### Weighing the two risks

The decision to go fast is a judgement between two dangers, and it helps to write both down. Suppose the exploited flaw is in a service that your servers expose only to the internal network. Then the danger of waiting until Thursday is smaller than for a server reachable from the internet, and a mitigation plus a normal-speed patch may be right. If the same flaw is in a server facing the internet and exploitation is confirmed, the danger of waiting is large and the emergency route is justified. The vendor's advisory, your security team and the facts about your own network decide which case you are in, and the record should say how you decided. Whoever approves the change should be able to read your reasoning in two minutes and either agree or ask a pointed question.

### Reducing risk while moving fast

Speed is not a reason to patch everything at once. Patch a **pilot group** first, a few systems of different kinds, and watch for problems. Patch **internet-facing and critical systems** before the rest, because they are the most exposed. Keep a rollback ready, and test the patch's effect on the main service before widening it. Roll out in waves, so that a faulty patch is found by ten servers and not by two hundred.

During the wave, watch for symptoms: event logs, service status and user reports. Decide in advance what would make you stop. For example, if two pilot servers fail to restart cleanly, pause the rollout and use the mitigation alone until the patch is understood. Fast work still needs a go/no-go point, even if it is a short one.

### Afterwards

When the pressure is over, close the loop. Remove temporary mitigations once the patch replaces them, and record that you did. A mitigation left in place with no owner becomes a mystery setting that someone breaks a year later. Then review the emergency. Ask why it was needed, and whether the normal patch cycle is too slow, whether the monitoring would have noticed, or whether a pilot group should always exist. Many emergencies point to a weakness in normal patching, monitoring or planning, and fixing that is how you have fewer emergencies.

### In practice

A zero-day affects a service on your servers. A fast but controlled response:

1. Confirm exposure: which servers run the affected component.

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
Get-WindowsFeature | Where-Object Installed
```

`Get-HotFix` lists the updates installed on the computer, and sorting by `InstalledOn` shows the most recent, so you can see whether a given update is present. `Get-WindowsFeature` lists server roles and features, and filtering on `Installed` shows which are present, which tells you whether the affected component is on the server at all.

2. Raise an emergency change with the risk of acting and of waiting.
3. Apply the vendor's mitigation first if no patch exists, to the most exposed systems.
4. Patch a pilot group, verify, then roll out in waves.
5. Verify, update the record, and remove the temporary mitigation if the patch replaces it.

Keep communication short: who is affected, what is being done and what users may notice. Afterwards, ask why the emergency was needed, and whether the normal patch cycle should change.

### Common mistakes

- Skipping the record because "it is urgent".
- Patching everything at once with no pilot or rollback.
- Leaving temporary mitigations in place forever, with no one remembering why.
- Treating every request as an emergency, which weakens the normal process.

### Key ideas

- An emergency change fixes or prevents serious harm that cannot wait for the normal route.
- A zero-day is exploited or public before a fix is applied, so a mitigation often comes before the patch.
- Keep a record and an approver, and weigh the risk of acting against the risk of waiting.
- Move fast but safely: pilot first, most exposed systems first, waves and a rollback.
- Remove temporary mitigations afterwards and review why the emergency happened.

### Key terms

- **Emergency change**: an urgent change made to fix or prevent serious harm.
- **Zero-day**: a vulnerability exploited or disclosed before a fix is available or applied.
- **Mitigation**: a measure that reduces risk without fully fixing the flaw.
- **Pilot group**: a small set of systems changed first to catch problems.
- **Patch**: an update that fixes a flaw.
