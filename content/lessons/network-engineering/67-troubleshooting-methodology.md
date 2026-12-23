# Module 67: Troubleshooting Methodology

Experienced engineers fix network problems quickly because they work in a fixed order, not because they guess well. This module covers a structured troubleshooting process, three ways to search a layered network, gathering information and reproducing a fault, testing ideas without making things worse, and writing up what you found. One example runs through it: a user named Priya on the second floor of an office reports that she cannot reach websites. Addresses and device names are invented examples from documentation ranges.

## Lesson 1: A structured troubleshooting process

A network fault arrives as a message from a worried person: "the internet is broken". The pull is to start changing things at once, restarting the router, renewing an address, swapping a cable. Sometimes that works, and then nobody knows why, and the same fault returns next week. A troubleshooting process is a fixed order of steps that stops you fixing the wrong thing, keeps you from creating a second fault, and lets a colleague pick up where you stopped. By the end of this lesson you should be able to turn a vague report into a precise problem statement and name the steps that follow it.

### Why a process beats instinct

Instinct is useful, but it is built from the faults you have already seen. A new fault, or a familiar one with an unfamiliar cause, sends instinct the wrong way, and you can lose an hour confidently repairing something that was never broken. A process asks the same questions every time, so it works on faults you have never met and gives the same result whoever is on shift. It also leaves a trail. If you hand the problem on halfway, the next engineer can read what you tried instead of repeating it.

Several organisations publish their own versions, and they differ in wording. The CompTIA Network+ objectives, for example, list seven steps: identify the problem, establish a theory of probable cause, test the theory to determine the cause, establish a plan of action, implement the solution or escalate, verify full system functionality and implement preventive measures, and document findings, actions and outcomes. Cisco teaches a similar cycle. The shared idea is simple: understand, hypothesise, test, fix, verify, record. The rest of this module follows that order.

### Step one: turn a report into a problem statement

"The internet is broken" is a report, not a problem. It does not say who is affected, what fails, or since when. Your first job is to ask questions until you can write a **problem statement**: a precise description of who is affected, what exactly fails, when it started, and what still works. The last part matters most and is the one people forget. Knowing that file shares still work tells you the user's cable, switch port and IP address are probably fine, which removes half the network from suspicion before you have touched a command.

Take Priya's case. You ask who else is affected, and a colleague at the next desk has no trouble. You ask what fails, and she says web pages will not load, but she can open the shared drive. You ask since when, and she says since this morning at 08:30. You ask what changed, and she mentions that facilities fitted a new laptop dock yesterday. Five questions have turned "the internet is broken" into "one laptop on the second floor cannot reach external websites since the dock was installed, but internal file shares work".

### Step two: ask what changed, and how big it is

Most faults follow a change. Someone edited a switch configuration, added a firewall rule, moved a cable, upgraded software or let a certificate expire. Because a working network does not break by itself very often, the question "what changed?" is one of the fastest routes to the cause. Look in the change records if your organisation keeps them, in the device logs, and in the memory of the people who work nearby. A change that happened just before the fault is not proof, but it is where you look first.

Next, find the **scope**: how many users, devices or sites are affected. Scope points toward a cause by the layer it implies. One user suggests that user's device, cable or switch port. Everyone in a VLAN suggests the switch or the gateway for that VLAN. One building suggests an uplink or a router. Everyone, everywhere, suggests something shared: DNS, DHCP, the internet connection or a central firewall. Priya's case, one laptop, points at the laptop, the dock, or its address settings, and away from the shared network.

### Step three: form a theory, test it, then act

With a problem statement and a scope you can write a **theory of probable cause**, your best current explanation. It might be "the new dock is presenting a different network adapter that has no default gateway". A theory is only useful if you can test it, and you test it before you change anything. Checking the laptop's address and gateway costs nothing and either supports the theory or kills it. Lesson 4 covers testing in detail. If the theory is wrong, you form the next one from the evidence you now have.

