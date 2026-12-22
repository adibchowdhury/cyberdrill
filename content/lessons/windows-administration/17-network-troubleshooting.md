# Module 17: Network Troubleshooting

## Lesson 1: A layered troubleshooting approach

"The network is down" is not a diagnosis. It is a symptom, and a dozen different faults can cause it. A layered approach turns the symptom into a short series of yes-or-no questions, each answered by one tool. You stop at the first question that returns "no", and that is where the fault is.

### Key ideas
- Start by describing the problem exactly: who is affected, what they cannot reach, when it started and what changed. "Everyone in the warehouse cannot reach the file server or the internet, but the office is fine" already points at something the warehouse shares, such as a switch, a VLAN, a gateway setting or a DHCP scope.
- Work **bottom-up** through the layers you learned in Module 16:
  1. **Link:** is the adapter enabled and connected, with a cable or Wi-Fi link?
  2. **Address:** does the machine have a valid IP address, mask, gateway and DNS server, and not a `169.254.x.x` address?
  3. **Local network:** can it reach its default gateway?
  4. **Remote network:** can it reach an address beyond the gateway, using an IP address and no name?
  5. **Name resolution:** does DNS turn a name into the right address?
  6. **Service:** does the port answer, and does the application work?
- **Divide and conquer.** Compare a broken machine with a working one on the same network. The difference between them is usually the cause.
- Change one thing at a time and retest after each change. If you change three settings and it works, you do not know which one fixed it, and you may have broken something else.
- Write down every test and its result. The notes are your evidence, the handover for the next technician and the closing text of the ticket.

{{visual:windows-ping-outward}}

### In practice
- Run the same few commands on a broken machine, in this order:
  ```powershell
  Get-NetAdapter | Select-Object Name, Status, LinkSpeed
  Get-NetIPConfiguration
  Test-Connection 10.20.30.1 -Count 2
  Test-Connection 10.20.30.20 -Count 2
  Resolve-DnsName hq-fs01.contoso.local
  Test-NetConnection 10.20.30.20 -Port 445
  ```
- Read the results as a path. Adapter `Disconnected`: check the cable and the switch port. A `169.254` address: DHCP did not answer. Gateway reachable but nothing beyond: look at the gateway, its route or the firewall. IP works but names fail: look at DNS. Name resolves and ping works but the port fails: look at the service and the firewall on the server.
- Keep a simple log as you go:
  ```text
  09:12  Warehouse PC WH-PC04: adapter connected, IP 169.254.37.8  -> no DHCP lease
  09:15  Gateway 10.20.40.1 not reachable from WH-PC04
  09:20  Warehouse switch port uplink down -> reseated cable
  ```

### Common mistakes
- Jumping straight to the tool you know best, such as rebooting the server, before checking the first layer.
- Testing with a name first. If a name fails you cannot tell whether DNS or the network is at fault. Test with an IP address, then test the name.
- Changing several settings at once, or fixing one machine without finding out why the others are fine.
- Closing the ticket without recording what was wrong and what you changed.

### Key terms
- **Symptom**: what the user sees. The **cause** is the fault that produces it.
- **Bottom-up troubleshooting**: testing from the physical link upward and stopping at the first failure.
- **Baseline**: a known-good result you compare against, such as a working machine on the same network.
- **Escalation**: passing a problem you cannot fix, with your notes, to someone with more access or knowledge.

## Lesson 2: ping and tracert

`ping` tests whether one host can reach another. `tracert` shows the path between them, one router at a time. Together they answer the layer 3 questions: can I reach my gateway, can I reach a remote network, and where does the path stop?

