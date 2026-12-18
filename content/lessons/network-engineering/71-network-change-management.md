# Module 71: Network Change Management

Most network outages are caused by someone changing something, not by hardware failing on its own. Change management is the habit of making changes on purpose: written down, reviewed, scheduled, reversible and checked afterwards. This module follows one change from request to verification. Device names and addresses are invented examples from private ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Why change management matters

A network change is any action that can alter how traffic flows or who can reach what. A small, well-meant change at the wrong moment can take down a whole site.

### Key ideas
- **Changes cause outages.** A typo in an access list, a trunk that drops a VLAN, a routing change that sends traffic the wrong way: each is one command. Change management exists to catch these before they reach production.
- **A change process has a few repeating steps.** Request the change, assess its risk, get approval, schedule it, carry it out, verify it and record the result.
- **Not every change needs the same weight.** Many teams use three types: a **standard change** is low risk, repeatable and pre-approved (adding a user port to a known VLAN); a **normal change** goes through full review and approval; an **emergency change** fixes an outage that is happening now and is reviewed after the fact. The names come from ITIL, a widely used IT service management framework.
- **Risk is impact times likelihood.** A change to a single access port has a small impact. A change to a core switch has a large one. Decide how much process a change needs from how much could go wrong.
- **Records make troubleshooting faster.** When something breaks, the first question is "what changed?". A change log with dates and authors answers it in minutes.
- **Process is not the goal.** A process that is too slow makes people bypass it. Keep standard changes quick so effort goes to the risky ones.

### In practice
Users at a branch office lose access to the file server at 09:15. The troubleshooter checks the change log and finds that a VLAN pruning change was made on the branch uplink at 09:10. Checking the device confirms it:

```text
show interfaces trunk
show running-config interface GigabitEthernet1/0/48
```

The allowed VLAN list on the trunk no longer includes VLAN 20. Because the change was logged with its rollback, the engineer restores the previous list in one command instead of guessing.

### Common mistakes
- Treating "it is only a small change" as a reason to skip the record.
- Making changes directly from memory, with no written plan.
- Using the emergency process for changes that were merely late.
- Keeping no log, so nobody can say what changed before an outage.

### Key terms
- **Change**: any action that can affect network behaviour or availability.
- **Standard, normal and emergency change**: the three usual change types, from pre-approved to urgent.
- **Change log**: the dated record of changes, who made them and why.
- **Risk**: how likely a change is to cause harm, and how bad that harm would be.

## Lesson 2: Write a change request

A change request is the written plan for one change. A reviewer who has never seen the problem should be able to read it and decide whether it is safe.

### Key ideas
- **State what and why.** Say what will change, on which devices, and the reason: a ticket, a security fix, an upgrade or a new service.
- **List exactly what will be done.** Write the real steps, with the commands in order. Vague steps such as "update the config" cannot be reviewed.
- **State the impact.** Say which users and services will be affected, for how long, and whether traffic will drop or only reroute.
- **Assess the risk.** Say how likely it is to go wrong, what the worst case is and what makes it safer, such as redundant links or a tested procedure.
- **Name the people.** Record who requests it, who carries it out, who approves it and who to call if it fails.
- **Include the test and the rollback.** The request defines how success is checked and how to undo the change (see Lessons 4 and 5).
- **Get a peer review.** A second engineer reads the exact commands and the plan. Reviewers catch wrong interface names, missing steps and mistakes the author cannot see.
- **Use configuration prepared in advance.** Write the commands in a text file, check them in a lab or against the current configuration, and paste the reviewed text, not retyped commands.

### In practice
A short change request for adding a VLAN to a trunk:

```text
Change:    Add VLAN 30 (Guest Wi-Fi) to the uplink between SW-ACC-1 and CORE-1
Reason:    Ticket 4821, new guest wireless network
Devices:   SW-ACC-1 Gi1/0/48, CORE-1 Gi1/0/12
Impact:    None expected; no existing VLAN is changed
Risk:      Low. Uses "add", not a full replacement of the allowed list
Window:    Saturday 22:00 to 22:30
Verify:    VLAN 30 shown as allowed and forwarding on both ends
Rollback:  switchport trunk allowed vlan remove 30 on both ends
Approver:  Network lead
```

The keyword matters. On Cisco IOS, `switchport trunk allowed vlan 30` replaces the whole allowed list and can cut off every other VLAN. `switchport trunk allowed vlan add 30` adds one VLAN to the existing list. A peer reviewer exists to catch exactly this.

### Common mistakes
- Writing a goal ("improve the network") instead of a change.
- Leaving the commands out of the request.
- Skipping the review because the author is senior.
- Stating the impact only for the devices being changed, not for the services that depend on them.

### Key terms
- **Change request**: the written proposal for one change, with its plan and risk.
- **Peer review**: a second engineer checking the plan and commands before approval.
- **Impact**: who and what is affected while the change is made.
- **Approver**: the person or board who may authorise the change.

