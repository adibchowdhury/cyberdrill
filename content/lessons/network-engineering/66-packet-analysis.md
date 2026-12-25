# Module 66: Packet Analysis

A packet capture records the actual frames on a link. When logs and counters cannot explain a problem, the capture shows what really happened. This module covers where and how to capture, filters, following a TCP conversation, spotting retransmissions and resets, and reading DNS and HTTP. The tools are Wireshark and tcpdump. Addresses are invented examples from documentation ranges. Capture only networks you are authorised to monitor, and treat capture files as sensitive: they can contain passwords and personal data.

## Lesson 1: Capture traffic correctly

Most network problems can be explained from device logs, interface counters and a few pings. Some cannot. A web page is slow but every counter looks clean, a file transfer stalls halfway, a login fails only from one office. For these cases you need to see the traffic itself, and that means a **packet capture**: a recording of the frames that crossed an interface, saved in a file, usually called a pcap. This lesson explains where the traffic you can record comes from, how to start a capture without drowning in data, and what a capture can and cannot show. By the end you should be able to take a useful capture on a host or from a switch.

### What a capture can see

A capture program asks a network interface to hand it a copy of every frame the interface sees. The key phrase is "the interface sees". A capture is a view from one point, and it contains only the traffic that reaches that point. If you capture on a client, you see what the client sent and received, in the client's own timing. If you capture on the server, you see the server's side. A packet that leaves the client and never appears in the server's capture was lost or blocked somewhere in between, and having both views is how you prove it. Lesson 6 develops that idea.

The simplest place to capture is on the machine itself. On Linux you use tcpdump, a command-line tool, and on Windows or a laptop you usually use Wireshark, a graphical analyzer that can also record. A host capture sees all the traffic to and from that machine. It cannot see anyone else's traffic, because of how switches work.

### Why a laptop plugged into a switch sees nothing

A hub copies every frame to every port. A switch does not: it learns which address lives on which port and sends a unicast frame only out of the port where its destination lives. A laptop plugged into some unused port therefore sees only broadcasts and its own traffic, not the conversation between a client and a server on other ports. Module 3 explains this learning process.

To watch traffic that is not yours you have two options. The first is **port mirroring**, which Cisco calls **SPAN** (Switched Port Analyzer): you configure the switch to copy traffic from one port or a whole VLAN to a monitoring port, and you plug the capture machine into that port. The second is a **network tap**, a small passive device placed in the cable path that copies every frame, including damaged ones, without changing the link or depending on switch software. A tap costs money and means briefly unplugging the cable, so it is used for permanent monitoring points and where you need to see errors.

A mirror port has a limit worth knowing now. If you copy both directions of a busy 1 Gbps port to a single 1 Gbps monitoring port, there is not always room for everything, and the switch drops some copies. Cisco's training material notes that an oversubscribed destination can lose packets. A gap in the capture caused by this looks like network loss but never happened on the real network.

### Taking a capture you can use

A capture on a busy link produces more data than you can store or read. Three habits keep it manageable. Use a **capture filter** to save only the traffic you need, such as one server and one port. Limit the **snap length**, the number of bytes saved from each frame: `-s 0` tells tcpdump to use its default of 262144 bytes, which is enough to save whole frames and is what you need to read the content, while a small value such as 128 saves only the headers, enough for timing and flags. And stop automatically after a number of packets, a size or a time, so a forgotten capture does not fill the disk.

Time the capture to the problem. If a fault happens once an hour, start the capture shortly before and stop shortly after, or use a ring buffer that keeps only the last few files. A capture started after the fault tells you nothing about it.

### Things that can mislead you

Two effects regularly confuse beginners. The first is checksum **offloading**. Modern network cards calculate the checksums of outgoing packets themselves, after the capture program has already taken its copy. A capture on the sending host therefore shows packets whose checksum looks wrong. Wireshark's documentation describes this effect, and it is not a fault. A capture on the other side of the wire shows correct checksums.

