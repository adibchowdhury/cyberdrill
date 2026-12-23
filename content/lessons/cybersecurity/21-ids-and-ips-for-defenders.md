# Module 21: Intrusion Detection and Prevention

A firewall decides who may connect. It says little about what happens inside an allowed connection. Intrusion detection and prevention systems fill that gap: they watch traffic, compare it with what is known to be bad or normal, and raise an alert or block it. They are also famous for noise. A sensor in the wrong place sees nothing, and a sensor nobody tunes buries the team in false alerts. This module teaches the difference between IDS and IPS, how detection methods work, how to read Suricata and Snort rules, where to place sensors, and how to tune alerts so the useful ones are still noticed. It covers defending networks you are responsible for.

## Lesson 1: IDS versus IPS and when each fits

Picture a small company whose firewall allows web traffic to its public web server on port 443. That is exactly what a customer needs, and it is also exactly what an attacker uses to send a malicious request to the same server. The firewall sees a permitted connection and waves it through. Something else has to look at what is inside the connection. That job belongs to an intrusion detection system or an intrusion prevention system. By the end of this lesson you should be able to explain how the two differ, say where each one can safely run, and describe why a team usually starts with detection and moves to prevention later.

### Detection and prevention are two jobs

An **intrusion detection system (IDS)** inspects traffic and tells people when something looks wrong. It works on a copy of the traffic, a bit like a security camera watching a corridor. The real traffic never passes through it, so the IDS cannot stop a packet. If the IDS crashes or falls behind, users notice nothing, because their traffic never depended on it. The cost is that a human or another tool must react to the alert, and by then the request has already reached the web server.

An **intrusion prevention system (IPS)** sits **inline**, which means the traffic physically or logically flows through it on the way to its destination, like a guard standing in the doorway. Because it is in the path, it can do what an IDS cannot: drop a malicious packet before it arrives, or reset the connection. That makes it stronger, but it also makes it a risk. An IPS that crashes, overloads or wrongly identifies a legitimate request as an attack affects real users immediately.

The same engine often does both. Suricata, a widely used open-source engine, can read a copy of traffic from a mirror port and act as an IDS, or run inline and act as an IPS. In inline mode its rules can use the `drop` action instead of `alert`. Snort works in a similar way.

### Network sensors and host sensors

A second distinction is where the watching happens. A **network-based** system (NIDS or NIPS) looks at packets on a network link. It can watch many machines at once and needs nothing installed on them, but it sees only what crosses its link. A **host-based** system (HIDS or HIPS) runs on one machine and watches that machine's files, running processes and logs. Wazuh and OSSEC are well-known open-source host-based tools. The two complement each other: the network sensor notices the strange connection, and the host sensor tells you which program on the server made it. A network sensor also cannot see traffic that never crosses its link, for example a laptop used at home, while a host sensor goes wherever the machine goes.

### What can go wrong: the four outcomes

Every alert falls into one of four outcomes, and security teams use these words all the time. A **true positive** is a real attack that raised an alert. A **false positive** is an alert for harmless activity, such as a backup program that happens to look like data theft. A **false negative** is a real attack that raised no alert, which is the dangerous one because nobody knows it happened. A **true negative** is normal traffic that correctly raised nothing.

These outcomes explain why prevention is harder than detection. When a detection system raises a false positive, an analyst wastes a few minutes. When a prevention system raises one, it blocks a real person or a real business application, and the help desk phones start ringing. The more confident you are in a rule, the more reasonable it is to let it block.

### What a sensor cannot see

Most traffic today is encrypted with TLS, the protocol behind HTTPS. A network sensor still sees who talks to whom, on which port, when, and how much data moves. For TLS it can also read some details of the handshake, such as the server name a client asks for. It cannot read the encrypted content. Organisations that need to inspect content decrypt traffic at a proxy or gateway under a clear policy, or they rely on host-based sensors, which see the data after it has been decrypted on the machine. Remember this limit: an IDS that reports no alerts may simply be blind to the content that matters.

### How the pieces fit together

A firewall and an IDS or IPS do different work. The firewall enforces who may talk to whom, on which ports. The IDS or IPS looks inside what the firewall allowed. Neither replaces the other, and the alerts from both are most useful when they land in the same place, such as a SIEM, a system that collects logs from many sources so analysts can search and connect them. In the web server example, the firewall log tells you who connected, and the IDS alert tells you what they sent. Read together, they tell you whether a visitor was just browsing or probing for a weakness, and whether the same address also tried your mail server.

