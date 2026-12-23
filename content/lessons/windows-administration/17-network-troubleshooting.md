# Module 17: Network Troubleshooting

## Lesson 1: A layered troubleshooting approach

"The network is down" is the most common sentence a help desk hears, and it is not a diagnosis. It is a symptom, and a dozen different faults can produce it: a loose cable, a missing IP address, a wrong gateway, a DNS server that has stopped answering, a service that is not running. A layered approach turns that vague symptom into a short series of yes-or-no questions, each answered by one tool. You stop at the first "no", and that is where the fault is. By the end of this lesson you will be able to describe a problem precisely, test in a sensible order, and record what you did so someone else can follow it.

### Start by describing the problem exactly

Before you touch a keyboard, find out four things: who is affected, what exactly they cannot reach, when it started, and what changed. The answers narrow the search more than any tool. Compare two reports. "The internet is broken" tells you nothing. "Everyone in the warehouse cannot reach the file server or the internet, but the office is fine, and it began after the switch was moved this morning" points straight at something the warehouse shares, such as one switch, a VLAN (a separate virtual network on a switch), a gateway setting or a DHCP scope. A single user with the same complaint points the other way, at that user's PC, cable or account. Only after you have this picture do you start testing, and you will choose better tests for it.

Ask what still works. A user who can open a web page by typing an IP address but not a name has told you most of the diagnosis already. Ask what changed: new equipment, a Windows update, a moved cable and a changed password are all common triggers. Throughout this module we follow one example. A Windows PC at 10.20.30.20 sits behind a gateway at 10.20.30.1, uses a DNS server at 10.20.30.53, and users say they cannot open the company's intranet page.

### Test from the bottom up

Module 16 taught you that a network conversation passes through layers, from the physical link up to the application. Troubleshooting uses the same layers as a checklist, starting at the bottom, because a fault low down breaks everything above it. Testing the application first when the cable is unplugged wastes time. Work through these six questions in order:

1. **Link.** Is the network adapter enabled and connected, with a cable plugged in or a Wi-Fi connection up?
2. **Address.** Does the machine have a valid IP address, subnet mask, default gateway and DNS server? An address starting `169.254` means it asked a DHCP server for an address and got no answer.
3. **Local network.** Can it reach its default gateway, the router that leads off its own subnet?
4. **Remote network.** Can it reach an address beyond the gateway, using an IP address and no name?
5. **Name resolution.** Does DNS, the service that turns names into addresses, give the right address for a name?
6. **Service.** Does the port the application uses answer, and does the application itself work?

Follow the diagram below. The PC tests outward: its own address, the gateway, then an internet address, all of which succeed. Then it looks up a name and gets no answer. Because the numbered tests before it passed, the network path is fine, and the fault is in name resolution. That conclusion took four tests, with no guessing and no restarting of servers.

{{visual:windows-ping-outward}}

Notice why step 4 uses an address and not a name. If you test with a name and it fails, you cannot tell whether the network is down or DNS is down. Testing with an IP address first removes DNS from the question, and then testing the name adds it back on its own.

### Divide, change one thing, and write it down

Three habits turn testing into reliable work. The first is **divide and conquer**: compare the broken machine with a working one on the same network. Whatever differs between the two, such as the address, the gateway or the switch port, is the likely cause. The comparison is often faster than any amount of theory.

The second habit is to change one thing at a time and retest after each change. If you change the DNS server, the gateway and the adapter settings together and it starts working, you do not know which change fixed it, and you may have broken something that nobody has noticed yet. One change followed by one test is slower per step and much faster overall.

The third is to keep notes while you work. Write each test and its result with the time. The notes are your evidence if someone asks why you replaced a cable, the handover if you must pass the problem to another technician (called **escalation**), and the closing text of the ticket. A ticket that says "fixed" teaches nobody anything. A ticket that says what was wrong, the evidence, and the change that fixed it helps the next person who sees the same symptom.

### In practice
- Run the same few commands, in this order, on the machine that has the problem:

```powershell
Get-NetAdapter | Select-Object Name, Status, LinkSpeed
Get-NetIPConfiguration
Test-Connection 10.20.30.1 -Count 2
Test-Connection 203.0.113.8 -Count 2
Resolve-DnsName intranet.contoso.local
Test-NetConnection intranet.contoso.local -Port 443
```

