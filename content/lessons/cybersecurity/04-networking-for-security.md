# Module 4: Networking for Security

Almost every attack, and almost every defence, crosses a network. If you can read what a connection is doing, you can tell normal traffic from a compromised machine calling home. This module covers the TCP/IP model from a defender's view, addresses, ports and common services, DNS, HTTP and TLS, and how to read a connection log and a packet capture. Run capture tools and scans only on networks you own or are authorised to monitor, and preferably in your lab. Example addresses come from the ranges reserved for documentation (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) and private ranges, so none of them point at a real system.

## Lesson 1: The TCP/IP model through a defender's eyes

When a laptop in an office loads a web page, dozens of separate jobs happen in a fixed order: the data is split up, labelled with where it should go, passed to the nearest device, carried across the building and then across the internet. Networks are built in layers so that each job is handled by one part of the system, and each layer leaves its own evidence behind. For a defender, knowing the layers is what lets you ask "which log would show this?" By the end of this lesson you will be able to name the four layers, say what each one adds to a message, and match a type of evidence to the layer it comes from.

### The four layers and what each one does

The **TCP/IP model** has four layers. The bottom one is the **link** layer, which delivers data between devices on the same local network, such as over Ethernet cable or Wi-Fi, using hardware addresses called **MAC addresses**. A MAC address is a number built into a network card, such as `3c:22:fb:10:aa:01`, and it only matters inside the local network. Above it sits the **internet** layer, where the **Internet Protocol (IP)** delivers data between networks using IP addresses. Your office network and a web server on the other side of the world are different networks, and routers use IP addresses to pass your data from one to the next.

Above that is the **transport** layer, which delivers data to the right program on the destination computer. Two protocols do this: **TCP**, which sets up a connection and makes sure everything arrives in order, and **UDP**, which just sends messages with no setup and no guarantee. Programs are told apart by **port** numbers. The top layer is the **application** layer, which holds the protocols that programs actually speak, such as HTTP for web pages, DNS for looking up names and SSH for remote administration.

Follow one example through. Priya, a payroll clerk at a firm called Brightwell, opens `https://intranet.example.com` on her laptop at 10.0.4.23. The browser (application layer) creates a request. The transport layer adds a header naming the destination port, 443, and a random source port. The internet layer adds a header with her address and the server's address. The link layer adds a header with the MAC address of the next device, usually the office router, and the bits go onto the wire.

### Encapsulation: wrapping and unwrapping

This wrapping step has a name: **encapsulation**. As data moves down the layers, each layer puts its own header, like an envelope, around what it received. The finished package is a **frame** on the wire, containing an IP packet, which contains a TCP segment, which contains the application data. The receiving computer opens the envelopes in reverse order: the link layer checks the frame is for it and strips its header, the internet layer checks the IP address, the transport layer hands the data to the program listening on that port.

### Where the evidence is

Because each layer adds its own header, each layer also leaves its own trail. A switch, the device that connects computers on the same local network, can log MAC addresses and which of its ports they appeared on. A firewall log shows IP addresses, ports and the protocol of each connection. A web proxy or web server log shows application-layer detail, such as the page requested and the status code returned. When someone reports "the network is acting strangely", the first question is which layer the evidence belongs to, because that decides which log you open.

Attacks also target specific layers, which tells you what to look for. **ARP spoofing**, where an attacker tricks computers on a local network into sending traffic through the wrong device, attacks the link layer. **Scanning**, where someone probes a range of IP addresses for open ports, and **IP spoofing**, forging the source address of packets, target the internet and transport layers. A **SYN flood**, which overwhelms a server with half-opened TCP connections, attacks the transport layer. Phishing sites and SQL injection, where an attacker slips database commands into a web form, work at the application layer. Knowing the layer tells you which log can show the attack and which control can stop it.

### What firewalls and detection systems watch

A **firewall** allows or blocks traffic by rules over addresses, ports and protocols, for example "allow TCP from the office to port 443 on any address, block everything else inbound". A **next-generation firewall** also inspects the application layer, so it can tell that traffic on port 443 is a particular kind of application. An **intrusion detection system (IDS)** watches traffic and raises an alert when it matches a suspicious pattern, and an **intrusion prevention system (IPS)** sits in the path and can also block it. All three work best together with the log sources above: a firewall tells you that a connection happened, and the IDS tells you why someone thought it was suspicious.

