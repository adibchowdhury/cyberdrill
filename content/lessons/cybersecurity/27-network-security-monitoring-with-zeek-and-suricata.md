# Module 27: Network Security Monitoring with Zeek and Suricata

Network security monitoring (NSM) means collecting evidence about network activity all the time, so that when an alert fires you can ask what really happened. Two open source tools do most of the work in many security teams. Suricata inspects traffic and raises alerts and writes structured records. Zeek turns traffic into a set of detailed, linked logs. This module teaches defenders to read Zeek logs, use TLS fingerprints, spot beaconing, learn from encrypted traffic without decrypting it, and pivot from one alert to the full story. It assumes you can already read a packet capture (Module 26) and works only on networks you own or are authorised to monitor.

## Lesson 1: Zeek logs: conn, dns, http, ssl and files

Imagine you are the analyst at Alder & Finch, the accounting firm from the last few modules. At nine on Monday a colleague tells you that a finance laptop, 10.20.30.41, "felt slow all weekend". The laptop's own logs are noisy and the attacker may have tampered with them, but the network saw everything the laptop sent. Zeek is the tool that turns that into something you can read. After this lesson you will know what Zeek records, how its separate logs join together, and how to ask them a first question.

### What Zeek is and what it writes

**Zeek** is a network analysis framework. A **sensor**, a computer with Zeek installed, receives a copy of the network's traffic from a **tap** (a device that copies traffic passing along a cable) or a **SPAN port** (a switch setting that sends a copy of chosen ports' traffic to another port). Zeek does not mostly raise alerts. It watches, understands each protocol it sees, and writes a record of what happened: one line for every connection, DNS query, web request, TLS handshake and file transfer.

Those records are far smaller than a packet capture of the same traffic, which is why teams can usually keep logs much longer than full captures. The logs hold **metadata**, facts about the activity such as who talked to whom, when and how much, rather than the content itself. A Zeek log line is also not a verdict. A line in `conn.log` is not an alert; you, or a detection rule, decide whether it is suspicious.

### One connection, one id, many logs

Each network connection gets a unique identifier, the **uid**, a short string such as `CZkVq4mXw1a`. Every log line that describes that connection carries the same uid, and this is how Zeek's logs fit together. Suppose the laptop opens a web page. `conn.log` gets a line for the connection itself. `dns.log` gets a line for the lookup that came first. `ssl.log` gets a line for the TLS handshake. Searching for the uid shows you all of them side by side, with the address in one log and the name behind it in another.

The core logs and what each answers:

| Log | One line per | Use it to answer |
| --- | --- | --- |
| `conn.log` | Connection | Who talked to whom, when, for how long, how much data |
| `dns.log` | DNS query and answer | What name was asked for, and what came back |
| `http.log` | Unencrypted web request | Which site, page and program (user agent) |
| `ssl.log` | TLS handshake | Which server name, TLS version and cipher |
| `files.log` | File seen in transit | File type, size and hash |

### Reading conn.log

`conn.log` is the first log to search, because every connection appears in it, whatever the protocol. Its main fields are the time (`ts`, written as seconds since 1 January 1970, called epoch time); the **originator** (the side that started the connection) and **responder** (the side that answered), each with address and port (`id.orig_h`, `id.orig_p`, `id.resp_h`, `id.resp_p`); the protocol; the `service` Zeek recognised, such as `dns` or `ssl`; the `duration`; the bytes each side sent (`orig_bytes` and `resp_bytes`); and two fields that describe how it went. `conn_state` is a short code: `SF` means a normal connection that opened and closed properly, `S0` means the originator sent a connection request and got no reply, and `REJ` means the responder refused it. `history` spells out the packets seen, one letter each, where uppercase is the originator and lowercase the responder, for example `S` for a SYN, `h` for a SYN-ACK and `D` for data. A burst of `S0` lines from one host to many addresses looks like scanning.

