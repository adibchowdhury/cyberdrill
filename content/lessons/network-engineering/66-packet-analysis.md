# Module 66: Packet Analysis

A packet capture records the actual frames on a link. When logs and counters cannot explain a problem, the capture shows what really happened. This module covers where and how to capture, filters, following a TCP conversation, spotting retransmissions and resets, and reading DNS and HTTP. The tools are Wireshark and tcpdump. Addresses are invented examples from documentation ranges. Capture only networks you are authorised to monitor, and treat capture files as sensitive: they can contain passwords and personal data.

## Lesson 1: Capture traffic correctly

A capture only helps if it was taken at the right place and contains the traffic you need.

### Key ideas
- **Capture point matters.** You see only the frames that reach the capturing interface. Capturing on the client shows what the client sent and received. Capturing at the server shows the other end. Comparing both tells you where a packet was lost.
- **On the host.** Run the capture on the machine itself. This is the simplest option, and it sees traffic in the host's own view.
- **Port mirroring (SPAN).** A switch copies traffic from one port or VLAN to a monitoring port. Without it, a switch sends unicast frames only to the destination port, so a laptop plugged in elsewhere sees nothing useful.
- **Network tap.** A passive device in the cable path copies every frame, including errors, without affecting traffic.
- **Capture size.** Full frames on a busy link fill the disk quickly. Use a capture filter, limit the snap length with `-s`, and stop after a size or time.
- **Offloading.** On a host, checksum offload can make outgoing packets show bad checksums in a capture because the network card fills them in afterwards. This is usually not a real fault.
- **Encryption.** TLS hides the payload. You still see addresses, ports, timing, the handshake and its server name in many cases, which is often enough to diagnose a problem.

### In practice
Capture 10,000 packets between a client and a server on Linux, then open the file in Wireshark:

```bash
sudo tcpdump -i eth0 -nn -s 0 -c 10000 -w issue.pcap host 192.0.2.10 and port 443
```

`-nn` skips name and port lookups, `-s 0` captures whole packets, `-c` stops after a count and `-w` saves a file. On a Cisco switch, mirror a port to a monitoring port:

```text
monitor session 1 source interface GigabitEthernet1/0/5 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

### Common mistakes
- Capturing on the wrong interface or at a place the traffic never passes.
- Starting the capture after the problem happened and having to wait for it to recur.
- Capturing everything on a busy link until the disk is full.
- Sharing a capture file without removing credentials and personal data.

### Key terms
- **Packet capture (pcap)**: a file of recorded frames.
- **SPAN / port mirror**: a switch feature that copies traffic to a monitoring port.
- **Network tap**: a device that copies traffic passively from a cable.
- **Snap length**: the number of bytes saved from each frame.

## Lesson 2: Display and capture filters

Filters cut a capture down to the traffic you care about. There are two kinds, with different syntax.

### Key ideas
- **Capture filters** decide what is saved. They use Berkeley Packet Filter (BPF) syntax, shared by tcpdump and Wireshark, such as `host 192.0.2.10 and tcp port 443`. They are fast, but anything filtered out is gone.
- **Display filters** decide what is shown from what was saved. They are Wireshark's own, richer syntax, such as `ip.addr == 192.0.2.10 && tcp.port == 443`. You can change them at any time.
- **Different syntax.** `port 80` is a capture filter. `tcp.port == 80` is a display filter. Mixing them up is the most common error.
- **Useful display filters.** `dns`, `http`, `tcp.flags.syn == 1`, `icmp`, `ip.src == 192.0.2.10`, `frame.time_delta > 1`, and `!arp` to hide noise.
- **Combine.** Use `&&` (and), `||` (or) and `!` (not), with parentheses where order matters.
- **Colouring and columns.** Wireshark colours packets by protocol and problem. Add columns such as time since previous packet, or stream index, to make patterns visible.
- **tshark.** The command-line version of Wireshark applies the same display filters, useful on servers without a desktop.

### In practice
Capture only DNS and web traffic from one client, then in Wireshark isolate the failing request:

```text
Capture filter:  host 192.0.2.20 and (port 53 or port 80 or port 443)
Display filter:  ip.addr == 192.0.2.20 && (dns || http || tls)
```

Extract the same view without the GUI:

```bash
tshark -r issue.pcap -Y 'dns.flags.rcode != 0' -T fields -e frame.time -e dns.qry.name -e dns.flags.rcode
```

This lists every DNS reply with an error code, with the name asked.

### Common mistakes
- Using a capture filter that is too narrow and missing the cause, such as dropping the DNS lookup that came before the failure.
- Typing a capture filter into the display filter bar. Wireshark turns the bar red when the syntax is invalid.
- Reading a filtered view without checking what was hidden.

### Key terms
- **BPF**: the filter syntax used by tcpdump and capture filters.
- **Display filter**: Wireshark's syntax for choosing which captured packets to show.
- **tshark**: the command-line version of Wireshark.
- **Stream index**: Wireshark's number for one TCP conversation.

## Lesson 3: Follow a TCP conversation

TCP carries most application traffic. Following one conversation from start to finish shows how it behaved.

### Key ideas
- **Three-way handshake.** A client sends SYN, the server answers SYN-ACK, the client replies ACK. The time between SYN and SYN-ACK is a good first measure of network round-trip time.
- **Sequence and acknowledgement numbers.** Sequence numbers count the bytes sent and acknowledgements say which byte comes next. Wireshark shows relative numbers starting at 0 by default, which are easier to read.
- **Follow TCP Stream.** In Wireshark, right-click a packet and choose Follow, then TCP Stream, to apply a `tcp.stream` filter and show the conversation in order. For unencrypted protocols this shows the readable text.
- **Window size.** Each side advertises how much data it can receive. A window that falls to zero means the receiver is overwhelmed and the sender must wait.
- **Closing.** A normal close uses FIN in each direction. A RST ends the connection immediately.
- **Where the time goes.** A long gap before the first data after the handshake points at the server or application. A gap on every round trip points at the network.
- **I/O graph.** Wireshark can graph throughput and errors over time, to spot when a transfer slowed.

### In practice
A user says a web page takes eight seconds. In the capture, filter `tcp.stream eq 4`. The handshake finishes in 20 ms, so the network is fine. The client sends its request, and the server's first reply byte arrives 7.5 seconds later. The delay is inside the server or application, not the network, so the network team hands the capture to the application owners as evidence.

### Common mistakes
- Blaming the network for a delay that appears after the handshake.
- Reading absolute sequence numbers instead of relative ones.
- Looking at one packet instead of the whole conversation.
- Forgetting that a capture on the client and one on the server show different timing.

### Key terms
- **Handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
- **Sequence number**: a counter of bytes sent in a TCP connection.
- **Window size**: how much unacknowledged data a receiver will accept.
- **RST**: a TCP flag that abruptly resets a connection.

## Lesson 4: Spot retransmissions and resets

Wireshark marks packets it considers unusual in its Expert Information. These flags are often the quickest route to a fault.

{{visual:tcp-retransmit-timeline}}

### Key ideas
- **Retransmission.** The sender sends the same data again because no acknowledgement arrived in time. A few are normal. Many point to packet loss, congestion or a faulty link.
- **Duplicate ACK and fast retransmit.** If a receiver gets data out of order, it repeats its last acknowledgement. After three duplicates the sender resends without waiting for a timer.
- **Out-of-order packets.** Packets arriving in the wrong order, often because of multiple paths. A few are harmless.
- **Previous segment not captured.** Often means the capture missed a packet, not that the network lost it. Check the capture point.
- **Zero window.** The receiver's buffer is full. The cause is a slow application or host, not the network.
- **Resets.** A RST immediately after a SYN usually means nothing listens on that port or a firewall rejected it. A RST in the middle of a session may come from an application that crashed, an idle timeout on a firewall, or an intrusion prevention system.
- **No reply at all.** A SYN repeated with no answer, at growing intervals, suggests a firewall dropping the packet or a routing problem.

### In practice
Useful display filters for these cases:

```text
tcp.analysis.retransmission
tcp.analysis.fast_retransmission
tcp.analysis.zero_window
tcp.flags.reset == 1
tcp.flags.syn == 1 && tcp.flags.ack == 0
```

A connection to port 8443 shows SYN sent, then a RST from the server's address one millisecond later. That is a refusal: the host is reachable but nothing is listening, so check the service. If the same SYN were sent three times, 1 second, 2 seconds and 4 seconds apart, with no reply at all, suspect a firewall silently dropping it.

### Common mistakes
- Treating every retransmission as a problem. Compare with the share of all packets.
- Not checking where the capture was taken before blaming the network for "missing" packets.
- Ignoring RST packets because the page eventually loaded.
- Fixing the network for a zero window caused by a slow application.

### Key terms
- **Retransmission**: sending data again after it was not acknowledged.
- **Duplicate ACK**: a repeated acknowledgement that signals a gap in received data.
- **Zero window**: a receiver telling the sender to stop because its buffer is full.
- **Expert Information**: Wireshark's list of unusual or problem packets.

## Lesson 5: Analyze DNS and HTTP in captures

DNS and HTTP are the protocols most engineers analyse first, because so many problems begin with a name lookup or a web request.

### Key ideas
- **DNS basics.** Queries and replies use UDP port 53 (TCP for large replies and zone transfers). A reply matches its query by transaction ID. The response code shows the result: 0 NOERROR, 2 SERVFAIL, 3 NXDOMAIN (the name does not exist).
- **DNS problems.** A query with no reply points at an unreachable or failing server. A slow reply, measured as the time between query and response, slows everything that follows. Repeated NXDOMAIN may show a misspelt name or a wrong search domain.
- **HTTP.** A request has a method (GET, POST), a path and headers. The response has a status code: 200 success, 301 or 302 redirect, 403 forbidden, 404 not found, 500 server error, 503 unavailable.
- **Timing.** Wireshark can show the time between a request and its response (`http.time`) and between a DNS query and its answer (`dns.time`).
- **TLS.** HTTPS hides the request and response. In the handshake you can still see the TLS version, the server name (SNI) and any alert that ended the connection. Reading the content requires keys, which is only for systems you own.
- **Order of events.** A normal web request is: DNS lookup, TCP handshake, TLS handshake, request, response. Find which step is slow or failing.

### In practice
Find slow DNS replies and failed web requests in one capture:

```text
dns.time > 0.5
dns.flags.rcode == 3
http.response.code >= 400
http.time > 2
```

If a page is slow and `dns.time` is 3 seconds for the first query and 5 ms for the next, the first resolver was unreachable and the client fell back to the second after a timeout. The fix is on the DNS side, such as removing the dead server from DHCP options, and no web or network change would help.

### Common mistakes
- Looking at HTTP when the delay is in DNS.
- Expecting to read HTTPS content without keys.
- Treating NXDOMAIN as a server fault when the name really does not exist.
- Ignoring the order of events and starting at the wrong step.

### Key terms
- **Response code (RCODE)**: the DNS field that reports success or the type of failure.
- **NXDOMAIN**: a DNS answer saying the name does not exist.
- **HTTP status code**: the number in a web response that tells the result.
- **SNI**: Server Name Indication, the host name a TLS client asks for in the handshake.

## Lesson 6: Where to capture traffic

Lesson 1 showed how to take a capture. This lesson is about choosing where. One capture shows one point on the path. Two captures, taken at the same time at two points, show where a packet was delayed, changed or lost.

### Key ideas
- **A capture is a view from one point.** If a request leaves the client but never appears at the server, the loss is somewhere between the two. A capture at only one end cannot tell you which side is at fault.
- **Capture at both ends.** Start with the client and the server at the same time. Compare each packet's presence and timing. A packet seen at the client but not the server was lost or blocked in between. A packet seen at both ends with a long gap in time was delayed in between.
- **Bisect the path.** If the two ends disagree, add a capture in the middle, such as a firewall or a router interface, and repeat. Each new point halves the part of the path you still have to suspect.
- **Capture before and after devices that change packets.** NAT rewrites addresses and ports, a load balancer may open a new connection to the server, and a VPN encrypts and re-wraps packets. Captures on each side of the device show different addresses, so match packets by TCP sequence numbers, timing and payload size, not by address.
- **Synchronise clocks.** To compare timestamps between two machines, both clocks must agree. Without NTP, a difference of even a second makes the comparison misleading. Wireshark's relative time starts from each capture's first packet, so use absolute timestamps.
- **A SPAN session has limits.** A mirror port can drop frames when the mirrored traffic is more than the monitor port can send, for example when both directions of a busy 1 Gbps port are copied to one 1 Gbps port. A capture with gaps from the mirror can look like packet loss that never happened on the network.
- **Host captures can show packets that were never on the wire.** With segmentation offload, a host can capture a segment larger than the link MTU, because the network card splits it afterwards. Do not read this as an MTU fault.

### In practice
A web application on server 192.0.2.10 is slow for one office. Capture at the same time on the client and on the server, filtering on the two addresses:

```bash
# on the client (198.51.100.25)
sudo tcpdump -i eth0 -nn -s 0 -w client.pcap host 192.0.2.10 and port 443

# on the server
sudo tcpdump -i eth0 -nn -s 0 -w server.pcap host 198.51.100.25 and port 443
```

Open both files in Wireshark and follow the same TCP stream in each. If the client's SYN appears at the server 2 ms later and every request reaches the server quickly, but the server's reply leaves at 4.1 s, the delay is in the server or application, not the network. If the client's request is retransmitted twice and the server's capture shows it only on the third try, packets are being lost between them: add a capture at the firewall or the office router to find which hop drops them.

### Common mistakes
- Capturing only at the client and blaming the network, or only at the server and blaming the client.
- Starting the two captures at different times so the interesting packets are missing from one file.
- Comparing timestamps from hosts whose clocks are not synchronised.
- Matching packets by address across a NAT device, where the addresses differ.
- Treating gaps in a SPAN capture as proof of network loss.

### Key terms
- **Capture point**: the place on the path where a capture is taken.
- **Bisecting**: splitting the suspect part of a path in half with each new capture point.
- **Segmentation offload**: a network card feature that splits large segments into frames, so a host capture can show frames larger than the MTU.
- **NTP**: Network Time Protocol, which keeps clocks in agreement so timestamps from different devices can be compared.
