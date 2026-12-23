# Module 71: Network Change Management

Most network outages are caused by someone changing something, not by hardware failing on its own. Change management is the habit of making changes on purpose: written down, reviewed, scheduled, reversible and checked afterwards. This module follows one change from request to verification. Device names and addresses are invented examples from private ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Why change management matters

A network change is any action that can alter how traffic flows or who can reach what. By the end of this lesson you should be able to explain why changes are the most common cause of outages, describe the steps a change goes through, tell the three usual change types apart, and judge how much process a given change deserves.

### Why changes cause outages

Picture a company with a head office, a branch office and a small data room. It has run quietly for months. Then, on a Tuesday morning at 09:10, an engineer tidies the allowed VLAN list on the branch uplink. At 09:15 the branch cannot reach the file server. Nothing broke by itself: the cables, the switches and the power were all fine a few minutes earlier. A single command changed what the network does.

This pattern is so common that experienced engineers start every troubleshooting session with one question: what changed? A network is a set of rules held in device configurations. Routing tables decide where packets go, access lists decide what is allowed, and VLAN settings decide which devices share a segment. Every one of those rules is a few lines of text, and a few characters can reverse their meaning. A mistyped subnet mask, a trunk that stops carrying a VLAN, an access list entry placed one line too high: each is a one-command mistake with an effect that reaches many users.

Change management exists to catch those mistakes before they reach production, and to make recovery fast when something slips through. It is not paperwork for its own sake. Its purpose is to make sure that someone other than the author has looked at the plan, that the people affected know it is coming, that there is a way back, and that afterwards somebody proved the network still works.

### The steps a change goes through

Almost every change process, whatever tools a company uses, repeats the same steps. Someone **requests** the change, stating what and why. The risk is **assessed**: what could go wrong, and how badly. A person or group with authority **approves** it. The work is **scheduled** for a suitable time. An engineer **carries it out**, **verifies** that it worked, and finally **records** the result. The next five lessons cover these steps in turn: the request, the window, the rollback, the verification and the step-by-step procedure.

Notice that carrying out the change is only one step of seven. Beginners tend to think of a change as the commands. In a well-run team, the commands are a small part of it, and most of the effort goes into making them safe.

### Standard, normal and emergency changes

Not every change deserves the same effort. Adding a user's desk port to an existing VLAN is a task the team does many times a month. Replacing a core switch is not. If both followed the same slow process, people would resent the process and start working around it.

ITIL, a widely used framework for IT service management, sorts changes into three types, and many network teams use the same names. A **standard change** is low risk, well understood and repeatable. Its procedure is approved once in advance, and after that each instance only needs to be logged. A **normal change** is anything else that is planned: it goes through full assessment, review and approval before it is scheduled. An **emergency change** fixes something that is broken right now, such as a failed link that has stopped a whole site working. It is approved quickly, often by a small group by phone, and reviewed in full afterwards.

The emergency route is for real emergencies. A change that is merely late, or that someone forgot to request, does not qualify. Teams that let people use the emergency route to skip the queue soon find that most of their changes are "emergencies" and the review step means nothing.

### Matching the process to the risk

A useful way to decide how much process a change needs is to think of risk as two questions multiplied together: how much would break if it went wrong (the impact), and how likely is it to go wrong (the likelihood). Changing one access port affects one user, and the procedure is well known, so both numbers are low. Changing the routing protocol configuration on a core router affects every site, and a small error is easy to make, so both are high.

This is why a team can be both careful and fast. Standard changes stay quick because their risk is low and known. The effort of review, rehearsal and a long window goes to the changes where a mistake would be costly. If you find yourself writing a three-page plan for a port change, or approving a core change in a hallway, the process does not match the risk.

### Why a record matters

The last part of change management is the least exciting and often the most useful: the **change log**, a dated list of what was changed, by whom, and why. Return to the Tuesday outage. With a log, the troubleshooter sees at once that the branch uplink was edited at 09:10, inspects that device first, and restores the earlier setting in minutes. Without a log, the same person might spend an hour checking links, DHCP and the server itself, because nothing points to the real cause.

### In practice

Users at a branch office lose access to the file server at 09:15. The troubleshooter checks the change log and finds that a VLAN pruning change was made on the branch uplink at 09:10. Two commands on the switch confirm it:

```text
show interfaces trunk
show running-config interface GigabitEthernet1/0/48
```