### In practice

A common route is the one the company above might follow. First, install Suricata as an IDS on a mirror of the web server's traffic. For several weeks, read the alerts and learn which are real and which are noise. Then switch only the rules you trust, such as ones that match a known exploit for software you actually run, to blocking in an inline IPS. Everything else stays as an alert.

On a Linux sensor, check that Suricata runs and that its configuration is valid before you rely on it:

```bash
sudo systemctl status suricata
sudo suricata --build-info | head -20
sudo suricata -T -c /etc/suricata/suricata.yaml
```

The first command shows whether the service is running. The second prints how this copy of Suricata was built, which tells you which features, such as inline modes, it supports. The third, with `-T`, tests the configuration file and exits without starting the engine, so you can catch mistakes before a restart takes the sensor offline.

### Common mistakes
- Putting an IPS inline in a critical path with no plan for what happens when it fails or needs maintenance. Many devices let you choose whether they **fail open** (pass traffic) or **fail closed** (block it). Choose on purpose.
- Turning on blocking for every rule on day one, then blocking a business application.
- Treating "no alerts" as "no attacks". It may mean the sensor sees nothing useful.
- Forgetting that encrypted traffic hides its content from a network sensor.

### Key ideas
- An IDS watches a copy of traffic and alerts. An IPS sits inline and can also drop traffic or reset connections.
- Inline means risk: a failing IPS can block users, so plan its failure behaviour.
- Network-based systems watch links; host-based systems watch one machine.
- True positives, false positives and false negatives describe alert quality, and false positives cost more when the system blocks.
- Encryption limits what a network sensor can see.
- An IDS or IPS complements a firewall.

### Key terms
- **IDS**: a system that detects and alerts on suspicious activity but does not block it.
- **IPS**: an inline system that can block or reset malicious traffic.
- **NIDS / HIDS**: network-based and host-based detection.
- **Inline**: placed in the path so traffic flows through the device.
- **False positive / false negative**: an alert for harmless activity, and a missed attack.

## Lesson 2: Signature, anomaly and behavioural detection

An IDS has to decide, packet by packet and connection by connection, what counts as suspicious. A person reading logs might say "that looks odd", but a sensor needs a rule it can apply millions of times a second. There are three main ways to build that rule, and each one is good at catching things the others miss. By the end of this lesson you should be able to describe each approach, say what it catches and what it misses, and explain how teams keep their rules up to date.

### Signatures: recognising what is already known

A **signature** is a pattern that identifies a known attack. Think of a wanted poster: it describes a specific person, and the police can only spot that person if the description matches. A signature might say "an HTTP request whose address contains this exact exploit string", "a connection to this known-bad domain" or "a file with this particular hash". When traffic matches, the sensor raises an alert that names the attack.

Signatures are precise. The alert says exactly what was recognised and why, so an analyst can check it quickly. They are also cheap to run. Their weakness follows from the same property: a signature exists only after someone has seen the attack and written the pattern. A brand-new attack, or an old one slightly changed, will not match. Signature detection is excellent against widely used, known threats and poor against anything novel.

Signatures are shipped in **rule sets**. The Emerging Threats Open rule set is a free, widely used collection for Suricata and Snort, and commercial sets add faster updates and support. Because new threats appear daily, rules must be updated on a schedule.

### Anomalies: noticing what is unusual

**Anomaly-based** detection works the other way round. Instead of describing the bad, it learns what is normal and flags what departs from it. The first step is to build a **baseline**, a record of typical behaviour: which hosts talk to which, how much data they send, at what hours. Then the sensor alerts when something drifts far from that picture. A printer that has never sent data outside the country and suddenly sends gigabytes to an unknown address is a clear example.

Anomaly detection can notice attacks no one has written a signature for yet. In return it produces more false positives, because unusual is not the same as malicious: a legitimate yearly upload, a new software release or a staff member working late all look strange. It also needs a learning period. If you switch it on and start judging it on day one, it has no baseline and nearly everything looks abnormal.

### Behaviour: patterns across many events