- `Get-NetAdapter` shows each adapter and whether its `Status` is `Up` or `Disconnected`. `Get-NetIPConfiguration` shows the address, gateway and DNS servers. `Test-Connection` sends pings. `Resolve-DnsName` asks DNS for an address. `Test-NetConnection -Port` tries to open a TCP port, which is the service test. The next lessons teach the older command-line tools for the same questions.
- Read the results as a path. A `Disconnected` adapter: check the cable and the switch port. A `169.254` address: DHCP did not answer. The gateway answers but nothing beyond does: look at the gateway, its route or a firewall. The IP address works and the name fails: look at DNS. The name resolves and ping works but the port fails: look at the service and the firewall on the server.
- Keep a simple log as you go:

```text
09:12  Warehouse PC WH-PC04: adapter connected, IP 169.254.37.8  -> no DHCP lease
09:15  Gateway 10.20.40.1 not reachable from WH-PC04
09:20  Warehouse switch port uplink down -> reseated cable
```

### Common mistakes
- Jumping straight to the tool you know best, such as rebooting the server, before checking the first layer.
- Testing with a name first, so a failure cannot be placed in the network or in DNS.
- Changing several settings at once, or fixing one machine without finding out why the others are fine.
- Closing the ticket without recording what was wrong and what you changed.

### Key ideas
- Describe the problem exactly: who, what, when and what changed.
- Test bottom-up: link, address, gateway, remote address, name, service. Stop at the first failure.
- Compare a broken machine with a working one.
- Change one thing at a time and retest.
- Keep notes of every test and result.

### Key terms
- **Symptom**: what the user sees. The **cause** is the fault that produces it.
- **Bottom-up troubleshooting**: testing from the physical link upward and stopping at the first failure.
- **Baseline**: a known-good result you compare against, such as a working machine on the same network.
- **Escalation**: passing a problem you cannot fix, with your notes, to someone with more access or knowledge.

## Lesson 2: ping and tracert

When the first layers look healthy, you need to ask a simple question: can this machine reach that one? `ping` answers it. `tracert` goes further and shows the path between two machines, one router at a time. Together they test the network layer, which is the layer that moves packets between networks, and they tell you whether you can reach your gateway, whether you can reach a remote network and where a path stops.

### How ping works

`ping` sends a small message called an **ICMP echo request** to a target and waits for an **echo reply**. ICMP, the Internet Control Message Protocol, is the part of the network layer that carries test and error messages. The target's network stack is expected to answer, so the reply proves that the packet reached the target and came back, and the time between sending and receiving, the **round-trip time**, is shown in milliseconds.

A successful ping looks like this:

```text
Reply from 10.20.30.1: bytes=32 time<1ms TTL=64
```

It names the machine that replied, the size of the message, the round-trip time, and the **TTL**. TTL stands for time to live. Every router that forwards a packet lowers its TTL by one, and a router that sees it reach zero discards the packet. Its purpose is to stop a packet that is stuck in a routing loop from circulating forever. Operating systems start TTL at different values, commonly 128 for Windows and 64 for Linux and many network devices, so the number you see is the starting value minus the routers crossed.

### Reading the failures

A ping that fails gives different messages, and each points somewhere different.

**Request timed out** means no reply arrived in time. The target may be off, a firewall may be dropping the request or the reply, or a device on the path may be failing. This message alone does not say which.

**Destination host unreachable** needs reading carefully. If the message comes from your own IP address, your machine could not find the host on its local network, usually because it got no answer to its request for the host's hardware address, or because it has no route. If it comes from a router's address, that router has no route to the destination. Looking at who sent the message tells you which device to examine.

**TTL expired in transit** means the packet's TTL reached zero before it arrived. That often means a routing loop, in which two routers each think the other is the way to the destination.

One more point prevents wasted hours. A failed ping does not prove a host is down. Windows Defender Firewall blocks incoming echo requests by default on some network profiles, and many networks drop ICMP on purpose. A server that is fine can refuse to answer ping.

### Testing outward

Use ping as the lesson 1 checklist suggests: test in order, from near to far, so the first failure shows where the fault begins. Our PC at 10.20.30.20 starts with its own loopback address, `127.0.0.1`, which tests the TCP/IP software on the machine itself. Then its own address, the default gateway 10.20.30.1, and an address on another network such as 203.0.113.8. Last comes a name, `www.example.com`. If the first four succeed and the last fails, the network works and the problem is DNS. If the gateway fails, nothing beyond it can work, and the fault is between the PC and the gateway.

