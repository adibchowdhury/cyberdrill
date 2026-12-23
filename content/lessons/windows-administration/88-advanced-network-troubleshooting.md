# Module 88: Network Troubleshooting

"The network is down" is the most common and least useful way to report a problem. A Windows administrator has to find out which part is failing: name resolution, the route to the destination, the service on the far end, or something that only breaks now and then. This module teaches a repeatable method. You will diagnose DNS failures, routing problems and packet captures, chase intermittent faults, and write up what you found so the next person does not start from zero.

Every lesson uses the same small scenario. Twelve people at a branch office, on the subnet 192.0.2.0/24 with the router 192.0.2.1, cannot open files on the file server `fs01` at head office. The server's full name is `fs01.corp.example.com` and its address is 198.51.100.20. All addresses are from ranges reserved for documentation, so none of them belong to a real network.

## Lesson 1: DNS failures

A user at the branch office double-clicks a shortcut to `\\fs01` and gets an error after a long wait. From the user's chair this is "the network", but a network request is really several steps in a row. Before a computer can send anything to `fs01`, it has to learn the server's IP address. If that first step fails, nothing after it can happen, however healthy the cables and routers are. This lesson teaches you to recognise a name resolution failure, find out which part of the lookup went wrong, and fix it. By the end you should be able to prove whether a problem is DNS or something else, which saves hours of looking in the wrong place.

### Why a name lookup comes before everything else

Computers send packets to **IP addresses**, such as 198.51.100.20. People remember names, such as `fs01`. The **Domain Name System (DNS)** is the service that translates one into the other: a client asks a **DNS server** "what is the address of `fs01.corp.example.com`?" and the server answers with a record that holds the address. This translation is called **name resolution**.

The important consequence is that the name and the address are two different things that can fail separately. Suppose the file server is running perfectly and the router works. If the branch client has been told to ask the wrong DNS server, it never gets the address, and from its point of view the server does not exist. The reverse also happens: the name resolves correctly to an address, but the traffic cannot reach it. These two failures look the same to a user and are fixed in completely different places.

That gives you the first and most valuable test in network troubleshooting: try the address and the name separately. From the branch client, `ping 198.51.100.20` tests the path to the server using the address alone. `ping fs01.corp.example.com` adds the lookup. If the address works and the name does not, the fault is name resolution. If neither works, DNS is not your first suspect. (Some devices block ping on purpose, so a failed ping is only a hint. Lesson 2 shows a test that does not depend on it.)

### How Windows resolves a name

When an application asks Windows for the address of a name, the **DNS Client service** works through a fixed set of sources and stops at the first answer. It first checks its own local **cache**, a short-term memory of recent answers, which also includes the entries from the **hosts file** (`C:\Windows\System32\drivers\etc\hosts`, a plain text file where an administrator can pin a name to an address by hand). If the name is not there, the client sends a query to the DNS servers configured on the network adapter, starting with the preferred one and trying the next if it does not answer. For short names with no dots, such as `fs01`, other methods called LLMNR and NetBIOS can be tried as a last resort when DNS fails. Your servers should not depend on those, because they only work on the local subnet.

Two details cause a surprising number of faults. The first is the **suffix search list**. A user types `fs01`, not `fs01.corp.example.com`, so Windows adds the domain suffixes configured for the machine, one after another, until a query succeeds. If the client has the wrong suffix, `fs01` fails while the full name works. The second is the **cache**. Every DNS answer carries a **TTL** (time to live), the number of seconds a client may keep it. If you change a record on the server, clients keep using the old answer until its TTL runs out. That is deliberate, because it spares the server from being asked the same question over and over, but it means a fix on the server may not help a client straight away.

### What goes wrong, and what each failure looks like

Most DNS failures fall into a few patterns, and the symptoms point at them.

The most common is that the client is using the wrong DNS server. Computers in an Active Directory domain must use DNS servers that hold the domain's records, usually the domain controllers. A branch client that received a home router or a public resolver such as one from an internet provider can still browse the web, but it cannot find the domain controllers, because those names exist only on the internal servers. The symptoms are sign-in problems, slow logons and missing file servers, while the internet works fine. The wrong server often arrives through DHCP, the service that hands out addresses and settings. In our scenario, imagine the branch's DHCP **scope** (the pool of addresses and settings it hands out) still tells clients to use an old DNS server that was retired last month.

The second pattern is a missing or wrong record on the server. Someone rebuilt `fs01` and its record now holds the old address. Clients get an answer, but it leads nowhere, and `ping` shows replies from an address that is not the server. The third is a stale cache on the client after a correct change, and the fourth is a forgotten hosts file entry that overrides DNS on one machine, which produces the classic "it works for everyone but me".

