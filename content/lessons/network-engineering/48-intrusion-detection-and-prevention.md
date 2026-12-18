# Module 48: Intrusion Detection and Prevention

Firewalls and access lists decide who may talk to whom. They say little about what is inside the conversations they allow. An attacker who sends a malicious request to a permitted web server on TCP 443 or 80 passes straight through a port-based rule. Intrusion detection and prevention systems inspect the traffic itself and raise a flag when it looks like an attack. This module covers the difference between detection and prevention, how signature and anomaly detection work, where to place sensors, how to tune out false positives and how to respond to an alert. Examples use Snort-style and Suricata-style rule syntax, Cisco IOS for the switch settings, and invented values from private and documentation ranges. Rule syntax and file names vary by product and version, so check your product's documentation before you change a production sensor.

## Lesson 1: IDS vs IPS

An **intrusion detection system (IDS)** watches traffic and alerts. An **intrusion prevention system (IPS)** sits in the path of the traffic and can also stop it. The detection engine is often the same. What differs is where the sensor sits and what it is allowed to do.

### Key ideas
- **An IDS is passive.** It receives a copy of the traffic and generates alerts. It cannot block a packet because the packet has already gone on its way. It can sometimes send resets or ask a firewall to block the source, but that is after the fact.
- **An IPS is inline.** Traffic must pass through it, so it can drop a packet, reset a connection or block a source before the traffic reaches the target.
- **Inline brings risk.** An IPS is a possible point of failure and a source of delay. If it fails, the design decides what happens. **Fail-open** lets traffic continue unchecked. **Fail-closed** stops traffic, which protects but causes an outage.
- **False positives cost more in prevention mode.** In an IDS, a false positive wastes an analyst's time. In an IPS, it can block a real customer or a business application.
- **Many products do both.** Open source engines such as Snort and Suricata can run in either mode. Next-generation firewalls often include an IPS feature, so the firewall inspects as well as filters.
- **Host-based and network-based are different.** A network IDS or IPS (NIDS, NIPS) watches traffic on the network. A host-based one (HIDS, HIPS) runs on a server or laptop and sees files, processes and logs too. This module focuses on the network kind.
- **Encryption limits what a sensor can see.** If a session is encrypted with TLS, a sensor sees only addresses, ports and handshake details unless traffic is decrypted at a proxy or firewall first.

### In practice
A small company starts with an IDS. A sensor receives a mirrored copy of the traffic at the internet edge. For three months it only alerts, and the team learns what normal looks like and which rules are noisy. Then they move the most reliable rules to an inline IPS, and keep the rest in alert-only mode.

On a Cisco Catalyst switch, a SPAN session copies traffic to a sensor:

