# Module 27: Network Security Monitoring with Zeek and Suricata

Network security monitoring (NSM) means collecting evidence about network activity all the time, so that when an alert fires you can ask what really happened. Two open source tools do most of the work in many security teams. Suricata inspects traffic and raises alerts and writes structured records. Zeek turns traffic into a set of detailed, linked logs. This module teaches defenders to read Zeek logs, use TLS fingerprints, spot beaconing, learn from encrypted traffic without decrypting it, and pivot from one alert to the full story. It assumes you can already read a packet capture (Module 26) and works only on networks you own or are authorised to monitor.

## Lesson 1: Zeek logs: conn, dns, http, ssl and files

Zeek is a network analysis framework. It does not mostly raise alerts. It watches traffic from a tap or SPAN port and writes one log line per connection, DNS query, web request, TLS handshake and file transfer. Those logs are compact and searchable, which is why they are often kept for months while full packet captures are kept for days.

### Key ideas
- Every connection gets a unique id, the **uid**. The same uid appears in every log that describes that connection, which is how you join `conn.log` to `dns.log`, `http.log`, `ssl.log` and `files.log`.
- **conn.log** has one line per connection: time (`ts`), source and destination address and port (`id.orig_h`, `id.orig_p`, `id.resp_h`, `id.resp_p`), protocol, detected `service`, `duration`, bytes sent by each side (`orig_bytes`, `resp_bytes`), `conn_state` and `history`. It is the first log to search.
- **dns.log** records each query and answer: the name asked for (`query`), the record type (`qtype_name`), the response code (`rcode_name`) and the `answers`.
- **http.log** records unencrypted web requests: `method`, `host`, `uri`, `user_agent` and `status_code`. Most traffic is now encrypted, so this log is smaller than it used to be.
- **ssl.log** records TLS handshakes: the server name the client asked for (`server_name`, from SNI), the TLS `version` and `cipher`, and whether the certificate validated. Certificate details are in `x509.log`.
- **files.log** records files seen in transit with their type, size and hashes (such as SHA-1 or SHA-256) when Zeek can see them.
- Logs are tab-separated by default. Set `LogAscii::use_json = T` to write JSON, which suits a SIEM. Zeek's `zeek-cut` tool picks columns from the tab-separated format.
- Zeek logs **metadata about what it saw**, not a verdict. A line in `conn.log` is not an alert. You, or a detection rule, decide whether it is suspicious.
- Zeek can only report what it sees. Traffic that never passes the sensor, such as two virtual machines on the same host or a remote worker on home broadband, is invisible to it.

### In practice
- Show the ten destinations that received the most data from internal hosts in a day:

```bash
cat conn.log | zeek-cut id.orig_h id.resp_h resp_bytes orig_bytes \
  | sort -k4 -n -r | head -10
```

- Using JSON logs and `jq`, list the names one internal host looked up:

```bash
jq -r 'select(.["id.orig_h"]=="10.20.30.41") | .query' dns.log | sort | uniq -c | sort -rn | head
```

- Follow one connection: take the `uid` from a suspicious `conn.log` line, then search every other log for it.

```bash
grep CZkVq4mXw1a *.log
```

- Write what you find as evidence: the uid, the times, the hosts, the bytes and which log each fact came from.

### Common mistakes
- Treating a Zeek log line as proof of malice. It is a record of behaviour that needs context.
- Searching only `conn.log` and never joining on the uid to see the DNS name or the TLS server name behind an address.
- Forgetting time zones. Zeek writes times in epoch seconds, so convert carefully when you compare with endpoint logs.
- Assuming the sensor sees everything, without checking where the tap or SPAN port is placed.
- Keeping logs on the sensor only, where a failed disk or an attacker with access can remove them.

### Key terms
- **NSM**: network security monitoring, the continuous collection of network evidence.
- **Zeek**: a framework that turns network traffic into structured logs.
- **uid**: the unique id that ties one connection's lines together across Zeek logs.
- **conn.log**: Zeek's log of every network connection.
- **SNI**: the server name a client sends in a TLS handshake.

## Lesson 2: JA3, JA4 and TLS fingerprinting

Almost every program that uses TLS builds its opening message, the ClientHello, in its own way. A web browser, a Python script and a piece of malware offer different cipher suites and extensions in different orders. A fingerprint turns that into a short string that you can search for.