**Behavioural** detection sits between the two. It looks for patterns of activity over time instead of a single bad packet. One failed sign-in is nothing; two hundred failures from one address in a minute is password guessing. One workstation connecting to one file server is normal; the same workstation attempting SMB connections to two hundred internal machines in two minutes looks like malware searching for its next victim. A workstation contacting the same external address every sixty seconds, exactly, looks like malware checking in with its controller, a pattern called **beaconing**. Many behavioural rules are written to match techniques described in MITRE ATT&CK, a public catalogue of how attackers operate. Behavioural rules usually need a counter and a time window, such as a number of events from one source within a minute, so they depend on the sensor keeping track of state. They also need sensible limits: a backup server legitimately contacts hundreds of machines every night, and a rule that ignores this will alert on it every night.

### Threat intelligence feeds

A fourth input is **reputation and threat intelligence**: lists of addresses, domains and file hashes that others have observed in attacks. Adding such a list to a sensor is cheap and effective at spotting known-bad destinations. Its weakness is age. Attackers abandon addresses quickly, and a stale list produces both misses and false alerts when an address is later reused by an innocent owner. A list is also only as good as its source, so prefer feeds from known organisations, note when each was last refreshed, and treat a match as a reason to look closer rather than as proof that a machine is infected.

### Why you layer them

No single method covers everything. Signatures catch the known and are easy to explain. Anomaly checks catch the new but are noisy. Behaviour checks catch attacker patterns that no single packet reveals. Teams combine them, and then add logs from endpoints and DNS to cover what the network cannot show, such as what happened on a laptop away from the office. When an alert fires, a good analyst asks which method produced it, because that tells them how much to trust it: an exact signature for a known exploit deserves quick attention, while an anomaly alert at three in the morning may just be a scheduled job. Knowing the method behind the alert is the first step in judging it.

### In practice

Return to the small company. Its sensor carries an Emerging Threats rule that alerts on a known exploit string aimed at its web server: signature detection. A second rule alerts when the accounting database server connects to a country the business has no dealings with: anomaly-style detection. A third alerts when one workstation opens connections to many internal hosts: behavioural detection.

Keep rules current with the update tool that comes with Suricata. It downloads rule sources, merges them and writes the result where Suricata reads it:

```bash
sudo suricata-update list-sources
sudo suricata-update
sudo systemctl restart suricata
```

`list-sources` shows the rule sources the tool knows about, `suricata-update` with no argument fetches and installs the enabled ones (by default the free Emerging Threats Open set), and the restart makes the engine load the new rules (a live rule reload also works, if your setup has one configured, and avoids a gap in inspection). Test new rules in detection mode before you let them block. Also keep a note of which sets are enabled and when they last changed, so you can answer the question "why did this alert start appearing on Tuesday?"

### Common mistakes
- Believing a signature set alone is complete protection. New or modified attacks will not match.
- Switching on anomaly detection with no baseline period, then ignoring every alert because most are noise.
- Never updating rules, so the sensor misses recent threats.
- Treating an alert as proof of compromise. An alert is a lead to investigate.

### Key ideas
- Signatures match known attacks precisely but miss anything new.
- Anomaly detection compares activity with a learned baseline and can catch new attacks at the price of more false positives.
- Behavioural detection looks at patterns over time, such as scanning or beaconing.
- Threat intelligence lists are cheap to use but go stale.
- Layering the methods, plus endpoint and DNS logs, gives better coverage.

### Key terms
- **Signature**: a pattern that matches a known attack.
- **Anomaly detection**: flagging activity that departs from a learned normal.
- **Baseline**: a record of what normal traffic looks like.
- **Beaconing**: regular, repeated contact from a host to the same outside address.
- **Rule set**: a collection of detection rules, such as Emerging Threats Open.

## Lesson 3: Suricata and Snort rules explained

When a sensor raises an alert, the rule behind it is the evidence for what happened. Being able to read that rule lets you judge whether the alert is reliable, find out why it fired, and write simple rules of your own. Suricata and Snort are the two best-known open-source engines, and their rule languages are close enough that a basic rule reads the same in both. By the end of this lesson you should be able to read a rule piece by piece, write a small local rule, and test it safely.

### The two halves of a rule

Every rule has a **header** and a set of **options**. The header says which traffic the rule applies to. The options, written in parentheses after the header, say what to look for in that traffic and what to report.