The type of failure tells you which pattern you have. A DNS server can reply that the name does not exist, a result named **NXDOMAIN**. That means the server was reached and answered, but has no such record: look for a missing record or a wrong suffix. A timeout means the server did not answer at all: look at which server the client is using, whether it is reachable, and whether its DNS service is running. These are different problems with different owners, so write down which one you saw.

### Testing step by step

Work from the client outward. First, what DNS servers is the client using?

```powershell
Get-DnsClientServerAddress -AddressFamily IPv4
```

This lists the DNS server addresses configured on every adapter. In the scenario it might show 203.0.113.9, the retired server. Next, ask for the name and see what comes back:

```powershell
Resolve-DnsName fs01.corp.example.com
```

`Resolve-DnsName` is the PowerShell tool for DNS queries. It prints the records it receives, including the address and the TTL, or an error if it cannot resolve the name. You can also point it at one particular server, which is the best way to tell whether the problem is the client or a specific server:

```powershell
Resolve-DnsName fs01.corp.example.com -Server 192.0.2.53 -Type A
```

Here `-Server` sends the query to that server instead of the adapter's configured ones, and `-Type A` asks for an address record. If the head-office server answers correctly while the client's own server fails, you have found the difference. Compare answers from two servers: when they disagree, the zone has not replicated between them or one holds stale data.

To see what the client itself remembers, and then clear it:

```powershell
Get-DnsClientCache | Where-Object Name -like 'fs01*'
Clear-DnsClientCache
```

The first command lists cached entries whose name starts with `fs01`, so you can see the address the client has been using. The second empties the cache so the next lookup goes back to the server. This is safe to run on any client.

### In practice

- A user says `\\fs01` works on the office Wi-Fi but not on the wired port. Run `Get-DnsClientServerAddress` on both: the two adapters received different DNS servers, which shows the problem is configuration on one network, not the server.
- A new domain-joined laptop will not sign in at the branch. Check that domain controllers can be found, because a domain-joined client locates them through special SRV records:

```powershell
nslookup -type=SRV _ldap._tcp.dc._msdcs.corp.example.com
```

If this returns no domain controllers, the client is not using DNS servers that host the domain's zone.

- A user insists the server changed address last week and the old one still shows. Read the hosts file with `Get-Content C:\Windows\System32\drivers\etc\hosts` for a forgotten override before you blame the server.
- On a DNS server, `Get-DnsServerResourceRecord -ZoneName corp.example.com -Name fs01` shows what the server really holds for that name.

### Common mistakes

- Testing only with the name and never with the IP address, so you cannot tell DNS from connectivity.
- Trusting `nslookup` alone. It has its own resolver code and does not follow the same path as an application, so it can differ from what programs see. `Resolve-DnsName` or a real application test is closer to reality.
- Changing a record and expecting every client to see it at once, when clients keep the old answer until the TTL expires or the cache is cleared.
- Adding a hosts file entry as a quick fix and leaving it there for years, so the entry silently outlives the server it points to.

### Key ideas

- A request to a name needs two things: a successful lookup, then a working path. Test the name and the address separately to tell which failed.
- Windows checks its local cache and hosts file first, then the DNS servers on the adapter, with the suffix search list expanding short names.
- Domain-joined computers must use DNS servers that host the domain's zones.
- NXDOMAIN means the server answered that the name does not exist. A timeout means no answer came back.
- `Get-DnsClientServerAddress`, `Resolve-DnsName -Server` and the client cache commands separate client problems from server problems.

### Key terms

- **Name resolution**: turning a host name into an IP address.
- **DNS cache**: names the client remembers for the length of each record's TTL.
- **TTL**: the time in seconds that a client may keep a DNS answer.
- **NXDOMAIN**: the DNS answer meaning that name does not exist.
- **Suffix search list**: the domain suffixes tried on a short name.
- **Hosts file**: a local text file that maps names to addresses and overrides DNS.

## Lesson 2: Routing problems

The branch client now resolves `fs01.corp.example.com` to 198.51.100.20, so DNS is cleared. The file share still does not open. The next question is whether the client's packets can actually reach that address. The process that carries a packet from one network to another is **routing**, and the rules that drive it are called **routes**. This lesson explains how a Windows machine decides where to send a packet, how to read its **route table**, and how to tell a routing fault from a firewall block. By the end you should be able to look at one machine's settings and say which way its traffic will leave, and why.

### How a host decides where to send a packet

Every packet leaves a computer by one decision: is the destination on my own network, or somewhere else? The computer answers it using its own IP address and its **subnet mask**, which together define the range of addresses that belong to the local network. Our branch client has the address 192.0.2.57 with the mask 255.255.255.0, written 192.0.2.57/24. That means every address from 192.0.2.1 to 192.0.2.254 is local. Anything else, including 198.51.100.20, is remote.