## Lesson 3: Maintenance windows and communication

A maintenance window is a period agreed in advance during which disruptive work is allowed. Choosing it and telling people about it are as much part of the change as the commands.

### Key ideas
- **Pick a time of low use.** Evenings, weekends or a quiet part of the business cycle usually cause the least harm. Check the calendar for month-end, sales events and other busy periods before choosing.
- **Make the window long enough for the rollback.** Plan the change, the verification and the rollback inside the window. If the rollback must start by 23:30 to finish in time, write that decision point into the plan.
- **Tell everyone affected in advance.** Users, the service desk, application owners, the security team and any provider whose service depends on the network all need to know what, when and what to expect.
- **Silence monitoring noise deliberately.** Put the devices into a maintenance mode in the monitoring system so alerts do not flood the team, and so a real fault during the window is still noticed.
- **Keep a communication channel open.** Use one chat channel or bridge during the change, with a person who posts progress. Say when the work starts, at each stage and when it ends.
- **Know the freeze periods.** Many organisations stop non-urgent changes at critical times, such as the end of a financial year. A change freeze is a rule, not a suggestion.
- **Back up before you start.** Save the current configurations before the window opens, so the starting state exists outside the devices.

### In practice
Before the window opens, save and record the state of the device:

```text
show running-config
show version
show ip interface brief
show ip route summary
copy running-config tftp://192.0.2.10/core-1-before.cfg
```

TFTP is shown only because it is simple; use SCP or SFTP where the device supports it, since TFTP sends everything unencrypted. Also copy the before output into the change record. The service desk receives a short notice: the start and end time, the sites and services affected, and who to contact if a service does not return by the end of the window.

### Common mistakes
- Choosing a window nobody was told about.
- Starting work without a saved copy of the configuration.
- Letting the window run on with no decision point to stop and roll back.
- Not telling the service desk, who then take calls about an outage they did not know was planned.

### Key terms
- **Maintenance window**: the agreed period in which disruptive work may happen.
- **Change freeze**: a period when only urgent changes are allowed.
- **Stakeholder**: anyone affected by, or responsible for, the services involved.
- **Maintenance mode**: a monitoring setting that suppresses alerts for chosen devices during planned work.

## Lesson 4: Rollback plans

A rollback plan is the written way back to the working state. A change without one is a bet.

### Key ideas
- **Write the rollback before the change.** If you cannot say how to undo a change, you are not ready to make it.
- **Decide the trigger in advance.** State the condition that means "roll back": for example, a check fails and cannot be fixed within 15 minutes. Deciding under pressure leads to bad choices.
- **Know the undo for every step.** Some changes reverse easily, such as removing a VLAN from a trunk. Others do not, such as an erased configuration or a firmware upgrade that also changes a data format. Mark irreversible steps clearly.
- **Keep the old configuration to hand.** Store the saved configuration somewhere you can reach even if the network is down, such as the local flash of the device or a laptop on the console.
- **Use platform features where they exist.** On Cisco IOS, `configure replace` can restore a saved configuration file, and `reload in 15` schedules a reload that returns a device to its saved startup configuration if a remote change cuts off access. Cancel the timer with `reload cancel` once the change is verified. Junos has `commit confirmed`, which reverts a configuration automatically unless it is confirmed.
- **Do not save until you are sure.** Changes made in the running configuration are lost on a reload. Writing them to startup only after verification keeps a reboot as a way back. Know that this does not help if the device has already saved the change.
- **Test access to the device.** Keep a second path, such as console or out-of-band management, so a mistake on the main path does not lock you out.

### In practice
A risky change over a remote session, with a safety timer:

```text
copy running-config flash:before-change.cfg
reload in 15
! make the change here
! verify the change, and that you still have access
reload cancel
copy running-config startup-config
```

If the change cuts the session, the device reloads in 15 minutes into its saved startup configuration. To go back on a device whose running configuration has already been changed:

```text
configure replace flash:before-change.cfg
```

On Junos the same idea is:

```text
commit confirmed 10
```

If nobody confirms with a second `commit` within 10 minutes, the previous configuration returns.

### Common mistakes
- Writing "undo the change" as the entire plan.
- Saving to startup before checking the change works, which removes the reload as a way back.
- Storing the backup configuration only on the device being changed.
- Forgetting that some steps, such as firmware upgrades, may not reverse cleanly.

### Key terms
- **Rollback plan**: the steps that return the network to its previous working state.
- **Rollback trigger**: the pre-agreed condition that starts the rollback.
- **Out-of-band management**: a separate path, such as a console server, used to reach a device when the production network is down.
- **Commit confirmed**: a Junos feature that reverts a commit unless it is confirmed in time.

## Lesson 5: Post-change verification

A change is not finished when the last command is entered. It is finished when you have shown that the network works and recorded the result.

