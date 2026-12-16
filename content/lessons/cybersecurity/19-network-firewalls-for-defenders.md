# Module 19: Firewalls

A firewall is the most familiar network control, and one of the most misconfigured. Over the years rules pile up, nobody remembers why they exist, and a single "allow any any" can undo the rest. This module teaches how firewalls decide what to allow, how stateful inspection and next-generation firewalls differ, how rule order, default deny and least access work, how to review and clean up an old rule base safely, and how to use firewall logs to see what is happening. It focuses on defence: designing, auditing and monitoring rules on networks you are responsible for.

## Lesson 1: How firewalls decide: packet filtering and state

A firewall sits between networks, or on a single host, and decides for each packet or connection whether to allow or block it. The simplest firewalls look at one packet at a time. Modern ones remember connections.

### Key ideas
- A **packet filter** checks each packet on its own against a list of rules. A rule normally matches on **source address, destination address, protocol (TCP, UDP, ICMP), source port and destination port**, and has an **action**: allow (accept) or deny (drop or reject).
- A **stateless** filter has no memory. Return traffic must be allowed by its own rule, so you end up opening wide port ranges for replies, which is both awkward and risky.
- A **stateful** firewall keeps a **state table** (also called a connection table) of connections it has seen. When an inside host starts a connection, the firewall records it and automatically allows the replies. Unsolicited packets that match no known connection are checked against the rules or dropped.
- Stateful inspection tracks the TCP handshake and sequence. For connectionless protocols such as UDP and ICMP it infers a "connection" from addresses, ports and a timeout.
- **Drop** discards a packet silently. **Reject** discards it and sends an error back. Drop gives an outsider less information; reject is friendlier to internal users because they fail fast.
- Firewalls come in forms: a **network firewall** (an appliance or virtual device between zones), a **host-based firewall** (Windows Defender Firewall, `nftables`, `iptables`, `ufw`) and **cloud security groups**. Defence in depth uses more than one.
- A firewall can only control traffic that passes through it. It cannot see traffic inside one flat network segment, and it cannot read encrypted content unless it is set up to decrypt it.

### In practice
- Read a rule as "if all of these match, do this". A typical rule table looks like this (documentation addresses used):

```text
#  Source           Destination      Proto  Dst port  Action
1  192.0.2.0/24     198.51.100.10    TCP    443       Allow
2  192.0.2.0/24     198.51.100.20    TCP    25        Allow
3  Any              Any              Any    Any       Deny
```

- On a Linux host, `nftables` expresses a stateful rule like this. The `ct state` line is what makes it stateful:

```bash
sudo nft add table inet filter
sudo nft add chain inet filter input '{ type filter hook input priority 0; policy drop; }'
sudo nft add rule inet filter input ct state established,related accept
sudo nft add rule inet filter input tcp dport 22 accept
sudo nft list ruleset
```

- On Windows, list the host firewall profile settings with:

```powershell
Get-NetFirewallProfile | Format-Table Name, Enabled, DefaultInboundAction, DefaultOutboundAction
```

### Common mistakes
- Thinking a firewall is only a perimeter device. Host firewalls and internal segmentation stop an attacker moving sideways.
- Assuming "stateful" means "safe". It controls connections, not what the application does inside them.
- Setting a drop policy on a remote server without first allowing your own management connection, which locks you out.
- Forgetting that outbound rules exist. Controlling outbound traffic limits data theft and malware calling home.

### Key terms
- **Packet filter**: a firewall that decides packet by packet using addresses, protocol and ports.
- **Stateful inspection**: tracking connections so that replies are allowed automatically.
- **State table**: the firewall's record of active connections.
- **Drop / reject**: discard silently, or discard and notify the sender.

## Lesson 2: Next-generation firewalls and application control

Ports no longer tell you what traffic really is. Many applications use port 443, and attackers hide inside allowed ports. Next-generation firewalls look further into the traffic.

### Key ideas
- A **next-generation firewall (NGFW)** adds features on top of stateful filtering. Names vary by vendor, but common ones are **application identification**, **user identification**, an **intrusion prevention system (IPS)**, URL and category filtering, malware scanning and **TLS inspection**.
- **Application control** identifies the application from its behaviour and content rather than the port, so a rule can allow "web browsing" but block "file-sharing app" even if both use 443.
- **User and group awareness** links a rule to an identity from the directory, such as Active Directory, instead of only an IP address. This keeps rules working when addresses change.
- **IPS** compares traffic to known attack signatures and behaviours and can block it. It can produce **false positives** (blocking good traffic), so new signatures are often run in detect-only mode first.
- **TLS inspection** (decryption) lets the firewall see inside encrypted traffic. It needs a trusted firewall certificate on client devices, uses processing power, raises privacy and legal questions, and is normally skipped for sensitive categories such as banking and health.
- A **web application firewall (WAF)** is a different control: it protects a specific web application from attacks such as SQL injection and cross-site scripting. It understands HTTP, and sits in front of the web server.
- An NGFW does not replace other controls. It will miss traffic it cannot decrypt, new threats with no signature and attacks that use stolen valid credentials.

