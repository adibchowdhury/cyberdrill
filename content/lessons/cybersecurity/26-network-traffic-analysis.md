# Module 26: Network Traffic Analysis

Logs tell you what a system says happened. Network traffic tells you what actually crossed the wire. When an alert says a laptop may be talking to an unknown server, a packet capture or flow record lets you check: who it contacted, how often, and how much it sent. This module teaches defenders to capture traffic lawfully, filter it in Wireshark, follow a conversation, use flow data for the big picture, and recognise the patterns that suggest beaconing, scanning or data leaving the network. It covers analysing traffic on networks you are authorised to monitor.

## Lesson 1: Capturing traffic safely and legally

A capture can contain passwords, private messages and personal data. Capturing well means getting permission, capturing only what you need, and handling the file as sensitive evidence.

### Key ideas
- **Authorisation comes first.** Capture only on networks you own or have written permission to monitor. Intercepting other people's traffic can break wiretapping and privacy laws, and workplace policy usually requires that staff are told monitoring happens.
- A **packet capture (pcap)** records packets as they cross an interface. The common formats are `.pcap` and `.pcapng`.
- Where you capture decides what you see. A host sees its own traffic. A **SPAN (mirror) port** on a switch copies traffic from chosen ports to your sensor. A **network tap** is a device that passes a copy of the link's traffic. Capturing on a switch port without mirroring shows only traffic addressed to you, plus broadcasts.
- **Capture filters** (BPF syntax) limit what is recorded at capture time. **Display filters** limit what you see afterwards. They use different syntax and are not interchangeable.
- Capture only what you need. A narrow capture filter and a ring buffer (a fixed number of files that overwrite the oldest) keep disk use and privacy exposure down.
- Encrypted traffic (TLS, SSH, VPN) shows addresses, ports, sizes and timing, but not content.
- A capture used as evidence needs a record of who took it, when, where, and a **hash** of the file so you can show it was not altered.

### In practice
- Capture with `tcpdump` on a Linux sensor, limited to one host, writing to a rotating set of files:

```bash
sudo tcpdump -i eth0 -nn -s 0 host 192.168.1.50 -w /var/captures/laptop.pcap -C 100 -W 5
```

`-nn` skips name lookups, `-s 0` keeps whole packets, `-C 100 -W 5` keeps five files of about 100 MB each.
- Record the integrity hash straight away:

```bash
sha256sum /var/captures/laptop.pcap*
```

- Store captures in a restricted folder, note the case ticket, and delete them when the retention period ends. Do not email them around.
- Write down the capture point, start and end time (with time zone) and the filter used in the ticket.

### Common mistakes
- Capturing on a network without permission "just to look".
- Capturing everything, forever, with no retention or access limits.
- Capturing from a port that cannot see the traffic of interest, then concluding nothing happened.
- Forgetting the clock: unsynchronised time makes captures hard to line up with logs.

### Key terms
- **pcap**: a file of captured packets.
- **SPAN port / tap**: ways to copy network traffic to a sensor.
- **Capture filter**: a rule limiting what is recorded (BPF syntax).
- **Chain of custody**: the record of who handled evidence and when.

## Lesson 2: Wireshark display filters

A busy capture holds thousands of packets a second. Display filters cut it down to the conversation you care about.

### Key ideas
- Wireshark's **display filter** language names protocol fields. A filter bar turns green when the syntax is valid.
- Common comparisons: `==`, `!=`, `&&` (and), `||` (or), `!` (not), `contains`, and `matches`.
- Filter by address with `ip.addr == 192.168.1.50` (either direction), or by direction with `ip.src` and `ip.dst`.
- Filter by protocol and port with `dns`, `http`, `tls`, `tcp.port == 443`, `udp.port == 53`.
- Useful fields for defenders: `dns.qry.name` (the name asked for), `http.request.method` and `http.host`, `tls.handshake.extensions_server_name` (the server name a TLS client asks for), and `tcp.flags.syn == 1 && tcp.flags.ack == 0` (connection attempts).
- Wireshark's **Statistics** menu (Conversations, Endpoints, Protocol Hierarchy) shows who talked most and which protocols appear, which is a fast way to find what to filter on.
- `tshark` is the command-line version of Wireshark, useful for large files and scripts.