The second is encryption. Most traffic today is protected by TLS, which hides the contents of requests and replies. You still see addresses, ports, sizes, timing and the handshake, and in many cases the server name the client asked for. That is often enough: a long pause, a reset or a repeated retransmission is visible without reading a single byte of content.

Finally, treat a capture as sensitive data. Unencrypted protocols carry passwords in plain text, and even encrypted ones expose who talked to whom. Only capture networks you are authorised to monitor, store files carefully and delete them when the case is closed.

### In practice

Capture 10,000 packets between a client and a server on Linux, then open the file in Wireshark:

```bash
sudo tcpdump -i eth0 -nn -s 0 -c 10000 -w issue.pcap host 192.0.2.10 and port 443
```

`-i eth0` picks the interface, `-nn` skips name and port-name lookups so the capture is not slowed by DNS queries of its own, `-s 0` uses the default snap length of 262144 bytes, so whole packets are saved, `-c` stops after a count and `-w` saves a file. The last part is the capture filter. On a Cisco switch, mirror a port to a monitoring port:

```text
monitor session 1 source interface GigabitEthernet1/0/5 both
monitor session 1 destination interface GigabitEthernet1/0/24
```

The first line names the port to watch and the direction (`both` means traffic in and out). The second names the port where your capture machine is plugged in. Check the result with `show monitor session 1`.

### Common mistakes

- Capturing on the wrong interface or at a place the traffic never passes.
- Starting the capture after the problem happened and having to wait for it to recur.
- Capturing everything on a busy link until the disk is full.
- Sharing a capture file without removing credentials and personal data.

### Key ideas

- A capture shows only what reaches the capturing interface, so the capture point decides what you can conclude.
- A switch sends unicast frames only to the destination port, so watching other hosts needs port mirroring (SPAN) or a tap.
- Capture filters, a small snap length and automatic stopping keep captures to a usable size.
- Checksum offload can make outgoing packets look wrong on the sending host, and TLS hides the payload but not the timing and handshake.
- Captures are sensitive and need authorisation.

### Key terms

- **Packet capture (pcap)**: a file of recorded frames.
- **SPAN / port mirror**: a switch feature that copies traffic to a monitoring port.
- **Network tap**: a device that copies traffic passively from a cable.
- **Snap length**: the number of bytes saved from each frame.

## Lesson 2: Display and capture filters

A busy server sends thousands of packets a second. Opening a capture of an hour of that traffic and scrolling is hopeless, and the packets that matter are lost among the ones that do not. Filters are how you cut a capture down to the conversation you are investigating. They come in two kinds that look similar and use different languages, and mixing them up is the commonest beginner mistake. This lesson teaches both, shows how to build filters from a question, and ends with a command-line way to pull facts out of a capture. You will be able to turn "why did this lookup fail" into a filter that finds it.

### Capture filters decide what is saved

A **capture filter** is applied while the traffic is being recorded. Packets that do not match are never stored, so they cannot be recovered. This makes capture filters efficient on a busy link, and dangerous if they are too narrow.

Capture filters use the libpcap filter language, often called **BPF** (Berkeley Packet Filter) syntax, which tcpdump and Wireshark share. It reads close to plain English:

- `host 192.0.2.10` matches traffic to or from that address
- `port 443` matches that TCP or UDP port
- `tcp port 443` limits it to TCP
- `net 198.51.100.0/24` matches a whole network
- `and`, `or` and `not` combine them, with parentheses

So `host 192.0.2.20 and (port 53 or port 80 or port 443)` records one client's DNS and web traffic and nothing else.

The risk is deciding too early what matters. If you capture only port 443, you miss the DNS lookup that came before the connection, and the DNS lookup may be where the fault is. When unsure, capture more broadly by host and filter the display later.

### Display filters decide what is shown

A **display filter** is applied to a capture that is already saved or still running. It hides packets without deleting them, so you can change it at any time. It is Wireshark's own, much richer language. Instead of keywords like `port`, it names protocol fields in the form `protocol.field`, and uses operators such as `==`, `!=`, `>` and `contains`.

Each of these answers a question:

| Question | Display filter |
| --- | --- |
| Show everything to or from one host | `ip.addr == 192.0.2.10` |
| Show only DNS | `dns` |
| Show connection attempts | `tcp.flags.syn == 1` |
| Show packets that came more than a second after the previous one | `frame.time_delta > 1` |
| Show everything except ARP | `!arp` |

You combine them with `&&` for and, `||` for or and `!` for not, using parentheses when the order matters: `ip.addr == 192.0.2.20 && (dns || http || tls)`. Wireshark helps while you type. The filter bar turns green when the filter is valid and red when it is not.

### Why the two languages get confused

The same idea is spelled differently in each. In a capture filter you write `port 80`. In a display filter the same test is `tcp.port == 80`. Typing `host 192.0.2.10` into the display bar gives a red bar, and typing `ip.addr == 192.0.2.10` into a capture filter fails when the capture starts. A simple rule helps: if the filter contains a dot and `==`, it belongs to the display bar.

Use the two in sequence. Capture with a filter broad enough not to miss the cause, then open the file and use display filters to narrow down. A third tool is worth knowing: colouring rules and columns. Wireshark colours packets by protocol and by problem, and you can add columns for things like the time since the previous packet or the TCP stream number, which makes patterns such as a regular one-second gap visible at a glance.

A practical way to work is to narrow in steps, because each step teaches you something. Suppose a user at 198.51.100.25 reports that logins fail. First filter on that address alone and look at which protocols appear. Then filter on the protocol you suspect, such as `kerberos` or `ldap`, and look for the first packet that carries an error. Finally, right-click that packet, choose Conversation Filter and read only that exchange, before and after the error. Wireshark can also search packet contents with `contains`, as in `http.request.uri contains "login"`, which finds a particular request without scrolling. Each narrowing is reversible, so a wrong guess costs you a second, not the capture.

### Using filters without the graphical interface

Servers often have no desktop. **tshark** is the command-line version of Wireshark, and it accepts the same display filters with `-Y`. It can also print selected fields as columns, which turns a capture into a table you can sort and count:

```bash
tshark -r issue.pcap -Y 'dns.flags.rcode != 0' -T fields -e frame.time -e dns.qry.name -e dns.flags.rcode
```

`-r` reads a saved file, `-Y` applies the display filter, `-T fields` asks for plain columns and each `-e` names one field to print. This command lists every DNS reply that carried an error code, with the time and the name that was asked. Seeing that one name fails again and again gives you a precise question to take to the DNS team.

### In practice

Capture only DNS and web traffic from one client, then in Wireshark isolate the failing request:

```text
Capture filter:  host 192.0.2.20 and (port 53 or port 80 or port 443)
Display filter:  ip.addr == 192.0.2.20 && (dns || http || tls)
```

The capture filter is broad on purpose: it keeps the lookups, the plain web requests and the encrypted sessions for one client. The display filter then removes unrelated chatter such as ARP and NTP that happened to be recorded.

### Common mistakes

- Using a capture filter that is too narrow and missing the cause, such as dropping the DNS lookup that came before the failure.
- Typing a capture filter into the display filter bar. Wireshark turns the bar red when the syntax is invalid.
- Reading a filtered view without checking what was hidden.

### Key ideas

- A capture filter decides what is saved and uses BPF syntax. A display filter decides what is shown and uses Wireshark's field syntax.
- The same test is spelled differently: `port 80` in a capture filter, `tcp.port == 80` in a display filter.
- Capture broadly, filter the display narrowly, and remember that anything excluded by a capture filter is gone.
- Combine conditions with `&&`, `||` and `!`, and use columns and colouring to make patterns visible.
- tshark applies display filters on servers and can print chosen fields as a table.

### Key terms

- **BPF**: the filter syntax used by tcpdump and capture filters.
- **Display filter**: Wireshark's syntax for choosing which captured packets to show.
- **tshark**: the command-line version of Wireshark.
- **Stream index**: Wireshark's number for one TCP conversation.

## Lesson 3: Follow a TCP conversation

