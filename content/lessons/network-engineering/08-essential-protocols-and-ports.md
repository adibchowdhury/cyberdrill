# Module 8: Essential Protocols and Ports

Firewall rules, troubleshooting and security all come down to which protocols and ports are in use. This module covers TCP and UDP, ports and sockets, the TCP handshake, what ping and ICMP really do, the ports every engineer should recognize, and the rules that set the speed of a TCP transfer. One example runs through all six lessons: the workstation at 10.0.10.20 in the office network from module 5 connects to a file server called HQ-FS01 at 10.0.20.5, on another network, and to the web server at 203.0.113.10.

## Lesson 1: TCP vs UDP

In module 2 you saw that the transport layer delivers data between programs on two devices, and that its two main protocols are TCP and UDP. This lesson explains how they differ, what each costs, and how to choose between them, because the choice made by an application decides how its data is delivered and what you must allow through a firewall.

{{visual:tcp-vs-udp}}

Use the diagram to compare the two side by side: watch what TCP does before and after the data moves, and what UDP leaves out.

### What the network does not promise

The network layer underneath, IP, makes no promises. A packet can be lost when a router is overloaded, duplicated, delayed, or arrive after a packet sent later. IP only tries its best to deliver each packet separately. If a program needs a file to arrive complete and in order, something above IP has to check, and ask again for anything missing. That is the job TCP does, and it is why most applications use it. Other programs would rather skip those checks, and they use UDP.

### TCP: reliable and connection-oriented

**TCP** (Transmission Control Protocol) is **connection-oriented**. Before any data moves, the two ends set up a connection, which means both agree to talk and both have the state they need (lesson 3 shows the steps). TCP then numbers every byte it sends. The receiver sends back **acknowledgments** saying how far it has got, and if the sender does not hear an acknowledgment in time, it sends the missing data again. The receiver uses the numbers to put the data in order before it hands it to the application, so a program reading from a TCP connection sees a clean stream of bytes, even if the packets arrived in the wrong order or some were lost on the way. TCP also controls the speed of sending, so that a fast sender does not swamp a slow receiver or a congested network (lesson 6).

When our workstation opens a page from 203.0.113.10, copies a file from HQ-FS01 or sends an email, the data must arrive complete, so these all use TCP. A damaged web page or a corrupt file is worse than a slow one.

### UDP: simple and fast

**UDP** (User Datagram Protocol) is **connectionless**. A program hands UDP a message, which is called a **datagram**, and UDP sends it with a short header holding the source port, the destination port, a length and a checksum, and nothing else. There is no setup, no acknowledgment, no resending, no ordering and no speed control. If a datagram is lost, UDP does not notice and nobody is told.

That sounds like a poor design until you see what it saves. UDP has far lower overhead, since the header is 8 bytes where TCP's is at least 20, and no handshake means the first message can go at once. A DNS lookup is one small question and one small answer, so setting up a connection would take longer than the lookup itself. If the answer does not arrive, the program simply asks again. Live voice and video use UDP for a different reason: an old packet is useless. If a fragment of a phone call arrives half a second late, it is better to skip it than to wait for it, because the speaker has already moved on. TCP would stop all later data while it waited for the missing piece.

### Comparing the two

| | TCP | UDP |
| --- | --- | --- |
| Connection set up first | Yes | No |
| Delivery guaranteed | Yes, by acknowledgment and resending | No |
| Data arrives in order | Yes | No |
| Speed control | Yes | No |
| Header size | 20 bytes or more | 8 bytes |
| Typical uses | Web, email, file transfer, remote access | DNS queries, DHCP, voice, video, streaming |

To choose between them, ask what hurts more: waiting or missing data. A file with a gap in it is corrupt, so waiting is better and TCP is right. A voice call with a gap is a small click, while waiting is a long silence, so UDP is right. There is also a cost to reliability. TCP keeps state for every connection, such as the numbers, the timers and the unacknowledged data, on both ends and in any firewall that tracks connections. UDP keeps nothing between messages. Finally, TCP always joins exactly two endpoints, so it cannot do a broadcast or a multicast, which is why DHCP discovery from module 5 has to use UDP.

Some programs take the middle road and build their own reliability on top of UDP, choosing exactly the checks they need. **QUIC**, the protocol that carries HTTP/3, does this. A web server normally offers HTTP/3 on UDP port 443, although the standard lets a server use any UDP port and announce it to clients.

### In practice

