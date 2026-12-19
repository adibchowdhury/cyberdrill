# Module 21: Intrusion Detection and Prevention

A firewall decides who may connect. It says little about what happens inside an allowed connection. Intrusion detection and prevention systems fill that gap: they watch traffic, compare it with what is known to be bad or normal, and raise an alert or block it. They are also famous for noise. A sensor in the wrong place sees nothing, and a sensor nobody tunes buries the team in false alerts. This module teaches the difference between IDS and IPS, how detection methods work, how to read Suricata and Snort rules, where to place sensors, and how to tune alerts so the useful ones are still noticed. It covers defending networks you are responsible for.

## Lesson 1: IDS versus IPS and when each fits

Both systems inspect traffic for signs of an attack. The difference is what they do about it.

### Key ideas
- An **intrusion detection system (IDS)** watches a copy of the traffic and **alerts**. It does not sit in the path, so it cannot stop anything and cannot break traffic if it fails.
- An **intrusion prevention system (IPS)** sits **inline**: traffic passes through it, and it can **drop** malicious packets or reset connections as well as alert.
- A **network-based** system (NIDS or NIPS) watches network traffic. A **host-based** system (HIDS or HIPS) watches one machine's files, processes and logs. Examples of host-based tools are Wazuh and OSSEC.
- Inline means risk. A failed or overloaded IPS can block legitimate traffic or take a link down. Many IPS devices are configured to **fail open** (pass traffic) or **fail closed** (block it); choose deliberately.
- A **false positive** is an alert for harmless activity. A **false negative** is an attack that raised no alert. A **true positive** is a real attack that was detected. Preventing automatically makes false positives costly, because each one blocks a real user.
- Encrypted traffic limits what a network sensor can see. It still sees addresses, ports, timing and, for TLS, some handshake details, but not the content unless traffic is decrypted at a proxy or gateway.
- An IDS or IPS complements a firewall. The firewall enforces who may talk to whom; the IDS or IPS looks inside what is allowed.

### In practice
- Many teams start in detection mode, watch the alerts for weeks, and only switch well-understood, high-confidence rules to blocking. This is the usual route from IDS to IPS.
- Suricata can run as either. In IDS mode it reads a copy of traffic (from a mirror port or tap). In IPS mode it runs inline and rules use the `drop` action instead of `alert`.
- Check that Suricata is running and which interface it reads on a Linux sensor:

```bash
sudo systemctl status suricata
sudo suricata --build-info | head -20
sudo suricata -T -c /etc/suricata/suricata.yaml
```

The last command tests the configuration without starting the engine.

### Common mistakes
- Putting an IPS inline in a critical path with no plan for failure or maintenance.
- Turning on blocking for every rule on day one, then blocking a business application.
- Treating "no alerts" as "no attacks". It may mean the sensor sees nothing useful.
- Forgetting that encrypted traffic hides content from a network sensor.

### Key terms
- **IDS**: a system that detects and alerts on suspicious activity but does not block it.
- **IPS**: an inline system that can block or reset malicious traffic.
- **NIDS / HIDS**: network-based and host-based detection.
- **False positive / false negative**: an alert for harmless activity, and a missed attack.

## Lesson 2: Signature, anomaly and behavioural detection

A sensor needs a way to decide what counts as suspicious. There are three common approaches, and real products combine them.

### Key ideas
- **Signature-based** detection matches traffic against patterns of known attacks: specific byte sequences, protocol fields, or known malicious domains and addresses. It is precise and easy to explain, but it only finds what someone has already written a rule for.
- **Anomaly-based** detection learns what is normal for the network and flags deviations, such as a server that suddenly sends gigabytes to an unknown host. It can notice new attacks, but it produces more false positives and needs time to build a baseline.
- **Behavioural** detection looks for patterns of activity rather than single events, such as one host contacting many internal hosts in a minute or a workstation beaconing to the same address at regular intervals. It maps well to attacker techniques in MITRE ATT&CK.
- **Reputation and threat-intelligence** feeds supply lists of known bad addresses, domains and file hashes. They are cheap to apply but go stale quickly.
- Signatures are only as good as their **rule sets**. Common free sets include the Emerging Threats Open rules, maintained for Suricata and Snort. Commercial sets add faster updates.
- No method finds everything. Layering signatures for known threats with anomaly and behaviour checks gives better coverage, and logs from endpoints and DNS fill in what the network cannot show.

### In practice
- A signature fits a known exploit string in a web request. An anomaly check fits "this printer has never sent data outside the country, and now it does". A behavioural check fits "one workstation tried 200 internal SMB connections in two minutes", a pattern that often goes with malware spreading.
- Update rules on a schedule, and test them before enabling them in blocking mode. With Suricata, the `suricata-update` tool fetches rule sources:

