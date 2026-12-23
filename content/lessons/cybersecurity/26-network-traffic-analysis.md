# Module 26: Network Traffic Analysis

Logs tell you what a system says happened. Network traffic tells you what actually crossed the wire. When an alert says a laptop may be talking to an unknown server, a packet capture or flow record lets you check: who it contacted, how often, and how much it sent. This module teaches defenders to capture traffic lawfully, filter it in Wireshark, follow a conversation, use flow data for the big picture, and recognise the patterns that suggest beaconing, scanning or data leaving the network. It covers analysing traffic on networks you are authorised to monitor.

## Lesson 1: Capturing traffic safely and legally

Marlowe Logistics is a company of 200 people. On Tuesday its security monitoring flags a laptop, 192.168.1.50, as possibly talking to an unknown server on the internet. Logs say what the laptop reported about itself. To see what actually crossed the network, you need a copy of the traffic itself. That copy is a powerful and risky thing: it can hold passwords, private messages and customer data. By the end of this lesson you should know when you may capture traffic, where to capture it so you see what you need, how to limit what you record, and how to treat the file afterwards.

### Permission comes first

Capturing traffic means reading other people's communications. On a network you do not own, doing it without permission can break wiretapping and privacy laws, and even on your own company network the rules usually require written authority and that staff have been told that monitoring takes place. The sensible habit is to get authorisation before you capture anything, write down who gave it and which network it covers, and capture only that. "Just to look" is not a defence. The laws differ between countries, so when you are unsure, ask your legal or compliance team before you start.

### What a capture is, and where to take it

A **packet capture**, or pcap, is a recording of the packets that crossed a network interface. It is saved as a file in a format such as `.pcap` or `.pcapng`, which tools such as Wireshark and `tcpdump` can read back. Where you capture decides what you see, and this is the mistake that trips up most beginners. A computer's network card normally sees only traffic addressed to itself, plus broadcasts, which are messages sent to everyone. If you plug an analysis laptop into a switch port, you will not see the traffic between other machines, because a switch sends each packet only to the port it belongs to.

There are three ways around that. You can capture on the host you care about, which shows everything it sends and receives. You can configure a **SPAN port**, also called a mirror port, on the switch, which copies the traffic of chosen ports to the port your sensor is plugged into. Or you can insert a **network tap**, a small device that sits in the cable and passes a copy of the link's traffic to the sensor. For the Marlowe laptop, a SPAN port covering the laptop's switch port, or a capture on the laptop itself, would work. A capture from an unrelated port would show nothing, and you would wrongly conclude that nothing happened.

### Capturing only what you need

Recording everything is a bad idea for two reasons. Disks fill quickly, and the more you record, the more private data you hold. Two kinds of filter help. A **capture filter** limits what is recorded in the first place, using a syntax called BPF, the Berkeley Packet Filter. A **display filter** only hides packets on screen after they have been recorded, and uses a different language, which Lesson 2 covers. They look alike but cannot be swapped for one another. Use a narrow capture filter, such as one host, and a **ring buffer**, a fixed number of files where the newest overwrites the oldest, so that the capture cannot grow without limit.

Encryption changes what a capture can tell you. Traffic protected by TLS, SSH or a VPN shows addresses, ports, packet sizes and timing, but not content. That is still useful: it shows who talked to whom and how much. It is also why capture is only one of the tools in the module.

### Treating the file as evidence

A capture can later be needed as evidence in a disciplinary case or an investigation, so keep a record of who took it, when, where and with what filter. Take a **hash** of the file straight away. A hash, such as SHA-256, is a fixed-length fingerprint of the file's contents. If anyone changes a single byte later, the fingerprint changes, so you can show that the evidence is the same as when you collected it. The record of who handled the file, and when, is called the **chain of custody**. Store the file in a restricted folder, link it to the case ticket and delete it when the retention period ends.

### In practice

Capture on a Linux sensor with `tcpdump`, limited to the one laptop, writing to a rotating set of files:

```bash
sudo tcpdump -i eth0 -nn -s 0 -w /var/captures/laptop.pcap -C 100 -W 5 host 192.168.1.50
```