### How tracert finds the path

`tracert` answers a different question: if packets are not arriving, where do they stop? It uses TTL on purpose. It sends the first probe with TTL 1, so the first router lowers it to zero, discards it and sends back an ICMP "time exceeded" message. That reply reveals the first router's address. Then `tracert` sends TTL 2, which gets past the first router and is discarded by the second, and so on. Each line of output is one router, called a **hop**, with three round-trip times, because three probes are sent per hop. By default it gives up after 30 hops.

Reading the output is like reading a map. If the first hop is your gateway and every later line shows `* * *`, which means no reply, then the gateway or a device beyond it is not forwarding. If the trace stops at the same hop every time, look at the router or firewall at that hop and at the link after it. Be careful, though. Some routers do not answer the probes but still forward traffic, so `* * *` in the middle of a trace that goes on to reach the destination is not a fault. Only a trace that stops and never arrives is a problem.

### In practice
- Test outward from the PC:

```cmd
ping 127.0.0.1
ping 10.20.30.20
ping 10.20.30.1
ping 203.0.113.8
ping www.example.com
```

  Where the sequence first fails tells you the layer. If `ping 203.0.113.8` works but `ping www.example.com` fails, the network is fine and DNS is not.
- Useful options: `ping -n 10 10.20.30.1` sends ten requests, `ping -t 10.20.30.1` pings until you press `Ctrl+C` (handy while you replug a cable), and `ping -4` or `ping -6` forces IPv4 or IPv6.
- Trace the path with `tracert -d 203.0.113.8`. The `-d` option skips the name lookup of each hop, which makes it faster. `-h 15` changes the maximum number of hops.
- PowerShell has equivalents: `Test-Connection 10.20.30.1 -Count 4` and `Test-NetConnection 203.0.113.8 -TraceRoute`. To measure packet loss at every hop over several minutes, `pathping -n 203.0.113.8` runs a trace and then tests each hop.
- If ping times out, try a different test before deciding the host is down: `Test-NetConnection 10.20.30.50 -Port 445` checks the file-sharing port directly.

### Common mistakes
- Believing a timeout means the host is off.
- Reading `* * *` in the middle of a trace as the fault.
- Pinging by name, getting no result, and blaming the network. Ping the IP address to separate DNS from connectivity.
- Forgetting which machine you are on. A ping from your PC tells you nothing about whether the server can reach the printer.

### Key ideas
- `ping` sends an ICMP echo request and reports whether and how fast a reply came back.
- Each failure message points somewhere different. Look at which address sent it.
- A failed ping does not prove the host is down, because firewalls may block ICMP.
- Test outward: loopback, own address, gateway, remote address, name.
- `tracert` uses increasing TTL values to list each router on the path.

### Key terms
- **ICMP**: the Internet Control Message Protocol, used for echo requests, replies and error messages.
- **Round-trip time (RTT)**: how long a packet takes to go to a host and for the reply to return.
- **TTL**: the hop limit on an IP packet, lowered by one at each router.
- **Hop**: one router along the path.
- **Packet loss**: the share of packets that do not reach their destination.

## Lesson 3: ipconfig and nslookup

Ping tells you whether you can reach something, but it cannot tell you whether the machine is configured correctly in the first place. `ipconfig` shows and refreshes the IP settings of a machine. `nslookup` asks a DNS server a question and shows what it says. Between them you can tell whether a computer has the right address, the right gateway and a working way to turn names into addresses, which are layers 2 and 5 of the checklist from lesson 1.

### Reading ipconfig /all

Typing `ipconfig` alone shows a short summary. The command you will use most is `ipconfig /all`, which lists, for every adapter, its description, its MAC address (the hardware address burned into the card), whether DHCP is enabled, the IPv4 and IPv6 addresses, the subnet mask, the default gateway, the DHCP server and the lease times, and the DNS servers.