`show interfaces trunk` lists each trunk port and, under "Vlans allowed on trunk", the VLANs it carries. `show running-config interface` shows the configuration lines for that one port. Here the allowed list no longer includes VLAN 20, the VLAN the file server sits in. Because the change was logged with its rollback, the engineer restores the previous list in one command instead of guessing.

### Common mistakes

- Treating "it is only a small change" as a reason to skip the record.
- Making changes directly from memory, with no written plan.
- Using the emergency process for changes that were merely late.
- Keeping no log, so nobody can say what changed before an outage.

### Key ideas

- Changes are the most common cause of network outages, because configuration is a few lines of text with wide effects.
- A change moves through request, risk assessment, approval, scheduling, implementation, verification and recording.
- Standard changes are pre-approved and low risk, normal changes get full review, and emergency changes fix a live outage and are reviewed afterwards.
- The amount of process should match the risk, which is impact combined with likelihood.
- A dated change log is what lets you answer "what changed?" quickly.

### Key terms

- **Change**: any action that can affect network behaviour or availability.
- **Standard, normal and emergency change**: the three usual change types, from pre-approved to urgent.
- **Change log**: the dated record of changes, who made them and why.
- **Risk**: how likely a change is to cause harm, and how bad that harm would be.

## Lesson 2: Write a change request

A change request is the written plan for one change. The test of a good one is simple: a reviewer who has never seen the problem should be able to read it and decide whether the change is safe. By the end of this lesson you should be able to write a request that answers the questions a reviewer will ask, and explain why the commands themselves belong inside it.

### Why write it down

It is tempting to treat a small change as something you can hold in your head: "I will just add VLAN 30 to the uplink." Writing it out forces you to notice what you had not thought about. Which exact interfaces? On both ends? What if the trunk already carries other VLANs? Who is affected if it goes wrong? Many mistakes are caught by the author while writing the request, before anyone else reads it.

The request also serves three other readers. The **approver** uses it to decide whether the risk is acceptable. The **engineer** who carries it out follows it, and might not be the person who wrote it. And the engineer who investigates a problem next month reads it to understand what was done and why. A request that works for all three has the same core content every time.

### What the request must say

Start with **what and why**. Name the change in one line, name the devices and interfaces, and give the reason: a ticket number, a security fix, a software upgrade or a new service. A reviewer who sees a reason can judge whether the change is worth its risk. A request without a reason is often a sign that nobody is sure it is needed.

Next, list **exactly what will be done**. This means the real commands, in order, as they will be entered. "Update the trunk configuration" cannot be reviewed because nobody can tell what it does. "Enter `switchport trunk allowed vlan add 30` on GigabitEthernet1/0/48" can be checked against the device's current configuration. Write the commands in a text file, test them in a lab or compare them against the current configuration, and later paste the reviewed text instead of retyping it. Retyping brings the typos back.

Then state the **impact**: which users and services are affected, for how long, and whether traffic will be dropped or merely rerouted. Be careful to think about services that depend on the device and not only the device itself. A switch that carries no users directly may still carry the link to the phone system.

Add an honest **risk assessment**. How likely is a problem, what is the worst case, and what makes it safer? Redundant links, a tested procedure and a short window are all reasons the risk is lower. If the honest answer is that the worst case is a site outage, say so, because that is what tells the approver to look harder.

Finally, name the **people**: who requests, who carries out, who approves, and who to call if it goes wrong. At 22:30 on a Saturday there is no time to find out who owns the firewall.

### Test and rollback belong in the request

Two items deserve their own place because they are the ones people forget. The request states **how success will be checked**: which commands, which tests from a real client, and what results count as passing. It also states **how the change will be undone**, with the same detail as the change itself. Lessons 4 and 5 cover these in depth, but the request must already contain them, because an approver cannot judge a change whose way back is unknown.

For example, a request that says only "verify it works" gives the engineer on the night nothing to hold on to. A request that says "VLAN 30 appears as allowed on both ends and a test laptop receives an address" can be run, ticked off and attached to the record as evidence.

### Peer review

A **peer review** is a second engineer reading the exact commands and the plan before approval. It is the cheapest safeguard in change management, because the author is the person worst placed to see their own mistakes. An author reads what they meant; a reviewer reads what is written. Reviewers catch wrong interface names, a missing step, an address from the wrong subnet, or a command that does something other than what the author believed. Seniority does not exempt anyone: the most senior engineer is as capable of a typo as anyone else.

