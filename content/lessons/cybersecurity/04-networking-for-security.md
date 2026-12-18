# Module 4: Networking for Security

Almost every attack, and almost every defence, crosses a network. If you can read what a connection is doing, you can tell normal traffic from a compromised machine calling home. This module covers the TCP/IP model from a defender's view, addresses, ports and common services, DNS, HTTP and TLS, and how to read a connection log and a packet capture. Run capture tools and scans only on networks you own or are authorised to monitor, and preferably in your lab. Example addresses come from the ranges reserved for documentation (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) and private ranges, so none of them point at a real system.

## Lesson 1: The TCP/IP model through a defender's eyes

Networks are built in layers. Each layer does one job and hands its data to the next, and each layer leaves different evidence for a defender to read.

### Key ideas
- The **TCP/IP model** has four layers: **link** (Ethernet and Wi-Fi, local delivery by MAC address), **internet** (IP, delivery between networks by IP address), **transport** (TCP and UDP, delivery to the right program by port) and **application** (HTTP, DNS, SSH and the other protocols programs speak).
- Data is **encapsulated** as it goes down: the application data gets a transport header, then an IP header, then a link header. The receiver strips them in reverse order.
- Each layer is a place to look. Switch logs show MAC addresses, firewall logs show IP addresses and ports, proxy and web server logs show application requests.
- A **firewall** allows or blocks traffic by rules over addresses, ports and protocols. A **next-generation firewall** also inspects the application layer. An **intrusion detection system (IDS)** alerts on suspicious traffic and an **intrusion prevention system (IPS)** can also block it.
- Attacks target specific layers: ARP spoofing the link layer, IP spoofing and scanning the internet layer, SYN floods the transport layer, and SQL injection or phishing sites the application layer. Knowing the layer tells you which log can show it.
- Encryption such as TLS hides the application layer from anyone watching the wire. Defenders then rely on the metadata that stays visible: addresses, ports, timing and sizes.

### In practice
- Look at your own machine's layers. On Windows:

```powershell
ipconfig /all
arp -a
```

- On Linux:

```bash
ip addr
ip neigh
```

- The first command shows addresses (internet layer) and MAC addresses (link layer). The second shows which neighbours your machine has recently talked to on the local network.

### Common mistakes
- Treating "the network" as one thing. Always ask which layer the evidence comes from.
- Assuming encrypted traffic cannot be investigated. You lose the content, not the metadata.
- Relying on a perimeter firewall alone. Once an attacker is inside, traffic between internal machines may never cross it.

### Key terms
- **Encapsulation**: wrapping data in the header of each layer on the way down.
- **Firewall**: a device or program that allows or blocks traffic by rule.
- **IDS / IPS**: systems that detect, or detect and block, suspicious traffic.
- **Metadata**: data about the traffic, such as addresses, ports, times and sizes, rather than its content.

## Lesson 2: IP addresses, ports and common services

An IP address says which machine. A port says which program on that machine. Together with the protocol they identify a conversation, and a defender reads them in almost every log.

### Key ideas
- **IPv4** addresses are 32 bits, written as four numbers such as 192.0.2.10. **IPv6** addresses are 128 bits, written in hexadecimal. Networks use both, so logs may contain either.
- **Private addresses** (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) are used inside organisations and are not routed on the internet. A private address in a log is an internal machine. A public address is outside your control and deserves a question: who owns it, and should this machine talk to it?
- A **port** is a number from 0 to 65535. A **socket** is an address plus a port. A connection is identified by the protocol and both sockets: source address and port, destination address and port.
- IANA divides ports into **well-known** (0 to 1023), **registered** (1024 to 49151) and **dynamic or ephemeral** (49152 to 65535). A client usually picks a random ephemeral source port and connects to a fixed service port on the server. Linux defaults to a slightly different ephemeral range, 32768 to 60999.
- Learn the common service ports, because they tell you what a connection is for:

| Port | Protocol | Service |
|---|---|---|
| 22 | TCP | SSH, secure remote shell |
| 23 | TCP | Telnet, unencrypted remote shell |
| 25 | TCP | SMTP, mail between servers |
| 53 | UDP and TCP | DNS |
| 80 | TCP | HTTP |
| 123 | UDP | NTP, time |
| 389 / 636 | TCP | LDAP / LDAP over TLS |
| 443 | TCP | HTTPS |
| 445 | TCP | SMB, Windows file sharing |
| 3389 | TCP | RDP, Windows remote desktop |

- A port number is only a convention. Software can run any service on any port, and malware often uses port 443 or 53 because firewalls usually allow them. So a port is a clue, not proof.
- Services that should not face the internet, such as SMB (445) and RDP (3389), are common targets when exposed. Finding them open to the internet is a finding to report.

### In practice
- List the connections on a Windows machine and map one to a program:

```powershell
Get-NetTCPConnection -State Established |
    Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess
Get-Process -Id 1234
```