Once a test confirms the cause, you make a **plan of action** and carry it out. The plan can be small ("set the dock adapter to obtain an address automatically") or large ("replace the switch"). When the fix needs access you do not have, or skill you lack, you **escalate**: hand the problem to someone more able, along with your notes. An escalation that says "it does not work" wastes their time. One that says "here is the problem statement, here is what I tested, and here is what I ruled out" saves it.

### Step four: verify, then write it down

A fix is not finished when the command succeeds. It is finished when the original symptom is gone and nearby services still work. Ask Priya to load the pages that failed, and check that the file share still opens, because a careless change can fix one thing and break another. Only the user can tell you that their work is back to normal, which is why the last test is theirs.

Then document. A short record of the symptom, the cause, the fix and the check takes five minutes and saves hours the next time the fault appears. Lesson 5 shows what a good record looks like.

### Resisting the pull to change several things

The most common failure in troubleshooting is changing more than one thing at once. If you replace the cable, reset the port and renew the address in one go, and the fault disappears, you do not know which action fixed it. You may also have introduced a new problem that has not shown itself yet. Change one thing, test, and note the result. It feels slower and is almost always faster overall, because you never have to untangle which of several changes mattered. The one exception is an outage so severe that restoring service comes first. Even then, write down each action in order, so the cause can still be found afterwards.

### In practice

Turn a vague complaint into a problem statement by asking questions in a fixed order and writing the answers down:

```text
Who is affected?       Only Priya, or the whole second floor?
What fails?            Web pages, email, or everything?
Since when?            This morning at 08:30?
What still works?      Can she open the shared drive on the LAN?
What changed?          New laptop dock installed yesterday.
```

The answers narrow "broken" to one laptop, one symptom and one recent change. That points toward the laptop, its dock or its address settings, not the whole network. You can now choose your first test with a reason: look at the laptop's IP address and gateway with `ipconfig` on Windows or `ip addr show` on Linux.

### Common mistakes

- Starting to change settings before you know what the problem is.
- Trusting the first report without checking it yourself. People describe symptoms in their own words, and "the internet" can mean a browser, an application or the whole network.
- Changing several things at once and not recording any of them.
- Declaring success without asking the user to confirm.

### Key ideas

- A fixed process (identify, theorise, test, plan, fix or escalate, verify, document) works on faults you have not seen before and leaves a trail for others.
- A problem statement names who is affected, what fails, since when and what still works. The last item removes the most suspects.
- Asking what changed and how many are affected points toward a cause before you touch any device.
- Change one thing at a time, and verify with the user before calling the fault fixed.

### Key terms

- **Problem statement**: a precise description of who is affected, what fails, since when, and what still works.
- **Probable cause**: your best current theory of what is wrong, to be tested before you act on it.
- **Scope**: how many users, devices or sites a fault affects.
- **Escalation**: handing the problem to someone with more access or skill, together with your notes.
- **Change record**: a log of planned and completed changes to the network.

## Lesson 2: Top-down, bottom-up and divide-and-conquer

You usually cannot check everything, because a network has hundreds of places a fault could hide. A **troubleshooting approach** is a rule for choosing where to start and which direction to move. This lesson covers the three most common approaches, which all use the layered model you learned earlier (physical, data link, network, transport and application), and explains how to choose between them. By the end you should be able to pick an approach for a given symptom and explain why.

### Why layers help

Every network connection works only if each layer beneath it works. A web page needs a working application, which needs name resolution and a transport connection, which needs an IP path, which needs a working link, which needs a cable that is plugged in. A fault at one layer shows up as a symptom at every layer above it. A dead cable looks like "the website will not load", although the browser is fine. The layered model gives you an order in which to look, and the three approaches are three ways of walking that order.

### Bottom-up: start with the cable

**Bottom-up** troubleshooting starts at the physical layer and moves upward only when the layer below is proven healthy. You check that the cable is plugged in and the link light is on, then that the switch port is up and in the right VLAN, then that the host has a correct IP address, mask and gateway, then that routing carries the packets, and finally that the application behaves.