For a local destination the client sends the packet straight to it. For a remote destination the client cannot know the path, so it hands the packet to a router that does, called the **default gateway**. At the branch the gateway is 192.0.2.1. The gateway then forwards the packet toward its destination, router by router, and each router makes the same kind of decision with its own table. No single device knows the whole path; each one only knows the next hop.

This explains two common faults. If the **default gateway** is missing or wrong, the client can talk to its own subnet but to nothing beyond it, which is exactly "I can reach the printer but not the file server". If the **subnet mask** is wrong, the client misjudges what is local. A mask of 255.255.0.0 on this client would make it believe 192.0.2.0 to 192.0.255.255 is all local, so it would try to reach addresses on other networks directly, with no answer. Failures like this look random, because some destinations work and others do not, depending on where they fall relative to the wrong boundary.

### Reading the route table

The decision above is really stored as a table. Windows keeps a **route table** with one line per rule, and every packet is matched against it. Each route has a **destination prefix** such as 192.0.2.0/24, a **next hop** (the router to send to, or "on-link" if the destination is directly connected), the **interface** it leaves through, and a **metric**, a cost number.

Two rules decide which line applies. First, the most specific match wins: a route for 192.0.2.0/24 beats the default route `0.0.0.0/0`, which matches every address and is the last resort, because the /24 prefix is longer. The default route is how the default gateway appears in the table. Second, if two routes tie on specificity, the lower metric wins. Windows works the metric out from the route's own metric plus the interface's metric, and by default it gives faster adapters a lower interface metric.

Look at the table with:

```powershell
Get-NetIPConfiguration
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric
route print -4
```

`Get-NetIPConfiguration` gives a short summary per adapter: address, gateway and DNS servers. `Get-NetRoute` lists the route table as PowerShell objects, and `route print -4` shows the older text view of IPv4 routes. A typical branch client shows a line for `0.0.0.0/0` with next hop 192.0.2.1, and a line for 192.0.2.0/24 with next hop "on-link". If the default route is missing, you have found your fault. If there are two default routes, read on.

To ask Windows directly which route and source address it would choose for a destination, use:

```powershell
Find-NetRoute -RemoteIPAddress 198.51.100.20
```

This returns the local address it would send from and the route it would use, which removes guesswork about what the table does for one specific destination.

### Servers with more than one network adapter

A **multi-homed** machine has several network adapters, for example one for users and one for a storage or backup network. This is a frequent source of strange routing problems. If both adapters have a default gateway, the server has two default routes. Windows chooses between them by metric, so traffic to the internet or to other offices can leave through the storage network, where it is dropped or blocked. Users then report that the server is "sometimes" unreachable, because the choice can change when metrics change.

The usual fix is a design rule: only the adapter that reaches the rest of the network gets a default gateway. The storage adapter gets an address and no gateway. If it truly needs to reach another network, add a specific **static route** for just that network:

```powershell
New-NetRoute -DestinationPrefix 203.0.113.0/24 -InterfaceAlias "Ethernet 2" -NextHop 192.0.2.1
```

This adds a rule that says traffic for 203.0.113.0/24 goes out through the adapter named "Ethernet 2" using 192.0.2.1 as the next hop. By default `New-NetRoute` saves the route so it survives a restart. With the older command, `route add` does not persist unless you add `-p` (`route -p add ...`), so use that flag only when you mean the route to stay. Whichever way you add it, record it, because a route that exists only in one server's table is something nobody remembers when it breaks.

### Asymmetric paths and addresses that give the game away

Traffic has two directions, and they do not have to follow the same path. In **asymmetric routing**, the request goes out through one router and the reply returns through another. Routers do not mind, but a stateful firewall, which remembers the conversations it has seen, may only see one half and block the reply as unexpected. Suspect this when connections start and then hang, especially after a new link or firewall was added.

Some addresses are clues. A client with an address starting 169.254 has an **APIPA** address (Automatic Private IP Addressing). Windows assigns itself one from 169.254.0.0/16 when it asked for an address by DHCP and received no answer. Such a client can only talk to other machines on its own link, so the problem is the DHCP server or the path to it, not routing in the usual sense.

### Telling routing from a firewall block

Not every failure to connect is a routing problem. If the route exists and the packet reaches the server but no program is listening on that port, the server answers with a refusal immediately. If a firewall silently discards the packet, you get only silence and a timeout. This difference is useful, and the tool that shows it is:

```powershell
Test-NetConnection -ComputerName 198.51.100.20 -Port 445 -TraceRoute
```