- On Linux (run with sudo to see process names for all users):

```bash
ss -tunap
```

- Replace 1234 with a real process ID from the first command. This answers the key question of an investigation: which program owns this connection?

### Common mistakes
- Trusting the port number. Port 443 does not guarantee HTTPS, and port 80 does not guarantee HTTP.
- Ignoring the direction. An unexpected inbound connection and an unexpected outbound connection mean different things.
- Treating every unfamiliar public address as malicious. Cloud and content networks host a lot of legitimate services, so check ownership and context first.

### Key terms
- **Port**: a number that identifies a service or connection endpoint on a host.
- **Socket**: an IP address and a port together.
- **Ephemeral port**: a temporary port a client picks for the source side of a connection.
- **Private address**: an address used inside a network that is not routed on the internet.

## Lesson 3: DNS and what its logs reveal

The Domain Name System (DNS) turns names such as example.com into IP addresses. Almost every connection starts with a DNS lookup, so DNS logs show what machines tried to reach, even when the connection itself was blocked.

In the diagram, laptop A makes one ordinary lookup, while laptop B asks for the same odd-looking name at regular intervals. A steady rhythm like that, called beaconing, is a pattern defenders look for in a resolver log.

{{visual:dns-log-beacon}}

### Key ideas
- A machine asks its configured **resolver**, which asks other servers if it does not already know the answer, and caches the result for the record's **TTL** (time to live).
- Common **record types**: **A** (name to IPv4 address), **AAAA** (name to IPv6 address), **CNAME** (alias to another name), **MX** (mail servers), **NS** (the servers responsible for a zone), **TXT** (free text, used for email authentication and other checks) and **PTR** (address back to name, used for reverse lookups).
- DNS normally uses UDP port 53, and TCP port 53 for large answers and zone transfers.
- DNS is a rich source of detection. Useful signs include a machine querying a domain that was registered very recently, a burst of lookups that fail with **NXDOMAIN** (name does not exist), and a lookup for a known-bad domain from a threat intelligence feed.
- **DNS tunnelling** hides data inside DNS queries and answers. Signs are very long or random-looking subdomain names, a very high volume of queries to one domain, and unusually many TXT queries.
- Some malware generates many random domain names and tries them in turn, called a **domain generation algorithm (DGA)**. It shows up as many failed lookups for odd-looking names.
- Attackers can also corrupt DNS answers (**DNS spoofing or cache poisoning**). **DNSSEC** signs records so a resolver can check they are genuine.
- **DNS over HTTPS (DoH)** and **DNS over TLS** encrypt lookups. They protect privacy, but they can also bypass the organisation's own DNS logging if software uses an outside resolver, so many organisations control which resolver devices may use.

### In practice
- Look up a name and its record types:

```bash
dig example.com A
dig example.com MX
dig -x 192.0.2.10
```

- The Windows equivalent is `nslookup -type=MX example.com`. See what a Windows machine has recently resolved:

```powershell
Get-DnsClientCache | Select-Object Entry, Type, Data
```

- A DNS log line usually has the time, the client address, the name asked and the result. Practise reading each part.

### Common mistakes
- Looking only at connections and forgetting the DNS lookup that came first. The lookup often names the destination in plain words.
- Treating every NXDOMAIN as an attack. Typos and old configuration cause them. Look for patterns and volume.
- Assuming a name proves identity. Anyone can register a name that looks like a trusted one.

### Key terms
- **Resolver**: a server that looks up DNS answers on behalf of clients.
- **TTL**: how long, in seconds, an answer may be cached.
- **NXDOMAIN**: a DNS answer saying the name does not exist.
- **DNS tunnelling**: hiding other data inside DNS queries and answers.

## Lesson 4: HTTP, HTTPS and TLS basics

Most traffic you will investigate is web traffic, and most of it is encrypted. Knowing what HTTP carries and what TLS protects tells you what you can and cannot see.

### Key ideas
- **HTTP** is a request and response protocol. A request has a **method** (such as GET to fetch or POST to send data), a path, headers and sometimes a body. A response has a **status code** and content.
- Status codes are grouped: **2xx** success, **3xx** redirect, **4xx** client error (for example 403 forbidden, 404 not found) and **5xx** server error. Many 401 or 403 responses in a short time can indicate password guessing or probing.
- Plain HTTP is not encrypted. Anyone on the path can read or change it, including passwords sent in a form.
- **HTTPS** is HTTP inside **TLS** (Transport Layer Security). TLS gives three things: **confidentiality** (encryption), **integrity** (tampering is detected) and **authentication** of the server through its certificate.
- A **certificate** binds a name to a public key and is signed by a **certificate authority (CA)** the client trusts. The client checks that the name matches, the date is valid and the signature chain leads to a trusted CA. Self-signed, expired or mismatched certificates trigger warnings that users should not click through.
- **TLS 1.3** is the current version. TLS 1.0 and 1.1 are deprecated and should be disabled, and older SSL versions are broken.
- The first TLS message from the client normally includes the **server name indication (SNI)**, the hostname it wants, in plain text. So a defender watching the network can often see which site was requested even when the content is hidden.
- **HSTS** is a header that tells browsers to use HTTPS only for that site.
- Some organisations use a **TLS inspection** proxy to decrypt and inspect web traffic. This works only on managed devices that trust the organisation's CA, and it has legal and privacy implications that need a clear policy.
- Attackers use HTTPS too, because it hides their content. That is why one encrypted connection is not evidence of anything on its own. Context, destination and behaviour matter.