### Key ideas
- `ping` sends **ICMP echo request** messages and waits for **echo replies**. It reports whether a reply came back and how long it took (the round-trip time in milliseconds).
- The result text matters:
  - **Reply from 10.20.30.20: bytes=32 time<1ms TTL=128**: the host answered.
  - **Request timed out**: no reply arrived. The host may be down, a firewall may drop ICMP, or a device on the path may be dropping packets.
  - **Destination host unreachable**: if the reply comes from your own address, your machine could not find the host on the local network (for example it had no ARP answer, or it has no route). If it comes from a router, that router has no route to the destination.
  - **TTL expired in transit**: a packet's hop limit reached zero before it arrived, which often means a routing loop.
- **TTL** (time to live) is a number that every router lowers by one. When it reaches zero the router discards the packet and sends back an error. `tracert` uses this on purpose: it sends packets with TTL 1, 2, 3 and so on, and each router that discards one reveals itself.
- A failed ping does not prove a host is down. Windows Defender Firewall blocks inbound echo requests by default on many profiles, and many networks block ICMP.
- A good test sequence moves outward: `127.0.0.1` (the TCP/IP stack on this machine), your own IP address, the default gateway, an address on another subnet, then a name.

### In practice
- Test outward from the machine:
  ```cmd
  ping 127.0.0.1
  ping 10.20.30.20
  ping 10.20.30.1
  ping 8.8.8.8
  ping www.example.com
  ```
  Where the sequence first fails tells you the layer. If `ping 8.8.8.8` works but `ping www.example.com` fails, the network is fine and the problem is DNS.
- Useful options: `ping -n 10 10.20.30.1` sends ten requests, `ping -t 10.20.30.1` pings until you press `Ctrl+C` (handy while you replug a cable), and `ping -4` or `ping -6` forces IPv4 or IPv6.
- Trace the path:
  ```cmd
  tracert -d 8.8.8.8
  ```
  `-d` skips the name lookup of each hop, which makes it faster. Each line is one router with three round-trip times. By default `tracert` stops after 30 hops, which you can change with `-h`.
- Read the output as a map. If the first hop is your gateway and the trace then shows `* * *` for every hop, the gateway is not forwarding, or a device after it drops the probes. If the trace stops at hop 3 every time, look at the router or firewall at hop 3 and the link after it.
- PowerShell equivalents: `Test-Connection 10.20.30.1 -Count 4` and `Test-NetConnection 8.8.8.8 -TraceRoute`. To see packet loss at every hop over time, `pathping -n 8.8.8.8` runs a trace and then measures each hop for a few minutes.

### Common mistakes
- Believing a timeout means the host is off. Check with a different test, such as `Test-NetConnection <host> -Port <port>`, before deciding.
- Reading `* * *` in the middle of a trace as a fault. Some routers do not answer the probes but still forward traffic. Only a trace that stops and never reaches the destination is a problem.
- Pinging by name and getting no result, then blaming the network. Ping the IP address to separate DNS from connectivity.
- Forgetting which machine you are on. A ping from your own PC tells you nothing about whether the server can reach the printer.

### Key terms
- **ICMP**: the Internet Control Message Protocol, used for echo requests, replies and error messages.
- **Round-trip time (RTT)**: how long a packet takes to go to a host and for the reply to return.
- **TTL**: the hop limit on an IP packet, lowered by one at each router.
- **Hop**: one router along the path.
- **Packet loss**: the share of packets that do not reach their destination.

## Lesson 3: ipconfig and nslookup

`ipconfig` shows and refreshes the IP settings of a machine. `nslookup` asks a DNS server a question and shows the answer. Between them you can tell whether a computer has the right address, the right gateway and a working way to turn names into addresses.

### Key ideas
- `ipconfig /all` shows, for every adapter: description, MAC address, whether DHCP is enabled, IPv4 and IPv6 addresses, subnet mask, default gateway, the DHCP server and lease times, and the DNS servers.
- What to look for:
  - **A 169.254.x.x address** (APIPA): the machine asked for an address with DHCP and got no answer.
  - **A wrong subnet** compared with the machines around it: it may have a static address left over from another network, or be on the wrong VLAN.
  - **No default gateway** (or a wrong one): local traffic works, anything beyond the subnet fails.
  - **Wrong DNS servers**: internet addresses work but names do not, or internal names do not resolve.