### Key ideas
- **Verify against the plan.** The change request listed the success checks. Run each one and record the result, not just "looks fine".
- **Check the device, then the service.** Confirm the configuration took effect, then confirm that real traffic works from a user's point of view.
- **Compare before and after.** The outputs saved before the window are the baseline. A routing table, an interface error count or a neighbour list that differs unexpectedly is a warning.
- **Watch for delayed effects.** Some problems appear later: a routing neighbour that flaps, a spanning-tree change, a link whose errors grow. Keep watching after the window, and check the monitoring system the next working day.
- **Close the loop.** Update the change record with the outcome: successful, successful with issues, rolled back or failed. Save the final configuration, and update diagrams, the IP plan and runbooks if the change altered them.
- **Review failures.** When a change fails or is rolled back, hold a short review that asks what the plan missed and what to change, not who to blame. Feed the lesson into the next change request.
- **Return monitoring to normal.** End the maintenance mode so alerts work again.

### In practice
After adding VLAN 30 to the trunk:

```text
show interfaces trunk
show vlan id 30
show spanning-tree vlan 30
show interfaces GigabitEthernet1/0/48 counters errors
```

Then test from a client in VLAN 30: it should receive an address, ping its gateway (for example 10.20.30.1) and reach an outside service. Compare the interface error counters with the saved before output, then write the results in the change record:

```text
Result:     Successful
Checks:     VLAN 30 allowed and forwarding on both ends; client received 10.20.30.50 by DHCP
Rollback:   Not used
Follow-up:  Update VLAN list in the network diagram and IP plan
```

### Common mistakes
- Declaring success because the commands were accepted without errors.
- Testing only from the device, never from a real client.
- Closing the record without updating diagrams and the IP plan.
- Leaving monitoring in maintenance mode.

### Key terms
- **Verification**: tests that prove a change achieved its goal without harming other services.
- **Baseline**: the saved state of the network before the change, used for comparison.
- **Post-implementation review**: a short review after a failed or rolled-back change to improve the process.
- **Closing a change**: recording the outcome and updating the related documentation.

## Lesson 6: Write a method of procedure

A change request says what will change and why. A method of procedure (MOP) says exactly how, step by step, so that the person at the keyboard can follow it at 2 a.m. without having to think.

### Key ideas
- **A MOP is a script for people.** It lists every step in order, with the exact commands, the expected result of each step and what to do if the result is different.
- **Write it so someone else could run it.** The engineer on the night shift may not be the one who wrote the plan. Do not rely on knowledge that is only in your head.
- **Start with the facts.** State the goal, the devices and interfaces affected, the maintenance window, who is involved with their contact details, and the conditions that must be true before starting, such as a fresh backup and a successful pre-check.
- **One action per step.** A step like "configure the uplinks" hides many commands. Write each command to be pasted, and number the steps so people can say which one failed.
- **Give each step a check.** After a step, show the command that proves it worked and the output to expect. If the output differs, the step says whether to stop, retry or roll back.
- **Mark the point of no return.** Some steps can be undone easily and some cannot. Label the step after which rolling back becomes difficult, and put a go or no-go decision just before it.
- **Include the rollback inside the MOP.** Write the rollback steps in full, with a time by which you will start them if the checks have not passed. A rollback only described as "restore the old config" is not a procedure.
- **Review and rehearse.** Have a peer read the MOP line by line, and run it in a lab or a simulator when possible. Mistakes found in rehearsal cost nothing.

### In practice
An extract from a MOP for replacing core switch CORE-1 over a weekend (invented example):

```text
MOP: Replace CORE-1 with CORE-1B          Window: Sat 22:00 to Sun 02:00
Pre-conditions: running config saved to the SCP server; show outputs saved; spare switch staged and tested

Step 4  Move uplink to the new switch
  Action:   Connect cable L7 to GigabitEthernet1/0/1 on CORE-1B
  Expect:   Interface up/up within 30 seconds
  Check:    show interfaces GigabitEthernet1/0/1 status
  If not:   Check the cable and the speed and duplex settings, then go to Step 4 again; if still down at 22:40, start Rollback

Step 5  Load the saved configuration  (point of no return: after this, CORE-1 is taken out of service)
  Go/no-go: Change lead confirms by phone before this step
  Action:   copy scp: running-config
  Check:    show running-config | include hostname
```

At the end of the MOP, the rollback lists the steps to put CORE-1 back, and the post-change checks from lesson 5.

### Common mistakes
- Writing steps that say what to achieve ("fix routing") instead of the exact commands.
- Leaving out expected output, so nobody knows whether a step worked.
- Not marking the point of no return and the go or no-go decision.
- Writing the rollback after the change, or never testing it.
- Skipping peer review because the change looks simple.

### Key terms
- **Method of procedure (MOP)**: a step-by-step written plan for carrying out a change, with checks and a rollback.
- **Go/no-go decision**: a deliberate check before an irreversible step about whether to continue.
- **Point of no return**: the step after which rolling back becomes difficult or impossible.
- **Pre-condition**: something that must be true before a change starts.