Firewall rules must name the protocol as well as the port, because TCP and UDP port numbers are separate: a rule that allows TCP 53 does not allow UDP 53. DNS normally uses UDP port 53, but switches to TCP port 53 when an answer is too large for one datagram and for zone transfers (copying a DNS zone between servers). If a firewall blocks TCP 53 and leaves UDP 53 open, most lookups work and a few fail, which makes the fault look random. The same applies in the other direction, since a service that needs both will be half-broken if you open only one.

When voice quality is poor, think about UDP. A lost packet is not resent, so loss is heard directly as gaps or robotic sound. The usual causes are a congested link, so the fix is on the network, not in the phone.

### Common mistakes

- Opening only TCP for a service that needs UDP, or the reverse.
- Assuming UDP is "bad". It is a deliberate choice for traffic where speed matters more than perfect delivery.
- Believing TCP makes data safe. It guarantees delivery and order, but it does not encrypt anything.

### Key ideas

- TCP is connection-oriented and reliable: it sets up a connection, numbers bytes, acknowledges, resends, orders data and controls speed.
- UDP is connectionless and light: no setup, no acknowledgments, no resending.
- Use TCP when data must arrive complete. Use UDP when speed matters more or the program handles loss itself.
- TCP and UDP ports are separate, so firewall rules must name the protocol.

### Key terms

- **TCP**: Transmission Control Protocol, reliable and connection-oriented.
- **UDP**: User Datagram Protocol, lightweight and connectionless.
- **Datagram**: a UDP message.
- **Acknowledgment**: a message telling the sender how much data has arrived.
- **Connection-oriented**: setting up a connection before sending data.
- **QUIC**: a protocol built on UDP that adds its own reliability, used by HTTP/3.

## Lesson 2: Ports and sockets

An IP address gets data to the right device. But a server is not one program. HQ-FS01 may be sharing files, answering remote administration requests and running a monitoring agent at the same moment, and all of them receive packets at the one address 10.0.20.5. Something must tell the device which program each packet is for. That something is the **port**. This lesson explains how ports work, which numbers are used for what, and how a server tells thousands of connections apart.

{{visual:sockets-connections}}

Use the diagram to see how one address serves several programs, and how the same server port carries many separate connections.

### Ports

A **port** is a number from 0 to 65,535 carried in the TCP or UDP header. It names the program that should receive the data, the way an extension number names the person behind one telephone line. Every TCP and UDP segment carries two: a source port and a destination port. TCP and UDP each have their own set of 65,536 ports, so TCP port 53 and UDP port 53 are different things.

A **server** program **listens** on a port, which means it tells the operating system "give me anything that arrives for this port". A **client** program **connects** to that port from its own side. Because the client must be reachable for the replies, it also has a port, but it does not matter which, so the operating system picks one at random for each connection.

### Who uses which numbers

The Internet Assigned Numbers Authority (IANA) divides the range into three parts:

| Range | Name | Use |
| --- | --- | --- |
| 0 to 1023 | Well-known (system) ports | Standard services, such as 443 for HTTPS |
| 1024 to 49151 | Registered (user) ports | Specific applications, such as 3389 for Remote Desktop |
| 49152 to 65535 | Dynamic or ephemeral ports | Chosen by clients for each outgoing connection |

An **ephemeral port** is a temporary port that lasts only as long as the connection. Windows uses 49152 to 65535 for these by default, following IANA, while Linux uses 32768 to 60999 by default. The exact range does not matter to you, but you need to remember that the client side of a connection is a high, random-looking number. Registered ports are a convention kept by IANA, not a lock: any program can listen on any free port above 1023, although on many systems only an administrator can listen on the ports below 1024.

### Sockets and connections

The pair of an IP address and a port is called a **socket**, written with a colon: 10.0.10.20:50532. A connection between two programs is then identified by five values: the protocol, the source address, the source port, the destination address and the destination port. Our workstation's connection to the file server might be:

```
TCP  10.0.10.20:50532  ->  10.0.20.5:445
```

This is why one server can handle thousands of clients all on the same port. Each client has its own address, or a different ephemeral port, so no two connections share all five values. If the workstation opens a second connection to the same server port, the operating system gives it another source port, such as 50533, and the two do not mix.

### Following one connection

