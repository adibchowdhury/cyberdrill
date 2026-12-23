# Module 20: Firewalls

A firewall is the most familiar network control, and one of the most misconfigured. Over the years rules pile up, nobody remembers why they exist, and a single "allow any any" can undo the rest. This module teaches how firewalls decide what to allow, how stateful inspection and next-generation firewalls differ, how rule order, default deny and least access work, how to review and clean up an old rule base safely, and how to use firewall logs to see what is happening. It focuses on defence: designing, auditing and monitoring rules on networks you are responsible for.

## Lesson 1: How firewalls decide: packet filtering and state

Every network has the same awkward problem: the computers you want to protect also have to talk to other computers. Staff must reach websites, customers must reach your web server, and none of that should give a stranger on the internet a way in. A firewall is the part of the network that makes the decision, packet by packet or connection by connection, about what may pass. By the end of this lesson you should be able to read a firewall rule, explain why modern firewalls keep a table of connections, and say what a firewall can and cannot see.

Throughout this module we follow one small example. Brightwater Clinic has about forty staff. Their office network uses the addresses 192.0.2.0/24, their public web server is 198.51.100.10 and their mail server is 198.51.100.20. These addresses come from ranges that are reserved for use in documentation, so they are safe to print in examples. A stranger on the internet appears as 203.0.113.50.

### What a packet filter looks at

Data crosses a network in small units called **packets**. Each packet carries a header, which is like the writing on an envelope, and the header says where the packet came from, where it is going and what kind of conversation it belongs to. A basic firewall, called a **packet filter**, reads only that header and compares it with a list of rules. Five pieces of information are normally enough to describe a rule: the **source address**, the **destination address**, the **protocol** (TCP, UDP or ICMP, the family a packet belongs to), the **source port** and the **destination port**. A port is a number that tells the receiving computer which program a packet is for. Web servers listen on port 443 for secure web traffic, mail servers on port 25 for incoming mail, and the remote administration tool SSH on port 22.

Each rule also has an **action**. **Allow** (some products say accept or permit) lets the packet through. **Deny** stops it. A deny can be done in two ways, and the difference matters. **Drop** discards the packet and says nothing, so the sender just waits and eventually gives up. **Reject** discards it and sends an error back, so the sender learns at once that the door is closed. Drop tells an outsider nothing about what is behind the firewall, so it is the usual choice towards the internet. Reject is kinder inside the company, where you would rather a mistyped address fail in a second than hang for a minute.

Read a rule as a sentence: if every field matches this packet, take this action. Here is Brightwater's first rule table. The last line is the safety net, and Lesson 3 explains why it matters.

```text
#  Source           Destination      Proto  Dst port  Action
1  192.0.2.0/24     198.51.100.10    TCP    443       Allow
2  192.0.2.0/24     198.51.100.20    TCP    25        Allow
3  Any              Any              Any    Any       Deny
```

### The reply problem and the state table

Rule 1 lets a staff computer send a packet to the web server on port 443. Now think about the web server's answer. The reply travels the other way, from 198.51.100.10 back to the staff computer, and it does not come from port 443 on the staff computer's side. The computer picked a temporary, high-numbered port for this conversation, say 51234, and the reply goes back to that port. A filter with no memory, called a **stateless** filter, sees the reply as a brand new packet from a server to a high port on an office computer. Rule 1 does not match, and rule 3 denies it. To make web browsing work, the administrator would have to add a rule allowing replies from anywhere on port 443 to any high port. That rule is both awkward and dangerous, because an attacker can aim packets at the same wide-open range.

A **stateful** firewall solves this by remembering. When the staff computer's first packet goes out and a rule allows it, the firewall writes an entry in its **state table**, also called the connection table. The entry records both ends, the ports and the protocol. When a packet arrives, the firewall first asks whether it belongs to a conversation in the table. If it does, the packet is allowed with no further rule. If it does not, the packet is checked against the rules, and by default a packet that nobody asked for is dropped. The result is the behaviour you want: inside computers can start conversations and get answers, and outsiders cannot start conversations towards the inside.