### In practice
- Start broad, then narrow. Typical steps for a suspect laptop at `192.168.1.50`:

```text
ip.addr == 192.168.1.50
ip.addr == 192.168.1.50 && dns
ip.addr == 192.168.1.50 && tls.handshake.type == 1
ip.addr == 192.168.1.50 && !(ip.dst == 192.168.1.0/24)
```

The last one hides traffic to the local subnet so only outside destinations remain.
- List every name a host asked for, from the command line:

```bash
tshark -r laptop.pcap -Y "ip.src == 192.168.1.50 && dns.flags.response == 0" -T fields -e dns.qry.name | sort | uniq -c | sort -rn
```

- Save a filter you use often as a **filter button** so the team uses the same one.

### Common mistakes
- Using capture-filter syntax (`host 10.0.0.1`) in the display filter bar.
- Writing `ip.addr != 10.0.0.1`. Before Wireshark 4.0 it still showed packets where the other address matched, and the meaning differs between versions; write `!(ip.addr == 10.0.0.1)`, which behaves the same everywhere.
- Trusting port numbers: malware can use port 443 for non-TLS traffic, or any port for anything.
- Reading packet by packet instead of using Statistics to find the interesting hosts first.

### Key terms
- **Display filter**: a Wireshark expression that hides packets that do not match.
- **Protocol hierarchy**: a breakdown of the protocols in a capture.
- **tshark**: the command-line Wireshark.
- **SNI (server name indication)**: the server name a TLS client sends in the handshake.

## Lesson 3: Following streams and extracting objects

Single packets are fragments. A stream joins them into the conversation a user or program actually had.

### Key ideas
- A **TCP stream** is one connection from handshake to close. In Wireshark, **Follow TCP Stream** reassembles it into readable text, with each direction coloured differently.
- Each stream has an index: `tcp.stream == 7` shows only that connection.
- Plain-text protocols (HTTP, FTP, Telnet, SMTP without TLS) show their content in a followed stream. Encrypted ones show only the handshake and unreadable data.
- Wireshark can **export objects** from some protocols (File, Export Objects, then HTTP or SMB). This lets you recover a file that was downloaded, so you can hash it and check it against a threat intelligence service. Treat any recovered file as potentially malware: do not open it, and keep it away from normal machines.
- **Hash first, run never.** Compute the SHA-256 of a recovered file and look the hash up, rather than executing it.
- **HTTP user agents, hosts and URIs** often reveal what software made the request. A user agent that does not match the device, or a request for an odd path on an unknown host, deserves a look.
- Cleartext credentials in a capture (for example FTP or HTTP Basic authentication) are a finding in themselves: report them and recommend encrypted protocols.

### In practice
- Find HTTP requests from the laptop, then follow one:

```text
ip.src == 192.168.1.50 && http.request
tcp.stream == 12
```

- Recover files from the command line and hash them in an isolated analysis environment:

```bash
tshark -r laptop.pcap --export-objects http,./objects
sha256sum ./objects/*
```

- Note what you find with the evidence: stream number, time, host, and the file hash. Another analyst should be able to repeat your steps.
- If the content is TLS, look at the SNI, the certificate details, and the volume instead. If you have the keys for your own server or a logging setup that records TLS session secrets in a lab, Wireshark can decrypt, but only on traffic you are entitled to read.

### Common mistakes
- Opening a recovered executable on a normal workstation.
- Reading one followed stream and assuming the rest of the capture matches it.
- Forgetting that a capture can be truncated, so a file may be incomplete and its hash will not match the original.
- Copying passwords out of a capture into tickets or chat.

### Key terms
- **Stream**: all the packets of one connection, reassembled.
- **Export objects**: Wireshark's feature for saving files carried in a protocol.
- **User agent**: the string a client sends to say what software it is.
- **Cleartext**: unencrypted data readable by anyone who captures it.

## Lesson 4: Flow data and baselines

Full packet capture is detailed but heavy. Flow data is a summary: who talked to whom, over what port, for how long and how many bytes. It is cheap to keep for months.