A user calls to say that a web page takes eight seconds to load, and the developers say the network is slow. You have a capture. The question is no longer "what is in this file" but "where did the eight seconds go". Almost all application traffic travels over TCP, so the skill you need is reading one TCP conversation from start to end and measuring each stage. This lesson teaches how a TCP connection opens, carries data and closes, how to isolate one conversation in a capture, and how to tell a slow network from a slow server. You will be able to look at a capture and say which side caused a delay.

### How a TCP connection opens

TCP, the Transmission Control Protocol, gives two programs a reliable, ordered stream of bytes. Before any data moves, the two ends agree to talk, using the **three-way handshake**. The client sends a packet with the SYN flag set, meaning "I want to open a connection". The server replies with SYN-ACK, meaning "agreed, and I acknowledge you". The client answers with ACK, and data can now flow.

That exchange has a useful side effect. The time between the client's SYN and the server's SYN-ACK is one **round trip** across the network, plus a tiny amount of server work. If it is 20 milliseconds, the network path is quick. If it is 600 milliseconds, every request in this connection will be slow no matter how fast the application is. This single measurement lets you judge the network before you read a single byte of the application's traffic.

### Numbers, acknowledgements and the window

Once the connection is open, each side numbers the bytes it sends. The **sequence number** says which byte of the stream a packet starts at, and the **acknowledgement number** says which byte the sender of the acknowledgement expects next. This is how TCP detects missing data and keeps things in order. Real sequence numbers start at a random large number, which is hard to read, so Wireshark shows **relative** numbers beginning at zero by default. Use those.

Each side also advertises a **window size**: how many bytes it is prepared to receive before the sender must wait for an acknowledgement. A healthy window is large and steady. A window that shrinks to zero means the receiver's buffer is full because its application is not reading fast enough, and the sender has to stop. That is a host or application problem, not a network one, which lesson 4 returns to.

The window also sets a speed limit that has nothing to do with link speed. A sender may have at most one window of data unacknowledged, then it must wait for an acknowledgement to come back. With a 64 KB window on a path whose round trip is 100 milliseconds, it can send about 64 KB every 100 ms, which is roughly 5 Mbit/s, even on a 1 Gbit/s link. This is why a transfer to a distant site can crawl while a ping looks healthy. When you see throughput that is low and flat, check the window size and the round-trip time before blaming the link. Modern systems scale the window up with an option negotiated in the handshake, but a firewall that strips that option brings the limit back.

### Reading one conversation

A capture mixes many connections. To read one, find any packet from it, right-click and choose Follow, then TCP Stream. Wireshark applies a filter such as `tcp.stream eq 4`, where the stream index is the number it assigned to that conversation, and also shows the data in order. For plain-text protocols this displays the readable exchange.

Now measure. Read down the conversation and note three gaps: the handshake, the time between the client's request and the first byte of the server's reply, and the time the rest of the data takes to arrive. Adding a column for "time since previous packet in this conversation" makes the gaps jump out. A long delay on every round trip points at the network. A long delay once, between the request and the first reply byte, points at the server or the application, which received the request promptly and then spent that time working.

### How a connection ends

A normal close uses the FIN flag: each side sends FIN when it has finished sending, and the other acknowledges. A **RST**, or reset, is different. It ends the connection immediately, with no polite goodbye. Resets are meaningful, and lesson 4 covers what they usually mean. For now, note that a conversation that ends in RST instead of FIN is worth a second look.

Wireshark can also plot a whole capture as a graph. The I/O graph shows throughput over time, so you can see when a transfer slowed or stalled, and add a second line for retransmissions to see whether the two line up.

### In practice

A user says a web page takes eight seconds. In the capture, filter `tcp.stream eq 4`. The handshake finishes in 20 ms, so the network is fine. The client sends its request, and the server's first reply byte arrives 7.5 seconds later. The delay is inside the server or application, not the network, so the network team hands the capture to the application owners as evidence.

Keep the numbers in the hand-over: handshake time, request time, first-byte time. A capture file plus "20 ms handshake, 7.5 s to first byte" is evidence nobody can wave away, where "the network looks fine" is only an opinion.