Port 445 is the port used by file sharing (SMB). `Test-NetConnection` tries to open a TCP connection to that port and reports `TcpTestSucceeded`, `True` or `False`, along with the interface and source address it used. With `-TraceRoute` it also lists the routers on the way. It does not depend on ICMP, the protocol behind ping, so it works even when ping is blocked. `tracert -d 198.51.100.20` shows the same hop-by-hop path with the `-d` option stopping it from looking up names, which makes it faster.

### In practice

- Branch client reaches `192.0.2.1` but not `198.51.100.20`: run `Get-NetRoute -AddressFamily IPv4 -DestinationPrefix 0.0.0.0/0`. No result means no default gateway, and the DHCP scope or the static settings need a gateway.
- The first tracert hop answers and the second does not: the problem lies at or beyond the first router, so call whoever owns that router with the exact hop and the time.
- A server on two networks is unreachable from some offices: `Get-NetRoute -DestinationPrefix 0.0.0.0/0` shows two default routes. Remove the gateway from the storage adapter and test again with `Test-NetConnection`.

### Common mistakes

- Using ping as the only test. Many devices block ICMP, so a failed ping does not prove the path is broken.
- Reading tracert stars as the fault. A hop that does not answer probes may still forward traffic perfectly.
- Giving every adapter a default gateway.
- Adding persistent routes by hand on one server and not writing them down.

### Key ideas

- A host compares the destination with its own address and mask: local goes direct, remote goes to the default gateway.
- The route table matches the most specific route first, then the lowest metric. The default route is `0.0.0.0/0`.
- A wrong mask or missing gateway produces partial failures that can look random.
- Multi-homed servers should have a default gateway on one adapter only, with static routes for anything else.
- `Test-NetConnection -Port` separates a reachable host with a closed port from one that does not answer at all, without relying on ping.

### Key terms

- **Default gateway**: the router a host uses for destinations outside its subnet.
- **Subnet mask**: the value that defines which part of an address identifies the local network.
- **Route table**: the list of rules a host uses to choose where to send packets.
- **Metric**: a cost value that breaks ties between routes.
- **Multi-homed**: having more than one network adapter.
- **Asymmetric routing**: replies returning by a different path than the request took.
- **APIPA**: the 169.254.0.0/16 self-assigned address used when DHCP fails.

## Lesson 3: Packet capture analysis

DNS resolves and the route looks right, yet the share at 198.51.100.20 still will not open. Settings and logs tell you what should happen. A **packet capture** shows what actually crossed the wire, and it settles arguments such as "the request never left the client" against "the server never answered". This lesson teaches you to take a short, useful capture on Windows, to read the opening of a TCP connection, and to recognise the patterns that point to a block, a closed port or a struggling link. By the end you should be able to look at a capture and say which side stopped talking.

### What a capture is and where to take it

A network sends data in small pieces. A **packet** is one piece, wrapped with headers that say where it came from and where it is going. A **packet capture** is a recording of those packets as they pass through a network adapter, including their headers and, if the traffic is not encrypted, their content. Think of it as a call log with the transcript attached.

You can only record what reaches the machine doing the capturing. On a modern switched network, a computer sees its own traffic and not its neighbours', so the place you capture decides what you can prove. Capturing on the client shows what it sent and what came back. Capturing on the server shows what arrived there. Comparing both is the strongest evidence: a packet seen leaving the client but never arriving at the server was lost in between, which points at a firewall or a router. If you need to see a third party's traffic, network teams can configure a **SPAN port** (also called a mirror port) on a switch, which copies the traffic of other ports to the port where your capture machine is connected.

### Taking a capture on Windows

Windows can capture without installing anything, using `netsh trace`:

```powershell
netsh trace start capture=yes tracefile=C:\Temp\branch-client.etl maxsize=256
# reproduce the problem once, for example open \\fs01
netsh trace stop
```

`start capture=yes` begins recording packets as well as other networking events, `tracefile` says where to write the result, and `maxsize` limits the file size in megabytes. `netsh trace stop` ends the recording and can take a while, because Windows collects extra information before it finishes. Run these in an elevated session, one that was started with "Run as administrator".

The file is an **ETL** (event trace log), which Microsoft's own tools read but which Wireshark does not open directly. The free **Wireshark** program is the standard tool for reading captures. You convert the file to the `.pcapng` format first, for example with Microsoft's open-source `etl2pcapng` tool, or you install Wireshark on the client and capture with it. Windows Server also includes `pktmon`, a built-in packet capture and drop-detection tool that is useful when you cannot install anything. Which tool you use matters less than the discipline around it: a capture is only good if it is short and aimed.