- DHCP and DNS cache commands:
  - `ipconfig /release` gives up the current DHCP lease, and `ipconfig /renew` asks for a new one.
  - `ipconfig /flushdns` clears the **DNS client cache**, and `ipconfig /displaydns` shows it.
  - `ipconfig /registerdns` makes the machine re-register its name and address in DNS.
- `nslookup` sends a query to a DNS server. With no server named it uses the one the adapter is configured with. It prints which server answered, so you can confirm you are talking to the one you expect.
- `nslookup` uses its own resolver code, not the Windows DNS client. It does not use the local cache or the `hosts` file, so its answer can differ from what an application sees. `Resolve-DnsName` is the PowerShell tool for the client's view.
- Common record types: **A** (name to IPv4 address), **AAAA** (name to IPv6), **CNAME** (alias), **MX** (mail server), **PTR** (address back to name) and **NS** (name server).

### In practice
- See the full configuration, or search it:
  ```cmd
  ipconfig /all
  ipconfig /all | findstr /i "IPv4 Gateway DNS DHCP"
  ```
- Fix a machine that kept a stale lease or a bad cached answer. Run these in an elevated prompt:
  ```cmd
  ipconfig /release
  ipconfig /renew
  ipconfig /flushdns
  ```
  `/release` cuts the machine's connection for a moment, so do not run it over a remote session on that same adapter.
- Look up a name, then ask a specific server:
  ```cmd
  nslookup hq-fs01.contoso.local
  nslookup hq-fs01.contoso.local 10.20.30.11
  nslookup -type=MX example.com
  nslookup 10.20.30.20
  ```
  The second command asks the DNS server `10.20.30.11` directly. If the first server fails and the second answers, the first server has a problem. The last command does a reverse lookup, which needs a PTR record.
- PowerShell equivalents:
  ```powershell
  Get-NetIPConfiguration
  Resolve-DnsName hq-fs01.contoso.local -Type A
  Resolve-DnsName hq-fs01.contoso.local -Server 10.20.30.11
  Get-DnsClientCache
  Clear-DnsClientCache
  ```
- An example diagnosis: a warehouse PC shows `IPv4 Address: 10.20.30.77`, mask `255.255.255.0` and gateway `10.20.40.1`. The gateway is outside the machine's own subnet, so Windows cannot send traffic to it, and everything beyond the subnet fails. Correct the gateway to `10.20.30.1`.

### Common mistakes
- Looking only at the IP address. The mask, the gateway and the DNS servers cause just as many faults.
- Running `ipconfig /renew` when the machine has a static address. A static address has no lease to renew.
- Trusting `nslookup` alone. It can succeed while the application still fails because of a stale cache entry or a `hosts` file entry. Check `Resolve-DnsName`, `ipconfig /displaydns` and `C:\Windows\System32\drivers\etc\hosts` as well.
- Forgetting that a name can resolve to the wrong address. A successful lookup is not the same as the right answer: compare the address with what you expect.

### Key terms
- **DHCP lease**: the loan of an IP address and settings from a DHCP server for a set time.
- **APIPA**: the `169.254.0.0/16` address Windows picks when no DHCP server answers.
- **DNS client cache**: answers the machine has recently received and keeps for reuse.
- **Forward lookup**: name to address. A **reverse lookup** is address to name.
- **DNS record**: one entry in a zone, such as an A or MX record.

## Lesson 4: netstat and open connections

When the network path is fine but a service still does not work, you need to see what the machine itself is listening on and who it is talking to. `netstat` lists network connections and listening ports. It answers two questions: is the service actually listening, and what is connected to it?