```bash
sudo suricata-update list-sources
sudo suricata-update
sudo systemctl restart suricata
```

- Keep a record of which rule sets are enabled and when they last changed, so you can say why an alert started or stopped.

### Common mistakes
- Believing a signature set alone is "complete" protection. New or modified attacks will not match.
- Switching on anomaly detection without a baseline period, then ignoring every alert because most are noise.
- Never updating rules, so the sensor misses recent threats.
- Treating an alert as proof of compromise. An alert is a lead to investigate.

### Key terms
- **Signature**: a pattern that matches a known attack.
- **Anomaly detection**: flagging activity that departs from a learned normal.
- **Baseline**: a record of what normal traffic looks like.
- **Rule set**: a collection of detection rules, such as Emerging Threats Open.

## Lesson 3: Suricata and Snort rules explained

Suricata and Snort are the two best-known open-source engines. Their rule languages are close enough that a basic rule reads the same in both. Learning to read a rule lets you understand an alert and judge whether it is reliable.

### Key ideas
- A rule has a **header** and **options**. The header says what traffic to look at; the options, in parentheses, say what to look for and what to report.
- The header is: `action protocol source_address source_port direction destination_address destination_port`. Common actions are `alert`, `drop` (IPS mode), `reject` and `pass`. The direction `->` means source to destination; `<>` means either way.
- Address variables such as `$HOME_NET` (your network) and `$EXTERNAL_NET` (everything else) are set in the configuration, so rules do not hard-code addresses. If `$HOME_NET` is wrong, many rules will not fire.
- Important options: `msg` (the alert text), `content` (bytes or text to find), `flow` (direction and connection state, such as `established,to_server`), `sid` (the unique rule ID), `rev` (the revision number), `classtype` (the category) and `reference` (a link to a CVE or write-up).
- Modifiers such as `http.uri` or `dns.query` tell the engine to look inside a particular protocol field instead of the raw packet. Matching a specific field is faster and gives fewer false positives.
- Suricata can also log everything it sees in an **EVE JSON** file (`eve.json`), including alerts, DNS, HTTP and TLS metadata. This log is the usual input to a SIEM.

### In practice
- A simple custom rule that alerts when a host on the internal network makes a DNS request for a made-up test domain:

```text
alert dns $HOME_NET any -> any any (msg:"LOCAL Lab test domain lookup"; dns.query; content:"canary.example.test"; nocase; classtype:policy-violation; sid:1000001; rev:1;)
```

Read it left to right: alert on DNS traffic from the home network, to anywhere, where the DNS query contains `canary.example.test`, ignoring case, and label it with SID 1000001. Local rules should use SIDs of 1000000 or higher so they do not clash with published rule sets.

- Test a rule file before deploying it, then watch the alert log:

```bash
sudo suricata -T -c /etc/suricata/suricata.yaml -S /etc/suricata/rules/local.rules
sudo tail -f /var/log/suricata/fast.log
```

- To see alert events as structured data, filter the JSON log with `jq`:

```bash
sudo jq 'select(.event_type=="alert") | {timestamp, src_ip, dest_ip, alert: .alert.signature}' /var/log/suricata/eve.json
```

- Snort 3 uses a similar syntax, with a different configuration style. The skill of reading header and options carries over.

### Common mistakes
- Writing very broad `content` matches such as a single common word, which fire constantly.
- Matching raw packets when a protocol field modifier would be more precise.
- Reusing or editing published `sid` values, which breaks updates and tracking.
- Leaving `$HOME_NET` at its default when the real network uses different address ranges.

### Key terms
- **Rule header**: the action, protocol, addresses, ports and direction.
- **Rule option**: a setting in parentheses, such as `msg`, `content` or `sid`.
- **SID**: the unique signature ID of a rule.
- **EVE JSON**: Suricata's structured log of alerts and protocol events.

## Lesson 4: Sensor placement and network taps

A perfect rule set is useless if the sensor never sees the traffic. Where you put sensors decides what you can detect.

{{visual:ids-tap-vs-inline}}