For TCP, the firewall watches the three-step handshake that opens a connection and the exchange that closes it, so it knows when a conversation has really begun and ended. UDP and ICMP have no handshake, so the firewall treats a first packet and a matching answer as a pretend connection, and forgets it after a timeout. The timeouts differ between products, which is one reason an unusual application can behave differently on different firewalls.

### Where firewalls sit

A **network firewall** is a device, or a virtual machine, placed between two parts of a network, for example between the office and the internet, or between the office and the server room. A **host-based firewall** runs on a single computer and protects only that computer. Examples are the firewall built into Windows, `nftables` and `iptables` on Linux, and `ufw`, a simpler front end for them. Cloud platforms offer **security groups**, which are firewall rules attached to virtual machines. Each kind has a use. A network firewall protects many machines with one set of rules. A host firewall still protects a laptop on a café network, and it limits what an attacker can reach once inside, which is why defence in depth uses several layers.

Every firewall has a boundary to what it can do. It controls only traffic that passes through it, so two computers in the same flat network talk to each other without it. It cannot read encrypted content, because the contents are scrambled, unless it is set up to decrypt it, which Lesson 2 covers. And it judges where a connection goes, not what the program does inside it: a connection to port 443 that carries stolen data looks just like a normal visit to a website.

### In practice

On a Linux host, `nftables` expresses a stateful policy as a small ruleset file. The `ct state` line is the state table at work, and the `policy drop` setting is a default deny, an idea Lesson 3 explains. The file lists SSH on port 22 so that you do not lock yourself out of a remote server:

```text
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    ct state invalid drop
    iif lo accept
    tcp dport 22 accept
  }
}
```

Check the file for mistakes before loading it, then load it and read back what is active:

```bash
sudo nft -c -f /etc/nftables.conf
sudo nft -f /etc/nftables.conf
sudo nft list ruleset
```

`-c` only checks the syntax and changes nothing. `established,related` means replies and closely linked connections, `invalid` means packets that fit no known conversation, and `iif lo` allows the computer to talk to itself.

On Windows, this shows whether the firewall is on for each network profile and what happens to traffic that no rule covers:

```powershell
Get-NetFirewallProfile | Format-Table Name, Enabled, DefaultInboundAction, DefaultOutboundAction
```

On a default Windows install, inbound traffic with no matching rule is blocked and outbound traffic with no matching rule is allowed. That second half surprises many people and is the subject of the mistakes below.

### Common mistakes

- Thinking a firewall is only a perimeter device. Host firewalls and internal segmentation stop an attacker moving sideways.
- Assuming "stateful" means "safe". It controls connections, not what the application does inside them.
- Setting a drop policy on a remote server without first allowing your own management connection, which locks you out.
- Forgetting that outbound rules exist. Controlling outbound traffic limits data theft and malware calling home.

### Key ideas

- A packet filter checks each packet's addresses, protocol and ports against rules, and each rule ends in allow or deny.
- A stateless filter has no memory, so replies need their own wide rules. A stateful firewall records connections in a state table and allows replies automatically.
- Drop is silent, reject sends an error back.
- Firewalls come as network devices, host software and cloud security groups, and a layered defence uses more than one.
- A firewall controls only what passes through it, and it cannot read encrypted content unless it decrypts it.

### Key terms

- **Packet filter**: a firewall that decides packet by packet using addresses, protocol and ports.
- **Stateful inspection**: tracking connections so that replies are allowed automatically.
- **State table**: the firewall's record of active connections.
- **Drop / reject**: discard silently, or discard and notify the sender.

## Lesson 2: Next-generation firewalls and application control

The first lesson described a firewall that judges traffic by address and port. That worked when each program had its own port, so port 25 meant mail and port 80 meant the web. Today nearly everything travels over web ports, because they are allowed almost everywhere. File sharing, video calls, remote-control tools and an attacker's stolen data can all arrive over port 443. A firewall that only reads the port cannot tell them apart. This lesson covers the next-generation firewall, the kind built to look further into traffic, what it can see, what it costs and where it still falls short.