The header has seven parts, in this order: `action protocol source_address source_port direction destination_address destination_port`. For example, `alert tcp any any -> $HOME_NET 22` would apply to TCP traffic from anywhere to the home network's port 22. The **action** says what to do on a match. `alert` writes an alert and lets the packet continue. `drop` discards the packet and raises an alert, but it only blocks anything when Suricata runs inline as an IPS. `reject` sends a TCP reset or an ICMP error back to the sender (and, inline, also drops the packet), and `pass` stops the engine from inspecting matching traffic any further, which is useful for exempting known-safe traffic. The **direction** arrow `->` means from source to destination, and `<>` means either way.

### Variables keep rules portable

Rules rarely contain real network addresses. They use variables such as `$HOME_NET`, meaning the networks you defend, and `$EXTERNAL_NET`, meaning everything else. The values come from the configuration file, `suricata.yaml`. This lets one shared rule set work on any network, but it also means a wrong setting quietly breaks things. If `$HOME_NET` still holds a default range while your real network uses another, many rules will never match, and you will see no alerts without any error. Port variables work the same way: a rule for web traffic usually uses `$HTTP_PORTS`, so a web application listening on an unusual port can slip past unless you add that port to the variable. Check these variables first whenever a sensor seems oddly quiet.

### The options that matter most

Options are written as `keyword:value;` pairs. You will meet these constantly:

| Option | What it does |
| --- | --- |
| `msg` | The text shown in the alert |
| `content` | Bytes or text to find in the traffic |
| `flow` | Direction and connection state, such as `established,to_server` |
| `sid` | The signature ID, a unique number for the rule |
| `rev` | The revision number, raised each time the rule changes |
| `classtype` | The category of the alert, such as `policy-violation` |
| `reference` | A pointer to a CVE entry or write-up about the attack |

A **sticky buffer** or modifier such as `http.uri` or `dns.query` tells the engine to search inside one protocol field instead of the raw bytes of the packet. Searching only the web address, or only the DNS name that was asked for, is faster and produces far fewer false positives, because a word in a page body can no longer trigger the rule by accident. Modifiers like `nocase` make a match ignore capital letters.

### A rule, read from left to right

Here is a small custom rule for a lab. It alerts when a machine on the home network asks DNS for a made-up test name:

```text
alert dns $HOME_NET any -> any any (msg:"LOCAL Lab test domain lookup"; dns.query; content:"canary.example.test"; nocase; classtype:policy-violation; sid:1000001; rev:1;)
```

Read it in order. Raise an alert on DNS traffic that goes from the home network, any port, to anywhere. In the DNS query name, look for the text `canary.example.test` ignoring capitals. If found, show the message, file it under the policy-violation class and identify it as signature 1000001, revision 1. By convention, local rules use SIDs from 1000000 to 1999999, the range the community SID allocation list sets aside for your own rules, so they never clash with published sets, which use their own ranges. This makes a useful tripwire: if a name no one should ever look up appears in DNS logs, something is probing or a script has gone wrong.

The `flow` option deserves a note of its own. `flow:established,to_server` limits a rule to traffic going toward a server on a connection that is already set up. A rule about requests sent to a web server should not fire on the server's own replies, and adding `flow` is one of the easiest ways to cut false positives. The matching `to_client` value covers traffic going the other way, which is how you write a rule about what a server sends back.

### Logs and what they record

Suricata writes alerts in several places. `fast.log` holds one line per alert, which is easy to read. `eve.json`, the **EVE JSON** log, records alerts and also DNS, HTTP and TLS metadata as structured data, one JSON object per line. This is the file a SIEM usually collects. Having both is deliberate: `fast.log` is for a quick look at a terminal, while `eve.json` keeps the detail an investigation needs, such as the full set of addresses, ports and the protocol fields involved. Because it also records DNS and TLS activity that raised no alert, it can answer questions after the fact, such as which machines looked up a suspicious name last week.

### In practice

Always test before deploying. Check the configuration and your rule file together, then watch alerts arrive:

```bash
sudo suricata -T -c /etc/suricata/suricata.yaml -S /etc/suricata/rules/local.rules
sudo tail -f /var/log/suricata/fast.log
```

`-T` tests the setup without running it, `-S` loads only the named rule file in addition to the configuration, and `tail -f` keeps printing new lines as alerts are written. To see alerts as tidy fields, filter the JSON log with `jq`, a command-line tool for reading JSON:

```bash
sudo jq 'select(.event_type=="alert") | {timestamp, src_ip, dest_ip, alert: .alert.signature}' /var/log/suricata/eve.json
```

The filter keeps only entries whose `event_type` is `alert` and prints the time, the two addresses and the rule's message.

Snort 3 uses a very similar rule syntax with a different configuration style. The skill of reading the header and options carries straight over.

The EVE JSON log also helps when you suspect a rule is wrong. Pull the alerts for one SID and look at the addresses and ports: if they all come from one backup server, the rule needs tuning, not the server investigating. If a rule you wrote never appears, check that the file is listed under `rule-files` in `suricata.yaml`, that the rule loaded without a syntax error at startup, and that your traffic actually matches the header, including the direction arrow.

### Common mistakes
- Writing very broad `content` matches, such as one common word, which fire constantly.
- Matching raw packets when a protocol field modifier would be more precise.
- Reusing or editing published `sid` values, which breaks updates and tracking.
- Leaving `$HOME_NET` at its default when the real network uses different address ranges.

### Key ideas
- A rule is a header (action, protocol, addresses, ports, direction) plus options in parentheses.
- Variables such as `$HOME_NET` come from configuration, and a wrong value silently breaks rules.
- `msg`, `content`, `flow`, `sid`, `rev` and `classtype` are the options you will read most often.
- Protocol-field modifiers give faster, more precise matches.
- Test with `-T` before deploying, and read results in `fast.log` or `eve.json`.

### Key terms
- **Rule header**: the action, protocol, addresses, ports and direction.
- **Rule option**: a setting in parentheses, such as `msg`, `content` or `sid`.
- **SID**: the unique signature ID of a rule.
- **EVE JSON**: Suricata's structured log of alerts and protocol events.

## Lesson 4: Sensor placement and network taps

You can write a perfect rule and still catch nothing, because a sensor only inspects the traffic that reaches it. On a modern network that is far less than people assume. This lesson explains how to get a copy of the traffic to a sensor, where in the network to do it, and how to confirm the sensor is keeping up. By the end you should be able to choose sensor locations for a small network and check that the sensor is really seeing what you think.

### Why a sensor does not see everything

Older networks used hubs, which repeated every packet to every port, so any machine could see everyone's traffic. Today almost all networks use **switches**. A switch learns which device is on which port and forwards a frame only to the port where its destination lives. A sensor plugged into a spare port therefore sees almost nothing except its own traffic. To inspect other traffic, you must deliberately send it a copy, or place it in the path.

Follow the two arrangements in the diagram. In the tap arrangement a copy of the traffic goes off to the sensor while the real traffic carries on untouched. In the inline arrangement the traffic itself passes through the sensor. Notice which one keeps working if the sensor is switched off.

{{visual:ids-tap-vs-inline}}

### SPAN ports and network taps

The two usual ways to get a copy are a mirror port and a tap. A **SPAN port**, also called a mirror port, is a switch feature that copies the traffic of chosen ports or VLANs to one monitoring port, where the sensor listens. It costs nothing extra and is quick to set up. Its weakness is that the copy is a low-priority job for the switch. When the switch is busy, mirrored packets may be dropped, and the mirroring adds load.

A **network tap** is a small device placed in a link. It passes the traffic through and sends an exact copy to a monitoring port. A passive tap does not depend on switch settings and does not lose packets when the link is busy. It costs more, and installing it means briefly breaking the link to place it. For key links where missing packets would mean missing attacks, taps are the better choice. Whichever you use, confirm with a test that the sensor really sees the traffic you meant: generate a harmless request to a server on the mirrored VLAN and look for it in the sensor's logs. In virtual and cloud environments the idea is the same but the tools differ: virtual switches offer port mirroring, cloud providers offer traffic mirroring features, and a sensor can also run as software on the host itself.

### Where to put sensors

Placement is a decision about what you want to see. Draw the network as zones: the internet, a DMZ (a separate zone for public-facing servers), server networks, user networks and a management network. Mark where traffic crosses between zones, and put sensors where the important flows cross.

The first useful point is behind the perimeter firewall. The sensor sees what the firewall let through, which is the traffic that matters most, and it is far quieter than the raw internet. The second is outside the firewall, between it and the internet. A sensor there sees every attack, including the ones the firewall blocks. It is very noisy, so it is mostly useful for understanding what is being aimed at you rather than for raising alerts people act on.