Two limits matter. Zeek reports only what reaches the sensor. Traffic between two virtual machines on the same host, or from a remote worker on home broadband, never passes the tap, and Zeek is blind to it. Check where the tap sits before relying on a "nothing seen" result. And the logs on the sensor are only as safe as the sensor: copy them to a central store, so a failed disk or an intruder cannot remove them.

### DNS, web, TLS and files

`dns.log` records the name asked for (`query`), the record type (`qtype_name`, such as `A` for an IPv4 address or `TXT`), the response code (`rcode_name`, where `NXDOMAIN` means "no such name") and the `answers`. It turns a bare address in `conn.log` into a name a human can judge. `http.log` records unencrypted web requests: the `method`, `host`, `uri`, `user_agent` and `status_code`. Most web traffic is now encrypted, so this log is smaller than it was. `ssl.log` covers the encrypted handshakes: the server name the client asked for, which appears in an extension called SNI (Server Name Indication), plus the TLS `version` and `cipher` the server chose. Certificate details go to `x509.log`, but only when the certificate is visible: in TLS 1.3 it is encrypted, and Zeek writes no `x509.log` line for it. When Encrypted Client Hello is used, the `server_name` field in `ssl.log` is empty as well. `files.log` records files crossing the network with their type, size and hashes, when Zeek can see them.

### Working with the logs

By default Zeek writes tab-separated text, which the `zeek-cut` command reads by column name, so you do not have to count columns. If your logs go to a SIEM (security information and event management system, a central store for searching logs), switch Zeek to JSON by setting `redef LogAscii::use_json = T;` and read it with `jq`, a command-line JSON tool. Convert the epoch times before comparing them with endpoint logs, and note the time zone of each source; mixing them is the commonest way to get a timeline wrong.

### In practice

Back to the finance laptop. First ask which destinations received the most data from internal hosts. `zeek-cut` prints the columns in the order they appear in the log, so the example names them in that order. Column 3 below is `orig_bytes`, what the internal side sent, and `sort -k3 -n -r` sorts by that column, biggest first:

```bash
cat conn.log | zeek-cut id.orig_h id.resp_h orig_bytes resp_bytes \
  | sort -k3 -n -r | head -10
```

If the laptop's address tops the list with an unfamiliar destination, look at what it asked for. With JSON logs this lists the names that host looked up, counted:

```bash
jq -r 'select(.["id.orig_h"]=="10.20.30.41") | .query' dns.log | sort | uniq -c | sort -rn | head
```

Now follow one suspicious connection through every log by its uid, to see the name, the TLS details and any files:

```bash
grep CZkVq4mXw1a *.log
```

Write what you find as evidence: the uid, the times, the hosts, the bytes, and which log each fact came from.

### Common mistakes

- Treating a Zeek log line as proof of malice. It is a record of behaviour that needs context.
- Searching only `conn.log` and never joining on the uid to see the DNS name or the TLS server name behind an address.
- Forgetting time zones. Zeek writes times in epoch seconds, so convert carefully when you compare with endpoint logs.
- Assuming the sensor sees everything, without checking where the tap or SPAN port is placed.
- Keeping logs on the sensor only, where a failed disk or an attacker with access can remove them.

### Key ideas

- Zeek watches traffic and writes metadata logs, one line per connection, query, request, handshake and file.
- The uid joins one connection's lines across `conn.log`, `dns.log`, `http.log`, `ssl.log` and `files.log`.
- `conn.log` is the first place to search; `conn_state` and `history` show how a connection went.
- A log line is a record, not a verdict, and Zeek sees only traffic that reaches the sensor.
- Use JSON output for a SIEM and `zeek-cut` for tab-separated logs; convert epoch times carefully.

### Key terms

- **NSM**: network security monitoring, the continuous collection of network evidence.
- **Zeek**: a framework that turns network traffic into structured logs.
- **uid**: the unique id that ties one connection's lines together across Zeek logs.
- **conn.log**: Zeek's log of every network connection.
- **SNI**: the server name a client sends in a TLS handshake.