### Why ports stopped being enough

Imagine Brightwater's rule that lets staff reach the internet on port 443. A receptionist uses it to open the patient booking site. A curious employee uses it to run a peer-to-peer file-sharing program, and a piece of malware uses it to send a stolen file to 203.0.113.50. For a port-based firewall all three are identical: TCP, destination port 443, allowed. The firewall did its job exactly as written, and the rule was still too weak. To make better decisions, the firewall has to understand what is inside the traffic.

### What a next-generation firewall adds

A **next-generation firewall (NGFW)** does everything a stateful firewall does and adds several kinds of awareness. The feature names differ between vendors, so look for the idea, not the label.

**Application identification** recognises the application from the way it behaves and what it sends, not from the port. The firewall may notice, for example, the distinctive opening exchange of a particular file-sharing program. A rule can then say "allow web browsing, block peer-to-peer file sharing", and it holds even though both use port 443. **User and group awareness** ties the rule to a person's identity from the company directory, such as Active Directory, rather than to an IP address. If the Finance team's computers get new addresses, the rule keeps working, and the log shows a name, not just a number. **URL and category filtering** blocks or allows websites by type, such as gambling or known malware sites. **Malware scanning** inspects files as they cross the firewall.

An **intrusion prevention system (IPS)** compares traffic with a database of known attack patterns, called signatures, and with unusual behaviour, and it can block a match. Module 21 covers IDS and IPS in depth. The point here is the risk: a signature can match harmless traffic by mistake, which is a **false positive**, and blocking it breaks something a user needed. For that reason an IPS profile is usually started in detect-only mode, where it records what it would have blocked, and switched to blocking once the matches have been checked.

### Looking inside encrypted traffic

Most web traffic is encrypted with TLS, so a firewall that wants to see applications, files or attack patterns inside it must decrypt it first. This is called **TLS inspection**. The firewall sits in the middle of the connection. It ends the browser's encrypted connection, reads the content, starts a second encrypted connection to the real website and passes the content along. To make the browser accept this, the firewall presents certificates signed by the firewall's own certificate authority, and the company has to install that authority as trusted on every managed device. Otherwise users see certificate warnings for every site.

Decryption has real costs. It uses a lot of processing power, so a firewall can slow down or need to be bigger. It exposes private information, because the firewall can now read what staff do online, which raises privacy and legal questions that need a clear policy and a notice to staff. For those reasons, inspection is normally skipped for sensitive categories such as online banking and health sites, and some applications refuse to work through it. Traffic that is not decrypted still gets judged on the weaker information that stays visible, such as the destination name.

### A different tool: the web application firewall

A **web application firewall (WAF)** is easy to confuse with an NGFW and does a different job. It sits in front of one web application and understands HTTP, the language of the web, in detail. It looks for attacks aimed at the application itself, such as SQL injection, which tricks a database into running an attacker's commands, and cross-site scripting, which gets a user's browser to run an attacker's script. Brightwater's public booking site would sit behind a WAF, in addition to the network firewall. A WAF can buy time while a flaw in the code is fixed, but it does not replace fixing the code.

### What an NGFW still misses

Do not treat an NGFW as a complete answer, because every one of its checks has a gap. It cannot see inside traffic it does not decrypt. It misses new attacks that have no signature yet. And it cannot detect an attacker who signs in with a stolen, valid password and then behaves like a normal user. It is one layer of several. At Brightwater, that means the NGFW sits alongside the endpoint protection on each computer, the email filtering from Module 18 and the logging described in Lesson 5. If the NGFW misses something, another layer has a chance to catch it, and if one layer is switched off by mistake, the others still work.

### In practice

Write application-aware rules in plain words first, then translate them into the vendor's tool. The plain-language version is what you show an owner or an auditor:

