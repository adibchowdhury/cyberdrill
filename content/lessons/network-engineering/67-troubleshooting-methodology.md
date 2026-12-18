# Module 67: Troubleshooting Methodology

Experienced engineers fix network problems quickly because they work in a fixed order, not because they guess well. This module covers a structured troubleshooting process, three ways to search a layered network, gathering information and reproducing a fault, testing ideas without making things worse, and writing up what you found. Addresses and device names are invented examples from documentation ranges.

## Lesson 1: A structured troubleshooting process

A process keeps you from jumping to a fix before you understand the fault. It also lets a colleague pick up where you stopped.

### Key ideas
- **A common sequence.** Identify the problem, establish a theory of probable cause, test the theory, establish a plan of action, implement the fix (or escalate), verify full functionality, and document. Other frameworks use different names, but the order is the same: understand, hypothesise, test, fix, verify, record.
- **Define the problem first.** "The network is down" is a report, not a problem statement. A useful statement names who is affected, what fails, since when, and what still works.
- **Ask what changed.** Many faults follow a change: a new switch configuration, a firewall rule, a cable move, an upgrade. Change records and logs are often the fastest lead.
- **Scope the impact.** One user, one VLAN, one site or everyone? The size of the group points to a cause: a single cable, a switch, a router or a shared service such as DNS.
- **Change one thing at a time.** If you change three settings and the fault disappears, you do not know which one fixed it, and you may have broken something else.
- **Verify, then confirm with the user.** A fix is not done until the original symptom is gone and nearby services still work.

### In practice
A user says "the internet is broken". Turn it into a problem statement by asking questions:

```text
Who is affected?       Only Priya, or the whole second floor?
What fails?            Web pages, email, or everything?
Since when?            This morning at 08:30?
What still works?      Can she open the shared drive on the LAN?
What changed?          New laptop dock installed yesterday.
```

The answers narrow "broken" to "one laptop on the second floor cannot reach external websites since the dock was installed, but file shares work". That points toward the laptop, its dock or its address settings, not the whole network.

### Common mistakes
- Starting to change settings before you know what the problem is.
- Trusting the first report without checking it yourself.
- Changing several things at once and not recording any of them.
- Declaring success without asking the user to confirm.

### Key terms
- **Problem statement**: a precise description of who, what, when and what still works.
- **Probable cause**: your best current theory of what is wrong, to be tested.
- **Escalation**: handing the problem to someone with more access or skill, with your notes.
- **Change record**: a log of planned and completed changes to the network.

## Lesson 2: Top-down, bottom-up and divide-and-conquer

You usually cannot check everything, so you choose where to start. Three common approaches use the layered model.

### Key ideas
- **Bottom-up.** Start at the physical layer and move up: cable and link light, then switch port and VLAN, then IP address and routing, then the application. It is thorough and suits suspected hardware or cabling faults.
- **Top-down.** Start at the application and move down. If the browser fails, check the application, then name resolution, then connectivity, then the link. It suits problems that affect one application.
- **Divide and conquer.** Start in the middle, usually with a ping to the default gateway or a known remote address, and move up or down depending on the result. It is often the quickest for experienced engineers.
- **Follow the path.** For a fault between two hosts, trace the real path hop by hop: host, switch, router, firewall, server. Find the first point where traffic stops.
- **Compare with a working case.** A working host on the same switch or VLAN is a baseline. The difference between it and the failing host is often the cause.
- **Substitute.** Swapping a cable, port or device with a known-good one is a valid test when it can be done safely.

### In practice
Divide and conquer for a host that cannot reach a website:

```bash
ping -c 3 192.0.2.1        # default gateway
ping -c 3 198.51.100.10    # remote address by IP
ping -c 3 www.example.com  # remote address by name
```

If the gateway fails, work down: link, VLAN, address. If the gateway and the remote IP work but the name fails, work up: DNS. Each ping removes half of the possible causes.

### Common mistakes
- Always using the same method, even when the symptoms point elsewhere.
- Testing by name only, so a DNS fault looks like a connectivity fault.
- Skipping the cable and port check because the problem "must be software".
- Not comparing with a similar working device.

### Key terms
- **Bottom-up**: troubleshooting from the physical layer toward the application.
- **Top-down**: troubleshooting from the application toward the physical layer.
- **Divide and conquer**: starting at a middle layer and moving in the direction the result suggests.
- **Baseline**: a known-good state used for comparison.

## Lesson 3: Gather information and reproduce

Facts come before theories. Collect evidence from the device and the user, and try to make the fault happen on demand.