That discipline is simple. Start the capture, reproduce the problem once, and stop. Note the clock time of your test, so you can find that moment in the file. A capture left running for an hour contains millions of packets and the one conversation you care about is lost in them.

### Reading how a TCP connection starts

Most Windows services run over **TCP**, the protocol that sets up a reliable conversation between two programs. Before any data moves, the two ends perform a **three-way handshake**, and reading it is the single most useful skill in packet analysis. Our client opens a connection to the file server's SMB port, 445:

1. The client sends a packet with the **SYN** flag: "I would like to open a connection."
2. A listening server replies with **SYN-ACK**: "Agreed, and I acknowledge you."
3. The client sends **ACK**: "Acknowledged." The connection is open and data can flow.

Each way this can go wrong looks different in a capture. If you see the client's SYN repeated again and again with no reply, the packet is being lost or silently dropped: a firewall that discards traffic, a missing route, or a server that is off. If the SYN is answered by a packet with the **RST** flag (reset), the server received it and refused it. The machine is reachable but nothing is listening on that port, or something rejected the connection actively. If the handshake completes and the conversation then stalls, the problem lies higher up, with the application or its authentication.

Applications leave their own patterns too. A DNS lookup is a short exchange on port 53, and a missing answer there points to DNS. A DHCP exchange shows the client asking for an address and, if everything works, being offered one. A file-sharing session over SMB starts with the handshake above and then negotiates security. Seeing which phase is missing tells you which part of the system to inspect, even if you do not understand every field.

### Signs of a struggling link

Not every problem is a clean block. TCP numbers the data it sends and the receiver acknowledges it. If an acknowledgement does not arrive in time, the sender transmits the same data again, which is a **retransmission**. A handful of retransmissions in a long capture is normal. Many of them, all in one conversation or at one time, suggest packet loss somewhere on the path, such as a bad cable, an overloaded link or a Wi-Fi problem. A **zero window** message means the receiver tells the sender to stop because its buffer is full, which points at a slow receiving program or machine rather than the network.

Wireshark marks these events for you. Its analysis flags make them easy to find with a **display filter**, an expression you type to show only matching packets.

```text
ip.addr == 198.51.100.20
tcp.port == 445
dns
tcp.analysis.retransmission
tcp.flags.syn == 1 && tcp.flags.ack == 0
tcp.flags.reset == 1
```

The first shows traffic to or from the server, the second only port 445, and the third only DNS. The fourth shows retransmissions. The fifth shows only the first packet of each handshake, the SYNs with no ACK, which is how you count connection attempts. The last shows resets.

Read a capture in the order that a conversation happens. Did the client send the request? Did the server receive it? Did the server answer? Did the answer reach the client? The first "no" is where your investigation continues.

### Treat captures as sensitive

A capture stores what was on the wire. Anything sent without encryption, such as an old web form or a plain FTP login, can include passwords and personal data in readable form. Encrypted traffic such as HTTPS or modern SMB with encryption hides the content, but you still see who talked to whom, when, and how much. Because of that, keep capture files off shared drives, send them only to people who need them to fix the problem, and delete them when the case closes.

### In practice

- The branch client cannot open `\\fs01`. Capture on the client with a filter of `ip.addr == 198.51.100.20`. You see the client's SYN to port 445 repeated three times and no reply: a firewall or route is dropping it. Capture on the server at the same time. If the SYN never arrives, the loss is between them. If it arrives and the SYN-ACK leaves, the return path is at fault.
- A user complains that copying a file is slow. Apply `tcp.analysis.retransmission` to the capture. A burst of retransmissions every few seconds points at a flaky link.
- A reset in the first second of a connection to port 3389 means the server is up but the Remote Desktop service is not accepting connections.

### Common mistakes

- Capturing for an hour and drowning in data, or forgetting to note when you reproduced the problem.
- Capturing on the wrong interface, or on one side of a firewall when you needed both.
- Concluding "the network is slow" from one retransmission. A few are normal.
- Leaving capture files on shared drives, where anyone can read the passwords inside.

### Key ideas

- A capture shows what really crossed an interface. You can only see traffic that reaches the capturing machine, so choose where to capture.
- Capture short and aimed: start, reproduce once, stop, and note the time.
- A healthy TCP connection opens with SYN, SYN-ACK, ACK. A SYN with no reply suggests a drop, and a RST reply means a refusal.
- Retransmissions and zero window messages suggest loss or a receiver that cannot keep up.
- Captures can contain secrets and must be handled as sensitive files.

### Key terms

- **Packet capture**: a recording of the packets seen on an interface.
- **Display filter**: a Wireshark expression that shows only matching packets.
- **Three-way handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
- **RST**: the TCP flag that resets or refuses a connection.
- **Retransmission**: data sent again because no acknowledgement arrived.
- **SPAN port**: a switch port that copies traffic from other ports for capture.