### Common mistakes

- Blaming the network for a delay that appears after the handshake.
- Reading absolute sequence numbers instead of relative ones.
- Looking at one packet instead of the whole conversation.
- Forgetting that a capture on the client and one on the server show different timing.

### Key ideas

- A TCP connection opens with SYN, SYN-ACK and ACK, and the SYN to SYN-ACK time measures the network round trip.
- Sequence and acknowledgement numbers count bytes, and Wireshark shows them relative to zero.
- The window size tells the sender how much the receiver can accept, and a zero window means the receiver is the bottleneck.
- Follow TCP Stream isolates one conversation, and the gaps within it show where time was spent.
- A gap on every round trip points at the network. A single long wait for the first reply byte points at the server.

### Key terms

- **Handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
- **Sequence number**: a counter of bytes sent in a TCP connection.
- **Window size**: how much unacknowledged data a receiver will accept.
- **RST**: a TCP flag that abruptly resets a connection.

## Lesson 4: Spot retransmissions and resets

TCP promises that data arrives complete and in order, even though the network underneath can lose, delay and reorder packets. The way it keeps that promise leaves clear marks in a capture. A fault that users describe as "slow" or "keeps dropping" often shows up as a pattern of retransmissions, duplicate acknowledgements or resets. Wireshark detects many of these patterns for you and lists them in its Expert Information. This lesson teaches what each mark means, which of them point at the network and which at the hosts, and how to tell a harmless few from a real problem.

### How TCP notices loss

Every segment of data the sender transmits has to be acknowledged. The sender keeps a timer for what it has not yet had acknowledged. If the acknowledgement does not arrive in time, it assumes the segment was lost and sends it again. That is a **retransmission**. A few are normal on any network. What matters is the share: a handful in a million packets is nothing, while a few percent of a conversation is a problem that slows the transfer, because the sender also slows down each time it suspects loss.

Waiting for a timer is slow, so TCP has a faster signal. When a receiver gets data that is out of order, because an earlier segment is missing, it repeats its last acknowledgement for each segment that arrives. These repeated acknowledgements are **duplicate ACKs**. RFC 5681 defines the rule: after three duplicate ACKs the sender assumes the segment was lost and resends it immediately, without waiting for the timer. This is a **fast retransmit**. Seeing a burst of duplicate ACKs followed by a fast retransmit in a capture is the signature of a single lost packet that TCP recovered quickly.

Follow the timeline in the diagram. Watch how the ACK number stops advancing when a segment goes missing, how the duplicate ACKs pile up, and where the retransmitted segment finally repairs the sequence.

{{visual:tcp-retransmit-timeline}}

Retransmissions matter beyond the delay of the resent packet, because TCP treats loss as a sign of congestion and slows down. After a timer-based retransmission it sends much less data for a while, and the timer itself doubles on each repeated failure, so a segment that is lost several times in a row can stall a conversation for seconds. This is why even one or two percent of loss makes a transfer feel far slower than the missing percentage suggests, and why users report a connection that "hangs and then catches up". When you find loss, the capture tells you that it happened and when, but not where. Comparing captures at several points, as lesson 6 describes, finds the device.

### Other marks and their meaning

Wireshark flags several other conditions, and the useful skill is knowing which are noise.

**Out-of-order** segments arrive in a different order from the one they were sent in, often because traffic took two paths of slightly different length. A few are harmless. **Previous segment not captured** usually means your capture missed a packet, not that the network lost it, so check your capture point and any mirror port before you accuse the network. **Zero window**, from lesson 3, means the receiver's buffer is full. The fix lies with the slow application or host, not with a faster link.

Together these give you a sorting rule. Retransmissions and duplicate ACKs combined point at packet loss on the path. A zero window points at the receiving end. Out-of-order packets alone are usually just path differences.

### What resets and silence tell you