## Lesson 2: JA3, JA4 and TLS fingerprinting

On the finance laptop, `ssl.log` shows dozens of encrypted connections. Most are to well-known names, but you cannot read their content, and a name alone proves little. What you can see is how the program on the laptop opened each connection, because every program that uses TLS does it in its own recognisable way. A browser, a Python script and a piece of malware each begin the conversation differently. This lesson teaches how to turn that style into a short string, a fingerprint, and what that fingerprint can and cannot tell you.

### The ClientHello and why it differs

When a client starts a TLS connection, its first message is the **ClientHello**. It is sent before encryption begins, so anyone watching the network can read it. It lists the TLS versions the client supports, the **cipher suites** it offers (the combinations of algorithms for protecting the data, which you met in the secure protocols module), the **extensions** (optional features, such as the server name and the application protocols), and the elliptic curves it can use for key exchange. A program's TLS library decides what goes in each list and in what order. Programs built on the same library produce the same hello, and different libraries produce different ones. A Python script using one library does not look like Chrome, even when both connect to the same server.

### JA3

**JA3** takes five parts of the ClientHello: the TLS version, the list of cipher suites, the list of extensions, the elliptic curves and the elliptic curve point formats. It joins them into one string and hashes it with MD5 (a hash function that turns any text into a fixed-length code) to get a 32-character value. The same client produces the same value wherever it connects. **JA3S** does the same for the server's reply, the ServerHello, and describes the server's behaviour.

JA3 has one big weakness. Chrome and other Chromium-based browsers deliberately randomise the order of their extensions. Because JA3 hashes the lists in the order they appear, one browser now produces many different JA3 values, and the fingerprint loses much of its value for browsers.

### JA4

**JA4** is a newer fingerprint that fixes this by sorting the cipher and extension lists before hashing them, so a shuffled order gives the same result. It is also readable. A JA4 looks like this, and it has three parts separated by underscores:

```text
t13d1516h2_8daaf6152771_b186095e22b6
```

The first part is a plain description. `t` says TLS over TCP (`q` would mean QUIC, the UDP-based transport used by HTTP/3); `13` is TLS 1.3; `d` says a server name (SNI) was present, where `i` would mean it was not; `15` is the number of cipher suites offered; `16` the number of extensions; and `h2` the first and last characters of the first ALPN value, the extension where a client lists the application protocols it wants, such as `h2` for HTTP/2. The second part is a truncated hash of the sorted cipher list, and the third is a truncated hash of the sorted extensions and signature algorithms. Because the first part is readable, you can often tell a lot without a lookup: an unusually small number of ciphers and extensions suggests a simple tool rather than a browser.

Zeek and Suricata can both record these values. Zeek writes JA3 or JA4 into `ssl.log` when you install a package for it, such as `ja3` or the FoxIO `ja4` package, with the Zeek package manager `zkg`. Suricata needs `app-layer.protocols.tls.ja3-fingerprints` or `app-layer.protocols.tls.ja4-fingerprints` set to `yes` in its configuration, and then writes the fingerprints into its `tls` records in `eve.json`. Check the documentation for your versions before you rely on these names.

### What a fingerprint means, and what it does not

A fingerprint identifies a **client implementation**, not a person, an intent or a malware family. Many programs share a library and therefore a fingerprint, so one fingerprint can match both malware and a harmless tool. An attacker can also copy a browser's hello exactly, so a clean match proves nothing. Treat a hit as a lead that needs another fact beside it, and a miss as no proof of safety.

The most useful way to use fingerprints is to compare against a **baseline**, the normal pattern in your environment. On a known-clean group of workstations you list the fingerprints and the programs they belong to: the managed browser, the backup agent, the update service. Then you look for what is not on that list: a fingerprint seen on only one host, or a fingerprint nobody can explain connecting to a domain registered last week. Without the baseline, "unusual" has no meaning.

### In practice

Build the baseline as a simple table from a known-clean group. The values here are examples:

```text
Fingerprint            Seen on   Program
t13d1516h2_...         412 hosts Chrome (managed browser)
t13d1517h2_...          38 hosts Edge
t12d0709h1_...           3 hosts Backup agent (approved)
```

Then look for the odd one out. This lists each fingerprint with the host and the server names it contacted, counted, with the rarest first. It assumes JSON logs with a `ja3` field; use `ja4` if that is what you record:

```bash
jq -r 'select(.ja3 != null) | [.ja3, .["id.orig_h"], .server_name] | @tsv' ssl.log \
  | sort | uniq -c | sort -n | head -20
```

Write the finding as a lead, never a conclusion: "Host 10.20.30.41 uses a fingerprint seen on no other host, connecting to a new domain at regular intervals; check the process on the endpoint." Check the fingerprint against threat intelligence if you have it, and note the source and the date.

### Common mistakes

- Treating one fingerprint as a unique identifier of a malware family, when legitimate tools share it.
- Building a block rule from one fingerprint, which then blocks a legitimate program that uses the same library.
- Using JA3 values for browsers that randomise extensions and then being surprised by the variety.
- Skipping the baseline. Without a list of normal fingerprints, "unusual" has no meaning.
- Forgetting that QUIC and TLS 1.3 handshakes may need a different log or setting to be captured.

### Key ideas

- The ClientHello is sent unencrypted and its contents depend on the program's TLS library.
- JA3 hashes five parts of it with MD5; browsers that shuffle extensions break it.
- JA4 sorts the lists first, so it stays stable, and its first part is readable.
- A fingerprint identifies an implementation, can be copied, and is a lead, not proof.
- Compare against a baseline of normal fingerprints to find the odd one.

### Key terms

- **ClientHello**: the first message of a TLS handshake, sent unencrypted.
- **JA3 / JA3S**: MD5 fingerprints of a client's or server's TLS handshake message.
- **JA4**: a newer, sorted and readable family of TLS fingerprints.
- **Baseline**: the normal pattern in your environment, used to judge what is unusual.
- **ALPN**: the extension in which a client lists the application protocols it supports, such as `h2`.

## Lesson 3: Detecting C2 beaconing statistically

Among the fingerprints, one host stands out: the finance laptop uses a client nobody recognises, and its `conn.log` shows connections to the same external address through the night. You cannot read what they carry, because it is encrypted. But you do not need to. Malware that an attacker controls from outside usually has to contact its controller again and again, and that repetition leaves a pattern in the timing. This lesson shows how to measure the pattern and how to tell it from the many harmless programs that behave the same way.

### What a beacon is

Software the attacker has planted on a machine cannot wait for a phone call; networks and firewalls normally let connections out but not in. So the software connects out to the attacker's server, called **command and control**, or **C2**, to ask whether there are tasks and to show it is still alive. A repeated, small, scheduled connection like this is a **beacon**. The time between one beacon and the next is the **interval**. A beacon with a 60-second interval makes about 1,440 connections a day to the same place, each with a small request and a small answer, until it is given work to do.

### Why timing gives it away

The content of the traffic may be encrypted, but the rhythm is not hidden. Ordinary people click irregularly: a few connections, a pause, a burst, nothing during lunch. A machine on a timer is steady. So instead of reading content, you look at the connections between one internal host and one destination and work out the gaps between them.

Four measures do most of the work. The **number of connections** over a period: a pair with thousands of connections in a day deserves a look. The **interval** between them. The **spread** of the intervals, measured with the standard deviation (a number saying how far values typically stray from the average) or its ratio to the average: small means regular. And the **sizes**: a beacon that sends and receives about the same few hundred bytes every time looks different from a person browsing, where sizes vary widely.

### Jitter

Attackers know about this detection, so many add **jitter**: a random amount of time added to or taken from each interval. A 60-second beacon with 20 percent jitter connects every 48 to 72 seconds, so the gaps are never exactly 60. They are still clustered around 60, though, and nothing a person does produces a pattern that tight at all hours. This is why you look for approximate regularity and not exact repeats. It also means that slow beacons, calling home every few hours, need a window of days, not an afternoon.