## Lesson 4: Intermittent connectivity

After the DNS and routing fixes, the branch file share works. Then, two days later, users report that it "drops for a minute, a few times a day". Nobody can reproduce it on demand, and by the time you look everything is fine. An **intermittent fault** is a problem that appears and disappears, and it is harder than a permanent one, because you cannot test a fix against something that is not happening. This lesson teaches a way to turn a vague complaint into evidence: gather the pattern, record continuously, check the usual suspects in a sensible order, and change one thing at a time. By the end you should be able to say what to log, where to look in Windows, and how to decide what to swap first.

### Start with the pattern, not the tools

Before running any command, find out what the complaint really is. The questions are always the same: who is affected, which destinations, at what times, for how long, and what changed before it started. The answers often point to the cause on their own. If only the third floor loses connection, think of the switch or the access point on that floor. If it happens on the hour, think of a scheduled job such as a backup that fills a link. If it began on Monday, ask what was changed on Friday. If only wireless users are affected, the problem is probably radio interference or the access point. If everyone is affected at once, a shared component such as a router, a DNS server or a DHCP server is more likely than a single bad cable.

Write the pattern down, even if it is incomplete. A good description reads like "twelve users on the 192.0.2.0/24 branch subnet lose the file share for about a minute, two to four times a day, mostly in the morning, started last Monday". It is much more useful than "network is flaky".

### The usual causes

Most intermittent network faults come from a short list. A damaged cable, a loose connector or a failing switch port causes the link to drop and recover. This is called **flapping**: the link goes down and up repeatedly, and every time it goes down, connections break. A **duplex mismatch** happens when one end of a link is set to full duplex (send and receive at the same time) and the other end to half duplex. The link may seem to work for light traffic and fall apart when the load rises, with errors and slow transfers. Today most links negotiate automatically and this is rarer, but it still appears on older equipment or where someone has forced a setting on one end only.

Address problems are another group. If a **DHCP** scope runs out of free addresses, new devices get no address, or fall back to a 169.254 address, while devices that already have a lease keep working. This is a classic "some people, some times" fault. An **IP address conflict**, where two devices use the same address, makes both of them fail unpredictably, and Windows logs it. Name problems can also be intermittent: if a DNS name returns the addresses of several servers in turn and one of them is broken, then only the requests that land on the broken one fail, and the user sees "sometimes it works". Load balancers and multi-path designs behave the same way when one member is unhealthy. Finally, power saving can turn off a network adapter to save energy, which is a well-known cause on laptops and some servers, and wireless problems from interference or weak signal produce random disconnects.

Notice that the clue is almost always in comparing working and failing cases. Which users fail and which do not? Which addresses succeed and which time out? The difference between them is your lead.

### Making the fault observable

You cannot fix what you cannot see, so set up something that watches while you are away. A continuous ping with timestamps is the simplest one:

```powershell
ping -t 192.0.2.1 | ForEach-Object { "{0} {1}" -f (Get-Date -Format s), $_ } |
    Tee-Object -FilePath C:\Temp\ping-gateway.log
```

`ping -t` sends requests until you stop it. The `ForEach-Object` part adds the current date and time to each line, and `Tee-Object` shows the output on screen and saves it to a file. A line of "Request timed out" with a timestamp tells you exactly when the connection dropped. Run one ping to the default gateway and another to the file server at the same time. If both fail at once, the break is close to the client. If only the server fails while the gateway stays up, the break is further along the path.