### An example request

Here is a short request for adding a guest VLAN to a trunk between an access switch and the core. All names and numbers are invented.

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

The risk line mentions a keyword for a reason. On Cisco IOS, `switchport trunk allowed vlan 30` replaces the entire allowed list, so it would leave the trunk carrying only VLAN 30 and cut off everything else. `switchport trunk allowed vlan add 30` appends VLAN 30 to the list that is already there. The two commands differ by one word and have very different effects, which is exactly the kind of difference a peer reviewer exists to catch.

### In practice

You are asked to add VLAN 30 to the uplink. Before writing anything, you look at the present state of the port:

```text
show running-config interface GigabitEthernet1/0/48
show interfaces GigabitEthernet1/0/48 trunk
```

The second command lists the VLANs the trunk currently allows, for example 1, 10, 20. Copy that output into the request as the starting state. It tells the reviewer what "add" will build on, and it gives you the exact list you would need if you had to restore it. The reviewer then compares your commands with this output and either approves them or asks a question, and the answer ends up in the record.

### Common mistakes

- Writing a goal ("improve the network") instead of a change.
- Leaving the commands out of the request.
- Skipping the review because the author is senior.
- Stating the impact only for the devices being changed, not for the services that depend on them.

### Key ideas

- A change request is a written plan that lets a stranger judge whether the change is safe.
- It states what and why, the exact commands, the impact, the risk, the people, the test and the rollback.
- Writing the request often exposes mistakes before anyone else sees it.
- A peer review of the exact commands catches errors the author cannot see.
- Prepared, reviewed configuration text is pasted, not retyped.
- `switchport trunk allowed vlan add 30` appends a VLAN, while omitting `add` replaces the whole list.

### Key terms

- **Change request**: the written proposal for one change, with its plan and risk.
- **Peer review**: a second engineer checking the plan and commands before approval.
- **Impact**: who and what is affected while the change is made.
- **Approver**: the person or board who may authorise the change.

## Lesson 3: Maintenance windows and communication

A maintenance window is a period agreed in advance during which disruptive work is allowed. Choosing the window and telling people about it are as much part of the change as the commands. By the end of this lesson you should be able to pick a sensible window, prepare the network and the people for it, and explain why a saved configuration comes before any command.

### Choosing the window

Consider why the Saturday 22:00 slot in the previous lesson was chosen. A change that might interrupt traffic is best made when the fewest people are using the network, so evenings, weekends and quiet days are common choices. "Quiet" depends on the business, though. A hospital or a shop that trades at weekends has a different calendar from an office. Before fixing a time, check for busy periods: month-end processing, a sales event, a payroll run, an exam week. Many organisations also publish **change freezes**, periods such as the end of a financial year when only urgent changes are allowed. A freeze is a rule, and a change request that falls inside one needs a new date.

The length of the window matters as much as its start. A common error is to size it for the change alone. The window must hold the change, the verification and, if things go wrong, the rollback. If the rollback takes 30 minutes and the window closes at 23:00, then a decision to roll back has to be made by 22:30 at the latest. Write that **decision point** into the plan so nobody has to work it out under pressure.

Time zones deserve a mention for companies with several sites. A window that is 22:00 on Saturday at head office may be Sunday morning at a branch in another country, where staff are starting a shift. State the window in one agreed time zone and, for each affected site, say what that is locally.

### Telling the people who are affected

Anyone who might notice the change needs to hear about it first. These people are the **stakeholders**: users and their managers, the service desk who will take the calls, owners of applications that use the network, the security team, and any outside provider whose service depends on the link being changed. A notice should be short and say what is happening, when it starts and ends, which services might be affected, and who to contact if something has not returned by the end.

The service desk is the group people forget most often and the one that suffers most. If a change causes a ten-minute outage and the service desk has not been told, they take a stream of calls about a fault that was planned, and they may start their own investigation. A two-line message in advance avoids all of it.

### Monitoring during the window

Network monitoring systems raise an alert when a device stops answering. During a planned reload, that is exactly what will happen, and the team could be flooded with alarms. Most systems let you put chosen devices into a **maintenance mode** for a set period, which suppresses their alerts. Use it for the devices involved and nothing wider, so that a genuine fault elsewhere is still noticed. When the work is over, remember to turn maintenance mode off, because a device left in it will fail silently later.

### Communication during the change