Putting this together, here is what happens when the workstation opens a file share on HQ-FS01. The program asks the operating system to connect to 10.0.20.5 on port 445. The operating system picks a free ephemeral port, say 50532, and sends the first packet from 10.0.10.20:50532 to 10.0.20.5:445. At the server, the operating system looks at the destination port, finds that the file sharing service is listening on 445, and hands the data to it. The service replies from port 445 to port 50532. When the workstation's operating system receives that reply, the five values match the connection it has open, so it passes the data to the right program, even if ten other programs on the workstation are talking to the same server at the same time. Nothing else is needed: the ports are all the glue.

### Reading the direction

When you read a firewall rule or a capture, always ask which end is the server. The destination port of the first packet from the client is the **server's port**, the one to write into a firewall rule. The client's source port is ephemeral and will be different next time. Replies from the server go the other way, with the ports swapped. Most firewalls track connections, so once the first packet of a connection has been allowed, the replies are allowed too and you do not write a rule for them. This also helps in a log: connections from one address to many different destination ports on one server, in quick succession, look like someone testing which ports are open, which is called a port scan.

### In practice

You will often need to see what a machine is listening for. On Windows:

```
netstat -ano
Get-NetTCPConnection -State Listen
```

`netstat -ano` lists every connection and listening port: `-a` for all, `-n` for numbers instead of names, and `-o` to add the process ID (PID) that owns each. A line such as `TCP 0.0.0.0:445 0.0.0.0:0 LISTENING 4` means the system is listening on all addresses on port 445. To find the program, take the PID and run `Get-Process -Id 4`. On Linux, `ss -tulpn` does the same job: `-t` TCP, `-u` UDP, `-l` listening only, `-p` the process and `-n` numbers.

Use this when a service seems down. If a web application is meant to be on port 443 and the listing shows it on 8443, the application is running and your test is aimed at the wrong port.

### Common mistakes

- Concluding a service is down when it is simply listening on a different port from the one you tested.
- Writing firewall rules for the client's ephemeral port instead of the server's port.
- Forgetting that TCP and UDP ports are separate.

### Key ideas

- A port, from 0 to 65,535, directs data to a program on a device. TCP and UDP each have their own set.
- Servers listen on well-known or registered ports. Clients use ephemeral ports.
- A socket is an address plus a port, and a connection is defined by protocol, both addresses and both ports.
- `netstat -ano`, `Get-NetTCPConnection` and `ss -tulpn` show what is listening and who owns it.

### Key terms

- **Port**: a number that identifies a program endpoint on a device.
- **Socket**: an IP address plus a port.
- **Listen**: wait for incoming connections on a port.
- **Ephemeral port**: a temporary client-side port.
- **Well-known port**: a standard service port from 0 to 1023.
- **PID**: the number an operating system gives a running process.

## Lesson 3: The TCP three-way handshake

Before two computers can exchange data over TCP, each needs to know that the other is there, ready and listening, and each needs a starting point for numbering bytes. They get both through a short exchange called the **three-way handshake**. If you know what each step looks like, you can tell from a connection test or a packet capture exactly why a connection fails.

{{visual:tcp-handshake}}

Use the diagram to follow the three messages in order, and note which side sends each.

### The three steps

The handshake uses flags in the TCP header. A **flag** is a single bit that marks the purpose of the segment. Our workstation, at 10.0.10.20, wants to connect to HQ-FS01 on port 445.

1. **SYN.** The workstation sends a segment with the SYN (synchronize) flag set. It carries the workstation's chosen starting number, called the initial sequence number, and the options it supports (lesson 6).
2. **SYN-ACK.** The server, if something is listening on port 445, replies with a segment that has both SYN and ACK set. The ACK part acknowledges the workstation's number, and the SYN part gives the server's own starting number.
3. **ACK.** The workstation sends an ACK that acknowledges the server's number.

After this the connection is **established** and data can flow in both directions. Notice that the handshake is carried out by the two operating systems, not by the programs. The file sharing service on HQ-FS01 does not take part until the connection is complete. The starting numbers are not zero, and they differ for each connection, so a stray or forged segment is unlikely to fit into an existing connection.

### Why three messages

You may wonder why two messages would not be enough. The reason is that each side must show that it can both send and receive, and each must choose its own starting number and learn the other's. After the SYN, the server knows that the client can send, but it does not yet know that the client can receive. The SYN-ACK is the server's offer, and only the third message, the ACK, proves to the server that its reply arrived and was understood. The client has proof after message two. The server has proof after message three. Only then does each side know the other is ready, which is why the handshake takes three messages and not two or four.

### The numbers in the handshake