### Encryption changes what you can see

Most web traffic is now encrypted with **TLS**, which you will study in lesson 4. Encryption hides the application layer from anyone watching the wire: the page and the password inside the request are unreadable. The headers of the lower layers stay visible, because routers need them to deliver the data. That leaves a defender with **metadata**, which means data about the traffic instead of its content: who talked to whom, on which port, when, for how long, and how many bytes moved in each direction. Metadata is often enough. A laptop that sends 5 megabytes every minute to a destination nobody recognises is worth investigating even if you cannot read a word of it.

### In practice

Look at your own computer's layers. On Windows, run these in PowerShell:

```powershell
ipconfig /all
arp -a
```

On Linux:

```bash
ip addr
ip neigh
```

`ipconfig /all` and `ip addr` list each network adapter with its IP address (internet layer) and MAC address (link layer). `arp -a` on Windows and `ip neigh` on Linux show the **neighbour table**: the local devices your computer has recently talked to, and the MAC address it learned for each IP address. A neighbour table in which two different IP addresses suddenly share the same MAC address is one sign that ARP spoofing may be going on, although it can also be a harmless router that answers for several addresses. Compare against what you expect before you decide.

### Common mistakes

- Treating "the network" as one thing. Always ask which layer the evidence comes from.
- Assuming encrypted traffic cannot be investigated. You lose the content, not the metadata.
- Relying on a perimeter firewall alone. Once an attacker is inside, traffic between internal machines may never cross it.

### Key ideas

- The TCP/IP model has four layers: link, internet, transport and application, and each does one job.
- Data is encapsulated on the way down, and each layer adds its own header.
- Each layer leaves its own evidence: switch logs show MAC addresses, firewall logs show addresses and ports, proxy logs show requests.
- Firewalls block by rule, an IDS alerts and an IPS can also block.
- Encryption hides content, but addresses, ports, timing and sizes stay visible.

### Key terms

- **Encapsulation**: wrapping data in the header of each layer on the way down.
- **MAC address**: the hardware address of a network card, used on the local network.
- **Firewall**: a device or program that allows or blocks traffic by rule.
- **IDS / IPS**: systems that detect, or detect and block, suspicious traffic.
- **Metadata**: data about the traffic, such as addresses, ports, times and sizes, rather than its content.

## Lesson 2: IP addresses, ports and common services

When you read a firewall log or investigate an alert, almost every line contains the same ingredients: two IP addresses, two port numbers and a protocol. Together they answer who talked to whom and about what. This lesson teaches you to read those ingredients quickly, to know which addresses are inside your organisation and which are not, and to recognise the services behind the common port numbers. By the end you will be able to take a line from a log and say which machine, which program and which service it describes.

### An address says which machine

An **IP address** identifies a device on a network. The older **IPv4** form is 32 bits, written as four numbers from 0 to 255 separated by dots, such as `192.0.2.10`. The newer **IPv6** form is 128 bits, written in hexadecimal groups separated by colons, such as `2001:db8::10`. Networks run both at once, so your logs may contain either, and you should not ignore a line just because the address looks unfamiliar.

Some IPv4 ranges are **private addresses**, reserved for use inside organisations and never routed on the public internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. The slash number, called the prefix length, says how many leading bits are fixed, so `10.0.0.0/8` covers every address that starts with 10. A private address in a log tells you the machine is inside someone's network, probably yours. A **public address** belongs to someone on the internet, and it deserves a question every time: who owns it, and should this machine be talking to it? Several machines can share one public address when a router rewrites their private addresses, a technique called network address translation (NAT), which is why a log from the internet side may not tell you which inside machine made a connection.

### A port says which program

An address alone gets data to the right computer, but a computer runs many programs at once, so the transport layer adds a **port**: a number from 0 to 65535 that identifies the program on the machine that should receive the data. An address and a port together make a **socket**, for example `203.0.113.45:443`. A single connection is identified by the protocol plus both sockets: the source address and port, and the destination address and port.

