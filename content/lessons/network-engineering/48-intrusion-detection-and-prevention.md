# Module 48: Intrusion Detection and Prevention

Firewalls and access lists decide who may talk to whom. They say little about what is inside the conversations they allow. An attacker who sends a malicious request to a permitted web server on TCP 443 or 80 passes straight through a port-based rule. Intrusion detection and prevention systems inspect the traffic itself and raise a flag when it looks like an attack. This module covers the difference between detection and prevention, how signature and anomaly detection work, where to place sensors, how to tune out false positives and how to respond to an alert. Examples use Snort-style and Suricata-style rule syntax, Cisco IOS for the switch settings, and invented values from private and documentation ranges. Rule syntax and file names vary by product and version, so check your product's documentation before you change a production sensor.

The examples follow an invented company, Northfield Supplies. It has an internet edge firewall, a DMZ (a separate network for servers the public can reach) holding a web server at `172.16.50.10`, internal servers, and a vulnerability scanner at `10.20.5.15` that the IT team runs every night.

## Lesson 1: IDS vs IPS

Northfield's firewall allows the public to reach its web server on TCP port 443. That is the whole point of the server, so the rule cannot be removed. But an attacker can send a harmful request through that same open port, and a rule that only looks at addresses and ports sees an ordinary visitor. This lesson introduces the two kinds of system that look inside the traffic, explains how they differ in what they can do, and shows why choosing between them is a risk decision as much as a technical one.

### Looking inside permitted traffic

A firewall rule such as "allow TCP 443 from anywhere to the web server" works from the packet's outside: source address, destination address, protocol and port. It does not read what the request says. The attack may be a request whose path tries to read files the application should never reveal, or a form field stuffed with database commands. To catch that, a device must read the content and compare it with what it knows about attacks.

An **intrusion detection system (IDS)** does that reading and raises an alert when it finds something suspicious. An **intrusion prevention system (IPS)** does the same reading and can also act on the traffic. In many products, including the open-source engines Snort and Suricata, the detection engine is the same, and the difference lies in where the device is connected and what it is allowed to do.

### The passive sensor

An IDS is **passive**. It receives a copy of the traffic, for instance through a mirrored switch port, and examines the copy. Because the original packets have already continued toward their destination, an IDS cannot stop the packet that triggered the alert. At best it can react afterwards, by sending a reset to end the connection or by asking a firewall to block the source address. Those steps arrive after the first harmful packet has already been delivered.

The benefit of passive placement is safety. The sensor is not in the path, so if it crashes, overloads or is misconfigured, user traffic is untouched. This makes an IDS the natural way to start: you can learn what your network looks like and which rules are noisy at no risk to the business.

### The inline sensor

An IPS is **inline**, which means traffic must pass through it to get anywhere. Since it holds the packet before forwarding, it can drop it, reset the connection or block the sender, so the harmful request never reaches the web server. Northfield's edge firewall might include an IPS feature that inspects traffic as it forwards it. Products that combine filtering and deep inspection are often sold as next-generation firewalls.

The price of control is risk. An inline device is a new point of failure, and it adds a little delay to every packet. When it fails, the design must say what happens. **Fail-open** lets traffic continue uninspected, which keeps the business running and leaves it unprotected. **Fail-closed** stops traffic, which is safe and causes an outage. Hardware IPS devices often have a bypass feature that switches to a straight-through connection if power fails. Which behaviour is right depends on the link: a guest Wi-Fi might fail closed, while the link to the payment system might fail open until someone can respond.

### Why the cost of a mistake differs

Every detection system sometimes raises an alert for traffic that is harmless, called a **false positive**. In an IDS, the cost is an analyst's time. In an IPS set to block, the cost is a real customer or application being cut off. For that reason, teams rarely turn on blocking for every rule at once. They run alert-only first, learn which rules are accurate, and then move only the most reliable ones to blocking. Many sensors support this by letting each rule carry its own action.

### Network and host sensors, and encryption

A network sensor, **NIDS** or **NIPS**, watches traffic on the network. A host-based one, **HIDS** or **HIPS**, runs on a server or laptop and can also see files, processes and logs, things the network cannot. This module focuses on the network kind.