Read it like a checklist, looking for four problems. First, an address starting `169.254` is **APIPA**, automatic private addressing. A Windows machine configured for DHCP that gets no answer from a DHCP server gives itself an address in that range, so you know DHCP failed even before you open the server. Second, a wrong subnet: if the PCs around it use 10.20.30.x and this one shows 10.20.40.x, it may have a static address left over from another network or sit on the wrong VLAN. Third, a missing or wrong default gateway: traffic inside the subnet works and anything beyond fails. Fourth, wrong DNS servers: internet addresses work but names do not, or internal names do not resolve.

The gateway has to be inside the machine's own subnet, because the machine reaches it directly. Take a warehouse PC with address 10.20.30.77, mask 255.255.255.0 and gateway 10.20.40.1. The mask says the local network is 10.20.30.0 to 10.20.30.255. The gateway is outside it, so Windows cannot send anything to it, and nothing beyond the local subnet works. The fix is to correct the gateway to 10.20.30.1.

### Refreshing the lease and the DNS cache

Several `ipconfig` options change state, not just show it. `ipconfig /release` gives up the machine's current DHCP lease, and `ipconfig /renew` asks the DHCP server for a new one. A **lease** is the loan of an address and settings for a set time. These only matter for a machine that gets its address from DHCP. A static address has no lease, so renewing does nothing. Release cuts the connection for a moment, so never run it in a remote session over the same adapter.

Windows also remembers recent DNS answers in the **DNS client cache**, so it need not ask again. That saves time but means a stale answer can persist after the server's record is fixed. `ipconfig /displaydns` shows the cache and `ipconfig /flushdns` clears it. `ipconfig /registerdns` makes the machine register its own name and address with DNS again, which helps when other computers cannot find it by name.

### Why the gateway and DNS settings are separate

Beginners often assume that one broken setting breaks everything, but the pieces do different jobs, which is why you can read symptoms. The address and mask decide what is local. The gateway decides where everything else goes. DNS decides how names become addresses. A PC with a correct address and gateway but a wrong DNS server can reach 203.0.113.8 and cannot open `www.example.com`, which is just the result in the lesson 1 diagram. Matching the symptom to the setting saves you from changing the wrong one.

### Asking DNS directly with nslookup

`nslookup` sends a query to a DNS server and prints the reply. Its first lines show which server answered, so you can confirm you are talking to the one you meant. With no server named it uses the one in the adapter's settings, and you can name another as a second argument. That is a powerful test: if the PC's configured server gives no answer but another server answers, the first server has the problem.

Records come in types. An **A** record maps a name to an IPv4 address, **AAAA** does the same for IPv6, **CNAME** is an alias, **MX** names a mail server, **NS** names a name server and **PTR** maps an address back to a name, which is called a reverse lookup. Choose one with `-type=`.

There is a catch you must know. `nslookup` uses its own resolver, not the Windows DNS client that applications use. It ignores the DNS client cache and the `hosts` file at `C:\Windows\System32\drivers\etc\hosts`. So `nslookup` can succeed while an application still fails because of a stale cache entry or a hosts-file line. For the answer an application would actually get, use PowerShell's `Resolve-DnsName`.

### In practice
- Users cannot open `intranet.contoso.local` from the PC at 10.20.30.20. Pings to the gateway and to 203.0.113.8 work. See the configuration, or search it:

```cmd
ipconfig /all
ipconfig /all | findstr /i "IPv4 Gateway DNS DHCP"
```

- Ask the configured DNS server, then ask a specific one:

```cmd
nslookup intranet.contoso.local
nslookup intranet.contoso.local 10.20.30.54
nslookup -type=MX example.com
nslookup 10.20.30.50
```

  If the first server times out and the one at 10.20.30.54 answers, server 10.20.30.53 is the fault. The last command is a reverse lookup and needs a PTR record.
- Clear a stale answer and renew the lease from an elevated prompt:

```cmd
ipconfig /release
ipconfig /renew
ipconfig /flushdns
```

- PowerShell equivalents: `Get-NetIPConfiguration`, `Resolve-DnsName intranet.contoso.local -Type A`, `Resolve-DnsName intranet.contoso.local -Server 10.20.30.54`, `Get-DnsClientCache` and `Clear-DnsClientCache`.
- If the name resolves but to the wrong address, compare the address with what you expect, and check `ipconfig /displaydns` and the hosts file for an old entry.

### Common mistakes
- Looking only at the IP address. The mask, the gateway and the DNS servers cause just as many faults.
- Running `ipconfig /renew` on a machine with a static address.
- Trusting `nslookup` alone, because it skips the cache and the hosts file.
- Treating any answer as the right answer. A name can resolve to the wrong address.