Its strength is that it is thorough: it cannot skip a layer, and a fault in a lower layer is found before you waste time on an upper one. Its weakness is speed, since you may check four healthy layers to reach the broken fifth. Choose it when a hardware or cabling fault is likely, for example after a move, after a power cut, or when several unrelated things fail at once.

### Top-down: start with the application

**Top-down** troubleshooting starts at the application and moves downward. If the browser fails, you check the browser and its settings, then name resolution, then whether a connection to the server's port can be made, then the IP path, then the link. It suits faults that affect one application while others work, because the lower layers are clearly fine for the other applications and you can skip them. If Priya can reach the file share but not websites, the link and the IP path both work, so starting at the physical layer would waste time.

### Divide and conquer: start in the middle

**Divide and conquer** starts at a middle layer, usually the network layer, and moves up or down depending on the result. The standard first test is a ping, because it exercises the layers below the application in one step. Each result removes about half of the suspects: if the ping works, the layers below are healthy and you move up; if it fails, you move down. Experienced engineers use this most often because it is usually the quickest, and it needs only a basic understanding of the layers to apply.

### Other ways to narrow the search

Three further techniques combine with any of the approaches. **Follow the path**: for a fault between two hosts, list the real devices in between (host, switch, router, firewall, server) and test them in order until you find the first point where traffic stops. Tools like `traceroute` (`tracert` on Windows) show routed hops, and the switch MAC address tables show the Layer 2 path.

**Compare with a working case.** A working host on the same switch or VLAN is a **baseline**, a known-good state to compare against. If Priya's laptop and her neighbour's differ in their default gateway, the difference is your lead. The comparison costs little and is often decisive.

**Substitute.** Swapping a suspect cable, port or device for one that is known to be good is a valid test when it can be done safely. If the fault follows the swapped part, the part is faulty; if it stays, the part is innocent.

### Choosing between them

No approach is correct every time. Use the symptom to choose. A fault affecting every application on one device suggests bottom-up or divide and conquer. A fault affecting only one application suggests top-down. A fault that follows a recent physical change suggests bottom-up. When you cannot decide, divide and conquer is a sound default. Be ready to change approach if the evidence points elsewhere: starting bottom-up and finding the link healthy is not a reason to carry on checking the lower layers.

### In practice

Divide and conquer for Priya's laptop, which cannot reach a website. Three pings split the problem:

```bash
ping -c 3 192.0.2.1        # default gateway
ping -c 3 198.51.100.10    # remote address by IP
ping -c 3 www.example.com  # remote address by name
```

On Windows, use `ping -n 3` in place of `-c 3`. Read the results together. If the gateway fails, work down: link, VLAN, then the laptop's address and mask. If the gateway and the remote IP address both answer but the name fails, work up: the problem is DNS, because the path to the internet is clearly working. If everything answers but the browser still fails, work up further, to a proxy, a firewall rule on one port, or the application itself. Each ping removes a large part of the network from the search.

### Common mistakes

- Always using the same approach, even when the symptoms point elsewhere.
- Testing by name only, so that a DNS fault looks like a connectivity fault. Test by IP address as well.
- Skipping the cable and port check because the problem "must be software".
- Not comparing the failing device with a similar working one.

### Key ideas

- A fault at one layer appears as a symptom at every layer above it, so the layered model gives an order in which to look.
- Bottom-up is thorough and suits suspected hardware faults. Top-down suits a fault limited to one application. Divide and conquer starts in the middle and is usually quickest.
- Following the path, comparing with a working baseline and substituting a known-good part narrow the search further.
- Choose the approach from the symptom, and change it when the evidence changes.

### Key terms

- **Bottom-up**: troubleshooting from the physical layer toward the application.
- **Top-down**: troubleshooting from the application toward the physical layer.
- **Divide and conquer**: starting at a middle layer and moving in the direction the result suggests.
- **Baseline**: a known-good state used for comparison.
- **Traceroute**: a tool that lists the routers a packet passes through on its way to a destination.

## Lesson 3: Gather information and reproduce