`-i eth0` chooses the interface. `-nn` stops name lookups, which would add traffic of their own. `-s 0` keeps whole packets, not just the first part. `-w` writes to a file. `-C 100 -W 5` starts a new file every 100 million bytes (the unit is millions of bytes, not mebibytes) and keeps five of them, overwriting the oldest. The capture filter, `host 192.168.1.50`, goes last, after the options.

Stop the capture with Ctrl+C, then record the hash straight away, so the evidence is protected from the start. A file that is still being written has no final hash:

```bash
sha256sum /var/captures/laptop.pcap*
```

In the ticket, write down the capture point, the start and end time with the time zone, the filter used and the hash. Do not email captures around: they hold private data, and every copy is another thing to protect and delete.

### Common mistakes
- Capturing on a network without permission "just to look".
- Capturing everything, forever, with no retention or access limits.
- Capturing from a port that cannot see the traffic of interest, then concluding nothing happened.
- Forgetting the clock: unsynchronised time makes captures hard to line up with logs.

### Key ideas

- Capture only on networks you own or are authorised in writing to monitor, and make sure staff policy covers it.
- A pcap records packets crossing an interface. What you see depends on where you capture: a host, a SPAN or mirror port, or a network tap.
- Capture filters (BPF) limit what is recorded. Display filters only hide packets afterwards, and the syntaxes differ.
- A narrow filter and a ring buffer limit disk use and privacy exposure.
- Encrypted traffic still shows addresses, ports, sizes and timing, but not content.
- Hash the file, record who captured it, when and where, and keep a chain of custody.

### Key terms
- **pcap**: a file of captured packets.
- **SPAN port / tap**: ways to copy network traffic to a sensor.
- **Capture filter**: a rule limiting what is recorded (BPF syntax).
- **Chain of custody**: the record of who handled evidence and when.

## Lesson 2: Wireshark display filters

You now have a capture from the Marlowe laptop. It holds 400,000 packets from the last hour, and you are looking for perhaps a dozen that matter. Scrolling through them is not an option. Wireshark, the standard tool for reading captures, lets you describe the packets you want and hides the rest. By the end of this lesson you should be able to write display filters for hosts, protocols, ports and the fields that matter to a defender, and know how to use Wireshark's statistics to decide what to filter on.

### How a display filter works

Wireshark understands each packet as layers of protocols, and every piece of information inside a layer has a field name. The source address of an IP packet is `ip.src`, the destination port of a TCP segment is `tcp.dstport`, and the name asked for in a DNS query is `dns.qry.name`. A **display filter** is an expression made of field names, comparisons and logical words. The filter bar at the top turns green when the expression is valid, red when it is not, and yellow when it is valid but may not mean what you think. The comparisons are `==` (equal), `!=` (not equal), `&&` (and), `||` (or) and `!` (not), plus `contains` for text and `matches` for patterns.

To see one host, write `ip.addr == 192.168.1.50`, which matches packets where that address is either the source or the destination. To see only traffic leaving the laptop, use `ip.src == 192.168.1.50`. To select a protocol, type its name: `dns`, `http` or `tls`. To select a port, use `tcp.port == 443` or `udp.port == 53`. These are the building blocks, and you join them with `&&`.

### Fields that matter to a defender

A few fields do much of the work in an investigation. `dns.qry.name` shows the name a host asked to look up, which often reveals where it is trying to go before it connects. `http.host` and `http.request.method` show the website and the kind of request in unencrypted web traffic. For encrypted web traffic, `tls.handshake.extensions_server_name` holds the **SNI**, the server name indication: the name of the website the client says it wants, sent in the opening handshake in the clear. It is often the best clue to where encrypted traffic is going. Finally `tcp.flags.syn == 1 && tcp.flags.ack == 0` matches the first packet of a TCP connection, so it lists connection attempts.

### Start with statistics

Do not begin by reading packets. Open the **Statistics** menu first. **Protocol Hierarchy** shows which protocols the capture contains and in what proportions, so an odd one stands out. **Conversations** lists every pair of addresses with the number of packets and bytes exchanged, and **Endpoints** lists each address on its own. Sorting by bytes shows within seconds which outside destination the laptop talked to most. Then you filter on that destination. This approach, from the overview down to the detail, is how analysts work on captures too large to read.

### Working from broad to narrow