The third is in front of the server networks, to watch access to your most valuable systems, for example the database that holds customer records. The fourth is at internal boundaries, to watch **east-west** traffic, meaning traffic between systems inside the network. After an attacker gains a first foothold, most of what they do happens inside: scanning, trying passwords on other machines and moving from one machine to the next. A sensor only at the edge never sees any of it. Traffic between two machines on the same switch never reaches an edge sensor at all, so a network with only an edge sensor has no view of an attacker who is already inside.

For a small company, a sensible start is one sensor behind the firewall and one mirroring the server VLAN. Add more when you know what they would add, because every sensor needs updates, tuning and someone to read its alerts.

### Capacity and care of the sensor itself

A sensor must keep pace with the link. If traffic arrives faster than it can inspect, it drops packets, and every dropped packet may be the attack. Check the drop counters regularly, and recheck after a link upgrade, since a sensor sized for a one gigabit link may not cope with ten. Capacity depends on the number of rules as well as the traffic, so adding a large rule set can push a sensor that was coping into dropping packets. The sensor is also a prize target, because it holds a copy of everything it sees, including anything sent without encryption. Give it a separate, protected management network, patch it, and limit who can log in. Its capture port should have no address and send nothing, so the sensor cannot be reached through the very link it watches.

### In practice

On a Cisco switch, a SPAN session that copies a server VLAN to a monitoring port looks like this (the VLAN and interface are examples):