```text
Allow  Group: Finance    ->  App: Banking portal    ->  Category: Financial  (decrypt: off)
Allow  Group: All staff  ->  App: Web browsing      ->  Category: Business   (decrypt: on)
Block  Any               ->  App: Peer-to-peer file sharing
```

Notice that the first rule turns decryption off for banking, which follows the privacy point above.

When you introduce an IPS profile, run it in detect mode for a week or two. Read what it would have blocked and ask whether each match was a real problem. Then turn on blocking for the signatures you trust, and leave the doubtful ones in detect mode. Keep the signature, application and URL databases updated, because an NGFW with old definitions slowly turns back into an ordinary packet filter.

### Common mistakes

- Turning on every feature at once and then disabling them all when users complain.
- Enabling TLS inspection without telling staff, or inspecting traffic that should be private.
- Trusting "application" labels blindly: attackers can disguise traffic, and unknown applications still need a decision.
- Treating a WAF as a reason not to fix vulnerable code.

### Key ideas

- Ports no longer tell you what traffic is, because many applications share port 443.
- An NGFW adds application, user, URL and malware awareness and an IPS to stateful filtering.
- IPS signatures can cause false positives, so start in detect mode.
- TLS inspection lets the firewall see inside encrypted traffic, at the cost of processing power, privacy questions and a trusted firewall certificate on every device.
- A WAF protects one web application from attacks such as SQL injection. It does not replace a network firewall or a code fix.
- An NGFW cannot see what it does not decrypt, does not know new threats and cannot spot misuse of valid credentials.

### Key terms

- **NGFW**: a firewall that adds application, user and threat awareness to stateful filtering.
- **IPS**: intrusion prevention system; detects and blocks known attack patterns.
- **TLS inspection**: decrypting and re-encrypting traffic so it can be scanned.
- **WAF**: web application firewall; filters HTTP traffic to protect a web app.

## Lesson 3: Rule ordering, default deny and least access

A firewall is only as good as its rules, and rules go wrong in a few predictable ways. The same three ideas prevent most of the damage: rules are read in order, everything not clearly allowed should be blocked, and every system should get only the access it needs. This lesson shows how a firewall reads its rules, why a single careless rule can cancel all the others, and how to build a rule base that you can still explain a year later.

### First match wins

A firewall reads its rules from the top down and stops at the first rule that matches the packet. Everything below that rule is ignored for that packet. This is the most important fact about rule bases, because it means order is part of the meaning. The same two rules in a different order can allow what you meant to block.

Look at two versions of the rules that guard Brightwater's web server, where Remote Desktop (port 3389) must be reachable only from the administrator's computer at 192.0.2.50. In the first version, an engineer added a temporary test rule at the top and never removed it.

```text
Bad order
1  Any            -> Any              Any    Allow   (temporary test)
2  Any            -> 198.51.100.10    3389   Deny

Better order
1  192.0.2.50     -> 198.51.100.10    3389   Allow   (admin jump host, ticket CHG-1234, owner: IT Ops)
2  Any            -> 198.51.100.10    3389   Deny    log
3  Any            -> Any              Any    Deny    log
```

In the bad version, every packet matches rule 1, so rule 2 is never reached and the web server's Remote Desktop is open to the world. Rule 2 is **shadowed**: an earlier, broader rule covers it so that it can never match. A **redundant** rule duplicates another, and **overlapping** rules partly cover the same traffic, which makes the result hard to predict. In the better version, the specific allow comes first, then a deny for everyone else, then a final catch-all.

### Default deny

The last line of the better version is the **default deny**, also called implicit deny: anything that is not explicitly allowed is blocked. It is the safe starting point because it reverses the question you have to answer. Without it you must think of every dangerous thing and block it, and you will miss one. With it, you list what is needed, and everything you forgot stays closed. Many firewalls have an invisible deny at the end of the rule list, and it is still worth writing it as an explicit rule with logging turned on, so that blocked traffic shows up in the logs and the intent is visible to the next person.