### Key ideas
- The **TLS ClientHello** is sent in clear before encryption starts. It lists the TLS version, the cipher suites, the extensions and other options the client supports.
- **JA3** hashes five parts of the ClientHello (version, ciphers, extensions, elliptic curves and point formats) into an MD5 value. **JA3S** does the same for the server's reply.
- JA3 has a weakness: modern browsers such as Chrome randomise the order of TLS extensions, so one browser produces many JA3 values and the fingerprint loses value.
- **JA4** is a newer fingerprint from the same family of work. It is human readable, sorts the cipher and extension lists before hashing, and so stays stable when order is randomised. It has three parts separated by underscores: a short description (protocol, TLS version, whether SNI is present, counts of ciphers and extensions, and the first ALPN value), then a hash of the sorted ciphers, then a hash of the sorted extensions.
- A fingerprint identifies a **client implementation**, not a person or a piece of malware. Many programs share a library and therefore a fingerprint.
- Use fingerprints for **hunting and triage**: find hosts using a fingerprint that matches a known malicious tool, find a fingerprint that appears on one host only, or find an unexpected fingerprint talking to a rarely used domain.
- Fingerprints can be **evaded**. An attacker can copy a browser's ClientHello. Treat a match as a lead and a mismatch as no proof of safety.
- Zeek can log JA3 and JA4 values into `ssl.log` using community packages, and Suricata can write them into its TLS records. Check your version's documentation for which packages or settings you need.

### In practice
- List the most common fingerprints seen on the network and what program each one is. Build a baseline table from a known-clean workstation group:

```text
Fingerprint            Seen on   Program
t13d1516h2_...         412 hosts Chrome (managed browser)
t13d1517h2_...          38 hosts Edge
t12d0709h1_...           3 hosts Backup agent (approved)
```

- Find one host that uses a fingerprint no other host has, along with the domains it connects to:

```bash
jq -r 'select(.ja3 != null) | [.ja3, .["id.orig_h"], .server_name] | @tsv' ssl.log \
  | sort | uniq -c | sort -n | head -20
```

- Write the finding as a lead: "Host 10.20.30.41 uses a fingerprint seen on no other host, connecting to a new domain at regular intervals; check the process on the endpoint."
- Check the fingerprint against threat intelligence, but note the source and date.

### Common mistakes
- Treating one fingerprint as a unique identifier of a malware family, when legitimate tools share it.
- Building a block rule from one fingerprint, which then blocks a legitimate program that uses the same library.
- Using JA3 values for browsers that randomise extensions and then being surprised by the variety.
- Skipping the baseline. Without a list of normal fingerprints, "unusual" has no meaning.
- Forgetting that QUIC and TLS 1.3 handshakes may need a different log or setting to be captured.

### Key terms
- **ClientHello**: the first message of a TLS handshake, sent unencrypted.
- **JA3 / JA3S**: MD5 fingerprints of a client's or server's TLS handshake message.
- **JA4**: a newer, sorted and readable family of TLS fingerprints.
- **Baseline**: the normal pattern in your environment, used to judge what is unusual.
- **ALPN**: the extension in which a client lists the application protocols it supports, such as `h2`.

## Lesson 3: Detecting C2 beaconing statistically

Malware that controls a host from outside often contacts its server on a timer, to ask for tasks and to show it is alive. That regular check-in is called beaconing. Content may be encrypted, but the rhythm often is not hidden.

### Key ideas
- **Command and control (C2)** is the channel an attacker uses to send instructions to a compromised machine. A **beacon** is a repeated, small, scheduled connection to it.
- You find beacons by looking at **timing, not content**. Pull all connections between one internal host and one destination, work out the gaps between them and see whether the gaps are regular.
- Useful measures: the **number of connections** over a period, the **interval** between them, how much the interval varies (its standard deviation or the ratio of that to the average), and how similar the **sizes** of requests and replies are.
- Attackers add **jitter**, a random amount of time around the interval, so the pattern is looser. A beacon of 60 seconds with 20 percent jitter still has gaps clustered around 60 seconds, just not exactly on it.
- Many harmless programs also beacon: operating system updates, antivirus and EDR agents, calendar and chat applications, and monitoring tools. Building an **allow list** of known beacons is part of the job.
- Beacons may use HTTPS, DNS or other protocols. DNS beaconing shows up as a steady stream of queries to one domain, often with long or random-looking subdomains.
- **Long connections** and low-volume connections that run at all hours, including out of office hours, are another sign worth checking.
- Open source tools such as RITA (Real Intelligence Threat Analytics) score Zeek logs for beaconing. Whatever the tool, a human has to check the top results.