### Key ideas
- A **listening** port is a service waiting for connections. An **established** connection is a live conversation between a local address and port and a remote address and port.
- Each TCP connection moves through states. The ones you will see most:
  - `LISTENING`: waiting for incoming connections.
  - `ESTABLISHED`: connected and exchanging data.
  - `SYN_SENT`: this machine sent a connection request and is waiting for an answer. Many of these stuck in this state usually mean the remote host or a firewall is not answering.
  - `TIME_WAIT`: a recently closed connection that the system keeps briefly. It is normal.
  - `CLOSE_WAIT`: the other side closed the connection and the local program has not. A growing pile of these can point to a faulty application.
- Useful options: `-a` shows all connections and listening ports, `-n` shows numbers instead of names (faster and clearer), `-o` adds the **process ID** (PID) that owns each connection, `-b` shows the program name (needs an elevated prompt), `-p tcp` limits to one protocol, `-r` shows the routing table and `-s` shows statistics per protocol.
- A listening address matters. `0.0.0.0` (or `[::]`) means the service listens on all addresses. `127.0.0.1` means only this machine can connect to it, which is a common reason a service works locally but not from other computers.
- Seeing a port listening does not prove a remote client can reach it. The Windows firewall, a network firewall or a wrong address can still block it.

### In practice
- List listening ports and connections with their owning process IDs:
  ```cmd
  netstat -ano
  netstat -ano | findstr :445
  netstat -ano | findstr ESTABLISHED
  ```
- Turn a PID into a program name:
  ```cmd
  tasklist /fi "pid eq 4"
  ```
  In PowerShell: `Get-Process -Id 4`. (PID 4 is the Windows kernel process, which owns the SMB listener on port 445.)
- The PowerShell versions return objects you can filter:
  ```powershell
  Get-NetTCPConnection -State Listen |
    Sort-Object LocalPort |
    Select-Object LocalAddress, LocalPort, OwningProcess
  Get-NetTCPConnection -RemotePort 443 -State Established
  Get-NetUDPEndpoint | Select-Object LocalAddress, LocalPort, OwningProcess
  ```
- Check the routing table and the default route:
  ```cmd
  netstat -r
  route print
  ```
  The `0.0.0.0` line is the default route. If it points at a gateway outside the machine's subnet, or is missing, traffic cannot leave the network.
- Example diagnosis: users cannot open a file share on HQ-FS01. From another machine, `Test-NetConnection 10.20.30.20 -Port 445` fails. On the server, `netstat -ano | findstr :445` shows no `LISTENING` line, so the file sharing service is not running. If it does show `LISTENING` and the port still fails remotely, look at the firewall rule for File and Printer Sharing.

### Common mistakes
- Forgetting `-n`. Without it `netstat` tries to resolve every address to a name and can look frozen.
- Running `netstat -b` without administrator rights. It needs an elevated prompt.
- Treating every unfamiliar connection as an attack. Look up the process first: most connections are updates, directory services and browsers. Do check ones that point to unknown programs or addresses, and report anything suspicious through your normal security process.
- Reading `LISTENING` on `127.0.0.1` as "the service is available to the network".

### Key terms
- **Port**: a number that selects a service on a host.
- **Socket**: one end of a connection, an address plus a port.
- **Connection state**: where a TCP connection is in its life, such as `ESTABLISHED`.
- **PID**: the process ID, the number Windows gives each running process.
- **Routing table**: the list of networks a machine knows and the next hop for each.

## Lesson 5: Packet captures with a protocol analyzer

The tools so far show results. A **packet capture** shows the actual packets on the wire, so you can see what a machine sent, what came back and what never did. A **protocol analyzer** such as **Wireshark** records packets and decodes them into protocols you can read. Reach for it when the simpler tools disagree or cannot explain what is happening.