Facts come before theories. A theory built on a guess sends the whole investigation in the wrong direction, while a theory built on evidence usually survives the first test. This lesson shows what evidence to collect from the user and from the devices, why timing and logs matter, and how to make a fault happen on demand so that you can tell when it is fixed. By the end you should be able to gather the basic state of a host and a switch port and say what the output suggests.

### Start with the user's account, then check it yourself

The user's description is your first source of evidence, and a valuable one: it tells you what they saw and when. Ask for the exact error message rather than a paraphrase, the time it started, the application involved, and any pattern: "only at lunchtime", "only on wireless", "only when the call is running". A pattern is often the cause in disguise, since a fault that occurs only at lunchtime points at load, and one that appears only on wireless points away from the wired network.

Then check for yourself. Users describe symptoms in everyday words, and the report can be accurate and still point in the wrong direction. Seeing the fault on the device removes the doubt.

### Check the basics on the client

Before looking at any network device, read the client's own configuration. Four values explain a large share of faults: its **IP address**, its **subnet mask**, its **default gateway** and its **DNS server**. A wrong address, an address that starts with 169.254 (which a host gives itself when it cannot reach a DHCP server), a missing gateway or an unreachable DNS server each produce a distinct symptom. On a Linux client, three commands show all four:

```bash
ip addr show
ip route show
resolvectl status
```

`ip addr show` lists each interface with its address and mask. `ip route show` lists the routing table, where the line beginning `default via` is the default gateway. `resolvectl status` shows the DNS servers in use on systems that use systemd-resolved. On Windows, `ipconfig /all` shows the same four values in one output.

### Read the state of the switch port

If the client looks right, move to the device it connects to. On a Cisco switch, the commands below show what the switch sees on the port that serves Priya's desk:

```text
show interfaces GigabitEthernet1/0/12
show interfaces GigabitEthernet1/0/12 counters errors
show mac address-table interface GigabitEthernet1/0/12
show logging | include 1/0/12
```

The first command shows whether the line is up and the protocol is up, the negotiated speed and duplex, and the counters. The second isolates the **error counters**, the per-interface counts of bad frames, such as CRC errors and runts. A port that is up but accumulates CRC errors points at a bad cable, a faulty connector, or a speed and duplex mismatch. The third shows which MAC addresses the switch has learned on that port. If it shows nothing, the switch has not heard a frame from the device, so the problem lies between the device and the port. The fourth searches the log for messages mentioning the port, which is where a flapping link (one that keeps going up and down) shows itself.

### Why the clock matters

Logs are only useful if you can line them up with the user's report. If Priya says the problem began at 08:30, you want to find what the switch logged at 08:30. That works only when the device clocks are correct and agree with each other, which is why networks use NTP (Network Time Protocol) to keep them synchronised. A switch whose clock is an hour out makes its log entries misleading, and an engineer can spend a long time chasing an event that happened at an unrelated moment.

### Reproduce the fault

If you can make a fault happen on demand, you can test a theory and, afterwards, prove it is fixed. Ask the user to repeat the action that failed while you watch, or run the same test yourself from the same place. A fault that cannot be reproduced is harder, but it is not hopeless. For an **intermittent fault**, one that comes and goes, collect data over time. Interface counters sampled before and after an incident, a monitoring graph, or a packet capture left running all let you compare the bad moments with the good ones, and note when they occur.

### Do not trust one tool

A test shows only what it tests. A passing ping proves that ICMP echo works along the path; it does not prove that a web server on TCP port 443 is reachable, because a firewall may allow one and block the other. Confirm with a test that uses the same protocol and port as the real service. For a web service, an HTTP request such as `curl -I https://www.example.com` is closer to the user's experience than a ping. When two tools disagree, the disagreement is itself a clue.

### Record the numbers before you change anything

Counters and tables change as you work. If you clear the error counters to see whether they rise again, first copy the numbers you cleared, because they are evidence of what had already happened. The same goes for the MAC and ARP tables. Write down what you saw before you act, so that you can compare afterwards. A screenshot or a pasted block of output in the ticket is enough, and it also shows the next engineer what the device looked like when the fault was live.