Default deny is the right base for inbound traffic. It is also a good target for outbound traffic, although it takes more work. A server that should never start connections to the internet can be allowed to reach only its update server, and then malware on that server cannot call home. Outbound default deny is usually introduced one zone at a time.

### Least access

**Least access** is the network version of least privilege: each rule allows only the source, destination, protocol and port that the job needs. A rule for the mail server should say TCP port 25 to 198.51.100.20, not every port to the whole 198.51.100.0/24 range. Prefer one named host or a named group over a subnet, and a subnet over "any".

Some rules are risky enough to look for on sight. An **any-any** rule has "any" as both source and destination. "Any" as the source of an inbound rule opens a service to the whole internet. Wide port ranges and "all ports" to a server expose services nobody knew were running. Management protocols such as RDP (3389), SSH (22), SMB file sharing (445) and Telnet (23) open to the internet are among the most attacked services there are, and they should be reachable only from a small trusted source, such as an administrator's computer or a VPN.

### Building a readable rule base

A sensible order, from top to bottom, is: first the specific deny rules for known-bad traffic and the anti-spoofing rules, then the specific allow rules grouped by zone or application, and finally the deny-and-log rule. **Anti-spoofing** means blocking packets that claim an impossible source. A packet arriving from the internet whose source is a private address from RFC 1918, such as 10.1.2.3, or whose source is your own internal range, cannot be genuine, because the internet does not route private addresses and nobody outside is on your inside.

Writing rules is easier after **segmentation**, which means dividing the network into zones such as the office computers, the servers, a DMZ (the exposed zone that holds public servers), guest Wi-Fi and the management network. Rules between a few well-defined zones are shorter and easier to explain than one rulebook for a flat network. Module 22 covers segmentation in detail.

Finally, every rule needs a label that answers four questions: who owns it, why it exists, which ticket approved it and when it should expire. In the good example above, the comment on rule 1 does this. A rule with no label becomes a rule nobody dares to delete.

### In practice

Here is a narrow Windows rule that allows Remote Desktop to one server, but only from the management subnet. Each option does one thing: the direction, the protocol and port, who may connect, and the action.

```powershell
New-NetFirewallRule -DisplayName "Allow RDP from admin subnet" `
  -Direction Inbound -Protocol TCP -LocalPort 3389 `
  -RemoteAddress 192.0.2.0/24 -Action Allow
```

To confirm what the rule really contains, read it back and check its address filter:

```powershell
Get-NetFirewallRule -DisplayName "Allow RDP from admin subnet" | Get-NetFirewallAddressFilter
```

Before you switch a firewall to default deny, try it in a lab or in a maintenance window, and keep a way in that does not depend on the firewall, such as the server's console. Otherwise one missing allow rule can lock you out of the device you need to fix it.

### Common mistakes

- Adding a broad "temporary" allow rule and never removing it.
- Putting an allow rule above a deny rule that was meant to apply first.
- Allowing a whole subnet when only one host needs access.
- Leaving rules with no comment, so nobody dares to remove them.

### Key ideas

- The first matching rule decides, so rule order is part of what a rule base means.
- Default deny blocks everything not explicitly allowed, and an explicit final deny rule with logging makes it visible.
- Least access allows only the needed source, destination, protocol and port.
- Look for any-any rules, internet-facing management ports, wide port ranges and shadowed or redundant rules.
- Put specific denies and anti-spoofing first, specific allows next and the catch-all deny last.
- Give every rule an owner, a reason, a ticket and, ideally, an expiry date.

### Key terms

- **First match**: the rule that decides is the first one that matches the packet.
- **Default deny**: block everything that is not explicitly allowed.
- **Any-any rule**: a rule with "any" as source and destination, usually far too broad.
- **Shadowed rule**: a rule that can never match because an earlier rule covers it.

## Lesson 4: Reviewing and cleaning up a rule base