At Marlowe, the steps for the suspect laptop might go like this. First show everything involving the laptop, then only its DNS, then its TLS client hellos, which are the first message of each encrypted connection and carry the SNI, and finally hide traffic to the local subnet so only outside destinations remain. Each step removes noise and shows you the next question to ask. After the first filter you see everything the laptop did, which is too much. After the DNS filter you see the names it asked for, and one of them, say `updates-check.example.net`, is not a name any Marlowe software should use. The TLS filter then shows the SNI of each encrypted connection, so you can check whether the same name appears there. The last filter leaves only the destinations outside the office, which is the list you hand to threat intelligence lookups.

### Mistakes that change the meaning of a filter

Two traps catch nearly every beginner. The first is mixing the two filter languages from Lesson 1. A capture filter such as `host 192.168.1.50` is not valid in the display filter bar, where the same idea is written `ip.addr == 192.168.1.50`. The second is the `!=` operator on fields that appear twice in a packet. A packet has two addresses. In Wireshark versions before 3.6, `ip.addr != 10.0.0.1` meant "some address is not 10.0.0.1", which is true of almost every packet. From 3.6 it means "no address equals 10.0.0.1", which is what most people intend. Write `!(ip.addr == 10.0.0.1)` instead, which says the same thing on every version. Finally, remember that a port number is only a convention: malware can send something that is not TLS over port 443, or anything over any port.

### In practice

These filters are typed one after another, narrowing each time:

```text
ip.addr == 192.168.1.50
ip.addr == 192.168.1.50 && dns
ip.addr == 192.168.1.50 && tls.handshake.type == 1
ip.addr == 192.168.1.50 && !(ip.dst == 192.168.1.0/24)
```

For large files, use `tshark`, the command-line version of Wireshark. This lists every name the laptop asked for, with a count, most frequent first. `-Y` applies a display filter, `-T fields -e` prints just the chosen field, and `dns.flags.response == 0` limits it to queries rather than answers:

```bash
tshark -r laptop.pcap -Y "ip.src == 192.168.1.50 && dns.flags.response == 0" -T fields -e dns.qry.name | sort | uniq -c | sort -rn
```

If your team uses the same filters often, save them as **filter buttons** in Wireshark so everyone runs the same query the same way. A shared set of buttons also makes it easier for a second analyst to repeat your work.

### Common mistakes
- Using capture-filter syntax (`host 10.0.0.1`) in the display filter bar.
- Writing `ip.addr != 10.0.0.1`. Before Wireshark 3.6 it still showed packets where the other address matched, and the meaning differs between versions; write `!(ip.addr == 10.0.0.1)`, which behaves the same everywhere.
- Trusting port numbers: malware can use port 443 for non-TLS traffic, or any port for anything.
- Reading packet by packet instead of using Statistics to find the interesting hosts first.

### Key ideas

- A display filter names protocol fields and compares them with `==`, `!=`, `&&`, `||`, `!`, `contains` and `matches`. A green bar means the syntax is valid.
- Select hosts with `ip.addr`, `ip.src` and `ip.dst`, and protocols and ports with names such as `dns` and `tcp.port == 443`.
- Fields useful to defenders are `dns.qry.name`, `http.host`, the TLS SNI field and SYN-without-ACK for connection attempts.
- Statistics (Protocol Hierarchy, Conversations, Endpoints) show where to look before you filter.
- `tshark` runs the same filters from the command line for large files and scripts.

### Key terms
- **Display filter**: a Wireshark expression that hides packets that do not match.
- **Protocol hierarchy**: a breakdown of the protocols in a capture.
- **tshark**: the command-line Wireshark.
- **SNI (server name indication)**: the server name a TLS client sends in the handshake.

## Lesson 3: Following streams and extracting objects

A filter shows you packets, but a packet is a fragment. A web page, a file download or a login is spread across dozens of them, and reading them one at a time is like reading a letter whose pages are shuffled. This lesson shows how to put the pieces back together so you can see what a user or program actually said, how to recover a file that crossed the network, and how to handle that file without harming yourself. By the end you should be able to follow a conversation, pull a downloaded file from a capture and decide what the evidence means.

### What a stream is

TCP, the protocol behind the web, mail and most file transfers, carries data in a **connection**: a handshake to open it, data in both directions, and a close. A **stream** is all the packets of one connection. Wireshark numbers them, so `tcp.stream == 12` shows only the packets of connection number 12. The command **Follow TCP Stream** goes further: it reassembles the data into continuous text, with what the client sent in one colour and what the server sent back in another. You read a conversation instead of packets.