### Key ideas
- A capture records the frames that pass through a network adapter. A normal switch only sends a machine its own traffic, broadcasts and multicasts, so a capture on your PC shows your PC's conversations. To see other devices' traffic you need a mirrored (SPAN) port on the switch or a capture on the device itself.
- **Wireshark** is a free, widely used analyzer from a third party, not part of Windows. On Windows it uses a capture driver (Npcap) installed with it. Install it only from the official project site, and only on machines where your organisation allows it.
- **Capture only with permission.** A capture can contain passwords, session data and personal information, especially from protocols that send data in clear text. Capture only on networks you are authorised to monitor, keep the file secure and delete it when the case is closed.
- **Capture filters** limit what is recorded (for example `host 10.20.30.20`). **Display filters** limit what is shown from a capture you already have. Display filters are the ones you will use most. Examples: `ip.addr == 10.20.30.20`, `tcp.port == 445`, `dns`, `icmp`, `arp`.
- Patterns worth knowing:
  - **TCP handshake:** a healthy connection starts with SYN, then SYN-ACK, then ACK. Repeated SYNs with no SYN-ACK mean the request is not getting an answer.
  - **DNS:** a query, then a response. A query with no response points at the DNS server or the path to it. A response with an error code, such as NXDOMAIN, means the name does not exist.
  - **ARP:** "who has 10.20.30.1?" followed by a reply. Requests with no reply mean the machine cannot find the host on its local network.
  - **DHCP:** Discover, Offer, Request, Acknowledge. Discovers with no Offer mean no DHCP server is reachable.
  - **TCP reset (RST):** the other side actively refused or ended the connection, which differs from silence.
- Windows also has built-in capture tools. `pktmon` (Packet Monitor) and `netsh trace` can capture without installing anything, which is useful on servers where you may not install extra software.

### In practice
- Reproduce a failure and look at the first packets. Open Wireshark, choose the active adapter and start the capture. Run the failing action, for example `nslookup hq-fs01.contoso.local`, then stop the capture.
- Apply a display filter and read the conversation:
  ```text
  dns
  ip.addr == 10.20.30.20 && tcp.port == 445
  tcp.flags.syn == 1 && tcp.flags.ack == 0
  ```
  The last filter shows only connection attempts, so you can see which ones got no reply.
- Match what you see with what the earlier tools told you:
  - `ping` times out but the capture shows echo requests leaving and nothing returning: the problem is on the path or at the destination, not on your machine.
  - `nslookup` fails and the capture shows a DNS query with no response from `10.20.30.10`: the DNS server or the route to it is at fault.
  - An SMB connection attempt gets a SYN-ACK, then a reset: something is listening, but it is refusing the connection.
- A built-in capture on a server, from an elevated prompt:
  ```cmd
  pktmon start --capture
  pktmon stop
  pktmon list
  ```
  Or:
  ```cmd
  netsh trace start capture=yes tracefile=C:\Temp\trace.etl maxsize=256
  netsh trace stop
  ```
  `netsh trace` writes an `.etl` file that you open with a compatible analyzer. Keep captures short and filter them: a busy server fills a disk quickly.
- Finish the ticket with what you found: the layer where it failed, the evidence (the command output or capture lines), the setting you changed and the test that proved it was fixed.

### Common mistakes
- Capturing for minutes on a busy network and then not knowing where to look. Capture while you reproduce the problem, and filter.
- Capturing on the wrong adapter, or on a switch port that never carries the traffic you want.
- Forgetting that encrypted traffic (HTTPS, SMB encryption) hides its contents. A capture still shows addresses, ports and timing, which is often enough.
- Sharing a capture file by email or chat without checking what is in it.
- Reaching for a capture first. Most faults are solved by `ipconfig`, `ping` and DNS checks in minutes.

### Key terms
- **Packet capture**: a recording of the packets on a network interface.
- **Protocol analyzer**: software that captures packets and decodes them by protocol. Wireshark is one.
- **Display filter**: a rule that limits which captured packets are shown.
- **SPAN port**: a switch port that receives a copy of traffic from other ports, for monitoring.
- **TCP handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
