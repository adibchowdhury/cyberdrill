# Module 96: Change Management

Most outages are caused by something somebody changed. Change management is the habit of making changes on purpose, with a record, a review, a plan and a way back. It does not exist to slow people down. It exists so that a patch, an upgrade or a new firewall rule does not become next Monday's incident. This module teaches you to write a clear change request, assess risk and impact, win approval from a change board, schedule a maintenance window, write a rollback plan with a go/no-go point, and handle emergency changes and zero-day patching when there is no time for the normal process.

## Lesson 1: Change requests

A **change request** is the written proposal for a change. It lets other people understand what you will do and why before you do it.

### Key ideas
- A **change** is any addition, modification or removal that could affect a service. Installing a patch, changing a Group Policy, adding a firewall rule and upgrading a server are all changes.
- Changes fall into three common types. A **standard change** is low risk, pre-approved and repeatable, such as creating a user account. A **normal change** needs review and approval, such as a server upgrade. An **emergency change** is needed urgently to fix or prevent serious harm.
- A good request answers: **what** will change, **why**, **who** is affected, **when**, **how** it will be done, how it will be **tested**, and how it will be **undone**.
- Each change gets a unique **identifier**, such as CHG-2085, so it can be tracked in the ticketing system and referred to in logs, emails and postmortems.
- The request names the **configuration items** involved (for example the server HQ-FS01) so that anyone searching the record later can find it.
- A **change record** also shows who requested, who approved, who implemented and what actually happened.
- Writing the plan down often exposes gaps. If you cannot explain the steps, you are not ready to run them.

### In practice
- A concise change request:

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

- Check that the request has enough detail for a colleague to carry it out without asking you.
- Link related items, such as the ticket that asked for the change and any dependent changes.

### Common mistakes
- Writing "upgrade server" with no detail about steps, timing or testing.
- Leaving out the people and services that will be affected.
- Raising the request after the work is done, to record it rather than to review it.
- Forgetting the backout plan because "it will work".

### Key terms
- **Change request**: a formal proposal to make a change.
- **Standard change**: a low-risk, pre-approved, repeatable change.
- **Normal change**: a change that needs assessment and approval.
- **Configuration item**: a component, such as a server, that is tracked and managed.

## Lesson 2: Risk and impact

Not every change deserves the same scrutiny. **Risk** and **impact** tell you how careful to be, who must approve and how much testing is needed.

### Key ideas
- **Impact** is how bad the effect is if the change goes wrong: how many users, how critical the service and for how long. **Likelihood** is how probable it is that something goes wrong. **Risk** combines the two.
- A simple matrix scores likelihood and impact as low, medium or high. High impact and high likelihood means a high-risk change that needs more testing, more approval and a tighter plan.
- Consider **dependencies**. A change to a domain controller touches logins, DNS and Group Policy. A change to a file server touches every user and application that maps its shares.
- Think about **timing**. A change before payroll, month-end, a product launch or a holiday has higher impact than the same change in a quiet week.
- Reduce risk by **testing first** in a lab or on a pilot group, by making **smaller changes**, by taking **backups or snapshots**, and by having **people available** to fix problems.
- Ask what **has gone wrong before**. Past incidents and similar failed changes are the best evidence for likelihood.
- Record your assessment honestly. A change marked low risk to avoid review is a risk to the organisation.

### In practice
- Assess the file server upgrade:
  - Impact: high. Every user depends on shared folders; the outage would stop work.
  - Likelihood: medium. In-place upgrades usually succeed, but old drivers and third-party software can cause problems.
  - Risk: high enough to need approval, testing and a rollback plan.
- Reduce it: rehearse the upgrade on a cloned VM, check that the backup restores, list applications that use the server, and schedule the work outside business hours.
- Write the impact in plain terms for the board: "If this fails and we must restore, shares will be unavailable for up to four hours."
- Check what depends on the server:

```powershell
Get-SmbSession | Group-Object ClientComputerName | Measure-Object
Get-SmbShare
Get-ScheduledTask | Where-Object State -ne 'Disabled' | Select-Object TaskName
```

### Common mistakes
- Judging risk by how easy the change feels to you rather than by its effect on others.
- Forgetting dependent systems and finding them during the outage.
- Treating every change as high risk, so people stop taking the process seriously.
- Not testing, then reporting "low likelihood" without evidence.

### Key terms
- **Risk**: the combination of likelihood and impact of something going wrong.
- **Impact**: the size of the effect if a change fails.
- **Likelihood**: the chance that a problem occurs.
- **Pilot**: a trial of a change on a small group before wider rollout.