### In practice
- Write application-aware rules in plain words first, then in the vendor's tool:

```text
Allow  Group: Finance  ->  App: Banking portal  ->  Category: Financial  (inspect: off)
Allow  Group: All staff ->  App: Web browsing    ->  Category: Business  (inspect: on)
Block  Any             ->  App: Peer-to-peer file sharing
```

- Start new IPS profiles in **detect** mode, review what would be blocked for a week or two, then enable **block** for high-confidence signatures.
- Keep signature, application and URL databases updated. An out-of-date NGFW behaves like an ordinary packet filter.
- Place a WAF in front of public web apps, as well as a network firewall.

### Common mistakes
- Turning on every feature at once and then disabling them all when users complain.
- Enabling TLS inspection without telling staff, or inspecting traffic that should be private.
- Trusting "application" labels blindly: attackers can disguise traffic, and unknown applications still need a decision.
- Treating a WAF as a reason not to fix vulnerable code.

### Key terms
- **NGFW**: a firewall that adds application, user and threat awareness to stateful filtering.
- **IPS**: intrusion prevention system; detects and blocks known attack patterns.
- **TLS inspection**: decrypting and re-encrypting traffic so it can be scanned.
- **WAF**: web application firewall; filters HTTP traffic to protect a web app.

## Lesson 3: Rule ordering, default deny and least access

Firewall rules are processed in order, and the first match wins. A good rule base is built on a deny-by-default stance and gives every system only the access it needs.

### Key ideas
- Rules are checked **top to bottom** and the **first matching rule** decides. Later rules are never reached for that packet.
- **Default deny** (implicit deny) means anything not explicitly allowed is blocked. It is the safe base for inbound traffic and a good target for outbound traffic too. Many firewalls include an implicit deny at the end; adding an explicit final deny rule with logging makes it visible.
- **Least access** (least privilege for networks): allow only the needed source, destination, protocol and port. Prefer specific addresses and named groups over whole networks.
- **Risky rules** to look for: **any-any** (any source to any destination), **any** as source on an inbound rule, wide port ranges, allowing all ports for a server, and rules for management protocols (RDP 3389, SSH 22, SMB 445, Telnet 23) open to the internet.
- **Shadowed rules** are never hit because an earlier, broader rule already matches. **Redundant** rules duplicate another. **Overlapping** rules make behaviour hard to predict.
- A sensible order: specific **deny** rules for known-bad traffic and anti-spoofing at the top, then specific **allow** rules, grouped by zone or application, then the **final deny and log** rule.
- Every rule should have an **owner**, a **business reason**, a **ticket reference** and often an **expiry date** in its comment or description.
- Segment first, then write rules between zones (for example user LAN, servers, DMZ, guest, management) so each rule set is smaller and easier to explain.

### In practice
- Compare these two rule sets. In the first, rule 1 hides everything below it:

```text
Bad order
1  Any            -> Any              Any    Allow   (temporary test)
2  Any            -> 198.51.100.10    3389   Deny

Better order
1  192.0.2.50     -> 198.51.100.10    3389   Allow   (admin jump host, ticket CHG-1234, owner: IT Ops)
2  Any            -> 198.51.100.10    3389   Deny    log
3  Any            -> Any              Any    Deny    log
```

- Anti-spoofing: block inbound packets from the internet whose source address is a private address (RFC 1918) or your own internal range, because they cannot be legitimate.
- Windows example of a narrow inbound rule that allows one service from one management subnet:

```powershell
New-NetFirewallRule -DisplayName "Allow RDP from admin subnet" `
  -Direction Inbound -Protocol TCP -LocalPort 3389 `
  -RemoteAddress 192.0.2.0/24 -Action Allow
```

- Always test a new default-deny policy in a lab or maintenance window and keep console access, so a mistake does not lock you out.

### Common mistakes
- Adding a broad "temporary" allow rule and never removing it.
- Putting an allow rule above a deny rule that was meant to apply first.
- Allowing a whole subnet when only one host needs access.
- Leaving rules with no comment, so nobody dares to remove them.

### Key terms
- **First match**: the rule that decides is the first one that matches the packet.
- **Default deny**: block everything that is not explicitly allowed.
- **Any-any rule**: a rule with "any" as source and destination, usually far too broad.
- **Shadowed rule**: a rule that can never match because an earlier rule covers it.

## Lesson 4: Reviewing and cleaning up a rule base

Rule bases grow for years. A regular review removes risk and makes the firewall easier to run. Because a wrong change can cause an outage, the work must be careful and reversible.