In Marlowe's capture, you might filter for the laptop's web requests with `ip.src == 192.168.1.50 && http.request`, find a request to an address you do not recognise, and follow its stream. If the protocol is unencrypted, such as plain HTTP, FTP, Telnet or mail without TLS, the followed stream shows the request line, the headers and the content. If it is encrypted, you see only the handshake and unreadable data, and you fall back on the SNI, the certificate and the volume of data.

### Reading what a request reveals

An HTTP request carries clues about its origin. The **host** says which site was asked for, and the **URI**, the path, says what was requested. The **user agent** is a string in which the program says what it is, for example a particular browser version. Malware often gets this wrong in revealing ways: an old browser string on a new laptop, a request for an odd path such as `/a1/x.bin` on a host nobody knows, or a request with no user agent at all. None of this proves anything alone, but it tells you where to look next.

Cleartext credentials are a finding in themselves. If a stream shows a username and password sent over FTP or HTTP Basic authentication, anyone on the path could have read them. Report it and recommend an encrypted replacement. Do not copy the password into a ticket or a chat message, since that spreads it further.

### Recovering files from a capture

When a file crosses the network in a protocol Wireshark understands, it can rebuild the file. In the menu, File, then Export Objects, then HTTP or SMB, lists every file it found in the capture, and you can save them. This lets you recover a program that a laptop downloaded, so you can find out what it was. Treat every recovered file as potentially dangerous. A capture can also be cut short, so a recovered file may be incomplete, and its hash will then not match the original that the server holds.

The rule is **hash first, run never**. Calculate the SHA-256 hash of the recovered file, which is a fingerprint of its contents, and look the hash up in a threat intelligence service such as VirusTotal, which reports whether others have seen that exact file and what they decided about it. Do not open or run the file on an ordinary workstation. If it needs deeper analysis, hand it to someone who has an isolated analysis environment and knows how to use it.

### Encrypted traffic you are entitled to read

Sometimes the stream you want is TLS. If it belongs to a server you run, or if you have set up a lab where a browser or other program logs its TLS session secrets to a file (the `SSLKEYLOGFILE` setting), Wireshark can decrypt the stream using them. The session-secrets file works for every connection. The server's private key works only for older connections that use an RSA key exchange, in TLS 1.2 and earlier, and never for TLS 1.3 or for the common ephemeral Diffie-Hellman key exchanges, so do not count on having the key alone. That is legitimate only for traffic you are entitled to read. Without keys, work with what remains visible: the SNI, the certificate's details, the timing and the volume. A certificate issued to an odd name, valid for only a few days or signed by nobody known, is itself a clue worth recording.

### In practice

Find the web requests from the laptop, then follow the one you are curious about:

```text
ip.src == 192.168.1.50 && http.request
tcp.stream == 12
```

On the command line, extract every HTTP object into a folder and compute the hash of each. Do this in an isolated analysis environment, because the folder may now contain malware:

```bash
tshark -r laptop.pcap --export-objects http,./objects
sha256sum ./objects/*
```

Write down what you found along with the evidence: the stream number, the time, the host, and the file hash. Another analyst should be able to repeat your steps and get the same answer. If the content is TLS, note the SNI, the certificate subject and how many bytes moved in each direction instead.

### Common mistakes
- Opening a recovered executable on a normal workstation.
- Reading one followed stream and assuming the rest of the capture matches it.
- Forgetting that a capture can be truncated, so a file may be incomplete and its hash will not match the original.
- Copying passwords out of a capture into tickets or chat.

### Key ideas

- A TCP stream is one connection. Follow TCP Stream reassembles it, and `tcp.stream == N` isolates it.
- Plain-text protocols show their content in a followed stream. Encrypted ones show only the handshake and unreadable data.
- HTTP hosts, URIs and user agents often reveal what software made a request, and odd ones deserve a look.
- Export Objects recovers files. Hash them and look the hash up, and never run them on a normal machine.
- Cleartext credentials in a capture are a finding to report, not to copy.
- Decrypt TLS only on traffic you are entitled to read, with keys you hold.

### Key terms
- **Stream**: all the packets of one connection, reassembled.
- **Export objects**: Wireshark's feature for saving files carried in a protocol.
- **User agent**: the string a client sends to say what software it is.
- **Cleartext**: unencrypted data readable by anyone who captures it.