### Key ideas
- A **flow** is a record of a conversation, usually identified by source and destination address, ports and protocol, with start time, duration and byte and packet counts. It holds no payload.
- Common flow formats are **NetFlow** (Cisco), **IPFIX** (the IETF standard based on NetFlow v9), and **sFlow** (a sampling method). Routers, firewalls and switches can export them to a **collector**.
- Flow data answers questions at scale: which internal hosts contacted this address, who sent the most data out last week, which hosts talk on an unusual port.
- A **baseline** is a record of normal: usual hosts, destinations, ports, volumes and times of day. An anomaly is something unusual compared with that baseline, not necessarily something malicious.
- Good baselines are per group: a database server, a developer laptop and a printer each behave differently.
- Packet capture and flow data complement each other. Flow data finds the host and time; a packet capture of that host then shows the detail, if you have one or can start one.
- Time matters. Keep all sensors on synchronised time (NTP) so records line up.

### In practice
- Summarise a capture the way a flow tool would, using Wireshark's Statistics, Conversations, or from the command line:

```bash
tshark -r laptop.pcap -q -z conv,tcp
tshark -r laptop.pcap -q -z endpoints,ip
```

- With the open-source `nfdump` toolset on a flow collector, list the top outbound destinations by bytes:

```bash
nfdump -R /var/flows/2026/12/16 -s dstip/bytes -n 10 'src net 192.168.1.0/24 and not dst net 192.168.0.0/16'
```

- Write a short baseline for the host in question (for example "usually talks to the file server, the proxy and Microsoft update addresses") and compare. Anything outside it is a lead to investigate, with the owner's help.

### Common mistakes
- Treating every deviation as an attack. New software, patch days and backups all change traffic.
- Building a baseline from a week when the network was already compromised.
- Ignoring direction. Large inbound transfers (a download) and large outbound ones (possible exfiltration) mean different things.
- Keeping flow data without knowing which devices export it, so gaps go unnoticed.

### Key terms
- **Flow**: a summary record of one network conversation, without content.
- **NetFlow / IPFIX / sFlow**: formats for exporting flow data.
- **Collector**: the system that receives and stores flow records.
- **Baseline**: a record of what normal looks like.

## Lesson 5: Spotting beaconing, scans and large transfers

Three traffic patterns come up again and again in incidents: regular check-ins to a controller, probing of many hosts or ports, and unusually large data leaving. This lesson shows how to recognise each so you can detect and respond.

In the diagram, an infected laptop calls the same outside server about once a minute. The firewall exports a flow record for each call, and the collector's timeline shows the near-even gaps with a little jitter.

{{visual:netflow-beacon-timeline}}

### Key ideas
- **Beaconing** is a compromised host contacting an outside server at regular intervals, to ask for instructions. In flow or DNS data it looks like many small, similarly sized connections to the same destination at near-fixed intervals, often around the clock, even when nobody is using the machine. Some malware adds random delay (**jitter**), so look for a pattern, not an exact clock.
- Beacons often use common ports such as 443 or 53 to blend in, so the destination, regularity and age of the domain matter more than the port. Newly registered or algorithm-generated-looking domain names are warning signs, but not proof.
- A **scan** is one host probing many addresses or ports. In flow data it shows as one source with many destinations or ports, lots of failed or one-way connection attempts (SYN with no reply), and very small flows. Internal scanning from a workstation is a strong sign of compromise or of an unauthorised tool.
- **Large outbound transfers** are a possible sign of **data exfiltration**: unusual volume to a destination the host never used before, uploads at odd hours, or traffic to file-sharing or cloud storage the business does not use. Compare it with the baseline before concluding.
- **DNS** is used for both beaconing and exfiltration (**DNS tunnelling**): look for very long or random-looking names, high numbers of queries to one domain, and unusual record types such as TXT.
- No single sign proves compromise. Build a case from several: the destination, timing, volume, process on the host (from endpoint logs) and threat intelligence.
- Report what you saw, what it suggests, and how confident you are. Hand confirmed incidents to the incident response process.

### In practice
- Count how often one host contacts each destination, and spot even spacing:

```bash
tshark -r laptop.pcap -Y "ip.src == 192.168.1.50 && tcp.flags.syn == 1 && tcp.flags.ack == 0" -T fields -e frame.time_epoch -e ip.dst > syn.txt
```

Sort by destination and look at the gaps between timestamps. A near-constant gap, such as 60 seconds, is a beaconing candidate.
- Find scanning with a Wireshark filter for connection attempts that never got an answer, then use Statistics, Endpoints to see how many destinations one source touched:

```text
tcp.flags.syn == 1 && tcp.flags.ack == 0
tcp.flags.reset == 1
```

- Check volume per destination with `nfdump` or Statistics, Conversations, sorted by bytes. Compare outbound bytes with what that host normally sends.
- Then check the destination: look up the address and domain in your threat intelligence sources, check its registration age, and ask whether any business system should talk to it. If it looks bad, isolate the host through the incident process rather than deleting evidence.
- Summarise in the ticket: filters used, destinations, times, byte counts, and whether data appears to have left the network.

### Common mistakes
- Calling regular traffic malicious without checking: update checks, monitoring agents and chat apps also run on timers.
- Concluding "no exfiltration" because the content is encrypted. Volume and destination still matter.
- Blocking the destination and moving on, without finding which process on the host made the connections.
- Reporting an indicator without time, host and evidence, so nobody can verify it.

### Key terms
- **Beaconing**: regular check-in traffic from an infected host to a controller.
- **Jitter**: random variation added to beacon timing.
- **Scan**: probing many addresses or ports to find open services.
- **Exfiltration**: unauthorised transfer of data out of a network.
- **DNS tunnelling**: hiding data or commands inside DNS queries.

## Lesson 6: DNS tunnelling and DoH detection

DNS is allowed out of almost every network, which makes it attractive for hiding traffic. In **DNS tunnelling**, data is packed into the names in DNS queries and answers, so a malicious program can talk to its operator through the normal resolver path. A defender who watches DNS closely can spot it.

### Key ideas
- **How tunnelling works:** the malware asks for names such as `a8f3k29x....tunnel.example.net`. The leftmost labels carry encoded data. The attacker's authoritative name server for that domain reads the data and replies with more encoded data in a TXT, CNAME or similar record.
- **What it looks like:** many queries to many unique subdomains of one domain, unusually long names, high-entropy (random-looking) labels, a high share of TXT or NULL queries, and a steady rhythm from one host.
- **Normal noise:** content delivery networks, antivirus cloud lookups and some security products also use long or random-looking names, so compare against a baseline before alerting.
- **DNS over HTTPS (DoH)** wraps DNS in HTTPS to a resolver, so ordinary DNS logs and port 53 monitoring no longer see the queries. Browsers may use DoH by default. It protects privacy, but it can also bypass your internal resolver and its filtering.
- **Detection options:** log queries on your own resolver, watch for hosts that send DNS elsewhere on port 53 or 853, and watch for HTTPS connections to known public DoH resolvers.
- **Control:** make the internal resolver the only allowed path, block outbound DNS from clients to the internet, and manage browser DoH settings so it uses your resolver where policy requires.

### In practice
In Wireshark, filter for long queries and unusual record types:

```text
dns.qry.name.len > 50
dns.qry.type == 16
```

The first shows queries with long names, and the second shows TXT queries. Then count queries per parent domain to see which one draws hundreds of unique subdomains. On a resolver log exported as text, a quick count looks like this:

```bash
awk '{print $NF}' dns-queries.txt | awk -F. '{print $(NF-1)"."$NF}' | sort | uniq -c | sort -rn | head
```

The exact field depends on your log format, so adjust it. A parent domain with a huge count, from one internal host, is worth investigating.

For DoH, check firewall or proxy logs for connections from workstations to known resolver hostnames or addresses that are not your own resolver. Then confirm whether the traffic is allowed by policy or a sign of a program avoiding your controls.

### Common mistakes
- Looking only at query volume: tunnelling can be slow and quiet.
- Alerting on name length alone, without excluding known CDN and security product domains.
- Believing encrypted DNS is automatically malicious. It is often legitimate; the question is whether it bypasses policy.
- Blocking DoH resolvers by name only, while leaving other paths open.
- Forgetting that a laptop away from the office uses other resolvers.

### Key terms
- **DNS tunnelling**: hiding data inside DNS queries and responses.
- **Entropy**: how random a string looks. Encoded data usually has higher entropy than normal host names.
- **TXT record**: a DNS record type holding free text, often used for data in tunnels.
- **DoH**: DNS over HTTPS, which carries DNS queries inside encrypted HTTPS traffic.