### In practice

A switch port reports "up" and the user complains of slow, unreliable access. The counters tell the story:

```text
show interfaces GigabitEthernet1/0/12 counters errors
```

If the CRC column climbs between two readings a minute apart, frames are being damaged on the way in. Reseat or replace the patch cable, and check the speed and duplex on both ends: a port set to full duplex facing a device set to half duplex produces exactly this pattern. If the counters stay at zero, the cable is not the cause, and you move on to the VLAN, the address and the gateway.

### Common mistakes

- Relying on the user's description without checking the device yourself.
- Looking only at current state and missing a flapping link in the logs.
- Clearing interface counters before recording them.
- Testing with ping only, then missing a blocked application port.

### Key ideas

- Collect exact symptoms, times and patterns from the user, then confirm them yourself.
- Check the client's address, mask, gateway and DNS server first, then the switch port's status, errors and learned MAC addresses.
- Logs only help when device clocks are synchronised and correct.
- A fault you can reproduce can be tested and proven fixed. For an intermittent one, gather data over time.
- Each tool answers one question. Test with the same protocol and port the real service uses.

### Key terms

- **Symptom**: what a user or tool observes going wrong.
- **Reproduce**: to make a fault happen again on demand so it can be studied.
- **Error counters**: per-interface counts of bad frames, drops and collisions.
- **Intermittent fault**: a problem that comes and goes.
- **NTP**: Network Time Protocol, used to keep device clocks synchronised.

## Lesson 4: Test hypotheses safely

By now you have a theory. The next question is how to test it without causing a second outage. A good test is quick, tells you something definite, and can be undone. The worst outcomes in troubleshooting come not from the original fault but from a confident engineer changing a core device in business hours to check an idea. This lesson covers how to write a theory so it can be tested, why to prefer read-only checks, how to make a change you can reverse, and when to hand the problem on. By the end you should be able to plan a test and a rollback before you type a configuration command.

### Write the theory as a prediction

A theory such as "something is wrong with the trunk" cannot be tested, because nothing could contradict it. Write it as a prediction: "If VLAN 20 is missing from the trunk to the distribution switch, hosts in VLAN 20 will not reach their gateway, and hosts in VLAN 10 on the same switch will be unaffected." Now the theory says what you should see if it is right and what you should see if it is wrong. A test that can show the theory false is a good test, and disproving a theory is progress, because it removes a suspect.

### Prefer read-only tests

Many tests change nothing: `show` commands, pings, traces and packet captures only observe. Do these first, and leave configuration changes until the observations leave no doubt. A read-only test cannot make the fault worse, and it often answers the question completely. To test the missing-VLAN prediction, you only need to look at the trunk:

```text
show vlan brief
show interfaces trunk
```

`show vlan brief` lists the VLANs the switch knows and the ports assigned to them. `show interfaces trunk` lists each trunk port, the VLANs it is allowed to carry, and which of them are active. If VLAN 20 is absent from the allowed list on the uplink, the prediction holds.

### Change one thing, then retest

When a read-only test points to a fix, make one change, and test the result. If the fault goes away, you know that change fixed it. If it does not, you know that change was not the cause, and you can undo it before trying the next. Change several things together and you lose both pieces of knowledge. Keep a note of each change and its result, since the order of events is easy to forget during a long incident.

### Know how to undo it before you start

Before you change a device, decide how you will put it back. Save the current configuration to a file or to startup configuration so that you have a known-good copy, and write down the exact command that reverses the change. On Cisco IOS, `copy running-config startup-config` saves the active configuration so it survives a reload, and `reload in 10` schedules a reload ten minutes ahead, which restores the saved configuration if a change cuts you off from the device. Cancel it with `reload cancel` once you have confirmed the change is safe. Some platforms offer a timed commit, in which a change is rolled back automatically unless you confirm it. These safety nets are cheap compared with a trip to a locked wiring cupboard.

### Mind the blast radius