For anything bigger than a single port, keep one channel open for the duration: a chat room or a conference bridge. One person, usually the change lead, posts when the work starts, when each stage completes, when verification passes and when the window ends. The point is that anyone who joins late, or who is woken by a call, can read the channel and know exactly where things stand. If a rollback begins, the channel is where people learn it. It also becomes part of the record: after the window you can copy the messages into the change ticket as a timeline.

### Save the starting state

Before the window opens, save the current state of every device you will change. This gives you the configuration to restore and the "before" outputs to compare against. It is easy to skip when the change looks trivial, and it is exactly the thing you wish you had done when a trivial change misbehaves. Save the files somewhere you can still reach if the network is down, such as a laptop connected to the console, and not only on the device you are about to change.

### In practice

Before the window opens, record the state of the core switch:

```text
show running-config
show version
show ip interface brief
show ip route summary
copy running-config tftp://192.0.2.10/core-1-before.cfg
```

The first command prints the active configuration, `show version` records the software release and uptime, `show ip interface brief` gives a one-line status for every interface, and `show ip route summary` counts routes by source so you can compare route totals afterwards. The `copy` command sends the running configuration to a server at 192.0.2.10 as a file. TFTP is shown only because it is simple; use SCP or SFTP where the device supports it, since TFTP sends everything unencrypted. Also paste the "before" outputs into the change record.

The service desk receives a short notice, for example: "Saturday 22:00 to 22:30, the guest Wi-Fi VLAN is being added to the main building uplink. No outage is expected. If staff report problems reaching the file server after 22:30, contact the network lead on the bridge."

### Common mistakes

- Choosing a window nobody was told about.
- Starting work without a saved copy of the configuration.
- Letting the window run on with no decision point to stop and roll back.
- Not telling the service desk, who then take calls about an outage they did not know was planned.

### Key ideas

- Pick a window when use is low and no freeze or busy period applies.
- Size the window for the change, the verification and the rollback, and write down the time by which a rollback must start.
- Tell every affected group in advance, especially the service desk.
- Use maintenance mode narrowly and turn it off afterwards.
- Keep one communication channel for the change, with one person posting progress.
- Save configurations and "before" outputs before you start, and keep them where you can reach them if the network is down.

### Key terms

- **Maintenance window**: the agreed period in which disruptive work may happen.
- **Change freeze**: a period when only urgent changes are allowed.
- **Stakeholder**: anyone affected by, or responsible for, the services involved.
- **Maintenance mode**: a monitoring setting that suppresses alerts for chosen devices during planned work.

## Lesson 4: Rollback plans

A rollback plan is the written way back to the working state. A change without one is a bet: if it works you gain, and if it fails you improvise during an outage. By the end of this lesson you should be able to write a rollback plan with a clear trigger, protect yourself against locking yourself out of a remote device, and use the safety features Cisco IOS and Junos provide.

### Decide the way back before you go

The rule is to write the rollback before the change, and to treat it as a condition of approval. If you cannot say how to undo a change, you are not ready to make it. The reason is practical. When a change goes wrong, the network is already down or degraded, people are asking questions, and your judgment is at its worst. Working out the undo steps at that moment is when mistakes are most likely. A prepared rollback turns a crisis into a checklist.

A good plan has two parts. The first is the **trigger**: the condition that means "roll back now". For example, "if the post-change checks have not all passed within 15 minutes, we roll back". Without a trigger, engineers keep trying small fixes while the window slips away. The second is the **steps**, written with the same detail as the change: the exact commands, in order, and the checks that show the old state is back.

### Which steps can be undone

Some changes reverse cleanly. Removing VLAN 30 from a trunk undoes adding it. Others do not. An erased configuration is gone unless you saved a copy. A firmware upgrade can change how a device stores data, so going back to the older release may not restore everything. A routing change might have already caused neighbouring routers to recompute and cache state. Look at every step and ask what its undo is, and whether the undo returns the exact original state. Mark the steps that cannot be undone, because they are the points where you need a go or no-go decision. Lesson 6 returns to this.

### Keeping the old configuration where you can reach it

The saved configuration is the core of most rollbacks. Store it in two places: on the device, in flash memory, for fast restoration, and off the device, for the case where the device itself is the problem. A copy only on the device you are changing is no use if that device will not boot. Use a file name that includes the device and the date, so nobody restores the wrong one.

Also check that the copy is usable before you rely on it: open the file or list it with `dir flash:` and confirm it is not empty and that its size looks right for a configuration of this device. A backup that was never checked is a hope, not a plan.