### Key ideas
- `ipconfig /all` shows address, mask, gateway, DHCP and DNS settings. A `169.254` address means DHCP failed.
- The default gateway must be inside the machine's own subnet.
- `/release` and `/renew` refresh a DHCP lease. `/flushdns` clears cached DNS answers.
- `nslookup` queries a chosen DNS server but ignores the client cache and the hosts file.
- `Resolve-DnsName` shows what applications would get.

### Key terms
- **DHCP lease**: the loan of an IP address and settings from a DHCP server for a set time.
- **APIPA**: the `169.254.0.0/16` address Windows picks when no DHCP server answers.
- **DNS client cache**: answers the machine has recently received and keeps for reuse.
- **Forward lookup**: name to address. A **reverse lookup** is address to name.
- **DNS record**: one entry in a zone, such as an A or MX record.

## Lesson 4: netstat and open connections

Suppose the network path is clean, addresses are right and DNS answers, yet a service still does not respond. Now the question moves from the network to the machine itself: is the service actually waiting for connections, and who is connected to it? `netstat` lists a machine's network connections and listening ports, and it is the tool for exactly those two questions.

### Ports, listening and connections

An IP address picks out a computer, but a computer runs many services at once. A **port** is a number that picks out one service on that computer: 443 for HTTPS, 445 for file sharing (SMB) and 3389 for Remote Desktop, for example. A service that is ready to accept connections is **listening** on its port, like a shop with the door open. When a client connects, the pair of ends, each an address plus a port, is a live **connection**. Each end is called a **socket**.

Therefore a service that is stopped, crashed or misconfigured is not listening, and every attempt to connect fails even though pings succeed. This is why ping success proves nothing about a service. The two questions to ask are "is it listening?" on the server and "can the client reach that port?" from the client. `netstat` answers the first.

### Reading netstat output

The most useful form is `netstat -ano`. Each line shows the protocol, the local address and port, the foreign (remote) address and port, the state, and the **PID**, the process ID Windows gives every running program. The options mean: `-a` shows all connections and listening ports, `-n` shows numbers instead of resolving names (much faster and less confusing), and `-o` adds the PID. `-b` shows the program name instead but needs an elevated prompt. `-p tcp` limits output to one protocol, `-r` shows the routing table and `-s` shows statistics per protocol.

A TCP connection passes through states. The ones you will meet most:

| State | Meaning |
| --- | --- |
| `LISTENING` | Waiting for incoming connections |
| `ESTABLISHED` | Connected and exchanging data |
| `SYN_SENT` | This machine asked to connect and is waiting for an answer |
| `TIME_WAIT` | A recently closed connection kept briefly; normal |
| `CLOSE_WAIT` | The other side closed and the local program has not yet |

Many connections stuck in `SYN_SENT` usually mean the remote host or a firewall is not answering. A growing pile in `CLOSE_WAIT` can point to a faulty application that never closes its end.

Pay attention to the listening address. `0.0.0.0` or `[::]` means the service listens on every address of the machine. `127.0.0.1` means only the machine itself can connect, which explains the familiar case of a service that works when you test on the server and is unreachable from anywhere else. And remember the limit: a port showing `LISTENING` proves the service is ready, not that a remote client can get there. A firewall or a wrong address can still block it.

### Why the state column helps you place the fault

The state tells you which side is silent. Imagine the PC at 10.20.30.20 tries to reach the file server at 10.20.30.50. On the PC, `netstat -ano` shows a connection to 10.20.30.50:445 stuck in `SYN_SENT`. The PC asked and never heard back, so look at the path and the server's firewall. If instead the PC's line says `ESTABLISHED` and the application still hangs, the connection exists and the fault is higher up, in the application or its permissions. On the server, a client that appears as `ESTABLISHED` proves the network path worked at least once.

### From a port to a program

A PID by itself is just a number. Turn it into a program name with `tasklist /fi "pid eq 4"` or, in PowerShell, `Get-Process -Id 4`. PID 4 is the Windows kernel, which owns the file-sharing listener on port 445. This step matters when you are asked "what is using port 8080?" or when an unfamiliar connection needs checking.