### In practice
- Count connections between each internal host and external destination for a day, then look at the pairs with the most connections and the smallest data:

```bash
cat conn.log | zeek-cut id.orig_h id.resp_h | sort | uniq -c | sort -rn | head -20
```

- For a pair that looks regular, list the times and work out the gaps:

```bash
zeek-cut ts id.orig_h id.resp_h < conn.log \
  | awk '$2=="10.20.30.41" && $3=="203.0.113.50" {print $1}' \
  | sort -n | awk 'NR>1 {print $1-prev} {prev=$1}'
```

- Judge the result: gaps of around 60 seconds, each connection with similar bytes, running overnight, to a domain first seen last week, is a strong lead.
- Write the ticket note: the two addresses, the number of connections, the typical interval and jitter, the data sizes, what the destination is and what you checked on the endpoint. Escalate and do not block until your team agrees the plan.

### Common mistakes
- Looking only for exact intervals, which misses beacons with jitter.
- Blocking the destination straight away, which alerts the attacker and may lose the chance to collect evidence.
- Calling every regular connection malicious, when update checks and monitoring agents behave the same way.
- Looking at one day only. Slow beacons that call home every few hours need a longer window.
- Ignoring DNS as a beacon channel.

### Key terms
- **C2 (command and control)**: the channel used to control a compromised host.
- **Beacon**: a repeated, scheduled connection from a compromised host to its controller.
- **Jitter**: random variation added to the interval to look less regular.
- **Interval**: the time between one beacon and the next.
- **Allow list**: a list of known harmless activity that is excluded from alerts.

## Lesson 4: Encrypted traffic analysis without decryption

Most traffic on a modern network is encrypted, and decrypting it everywhere is costly and raises legal and privacy issues. You can still learn a lot from what is not encrypted and from the shape of the traffic.

### Key ideas
- The **metadata** of an encrypted connection is visible: addresses, ports, times, durations and bytes in each direction.
- The **DNS lookup** before the connection often shows the name the client wanted, unless the client uses DNS over HTTPS.
- The TLS handshake shows the **SNI** (server name), the offered ciphers and extensions (the fingerprint), and in TLS 1.2 the server certificate. In **TLS 1.3** the certificate is encrypted, so you learn less from it. **Encrypted Client Hello (ECH)** can hide the SNI as well, where it is supported by both sides.
- Useful signals: a connection to a **newly registered or rarely seen domain**, a certificate that is **self-signed or expired**, a mismatch between the SNI and the certificate name, a **rare fingerprint**, and a **large upload** to a storage or file-sharing site from a host that never normally does that.
- **Traffic shape** matters. Short, regular, equal-sized exchanges suggest a beacon. A long, steady flow with far more data going out than coming in suggests an upload, which may be backup, or may be theft.
- **Flow data** such as NetFlow or IPFIX contains the same kind of metadata with less detail and less storage, which makes it useful for finding long-term patterns.
- **Decryption** has a place, such as a TLS inspection proxy at the network edge, but needs a legal basis, a privacy policy and exclusions for banking, health and similar sites.
- Combine sources. A good analysis lines up network metadata with endpoint events (which process opened the connection), proxy logs and threat intelligence.

### In practice
- Triage a suspicious HTTPS connection with a short checklist, using only metadata:

```text
Source host:      10.20.30.41 (finance laptop)
Destination:      203.0.113.50:443, SNI files.example.net
Domain age:       registered 6 days ago (WHOIS)
TLS:              1.3, fingerprint seen on no other host
Volume:           2.1 GB out, 30 MB in, over 40 minutes, at 02:10
Baseline:         host never uploads more than 50 MB in a day
Assessment:       possible data exfiltration, escalate
```

- List the TLS server names that received the most data from internal hosts:

```bash
jq -r 'select(.server_name!=null) | .server_name' ssl.log | sort | uniq -c | sort -rn | head
```

- Check which process opened the connection with the endpoint logs from Module 19 (Sysmon event 3 on Windows), then decide whether to isolate the host.
- State clearly in the note what you could not see: payload content, file names and what was inside the upload.