A server listens on a fixed, well-known port so that clients know where to find it. A client picks a temporary **ephemeral port** as its own source port, usually a random high number such as 51544, and connects to the server's fixed port. So in a log line, the side with the high random port is normally the client and the side with a familiar port is normally the service. IANA, the organisation that coordinates port numbers, divides them into **well-known** ports (0 to 1023), **registered** ports (1024 to 49151) and **dynamic or ephemeral** ports (49152 to 65535). Different systems pick ephemeral ports from slightly different ranges: Linux by default uses 32768 to 60999.

### The ports worth memorising

Learn the common service ports, because they tell you what a connection is for before you open anything else:

| Port | Protocol | Service |
| --- | --- | --- |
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

The table also shows what to worry about. Telnet on port 23 sends everything, including passwords, unencrypted, so seeing it in use is a finding in itself. SMB (445) and RDP (3389) are meant for inside the network, and when they are reachable from the internet they become some of the most commonly attacked doors, so an exposed one is something to report straight away.

### A port is a clue, not proof

Port numbers are conventions, not rules. Software can run any service on any port, and an attacker's program can use port 443 or 53 precisely because firewalls nearly always let those through. A connection to port 443 that does not behave like HTTPS, for instance one that sends the same small packet at regular intervals, deserves a closer look. In the other direction, a service may run on a non-standard port for a harmless reason, such as a second web server on 8080. Use the port as your first guess, and confirm it from the process that owns the connection and from the content or behaviour.

Direction matters too. An **inbound** connection starts outside and comes in, and an **outbound** connection starts inside and goes out. An unexpected inbound connection to a server may mean someone is probing it, while an unexpected outbound connection from a workstation may mean the workstation is already compromised and reaching out. The two call for different responses.

### Reading a line from a log

Take this line from a firewall log:

```text
10.0.4.23:51544 -> 203.0.113.45:443 TCP
```

The source is a private address, so an internal machine. The high source port 51544 is ephemeral, so that machine is the client. The destination is a public address on port 443, so this is probably an HTTPS connection from the inside to the internet. That much you can say from the line alone. What you cannot yet say is whether it is normal. For that you need to know which program made the connection, what name the address belongs to, and whether this machine usually talks to it.

### In practice

List the connections on a Windows machine and map one to a program:

```powershell
Get-NetTCPConnection -State Established |
    Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess
Get-Process -Id 1234
```

The first command lists established TCP connections with the ID of the process that owns each. The second looks up one process by that ID; replace 1234 with a real value from the first output. On Linux, run this with `sudo` so you can see the process names for all users:

```bash
ss -tunap
```

`ss` shows sockets; `-t` and `-u` select TCP and UDP, `-n` shows numbers instead of names, `-a` includes listening sockets and `-p` shows the owning process. This answers the central question of an investigation: which program owns this connection?

### Common mistakes

- Trusting the port number. Port 443 does not guarantee HTTPS, and port 80 does not guarantee HTTP.
- Ignoring the direction. An unexpected inbound connection and an unexpected outbound connection mean different things.
- Treating every unfamiliar public address as malicious. Cloud and content networks host a lot of legitimate services, so check ownership and context first.

### Key ideas

- An IP address identifies the machine and a port identifies the program on it.
- Private addresses are internal; public addresses belong to someone else and deserve a question.
- A connection is the protocol plus the source and destination socket, and the client side normally uses a random high port.
- Learn the common ports, but remember a port is a clue, not proof.
- Exposed SMB or RDP, and any Telnet, are findings to report.

### Key terms

- **Port**: a number that identifies a service or connection endpoint on a host.
- **Socket**: an IP address and a port together.
- **Ephemeral port**: a temporary port a client picks for the source side of a connection.
- **Private address**: an address used inside a network that is not routed on the internet.
- **NAT**: network address translation, where a router rewrites addresses so many machines share one public address.

## Lesson 3: DNS and what its logs reveal

People type names such as `example.com`, but networks deliver data to IP addresses. The **Domain Name System (DNS)** is the service that converts one into the other. Think of it as the internet's phone book: you look up a name and get a number. Almost every connection starts with a DNS lookup, so the DNS log is a record of what your machines tried to reach, including connections that a firewall blocked afterwards. By the end of this lesson you will understand how a lookup works, know the record types, and recognise the patterns in DNS logs that point to malware.