### Not locking yourself out

Many changes are made over a remote session, usually SSH. This creates a danger specific to networking: the change you make may break the very path your session uses. You change an access list, or the address on the management interface, and your session freezes. You can no longer reach the device to undo what you did.

There are two defences. The first is a **second path** to the device, such as a console connection or an **out-of-band** management network, a separate network used only for reaching equipment. If you can still get in when the main path fails, a mistake costs minutes and not a site visit. The second is a **safety timer**, a feature that undoes the change by itself if you do not confirm it.

On Cisco IOS, `reload in 15` schedules a reload of the device in 15 minutes. If you lose access, the device restarts and loads its saved startup configuration, which does not contain your unsaved change. If the change works and you still have access, `reload cancel` stops the countdown. This works only if you have not yet saved the change to the startup configuration, which leads to the next point.

### Save only after you have verified

On IOS, commands you enter change the running configuration, which is held in memory and lost at a reload. The startup configuration is what the device loads when it boots. The command `copy running-config startup-config` writes one over the other. If you save before checking that the change is good, the reload safety net becomes useless, because the device would reload into the broken configuration. So verify first and save last. Be aware this is not a complete protection: if anyone saves the configuration in the meantime, perhaps another engineer, the bad change is in startup too.

Cisco also offers `configure replace`, which compares the running configuration with a saved complete configuration file and applies only the differences needed to make them match, so you can return to a saved state without a reload. It needs a full configuration file, not a fragment, and can be told to roll back by itself unless you confirm within a time limit by using its `time` keyword and then `configure confirm`. Check the exact syntax for your software release before relying on it.

Junos, the operating system on Juniper devices, has a similar idea built in. `commit confirmed` activates a configuration, then reverts to the previous one automatically unless you run `commit` again within a time limit. It is a natural fit for risky remote changes.

### In practice

A risky change over a remote session, using a safety timer:

```text
copy running-config flash:before-change.cfg
reload in 15
! make the change here
! verify the change, and that you still have access
reload cancel
copy running-config startup-config
```

The first line stores the working configuration in flash. The second starts the 15-minute countdown. After the change and a successful check, `reload cancel` stops the timer and only then is the configuration saved. If the session had been cut off, the device would have reloaded into its saved startup configuration.

To go back on a device whose running configuration has already been changed:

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

### Key ideas

- Write the rollback before the change, with a trigger and exact steps.
- Check each step for whether it can really be undone, and mark those that cannot.
- Keep the saved configuration on the device and also somewhere off it.
- Remote changes can cut off your own session, so keep a second path and use a safety timer.
- On IOS, `reload in` plus `reload cancel` gives a safety net as long as you save only after verification.
- `configure replace` and Junos `commit confirmed` are built-in ways back.

### Key terms

- **Rollback plan**: the steps that return the network to its previous working state.
- **Rollback trigger**: the pre-agreed condition that starts the rollback.
- **Out-of-band management**: a separate path, such as a console server, used to reach a device when the production network is down.
- **Commit confirmed**: a Junos feature that reverts a commit unless it is confirmed in time.

## Lesson 5: Post-change verification

A change is not finished when the last command is entered. It is finished when you have shown that the network works and recorded the result. By the end of this lesson you should be able to verify a change from the device and from a user's point of view, spot delayed problems, and close the change properly.

### Why "no error message" is not proof

When you enter a command and the device returns to the prompt with no complaint, it means only that the command was syntactically valid. It does not mean the command did what you wanted, or that it did nothing else. A trunk command can be accepted and still leave a VLAN blocked by the other end. An access list line can be accepted and still deny the traffic you meant to allow. Verification is the step that turns "I typed it" into "it works".

### Check against the plan

The change request listed the success checks before anything was done. Verification means running each of those and recording the result, not "looks fine". If the plan said "VLAN 30 shown as allowed and forwarding on both ends", you run the commands on both ends and paste the output.

Pasting the real output into the record also protects you. Weeks later, if someone asks whether the change was ever tested, the evidence is there with its time, instead of resting on anyone's memory. This is also why the request has to name the checks in advance: otherwise, with the window closing, it is tempting to stop at the first sign of success.

### Check the device, then the service