## Lesson 3: Approvals and the change board

Approval means someone other than the requester has looked at the change and agreed it is acceptable. The **change board** is the group that does this for significant changes.

### Key ideas
- A **Change Advisory Board (CAB)** is a group of people from IT and the business who review proposed changes, assess risk and give advice or approval. Smaller organisations may use one change manager or a regular review meeting.
- Approval levels match risk. Standard changes are pre-approved, normal changes go to the CAB or a manager, and high-risk changes may need senior or business approval.
- An **emergency CAB** is a small group that can approve urgent changes quickly.
- Approvers should include those who understand the technical impact and those who speak for the people affected, such as the owner of the business service.
- A request should arrive in time to be reviewed. Many organisations set a **cut-off** and a **meeting schedule**, such as submitting by Wednesday for the Thursday meeting.
- Possible decisions are **approved**, **approved with conditions**, **rejected** or **deferred** (more information or a different date needed).
- Approval is **recorded** in the ticket, with name and date. A verbal "go ahead" in a corridor does not protect anyone.
- **Separation of duties** means the person who requests or implements a change should not be the only one who approves it.

### In practice
- Prepare for the board so the discussion is short:
  - A one-paragraph summary a manager can read in thirty seconds.
  - The risk and impact assessment.
  - The test results.
  - The rollback plan and the go/no-go point.
  - Who will be on call during the window.
- Expect questions: "What if it overruns?", "What do users do meanwhile?", "Who decides to roll back?" Have answers ready.
- After approval, note any **conditions**, such as "notify the finance team by Friday", and make sure they are done.
- Check that the approval is for the version of the plan you will run. If the plan changes materially, return to the board.

### Common mistakes
- Submitting at the last minute and pressing the board to approve without time to review.
- Presenting only the benefits and leaving out the risks.
- Treating approval as handing responsibility to the board. The implementer is still responsible for doing the work as planned.
- Changing the plan after approval without telling anyone.

### Key terms
- **Change Advisory Board (CAB)**: a group that reviews and approves significant changes.
- **Emergency CAB**: a small group that approves urgent changes.
- **Approval**: recorded agreement that a change may proceed.
- **Separation of duties**: not letting one person control every step of a risky action.

## Lesson 4: Maintenance windows

A **maintenance window** is a period agreed in advance when planned work may disrupt service. Choosing it well and communicating it clearly keeps surprise to a minimum.

### Key ideas
- Choose a window when **impact is lowest**: nights, weekends or a quiet period, taking account of different time zones and shift workers. Check against the business calendar.
- The window needs a **start**, an **end** and a **hard stop** by which the work must be finished or rolled back. Plan the work to finish with time to spare, and leave time for verification and, if needed, rollback.
- **Communicate early and clearly.** Tell affected users what will be unavailable, when, for how long, and who to contact. Send a reminder shortly before, and a notice when the work is complete.
- Write a **runbook**: numbered steps with expected results, times and owners. Include who does what, the contact list and the communication points.
- Prepare before the window. Take backups, stage installers, pre-check disk space and confirm access, so the window is spent on the change itself.
- Put monitoring into **maintenance mode** so planned downtime does not trigger false alarms, and turn it back on afterwards.
- Some systems need a **freeze** period, when changes are not allowed, such as during year-end processing.

### In practice
- A timeline for a four-hour window, Saturday 22:00 to 02:00:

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

- Verify service from the user's side before closing. Open shares from a client and check that applications can save files.
- Record what happened against the plan: start and end times, any deviations and the final result.

### Common mistakes
- Planning to use the whole window with no time left to roll back.
- Telling users only after they have found the system down.
- Skipping the preparation, then discovering a missing installer at 22:30.
- Forgetting to re-enable monitoring or to send the completion notice.

### Key terms
- **Maintenance window**: an agreed time for planned, potentially disruptive work.
- **Runbook**: a step-by-step procedure with owners and expected results.
- **Change freeze**: a period in which changes are not allowed.
- **Hard stop**: the time by which work must be complete or reversed.

## Lesson 5: Rollback plans

A **rollback plan** (also called a backout plan) explains how to return to the previous working state if the change fails. A plan you have never tested is a hope.