## Lesson 4: Flow data and baselines

Packet capture is the most detailed view of a network and also the heaviest. A single busy link can produce gigabytes in minutes, so keeping every packet for months is impossible. Yet an incident is often discovered weeks after it began, and the first question is "which computers talked to that address, and when?" Flow data answers that question cheaply. By the end of this lesson you should know what a flow record contains, how it is produced and used, and how a baseline turns raw numbers into a way to spot the unusual.

### What a flow is

A **flow** is a short record that summarises one conversation: the source and destination addresses, the ports, the protocol, the start time, the duration and the number of packets and bytes. It contains no payload, so it tells you who talked to whom, when and how much, but not what was said. Because it is only a summary, it is small, and a network can keep months of flow data on one server.

Routers, firewalls and switches produce flows and send them to a **collector**, a system that receives and stores them. The common formats are **NetFlow**, originally from Cisco, **IPFIX**, the IETF standard that grew out of NetFlow version 9, and **sFlow**, which samples packets instead of counting all of them. Which one you have depends on your equipment, but the questions you ask of the data are the same.

### How a flow record is made

The device that exports flows watches packets as they pass and keeps a running entry for each conversation. When a conversation ends, or has been quiet for a while, the device closes the entry and sends it to the collector. A long conversation is also cut into pieces: the device exports a record after a maximum time, set on the device, and starts a new one. So a four-hour upload appears as many records, and you add them up to see the total. The timeouts are set on the device, and they explain why a flow record does not match a packet capture exactly.

### Questions flows answer

At Marlowe, flows answer questions at a scale no capture could. Which internal computers contacted 203.0.113.77 in the last 90 days? Which host sent the most data out last week? Which hosts talk on a port that nothing should use? If the monitoring alert about the laptop is real, flows tell you whether other laptops also connected to the same address, which turns one infected machine into a known number of them.

Flow data and packet capture work together. Flows find the host and the time window, and then a packet capture of that host, if you can start one, shows the detail. Flows also depend on time, so every sensor and collector should keep synchronised clocks through NTP, the network time protocol. Otherwise records from different devices cannot be lined up.

### Baselines: what normal looks like

A number only means something next to another number. A host that sent 2 GB out yesterday is alarming if it usually sends 20 MB and unremarkable if it is the backup server. A **baseline** is a record of what is normal for a host or group: its usual destinations, ports, volumes and times of day. An **anomaly** is something that differs from the baseline. It is not necessarily malicious, and treating every deviation as an attack exhausts the team. New software, patch day and backups all change traffic.

Baselines should be made per group. A database server mostly talks to a few application servers, a developer's laptop talks to many places and a printer talks to almost nothing. A single company-wide baseline would be so wide that it would hide real problems. Build the baseline from a period you have reason to believe was clean, since a baseline taken while the network was already compromised teaches you to accept the attacker's traffic as normal. Pay attention to direction as well: a large inbound transfer is a download, and a large outbound one may be data leaving.

### A worked example

Back at Marlowe, the baseline for the laptop's owner says that the laptop usually talks to the file server, the web proxy and Microsoft update addresses, and sends about 50 MB out on a normal day. The flow report for last Thursday shows 1.2 GB sent to a single address that the laptop had never contacted before, spread over a night. Two facts differ from the baseline at once, the volume and the destination, so this is worth escalating. If only the volume had been unusual and the destination had been the company's own backup service, the likelier explanation would be a backup. The baseline lets you tell the two cases apart in minutes.

### In practice

Without a flow collector, you can summarise a capture in the way a flow tool would. Wireshark's Statistics, Conversations does it on screen, and `tshark` does it on the command line. The first command lists the TCP conversations, the second lists each IP address with its totals:

```bash
tshark -r laptop.pcap -q -z conv,tcp
tshark -r laptop.pcap -q -z endpoints,ip
```

With the open-source `nfdump` toolset on a flow collector, this lists the ten outbound destinations that received the most bytes from the office network, ignoring traffic to the `192.168.0.0/16` range. (Private addresses also include `10.0.0.0/8` and `172.16.0.0/12`, so add them to the filter if your network uses them.) `-R` reads every record file in the directory for a day, `-s dstip/bytes` produces statistics by destination, and the quoted text is the filter:

```bash
nfdump -R /var/flows/2026/12/16 -s dstip/bytes -n 10 'src net 192.168.1.0/24 and not dst net 192.168.0.0/16'
```

Write a short sentence for the host in question, for example "usually talks to the file server, the web proxy and Microsoft update addresses", and compare the data with it. Anything outside it is a lead to follow up with the host's owner, not a verdict. Finally, keep a list of which devices export flows. If one stops, you have a blind spot that nobody noticed.

### Common mistakes
- Treating every deviation as an attack. New software, patch days and backups all change traffic.
- Building a baseline from a week when the network was already compromised.
- Ignoring direction. Large inbound transfers (a download) and large outbound ones (possible exfiltration) mean different things.
- Keeping flow data without knowing which devices export it, so gaps go unnoticed.

### Key ideas

- A flow is a summary record of one conversation: addresses, ports, protocol, times and counts, with no content.
- NetFlow, IPFIX and sFlow are export formats, and a collector stores them.
- Flows answer questions at scale, and a packet capture then shows the detail for a chosen host and time.
- A baseline records normal behaviour per group of hosts, and an anomaly is a lead, not proof of an attack.
- Build baselines from clean periods, consider direction, and keep clocks synchronised.

### Key terms
- **Flow**: a summary record of one network conversation, without content.
- **NetFlow / IPFIX / sFlow**: formats for exporting flow data.
- **Collector**: the system that receives and stores flow records.
- **Baseline**: a record of what normal looks like.

## Lesson 5: Spotting beaconing, scans and large transfers

Three traffic patterns come up again and again in incidents. The first is a regular check-in from an infected computer to the attacker's server. The second is one host probing many addresses or ports to find something to attack. The third is an unusual amount of data leaving. None of them needs a perfect tool to see, only the capture and flow skills from the earlier lessons and a habit of asking what is normal. By the end of this lesson you should be able to recognise each pattern, say what else you would check before calling it malicious, and report it clearly.

### Beaconing: a regular check-in

Malware on a laptop usually cannot be driven from outside, because home and office networks block incoming connections. So the malware calls out instead, at intervals, to a server run by the attacker and asks whether there are any orders. This is **beaconing**. In flow data it appears as many small connections of similar size to the same destination at near-fixed intervals, often around the clock, even when nobody is using the machine.

Follow the diagram. An infected laptop calls the same outside server about once a minute, the firewall exports a flow record for each call, and the collector's timeline shows gaps that are almost equal.

{{visual:netflow-beacon-timeline}}

Some malware adds random delay, called **jitter**, to avoid exact timing, so look for a pattern, not an exact clock: gaps that cluster around 60 seconds, give or take a few. Beacons tend to use ports 443 or 53, because those are open nearly everywhere, so the port tells you little. The destination, the regularity and the age of the domain matter more. A domain registered last week, or one with a random-looking name, is a warning sign, though not proof.

For example, suppose the Marlowe laptop's flows show 1,440 connections in 24 hours to 203.0.113.77, each of about 400 bytes out and 300 bytes back, with the gap between them between 55 and 65 seconds. A person browsing does not behave like that, and 1,440 is exactly one a minute for a day. That is a strong candidate, and the next steps are to look up the address, find out which process on the laptop opened the connections and see whether other computers called the same address.

### Scans: one host asking many questions

A **scan** is one host probing many addresses, or many ports on one address, to find open services. In flow data it shows as a single source with a large number of destinations or ports, many connection attempts that got no reply or an immediate refusal, and very small flows. A scan from the internet to your firewall is routine background noise. A scan from inside, by a workstation that has no reason to do it, is a strong sign that the machine is compromised or that someone is using an unauthorised tool.

### Large outbound transfers

Data leaving the network without permission is **exfiltration**. The signs are an unusual volume towards a destination the host never used before, uploads at odd hours, or traffic to file-sharing and cloud storage services that the business does not use. Compare against the baseline before drawing a conclusion: a designer uploading a video to an approved service is normal, and the same upload from the finance clerk's laptop at 3 a.m. is not. Encryption does not hide volume or destination, so you can raise this concern without reading any content. DNS is used the same way and is the subject of Lesson 6.

### Telling a beacon from a harmless timer