A RST, a reset, is an immediate end to the connection, and where it appears says why. A RST sent straight back after the client's SYN means the host is reachable but nothing is listening on that port, or a firewall actively rejected the attempt. A RST in the middle of an established session can come from an application that crashed, from a firewall whose idle timeout expired and which has forgotten the connection, or from an intrusion prevention system that decided to cut it off. Look at which side sent it and what happened a moment before.

Silence also carries information. A SYN that is sent again after 1 second, 2 seconds, 4 seconds and so on, with no reply at all, is a client retrying with growing delays. The packet is being dropped before it can be answered: a firewall quietly discarding it, a routing problem or an unreachable host. Compare the two cases carefully. A refusal returns a RST at once and tells you the path works. Silence tells you nothing came back and sends you to look for a drop on the path.

### In practice

Useful display filters for these cases:

```text
tcp.analysis.retransmission
tcp.analysis.fast_retransmission
tcp.analysis.zero_window
tcp.flags.reset == 1
tcp.flags.syn == 1 && tcp.flags.ack == 0
```

The first three find the Wireshark-detected conditions, the fourth finds every reset, and the last lists every connection attempt (a SYN without ACK) so you can see which ones got no answer. A connection to port 8443 shows SYN sent, then a RST from the server's address one millisecond later. That is a refusal: the host is reachable but nothing is listening, so check the service. If the same SYN were sent three times, 1 second, 2 seconds and 4 seconds apart, with no reply at all, suspect a firewall silently dropping it.

### Common mistakes

- Treating every retransmission as a problem. Compare with the share of all packets.
- Not checking where the capture was taken before blaming the network for "missing" packets.
- Ignoring RST packets because the page eventually loaded.
- Fixing the network for a zero window caused by a slow application.

### Key ideas

- A retransmission is a resend after no acknowledgement arrived. A few are normal, and the share of the conversation matters.
- Three duplicate ACKs trigger a fast retransmit without waiting for the timer.
- Out-of-order packets are often harmless, and "previous segment not captured" usually means the capture missed it.
- A zero window means the receiver is the bottleneck, not the network.
- A RST straight after a SYN means refusal, a repeated SYN with no reply means a silent drop, and a mid-session RST needs the sender and the preceding events checked.

### Key terms

- **Retransmission**: sending data again after it was not acknowledged.
- **Duplicate ACK**: a repeated acknowledgement that signals a gap in received data.
- **Zero window**: a receiver telling the sender to stop because its buffer is full.
- **Expert Information**: Wireshark's list of unusual or problem packets.

## Lesson 5: Analyze DNS and HTTP in captures

A web page does not load in one step. Before the browser can send a request, it has to find the server's address with DNS, open a TCP connection and, for HTTPS, complete a TLS handshake. Each step has its own timing and its own ways of failing, and from the user's chair they all look like "the website is slow". This lesson teaches how to read DNS and HTTP in a capture, what the response codes mean and how to find which step is responsible. You will be able to break a slow page load into its stages and read the delay of each.

### The order of events for one web request

Follow a single page load, because the order is the diagnostic tool. First the client asks DNS for the server's address. With the answer in hand, it opens a TCP connection with the handshake from lesson 3. For HTTPS, client and server then complete a TLS handshake to agree on encryption. Only then does the client send its HTTP request, and the server sends its response.

In a capture these are visible in this order, with a time on each. A problem at one step delays everything after it, so you read from the top and stop at the first step that is slow or failing. Looking at HTTP when the delay was in DNS is the classic wasted afternoon.

### Reading DNS

DNS queries and replies normally use UDP port 53. TCP is used for large replies and zone transfers. A reply is matched to its query by a **transaction ID**, a number that both packets carry. Wireshark shows each query and the matching reply, and can compute the time between them as `dns.time`.

The reply carries a **response code**, abbreviated RCODE, which gives the result. The ones you meet most are 0, NOERROR, meaning the lookup worked; 2, SERVFAIL, meaning the server could not answer, often because its own upstream lookup failed; and 3, NXDOMAIN, meaning the name does not exist. Each points in a different direction:

| What you see | What it usually means |
| --- | --- |
| Query with no reply | The DNS server is unreachable or not answering |
| Reply many milliseconds or seconds later | A slow or overloaded resolver, or a first server that timed out |
| SERVFAIL | The resolver has a problem finding the answer |
| NXDOMAIN, repeated | A misspelt name or a wrong search domain on the client |

The last row needs care. A client with a search domain tries `intranet` as `intranet.example.com`, and you may see NXDOMAIN for the tries that do not exist before the one that does. That is normal behaviour, not an error.

Two details prevent false alarms. First, DNS answers are cached: a client that already knows a name does not ask again until the record's time to live, or TTL, runs out, so a capture that shows no DNS query for a site does not mean DNS is unused. It may only mean the answer was already known. Second, encrypted DNS, such as DNS over HTTPS or DNS over TLS, sends lookups inside an encrypted connection to a resolver instead of in clear text on port 53. A capture of such a client shows no readable DNS at all, so absence of port 53 does not prove that lookups are not happening.

### Reading HTTP

An HTTP request has a **method** such as GET to fetch or POST to send data, a path and headers. The response starts with a **status code** that tells you the outcome. The families are easy to remember: 2xx means success (200), 3xx means redirect (301 and 302, which send the client to another address), 4xx means the client did something wrong (403 forbidden, 404 not found) and 5xx means the server failed (500 server error, 503 unavailable).

Wireshark measures the time between a request and its response as `http.time`. A request answered with a 503 after four seconds, repeatedly, is a server that is overloaded or has no healthy back end, and no amount of network work will help. A flood of 301 or 302 responses shows redirect loops that add a round trip each.

### What you can and cannot see in HTTPS

Almost all web traffic is HTTPS, and TLS encrypts the HTTP inside. You cannot read the request or the response from a capture alone. What stays visible is the TLS handshake: the version offered, the server name the client asks for (the **SNI**, Server Name Indication, sent in clear text in most connections), the timing, and any **alert** that ended the connection, such as a certificate problem. A handshake that stops with an alert, or never completes, tells you the problem is in TLS, such as an expired certificate or a protocol mismatch, rather than in the application.

Reading the content needs the session keys, which a browser can log on request. Only do this for systems you own and are allowed to inspect.

### In practice

Find slow DNS replies and failed web requests in one capture:

```text
dns.time > 0.5
dns.flags.rcode == 3
http.response.code >= 400
http.time > 2
```

Each line is a display filter you try on its own: replies slower than half a second, replies saying the name does not exist, web responses that signalled an error, and web responses that took over two seconds. If a page is slow and `dns.time` is 3 seconds for the first query and 5 ms for the next, the first resolver was unreachable and the client fell back to the second after a timeout. The fix is on the DNS side, such as removing the dead server from DHCP options, and no web or network change would help.

### Common mistakes

- Looking at HTTP when the delay is in DNS.
- Expecting to read HTTPS content without keys.
- Treating NXDOMAIN as a server fault when the name really does not exist.
- Ignoring the order of events and starting at the wrong step.

### Key ideas

- A web request is DNS, TCP handshake, TLS handshake, request, response, and the first slow or failing step is the one to investigate.
- A DNS reply matches its query by transaction ID, and the response code says whether it succeeded (NOERROR), failed (SERVFAIL) or the name does not exist (NXDOMAIN).
- A query without a reply or a very slow reply points at the DNS server, and a first-server timeout followed by a fast second answer points at a dead resolver.
- HTTP status codes sort outcomes: 2xx success, 3xx redirect, 4xx client error, 5xx server error.
- HTTPS hides the request and response but leaves the handshake, timing, server name and alerts visible.

### Key terms

- **Response code (RCODE)**: the DNS field that reports success or the type of failure.
- **NXDOMAIN**: a DNS answer saying the name does not exist.
- **HTTP status code**: the number in a web response that tells the result.
- **SNI**: Server Name Indication, the host name a TLS client asks for in the handshake.

## Lesson 6: Where to capture traffic