### Key ideas
- A network sensor only sees traffic that reaches its interface. On a modern **switched** network, a host sees only its own traffic, so a sensor needs a copy of the traffic.
- A **SPAN port** (also called a mirror port) copies traffic from chosen ports or VLANs to a monitoring port. It is cheap and easy, but the switch can drop mirrored packets when busy and it adds load to the switch.
- A **network tap** is a device placed in a link that passes a copy of all traffic to a monitoring port. A passive tap does not drop packets under load and does not depend on switch configuration, but costs more and needs a short outage to install.
- Useful placement points include: **behind the perimeter firewall**, to see what got past it; **between the internet and the firewall**, to see all attacks (very noisy); **in front of the data centre or server VLANs**; and **at key internal boundaries**, where an attacker would move sideways. **East-west** (internal) traffic is where most intrusions are visible after the first foothold, so internal sensors matter as much as the edge.
- In **virtual and cloud** environments, mirroring is done through the platform's own feature, such as virtual switch port mirroring or cloud traffic mirroring services, or by running sensor software on the host.
- Consider capacity. A sensor must keep up with the link's traffic, or it will drop packets and miss attacks. Check its drop counters.
- Sensor management traffic should travel on a separate, protected network. A sensor is a high-value target because it holds a copy of everything it sees.

### In practice
- On a Cisco switch, a SPAN session that copies a server VLAN to a monitoring port looks like this (interface and VLAN numbers are examples):

```text
monitor session 1 source vlan 20 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

- Confirm the sensor sees the traffic and is not dropping packets. On Linux, check the interface counters, then Suricata's statistics log:

```bash
ip -s link show eth1
sudo grep -E "capture.kernel_(packets|drops)" /var/log/suricata/stats.log | tail -4
```

A steadily rising drop count means the sensor is overloaded or badly tuned.

- Sketch the network first: list the zones (internet, DMZ, servers, users, management), mark where traffic crosses between them, and place sensors where the most important flows cross.

### Common mistakes
- Putting the only sensor on the internet side and calling the network covered.
- Mirroring too many VLANs onto one link, so the monitoring port is overloaded and packets are lost.
- Forgetting that traffic between two hosts on the same switch never reaches a sensor at the edge.
- Placing an inline IPS with no bypass or failover plan.

### Key terms
- **SPAN / mirror port**: a switch feature that copies traffic to a monitoring port.
- **Network tap**: a device in a link that copies all traffic to a sensor.
- **East-west traffic**: traffic between systems inside the network.
- **Sensor**: the system that captures and inspects traffic.

## Lesson 5: Tuning alerts and handling false positives

A new sensor produces a flood of alerts. Tuning turns the flood into a short list worth reading. The goal is not zero alerts; it is that the alerts left are ones someone will act on.

### Key ideas
- Start by looking at **which rules fire most**. A handful of rules usually produce most of the alerts. Ask for each: is the traffic really harmless, expected in this network, or is the rule badly written?
- Tuning options, from least to most drastic: **suppress** an alert for a specific source or destination (for example a known vulnerability scanner); **threshold or rate-limit** a rule so a burst gives one alert; **change the rule** to be more precise; **disable** a rule that does not apply to your environment (for example a rule for software you do not run).
- Prefer narrow changes. Suppressing one scanner address is safer than disabling a rule for everyone.
- Keep a **tuning record**: what changed, why, who approved it and when. This makes the work reviewable and stops the same noisy rule being "fixed" again every month.
- Tune against the **threat that matters**. Raise priority for rules about things you care about, such as access to a database server from an unexpected host, and lower it for low-value reconnaissance noise from the internet.
- Re-check regularly. Networks change, rule sets update and the right tuning changes with them. Look for **silent rules**, those that never fire, and check they still make sense.
- Alerts are most useful when combined with context: what the host is, who owns it, and what else it did. Sending alerts to a SIEM lets you correlate them with other logs.

### In practice
- Find the noisiest rules in Suricata's JSON log:

```bash
sudo jq -r 'select(.event_type=="alert") | .alert.signature' /var/log/suricata/eve.json | sort | uniq -c | sort -rn | head -10
```

- Suppress one rule for one trusted scanner, in Suricata's `threshold.config` file. The address is a documentation example:

```text
suppress gen_id 1, sig_id 2010935, track by_src, ip 192.0.2.50
```

- Limit a rule to one alert per source every 60 seconds:

```text
threshold gen_id 1, sig_id 2010935, type limit, track by_src, count 1, seconds 60
```

- Before changing a rule, test the effect: replay a saved capture through the sensor in a lab and compare the alerts before and after.

```bash
suricata -r sample.pcap -c /etc/suricata/suricata.yaml -l /tmp/suricata-test
```

### Common mistakes
- Disabling noisy rules without checking whether the traffic is actually malicious.
- Suppressing an alert for a whole network range when a single host would do.
- Tuning with no written record, so nobody knows why a rule is off.
- Never revisiting tuning, so old suppressions hide new attacks.

### Key terms
- **Tuning**: adjusting rules and thresholds so alerts are accurate and manageable.
- **Suppression**: ignoring a rule's alerts for chosen sources or destinations.
- **Threshold**: a limit on how often a rule can alert.
- **Alert fatigue**: analysts missing real alerts because there are too many unimportant ones.