TCP numbers every byte it sends, and an acknowledgment gives the number of the next byte the receiver expects. Here is the file-share connection with small, made-up numbers. The workstation sends SYN with sequence number 1000. The server sends SYN-ACK with its own sequence number 5000 and an acknowledgment of 1001. The workstation sends ACK with acknowledgment 5001. The SYN counts as one byte, which is why each side acknowledges one more than the other's number. If the workstation now sends 100 bytes of data, the server will acknowledge 1101. In a capture tool you will see these numbers as sequence and acknowledgment fields, which makes it possible to follow exactly which bytes were received, and which were repeated.

### Retries and why timeouts are slow

When no SYN-ACK comes back, the client does not give up at once, because a single packet could simply have been lost. It sends the SYN again after a short delay, and then again after longer ones. The number of tries depends on the system. A Linux host retries the SYN six times by default, and the Linux kernel documentation puts the final timeout at about 127 seconds. Other systems differ, but the total wait before an error is reported runs from tens of seconds to a couple of minutes. This explains why a test against a blocked port seems to hang, while a test against a closed port fails immediately, because a reset comes back at once.

The same state is also a weakness. A server that has answered a SYN holds a small record of the half-open connection while it waits for the final ACK. In a SYN flood, an attacker sends a great many SYN segments and never completes them, to use up that memory. Modern systems defend against it with techniques such as SYN cookies, which let the server avoid keeping records until the ACK arrives.

### Ending a connection

A connection ends in one of two ways. In a graceful close, each side sends a segment with the **FIN** flag when it has no more to send, and the other side acknowledges it. Each direction is shut down separately. A **RST** (reset) is abrupt: it tells the other side to drop the connection at once. A reset is sent when a segment arrives for a connection that does not exist, or when a program decides to abandon the connection.

### What a failure tells you

The handshake is also a diagnostic tool, because each way it can fail looks different.

| What you see | Meaning | Where to look |
| --- | --- | --- |
| SYN sent, no reply at all | Something is dropping the traffic, or the host is unreachable. The test ends in a **timeout**. | Firewalls on the path, routing, the host being off |
| SYN answered with RST | The host is reachable, but nothing is listening on that port. This is **connection refused**. | The service is stopped or on another port |
| Handshake completes, then it fails | The network is fine. The fault is above TCP. | The application, TLS certificates, sign-in |

These three results point to completely different places, so never treat them as the same. "Refused" is quick and means you reached the machine, so the network path is working. A timeout takes longer to appear, because the sender keeps waiting and retrying, and it means traffic did not come back. A firewall that silently drops packets produces a timeout, and a firewall that rejects them produces a refusal.

### In practice

To test whether one port is reachable, use a tool that makes a real TCP connection. On Windows, in PowerShell:

```
Test-NetConnection HQ-FS01 -Port 445
```

The output lists the name, the address it resolved to, and `TcpTestSucceeded : True` or `False`. On Linux, `nc -zv HQ-FS01 445` does the same: `-z` connects without sending data and `-v` prints the result.

In a packet capture, filter the output to one conversation and look at the first three packets. If you see SYN, SYN-ACK, ACK, the connection was built and you should look higher. If you see SYN repeated several seconds apart, the replies are not getting back. If you see SYN followed at once by RST, the port is closed. Seeing those three packets answers in seconds what could otherwise take an afternoon.

### Common mistakes

- Treating "connection refused" and "timed out" as the same error. They point to different causes.
- Testing with ping when the question is whether a specific port is reachable. Ping tests the host, not the service.
- Stopping at "the port is open" when the real fault is in the application above it.

### Key ideas

- The handshake is SYN, then SYN-ACK, then ACK. It confirms both sides and sets the starting numbers.
- A graceful close uses FIN, and an immediate close uses RST.
- A timeout means no reply, often a firewall or no route. A refusal means the host answered but nothing listens on the port.
- If the handshake completes and the connection still fails, look above the transport layer.

### Key terms

- **Three-way handshake**: SYN, SYN-ACK, ACK, the exchange that opens a TCP connection.
- **Flag**: a single bit in the TCP header that marks the purpose of a segment.
- **SYN / ACK / FIN / RST**: synchronize, acknowledge, finish and reset flags.
- **Sequence number**: the number that places a byte in the stream.
- **Connection refused**: the host replied with a reset because nothing listens on the port.
- **Timed out**: no reply came back at all.

## Lesson 4: ICMP and what ping really does