### How a lookup works

When Priya's laptop needs the address for `intranet.example.com`, it asks its configured **resolver**, a DNS server usually run by the organisation or by the internet provider. If the resolver has the answer saved from a recent lookup, it replies at once. Otherwise it asks other DNS servers, starting from the top of the naming system and working down to the server that is responsible for `example.com`, and then returns the answer to the laptop. The resolver remembers the answer for a period called the **TTL** (time to live), set in seconds by the owner of the record, so that the next request is faster.

The laptop only talks to its resolver, so the resolver's log is the best place to see what every machine in the organisation looked up. That is why defenders collect it.

### Record types

A DNS answer is a **record**, and the type tells you what it holds. An **A** record maps a name to an IPv4 address, and an **AAAA** record maps a name to an IPv6 address. A **CNAME** is an alias that points one name at another name. An **MX** record lists the mail servers for a domain, **NS** records name the servers responsible for a zone (a zone is the part of the DNS namespace one server administers), and **TXT** records hold free text, which is used for email authentication settings and other checks. A **PTR** record works in reverse, mapping an address back to a name, which is what a reverse lookup uses. DNS normally uses UDP port 53, and switches to TCP port 53 for large answers and for zone transfers, which copy a whole zone between servers.

{{visual:dns-log-beacon}}

In the diagram, laptop A makes one ordinary lookup, while laptop B asks for the same odd-looking name at regular intervals. A steady rhythm like that is called **beaconing**, and it is a pattern defenders look for in a resolver log. Malware often contacts its controller at fixed times, and a person browsing the web never produces such a perfect rhythm.

### Signs of trouble in a DNS log

A resolver log line usually shows the time, the client's address, the name asked, the record type and the result. A few patterns are worth knowing.

A burst of failed lookups is one. When a name does not exist, the answer is **NXDOMAIN**. A single typo causes one. A hundred NXDOMAIN answers in a minute for random-looking names suggest malware using a **domain generation algorithm (DGA)**: a program that generates many pseudo-random names, such as `qzkx7fa3.example`, and tries them in turn until it finds the one its owner has registered that day. Another sign is a lookup for a domain that was registered only days ago, because attackers set up throwaway domains and legitimate businesses rarely have a brand-new name reached by many staff at once.

A third is **DNS tunnelling**, which hides other data inside DNS queries and answers. Because DNS is almost always allowed out of a network, an attacker can smuggle data out by encoding it into very long subdomain names, such as `nb2xg5dj.exfil.example`, and receive instructions in the answers. The signs are very long or random-looking subdomain names, a high volume of queries to one domain, and an unusual number of TXT queries. Finally, a lookup for a domain that appears on a threat-intelligence feed, which is a published list of known-bad domains, is a direct match worth investigating.

### How DNS itself is attacked and protected

Attackers can also tamper with DNS. In **DNS spoofing**, also called cache poisoning, they get a resolver to remember a false answer, so users who type a real name arrive at the attacker's server. **DNSSEC** is the defence: it adds digital signatures to DNS records so that a resolver can check the answer is genuine. Newer forms of lookup, **DNS over HTTPS (DoH)** and **DNS over TLS**, encrypt the query on the wire. They protect users' privacy, but if software on a laptop sends lookups straight to an outside resolver, your organisation's DNS log never sees them. Many organisations therefore control which resolvers devices may use, and block outside ones.

### In practice

Look up a name and its record types with `dig` on Linux or macOS:

```bash
dig example.com A
dig example.com MX
dig -x 192.0.2.10
```

The first asks for the IPv4 address, the second for the mail servers, and `-x` performs a reverse lookup of an address. The Windows equivalent is `nslookup -type=MX example.com`. To see what a Windows machine has recently resolved, use its local cache:

```powershell
Get-DnsClientCache | Select-Object Entry, Type, Data
```

This lists names the machine looked up, the record type, and the data returned. When an alert names a destination address, search the DNS log for the name that resolved to it, because the name is often more revealing than the number. Practise reading each part of a log line until you can do it at a glance.

### Common mistakes

