# Module 8: Essential Protocols and Ports

Firewall rules, troubleshooting and security all come down to which protocols and ports are in use. This module covers TCP and UDP, ports and sockets, the TCP handshake, what ping and ICMP really do, and the ports every engineer should recognize.

## Lesson 1: TCP vs UDP

The two main transport protocols are **TCP** and **UDP**. Every application chooses one (or both), and the choice decides how data is delivered.

{{visual:tcp-vs-udp}}

### Key ideas
- **TCP** (Transmission Control Protocol) is **connection-oriented and reliable**: it sets up a connection first, numbers every byte, acknowledges what arrives, resends what is lost, delivers data in order and controls the sending rate. Used for web, email, file transfer and remote access.
- **UDP** (User Datagram Protocol) is **connectionless**: it sends datagrams with no setup, no acknowledgments and no retransmission. Lower overhead and latency. Used for DNS queries, DHCP, voice and video, and streaming, where speed matters more than perfect delivery.
- Some applications build their own reliability on top of UDP (for example QUIC, used by HTTP/3).
- Firewall rules must specify the protocol: allowing TCP 53 does not allow UDP 53.

### In practice
- DNS normally uses UDP 53, but switches to TCP 53 for large responses and zone transfers. Blocking TCP 53 causes odd, intermittent DNS failures.
- Voice quality problems involve UDP: lost packets are not resent, so loss is heard directly as gaps.

### Common mistakes
- Opening only TCP for a service that needs UDP, or the reverse.
- Assuming UDP traffic is "unreliable" in a bad sense. It is a deliberate design choice.

### Key terms
- **TCP**: reliable, connection-oriented transport.
- **UDP**: lightweight, connectionless transport.
- **Datagram**: a UDP message.

## Lesson 2: Ports and sockets

An IP address gets data to the right **device**; a **port** gets it to the right **application** on that device. The combination is called a **socket**.

{{visual:sockets-connections}}

### Key ideas
- Ports are numbers from 0 to 65535, separate for TCP and UDP.
- **Well-known ports** (0 to 1023): standard services, for example 443 for HTTPS.
- **Registered ports** (1024 to 49151): used by specific applications, for example 3389 for RDP.
- **Dynamic / ephemeral ports** (49152 to 65535 by default on modern systems): picked temporarily by clients for each outgoing connection.
- A connection is identified by five values: source IP, source port, destination IP, destination port and protocol. This is why one server can handle thousands of clients on port 443.
- A server **listens** on a port; a client **connects** to it.

### In practice
- See listening ports and connections:
  - Windows: `netstat -ano` or `Get-NetTCPConnection -State Listen`
  - Linux: `ss -tulpn`
- Find which process owns a port on Windows: match the PID from `netstat -ano` in Task Manager or with `Get-Process -Id <PID>`.

### Common mistakes
- Assuming a service is down when it is listening on a different port than expected.
- Writing firewall rules for the client's ephemeral port instead of the server's port.

### Key terms
- **Port**: identifies an application endpoint.
- **Socket**: an IP address plus a port.
- **Ephemeral port**: a temporary client-side port.

## Lesson 3: The TCP three-way handshake

Every TCP connection starts with a **three-way handshake**. Knowing what each step looks like lets you tell, from a packet capture or a connection test, exactly why a connection fails.

{{visual:tcp-handshake}}

### Key ideas
- **SYN**: the client asks to open a connection.
- **SYN-ACK**: the server agrees and acknowledges.
- **ACK**: the client confirms. The connection is established and data can flow.
- Connections close with **FIN** messages (graceful) or **RST** (immediate reset).
- What failures look like:
  - **SYN sent, no reply**: something is dropping the traffic, often a firewall, or the host is unreachable. The test usually times out.
  - **SYN answered with RST**: the host is reachable but nothing is listening on that port ("connection refused").
  - Handshake completes, then fails: the problem is above the transport layer (application, TLS, authentication).

### In practice
- Test a port from Windows: `Test-NetConnection HQ-FS01 -Port 445` (TcpTestSucceeded True or False). From Linux: `nc -zv HQ-FS01 445`.
- In a packet capture, filter for one conversation and look at the first three packets.

### Common mistakes
- Treating "connection refused" and "timed out" as the same error. They point to different causes.
- Testing with ping when the question is whether a specific port is reachable.

### Key terms
- **SYN / SYN-ACK / ACK**: the three handshake steps.
- **RST**: an immediate connection reset.
- **Connection refused / timed out**: rejected / no response.

## Lesson 4: ICMP and what ping really does

**ICMP** (Internet Control Message Protocol) carries error and diagnostic messages for IP. The tools engineers reach for first, **ping** and **traceroute**, are built on it.

{{visual:traceroute-ttl}}

### Key ideas
- ICMP has no ports. It has **types**, for example:
  - Echo request (type 8) and echo reply (type 0): **ping**.
  - Destination unreachable (type 3): for example "host unreachable" or "port unreachable".
  - Time exceeded (type 11): the packet's **TTL** reached zero.
- **Ping** sends echo requests and measures round-trip time. A reply proves layer 3 connectivity to that address, nothing more.
- **Traceroute** (`tracert` on Windows) sends packets with increasing TTL values. Each router that drops a packet sends back "time exceeded", revealing the path hop by hop.
- Many firewalls block ICMP. **No ping reply does not mean the host is down.**
- Blocking all ICMP can break things: path MTU discovery relies on ICMP "fragmentation needed" messages.