Many harmless programs also call home on a schedule. A mail client checks for new messages, an update agent asks whether a patch exists, and a chat app sends a heartbeat. What separates them from a beacon is mostly the destination. A timer that calls a well-known vendor, a hostname you can match to installed software, or a company server is expected. A timer that calls an address with no hostname, a domain registered days ago or a country where you have no business is not. Ask the owner of the computer, and check the software list, before you decide.

### Building a case

No single sign proves a compromise. Update checks, monitoring agents and chat apps all run on timers, and a backup produces large transfers. Build a case from several independent signs: the destination and its reputation, the timing, the volume, which process on the host made the connections, which you learn from endpoint logs, and threat intelligence. Report what you saw, what it suggests and how confident you are. If you believe a host is compromised, hand it to the incident response process, which decides whether to isolate it, and do not delete evidence yourself.

### In practice

Pull out the time and destination of every new connection from the laptop, then look at the gaps between connections to one destination. `-T fields -e` prints chosen fields, and `tcp.flags.syn == 1 && tcp.flags.ack == 0` matches only the first packet of each connection:

```bash
tshark -r laptop.pcap -Y "ip.src == 192.168.1.50 && tcp.flags.syn == 1 && tcp.flags.ack == 0" -T fields -e frame.time_epoch -e ip.dst > syn.txt
```

Sort by destination and compare the timestamps. A near-constant gap, such as 60 seconds, makes that destination a beaconing candidate. To find scanning, filter for connection attempts and resets, then use Statistics, Endpoints to count how many destinations one source touched:

```text
tcp.flags.syn == 1 && tcp.flags.ack == 0
tcp.flags.reset == 1
```

Check the volume per destination with `nfdump` or Statistics, Conversations, sorted by bytes, and compare outbound bytes with what the host normally sends. Then examine the destination: look up the address and domain in your threat intelligence sources, check how old the domain registration is, and ask whether any business system should be talking to it. In the ticket, summarise the filters used, the destinations, the times, the byte counts and whether data appears to have left the network.

### Common mistakes
- Calling regular traffic malicious without checking: update checks, monitoring agents and chat apps also run on timers.
- Concluding "no exfiltration" because the content is encrypted. Volume and destination still matter.
- Blocking the destination and moving on, without finding which process on the host made the connections.
- Reporting an indicator without time, host and evidence, so nobody can verify it.

### Key ideas

- Beaconing is regular, small, similar check-ins to one outside destination, often with jitter, so look for a pattern, not an exact clock.
- A scan is one source touching many addresses or ports with failed or one-way attempts. An internal scan from a workstation is a strong warning.
- Large or unusual outbound transfers suggest exfiltration, judged against the baseline, and encryption does not hide volume or destination.
- DNS can carry beacons and stolen data, which Lesson 6 covers.
- Build a case from several signs, state your confidence and hand confirmed incidents to incident response.

### Key terms
- **Beaconing**: regular check-in traffic from an infected host to a controller.
- **Jitter**: random variation added to beacon timing.
- **Scan**: probing many addresses or ports to find open services.
- **Exfiltration**: unauthorised transfer of data out of a network.
- **DNS tunnelling**: hiding data or commands inside DNS queries.

## Lesson 6: DNS tunnelling and DoH detection

Almost every network lets DNS out, because without it nothing works. DNS is the system that turns a name such as www.example.com into an address, and a computer asks a **resolver** to do the lookup for it. That permission is exactly why attackers like it: a program that cannot make an ordinary connection can still ask a DNS question. This lesson explains how data is hidden in DNS, what it looks like in your logs, how encrypted DNS changes what you can see and what controls keep you in charge of it. By the end you should be able to describe the technique and write the checks that find it.

### How a DNS tunnel works

To follow it, you need to know how DNS normally travels. When an infected computer asks for a name, its resolver works out which **authoritative name server** is responsible for the domain, the one that holds the real answers, and passes the question on. An attacker who owns a domain, say tunnel.example.net, can run that name server themselves. Malware then asks for names such as `a8f3k29xq1.tunnel.example.net`. The leftmost part of the name is not a real host. It is encoded data, perhaps a piece of a stolen file. The query travels through the company's own resolver, as usual, to the attacker's name server, which reads the data from the name and sends back an answer carrying the next instruction. The firewall sees only permitted DNS traffic.