```text
monitor session 1 source interface GigabitEthernet1/0/1 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

In Suricata, the same rule behaves according to the mode. A rule with the action `drop` blocks only when the sensor runs inline. In a passive deployment it is logged as an alert.

### Common mistakes
- Putting a brand-new IPS inline with every rule set to block on day one.
- Forgetting to plan what happens when the inline sensor loses power or crashes.
- Assuming an IDS stops attacks. It tells you about them.
- Buying a sensor for traffic it cannot read because it is encrypted.
- Sending alerts to a mailbox nobody reads.

### Key terms
- **IDS**: a system that detects suspicious traffic and alerts.
- **IPS**: an inline system that can also block suspicious traffic.
- **Inline**: placed in the traffic path so packets pass through the device.
- **Fail-open / fail-closed**: what traffic does when an inline device fails: pass unchecked or stop.
- **NIDS / HIDS**: network-based and host-based detection.

## Lesson 2: Signature and anomaly detection

A sensor needs a way to decide what is suspicious. There are two main approaches, and most real deployments use both.

### Key ideas
- **Signature detection matches known patterns.** A signature (also called a rule) describes something specific: a byte pattern in a request, a header value, a port and protocol combination or a sequence of events. It is precise and easy to explain, but only finds attacks someone has already described.
- **Anomaly detection looks for departures from normal.** The system builds a baseline, such as typical traffic volume, the usual protocols for a host or normal login times, and alerts when behaviour differs. It can find new attacks, but it also flags unusual-but-harmless activity such as a big monthly backup.
- **A rule has a header and options.** The header names the action, protocol, source, destination and ports. The options describe what to look for in the content and how to label the alert.
- **Rule sources.** Vendors and communities publish rule sets and update them often, for example the Snort Subscriber and Community rules or the Emerging Threats rules used with Suricata. Local rules cover your own environment and use IDs in a range reserved for local use, commonly 1,000,000 and above.
- **Rules need maintenance.** A rule written for a vulnerability is useless on systems that are patched, and costly on a sensor if it matches a lot of normal traffic. Rule sets are updated and tuned continuously.
- **Other methods exist.** Protocol anomaly checks flag traffic that breaks a protocol standard. Reputation lists flag traffic to or from known-bad addresses. Newer products add machine learning, which is a form of anomaly detection and has the same trade-offs.
- **No method is perfect.** Detection has false positives (an alert for harmless traffic) and false negatives (no alert for an attack). Reducing one tends to raise the other.

### In practice
This Snort-style rule alerts on a request for a file path that a web application should never serve:

```text
alert tcp $EXTERNAL_NET any -> $HOME_NET 80 (msg:"LOCAL web request for /admin-backup path"; flow:to_server,established; content:"GET"; http_method; content:"/admin-backup"; http_uri; classtype:web-application-attack; sid:1000001; rev:1;)
```

Reading it from the left: the action is `alert`, the protocol is TCP, traffic comes from outside networks to the home network on port 80. The options give the message, say it applies to the client-to-server direction of an established session, match the HTTP method and URI, assign a classification, and give a signature ID (`sid`) and a revision number. Suricata uses very similar syntax, though some keywords differ (for example `http.method` and `http.uri` in newer Suricata versions, and sticky buffers in Snort 3), so write rules for the engine you run.

For anomaly detection, a flow collector learns that a workstation normally sends about 20 MB a day. One day it sends 4 GB to an address it has never contacted. No signature matches, but the baseline is broken and an alert is raised.

### Common mistakes
- Believing signatures catch everything. A new attack has no signature yet.
- Believing anomaly detection is simple. A baseline built during an unusual week gives bad results.
- Turning on every rule in a rule set. Many apply to products you do not run.
- Writing a local rule without a unique `sid`, or reusing an existing one.
- Letting rule sets go out of date for months.

### Key terms
- **Signature (rule)**: a description of a known malicious pattern.
- **Anomaly detection**: alerting on behaviour that departs from a baseline.
- **Baseline**: a record of what normal looks like.
- **False positive**: an alert for traffic that is not malicious.
- **False negative**: an attack that raises no alert.
- **SID**: the signature ID that identifies a rule.

## Lesson 3: Placement in the network

Where a sensor sits decides what it sees and what it can do. A good sensor in the wrong place sees nothing useful.

### Key ideas
- **A sensor only inspects the traffic it sees.** Traffic that never crosses it is not checked. This is why placement is a design decision, not an afterthought.
- **Common placements.** Behind the internet firewall shows attacks that got past the perimeter. In front of the firewall shows everything aimed at you, which is noisy. At the DMZ shows attacks on public servers. At the data centre edge or between internal segments shows lateral movement.
- **Three ways to feed a passive sensor.** A **SPAN port** (port mirroring) on a switch copies traffic to a sensor. A **network TAP** is a device placed in the cable that copies traffic without relying on switch settings and does not drop packets under load. Cloud networks offer their own traffic mirroring features.
- **Inline placement uses a pair of interfaces.** The sensor bridges traffic between two interfaces, or the IPS runs inside a firewall and inspects traffic as it forwards it.
- **SPAN has limits.** A busy mirrored port can drop packets, and a switch gives SPAN a lower priority than normal forwarding. A sensor that misses packets can miss attacks.
- **Asymmetric routing breaks inspection.** If the request goes through one sensor and the reply through another, neither sees the whole conversation and stateful rules fail.
- **Size the sensor for the traffic.** Throughput falls when many rules are on or when it decrypts traffic. Test with realistic traffic before putting an IPS inline.
- **Internal sensors matter.** Most perimeter-only designs see attacks arrive but not what happens after a laptop is compromised.

### In practice
A company with an internet edge, a DMZ and internal servers uses three sensors. An inline IPS in the edge firewall blocks well-known attacks aimed at the DMZ. A passive sensor on a SPAN port at the data centre switch watches traffic between user VLANs and servers. A third passive sensor monitors the DMZ switch. The data-centre sensor is passive on purpose: an inline failure there would stop all server access, so the team prefers alerts there until they trust the rules.

A Suricata inline deployment on Linux typically uses a queue, with firewall rules sending traffic to it (shown for illustration, not a full configuration):

```bash
sudo iptables -I FORWARD -j NFQUEUE --queue-num 0
sudo suricata -c /etc/suricata/suricata.yaml -q 0
```

If the `suricata` process stops with a plain queue rule like this, forwarded traffic is dropped, since nothing is reading the queue. The `--queue-bypass` option of the `NFQUEUE` target lets traffic pass instead when no program is listening, which is a fail-open choice.

### Common mistakes
- Mirroring a 10 Gbps uplink to a 1 Gbps sensor port and losing packets without noticing.
- Putting a sensor where traffic is encrypted end to end and expecting content matches.
- Ignoring asymmetric routing.
- Inspecting only the perimeter.
- Placing an inline device in a link that cannot tolerate an outage and having no bypass.

### Key terms
- **SPAN (port mirroring)**: a switch feature that copies traffic from one port to another.
- **TAP**: a hardware device that copies traffic from a link.
- **Perimeter sensor**: a sensor at the edge of the network.
- **Asymmetric routing**: request and reply taking different paths.
- **Bypass**: a mode where traffic continues when the inline device is not working.

## Lesson 4: Tune false positives

A new sensor on a real network produces more alerts than anyone can read. Tuning is the work of keeping the alerts that matter and removing the ones that do not, without leaving gaps.

### Key ideas
- **Start in alert-only mode.** Watch for days or weeks before blocking, so you learn which rules fire on normal traffic.
- **Find the noisiest rules first.** A handful of rules usually produce most of the alerts. Count alerts by rule ID and by source, and look at the top ten.
- **Decide why each rule is noisy.** The cause is one of these: the rule is for a product you do not run, the rule is too broad, a legitimate system behaves like an attack (a vulnerability scanner, a backup job, a monitoring tool), or there is a real problem to fix.
- **Pick the narrowest fix.** In order of preference: fix the cause (patch or stop the legitimate scanner from acting like an attack), restrict the rule to the right networks or servers, suppress the rule for one known-good source, reduce how often it alerts, and only last disable the rule.
- **Suppress, threshold and disable differ.** A **suppression** hides alerts for a rule from a specific address. A **threshold** limits alerts, such as one per source per minute. **Disabling** removes the rule everywhere, which is the widest gap.
- **Set variables correctly.** Rules rely on definitions such as `HOME_NET` and `EXTERNAL_NET`. If `HOME_NET` does not list your real address ranges, many rules never fire or fire wrongly.
- **Record each change.** Write down what you changed, why, who approved it and when to review it. Without notes, nobody knows later why protection is missing.
- **Test after tuning.** Replay known attack traffic in a lab or use a safe test to confirm that important rules still fire.
- **Tune for blocking separately.** A rule set to alert may be fine, and still too risky to use with the `drop` action.

### In practice
The security analyst sees 12,000 alerts a day, and one rule, which flags many port-scan-like connections, produces 9,000 of them. The source is a vulnerability scanner at `10.20.5.15` that the team runs every night. The analyst suppresses that rule for that one source, leaving it active for every other address. In Suricata's `threshold.config`:

```text
suppress gen_id 1, sig_id 2010937, track by_src, ip 10.20.5.15
```

A second rule produces 500 alerts a day from many external addresses scanning the web server. Real, but not actionable. A threshold keeps one alert per source every hour instead:

```text
threshold gen_id 1, sig_id 2010938, type limit, track by_src, count 1, seconds 3600
```

The `sig_id` values here are examples only. Look up the real ID of the rule in your own alert logs. Syntax for suppressions and thresholds differs between Snort 2, Snort 3 and Suricata, so use the form your version documents.

### Common mistakes
- Disabling a rule because it is loud, without finding out why.
- Suppressing a rule for a whole subnet when one host is the cause.
- Leaving `HOME_NET` set to `any` or to a default that does not match the network.
- Tuning with no notes, so the next engineer cannot tell what is missing.
- Changing rules and never testing that real attacks are still detected.

### Key terms
- **Tuning**: adjusting rules and settings to reduce noise while keeping protection.
- **Suppression**: hiding alerts from a rule for chosen addresses.
- **Threshold**: limiting how often a rule alerts.
- **HOME_NET**: the variable listing the networks you protect.
- **Alert fatigue**: analysts missing real alerts because there are too many.

## Lesson 5: Respond to alerts

An alert is a question, not an answer. Someone must decide whether it is real, what it affected and what to do. A clear process makes this quick and consistent.

### Key ideas
- **Triage first.** Read the alert: rule name, source and destination, time, direction and the packet or payload that matched. Decide if it is a likely true positive, a likely false positive or unclear.
- **Gather context.** Is the target vulnerable to this attack? Did the connection succeed? A request that got an HTTP 404 reply is very different from one that returned a file. Check firewall, proxy, server and endpoint logs for the same time.
- **Severity depends on the asset and the result.** An attack on a patched test server that failed is low. A successful one on a database that holds customer records is high. Rule priority is only a starting point.
- **Follow a runbook.** A runbook lists steps for each type of alert so the response does not depend on who is on duty. Include who to call and when to escalate.
- **Contain when it is real.** Block the source at the firewall, isolate the affected host from the network, disable a compromised account. Contain first and investigate after when the damage is growing.
- **Keep evidence.** Save the alert, a packet capture if the sensor keeps one and the logs, before changing anything. Evidence supports the investigation and any later report.
- **Close the loop.** After an incident, ask whether a rule should be added, tuned or changed to block. A false positive is feedback for tuning, and a missed attack is feedback for new detection.
- **Send alerts to one place.** A SIEM or a ticket queue gives analysts one list and lets them link alerts from different sources.

### In practice
An alert fires at 02:14: a rule for a SQL injection attempt against the web server at `172.16.50.10`, from `203.0.113.45`. The analyst checks the web server log and sees the request returned HTTP 403 from the web application firewall. The database logs show no unusual queries. The attempt failed. The analyst records it as a blocked attack, adds the source to a watch list and sees that the same source later tries other paths. The analyst raises it to the firewall team, who block `203.0.113.45` at the edge for 24 hours.

A quick check on a Linux sensor that logs in Suricata's EVE JSON format, counting alerts by rule:

```bash
jq -r 'select(.event_type=="alert") | .alert.signature' /var/log/suricata/eve.json | sort | uniq -c | sort -rn | head
```

That one command shows the loudest rules, which is where tuning starts.

### Common mistakes
- Closing alerts without checking whether the attack succeeded.
- Blocking an address in a panic and breaking a customer's access.
- Changing the compromised system before saving evidence.
- Having no written escalation path for night or weekend alerts.
- Never feeding what you learn back into the rules.

### Key terms
- **Triage**: a quick first assessment of an alert's importance and truth.
- **True positive**: an alert for real malicious activity.
- **Runbook**: step-by-step instructions for handling a type of alert.
- **Containment**: limiting the damage by blocking or isolating.
- **SIEM**: a system that collects and correlates logs and alerts.