A rule base is never finished. A project needs access, so a rule is added. The project ends and the rule stays. Staff leave, servers are retired, a supplier contract ends, and the rules that served them remain, often with a comment that says only "test". After a few years the firewall holds hundreds of rules, and no one can say which are safe to remove. This lesson teaches how to review a rule base with evidence, sort rules into groups, and change them without causing an outage.

### Why old rules are a risk

An unneeded rule is an opening that nobody is watching. If the server it pointed at has been replaced, the address may now belong to a different system. If the supplier is no longer under contract, their access still works. Beyond the direct risk, a bloated rule base is hard to understand, so mistakes hide in it, and audits take longer. Security standards expect a regular review: version 4.0 of the PCI DSS card payment standard, for instance, asks for the configuration of network security controls to be reviewed at least every six months. Many teams do it every quarter, and also after a merger, a major change or an incident.

### Start with evidence

Do not decide by reading rules and guessing. Export three things: the rule base itself, the **hit count** for each rule (how often it has matched traffic), and the logs. A rule with zero hits over a long period, such as six to twelve months, is a candidate for removal. It is only a candidate. Before you trust a zero, check when the counters were last reset, because a counter that was cleared last week proves nothing. Also ask whether the rule serves something rare, such as year-end processing, a yearly audit or a disaster recovery site that is meant to be quiet until the day it is needed.

Then sort every rule into one of a few groups: **needed** and correct, **too broad** (tighten it), **unused** (disable, then remove), **duplicate or shadowed** (merge or remove), **no owner** (find one, and if none can be found, treat it as unused) and **dangerous** (fix first). Start with the high-risk items: any-any rules, management ports open to the internet, rules for servers that no longer exist, rules for suppliers whose contract has ended, and rules that have no logging.

### Changing the firewall safely

A firewall change can take down a service for the whole company, so the cleanup follows ordinary **change management**: a written plan, an assessment of the risk, approval, a maintenance window, test steps, and a **rollback plan**, which is the exact steps to return to the previous working state. The most important safety rule is to **disable before you delete**. A disabled rule is out of action but still in the configuration, so if something breaks, you re-enable it in seconds. Watch the logs and the help desk for an agreed period, and delete only when no one has complained. Keep a backup of the configuration from before the change so that a full rollback is possible.

Work in small batches. If you disable fifty rules at once and a service fails, you do not know which rule it was. Disable a handful, test, wait and repeat. After each batch, test the services the business depends on: the web server, email, VPN, DNS, backups and monitoring.

Record what you did. The final record should state the policy, what was removed and why, and who owns each rule that remains. Many firewalls produce an analysis report that finds shadowed and unused rules, and keeping the configuration in a version-control system gives you a history of every change for free.

### A worked example

At Brightwater, the review finds this rule near the top of the list. It is the kind of finding a review exists to catch.

```text
Rule 214: Any -> 198.51.100.30, TCP 1-65535, Allow
Hits (12 months): 1,942,310 (mostly 445, 3389 from the internet)
Risk: High. All ports exposed; SMB and RDP reachable from the internet.
Proposal: Replace with TCP 443 from Any, plus TCP 3389 from 192.0.2.50 only.
Rollback: Re-enable rule 214 from backup config dated 2026-12-16.
Window: Saturday 02:00 to 04:00, change CHG-4019.
```

The hit count tells you the rule is heavily used, so you cannot simply delete it. The logs tell you what the use is: mostly traffic to ports 445 and 3389 from the internet, which looks like attackers probing for file sharing and Remote Desktop. So the correct fix is to replace the rule with two narrow ones. The owner of the server confirms that the website needs only port 443 and that the administrator connects from 192.0.2.50.

### In practice

Export the hit counts to a spreadsheet and sort twice: once by zero hits, and once by rules that contain "Any". Work down both lists. Before you remove a rule, ask the owner of the server or application, and use the logs to show that nobody uses it. After each change, run a short test of key services and note the result in the change ticket.

### Common mistakes