The **blast radius** is the amount of the network a change could affect if it goes wrong. Changing the port of one user has a small radius. Changing a core switch affects every user behind it. Work on the smallest affected device you can, test on the affected host first, and when the change touches shared equipment, do it in a **maintenance window**, an agreed time when interruption is acceptable. If the fault is serious enough that you cannot wait, say so to the people who will be affected before you start, and have a way back ready.

### Escalate with evidence

Not every fix is yours to make. If the cause lies on equipment you cannot access, or needs a skill you lack, **escalate**: hand it to the right person with your problem statement, the tests you ran, the results, and a timeline. A well-written escalation lets the next engineer begin where you ended instead of starting again, and shows which causes have already been ruled out. Include the exact commands and their output where you can, because the person you hand over to may see something in the detail that you missed. Say what you would try next and why, so the handover carries your reasoning as well as your results.

### In practice

The missing-VLAN theory is confirmed: `show interfaces trunk` shows the uplink Gi1/0/48 allowing VLANs 10 and 30 only. Save the configuration, make a single change, then retest from a VLAN 20 host:

```text
copy running-config startup-config
configure terminal
 interface GigabitEthernet1/0/48
  switchport trunk allowed vlan add 20
 end
show interfaces trunk
```

The word `add` matters. `switchport trunk allowed vlan 20` without it replaces the whole list, so VLANs 10 and 30 would be removed from the trunk and a one-VLAN fault would become a three-VLAN outage. After the change, `show interfaces trunk` should list 10, 20 and 30, and a ping from a VLAN 20 host to its gateway should succeed. If it does not, the theory was incomplete and you look for the next cause, having changed only one thing.

### Common mistakes

- Making changes when a read-only test would answer the question.
- Replacing a trunk's allowed VLAN list instead of adding to it.
- Not saving the configuration or noting how to undo the change.
- Keeping a change that did not help, so later faults are harder to understand.

### Key ideas

- Write a theory as a prediction that a test could prove wrong.
- Read-only commands come first because they cannot make the fault worse.
- Change one thing, retest, and keep notes of the before and after.
- Save the configuration and know the rollback before changing anything. Use a scheduled reload or timed commit as a safety net where available.
- Limit the blast radius, use maintenance windows for shared equipment, and escalate with your evidence.

### Key terms

- **Hypothesis**: a testable theory of the cause.
- **Rollback**: returning a device to its previous configuration.
- **Blast radius**: the amount of the network a change could affect if it goes wrong.
- **Maintenance window**: an agreed time when changes are allowed.
- **Trunk**: a switch link that carries the traffic of several VLANs, each frame tagged with its VLAN number.

## Lesson 5: Document findings and fixes

The work is not finished until it is written down. An undocumented fix helps only the engineer who made it, only until they forget the details, and a fault without a recorded cause returns. Documentation protects the next engineer, and it protects you, because it shows what you did and why. This lesson covers what to write during an incident, what a closing note contains, what to update afterwards, and how to review a major incident without blaming anyone. By the end you should be able to write a closing ticket note that someone else could act on.

### Keep a running log while you work

Write as you go, not afterwards. Memory is unreliable after a long incident, especially about order and times. A line in the ticket for each step is enough: the time, what you checked, what you saw, and what you changed. Those few lines become the timeline for the closing note, the evidence for an escalation, and the answer if someone later asks what was done. They also stop you repeating a test you forgot you had run. If you work in a shared chat channel during a big incident, the channel history can serve as the log, as long as someone copies the key points into the ticket afterwards.

### What a good closing note contains

A closing note answers five questions for a reader who was not there. What was the **symptom** and who was affected? What was the **cause**? What was the **fix**, and when was it applied? How was the fix **verified**? What should change to prevent a repeat? Written factually, it takes five minutes. Compare "fixed" (no use to anyone) with a note that gives the cause, the command used, the time and the check. The reader is often a manager who needs to know the impact, a colleague who meets the same fault in six months, or an auditor asking what changed on a device, and one clear note serves all three.

### Record the root cause, not only the fix