Windows keeps its own record too. When an adapter loses its link, the System log records it. You can read recent DHCP client events and check the adapter's state with:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='System'; ProviderName='Microsoft-Windows-Dhcp-Client' } -MaxEvents 10
Get-NetAdapter | Format-Table Name, Status, LinkSpeed, FullDuplex
Get-NetAdapterPowerManagement -Name "Ethernet"
```

The first command pulls the last ten events from the DHCP client, which shows lease problems with their times. The second lists each adapter with its status, speed and duplex setting, so you can spot a 100 Mbps link on a port that should run at 1 Gbps, or a half duplex setting. The third shows whether Windows is allowed to turn the adapter off to save power (run it in an elevated session). For address conflicts, look in the System log for warnings from the Tcpip source that mention a conflict, and on the DHCP server check whether the scope has free addresses left.

### Working from cheap to expensive

Once you have a timeline, test the likely causes in an order that respects effort and disruption. Start with what costs nothing and breaks nothing: read the logs, compare the failure times with scheduled jobs and with the DHCP lease times, check the scope for free addresses. Next try the quick, reversible swaps: a different patch cable, then a different switch port, then another network adapter or another machine at the same desk. If the problem follows the cable, it was the cable. If it follows the user, it is their device. If it stays at the port or the desk, it is the infrastructure. Swapping a part of a link and watching whether the fault moves is the most reliable way of finding the failing piece.

The key rule is to **change one thing at a time** and write down the result. If you replace the cable, the port and the adapter settings together and the problem stops, you will not know what fixed it, and you will not know what to check on the next ten machines. Take a short note at each step: what you changed, when, and what the log showed afterwards.

Be careful with fixes that hide the symptom. Restarting the adapter or the server makes the complaint go away for a day, and teaches you nothing. It is acceptable as a way to restore service while you collect evidence, but the problem is not solved until the cause is known and removed.

### In practice

- Branch users lose the share briefly during the morning. A timestamped ping to 192.0.2.1 shows timeouts at 08:02, 08:41 and 09:17 while the System log shows the adapter disconnect events at the same minutes. The link itself flaps. You move the cable to another switch port, and the log stays clean for a day, so the old port was faulty.
- A few new laptops get a 169.254.x.x address every Monday. The DHCP scope for the branch has 100 addresses and 100 leases in use because the lease time is long and visitors fill it. Shorten the lease time or enlarge the scope.
- A desktop drops off the network each afternoon. `Get-NetAdapterPowerManagement` shows the adapter may be turned off to save power, so you disable that option and check again.

### Common mistakes

- Waiting for the user to report the next failure instead of logging continuously with timestamps.
- Blaming the user's Wi-Fi or the network team before collecting any evidence.
- Restarting the adapter or server, seeing the problem vanish, and never finding the cause.
- Changing several settings together and losing track of which one worked.

### Key ideas

- Start with the pattern: who, which destinations, when, for how long, and what changed.
- The usual causes are flapping links, duplex mismatches, DHCP exhaustion, address conflicts, a bad member behind a shared name, power saving and wireless interference.
- Make the fault observable with a timestamped, continuous test and the System log, so you have times to compare.
- Swap parts from cheapest and least disruptive to the most, and see whether the fault follows the part.
- Change one thing at a time and record each result.

### Key terms

- **Intermittent fault**: a problem that appears and disappears.
- **Flapping**: a link or service going repeatedly up and down.
- **Duplex mismatch**: two ends of a link disagreeing about full or half duplex, causing errors under load.
- **DHCP exhaustion**: a DHCP scope with no free addresses left.
- **IP address conflict**: two devices using the same address.
- **Lease**: the time a DHCP client may keep the address it was given.

## Lesson 5: Document findings

The branch share is working again and you know why. If that knowledge stays in your head, it is lost the moment you go home, change jobs, or meet the same fault six months later. Documentation is the last step of troubleshooting, not an extra, and it is a skill that employers notice. This lesson shows what to write while you work, how to keep facts and guesses apart, how to describe a root cause, and how to turn one case into fewer cases in the future. By the end you should be able to write a record that a colleague with no background could read and act on.

### Why you write while you work

Memory is unreliable under pressure. An hour into a fault you will not remember what you tested first, which result surprised you, or at what time you changed a setting. Notes taken as you go fix this. Keep a simple **timeline**: a dated list of what you did and what you saw. "09:20 pinged 198.51.100.20 from branch client: replies. 09:24 ping `fs01`: no reply" is worth more than a polished summary written afterwards from memory.

The timeline also protects you. If a second fault appears after you made a change, the record shows exactly what you touched and when. And if a manager asks "when did this start and how long were users affected", you can answer with times rather than guesses.

### What a good record contains

A useful troubleshooting record answers the questions the next reader will have, in the order they will ask them. Start with the **symptom**: what the user reported or what monitoring showed, in plain words. Then the **scope**: who and what was affected, and just as important, who was not. "Only the 192.0.2.0/24 branch subnet, head office unaffected" immediately narrows the search for anyone who reads it later.

Next come the **tests** and their results, the evidence trail. Then the **cause**, the **fix**, and how you **verified** it. Verification means a test that proves the problem is gone, not the feeling that it is: "`Resolve-DnsName fs01.corp.example.com` returns 198.51.100.20 and `\\fs01` opens from three branch clients" is a verification. "Seems fine now" is not. Finally list **follow-up** actions: what should change so the same thing does not happen again.

### Facts, guesses and root causes

Two habits separate careful engineers from careless ones. The first is to keep **facts** apart from **hypotheses**. A fact is something you observed and can show: "the server did not answer on TCP 445 from three branch clients". A hypothesis is an explanation you have not yet tested: "the firewall is probably blocking it". It is perfectly fine to write hypotheses down, because they guide the next test, but label them. A record that presents a guess as a finding sends the next person in the wrong direction with full confidence.

The second habit is to separate a **workaround** from a **root cause**. A workaround is something that makes the symptom go away, such as restarting a service or adding a hosts file entry. A root cause is the underlying reason it happened: in our scenario, the branch DHCP scope still handed out the address of a DNS server that had been retired. Restarting the client would have fixed nothing for long, and adding a hosts entry would have worked for one machine and hidden the real fault. A good way to reach the cause is to keep asking "why" until the answer is something you can change. Why could clients not open the share? They could not find `fs01`. Why? They asked a DNS server that no longer exists. Why? The DHCP scope still listed it. Why was the scope not updated? Nobody had a checklist for retiring a DNS server. That last answer is where prevention starts.

Sometimes you will not find the cause. Write that down honestly: "cause not confirmed; the problem has not returned since the cable was replaced, monitoring is in place". It is more useful than a confident explanation that nobody can prove.

### Writing for the next reader

The reader may be a colleague with no context, a manager checking what happened, or you in six months. Use their words: spell out names and addresses, say which machine you ran a command on, and give times with time zones if the team spans several. Include the evidence rather than describing it: the command output, the screenshot, the name of the capture file and where it is stored. Keep it short, but never so short that someone must ask you what you meant.

Be careful about what you attach. Evidence often contains things that should not be shared widely: passwords in a configuration paste, personal data in a capture, internal addresses in a screenshot sent to a vendor. Remove or hide them before you share, and store captures as sensitive files, as the previous lesson explained.

Finally, put the record where the team will find it. Link it from the ticket, store it in the knowledge base, and tag it with the symptoms people will search for: "cannot open file share", "branch office", "DNS". A note nobody can find has the same value as one that was never written.

### Turning one fix into fewer faults

The last step is the one that makes the work compound. After the immediate fix, ask what would have caught this sooner, or prevented it. In our scenario you might audit every DHCP scope for the retired DNS server's address, add a DNS lookup test to monitoring so an alert comes before users complain, and add "update DHCP scopes" to the checklist for retiring a DNS server. Update the **runbook**, the written steps for handling a known kind of problem, so the next person on call starts from your findings and not from zero. If you do this each time, the same faults appear less often and are solved faster when they do.

Here is a short template that covers all of this and fits in a ticket:

```text
Title:       Branch office cannot reach file server
Reported:    2026-03-10 09:15, by service desk
Symptom:     \\fs01 times out for 12 users at the branch office
Scope:       Only subnet 192.0.2.0/24. Head office works.
Tests:       ping 198.51.100.20 ok; ping fs01 fails. Adapter DNS server was
             203.0.113.9 (retired). Resolve-DnsName -Server 192.0.2.53 ok.