### Key ideas
- **Collect symptoms.** Exact error messages, times, affected applications and any pattern, such as "only at lunchtime" or "only on wireless".
- **Check the basics.** Link state, IP address, default gateway and DNS server on the client. Many faults are a wrong address, an expired lease or a disconnected cable.
- **Read device state.** Interface status and error counters, the ARP and MAC tables, the routing table, and recent log messages.
- **Use logs with the time.** Correct, synchronised clocks let you line up a user's report with a log entry on another device.
- **Reproduce the fault.** If you can trigger it, you can test a fix. If it is intermittent, capture data over time with monitoring or a packet capture, and note when it happens.
- **Do not trust one tool.** A passing ping shows ICMP works, not that the application does. Confirm with a test that uses the same protocol and port as the real service.

### In practice
Gather the basics on a Linux client and a Cisco switch:

```bash
ip addr show
ip route show
resolvectl status
```

```text
show interfaces GigabitEthernet1/0/12
show interfaces GigabitEthernet1/0/12 counters errors
show mac address-table interface GigabitEthernet1/0/12
show logging | include 1/0/12
```

An interface that is up but shows rising CRC errors points at a bad cable or a duplex mismatch. A missing MAC address means the switch has not heard from the device.

### Common mistakes
- Relying on the user's description without checking the device yourself.
- Looking only at current state and missing a flapping link in the logs.
- Clearing interface counters before recording them.
- Testing with ping only, then missing a blocked application port.

### Key terms
- **Symptom**: what a user or tool observes going wrong.
- **Reproduce**: to make a fault happen again on demand so it can be studied.
- **Error counters**: per-interface counts of bad frames, drops and collisions.
- **Intermittent fault**: a problem that comes and goes.

## Lesson 4: Test hypotheses safely

Each theory should be tested in a way that is quick, reversible and unlikely to cause a second outage.

### Key ideas
- **Write the hypothesis as a prediction.** "If the VLAN is missing on the trunk, hosts in VLAN 20 will not reach the gateway but hosts in VLAN 10 will." A good test can prove the theory wrong.
- **Prefer read-only tests first.** `show` commands, pings, traces and captures change nothing. Do them before you change any configuration.
- **Change one thing, then retest.** Make a single change, test the result, and keep notes of the before and after.
- **Know how to undo it.** Before a change, save the running configuration and write down the rollback command. On some platforms, use a timed commit or a scheduled reload as a safety net.
- **Mind the blast radius.** Work on the affected device and, if possible, in a maintenance window. Changing a core device in business hours to test a theory can turn one fault into many.
- **Rule things out.** A test that disproves a theory is progress. Record it so nobody repeats it.
- **Escalate with evidence.** If the fix needs access or skill you do not have, hand over your notes, tests and timeline, not just "it does not work".

### In practice
Test a missing-VLAN theory with read-only commands before touching anything:

```text
show vlan brief
show interfaces trunk
show interfaces trunk | include 1/0/48
```

If VLAN 20 is not in the allowed list on the trunk, save the configuration, add it, and retest from a VLAN 20 host:

```text
copy running-config startup-config
configure terminal
 interface GigabitEthernet1/0/48
  switchport trunk allowed vlan add 20
 end
```

The command is `add`, not a bare list. Without `add`, the new list replaces the old one and removes the other VLANs from the trunk.

### Common mistakes
- Making changes when a read-only test would answer the question.
- Replacing a trunk's allowed VLAN list instead of adding to it.
- Not saving the configuration or noting how to undo the change.
- Keeping a change that did not help, so later faults are harder to understand.

### Key terms
- **Hypothesis**: a testable theory of the cause.
- **Rollback**: returning a device to its previous configuration.
- **Blast radius**: the amount of the network a change could affect if it goes wrong.
- **Maintenance window**: an agreed time when changes are allowed.

## Lesson 5: Document findings and fixes

The work is not finished until it is written down. Documentation protects the next engineer, and you.

### Key ideas
- **Keep a running log.** Note the time, what you checked, what you saw and what you changed, as you go. Memory is unreliable after a long incident.
- **A good ticket update** states the symptom, the scope, the cause, the fix, and how you verified it.
- **Record root cause, not only the fix.** "Rebooted the switch" restores service but leaves the fault. "Trunk lacked VLAN 20 after a change on 16 December" lets someone prevent a repeat.
- **Update diagrams and inventories.** If you found that the real network differs from the drawing, correct the drawing.
- **Add to the knowledge base.** A short write-up of symptoms and the fix saves time when the problem returns.
- **Review afterwards.** For larger incidents, a blameless review asks what happened, what helped, and what to change in monitoring, process or design.
- **Be factual.** Write what you observed, not what you assumed. Mark theories as theories.

### In practice
A closing ticket note:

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

### Common mistakes
- Writing "fixed" with no cause or verification.
- Documenting only after the incident, from memory.
- Leaving diagrams and inventories out of date after finding a difference.
- Blaming a person in the write-up instead of describing the process gap.

### Key terms
- **Root cause**: the underlying reason for the fault, not just its symptom.
- **Knowledge base**: a searchable collection of past problems and solutions.
- **Blameless review**: a post-incident review focused on process, not on fault.
- **Runbook**: written steps for handling a known type of task or problem.