The **root cause** is the underlying reason for the fault, as opposed to the symptom you removed. "Rebooted the switch" restores service but says nothing about why it failed, and the same fault will return. "The trunk lacked VLAN 20 after the switch was replaced on 16 December, because the replacement checklist did not include trunk VLANs" names a cause someone can prevent. When you cannot find the root cause, say so, and describe what you did to restore service and what you suspect. That is honest and still useful, and it flags the problem for follow-up.

### Be factual about what you know

Write what you observed, and mark theories as theories. "The trunk allowed list was 10,30 (from `show interfaces trunk`)" is an observation. "Probably a faulty module" is a guess, and the note should say so. Mixing the two leads later readers to treat a guess as established. A useful habit is to put words such as "observed", "suspected" and "confirmed by test" next to each statement, so that a reader can see how much weight it can carry. If a test later disproves a suspicion, update the note instead of leaving it to mislead. Avoid blaming a person in the text. Describing the process gap ("the checklist had no step for trunks") is accurate and gets fixed. Naming who forgot is neither.

### Update the records that the fault proved wrong

Troubleshooting often reveals that the real network differs from its documentation: a cable on a different port, a VLAN nobody had listed, a device missing from the inventory. Correct the network diagram and the inventory while the detail is fresh. A drawing that disagrees with the network is worse than none, because the next engineer will trust it. Also add a short entry to the **knowledge base**, a searchable collection of past problems and solutions, listing the symptoms people will search for and the fix. When the same fault returns, the knowledge base turns an hour of investigation into a few minutes. If the fix is a repeated task, turn it into a **runbook**, written steps for handling a known type of problem.

### Review larger incidents without blame

After a serious outage, hold a **blameless review**. The group asks what happened and in what order, what helped and what slowed things down, and what to change in monitoring, process or design so that the same cause cannot recur. Blameless does not mean unaccountable: it means assuming that people acted sensibly with the information they had, and looking for what the system made easy to get wrong. The output is a short list of actions with owners, not a verdict. Typical actions are a new alert that would have caught the fault sooner, a step added to a checklist, a design change that removes a single point of failure, or a gap in the documentation that slowed the diagnosis. Check afterwards that the actions were actually done, since a review that changes nothing only repeats the incident later.

### In practice

A closing note for Priya's neighbour's outage, written so that anyone could act on it:

```text
Summary: Second floor VLAN 20 users had no connectivity from 08:30 to 10:15.
Cause:   VLAN 20 was missing from the trunk Gi1/0/48 allowed list after the
         switch replacement on 16 Dec. VLAN 10 was unaffected.
Fix:     Added VLAN 20 to the allowed list at 10:10 (switchport trunk
         allowed vlan add 20). Configuration saved.
Checked: Hosts in VLAN 20 reach the gateway and the intranet. Other VLANs
         unaffected.
Follow-up: Add a trunk VLAN check to the switch replacement checklist.
```

Notice that the note gives the time window, names the cause and the exact command, states what was checked afterwards, and ends with an action that prevents a repeat. A reader can act on every line.

### Common mistakes

- Writing "fixed" with no cause or verification.
- Documenting only after the incident, from memory.
- Leaving diagrams and inventories out of date after finding a difference.
- Blaming a person in the write-up instead of describing the process gap.

### Key ideas

- Keep a running log with times as you work, so that the timeline and the evidence exist when you need them.
- A closing note gives the symptom and scope, the cause, the fix, how it was verified, and a follow-up.
- Record the root cause so that the fault can be prevented, and say plainly when you do not know it.
- Separate observations from theories, and describe process gaps, not people.
- Correct diagrams and inventories, add to the knowledge base, and review big incidents without blame.

### Key terms

- **Root cause**: the underlying reason for the fault, not just its symptom.
- **Knowledge base**: a searchable collection of past problems and solutions.
- **Blameless review**: a post-incident review focused on process, not on fault.
- **Runbook**: written steps for handling a known type of task or problem.
- **Timeline**: the ordered record of what happened and what was done, with times.