- Looking only at connections and forgetting the DNS lookup that came first. The lookup often names the destination in plain words.
- Treating every NXDOMAIN as an attack. Typos and old configuration cause them. Look for patterns and volume.
- Assuming a name proves identity. Anyone can register a name that looks like a trusted one.

### Key ideas

- DNS turns names into addresses, and the resolver's log shows what every client tried to reach.
- Record types tell you what an answer holds: A, AAAA, CNAME, MX, NS, TXT and PTR.
- Beaconing, floods of NXDOMAIN, brand-new domains and very long subdomains are patterns that point to malware or tunnelling.
- DNSSEC defends the answers, while encrypted DNS can hide lookups from your own logs.

### Key terms

- **Resolver**: a server that looks up DNS answers on behalf of clients.
- **TTL**: how long, in seconds, an answer may be cached.
- **NXDOMAIN**: a DNS answer saying the name does not exist.
- **DNS tunnelling**: hiding other data inside DNS queries and answers.
- **DGA**: domain generation algorithm, malware that tries many generated domain names.

## Lesson 4: HTTP, HTTPS and TLS basics

Most of the traffic you will investigate is web traffic, and most of it is now encrypted. To read it as a defender you need to know two things: what the web protocol carries, and what encryption hides and what it leaves in plain sight. This lesson explains how a web request works, what the status codes mean, how TLS protects a connection and how a certificate proves that a server is who it says it is. By the end you will be able to say what you can and cannot see in an encrypted connection.

### How a web request works

**HTTP** is a request and response protocol. A browser sends a **request**, and the server sends back a **response**. The request has a **method** that says what to do, such as `GET` to fetch a page or `POST` to send data, a path such as `/payroll/login`, **headers** that carry extra details like the browser's name, and sometimes a body such as the contents of a form. The response has a **status code**, a three-digit number saying how it went, headers, and the content.

Status codes are grouped by their first digit. **2xx** means success, with `200` meaning OK. **3xx** means redirect, where the browser is told to go somewhere else. **4xx** means the request was at fault: `403` is forbidden, `404` is not found and `401` means authentication is needed. **5xx** means the server failed. A defender reads these in web server logs. A few `404` responses are normal. Hundreds of `401` or `403` responses from one address in a short time can mean someone is guessing passwords or probing for pages, and a run of `404` responses for odd file names suggests a scanner.

### The problem plain HTTP has

Ordinary HTTP is not encrypted. Everything in the request and response travels as readable text, so anyone on the path, such as someone on the same café Wi-Fi, can read it or change it. A password sent through a form over plain HTTP is visible to them in full. The fix is to wrap the conversation in encryption. This matters even for small things: a login cookie, which is the small token a site gives your browser to remember that you signed in, can be copied from an unencrypted request and used by someone else to act as you. That is why browsers now warn about sites that still use plain HTTP, and why internal web applications should use HTTPS too, not only public sites.

### What TLS gives you

**HTTPS** is HTTP carried inside **TLS** (Transport Layer Security). TLS does three things at once. It provides **confidentiality**, because the content is encrypted. It provides **integrity**, because any tampering with the data is detected. And it provides **authentication** of the server, because the server proves its identity with a certificate. These are the same ideas you met in the CIA triad, applied to a connection.

At the start of a connection the client and server perform a **handshake**: they agree on the version and the encryption methods, the server presents its certificate, and they use cryptography to agree on a shared secret key that only the two of them know. After that, all data is encrypted with that key. **TLS 1.3** is the current version. TLS 1.0 and 1.1 are deprecated by the standards body and should be disabled, and the SSL versions before them are broken and must not be used.

### Certificates and trust

A **certificate** is a signed record that links a name, such as `intranet.example.com`, to a public key. It is signed by a **certificate authority (CA)**, an organisation the client already trusts. When the browser receives the certificate it checks three things: the name matches the site being visited, the dates show the certificate is still valid, and the signature chain leads back to a CA the browser trusts. If any check fails, the user sees a warning. Self-signed certificates, expired certificates and mismatched names all cause warnings. Staff should be trained not to click through them, because a warning is exactly what a man-in-the-middle attack, where an attacker sits between the user and the server, would trigger.

The padlock in the browser does not mean a site is trustworthy. It means the connection is encrypted to the name in the address bar. A phishing site can obtain a valid certificate for its own look-alike name, so the padlock proves the privacy of the connection, not the honesty of the owner.