Cause:       Branch DHCP scope still handed out the retired DNS server.
Fix:         Updated scope option 006 (DNS servers) and renewed leases.
Verified:    Resolve-DnsName and \\fs01 open from three branch clients.
Follow up:   Audit all scopes for the old DNS address. Add a DNS check
             to monitoring. Update the server retirement checklist.
```

### In practice

- Midway through a fault, a colleague takes over your shift. Because your timeline lists every test and its result, they continue from the next step rather than repeating the first five.
- A manager asks why the branch lost access for two hours. Your record gives the times, the scope, the cause and the prevention in one paragraph, which is what they need.
- Three months later a different branch has the same symptom. A search for "cannot open file share" finds your note, and the DNS scope check takes ten minutes instead of two hours.

### Common mistakes

- Closing a ticket with only "fixed", so nobody knows what was wrong or how to check it again.
- Writing a guess in the cause field as if it were confirmed.
- Pasting screenshots of secrets, or whole captures, into a public place such as a shared chat.
- Never going back to prevent a repeat, so the same fault returns and is solved from scratch each time.

### Key ideas

- Write as you work, with times, so the record reflects what happened and not what you remember.
- A good record covers symptom, scope, tests, cause, fix, verification and follow-up.
- Separate facts from hypotheses, and workarounds from root causes. Say honestly when the cause is unconfirmed.
- Write for a reader with no context, include evidence, remove secrets, and store the record where it can be found.
- Feed the result back into monitoring and runbooks so the same fault is caught earlier or prevented.

### Key terms

- **Root cause**: the underlying reason a problem happened.
- **Workaround**: a temporary action that hides a problem without fixing its cause.
- **Timeline**: a dated list of what happened and what you did.
- **Hypothesis**: an explanation that has not yet been tested.
- **Runbook**: written steps for handling a known kind of problem.
- **Verification**: a test that proves the fix worked.