Verification has two levels. First confirm the configuration took effect on the device: the trunk lists the VLAN, the routing table has the route, the interface is up. Then confirm the service from the user's side, because a correct device configuration can still sit in a broken network. Take a test client in the affected VLAN and see whether it gets an address by DHCP, can ping its default gateway, and can reach something beyond. For a change that affected a business application, ask its owner to run a test transaction. The device check shows that you did what you intended; the service check shows that what you intended was enough.

### Compare with the baseline

In lesson 3 you saved outputs before the window. These form the **baseline**, the known-good picture of the network before the change. After the change, run the same commands and compare. Look for differences you did not expect: fewer routes than before, an extra spanning-tree topology change, an interface whose error counters are climbing, a routing neighbour that is missing. A difference is not always a fault, but every unexpected one needs an explanation before you close.

A simple habit makes this easy: save each "after" output under the same name as its "before" file and compare them with a text comparison tool. Differences you intended, such as a new VLAN in the list, are expected. A difference in something you did not touch, such as the number of routes learned from a neighbour, is the one to chase.

### Watch for delayed effects

Some problems do not show up instantly. A routing neighbour might establish and then flap an hour later. Spanning tree might reconverge a few minutes after the change. A link with a damaged cable might show growing error counters over a day. Keep watching after the window ends: ask the person on call to look at the monitoring system, and check it yourself on the next working day. Many teams define a short period after a change, such as 24 hours, during which the change is "under observation".

Observation is not passive. During it, look at the things the change could have affected indirectly: interface error and discard counters, CPU load on the devices, the log for new warnings, and the number of help desk tickets that mention the affected service. A rise in any of them after a quiet baseline is a reason to reopen the change.

### Closing the change

Closing has three parts. First, **record the outcome** in the change record: successful, successful with issues, rolled back, or failed, with the evidence. Second, **save and update**: store the final configuration, and update anything that described the old state, such as network diagrams, the IP address plan and runbooks. Documentation that drifts out of date causes the next engineer's mistake.

Updating it straight away is far cheaper than doing it later, because later you have forgotten what the change was and the next change request is already being built on the old diagram. Tie the closing of the record to this update: the change is not closed until the diagram, the IP plan and the runbook match the network. Third, **restore monitoring** by ending maintenance mode so alerts work again.

### Learning from failures

If a change fails or is rolled back, hold a short **post-implementation review**. The questions are about the process: what did the plan miss, what check would have caught it, what should the next request include? The aim is not to find someone to blame. If engineers fear blame, they hide problems, and a team that hides problems cannot improve.

A useful review is short and written down. It states what happened in order, which check or step would have caught the problem earlier, and one or two concrete changes to the process, such as adding a pre-check to the template or lengthening the window for this kind of change. A review that ends with no action has not changed anything.

### In practice

After adding VLAN 30 to the trunk:

```text
show interfaces trunk
show vlan id 30
show spanning-tree vlan 30
show interfaces GigabitEthernet1/0/48 counters errors
```

`show interfaces trunk` should list VLAN 30 as allowed and as forwarding in spanning tree. `show vlan id 30` shows that the VLAN exists and which ports belong to it. `show spanning-tree vlan 30` confirms that spanning tree is running for it and shows which ports forward, and the last command compares error counts with the saved "before" figures.

Then test from a client in VLAN 30: it should receive an address by DHCP, ping its gateway (for example 10.20.30.1) and reach an outside service. Finally write the results in the change record:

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

### Key ideas

- An accepted command proves only that the syntax was valid, not that the change works.
- Run every check named in the plan and record real output.
- Verify the device first, then the service from a user's point of view.
- Compare with the saved baseline and explain every unexpected difference.
- Keep watching after the window for delayed problems.
- Closing means recording the outcome, updating documentation and ending maintenance mode.
- Review failures to improve the process, not to blame people.

### Key terms

- **Verification**: tests that prove a change achieved its goal without harming other services.
- **Baseline**: the saved state of the network before the change, used for comparison.
- **Post-implementation review**: a short review after a failed or rolled-back change to improve the process.
- **Closing a change**: recording the outcome and updating the related documentation.

## Lesson 6: Write a method of procedure

A change request says what will change and why. A method of procedure (MOP) says exactly how, step by step, so that the person at the keyboard can follow it at 2 a.m. without having to think. By the end of this lesson you should be able to write a MOP for a larger change, with a check after each step, a clear point of no return and the rollback inside it.

### Why a MOP exists