### Telling beacons from harmless software

Many harmless programs beacon too. Operating system update checks, antivirus and EDR (endpoint detection and response) agents, calendar and chat applications and monitoring tools all connect on a timer. If you report them all, nobody will read your reports. So an essential part of the job is an **allow list**: a list of known harmless activity, such as "these hosts contact this update service every 15 minutes", that you exclude from the results. Build it as you investigate and keep it reviewed.

Clues that tip a regular connection from "probably software" to "worth escalating" include a destination that is new to your environment or is a freshly registered domain, a client fingerprint you have never seen (the previous lesson), activity at hours when the user is away, and long-lived connections with little data. Beacons can also use DNS: a steady stream of queries to one domain, often with long or random-looking subdomains, is the DNS version of the same pattern. Open source tools such as RITA (Real Intelligence Threat Analytics) score Zeek logs for beaconing automatically, but whichever tool you use, a person has to check the top results.

### What to do when you find one

A regular connection is a lead, not a verdict. The next steps are to check the destination (who owns it, how old the domain is), check the endpoint to see which process opens the connection, and tell the incident lead. Do not block the destination straight away. Blocking tells the attacker they have been seen, and may cost you the chance to collect evidence or find other infected hosts that use the same server. Agree the response plan with your team, then contain.

### In practice

Count the connections between each internal host and each destination for a day, and look at the pairs with the most connections:

```bash
cat conn.log | zeek-cut id.orig_h id.resp_h | sort | uniq -c | sort -rn | head -20
```

Then take one pair that looks regular and list the gaps between its connections. This keeps only the lines for the laptop and the destination 203.0.113.50 (a documentation address), sorts the times, and prints each time minus the one before:

```bash
zeek-cut ts id.orig_h id.resp_h < conn.log \
  | awk '$2=="10.20.30.41" && $3=="203.0.113.50" {print $1}' \
  | sort -n | awk 'NR>1 {print $1-prev} {prev=$1}'
```

Read the numbers. Gaps that hover around 60 seconds, with similar byte counts, running overnight to a domain first seen last week, are a strong lead. Write the ticket note: the two addresses, the number of connections, the typical interval and jitter, the data sizes, what the destination is, and what you checked on the endpoint. Escalate it and do not block until your team has agreed the plan.

### Common mistakes

- Looking only for exact intervals, which misses beacons with jitter.
- Blocking the destination straight away, which alerts the attacker and may lose the chance to collect evidence.
- Calling every regular connection malicious, when update checks and monitoring agents behave the same way.
- Looking at one day only. Slow beacons that call home every few hours need a longer window.
- Ignoring DNS as a beacon channel.

### Key ideas

- A beacon is a repeated, scheduled connection from a compromised host to its C2 server.
- Detect it by timing: connection count, interval, spread of intervals and size similarity.
- Jitter loosens the pattern but leaves it clustered around the interval.
- Many harmless programs beacon, so keep an allow list and weigh other clues.
- Escalate and check the endpoint before blocking.

### Key terms

- **C2 (command and control)**: the channel used to control a compromised host.
- **Beacon**: a repeated, scheduled connection from a compromised host to its controller.
- **Jitter**: random variation added to the interval to look less regular.
- **Interval**: the time between one beacon and the next.
- **Allow list**: a list of known harmless activity that is excluded from alerts.

## Lesson 4: Encrypted traffic analysis without decryption

The suspicious laptop connection is HTTPS, so you cannot read a single byte of what it carries. Should you give up, or ask the firm to decrypt everything? Neither. Most traffic on a modern network is encrypted, and decrypting all of it is costly and raises legal and privacy problems. But encryption hides content, not behaviour. This lesson shows what remains visible, how to read it, and how to write an honest conclusion that states what you could not see.

### What stays visible