### Common mistakes
- Saying a connection is safe because it is encrypted. Malware uses TLS too.
- Saying a connection is malicious because it is encrypted, or because the destination is a cloud storage service.
- Deploying decryption without legal and privacy review.
- Using the SNI as proof of where a connection went. It can be faked, so compare it with the destination address and the DNS record.
- Ignoring the baseline, so a normal backup is reported as a breach or a real upload is dismissed.

### Key terms
- **Metadata**: data about a connection, such as time, size and endpoints, not its content.
- **TLS 1.3**: the current TLS version, which encrypts more of the handshake than TLS 1.2.
- **ECH (Encrypted Client Hello)**: a TLS extension that hides the server name in the handshake.
- **Flow data**: summarised records of connections, such as NetFlow or IPFIX.
- **Exfiltration**: the unauthorised transfer of data out of an organisation.

## Lesson 5: Building NSM queries and pivots

Alerts rarely give the full answer. A Suricata alert says one rule matched one packet. Your job is to pivot from that alert to the surrounding evidence and decide what really happened. A pivot is a move from one piece of evidence to related evidence using a shared field.

### Key ideas
- **Suricata** is an intrusion detection and prevention engine. It matches traffic against rules and writes alerts and other events to `eve.json`, one JSON object per line, with an `event_type` such as `alert`, `dns`, `http`, `tls`, `flow` or `fileinfo`.
- A Suricata alert contains the rule's `signature`, its `signature_id`, a `category`, a `severity`, and the addresses and ports involved.
- The same traffic can appear in both tools, so you need a shared key. The **Community ID** is a standard hash of the connection's five-tuple (source and destination address and port, and protocol). Both Zeek (through a package) and Suricata can write it, so you can join their records even though the tools use different internal ids.
- Without a shared key, pivot on the **five-tuple and a time window**: same addresses and ports, within a minute either side of the alert.
- Typical pivot path: **alert**, then the **conn** record for size and timing, then **dns** for the name, **tls or http** for the server and fingerprint, **files** for transferred files and hashes, then the **endpoint** for the process.
- A strong query is **narrow in time**, names a **host or user**, and counts or groups results so you can see the pattern.
- **Hunt pivots** go the other way. From one indicator, such as a domain or fingerprint, ask which other hosts have the same one.
- Save useful queries, name them and review them. A shared query library lets the whole team start from the best method.
- Record the path in the case notes: each query, the field you pivoted on, the result and the time range.

### In practice
- List recent Suricata alerts, with the rule and the hosts:

```bash
jq -c 'select(.event_type=="alert") | {t:.timestamp, sig:.alert.signature, src:.src_ip, dst:.dest_ip, id:.community_id}' eve.json | head
```

- Take one alert's `community_id` and pull everything for it from every log that carries it:

```bash
jq -c 'select(.community_id=="1:abcDEF123EXAMPLEhash=")' eve.json
jq -c 'select(.community_id=="1:abcDEF123EXAMPLEhash=")' conn.log dns.log ssl.log
```

- Pivot out from the destination: which other internal hosts contacted it in the last 30 days? Write this as a query in your SIEM's language, for example in SPL:

```text
index=zeek sourcetype=zeek:conn id.resp_h=203.0.113.50 earliest=-30d
| stats count by id.orig_h
```

- Write the conclusion in the ticket: what the alert was, what the pivots showed, how many hosts are affected, what you suggest (isolate, block, reset a password, tune the rule) and the evidence for each statement.

### Common mistakes
- Stopping at the alert and closing it from the rule's name alone.
- Pivoting with a time window too wide, which pulls in unrelated activity and wastes time.
- Mixing time zones across Suricata, Zeek and endpoint data, so the sequence of events looks wrong.
- Not recording the queries, so a colleague cannot repeat or check the work.
- Pivoting on an address that belongs to shared infrastructure, such as a content delivery network, and wrongly linking unrelated hosts.

### Key terms
- **Suricata**: an open source intrusion detection and prevention engine.
- **eve.json**: Suricata's JSON event log.
- **Community ID**: a standard hash of a connection's five-tuple, used to join records from different tools.
- **Pivot**: moving from one piece of evidence to related evidence using a shared field.
- **Five-tuple**: source address, source port, destination address, destination port and protocol.