The biggest changes, such as replacing a core switch or migrating a site to a new firewall, have dozens of steps and some of them are hard to undo. People doing them are often tired and working at night, and the engineer who wrote the plan may not be the one executing it. Under those conditions, relying on memory or a loose outline is how steps get skipped or done out of order. A MOP is a script for people: a numbered, ordered list that anyone competent can follow and that leaves a record of what was done.

### What goes at the top

A MOP opens with the facts a person needs before touching anything. These are the goal, the devices and interfaces affected, the maintenance window, the people involved with their phone numbers, and the **pre-conditions**: things that must be true before the first step. A fresh configuration backup, a successful pre-check, a staged and tested spare switch and the approval itself are typical pre-conditions. If one is missing, the change does not start. Putting this at the top means the check is made while there is still time to postpone calmly.

It also says who may stop the work. A MOP that names one change lead with the authority to call a halt, or a rollback, avoids a committee discussion at the worst moment.

### One action per step, with a check

Each step should be a single action. "Configure the uplinks" hides a dozen commands and gives nobody a way to say which one failed. Write each command to be pasted, and number the steps so people on a bridge can say "step 14 is not working".

Every step also needs a **check**: the command that proves the step worked, and the output you expect. This is the most valuable part of a MOP. It means the engineer finds a problem at step 5 and not at the end, when the cause is buried. The step also says what to do when the result differs: stop and call the lead, retry once, or go to the rollback.

### The point of no return and the go or no-go

Not every step can be undone as easily as the others. Moving a cable can be reversed in seconds. Erasing a configuration, or decommissioning the old device, cannot. A good MOP labels the **point of no return**, the step after which rolling back becomes difficult or impossible. Just before it, the MOP places a **go or no-go decision**: a deliberate pause where the change lead checks that everything so far has passed and says aloud whether to continue. This turns a point of potential panic into a calm, recorded decision.

### The rollback is part of the MOP

The MOP contains the rollback in full, as numbered steps with checks, and says by what time it will start if the checks have not passed. A line such as "restore the old configuration" is not a procedure. It needs the commands, the order and the verification that the old state is back.

Because rollbacks are used rarely and under stress, they deserve the same review as the main change. A common finding in review is that the rollback restores the device but forgets a second device that was changed in the same window, leaving the two ends mismatched. Rehearse the rollback in the lab along with the change, and time it, so that the decision point in the plan is based on a measured number.

### Review and rehearse

A peer reads the MOP line by line, preferably someone who did not write it. Where possible, rehearse it in a lab or a network simulator, using the same commands and the same configuration. A step that fails in rehearsal costs nothing. The same failure at 2 a.m. costs a night. Rehearsal also reveals how long things really take, which tells you whether the window is long enough.

Rehearsal also tests the MOP as a document. The person who rehearses should be the one who will run the change, or at least someone other than the author, because they will stumble on steps that were obvious only to the writer: a command that needs privileged mode, an interface name that differs on the spare, a pre-condition nobody listed. Fix the MOP each time something is unclear, and keep the corrected version as the one that is used.

### In practice

An extract from a MOP for replacing core switch CORE-1 with a staged spare over a weekend (invented example):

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

Step 4 shows the pattern: one action, an expected result with a time, a command to check it, and an instruction for when the result is wrong, including a clock time at which to give up and roll back. Step 5 carries the label and the go or no-go. At the end of the MOP, the rollback lists the steps to put CORE-1 back, followed by the post-change checks from lesson 5.

### Common mistakes

- Writing steps that say what to achieve ("fix routing") instead of the exact commands.
- Leaving out expected output, so nobody knows whether a step worked.
- Not marking the point of no return and the go or no-go decision.
- Writing the rollback after the change, or never testing it.
- Skipping peer review because the change looks simple.

### Key ideas

- A MOP is a numbered script that lets any competent engineer carry out a large change.
- It opens with the goal, scope, window, contacts and pre-conditions.
- Each step is one action with a check, an expected result and instructions for a different result.
- The point of no return is labelled and preceded by a go or no-go decision.
- The rollback is written in full inside the MOP, with a time to start it.
- Review by a peer and rehearsal in a lab find mistakes cheaply.

### Key terms

- **Method of procedure (MOP)**: a step-by-step written plan for carrying out a change, with checks and a rollback.
- **Go/no-go decision**: a deliberate check before an irreversible step about whether to continue.
- **Point of no return**: the step after which rolling back becomes difficult or impossible.
- **Pre-condition**: something that must be true before a change starts.