The PowerShell commands return objects you can sort and filter. `Get-NetTCPConnection` lists TCP connections, `Get-NetUDPEndpoint` lists UDP ports, and both include the `OwningProcess`, which is the PID. Filtering is easier than searching text.

### Reading the routing table

`netstat -r` and `route print` show the routing table, which is the list of networks the machine knows and the next hop for each. The line for `0.0.0.0` is the **default route**, the path used for any destination not listed elsewhere. If it points at a gateway outside the machine's own subnet, or is missing, traffic cannot leave the network, which is what lesson 3's example produced. You can also see here which adapter and which address Windows will use to send traffic to a given network, which helps on a server with several network cards when traffic leaves by the wrong one.

### In practice
- Users cannot open a file share on HQ-FS01 at 10.20.30.50. Pings work. From another machine, `Test-NetConnection 10.20.30.50 -Port 445` fails. On the server, check the listener:

```cmd
netstat -ano | findstr :445
```

  No `LISTENING` line means the file-sharing service is not running. If it does show `LISTENING` and the port still fails remotely, look at the firewall rule for File and Printer Sharing.
- List what listens on a server and who owns it:

```powershell
Get-NetTCPConnection -State Listen |
  Sort-Object LocalPort |
  Select-Object LocalAddress, LocalPort, OwningProcess
Get-NetTCPConnection -RemotePort 443 -State Established
```

- Name a process: `tasklist /fi "pid eq 4"` or `Get-Process -Id 4`.
- Check the default route with `route print` and find the `0.0.0.0` line.
- If you see an unfamiliar connection, look up the process first. Most connections are updates, directory services and browsers. Report anything that points to unknown programs through your normal security process.

### Common mistakes
- Forgetting `-n`, so `netstat` tries to resolve every address and looks frozen.
- Running `netstat -b` without administrator rights.
- Treating every unfamiliar connection as an attack.
- Reading `LISTENING` on `127.0.0.1` as "the service is available to the network".

### Key ideas
- A service must be listening on its port before anyone can connect. Ping success does not show this.
- `netstat -ano` lists connections, states and the PID of each owner.
- The listening address decides who can connect: `0.0.0.0` is everyone, `127.0.0.1` is only the machine.
- Match a PID to a program with `tasklist` or `Get-Process`.
- The default route in the routing table is the way out of the subnet.

### Key terms
- **Port**: a number that selects a service on a host.
- **Socket**: one end of a connection, an address plus a port.
- **Connection state**: where a TCP connection is in its life, such as `ESTABLISHED`.
- **PID**: the process ID, the number Windows gives each running process.
- **Routing table**: the list of networks a machine knows and the next hop for each.

## Lesson 5: Packet captures with a protocol analyzer

The earlier tools report results: a reply, a lost packet, a listening port. Sometimes they disagree, or a result cannot be explained, and you need to see what actually crossed the wire. A **packet capture** records the real packets leaving and arriving at a network adapter. A **protocol analyzer** such as Wireshark decodes them into protocols you can read. This lesson shows when to capture, what a healthy conversation looks like, and how to spot the missing step in a failed one.

### What a capture is, and the rules for using one

A capture records the frames that pass through an adapter. On a normal switched network, a PC receives its own traffic plus broadcasts and multicasts, so a capture on your PC shows your PC's conversations. To see other devices' traffic, you need a mirrored port, also called a **SPAN port**, on the switch, which sends a copy of traffic from other ports to yours, or a capture on the device itself.

**Wireshark** is a free third-party analyzer, not part of Windows. On Windows it relies on a capture driver, Npcap, installed with it. Install it only from the official project site and only where your organisation allows it.

Capturing carries a responsibility. A capture can contain passwords, session data and personal information, especially from protocols that send data unencrypted. Capture only on networks you are authorised to monitor, keep the file secure and delete it when the case is closed.

### Filters keep a capture readable

A busy network produces thousands of packets a second, so you must narrow them. **Capture filters** limit what is recorded, for example `host 10.20.30.20`. **Display filters** limit what is shown from a capture you already have, and you will use these most because they can be changed without recapturing. Examples: `ip.addr == 10.20.30.20`, `tcp.port == 445`, `dns`, `icmp`, `arp`. The best approach is to start the capture, reproduce the failure once, stop at once, and then filter. A short capture of one failing action holds a few dozen packets you can read in full, while a ten-minute capture of a busy network holds a million, and the one packet you need is lost among them. Note the time you pressed Enter on the failing command, so you can find that moment in the capture.