### What a defender can still see

Because TLS hides the content, a defender relies on what stays visible. The first message from the client, which starts the handshake, normally includes the **server name indication (SNI)**, the hostname the client wants, in plain text so that a server hosting many sites knows which certificate to present. That means a defender watching the network can often see which site was requested even though the page is hidden. A newer standard, Encrypted Client Hello (RFC 9849, published in 2026), can hide this too, but it only helps where both the browser and the site support it, so it is not yet used everywhere. Along with the SNI, the addresses, timing and volume remain visible.

A site can also add the **HSTS** header (HTTP Strict Transport Security), which tells browsers to use HTTPS only for that site from then on, protecting against someone downgrading the connection to plain HTTP.

Some organisations use a **TLS inspection** proxy, which decrypts web traffic, inspects it and re-encrypts it. This works only on managed devices that have been set to trust the organisation's own CA, and it raises legal and privacy questions, so it needs a clear written policy. Attackers use HTTPS as well, precisely because it hides their content, so a single encrypted connection is not evidence of anything on its own. Context, destination and behaviour decide.

### In practice

Look at the response headers and status code of a site:

```bash
curl -I https://example.com
```

`curl` is a command-line tool for making web requests, and `-I` asks for only the headers. Inspect a server's certificate and the TLS version it negotiates:

```bash
openssl s_client -connect example.com:443 -servername example.com
```

`openssl s_client` opens a TLS connection and prints the details; `-connect` gives the host and port and `-servername` sets the SNI. Look in the output for the certificate's subject (the name), the issuer (the CA) and the validity dates. Test only servers you own or may test. A single connection like this is ordinary, harmless traffic.

### Common mistakes

- Thinking the padlock means a site is safe. It means the connection is encrypted to that name. A phishing site can have a valid certificate.
- Ignoring certificate errors in the lab and then training yourself to click through them at work.
- Forgetting that internal services need valid certificates too.

### Key ideas

- HTTP is request and response, with methods, headers and status codes in groups of 2xx, 3xx, 4xx and 5xx.
- Plain HTTP can be read or changed by anyone on the path.
- TLS gives confidentiality, integrity and server authentication, and TLS 1.3 is current.
- A certificate links a name to a key, and the client checks the name, dates and signature chain.
- The SNI, addresses and timing remain visible even when the content is encrypted.

### Key terms

- **TLS**: the protocol that encrypts and authenticates connections such as HTTPS.
- **Certificate**: a signed record binding a name to a public key.
- **Certificate authority (CA)**: an organisation trusted to sign certificates.
- **SNI**: the hostname a client asks for, sent at the start of a TLS connection.
- **HSTS**: a header telling browsers to use HTTPS only for a site.

## Lesson 5: Reading a packet capture and a connection log

You now know the layers, addresses and ports, DNS and TLS. This lesson puts them together on the question you will face most often as an analyst: a machine did something unusual on the network, so what was it? Two sources answer most such questions. A connection log shows who talked to whom, and a packet capture shows what was actually sent. By the end you will be able to read a connection log line, follow a method that investigates one suspicious connection, and use a capture tool for a focused question.

### Two sources, two jobs

A **firewall or flow log** has one line per connection: the time, whether it was allowed or denied, the source address and port, the destination address and port, the protocol, and how many bytes went each way. It holds no content. It is small, easy to search and good for spotting patterns across thousands of machines, so you start there.

A **packet capture**, called a pcap, records the packets themselves. It is much larger, so you use it for a focused question once the log has told you where to look. A capture can contain sensitive data, such as passwords from unencrypted protocols and the content of private messages, so capture only with authorisation, filter tightly, and store the file carefully.

### The tools

**Wireshark** is the standard graphical tool for reading captures. `tshark` is its command-line version, and `tcpdump` is a light capture tool on Linux. Capturing normally needs administrator rights. Wireshark has two kinds of filter, and they are easy to confuse. A **capture filter** limits what is recorded in the first place. A **display filter** limits what is shown from what was already recorded. Examples of display filters:

| Filter | Shows |
| --- | --- |
| `ip.addr == 192.0.2.10` | packets to or from that address |
| `dns` | DNS traffic |
| `tcp.port == 443` | traffic on TCP port 443 |
| `tcp.flags.syn == 1 && tcp.flags.ack == 0` | new connection attempts |

The last one looks for the TCP SYN flag, the first message that opens a connection, without the acknowledgement flag that answers it. A host sending thousands of these to many different destinations is probably scanning.

### A method for one suspicious connection

Random browsing through logs finds little. Instead pick one suspicious connection and ask the same questions each time. Who is the internal host, and what runs on it? What did it look up in DNS just before connecting? Who owns the destination? Is this normal for this host, or does it contact this destination for the first time? Is it a one-off, or does it repeat?

Two patterns are worth knowing by name. **Beaconing** is a connection repeated at regular intervals, for instance every 60 seconds, as malware checks in with its controller to ask for orders. Regular timing, similar sizes and a rarely seen destination together form a strong pattern. But update checkers and monitoring agents also beacon, so you confirm what the program is before concluding. **Data exfiltration** is the unauthorised transfer of data out of a network. A large amount of data sent to one destination, compared with what comes back, may indicate it. Backups and cloud uploads look the same, so confirm the cause before you raise the alarm.

### Walking through a log line

Suppose a firewall log line reads:

```text
2026-12-15 09:14:02 ALLOW TCP 10.0.4.23:51544 -> 203.0.113.45:443 bytes_out=5120 bytes_in=1480
```

Read it field by field. Internal host 10.0.4.23 opened an allowed TCP connection from ephemeral port 51544 to 203.0.113.45 on port 443, so probably HTTPS. It sent about 5 KB and received about 1.5 KB. One line like this proves nothing, because it describes a perfectly ordinary connection. Now take the next steps from the method. Find the process on 10.0.4.23 that owns the connection, using the commands from lesson 2. Search the DNS log for the name that resolved to 203.0.113.45, as lesson 3 showed. Search the connection log to see whether the same destination appears at regular intervals. Look up who owns the address. If the host turns out to be a server-room backup agent uploading to its provider every night, you are done in a minute. If it is a receptionist's laptop talking to an unknown address every 60 seconds with a process nobody installed, you escalate.

### Write down what you found

Record what you saw, what you concluded and what you are unsure about, in a form the next analyst can follow: the times, the hosts, the evidence and your reasoning. Escalate when you see signs of compromise, or when you cannot explain the traffic and the host holds sensitive data. A clear note is part of the work, because the next person to pick up the case, or you after a weekend, depends on it. A useful note answers four things in order: what triggered the investigation, what you checked, what you found, and what you recommend, whether that is closing the alert, watching the host or escalating it to an incident responder.

### In practice

To capture DNS traffic from your own lab machine:

```bash
sudo tcpdump -i eth0 -nn -w dns.pcap port 53
```

`-i eth0` chooses the network interface, `-nn` stops names being looked up, which would create extra traffic, `-w dns.pcap` writes the packets to a file and `port 53` is a capture filter that records only DNS. Replace `eth0` with your own interface name, which `ip addr` shows. Stop it with Ctrl+C, open `dns.pcap` in Wireshark and apply the `dns` display filter to read each lookup and its answer. Capture only on networks you own or are authorised to monitor.

### Common mistakes

- Jumping to a conclusion from one line. Gather the host, the DNS lookup, the process and the history first.
- Capturing everything, forever. Use focused filters and keep captures only as long as needed.
- Leaving the analysis unwritten. A clear note lets the next analyst continue your work.

### Key ideas

- A connection log shows who talked to whom; a packet capture shows what was sent, and you start with the log.
- Use a repeatable set of questions on one suspicious connection: host, DNS lookup, destination owner, history and repetition.
- Beaconing and large outbound transfers are patterns, and legitimate software can look the same.
- Capture only with authorisation, filter tightly, and write down your reasoning.

### Key terms

- **Flow log**: a record of connections, with addresses, ports and byte counts but no content.
- **Packet capture (pcap)**: a recording of the packets on a network.
- **Beaconing**: repeated, regularly timed connections to the same destination.
- **Exfiltration**: unauthorised transfer of data out of a network.
- **Display filter**: a Wireshark filter that limits what is shown from a capture.