When something does not work, the first thing most engineers type is `ping`. It is the right instinct, but you need to know exactly what the tool tests, and what its silence does and does not prove. Ping and traceroute rely on a protocol called **ICMP** (Internet Control Message Protocol), which carries error and diagnostic messages for IP. This lesson explains how the messages work, how traceroute draws a map of a path, and why a missing ping reply is weaker evidence than it looks.

{{visual:traceroute-ttl}}

Use the diagram to follow a traceroute: watch the TTL rise by one each time, and which router answers at each step.

### ICMP: messages about the network itself

IP has no way to report a problem, so ICMP does it. ICMP messages travel inside IP packets (module 2: it is part of the Internet layer). ICMP has no ports, because it is not a way of reaching a program. Instead each message has a **type**, and often a **code** with detail. The ones you need to know are:

| Type | Name | Meaning |
| --- | --- | --- |
| 8 | Echo request | "Are you there?" This is what ping sends. |
| 0 | Echo reply | "Yes." The answer to ping. |
| 3 | Destination unreachable | The packet could not be delivered. The code says why, such as network, host or port unreachable. |
| 11 | Time exceeded | A packet's TTL reached zero on the way. |

For example, a router that has no route to a network sends back "destination unreachable", so the sender learns at once instead of waiting for a timeout.

### What ping tests

`ping` sends an echo request to an address and waits for an echo reply, then reports the **round-trip time**, which is the time between sending and receiving. A reply proves that the packet reached the other device, and the reply reached you, so layers 1 to 3 work in both directions between the two. It proves nothing about any service on the server, because ping does not use a port. A server can answer ping while its web service is stopped.

The reverse is also true and more important: **no reply does not mean the host is down.** Many firewalls and hosts are configured to ignore echo requests, as a minor security measure or by default. A server that does not answer ping but serves web pages normally is common. So a failed ping is a prompt to try something else, such as a port test from lesson 3, not a conclusion.

### Reading ping output

On Windows, one reply looks like this:

```
Reply from 10.0.20.5: bytes=32 time=2ms TTL=127
```

Each part tells you something. `bytes=32` is the size of the data in the request, which is 32 bytes by default on Windows. `time=2ms` is the round-trip time. `TTL=127` is the time to live left in the reply when it arrived. Systems start the TTL at a fixed value, commonly 64 or 128, and every router on the way lowers it by one, so a TTL of 127 from a Windows server suggests the reply crossed one router. Use this as a clue, not as proof. At the end, ping prints the number of packets sent, received and lost, and a minimum, average and maximum time. Regular times of a few milliseconds on a local network are normal, while times that jump about, or a few missing replies, point to a congested or unreliable link.

### How traceroute finds the path

Every IP packet has a **TTL** (time to live), a number that each router lowers by one as it forwards the packet. When a router lowers it to zero, it throws the packet away and sends an ICMP "time exceeded" message back to the sender. This stops packets from looping forever, and traceroute turns it into a tool.

**Traceroute** (`tracert` on Windows, `traceroute` on Linux) sends packets with a TTL of 1, then 2, then 3, and so on. The first router lowers the TTL of the first packet to zero and answers "time exceeded", which reveals its address. The second packet gets one hop further, and the second router reveals itself, and so on until the packet reaches the destination. The list of answers is the path, in order, with a round-trip time for each hop. On Windows, `tracert` sends ICMP echo requests. Linux `traceroute` sends UDP datagrams to high port numbers by default, and the end host answers with a "port unreachable" message that shows the trip is over. Adding `-I` makes it use ICMP instead.

### Reading the results

Look at where the path stops or slows. If the hops answer up to one router and everything after it shows stars (`* * *`), that router may be blocking the replies, or the path may genuinely end there. A star in the middle of a path followed by normal hops is almost always a router that does not answer these messages, not a fault, because the traffic obviously got past it. A big jump in time at one hop that does not carry on to later hops is also usually only that router being slow to answer a diagnostic message, and not a sign of delay for real traffic.

### In practice

- `ping 10.0.10.1` tests the workstation's gateway. On Windows, ping sends four requests by default. `ping -n 20 HQ-FS01` sends 20, and on Linux `ping -c 20 HQ-FS01` does the same, which helps to see intermittent loss, because one lost reply in four is easy to miss.
- `tracert 203.0.113.10` shows where along the path traffic stops or slows.
- `pathping` on Windows combines both, sending many packets to each hop over several minutes and reporting the loss at each one.