### Patterns worth recognising

Each protocol has a normal conversation, and the fault is usually the step that is missing. Learn the healthy version first, because you cannot spot a gap in something you have never seen complete.

A **TCP connection** opens with three packets, called the handshake. The client sends a SYN, which asks to connect. The server answers with a SYN-ACK, which agrees. The client sends an ACK, and data can flow. If you see the client send SYN again and again with no SYN-ACK, the request is getting no answer: a firewall may be dropping it, or the server may be unreachable. If the SYN is answered by a **RST**, a reset, the server was reachable but actively refused, which usually means nothing is listening on that port. These two look the same to a user, who just sees "cannot connect", but they have different causes and different fixes, and only the capture separates them.

**DNS** is one query and one response. A query that goes out to 10.20.30.53 with no response points at the DNS server or the path to it. A response carrying an error code such as NXDOMAIN, which means the name does not exist, shows that DNS is working and the name is wrong or missing from the zone.

**ARP** is how a machine finds the hardware address of another machine on its own subnet. It broadcasts "who has 10.20.30.1?" and the owner replies. Requests that never get a reply mean the machine cannot find that host locally, which matches the "Destination host unreachable" from your own address that you met in the ping lesson.

**DHCP** is four steps: Discover, Offer, Request, Acknowledge. A client sending Discover again and again with no Offer cannot reach any DHCP server, which is exactly the situation that leaves a PC with a `169.254` address.

### Capturing without installing anything

On a server you often may not install extra software. Windows includes two capture tools. `pktmon`, Packet Monitor, starts and stops a capture from an elevated prompt. `netsh trace` records to an `.etl` trace file. Both are lighter-weight than a graphical analyzer, and the saved file can be converted or opened in a compatible tool for reading. Keep such captures short and filtered, because a busy server fills a disk quickly. Remember too that these tools add load to the machine they run on, so start them just before you reproduce the problem and stop them as soon as you have it.

### In practice
- A user at 10.20.30.20 cannot open `intranet.contoso.local`. Start Wireshark on the active adapter, then run `nslookup intranet.contoso.local`, then stop. Filter with `dns`. If you see queries going to 10.20.30.53 with no responses, the DNS server or the route to it is at fault. If a response with NXDOMAIN comes back, the name is wrong or missing from DNS.
- Show only connection attempts, so you can see which got no reply:

```text
tcp.flags.syn == 1 && tcp.flags.ack == 0
ip.addr == 10.20.30.50 && tcp.port == 445
```

- Match the capture with earlier tools. `ping` times out and the capture shows echo requests leaving and nothing returning: the problem is on the path or at the destination, not on your machine. An SMB attempt gets a SYN-ACK and then a reset: something is listening but refusing.
- A built-in capture from an elevated prompt:

```cmd
pktmon start --capture
pktmon stop
```

  or:

```cmd
netsh trace start capture=yes tracefile=C:\Temp\trace.etl maxsize=256
netsh trace stop
```

  `maxsize=256` limits the trace file to 256 MB.
- Finish the ticket with the layer where it failed, the evidence, the setting you changed and the test that proved the fix.

### Common mistakes
- Capturing for minutes on a busy network, then not knowing where to look.
- Capturing on the wrong adapter, or on a port that never carries the traffic you want.
- Forgetting that encryption hides contents. A capture still shows addresses, ports and timing, which is often enough.
- Sharing a capture file by email or chat without checking what is in it.
- Reaching for a capture first. Most faults yield to `ipconfig`, `ping` and DNS checks in minutes.

### Key ideas
- A capture shows what really crossed the wire, so it settles disagreements between tools.
- Capture only with permission and protect the file.
- Capture while you reproduce the problem, then use display filters.
- Learn the normal TCP, DNS, ARP and DHCP conversations. The fault is the missing step.
- `pktmon` and `netsh trace` capture without installing software.

### Key terms
- **Packet capture**: a recording of the packets on a network interface.
- **Protocol analyzer**: software that captures packets and decodes them by protocol. Wireshark is one.
- **Display filter**: a rule that limits which captured packets are shown.
- **SPAN port**: a switch port that receives a copy of traffic from other ports, for monitoring.
- **TCP handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