Lesson 1 showed how to take a capture. This lesson is about choosing where. One capture shows one point on the path. Two captures, taken at the same time at two points, show where a packet was delayed, changed or lost. That difference is what turns "the network is slow" or "the server is slow" from an argument into a proven fact, which is exactly what the project for this module asks you to do. By the end you should be able to plan a pair of captures, match packets between them and explain what an unlucky capture point can fake.

### A capture is a view from one point

If a request leaves the client but never appears at the server, the loss happened somewhere between the two. A capture at only one end cannot tell you which side is at fault. The client's capture says "I sent it", and the server's capture says "I never got it", and only by laying them side by side do you see that neither host is lying and the network is the place to look.

So capture at both ends, started at the same time. Then compare each packet's presence and timing. A packet seen at the client but not at the server was lost or blocked in between. A packet seen at both ends with a long gap between the two timestamps was delayed in between. A packet seen at both ends promptly, followed by a long wait for the reply, was delayed inside the server.

### Narrowing the fault with more capture points

If the two ends disagree and you still do not know which device is at fault, add a capture in the middle: on a firewall, a router interface or a mirror port at a distribution switch. Check whether the packet appears there. If it does, the problem lies between the middle and the server. If it does not, it lies between the client and the middle. Each new capture point halves the part of the path you still suspect. This is **bisecting**, the same strategy as searching a sorted list by repeatedly splitting it in half.

Do this as soon as the two end captures disagree. Collecting several points quickly is more useful than analysing one at length.

### Devices that change the packets

Some devices rewrite what passes through them, and that affects how you compare captures. NAT rewrites addresses and ports, so the client's capture shows the server's real address on one side of the device and the NAT'd address on the other. A load balancer may end the client's connection and open a new one to the server, so the two captures contain different TCP connections. A VPN encrypts and re-wraps packets, so the outer addresses are the tunnel's and not the original hosts'.

On each side of such a device the same traffic looks different. Do not match packets by address. Match them by things the device does not change: the payload size, the TCP sequence numbers when the connection passes through unchanged, and the timing. If the device terminates the connection, compare the two halves as separate conversations, and measure how long the device itself holds each request.

### Making the two captures comparable

To compare timestamps you need clocks that agree. If the two machines differ by a second, a packet will appear to arrive before it was sent. Synchronise both with **NTP**, the Network Time Protocol, before the capture, and in Wireshark use the absolute timestamps rather than the relative ones, which start from each file's first packet and so have different zero points.

Be wary of what the capture point itself can fake. As lesson 1 explained, an oversubscribed SPAN session can drop mirrored frames, which looks like loss that never happened. On a host, **segmentation offload** lets the operating system hand the network card a segment larger than the link allows and have the card split it afterwards, so a capture taken before the split can show a frame larger than the MTU, the largest frame the link carries. That is not an MTU fault. When a capture shows something impossible, suspect the capture point first.

The practical question is usually which two points to choose first. Pick the two ends of the conversation that is slow, because they bracket everything between them. If you cannot log in to the server or the client, as often happens with a managed system, mirror the switch port it is plugged into and capture there instead. That view is almost as good as a capture on the host, and it avoids host effects such as offload. Keep the first pair of captures short, a minute or two around a reproduced fault, so that you can open the files quickly and decide where to add the next point.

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

### Key ideas

- A capture is a view from one point, so a single capture cannot tell which side of the path is at fault.
- Capturing at both ends at once shows whether a packet was lost, delayed in transit or delayed inside the server.
- Adding a middle capture point halves the suspect part of the path each time.
- Devices that rewrite addresses or end connections need packets matched by size, sequence numbers and timing.
- Clocks must be synchronised, and mirror-port gaps and offload effects can fake faults that are not on the network.

### Key terms

- **Capture point**: the place on the path where a capture is taken.
- **Bisecting**: splitting the suspect part of a path in half with each new capture point.
- **Segmentation offload**: a network card feature that splits large segments into frames, so a host capture can show frames larger than the MTU.
- **NTP**: Network Time Protocol, which keeps clocks in agreement so timestamps from different devices can be compared.