### In practice
- Look at the response headers and status code of a site:

```bash
curl -I https://example.com
```

- Inspect a server's certificate and the TLS version it negotiates:

```bash
openssl s_client -connect example.com:443 -servername example.com
```

- Look for the certificate's subject, issuer and validity dates in the output. Test only servers you own or may test, and note that a single connection like this is ordinary, harmless traffic.

### Common mistakes
- Thinking the padlock means a site is safe. It means the connection is encrypted to that name. A phishing site can have a valid certificate.
- Ignoring certificate errors in the lab and then training yourself to click through them at work.
- Forgetting that internal services need valid certificates too.

### Key terms
- **TLS**: the protocol that encrypts and authenticates connections such as HTTPS.
- **Certificate**: a signed record binding a name to a public key.
- **Certificate authority (CA)**: an organisation trusted to sign certificates.
- **SNI**: the hostname a client asks for, sent at the start of a TLS connection.

## Lesson 5: Reading a packet capture and a connection log

Now you put the pieces together. Two sources answer most network questions: a connection log (who talked to whom) and a packet capture (what was actually sent).

### Key ideas
- A **firewall or flow log** has one line per connection: time, action (allow or deny), source address and port, destination address and port, protocol, and bytes sent and received. It is small, easy to search and good for finding patterns.
- A **packet capture (pcap)** records the packets themselves. It is much larger, so it is used for focused questions once the log has told you where to look. Capturing can expose sensitive data, so do it only with authorisation and store it carefully.
- **Wireshark** is the standard graphical tool, `tshark` is its command-line version and `tcpdump` is a lightweight capture tool on Linux. Capturing normally needs administrator rights.
- In Wireshark, a **capture filter** limits what is recorded and a **display filter** limits what is shown. Examples of display filters: `ip.addr == 192.0.2.10`, `dns`, `tcp.port == 443` and `tcp.flags.syn == 1 && tcp.flags.ack == 0` (new connection attempts).
- A method that works: pick one **suspicious connection**, note its destination, port, volume and timing, then ask the same questions each time. Who is the internal host and what runs on it? What did it look up in DNS just before? Who owns the destination? Is this normal for this host? Is it a one-off or repeated?
- **Beaconing** is a connection repeated at regular intervals, for example every 60 seconds, as malware checks in with its controller. Regular timing, similar sizes and a rarely seen destination together are a strong pattern, but legitimate software such as update checkers also beacons.
- A large amount of data sent out to one destination, compared with what comes back, may indicate **data exfiltration**, but backups and uploads look the same, so confirm the cause.
- Record what you saw, what you concluded and what you are unsure about. Escalate when you see signs of compromise, or when you cannot explain the traffic and the host holds sensitive data.

### In practice
- Suppose a firewall log line reads:

```text
2026-12-15 09:14:02 ALLOW TCP 10.0.4.23:51544 -> 203.0.113.45:443 bytes_out=5120 bytes_in=1480
```

- Reading it: internal host 10.0.4.23 opened an allowed TCP connection from ephemeral port 51544 to 203.0.113.45 on port 443, so probably HTTPS. It sent 5 KB and received 1.5 KB.
- Next steps: find the process on 10.0.4.23 that owns the connection, check DNS logs for the name that resolved to 203.0.113.45, check whether the same destination appears at regular intervals, and look up who owns the address.
- To capture DNS traffic from your own lab machine:

```bash
sudo tcpdump -i eth0 -nn -w dns.pcap port 53
```

- Open `dns.pcap` in Wireshark and apply the `dns` filter. Replace `eth0` with your own interface name.

### Common mistakes
- Jumping to a conclusion from one line. Gather the host, the DNS lookup, the process and the history first.
- Capturing everything, forever. Use focused filters and keep captures only as long as needed.
- Leaving the analysis unwritten. A clear note lets the next analyst continue your work.

### Key terms
- **Flow log**: a record of connections, with addresses, ports and byte counts but no content.
- **Packet capture (pcap)**: a recording of the packets on a network.
- **Beaconing**: repeated, regularly timed connections to the same destination.
- **Exfiltration**: unauthorised transfer of data out of a network.