Network sensors have one important blind spot: encryption. When a session uses TLS, the sensor sees addresses, ports and the handshake but not the request inside. To inspect it, the traffic must be decrypted first, for example at a reverse proxy or a firewall that holds the web server's certificate. Without that step, the sensor is watching sealed envelopes, and a design that relies on content rules for encrypted traffic gives false comfort.

### In practice

Northfield starts with an IDS. A sensor receives a mirrored copy of the traffic at the internet edge. For three months it only alerts, and the team learns what normal looks like and which rules are noisy. Then they move the most reliable rules to an inline IPS and keep the rest in alert-only mode.

On a Cisco Catalyst switch, a SPAN session copies traffic to a sensor:

```text
monitor session 1 source interface GigabitEthernet1/0/1 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

The first line chooses the port to copy, in both directions. The second names the port where the sensor is connected. Anything the sensor sends on that port is not forwarded to the network, so keep the sensor port dedicated.

In Suricata, the same rule behaves according to the mode. A rule with the action `drop` blocks only when the sensor runs inline. In a passive deployment it is logged as an alert.

### Common mistakes

- Putting a brand-new IPS inline with every rule set to block on day one.
- Forgetting to plan what happens when the inline sensor loses power or crashes.
- Assuming an IDS stops attacks. It tells you about them.
- Buying a sensor for traffic it cannot read because it is encrypted.
- Sending alerts to a mailbox nobody reads.

### Key ideas

- Firewall rules see addresses and ports. IDS and IPS read the content of permitted traffic.
- An IDS is passive and alerts. It cannot stop the packet that triggered the alert.
- An IPS is inline and can drop traffic, at the price of being a possible point of failure.
- Choose fail-open or fail-closed for each link on purpose.
- False positives are cheap in an IDS and expensive in an IPS, so start in alert-only mode.
- Encrypted traffic is unreadable to a sensor unless it is decrypted somewhere first.

### Key terms

- **IDS**: a system that detects suspicious traffic and alerts.
- **IPS**: an inline system that can also block suspicious traffic.
- **Inline**: placed in the traffic path so packets pass through the device.
- **Fail-open / fail-closed**: what traffic does when an inline device fails: pass unchecked or stop.
- **NIDS / HIDS**: network-based and host-based detection.

## Lesson 2: Signature and anomaly detection

A sensor sees thousands of packets every second, and it needs a way to decide which of them deserve a person's attention. There are two main ways to decide, and they fail in opposite ways. This lesson explains both, shows you how to read a real rule line by line, and explains why most deployments use both.

### Matching known patterns

Signature detection works the way a security guard works from a wanted poster. A **signature**, also called a **rule**, describes something specific that is known to be bad: a byte pattern in a request, a header value, an unusual combination of port and protocol, or a series of events in a particular order. When traffic matches, the sensor raises an alert that names the rule.

The strength of signatures is precision. If the rule says "a request for this path to this port", then the alert tells the analyst exactly what happened, and it is easy to explain to the person who owns the server. The weakness is that a signature exists only for attacks that somebody has already seen and described. A brand-new attack, or an old one that has been slightly changed to avoid the pattern, passes unnoticed until a rule is written.

For this reason, rules come from people who study attacks. Vendors and communities publish rule sets and update them often, for example the Snort Subscriber and Community rules, or the Emerging Threats rules that are widely used with Suricata. You can also write **local rules** for your own environment, and they use signature IDs from a range kept for local use, commonly 1,000,000 and above, so they never clash with published ones.

### Reading a rule

A rule has two halves. The **header** says where to look: the action, the protocol, the source and its port, the direction of traffic, and the destination and its port. The **options**, in brackets, say what to look for and how to label the alert. Here is a Snort-style rule that alerts when someone requests a backup path that Northfield's web application should never serve:

```text
alert tcp $EXTERNAL_NET any -> $HOME_NET 80 (msg:"LOCAL web request for /admin-backup path"; flow:to_server,established; content:"GET"; http_method; content:"/admin-backup"; http_uri; classtype:web-application-attack; sid:1000001; rev:1;)
```

Read it from the left. `alert` is the action. `tcp` is the protocol. `$EXTERNAL_NET any` is traffic from outside networks, from any port. The arrow `->` shows the direction, toward `$HOME_NET` on port 80. Both `$EXTERNAL_NET` and `$HOME_NET` are variables you set to match your own network.

Inside the brackets, `msg` is the text shown in the alert. `flow:to_server,established` means "only in an established connection, from the client toward the server". The two `content` options with `http_method` and `http_uri` match the request method and the path. `classtype` gives the alert a category, `sid` is the unique signature ID, and `rev` counts revisions of the rule. Suricata uses very similar syntax, though some keywords differ (for example `http.method` and `http.uri` in newer versions, and sticky buffers in Snort 3), so write rules for the engine you run.

### Looking for the unusual

Anomaly detection is the opposite approach. It does not know what attacks look like. It learns what is normal, the **baseline**, and alerts when something departs from it. The baseline might cover the volume of traffic a host normally sends, the protocols it normally uses, or the hours at which people usually log in.

The strength is that it can notice something nobody has described. Suppose a workstation at Northfield usually sends about 20 MB of data a day. One night it sends 4 GB to an address it has never contacted. No signature matches, because no known attack was used, but the baseline is broken and an alert is raised.

The weakness is that unusual is not the same as malicious. The monthly backup also looks like a spike. And a baseline built during an unusual week, such as the week of the annual stock take, teaches the system the wrong idea of normal. Anomaly systems therefore need careful setup, and they raise more alerts that turn out to be harmless.

### Other methods

Other detection methods fill the gaps. **Protocol anomaly** checks flag traffic that breaks a protocol's own rules, such as an oversized field in a DNS message. **Reputation lists** flag traffic to and from addresses known to be used for attacks. Newer products add machine learning, which is a form of anomaly detection and shares its trade-offs: it can find the unexpected, and it is harder to explain why it raised an alert. When a vendor says its product uses machine learning, ask what it learns from, how long it takes to build a baseline, and what an analyst sees when it alerts. An alert that says only "score 87" gives the analyst nothing to check.

### Two ways to be wrong

No method is perfect, and every sensor makes two kinds of error. A **false positive** is an alert for harmless traffic. A **false negative** is an attack that raised no alert. Reducing one tends to increase the other: a rule made very specific raises fewer false alarms and misses more variations of the attack. The engineer's job is to choose where the balance sits for each rule, and signature and anomaly detection together cover each other's weaknesses.

Rules also need maintenance. A rule written for a vulnerability does nothing useful on systems that are already patched, and it still costs processing time. Rule sets are updated continuously, and your sensor must be too.

### In practice

To confirm that the local rule works, place it in the sensor's local rules file, reload the rules, and from a test machine in a lab send a request for `/admin-backup` to the web server. The alert should appear with the message you wrote. If it does not, check three things in order: whether the variables `$HOME_NET` and `$EXTERNAL_NET` match your network, whether the sensor sees the traffic, and whether the `sid` is unique.

For anomaly detection, a flow collector summarises how much each host sends. The analyst sees the 4 GB transfer from the workstation to an unknown address. The next step is not a rule change but an investigation: who uses that workstation, what ran at that time, and where the data went.

### Common mistakes

- Believing signatures catch everything. A new attack has no signature yet.
- Believing anomaly detection is simple. A baseline built during an unusual week gives bad results.
- Turning on every rule in a rule set. Many apply to products you do not run.
- Writing a local rule without a unique `sid`, or reusing an existing one.
- Letting rule sets go out of date for months.

### Key ideas

- A signature matches a known pattern. It is precise and misses attacks nobody has described.
- Anomaly detection compares behaviour with a baseline. It can find new attacks and also flags harmless oddities.
- A rule has a header (action, protocol, addresses, ports, direction) and options (what to match and how to label it).
- Local rules use IDs from a range kept for local use, and every `sid` must be unique.
- Every sensor has false positives and false negatives, and reducing one tends to raise the other.
- Use both methods, and keep rule sets current.

### Key terms

- **Signature (rule)**: a description of a known malicious pattern.
- **Anomaly detection**: alerting on behaviour that departs from a baseline.
- **Baseline**: a record of what normal looks like.
- **False positive**: an alert for traffic that is not malicious.
- **False negative**: an attack that raises no alert.
- **SID**: the signature ID that identifies a rule.

## Lesson 3: Placement in the network

A sensor can only judge traffic it sees. An excellent sensor connected to the wrong place produces silence, and silence feels like safety. This lesson explains how a sensor receives traffic, where in Northfield's network sensors earn their cost, and the problems that make a sensor miss attacks without telling anyone.

### Where sensors earn their keep

Start with the picture of Northfield's network: the internet, the edge firewall, a DMZ with the public web server, and behind it the internal network with user VLANs and servers. A sensor can sit at several points, and each shows a different story.

A sensor in front of the firewall sees everything aimed at the company, including the huge background noise of automated scans that the firewall will drop anyway. It is noisy and rarely useful to read. A sensor behind the firewall sees only what the firewall allowed, so every alert there is an attack that passed the perimeter, which is more interesting. A sensor at the DMZ watches the attacks on public servers. A sensor between internal segments, or at the data centre edge, sees the **lateral movement** that follows a compromise: a laptop infected through an email attachment probing file servers. Many designs that inspect only the perimeter see attacks arrive and learn nothing about what happens afterwards.

### How a passive sensor gets traffic

An ordinary switch sends frames only to the port where the destination lives, so a sensor plugged into a spare port sees almost nothing. There are two ways to give it a copy.

A **SPAN port**, also called port mirroring, is a switch feature that copies the traffic of chosen ports or VLANs to another port. It needs no extra hardware, and the lesson before showed the commands. It has limits. The switch treats mirroring as lower priority than forwarding, so on a busy switch the copy can lose packets, and the sensor will miss attacks without any warning. Copying a 10 Gbps uplink to a 1 Gbps sensor port makes loss certain.

A **network TAP** is a small device placed in the cable itself. It copies the signal in hardware, does not depend on switch settings and does not drop packets under load. It costs money and needs a short interruption to install, so it is chosen for the links that matter most. Cloud networks offer their own mirroring features, which work like SPAN for virtual networks.

### How an inline sensor is connected

An inline sensor sits in the path. It can bridge traffic between two interfaces, so it looks like a cable with intelligence, or the IPS can run inside the firewall and inspect packets as it forwards them. Either way, every packet must pass through it, which brings the failure question of the first lesson. Good inline designs include a bypass, either in hardware or in software, so that a failed sensor does not take the link down unless the team wants that.

### The problem of one-way traffic

Many attacks span several packets in both directions, and stateful rules need to see both sides. If the request leaves Northfield through one path and the reply returns through another, a sensor on only one of the paths sees half the conversation. It may never see a response that would show whether the attack worked, and rules that depend on the connection's state, such as `established`, will not fire. This is **asymmetric routing**. When placing a sensor, check that both directions of the traffic you care about pass the same point, or place the sensor where the paths come together.

### What a mirror actually copies

A SPAN session can copy a single port, several ports or a whole VLAN, and on some switches it can carry the copy across the network to a sensor in another room. Decide what you want to see before you choose. Mirroring the web server's port shows requests to that server and nothing else. Mirroring the uplink between the access layer and the core shows everything that leaves a floor, but it also doubles the volume the sensor has to cope with, because traffic mirrored in both directions can be large. Traffic inside a tunnel or a VPN is carried inside another packet, and a sensor that does not understand the tunnel may inspect only the outer wrapper.

### Sizing for the real traffic

A sensor's advertised throughput is measured under good conditions. It falls when many rules are enabled, when it decrypts traffic, or when traffic is made of many small packets. Before putting an IPS inline, test it with realistic traffic and the real rule set, ideally at the busiest hour of the week, because an idle test network proves nothing. An undersized sensor that is passive drops packets and misses attacks, and most sensors keep a counter of packets they could not process. Read that counter regularly, since it is the only honest measure of what the sensor missed. An undersized sensor that is inline slows the network or, worse, fails it.

### In practice

Northfield uses three sensors. An inline IPS in the edge firewall blocks well-known attacks aimed at the DMZ. A passive sensor on a SPAN port at the data centre switch watches traffic between user VLANs and servers. A third passive sensor monitors the DMZ switch. The data centre sensor is passive on purpose: an inline failure there would stop all server access, so the team prefers alerts until they trust the rules.

A Suricata inline deployment on Linux can use a queue, with firewall rules sending traffic to it (shown for illustration, not a full configuration):

```bash
sudo iptables -I FORWARD -j NFQUEUE --queue-num 0
sudo suricata -c /etc/suricata/suricata.yaml -q 0
```

The first command tells the Linux firewall to pass every forwarded packet to queue 0 for a program to decide on. The second starts Suricata reading that queue. If the `suricata` process stops with a plain queue rule like this, forwarded traffic is dropped, since nothing is reading the queue. The `--queue-bypass` option of the `NFQUEUE` target lets traffic pass instead when no program is listening, which is a fail-open choice.

### Common mistakes

- Mirroring a 10 Gbps uplink to a 1 Gbps sensor port and losing packets without noticing.
- Putting a sensor where traffic is encrypted end to end and expecting content matches.
- Ignoring asymmetric routing.
- Inspecting only the perimeter.
- Placing an inline device in a link that cannot tolerate an outage and having no bypass.

### Key ideas

- A sensor inspects only traffic that crosses it, so placement is a design decision.
- Behind the firewall shows what got past it, the DMZ shows attacks on public servers, and internal sensors show lateral movement.
- A SPAN port is easy and can drop packets under load. A TAP copies in hardware and does not.
- Inline sensors bridge or run inside the firewall, and need a planned bypass.
- Asymmetric routing hides half of a conversation from a sensor.
- Test sensor throughput with realistic traffic and the real rule set.

### Key terms

- **SPAN (port mirroring)**: a switch feature that copies traffic from one port to another.
- **TAP**: a hardware device that copies traffic from a link.
- **Perimeter sensor**: a sensor at the edge of the network.
- **Asymmetric routing**: request and reply taking different paths.
- **Bypass**: a mode where traffic continues when the inline device is not working.

## Lesson 4: Tune false positives

A new sensor placed on a real network produces more alerts than anyone can read. If nothing is done, the team learns to ignore them, and the one alert that matters is lost in the pile. Tuning is the careful work of keeping the alerts that matter and removing the ones that do not, without leaving gaps in protection. This lesson follows one noisy day at Northfield and shows how to find the cause of each kind of noise and choose the smallest fix.

### Why tuning is needed

Rule sets are written for every network, so they contain rules for products you do not run, rules that are broad because the author could not know your environment, and rules that fire on the normal behaviour of legitimate tools. Without tuning, the analyst faces thousands of alerts a day. This leads to **alert fatigue**, where tired people stop reading alerts properly and real attacks are missed. The goal of tuning is that every alert that remains deserves a look.

### Start by watching

Begin in alert-only mode and watch for days or weeks before you block anything. This shows which rules fire on normal traffic, which saves you from the worst outcome of an IPS, blocking real work. During this period, count alerts by rule ID and by source address. A handful of rules usually produce most of the noise, so the top ten is the place to start. Keep the observation period long enough to include the rhythm of the business, such as the month-end reports and the weekly backup, because a rule that is quiet on a Tuesday may be loud on the last day of the month.

### Why is this rule noisy?

For each noisy rule, ask why before you touch it. There are four common reasons. The rule may be for a product or version you do not run. It may be too broad and match harmless traffic. A legitimate system may be behaving like an attack, such as a vulnerability scanner, a backup job or a monitoring tool. Or the rule may be correct and the alert reveals a real problem to fix, such as an application sending passwords in clear text.

The answer decides the remedy, which is why disabling a loud rule on reflex is a mistake. If the alert is real, silencing it hides the problem.

### Choose the narrowest fix

Pick the least drastic change that solves the problem. In order of preference:

1. Fix the cause: patch the system or change the tool so it stops behaving like an attack.
2. Restrict the rule to the networks or servers where it applies.
3. Suppress the rule for one known-good source.
4. Threshold the rule so it alerts less often.
5. Disable the rule, as the last resort.

Work down the list in order, and stop at the first step that solves the problem.

The three tools at the end differ in how much they hide. A **suppression** hides a rule's alerts for chosen addresses and leaves the rule active everywhere else. A **threshold** limits how many alerts are raised, for example one per source per hour, so you still learn that something is happening. **Disabling** removes the rule for every address, which is the widest gap you can create.

### Set the variables correctly

Rules depend on variables such as `HOME_NET` and `EXTERNAL_NET` to know which side is which. If `HOME_NET` does not list your real address ranges, many rules never fire, because traffic never seems to be heading for "home". Others fire wrongly, because internal addresses appear to be "external". Setting these correctly is the first tuning task on any new sensor, and a surprising number of poorly performing deployments have the defaults still in place. For Northfield, `HOME_NET` would list the office ranges, the DMZ and the data centre networks, and nothing else.

### Moving a rule from alert to block

When a rule has run in alert-only mode for long enough, you can consider changing its action from `alert` to `drop`. Ask three questions first. Have the alerts been accurate, meaning that nearly every one was a real attack or an attempt? Could a legitimate request ever match, for example a customer whose browser sends an unusual header? And what would a mistake cost, a nuisance or a lost sale? Promote only the rules that pass, a few at a time, and watch the traffic closely for the first days. Keep the old action written down, so that if a customer is blocked you can put the rule back to `alert` within minutes.

### Keep notes and test the result

Record every change: what you changed, why, who approved it and when to review it. Without notes, nobody knows in a year why protection is missing, and a suppression put in for a scanner that was retired stays in place forever. Finally, after tuning, test. Replay known attack traffic in a lab, or use a safe test request, to confirm that the important rules still fire. A tuning change that quietly silences the rule you most needed is worse than the noise it removed.

Tuning for blocking is separate from tuning for alerts. A rule whose alerts are acceptable for an analyst to read may still be too risky to run with the `drop` action, because a single false positive then cuts a customer off.

### In practice

At Northfield an analyst sees 12,000 alerts a day, and one rule that flags port-scan-like connections produces 9,000 of them. The analyst checks the source and finds the vulnerability scanner at `10.20.5.15`, which the team runs every night on purpose. The analyst suppresses that rule for that one source and leaves it active for every other address. In Suricata's `threshold.config`:

```text
suppress gen_id 1, sig_id 2010937, track by_src, ip 10.20.5.15
```

A second rule produces 500 alerts a day from many external addresses scanning the web server. The activity is real but not actionable. A threshold keeps one alert per source every hour instead:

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

### Key ideas

- Untuned sensors bury analysts in alerts, and alert fatigue hides real attacks.
- Watch in alert-only mode first and count alerts by rule and by source.
- Find out why a rule is noisy: wrong product, too broad, a legitimate tool, or a real problem.
- Use the narrowest fix: fix the cause, restrict, suppress, threshold, and only then disable.
- Set `HOME_NET` and `EXTERNAL_NET` correctly, record each change and test that important rules still fire.

### Key terms

- **Tuning**: adjusting rules and settings to reduce noise while keeping protection.
- **Suppression**: hiding alerts from a rule for chosen addresses.
- **Threshold**: limiting how often a rule alerts.
- **HOME_NET**: the variable listing the networks you protect.
- **Alert fatigue**: analysts missing real alerts because there are too many.

## Lesson 5: Respond to alerts

An alert is a question, not an answer. It says that something matched, and a person must decide whether the thing was real, what it affected and what to do. Without a clear process, every alert becomes an improvised investigation, and the results depend on who is on duty. This lesson walks through a good response from the moment the alert fires, using a single alert at Northfield.

### Triage: is this real?

Triage is the quick first look that decides how much attention an alert deserves. Read what the alert says: the rule name, the source and destination, the time, the direction and the packet or payload that matched. Then decide whether it is a likely **true positive** (real malicious activity), a likely false positive, or unclear. Many alerts can be closed in a minute when the rule name and the destination make the answer obvious, and triage exists so that the minutes go to the alerts that need them.

### Gather context

The alert alone is rarely enough. The most important question is whether the attack worked. A request that received an HTTP 404 or 403 reply from the web server is very different from one that returned a file. Check the logs of the firewall, the proxy, the server and, if available, the endpoint for the same time. Is the target vulnerable to this attack at all? An exploit for a product the server does not run is noise.

Severity is a judgement about the asset and the result. An attack on a patched test server that failed is low. A successful one against a database holding customer records is high. The rule's built-in priority is a starting point only, because the rule's author did not know which of your systems matter most.

### Follow a runbook

A **runbook** is a written list of steps for each kind of alert: what to check, what to do, who to call and when to escalate. It makes the response consistent whoever is on duty, and a tired person at night follows a list better than they recall one. Include contact details for people who can block addresses or isolate machines, and what to do when they cannot be reached. A good runbook entry for a web attack names the logs to check first, the question "did the server answer with content or with an error?", the person who may approve a block, and how long a block should last.

### Contain, and keep evidence

If the alert is real and the damage may be growing, contain first and investigate afterwards. Containment means limiting the harm: block the source at the firewall, isolate the affected host from the network, or disable a compromised account. Containment does not mean wiping the machine, because that destroys the evidence.

Before changing anything, save what you have: the alert, a packet capture if the sensor keeps one, and the relevant logs. Evidence supports the investigation and any later report to customers or authorities, and it cannot be recreated once it is gone.

### Write down what you found

Every alert that is investigated, even one closed as harmless, should leave a short record in the ticket or the SIEM: what fired, what you checked, what you concluded and what you did. The record has three uses. A colleague who sees the same source an hour later does not start from zero. A manager can see how many alerts are real and how long they take. And the notes show which rules waste time, which feeds tuning. One line such as "403 from the WAF, no database activity, blocked source for 24 hours" is enough, as long as it is written at the time rather than remembered afterwards.

### Close the loop

The last step is the one teams skip. After each incident, ask what the sensor should learn. A false positive is feedback for tuning. A missed attack is feedback for a new rule or a change to block. If the alert came from a rule that was set to alert, ask whether it is now reliable enough to block.

All this is easier when alerts go to a single place. A **SIEM**, which collects and correlates logs and alerts from many sources, or a ticket queue, gives analysts one list and lets them link the sensor's alert to the matching firewall and server logs.

### In practice

At 02:14 an alert fires: a rule for a SQL injection attempt against the web server at `172.16.50.10`, from `203.0.113.45`. The analyst checks the web server log and sees that the request returned HTTP 403 from the web application firewall, a filter placed in front of the application. The database logs show no unusual queries. The attempt failed. The analyst records it as a blocked attack and adds the source to a watch list. Later the same source tries other paths, so the analyst raises it to the firewall team, who block `203.0.113.45` at the edge for 24 hours.

A quick check on a Linux sensor that logs in Suricata's EVE JSON format counts alerts by rule:

```bash
jq -r 'select(.event_type=="alert") | .alert.signature' /var/log/suricata/eve.json | sort | uniq -c | sort -rn | head
```

The `jq` filter keeps only alert events and prints each rule's name. `sort | uniq -c` counts how often each appears, `sort -rn` puts the biggest first, and `head` shows the top ten. That list shows the loudest rules, which is where tuning starts.

### Common mistakes

- Closing alerts without checking whether the attack succeeded.
- Blocking an address in a panic and breaking a customer's access.
- Changing the compromised system before saving evidence.
- Having no written escalation path for night or weekend alerts.
- Never feeding what you learn back into the rules.

### Key ideas

- Triage first: read the alert and decide if it is likely true, likely false or unclear.
- Gather context, above all whether the attack succeeded, and judge severity by the asset and the result.
- A runbook makes the response the same whoever is on duty.
- Contain when the harm is growing, and save evidence before you change anything.
- Feed results back into tuning and new rules, and send alerts to one place such as a SIEM.

### Key terms

- **Triage**: a quick first assessment of an alert's importance and truth.
- **True positive**: an alert for real malicious activity.
- **Runbook**: step-by-step instructions for handling a type of alert.
- **Containment**: limiting the damage by blocking or isolating.
- **SIEM**: a system that collects and correlates logs and alerts.