Even when the content is hidden, a lot is left. The **metadata** of the connection is there: addresses, ports, the time it started, how long it lasted and how many bytes went each way. Before the connection, there was usually a DNS lookup that shows the name the client wanted, unless the client used DNS over HTTPS. Then the TLS handshake shows more: the SNI (server name), the offered ciphers and extensions that make up the fingerprint, and the TLS version.

TLS 1.2 also sent the server's certificate in the clear, so you could see who it claimed to be. TLS 1.3 encrypts the certificate, so you learn less from it. A newer feature, **Encrypted Client Hello (ECH)**, can encrypt the server name too, when both the client and the server support it. The unencrypted outer hello then shows only the shared public name of the provider's front-end server. As ECH spreads, the name will be less available, and the surrounding signals (the DNS lookup, the destination address, the traffic shape) will matter more.

### Signals worth noticing

None of these proves anything alone. Together they make a story. A connection to a **newly registered or rarely seen domain**: attackers often use fresh throwaway domains. A certificate that is **self-signed or expired**, or whose name does not match the SNI. A **rare fingerprint**, from the previous lesson. A **large upload** to a storage or file-sharing site from a host that never normally uploads. And the **time**: an upload at 02:10 from a finance laptop is not the same as one at 14:00.

### Traffic shape

Shape means how the bytes and timing look. Short, regular, equal-sized exchanges suggest a beacon, as in the previous lesson. A long, steady flow with far more data going out than coming in suggests an upload, which may be an approved backup or may be **exfiltration**, the unauthorised transfer of data out of the organisation. The difference lies in the baseline: what does this host usually send, to where, and when? A laptop that has never sent more than 50 megabytes in a day and suddenly sends 2 gigabytes is a finding whatever the encryption.

Where full Zeek logs are too heavy to keep for a long time, **flow data** helps. NetFlow (originally a Cisco format) and IPFIX (an Internet standard, RFC 7011) are formats in which routers and switches summarise each conversation: endpoints, ports, times and byte counts, with no detail about content. They need much less storage, so you can keep months of them and look for slow, long-term patterns.

### When decryption is the right tool

Sometimes you do need to read the content, and an organisation can do it, for example with a **TLS inspection proxy** at the network edge that decrypts, inspects and re-encrypts traffic using a certificate that the firm's own devices trust. This is a serious decision, not a default. It needs a legal basis, a published policy telling staff, and exclusions for sensitive categories such as banking and health sites, and it concentrates risk in the proxy, which now sees everything. Treat it as a tool for specific places, not a reason to ignore metadata.

### Putting it together

Take the finance laptop again. The network record says that at 02:10 it sent 2.1 GB to a server named in the TLS handshake, over a TLS 1.3 connection no other host uses. By itself that is a suspicion. The DNS log adds that the name was first looked up six days ago, the same day the domain was registered. The endpoint log adds that the connection was opened by a program the user cannot explain. Each fact is weak alone, but together they support a clear recommendation. If the endpoint instead showed the approved backup agent, the same network facts would point to a normal job that only needs adding to the allow list.

A good analysis lines up several sources. The network says a connection happened. The endpoint says which process opened it. The proxy and DNS logs say what name was used, and threat intelligence says what is known about the destination. When one source is missing, say so. A strong conclusion states what you saw, what you inferred and what you could not see.

### In practice

Triage a suspicious HTTPS connection with a short checklist using only metadata. The example is a worked finding:

```text
Source host:      10.20.30.41 (finance laptop)
Destination:      203.0.113.50:443, SNI files.example.net
Domain age:       registered 6 days ago (WHOIS)
TLS:              1.3, fingerprint seen on no other host
Volume:           2.1 GB out, 30 MB in, over 40 minutes, at 02:10
Baseline:         host never uploads more than 50 MB in a day
Assessment:       possible data exfiltration, escalate
```

To see which TLS server names received the most connections, count them (JSON `ssl.log`):

```bash
jq -r 'select(.server_name!=null) | .server_name' ssl.log | sort | uniq -c | sort -rn | head
```