### Key ideas
- Every change needs a way back, or a clear statement that it cannot be reversed and why. Irreversible changes carry higher risk and need extra approval.
- Rollback methods include **restoring from backup**, **reverting a snapshot or checkpoint**, **uninstalling an update**, **reapplying the old configuration**, or **failing over** to an unchanged system.
- Define a **go/no-go point**: the time and the conditions at which you decide to continue or to roll back. Choose it so that rollback still fits in the window. If rollback takes ninety minutes, the point must be at least ninety minutes before the end.
- Set **clear criteria** in advance: "If shares cannot be opened from a test client by 00:30, roll back." Criteria decided under pressure are usually worse.
- Name **who decides**. One person, usually the change owner or the incident lead, calls the roll back.
- **Test the rollback.** Prove that the backup restores and that the snapshot works. A backup that has never been restored may not be usable.
- Consider data written after the change. Rolling back a database or file server may lose new data, so plan how to handle it.
- Snapshots of virtual machines help in the short term, but they are not backups, and long-lived snapshots slow a VM.

### In practice
- Prepare and check the rollback before the window:

```powershell
# Take a Hyper-V checkpoint of the VM and confirm it exists
Checkpoint-VM -Name HQ-FS01 -SnapshotName "pre-CHG-2085"
Get-VMCheckpoint -VMName HQ-FS01

# Confirm the latest backup completed
Get-WBSummary
```

- Write the rollback steps as clearly as the forward steps:
  1. Announce the decision to roll back.
  2. Stop the services and shut down the VM.
  3. Restore the checkpoint (`Restore-VMCheckpoint`) or the backup.
  4. Start the system and run the same verification checks.
  5. Tell users and update the change record with the outcome.
- After the change, keep the snapshot only for as long as the agreed observation period, then remove it.

### Common mistakes
- Having a rollback plan on paper that nobody has tried.
- Setting the go/no-go point too late to roll back in time.
- Rolling back half-way and leaving the system in a mixed state.
- Forgetting to remove old snapshots and slowing the server later.

### Key terms
- **Rollback (backout) plan**: the steps to return to the previous state.
- **Go/no-go point**: the moment when you decide to continue or reverse a change.
- **Checkpoint (snapshot)**: a saved state of a virtual machine.
- **Restore test**: proving that a backup can really be restored.

## Lesson 6: Emergency changes and zero-day patching

Sometimes a change cannot wait for the next board meeting. An **emergency change** keeps the discipline of change management but moves faster. Zero-day patching is a common reason.

### Key ideas
- An **emergency change** responds to an incident that is causing serious harm, or to an immediate threat such as an actively exploited vulnerability.
- A **zero-day** vulnerability is one that is being exploited, or is public, before a fix is generally available or applied. Defenders may have a **mitigation** first (a registry setting, a firewall block, disabling a feature) and a **patch** later.
- Emergency does not mean no process. Keep a record, get approval from the **emergency CAB** or a named senior person, and describe the risk of acting and of not acting.
- Weigh **the risk of the vulnerability** against **the risk of an untested change**. Microsoft's security guidance and your security team indicate how urgent it is, and whether the flaw is being exploited.
- Reduce risk even when fast: patch a **pilot group** first, patch **internet-facing and critical systems** before the rest, keep a rollback, and watch for problems.
- Document **after the fact** what you did if the situation left no time to write it first. Complete the record within a day, and review it afterwards.
- Review emergency changes regularly. Many of them point to a weakness in normal patching, monitoring or planning.

### In practice
- A zero-day affecting a service on your servers. A fast but controlled response:
  1. Confirm exposure: which servers run the affected component.

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
Get-WindowsFeature | Where-Object Installed
```

  2. Raise an emergency change with the risk of acting and of waiting.
  3. Apply the vendor's mitigation first if no patch exists, to the most exposed systems.
  4. Patch a pilot group, verify, then roll out in waves.
  5. Verify, update the record, and remove the temporary mitigation if the patch replaces it.
- Keep communication short: who is affected, what is being done, what users may notice.
- Afterwards, ask why the emergency was needed, and whether the normal patch cycle should change.

### Common mistakes
- Skipping the record because "it is urgent".
- Patching everything at once with no pilot or rollback.
- Leaving temporary mitigations in place forever, with no one remembering why.
- Treating every request as an emergency, which weakens the normal process.

### Key terms
- **Emergency change**: an urgent change made to fix or prevent serious harm.
- **Zero-day**: a vulnerability exploited or disclosed before a fix is available or applied.
- **Mitigation**: a measure that reduces risk without fully fixing the flaw.
- **Pilot group**: a small set of systems changed first to catch problems.