```text
monitor session 1 source vlan 20 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

The first line says session 1 mirrors every packet entering or leaving VLAN 20 (`both` means both directions). The second names the port where the sensor is plugged in. Check the command syntax for your own switch model, since it varies by vendor.

Then confirm on the sensor that traffic arrives and is not being lost:

```bash
ip -s link show eth1
sudo grep -E "capture.kernel_(packets|drops)" /var/log/suricata/stats.log | tail -4
```

The first command shows packet counts for the capture interface, which should rise steadily. The second reads Suricata's statistics log for how many packets the kernel handed over and how many it dropped. A drop count that keeps climbing means the sensor is overloaded or badly tuned, and alerts are being missed. Counter names can differ by capture method, so look at the actual names in your `stats.log`.

### Common mistakes
- Putting the only sensor on the internet side and calling the network covered.
- Mirroring too many VLANs onto one link, so the monitoring port is overloaded and packets are lost.
- Forgetting that traffic between two hosts on one switch never reaches a sensor at the edge.
- Placing an inline IPS with no bypass or failover plan.

### Key ideas
- On a switched network a sensor sees only traffic that is copied or routed to it.
- A SPAN port is cheap but can drop packets; a tap is more reliable but costs more.
- Place sensors where important flows cross zones, including inside the network for east-west traffic.
- A sensor that drops packets silently misses attacks, so watch its counters.
- Protect the sensor and its management network.

### Key terms
- **SPAN / mirror port**: a switch feature that copies traffic to a monitoring port.
- **Network tap**: a device in a link that copies all traffic to a sensor.
- **East-west traffic**: traffic between systems inside the network.
- **Sensor**: the system that captures and inspects traffic.

## Lesson 5: Tuning alerts and handling false positives

A newly installed sensor fires hundreds of alerts in its first day. Most describe harmless activity: a monitoring tool that looks like a scanner, an old rule for software the company never installed. If nobody deals with this, the analysts learn to ignore the alert list, and the one real alert is lost among the rest. This tiredness is called **alert fatigue**. Tuning is the careful work of reducing noise so that what remains is worth reading. By the end of this lesson you should be able to find the noisiest rules, choose the smallest safe change for each, and record what you did.

### The aim of tuning

The aim is not zero alerts. A quiet sensor might be a healthy one or a blind one. The aim is that each alert someone sees is accurate enough, and important enough, that they will act on it. Tuning also never means "make the noise go away at any cost". Every suppression is a small bet that the alert is harmless, and wrong bets hide attacks. A useful habit is to ask, before each change, what attack this change would let through if the alert turned out to be real, and whether that risk is acceptable for this particular host.

### Start with the data

A handful of rules usually produce most of the alerts, so start by counting. For each of the top rules ask three questions. Is the traffic really harmless? Is it expected on this network, such as a vulnerability scanner your own team runs? Or is the rule simply badly written for this environment? The answer decides the action. A rule written for a different environment is the easiest case: a rule about a Windows service on a network of Linux servers can be switched off with a note. Expected traffic is the next easiest, handled with a narrow suppression. The hard case is traffic you cannot explain. Do not tune that away. Find out what the machine is and what it is doing, because unexplained traffic is exactly what a sensor exists to surface.

### Choosing the smallest change

You have four tools, and the rule of thumb is to take the narrowest one that solves the problem.

The gentlest is to **suppress** a rule's alerts for one specific source or destination, for example the address of your approved vulnerability scanner. The rule keeps working for everyone else. The next is to **threshold or rate-limit** a rule, so a burst of matches produces one alert instead of thousands. You still learn the activity happened, without drowning in repeats. A bit more work is to **edit the rule** so it matches more precisely, for instance by adding a protocol field or a condition on direction. This fixes the cause of the noise instead of hiding it. The most drastic is to **disable** a rule that cannot apply to you, such as one for software you do not run.

Suppressing one scanner address is safer than disabling a rule for everyone, because the rule keeps protecting every other host. Disabling is the last resort and needs a written reason. Where a rule comes from a published set, avoid editing it in place, because the next update will overwrite your change. Keep your changes in separate files, such as the threshold file or the update tool's own disable and modify lists, so they survive updates.

### Priorities and context

Tune toward the threats you care about. An alert for an unexpected host connecting to your database server deserves a high priority. Low-value reconnaissance noise from the internet, such as thousands of automatic probes of a closed port, deserves a low one. Context turns an alert into something actionable: what the machine is, who owns it, what else it did that hour. Sending alerts to a SIEM lets you link them to other logs, which is often the difference between "something odd" and "this server was probed and then made an unusual outbound connection".

### Keeping a record and coming back

Write down every change: what was altered, why, who approved it and the date. Without a record, nobody knows why a rule is switched off, and the same noisy rule gets "fixed" again every few months. Review tuning regularly, because networks change, rule sets update and an old suppression can end up hiding a new attack. Also look for **silent rules**, rules that never fire. Some are fine, but a rule that should see traffic and never does may point to a sensor that sees nothing.

### In practice

Find the ten noisiest rules from Suricata's JSON log:

```bash
sudo jq -r 'select(.event_type=="alert") | .alert.signature' /var/log/suricata/eve.json | sort | uniq -c | sort -rn | head -10
```

`jq` prints the message of each alert, `sort` groups identical lines, `uniq -c` counts them, `sort -rn` puts the biggest counts first and `head` keeps ten. Say the top rule has the ID 2010935 and always fires on the scanner at 192.0.2.50, an address reserved for documentation. A suppression in Suricata's `threshold.config` file ignores that rule for that source only:

```text
suppress gen_id 1, sig_id 2010935, track by_src, ip 192.0.2.50
```

If instead the rule fires in huge bursts from many places, a rate limit keeps the information without the flood. This line allows one alert per source address every 60 seconds:

```text
threshold gen_id 1, sig_id 2010935, type limit, track by_src, count 1, seconds 60
```

Before you change production, test in a lab. Replay a saved capture file through the sensor and compare the alerts with and without the change:

```bash
suricata -r sample.pcap -c /etc/suricata/suricata.yaml -l /tmp/suricata-test
```

`-r` reads packets from a capture file instead of a live interface, and `-l` sends the logs to a separate folder so you do not mix them with real alerts. Newer Suricata versions can also set thresholds inside a rule with the `threshold` keyword, so check which approach your version recommends.

### Common mistakes
- Disabling noisy rules without checking whether the traffic is actually malicious.
- Suppressing an alert for a whole network range when a single host would do.
- Tuning with no written record, so nobody knows why a rule is off.
- Never revisiting tuning, so old suppressions hide new attacks.

### Key ideas
- Count first: a few rules cause most alerts.
- Take the narrowest change that works: suppress, rate-limit, edit, then disable.
- Raise priority for what matters and add context from other logs.
- Record each change and review them regularly.
- Test changes by replaying captured traffic in a lab.

### Key terms
- **Tuning**: adjusting rules and thresholds so alerts are accurate and manageable.
- **Suppression**: ignoring a rule's alerts for chosen sources or destinations.
- **Threshold**: a limit on how often a rule can alert.
- **Alert fatigue**: analysts missing real alerts because there are too many unimportant ones.