- Deleting dozens of rules in one change. Make small batches, so a failure is easy to trace.
- Trusting zero hits without checking when the counters were last reset or whether the rule serves a rare event, such as year-end processing or disaster recovery.
- Having no rollback plan or no saved copy of the old configuration.
- Cleaning up once and never reviewing again.

### Key ideas

- Old rules are unwatched openings, and large rule bases hide mistakes.
- Review on a schedule and after major changes, using the rule export, hit counts and logs as evidence.
- Sort rules into needed, too broad, unused, duplicate or shadowed, no owner and dangerous, and take the dangerous ones first.
- Disable before you delete, work in small batches and keep a backup and a rollback plan.
- Test the key services after each change and document the result.

### Key terms

- **Hit count**: the number of times a rule has matched traffic.
- **Rule review**: a periodic check that each rule is needed, correct and owned.
- **Change management**: the process of planning, approving, testing and recording a change.
- **Rollback plan**: the steps to return to the previous working state.

## Lesson 5: Logging and monitoring firewall activity

A firewall sees every connection that crosses it, which makes it one of the best witnesses a security team has. When something goes wrong, the first questions are who connected to what, when, and whether the firewall allowed it. If the firewall did not keep a record, those questions have no answer. This lesson explains what a log entry contains, what to log and where to send it, which patterns suggest an attack, and how to watch the firewall itself.

### What a log entry tells you

Each log entry is a short record of one connection or packet. A typical entry holds the time, the source and destination addresses and ports, the protocol, the rule that matched, the action taken (allow or deny) and how many bytes moved. A next-generation firewall often adds the user and the application. Together these answer the investigator's basic questions. Here is one deny entry from Brightwater's firewall, written in a simplified form:

```text
2026-12-21 03:12:07  DENY  TCP  203.0.113.50:44211 -> 198.51.100.10:3389  rule=Final-deny  bytes=0
```

Read it from left to right. At 03:12 a computer at 203.0.113.50 tried to open a Remote Desktop connection to the web server. No rule allowed it, so the final deny rule stopped it. One entry like this means little, because the internet constantly probes every public address. Many such entries, in a pattern, are the thing to look for.

### What to log, and where to send it

Logging everything is tempting but costly: the device slows down, storage fills and the important entries drown in noise. Choose on purpose. Log **denied** traffic, especially hits on the final deny rule, because it shows what outsiders and insiders are trying that you did not allow. Log **allowed** traffic on sensitive paths, such as inbound connections to servers and outbound connections from servers. A server that suddenly connects to an unfamiliar address on the internet deserves attention.

Do not leave the logs only on the firewall. An attacker who gains control of a device can wipe its local logs, and a full disk can silently stop logging. Send a copy to a central place in real time, usually by **syslog**, a standard way for devices to send log messages over the network, into a **SIEM**, a system that collects logs from many sources, correlates them and raises alerts. Central storage also lets you line up firewall events with logs from servers, the VPN and endpoints. That only works if the clocks agree, so every device should keep time with **NTP**, the standard network time protocol. Retention should be long enough for an investigation: incidents are often discovered weeks after they began, so a log that is kept for three days is of little use.

### Reading a pattern: a short walk-through

Suppose Brightwater's SIEM raises an alert at 03:30: 3,000 denied connections from 203.0.113.50 in ten minutes, all to port 3389, each on a different public address in the clinic's range. Three simple questions give a quick answer: where did it come from, what was it aimed at, and did it get through? The source is external. The destinations include servers that do not run Remote Desktop at all. Every attempt was blocked at the final deny rule, so nothing got through. This is a sweep from a stranger on the internet, and the right response is to note it, check that no attempt on the one address that does accept Remote Desktop succeeded, and consider blocking the source. If the same pattern showed up from an address that was **allowed** and was then followed by a successful sign-in, it would be a serious incident instead.

### Patterns worth alerting on