### Key ideas
- Review on a **schedule** (many frameworks expect at least yearly, and many teams do it every quarter) and after major changes, mergers or incidents. Standards such as PCI DSS require periodic rule review.
- Start with **evidence**: export the rule base, the **hit counts** (how often each rule matched) and the logs. A rule with zero hits over a long period, such as 6 to 12 months, is a candidate for removal, but check for seasonal or disaster-recovery use first.
- Classify each rule: **needed**, **too broad** (tighten it), **unused** (disable then remove), **duplicate or shadowed** (merge or remove), **no owner** (find one) or **dangerous** (fix first).
- Check the high-risk items first: any-any rules, internet-facing management ports, old servers that no longer exist, rules for third parties whose contract ended, and rules with no logging.
- **Disable before delete.** Disable a candidate rule, watch for complaints and logs for an agreed period, and only then remove it. Keep the configuration backup so the change can be rolled back.
- Follow **change management**: a written plan, risk assessment, approval, a maintenance window, testing steps, a **rollback plan** and communication to affected teams.
- Document the result: the final policy, what was removed and why, and who owns each remaining rule.
- Automation helps: many vendors offer rule analysis reports, and configuration-as-code with version control provides a history of every change.

### In practice
- A simple review record for one finding:

```text
Rule 214: Any -> 198.51.100.30, TCP 1-65535, Allow
Hits (12 months): 1,942,310 (mostly 445, 3389 from the internet)
Risk: High. All ports exposed; SMB and RDP reachable from the internet.
Proposal: Replace with TCP 443 from Any, plus TCP 3389 from 192.0.2.50 only.
Rollback: Re-enable rule 214 from backup config dated 2026-12-16.
Window: Saturday 02:00 to 04:00, change CHG-4019.
```

- Export hit counts in a spreadsheet, sort by zero hits and by "Any", and work down the list.
- Before removing anything, ask the owner of the server or application. Use logs to prove nobody uses the rule.
- Retest key services after each change: web, email, VPN, DNS, backups and monitoring.

### Common mistakes
- Deleting dozens of rules in one change. Make small batches, so a failure is easy to trace.
- Trusting zero hits without checking when the counters were last reset or whether the rule serves a rare event, such as year-end processing or disaster recovery.
- Having no rollback plan or no saved copy of the old configuration.
- Cleaning up once and never reviewing again.

### Key terms
- **Hit count**: the number of times a rule has matched traffic.
- **Rule review**: a periodic check that each rule is needed, correct and owned.
- **Change management**: the process of planning, approving, testing and recording a change.
- **Rollback plan**: the steps to return to the previous working state.

## Lesson 5: Logging and monitoring firewall activity

A firewall that logs nothing is a blind spot. Its logs show who tried to reach what, which attacks were blocked and which rules are in use. They are one of the richest sources for a security operations team.

### Key ideas
- A **log entry** usually records time, source and destination address and port, protocol, the rule that matched, the action (allow, deny), bytes and sometimes the user or application.
- Log **denied** traffic, especially hits on the final deny rule, and log **allowed** traffic on sensitive paths, such as inbound to servers and outbound from servers. Logging everything can overload the device and storage, so choose deliberately.
- Send logs to a central place such as a **syslog** server or a **SIEM**. A firewall that is compromised can lose its own local logs, and central storage supports correlation with other sources.
- Keep clocks accurate with **NTP**, so firewall events line up with endpoint and server logs.
- Patterns worth alerting on: many denied connections from one source to many ports (a **port scan**) or many hosts (a **sweep**); repeated blocked connections to RDP or SSH; **outbound** traffic from a server to unusual countries or to ports it never normally uses; large data transfers at odd hours; regular, evenly spaced connections that may be **beaconing** to an attacker's server; and changes to the rules themselves.
- Monitor the firewall's **own health and administration**: failed logins, configuration changes, high CPU or full state tables. Restrict management access to a dedicated network and require MFA.
- Retention should meet policy and regulation: long enough to investigate an incident found weeks later.

### In practice
- A host-based example on Linux: with a default-drop policy, log a limited number of inbound packets that reach the end of the chain, then read them in the journal. The `limit` keeps the log from flooding; packets over the limit are still dropped by the policy:

```bash
sudo nft add rule inet filter input limit rate 5/minute log prefix "nft-drop: " counter
sudo journalctl -k --since "1 hour ago" | grep nft-drop
```

- Windows Defender Firewall can log dropped packets. Enable it and read the file:

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -LogBlocked True -LogFileName "%systemroot%\system32\LogFiles\Firewall\pfirewall.log"
Get-Content "$env:SystemRoot\System32\LogFiles\Firewall\pfirewall.log" -Tail 20
```

- A quick triage question set for an alert: Is the source internal or external? Is the destination a server that should receive this? Was the traffic allowed or blocked? Has the same source appeared in other logs, such as the VPN, web server or EDR?
- Review the **top blocked sources and ports** weekly, and the rules with no hits monthly, to feed the next rule review.

### Common mistakes
- Logging only to the firewall itself, where an attacker or a full disk can erase it.
- Alerting on every blocked packet. The internet is noisy; alert on patterns and on successful connections that should not exist.
- Ignoring outbound logs. Many compromises are first seen as strange outbound traffic.
- Not watching changes to the firewall configuration.

### Key terms
- **Syslog**: a standard protocol for sending log messages to a central server.
- **SIEM**: a system that collects, correlates and alerts on logs from many sources.
- **Port scan**: probing many ports on a host to find open services.
- **Beaconing**: regular, repeated connections from a compromised host to its controller.