Do not block all ICMP in the name of security. Path MTU discovery depends on the ICMP message "fragmentation needed" (destination unreachable, code 4), which tells a sender a packet is too large for a link. Without it, large transfers can stall after the handshake works, a fault that is very hard to find. IPv6 depends on its own version, ICMPv6, even more, so block selected types rather than everything.

### Common mistakes

- Declaring a server down because ping fails, without testing the actual service port.
- Treating a star in a traceroute as the point of failure.
- Blocking all ICMP and creating hard-to-diagnose MTU problems.

### Key ideas

- ICMP carries error and diagnostic messages for IP. It has types, not ports.
- Ping sends echo requests (type 8) and receives echo replies (type 0). A reply proves layer 3 connectivity to that address and nothing about services.
- Traceroute uses increasing TTL values and the "time exceeded" replies (type 11) to list the routers on a path.
- A missing ping reply does not prove a host is down, and a star in a traceroute does not prove a fault.

### Key terms

- **ICMP**: Internet Control Message Protocol, IP's diagnostic and error protocol.
- **Echo request / echo reply**: the pair of ICMP messages behind ping.
- **Round-trip time**: the time from sending a request to receiving the reply.
- **TTL**: time to live, a hop counter that routers lower at each step.
- **Traceroute**: a tool that maps the path hop by hop.
- **Path MTU discovery**: how a sender learns the largest packet a path can carry, using ICMP.

## Lesson 5: Common ports every engineer knows

You will read firewall rules, logs and packet captures every day, and when a rule says "allow 3389" or a log shows a connection to port 445, you should know what it is without looking it up. Port numbers are conventions, not laws, but the common ones are so widely followed that knowing them is expected of any network engineer. This lesson groups them by purpose, so you remember why each exists, and shows how to use them when you build rules and read incidents.

### How to learn them: by purpose

Do not try to memorize a long list. Learn them in groups by what they are for, and tie each number to something you have used. For each, the protocol (TCP or UDP) matters as much as the number, as lesson 1 explained.

Standard numbers exist so that a client knows where to find a service without asking anyone. When you type https:// in a browser, it connects to port 443 because everyone agreed that this is where HTTPS is found. If the server used 8443 instead, the address would have to say so, as in https://server:8443.

### Web and name services

**HTTP** uses TCP 80 and **HTTPS**, which is HTTP protected by TLS encryption, uses TCP 443. HTTP/3 normally uses UDP 443 as well. **DNS** uses 53 for both UDP and TCP, as lesson 1 explained. **DHCP** uses UDP 67 on the server and UDP 68 on the client, and **NTP**, which keeps clocks in step, uses UDP 123. Any device that lets users surf, resolve names or get an address uses these four services, so they are among the first things to allow in any new network.

### Remote access and management

These are the ports an administrator uses and an attacker wants. **SSH** (secure shell, encrypted remote command line) uses TCP 22. **Telnet**, its old unencrypted predecessor, uses TCP 23, and it sends passwords in clear text, so it should not be used. **RDP** (Remote Desktop Protocol, Windows graphical remote access) uses TCP 3389, and also UDP 3389 for some traffic. **WinRM** (Windows Remote Management, used by PowerShell remoting) uses TCP 5985 for HTTP and 5986 for HTTPS. **SNMP** (Simple Network Management Protocol, used to monitor devices) uses UDP 161 for queries and UDP 162 for traps, which are alerts sent by the device. **Syslog**, which devices use to send log messages to a central server, uses UDP 514 in its traditional form.

### Email

Email uses several ports because it has several jobs. **SMTP** moves mail from server to server on TCP 25. Users' mail programs send outgoing mail to their own server on TCP 587, the submission port, and some use 465 for the same job with encryption from the start. To read mail, **POP3** uses TCP 110, or 995 when encrypted, and **IMAP** uses TCP 143, or 993 when encrypted. A pattern runs through this: the encrypted version of a protocol tends to have its own number, and it often ends in S, for secure.

### File sharing and directory services

**SMB** (Server Message Block, Windows file and printer sharing) uses TCP 445, and it is the port our workstation uses to reach HQ-FS01. **FTP** (File Transfer Protocol) uses TCP 21 for commands, and 20 for data in its older mode, and it sends everything unencrypted. **SFTP** has a similar name but is a different protocol, which runs inside SSH on TCP 22. **LDAP** (Lightweight Directory Access Protocol, how programs query a directory such as Active Directory) uses TCP 389, and 636 when encrypted as LDAPS. **Kerberos**, the sign-in protocol used by Active Directory, uses port 88 on TCP and UDP.