Then check which process opened the connection, using the endpoint logs from Module 19: on Windows, Sysmon event ID 3 records network connections with the program that made them, once you have enabled it (it is off by default). Decide with the incident lead whether to isolate the host. In your note, state plainly what you could not see: the payload, the file names, and what was inside the upload.

### Common mistakes

- Saying a connection is safe because it is encrypted. Malware uses TLS too.
- Saying a connection is malicious because it is encrypted, or because the destination is a cloud storage service.
- Deploying decryption without legal and privacy review.
- Using the SNI as proof of where a connection went. It can be faked, so compare it with the destination address and the DNS record.
- Ignoring the baseline, so a normal backup is reported as a breach or a real upload is dismissed.

### Key ideas

- Encryption hides content, but addresses, times, sizes, DNS lookups and handshake details stay visible.
- TLS 1.3 encrypts the certificate and ECH can hide the server name, so the other signals matter more.
- Signals such as new domains, odd certificates, rare fingerprints and unusual uploads add up only in combination.
- Traffic shape and a baseline separate a backup from exfiltration; flow data supports long-term review.
- Decryption needs a legal basis and privacy controls, and every conclusion should say what could not be seen.

### Key terms

- **Metadata**: data about a connection, such as time, size and endpoints, not its content.
- **TLS 1.3**: the current TLS version, which encrypts more of the handshake than TLS 1.2.
- **ECH (Encrypted Client Hello)**: a TLS extension that hides the server name in the handshake.
- **Flow data**: summarised records of connections, such as NetFlow or IPFIX.
- **Exfiltration**: the unauthorised transfer of data out of an organisation.

## Lesson 5: Building NSM queries and pivots

An alert arrives from Suricata: a rule matched traffic from the finance laptop to 203.0.113.50. The alert says one rule matched one packet. It does not say whether the laptop is compromised, how long this has gone on, or whether other machines are involved. Your job now is to turn a single alert into a story by moving from it to the related evidence, and to write down how you did it. A move from one piece of evidence to related evidence using a shared field is called a **pivot**. This lesson shows how to pivot reliably between Suricata and Zeek, and how to ask questions that return something useful.

### What a Suricata alert contains

**Suricata** is an intrusion detection and prevention engine, which you met in the module on IDS and IPS. It matches traffic against rules and writes its output to `eve.json`, a file with one JSON object per line. Each line has an `event_type`: `alert` for rule matches, and others such as `dns`, `http`, `tls`, `flow` and `fileinfo` that describe activity even when no rule matched. An alert has the rule's text name (`signature`), its numeric `signature_id`, a `category`, a `severity`, and the addresses and ports involved. Treat it as a pointer. The rule's name tells you what its author was worried about, not what happened.

### Joining records from two tools

You will want Zeek's `conn.log` line for the same traffic, to see size and timing. But Suricata and Zeek keep their own internal identifiers, so the uid from lesson 1 does not appear in Suricata. The solution is the **Community ID**: a standard hash of the connection's **five-tuple** (source address, source port, destination address, destination port and protocol), designed so that different tools compute the same value for the same connection. Suricata writes it into its records when `community-id` is set to `true` in the `eve-log` section of its configuration. Zeek can add it to `conn.log` by loading the script `policy/protocols/conn/community-id-logging` (or through a package in older versions). Only `conn.log` gets the field, so you find the matching DNS and TLS lines through the uid in that conn line. Check your versions' documentation for the setting. With the same field in both, a pivot is a one-line search.

If a Community ID is not available, fall back to the five-tuple plus a time window: the same addresses and ports within a minute either side of the alert. Keep the window narrow. Too wide pulls in unrelated activity and wastes your time.

### A pivot path

Most investigations follow a similar path. Start at the **alert**. Move to the **conn** record to see how much data moved and for how long. Go to **dns** to see which name the host asked for, and **tls or http** for the server and the client fingerprint. Check **files** for any transfers and their hashes. Finally go to the **endpoint** for the process that did it. Each step answers a question the previous one raised, and each uses a field the two records share: the Community ID, an address and time, or a name.