### In practice
- `ping 10.0.10.1`, `ping -n 20 server` (Windows, 20 pings) or `ping -c 20 server` (Linux) to watch for intermittent loss.
- `tracert 8.8.8.8` shows where along the path traffic stops or slows. Stars (`*`) at a hop can just mean that router does not answer, not that traffic stops there.
- `pathping` (Windows) combines both and shows loss per hop.

### Common mistakes
- Declaring a server down because ping fails, without testing the actual service port.
- Blocking all ICMP in the name of security and creating hard-to-diagnose MTU problems.

### Key terms
- **ICMP**: IP's diagnostic and error protocol.
- **TTL**: time to live, the hop limit on a packet.
- **Traceroute**: a tool that maps the path hop by hop.

## Lesson 5: Common ports every engineer knows

You will read firewall rules, logs and captures every day. Recognizing common port numbers instantly is expected of any network engineer.

### Key ideas
- **Remote access and management**: 22 SSH (TCP), 23 Telnet (TCP, insecure), 3389 RDP (TCP/UDP), 5985 and 5986 WinRM over HTTP/HTTPS (TCP), 161 SNMP (UDP), 162 SNMP traps (UDP), 514 syslog (UDP).
- **Web**: 80 HTTP (TCP), 443 HTTPS (TCP, plus UDP for HTTP/3).
- **Name and address services**: 53 DNS (UDP and TCP), 67/68 DHCP (UDP), 123 NTP (UDP).
- **Email**: 25 SMTP (server to server), 587 SMTP submission, 110 POP3, 995 POP3S, 143 IMAP, 993 IMAPS (all TCP).
- **File sharing and directory**: 20/21 FTP, 22 SFTP (runs over SSH), 445 SMB, 389 LDAP, 636 LDAPS, 88 Kerberos (TCP and UDP).
- **Databases** (good to know): 1433 Microsoft SQL Server, 3306 MySQL, 5432 PostgreSQL.

### In practice
- Build firewall rules from the actual needs of an application, port by port, and document why each is open.
- Anything exposing 23, 445 or 3389 directly to the internet is a serious risk and a common finding in security reviews.

### Common mistakes
- Allowing "any" port because the needed ports were not identified.
- Forgetting that some services use both TCP and UDP.

### Key terms
- **Well-known port**: a standard service port below 1024.
- **Secure variant**: the encrypted version of a protocol (HTTPS, LDAPS, IMAPS, SFTP).


## Lesson 6: TCP in depth: windows, MSS, SACK and slow start

The three-way handshake only opens a conversation. What decides how fast a TCP transfer runs is a set of rules about how much data may be in flight, how big each segment is and how the sender reacts to loss. Knowing them lets you tell a slow link from a slow connection.

### Key ideas
- **Receive window**: each side advertises how many bytes it can accept before it must wait for an acknowledgment. The sender never has more unacknowledged data in flight than this. Window scaling (negotiated in the handshake) lets the window grow past 64 KB, which fast, long links need.
- **Congestion window (cwnd)**: a limit the sender keeps for itself, based on what it believes the network can carry. The sender uses the smaller of the receive window and the congestion window.
- **Slow start**: a new connection begins with a small congestion window, often about 10 segments on modern systems, and roughly doubles it every round trip while acknowledgments arrive. Growth stops at a threshold or on loss, and then **congestion avoidance** grows the window more gently.
- **Reaction to loss**: when segments are lost, TCP shrinks its congestion window and sends less. This is how TCP backs off on a congested path, and it is why even 1 percent packet loss can cut throughput sharply on a long link.
- **MSS (maximum segment size)**: the largest amount of TCP payload a host will accept in one segment. Each side announces its MSS in the SYN. On Ethernet with a 1500-byte MTU, the usual MSS for IPv4 is 1460 bytes (1500 minus 20 bytes of IP header and 20 bytes of TCP header).
- **SACK (selective acknowledgment)**: lets the receiver say exactly which ranges of data arrived, so the sender resends only what is missing instead of everything after the first gap.
- **Bandwidth-delay product**: link speed multiplied by round-trip time is how much data must be in flight to fill the link. A 1 Gbps path with a 50 ms round trip needs about 6 MB in flight, so a 64 KB window caps throughput far below the link speed.

### In practice
- A transfer that starts slowly and speeds up is normal: that is slow start. Very short connections never leave slow start, which is one reason a high-latency link feels slow for small web requests even when bandwidth is plentiful.
- In a packet capture, look at the SYN options to see the MSS, window scale and whether SACK is permitted, then at the "window size" and retransmission flags in later packets to see where a transfer stalls.
- Tunnels such as VPNs add headers, so full-size packets can exceed the path MTU. Lowering the MSS on the tunnel interface avoids fragmentation or dropped packets. On Cisco IOS this is done with the interface command `ip tcp adjust-mss 1360`, where the right value depends on the tunnel overhead.
- Check what a Linux host uses with:

```bash
ss -ti
sysctl net.ipv4.tcp_sack net.ipv4.tcp_window_scaling
```

### Common mistakes
- Blaming bandwidth when the real limit is the window size, the round-trip time or packet loss.
- Blocking all ICMP, which breaks path MTU discovery and leaves large TCP transfers hanging after the handshake works.
- Assuming a speed test with many parallel connections represents what one connection can achieve.

### Key terms
- **Receive window**: the amount of data a receiver is willing to accept before sending an acknowledgment.
- **Congestion window**: the sender's own limit on data in flight, based on network conditions.
- **Slow start**: the early phase of a connection in which the congestion window grows quickly.
- **MSS**: the largest TCP payload per segment, announced in the SYN.
- **SACK**: selective acknowledgment of the data ranges that arrived.
- **Bandwidth-delay product**: link speed times round-trip time, the data needed in flight to fill a link.