### Databases

It is also good to recognize **Microsoft SQL Server** on TCP 1433, **MySQL** on TCP 3306 and **PostgreSQL** on TCP 5432. A database port reachable from the internet is almost always a mistake. A database holds an organization's most valuable data and has its own sign-in, which attackers try to guess. The programs that use a database normally run on a few application servers, so the right rule allows only those servers' addresses to reach the database port, and nothing else. Often the database is placed on its own network, behind a firewall, for exactly this reason.

### Reading a rule that uses ports

A firewall rule is a sentence with five parts: what to do, the protocol, where traffic comes from, where it goes and which port. Here is a rule for our office: allow TCP from 10.0.10.0/24 to 10.0.20.5 on port 445. It permits the workstations on the office network to use file sharing on HQ-FS01 and nothing else. The protocol is TCP, the source is the whole 10.0.10.0/24 network, the destination is the single server, and the port is the server's port, not the workstation's ephemeral one. Because the firewall tracks the connection, the replies are allowed without another rule. Rules that name all five parts are easy to audit, while a rule that says "allow any" gives away more than anybody meant to.

### In practice

Build firewall rules from what an application needs, one port at a time, and write down why each is open. If a vendor says an application "needs a range of ports", ask which, and test it. When a rule is vague, it stays open for years after the need has gone.

Reading logs is the other half. If a firewall log shows hundreds of connection attempts from one outside address to TCP 3389 on your servers, someone is probing for Remote Desktop, a very common attack. Anything that exposes 23, 445 or 3389 directly to the internet is a serious risk and a common finding in security reviews. Remote access belongs behind a VPN. If you see an unknown port in a log, look it up and find the process behind it with the tools in lesson 2, rather than assume it is harmless.

### Common mistakes

- Allowing "any" port because the needed ports were never identified.
- Forgetting that some services use both TCP and UDP.
- Assuming a service always uses its standard port. Administrators can move a service to any port, and malware often uses standard ports to blend in.
- Using unencrypted protocols (Telnet, FTP, plain LDAP) where an encrypted one exists.

### Key ideas

- Learn ports in groups: web and name services, remote access, email, file and directory services, databases.
- 80/443 web, 53 DNS, 67/68 DHCP, 123 NTP, 22 SSH, 3389 RDP, 445 SMB, 25/587 email sending, 389/636 LDAP, 88 Kerberos.
- Encrypted variants usually have their own port (443, 636, 993, 995).
- Exposing 23, 445 or 3389 to the internet is a serious risk.

### Key terms

- **Well-known port**: a standard service port below 1024.
- **Secure variant**: the encrypted version of a protocol, such as HTTPS, LDAPS, IMAPS or SFTP.
- **SMB**: the protocol for Windows file and printer sharing.
- **RDP**: the protocol for Windows remote desktop.
- **SNMP**: the protocol for monitoring network devices.
- **LDAP**: the protocol for querying a directory service.

## Lesson 6: TCP in depth: windows, MSS, SACK and slow start

The three-way handshake only opens a conversation. What decides how fast a transfer then runs is a set of rules about how much data may be in flight, how big each segment is and how the sender reacts to loss. Knowing them lets you tell a slow link from a slow connection, which is a distinction that wastes a lot of engineering time when it is missed. Our example is the workstation copying a large file from HQ-FS01 over a wide area link.

### How much can be in flight

If TCP sent one segment and waited for its acknowledgment before sending the next, a link would sit idle most of the time, waiting for answers. Instead TCP lets the sender have a number of bytes **in flight**, sent but not yet acknowledged. How many is decided by two limits, and the sender obeys the smaller.

The first is the **receive window**. Each side tells the other, in every segment, how many bytes it can still accept before it must wait. This stops a fast sender from overwhelming a slow receiver. The header has only 16 bits for the window, so it is limited to 65,535 bytes, which is far too small for a fast link. The **window scale** option, agreed in the handshake, multiplies the value so the window can grow to many megabytes.

The second is the **congestion window** (cwnd), which the sender keeps for itself. It is the sender's estimate of how much the network between the two ends can carry without queues overflowing. The receiver never sees it.

### Slow start and congestion avoidance