Alert on patterns, not on single packets, because a lone blocked packet is normal. Three of the patterns concern traffic coming in. Many denied connections from one source to many ports on one host is a **port scan**, where an intruder looks for open services. Many denied connections from one source to one port on many hosts is a **sweep**, which looks for any machine offering a single service, such as Remote Desktop. Repeated blocked or failed attempts on RDP or SSH from one address look like password guessing, and are worth a closer look if one of them ever succeeds.

Three more concern traffic going out. A server that connects to an unusual country, or on a port it never normally uses, may be under someone else's control. Large transfers at odd hours can be data being taken out. And regular, evenly spaced connections to the same address, say one small connection every sixty seconds all night, may be **beaconing**: a compromised computer checking in with its controller to ask for orders. The last pattern is not about traffic at all. Any change to the firewall's own rules should raise an alert, because an attacker who gets in may open a door for later.

Many compromises are first seen not as a blocked attack but as strange outbound traffic, so ignoring outbound logs is a costly habit. The firewall logs are also useful after the alert: if a computer is found infected, you can search for every connection it made before it was caught, to see what it reached and how much data left.

### Watching the firewall itself

The firewall is a high-value target, because whoever controls it controls the network's doors. Monitor its own health and administration: failed and successful administrator logins, configuration changes, high CPU, and a state table that is nearly full, which can mean an attack or a misconfiguration. Restrict management access to a dedicated management network and require multi-factor authentication for administrators. Send the firewall's administration events to the same central place as its traffic logs, so that a change made at 02:00 by an account that is normally idle is noticed by someone who is not the person who made it.

### In practice

On a Linux host with a default-drop policy, you can log the packets that reach the end of the chain. The `limit` keeps the log from flooding, and packets above the limit are still dropped by the policy. Then you read the entries from the kernel log:

```bash
sudo nft add rule inet filter input limit rate 5/minute log prefix "nft-drop: " counter
sudo journalctl -k --since "1 hour ago" | grep nft-drop
```

The `prefix` text makes the entries easy to search for.

The Windows firewall can log dropped packets to a file. `-LogBlocked True` turns that on for the three profiles (Domain, Private and Public), and the file name shown is the default location Microsoft documents. Read the end of the file to see the entries, which record the date, time, action, protocol, and source and destination addresses and ports:

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -LogBlocked True -LogFileName "%systemroot%\system32\LogFiles\Firewall\pfirewall.log"
Get-Content "$env:SystemRoot\System32\LogFiles\Firewall\pfirewall.log" -Tail 20
```

When an alert arrives, a quick set of questions gets you a first answer. Is the source internal or external? Is the destination a server that should receive this? Was the traffic allowed or blocked? Has the same source appeared in other logs, such as the VPN, a web server or the endpoint protection? Finally, feed what you learn back in. Review the top blocked sources and ports every week, and the rules with no hits every month, and use both lists in the next rule review from Lesson 4.

### Common mistakes

- Logging only to the firewall itself, where an attacker or a full disk can erase it.
- Alerting on every blocked packet. The internet is noisy; alert on patterns and on successful connections that should not exist.
- Ignoring outbound logs. Many compromises are first seen as strange outbound traffic.
- Not watching changes to the firewall configuration.

### Key ideas

- A log entry records time, addresses, ports, protocol, rule, action and bytes, and sometimes the user and application.
- Log denied traffic and allowed traffic on sensitive paths, and send copies to a central syslog server or SIEM with synchronised clocks.
- Alert on patterns such as scans, sweeps, repeated attempts on RDP or SSH, odd outbound traffic, beaconing and rule changes.
- Watch the firewall's own logins, configuration changes and health, and protect its management access.
- Keep logs long enough to investigate an incident discovered weeks later.

### Key terms

- **Syslog**: a standard protocol for sending log messages to a central server.
- **SIEM**: a system that collects, correlates and alerts on logs from many sources.
- **Port scan**: probing many ports on a host to find open services.
- **Beaconing**: regular, repeated connections from a compromised host to its controller.