This is called **DNS tunnelling**. Answers often travel in TXT records, a record type that holds free text, or in other types such as CNAME or NULL, because they can hold more data than an address. Tunnelling is slow, but it is enough to send commands and a trickle of data.

At Marlowe, a resolver log might show the laptop asking for 3,000 different names that all end in `tunnel.example.net`, each with a random label such as `k29x7fq0pa`, none of them asked for twice. No person types names like that. A single parent domain with thousands of unique children, from one host, is the classic shape of a tunnel.

### What a tunnel looks like

Tunnels leave marks. The queries are to many different, never-repeated subdomains of one domain, since each carries different data. The names are long, and their labels look random, which is described as high **entropy**: a measure of how unpredictable a string is, so that encoded data scores higher than a normal host name. A high share of the queries are TXT or NULL types, and one host asks at a steady rhythm.

Normal traffic can resemble this, so check against a baseline before you alert. Content delivery networks, antivirus products that look up file reputations and some security tools also use long, random-looking names. A well-run team keeps a list of known, harmless domains of this kind and excludes them, so that a real finding is not buried in false alerts. Looking only at the number of queries is a mistake as well, because a quiet tunnel can send a few queries an hour.

### Encrypted DNS and DoH

**DNS over HTTPS (DoH)** wraps DNS questions in ordinary HTTPS to a resolver somewhere on the internet. It protects the privacy of the people asking, because their provider no longer sees the lookups. For a defender it also means that your resolver logs and your monitoring of port 53 no longer see those queries. Some browsers can use DoH by default, so a browser may quietly bypass your internal resolver and its filtering. Encrypted DNS is not malicious by itself and is often legitimate. The question is whether it is going around the controls that your policy requires.

### How to detect and control it

For detection, log every query on your own resolver. Watch for hosts that send DNS directly to an outside server on port 53 or on 853, the port used for DNS over TLS, and for HTTPS connections from workstations to the addresses and names of well-known public DoH resolvers. For control, make your internal resolver the only permitted path: block outbound DNS from client computers to the internet, and manage the browser setting for DoH so that browsers use your resolver where your policy demands it. Remember laptops that leave the office, which use whatever resolver the café or home router gives them, so they need the same settings on the device itself.

### In practice

In Wireshark, these two filters find long names and TXT queries. The first matches names longer than 50 characters, and the second matches record type 16, which is TXT:

```text
dns.qry.name.len > 50
dns.qry.type == 16
```

Then count queries per parent domain, to see which one draws hundreds of different subdomains. On a resolver log exported as text, the command below takes the last two parts of each name and counts them. The field it reads depends on your log format, so adjust it before trusting the output:

```bash
awk '{print $NF}' dns-queries.txt | awk -F. '{print $(NF-1)"."$NF}' | sort | uniq -c | sort -rn | head
```

A parent domain with a huge count, coming from one internal host, is worth investigating. For DoH, look in firewall or proxy logs for workstations connecting to known resolver names or addresses that are not your own, then confirm whether policy allows it or a program is dodging your controls.

### Common mistakes
- Looking only at query volume: tunnelling can be slow and quiet.
- Alerting on name length alone, without excluding known CDN and security product domains.
- Believing encrypted DNS is automatically malicious. It is often legitimate; the question is whether it bypasses policy.
- Blocking DoH resolvers by name only, while leaving other paths open.
- Forgetting that a laptop away from the office uses other resolvers.

### Key ideas

- DNS tunnelling hides data in the names of queries and in answers such as TXT records, passing through your own resolver to the attacker's name server.
- Look for many unique subdomains of one domain, long random-looking names, many TXT or NULL queries and a steady rhythm from one host.
- CDNs and security products create similar names, so compare with a baseline and exclude known ones.
- DoH hides DNS inside HTTPS and can bypass your resolver. It is not malicious in itself, but it can defeat policy.
- Make the internal resolver the only path, block direct outbound DNS, manage browser DoH settings and cover laptops away from the office.

### Key terms
- **DNS tunnelling**: hiding data inside DNS queries and responses.
- **Entropy**: how random a string looks. Encoded data usually has higher entropy than normal host names.
- **TXT record**: a DNS record type holding free text, often used for data in tunnels.
- **DoH**: DNS over HTTPS, which carries DNS queries inside encrypted HTTPS traffic.