The sender has no idea at first how much the network can carry, so it begins carefully. This phase is **slow start**. The congestion window starts small, often at about 10 segments on current systems, and each acknowledgment lets it grow, so it roughly doubles every round trip. The name is misleading, because the growth is exponential, but it starts from a low number. Growth continues until the window reaches a threshold or a packet is lost. After that, the window grows by about one segment per round trip, which is called **congestion avoidance**.

When segments are lost, TCP takes this as a sign the path is congested. It shrinks the congestion window, so it sends less, and then grows again slowly. This is how many TCP connections share a link without any central control. One result is that on a long, fast path even about one percent packet loss can cut throughput sharply, since every loss sets the sender back and the long round trip means each recovery is slow.

### Segment size: MSS and the MTU

The **MSS** (maximum segment size) is the largest amount of data a host will accept in one TCP segment. Each side announces its MSS in the SYN. It follows from the MTU, which module 2 introduced: on Ethernet with a 1,500-byte MTU, the usual MSS for IPv4 is 1,460 bytes, because 1,500 minus 20 bytes of IP header and 20 bytes of TCP header leaves 1,460.

Problems appear when a path has a smaller MTU than either end knows about. A VPN tunnel, for example, adds its own headers to every packet, so a full-size packet no longer fits. The result is that small requests work and large transfers hang, which is a confusing pattern. The cure is to lower the MSS on the tunnel interface so that the endpoints send smaller segments in the first place.

### Selective acknowledgment

Without help, a receiver can only acknowledge data up to the first gap. If one segment in a long stream is lost, the sender cannot tell which later segments arrived, and may resend a lot of data that was received. **SACK** (selective acknowledgment), also agreed in the handshake, lets the receiver report exactly which ranges of data arrived, so the sender resends only the missing pieces. It makes recovery from loss much more efficient and is on by default on modern systems.

### The bandwidth-delay product

These pieces explain a puzzle: a file copy is slow even though the link is fast. The **bandwidth-delay product** is the link speed multiplied by the round-trip time. It is the amount of data that must be in flight to keep the link full. For a 1 Gbps path with a 50 millisecond round trip, that is 1,000,000,000 bits per second divided by 8, times 0.05 seconds, which is about 6.25 megabytes. If the window is limited to 64 KB, the sender can send only 64 KB each round trip, which is about 10 Mbps, no matter how fast the link is. The path is not slow. The connection is.

### In practice

A transfer that starts slowly and then speeds up is normal: it is slow start. Very short connections never leave slow start, which is one reason a distant server feels slow for small web requests, even when bandwidth is plentiful.

In a packet capture, look at the options in the SYN to see the MSS, window scale and whether SACK is allowed, and then at the window size and the retransmissions in later packets to see where a transfer stalls.

To adjust the MSS on a tunnel on Cisco IOS, the interface command is `ip tcp adjust-mss 1360`, and the right number depends on the tunnel overhead. To check a Linux host, run:

```
ss -ti
sysctl net.ipv4.tcp_sack net.ipv4.tcp_window_scaling
```

`ss -ti` lists TCP connections with internal details, including the MSS, the round-trip time and the congestion window. The `sysctl` command prints whether selective acknowledgment and window scaling are on, shown as 1 for on.

### Common mistakes

- Blaming bandwidth when the real limit is the window size, the round-trip time or packet loss.
- Blocking all ICMP, which breaks path MTU discovery and leaves large transfers hanging after the handshake works.
- Assuming a speed test using many parallel connections shows what one connection can achieve.

### Key ideas

- The sender keeps no more than the smaller of the receive window and the congestion window in flight.
- Window scaling lets the receive window grow beyond 64 KB, which fast, long links need.
- Slow start grows the congestion window quickly, and loss makes TCP shrink it and send less.
- The MSS is the largest payload per segment. It is 1,460 bytes on a standard Ethernet IPv4 path.
- SACK lets the sender resend only what is missing.
- A link's speed times its round-trip time shows how much data must be in flight to fill it.

### Key terms

- **Receive window**: the amount of data a receiver is willing to accept before sending an acknowledgment.
- **Congestion window**: the sender's own limit on data in flight, based on network conditions.
- **Slow start**: the early phase of a connection in which the congestion window grows quickly.
- **Congestion avoidance**: the later phase in which the window grows gently.
- **MSS**: the largest TCP payload per segment, announced in the SYN.
- **SACK**: selective acknowledgment of the data ranges that arrived.
- **Bandwidth-delay product**: link speed times round-trip time, the data needed in flight to fill a link.