Here is how it plays out for the laptop. The alert names rule 2024897 (an example id) and gives the Community ID. The `conn` record shows 2.1 GB sent over 40 minutes, far more than the pair has ever exchanged before, and the `dns` record shows the name was first looked up six days ago. The `tls` record shows a fingerprint no other host uses. None of these steps needed the content of the traffic, and each was chosen because the previous result raised a question. When a step answers nothing, say so in the notes, because "no files were seen" is also a finding.

A pivot can also run the other way, as a **hunt**. Starting from one indicator, such as a domain or a fingerprint, you ask which other hosts show the same one. That is how one infected laptop becomes "three laptops". Be careful with indicators that belong to shared infrastructure, such as a content delivery network, where many unrelated hosts will legitimately appear.

### Good queries

A good query is narrow in time, names a host or user, and counts or groups the results so a pattern shows. "Show every connection from 10.20.30.41 in the hour around the alert, grouped by destination" is a better question than "show all traffic". Save the queries that work, name them and review them, so that a colleague can start from the best method instead of rewriting it. And record the path in the case notes, so the work can be repeated and checked: each query, the field you pivoted on, the result and the time range.

### In practice

List recent Suricata alerts with the rule and hosts, using `jq` on `eve.json` (`-c` prints each result as one line):

```bash
jq -c 'select(.event_type=="alert") | {t:.timestamp, sig:.alert.signature, src:.src_ip, dst:.dest_ip, id:.community_id}' eve.json | head
```

Take the Community ID from one alert and find the matching `conn.log` line. The value shown is a placeholder, and the second command assumes Zeek writes JSON and has the `community_id` field in `conn.log`:

```bash
jq -c 'select(.community_id=="1:abcDEF123EXAMPLEhash=")' eve.json
jq -c 'select(.community_id=="1:abcDEF123EXAMPLEhash=")' conn.log
```

Copy the `uid` from that conn line and search for it in `dns.log` and `ssl.log`, as in lesson 1.

Now widen out from the destination: which other internal hosts contacted it in the last 30 days? In a SIEM this is a query in the SIEM's own language, for example SPL (Splunk's search language). The index and sourcetype names here are placeholders; yours depend on how the logs were loaded:

```text
index=zeek sourcetype=zeek:conn id.resp_h=203.0.113.50 earliest=-30d
| stats count by id.orig_h
```

If it returns one host, the problem is contained to the laptop; if it returns several, you have an incident to widen. Write the conclusion in the ticket: what the alert was, what each pivot showed, how many hosts are affected, what you suggest (isolate, block, reset a password, tune the rule) and the evidence for each statement.

### Common mistakes

- Stopping at the alert and closing it from the rule's name alone.
- Pivoting with a time window too wide, which pulls in unrelated activity and wastes time.
- Mixing time zones across Suricata, Zeek and endpoint data, so the sequence of events looks wrong.
- Not recording the queries, so a colleague cannot repeat or check the work.
- Pivoting on an address that belongs to shared infrastructure, such as a content delivery network, and wrongly linking unrelated hosts.

### Key ideas

- Suricata writes alerts and activity records to `eve.json`; an alert is a pointer, not a conclusion.
- The Community ID, a hash of the five-tuple, lets you join Suricata and Zeek records; otherwise use the five-tuple and a narrow time window.
- A typical pivot path runs alert, conn, dns, tls or http, files, then endpoint.
- Hunt pivots start from one indicator and look for other hosts; beware shared infrastructure.
- Write narrow, grouped queries, save them, and record each step in the case notes.

### Key terms

- **Suricata**: an open source intrusion detection and prevention engine.
- **eve.json**: Suricata's JSON event log.
- **Community ID**: a standard hash of a connection's five-tuple, used to join records from different tools.
- **Pivot**: moving from one piece of evidence to related evidence using a shared field.
- **Five-tuple**: source address, source port, destination address, destination port and protocol.
