# Module 88: Network Troubleshooting

"The network is down" is the most common and least useful way to report a problem. A Windows administrator has to find out which part is failing: name resolution, the route to the destination, the service on the far end, or something that only breaks now and then. This module teaches a repeatable method. You will diagnose DNS failures, routing problems and packet captures, chase intermittent faults, and write up what you found so the next person does not start from zero. One scenario runs through every lesson. Contoso has a head office and a branch office. At 09:15 the service desk reports that twelve people at the branch cannot open the file share `\\fs01`, which sits at head office, while everybody at head office can.

## Lesson 1: DNS failures

When a user says they cannot reach a server, the first thing to find out is whether the network cannot carry the traffic or the computer cannot work out where to send it. Computers send traffic to addresses such as `192.0.2.10`, but people and programs use names such as `fs01`. The **Domain Name System (DNS)** is the service that turns one into the other, and when it fails, everything that depends on a name fails with it, even though the cables and routers are fine. This lesson teaches you to tell a name problem from a connectivity problem in one test, to follow what a Windows client does when it resolves a name, and to find which step went wrong.

### Test the name and the address separately

The most useful first test costs two commands: try the address, then try the name. At the branch, you sit at an affected PC and run `ping 192.0.2.10`, the address of the file server. It answers. Then you run `ping fs01`, and it says that it could not find the host. You have just learned that the path to the server works, and the failure is only in turning the name into an address. Without that split, you could spend an hour checking routers that are healthy. If the address fails as well, the problem is not DNS and you move on to routing, which is the next lesson.

One warning: some devices ignore ping on purpose, so a silent ping is not proof of anything by itself. When you can, test with the thing that matters, a real connection to the real port, which this module covers in lesson 2. For a pure name test, ping is enough because the first thing it prints is whether the name resolved.

### What a Windows client does with a name

When a program asks for `fs01`, the **DNS Client service** on the PC works through several places in a fixed order, and knowing the order tells you where an answer can go wrong.

First it checks its own memory. The client keeps a **cache** of names it resolved recently, and it also loads the **hosts file**, `C:\Windows\System32\drivers\etc\hosts`, a plain text file where an administrator can pin a name to an address by hand. An entry in either wins over everything that follows. Second, if the name is a single word like `fs01`, the client adds its **suffix search list**, the list of domain endings it is configured to try, to make `fs01.corp.example.com`. A wrong or missing suffix is why `fs01` fails while the full name works. Third, the client sends the question to the **DNS servers** configured on its network adapter, in order, moving to the next one only if the first does not answer. Last, for single-word names that DNS could not resolve, Windows may try older broadcast-based methods, **LLMNR** and **NetBIOS**, which only work on the local subnet.

Every answer is kept in the cache for its **TTL**, the time to live that the DNS server attached to the record. That is why fixing a record on the server does not fix clients immediately: they keep serving the old answer until the TTL runs out or someone clears the cache.

The failure message also helps. **NXDOMAIN** means the server answered that the name does not exist, so the record is missing or the name is mistyped. A timeout means no server answered, which points at the DNS server addresses or the path to them.

### Why domain-joined machines are fussy

In an Active Directory domain, DNS is more than a convenience. Domain controllers advertise themselves by publishing special records in DNS, and a PC finds a controller to sign in to by looking those records up. So a domain-joined PC must use DNS servers that hold the domain's zones, normally the domain controllers themselves. If its adapter points at a public resolver or a home router instead, ordinary websites still open, but the PC cannot find a domain controller, and sign-ins, Group Policy and file shares all begin failing in confusing ways.

Back at the branch, you check which DNS servers one affected PC is using and find an address that no longer exists: the branch's DHCP scope was never updated when a DNS server was retired. The PC's requests go to a server that is gone, time out, and then fail. That is a realistic root cause, and you reached it by following the order above rather than by guessing.

### Narrowing down which server is wrong

DNS is spread over several servers, and they can disagree. A record might exist on one and be stale or missing on another because replication has not finished or an old record was never cleaned up. The fastest way to find out is to ask each server the same question directly and compare the answers. If the same name gets two different answers, the problem is on the server side, not the client.

Another pattern is **split-brain DNS**, where the same name is deliberately answered differently inside and outside the company. It is legitimate, but when a laptop uses the wrong resolver, say a home one, it gets the public answer for a name that should resolve to an internal address.

### In practice

- Check what the client is using and what it gets back. `Get-DnsClientServerAddress` lists the DNS servers on each adapter, and `Resolve-DnsName` asks a real DNS question. `-Server` aims it at one particular server and `-Type A` asks for an IPv4 address record:

```powershell
Get-DnsClientServerAddress -AddressFamily IPv4
Resolve-DnsName fs01.corp.example.com
Resolve-DnsName fs01.corp.example.com -Server 192.0.2.53 -Type A
```

- Clear a stale client cache and look at what is in it:

```powershell
Get-DnsClientCache | Where-Object Name -like 'fs01*'
Clear-DnsClientCache
```

- Check the hosts file for a forgotten override, then confirm domain controllers are discoverable. The `nslookup` command asks for the SRV records that domain controllers publish:

```powershell
Get-Content C:\Windows\System32\drivers\etc\hosts
nslookup -type=SRV _ldap._tcp.dc._msdcs.corp.example.com
```

- On a DNS server, `Get-DnsServerResourceRecord -ZoneName corp.example.com -Name fs01` shows what that server holds for the name.

### Common mistakes
- Testing only with the name and never with the IP address, so you cannot tell DNS from connectivity.
- Trusting `nslookup` alone. It uses its own resolver path and can differ from what an application sees. `Resolve-DnsName` or a real application test is closer to reality.
- Forgetting the client cache, and changing a record without waiting for the TTL or flushing.
- Adding a hosts entry as a quick fix and leaving it there for years.

### Key ideas
- Test the address and the name separately. If the address works and the name fails, the fault is name resolution.
- A client checks its cache and hosts file first, then applies its suffix search list, then asks its DNS servers in order, then may try LLMNR or NetBIOS for single-word names.
- Answers are cached for the record's TTL, so a corrected record may not reach clients at once.
- NXDOMAIN means the name does not exist. A timeout means no server answered.
- Domain-joined computers must use DNS servers that hold the AD zones.
- Ask each DNS server the same question and compare. Split-brain DNS and stale records explain many odd answers.

### Key terms
- **Name resolution**: turning a host name into an IP address.
- **DNS cache**: names the client remembers for the length of each record's TTL.
- **NXDOMAIN**: the DNS answer meaning that name does not exist.
- **Suffix search list**: the domain suffixes tried on a short name.
- **Split-brain DNS**: different answers for the same name inside and outside the network.

## Lesson 2: Routing problems

Back at the branch, the DNS fix is made and `fs01` now resolves to `192.0.2.10`, yet one group of PCs still cannot open the share. Names are working, so the next question is whether packets can actually get from the PC to the server and back. A packet only travels if every device along the way knows which direction to send it. This lesson explains how a Windows host decides where to send traffic, how to read its route table, and how to find where a path breaks. You will also learn why servers with two network cards cause some of the most puzzling faults in this area.

### How a host decides where to send a packet

Every host knows its own IP address and **subnet mask**, which together say which addresses are on the same local network. When it has a packet for some destination, it does one comparison: is the destination inside my own subnet? If yes, it sends the packet straight to that machine. If no, it hands the packet to the **default gateway**, the router whose address is configured for exactly this purpose, and trusts the router to carry it onward.

Both settings can be wrong in ways that look random. If the subnet mask is too wide, a host believes that a faraway machine is local, tries to reach it directly, and never gets an answer. If the mask is too narrow, a host believes that a local neighbor is remote and sends the traffic to the gateway needlessly. And if the default gateway is missing or wrong, the host reaches its own subnet perfectly and nothing beyond it. At the branch, "I can print but I cannot reach head office" is the classic description of that fault.

A related sign is an address starting with 169.254. This is an **APIPA** address, which Windows gives itself when it asks for an address from DHCP and receives no answer. A PC showing one has not been given proper settings at all, so look at DHCP before you look at routing.

### Reading the route table

The gateway decision is really one entry in a larger **route table**, a list of rules that every Windows machine keeps. Each rule says: for destinations in this range, send out of this interface, via this next hop, at this cost. The `route print` command and the `Get-NetRoute` cmdlet show it.

When more than one rule matches a destination, Windows picks the most specific one, meaning the one with the longest prefix. A rule for `192.0.2.0/24` beats a rule for `192.0.0.0/16`, which beats the default route `0.0.0.0/0`, the rule that matches everything. When two rules are equally specific, the lower **metric** wins, the metric being a cost value attached to the route. The default route is simply the least specific rule, used when nothing better matches, and its next hop is the default gateway.

Most workstations have a table of only a few lines. A server can have many more, and reading it is often the quickest way to see why traffic leaves by the wrong door.

### Finding where the path breaks

Work outward from the host, one step at a time. First, check its own configuration is sane: address, mask, gateway. Second, reach the default gateway. If the gateway does not answer, the problem is on the local segment. Third, reach a device beyond the gateway. Fourth, reach the real destination on the port that the service uses.

`tracert` helps with the third step. It sends probes with deliberately small time-to-live values so that each router along the path reports back, and it prints one line per hop. The last hop that answers shows roughly where the path stops. But a line of stars does not by itself mean a fault, because many routers are set not to answer these probes while still forwarding traffic. Treat `tracert` as a clue and not a verdict.

For the final step, test the service port itself rather than relying on ping, since ping uses a different protocol that firewalls often treat differently. A TCP test that works means the whole path and the service are fine. When it fails, the manner of failure helps: a **timeout** usually means a firewall or router is silently dropping the packets, and an immediate refusal usually means the machine was reached but nothing is listening on that port.

### Servers with more than one network card

A **multi-homed** server has two or more network adapters, for example one for users and one for a storage or backup network. Each adapter can carry a default gateway, and then the server has two default routes. Windows prefers the one with the lower metric, which may not be the one you want, so replies to users go out through the storage network and are dropped. The fix is to give only the main adapter a default gateway, and to add specific static routes for the storage network's destinations.

The related fault is **asymmetric routing**, where a request arrives by one path and the reply leaves by another. Firewalls that track conversations see only half of it and discard the reply. If a server answers some clients and not others, this is worth considering.

### In practice

- Look at the addressing and the route table:

```powershell
Get-NetIPConfiguration
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric
route print -4
```

`Get-NetIPConfiguration` shows each adapter's address, gateway and DNS servers in one place.

- Test hop by hop, and test a specific port. `-d` stops `tracert` looking up names, which makes it faster. `Test-NetConnection` with `-Port` tests one TCP port, and with `-TraceRoute` it lists the hops instead, so the two checks are separate commands:

```powershell
tracert -d 192.0.2.10
Test-NetConnection -ComputerName 192.0.2.10 -Port 445
Test-NetConnection -ComputerName 192.0.2.10 -TraceRoute
```

For the port test, look for `TcpTestSucceeded : True` in the output. Port 445 is the one used by file shares.

- Ask which route and source address Windows would pick:

```powershell
Find-NetRoute -RemoteIPAddress 192.0.2.10
```

- On a multi-homed server, set the interface metric so the main network wins, and avoid giving the storage or backup adapter a default gateway.
- A static route is added with `New-NetRoute -DestinationPrefix 203.0.113.0/24 -InterfaceAlias "Ethernet 2" -NextHop 192.0.2.1`. By default, `New-NetRoute` saves the route so that it survives a reboot. The older `route add` command does not, unless you add the `/p` option (as in `route /p add`), so use `/p` only when you mean it to persist.

### Common mistakes
- Pinging as the only test. Many devices block ICMP, so a failed ping does not prove the path is broken.
- Reading `tracert` stars as the fault. A hop that does not answer may simply not reply to probes.
- Giving every adapter a default gateway.
- Adding persistent routes by hand on one server and not recording them.

### Key ideas
- A host sends directly to destinations inside its subnet and uses the default gateway for everything else.
- A wrong subnet mask or a missing gateway produces faults that look random but follow a pattern.
- A 169.254.x.x address (APIPA) means DHCP did not answer.
- The route table decides: the longest matching prefix wins, then the lowest metric.
- Work outward: own settings, gateway, something beyond it, then the real service port.
- A timeout suggests a drop, a refusal suggests nothing is listening, and tracert stars are only a clue.
- Two default gateways on a multi-homed server cause wrong-door and asymmetric routing faults.

### Key terms
- **Default gateway**: the router a host uses for destinations outside its subnet.
- **Route table**: the list of rules a host uses to choose where to send packets.
- **Metric**: a cost value that breaks ties between routes.
- **Multi-homed**: having more than one network adapter.
- **APIPA**: the 169.254.0.0/16 self-assigned address used when DHCP fails.

## Lesson 3: Packet capture analysis

Suppose the branch PCs now resolve `fs01`, the route looks correct and `Test-NetConnection` to port 445 still times out, but only from some PCs. Logs and settings tell you what should happen. They cannot tell you what did happen on the wire. A **packet capture** records the individual frames that cross a network interface, so you can read the conversation itself: who spoke first, who answered, and where it stopped. This lesson shows when to use a capture, how to take a useful one and how to read the most common patterns without drowning in data.

### Where to capture, and for how long

You can only see what passes the point where you capture. On a modern switched network, a PC's switch port delivers to it only traffic meant for that PC, so capturing on an unrelated machine shows almost nothing. The simplest and usually best place is on one end of the conversation: capture on the failing client, or on the server, or on both at once and compare. If you need to see traffic between other devices, the network team can configure a **SPAN port** (also called a mirror port) on a switch, which copies traffic from chosen ports to the port where your capture machine is plugged in.

Keep the capture short and deliberate. Start it, reproduce the problem once, note the time, and stop it. A capture of an hour on a busy server produces millions of packets and hides what you want. A capture of thirty seconds, with a known moment when the fault happened, can be read in minutes. When you capture at both ends, check that the two machines' clocks agree, since you will line the two captures up by time and a clock that is a minute off makes the same packet look like two events.

### Reading a TCP conversation

Most Windows services, including file sharing, use **TCP**, which opens a connection with a three-step exchange before any data moves. The client sends a packet with the **SYN** flag set, meaning "I would like to connect". The server answers with **SYN-ACK**, meaning "agreed, and I acknowledge you". The client finishes with **ACK**. Only then does the real conversation begin, for instance an SMB request for a file.

This handshake is a diagnostic tool in itself. Look at the failing PC's capture and find its attempt to connect to `192.0.2.10` on port 445:

| What you see | What it tells you |
| --- | --- |
| SYN, then SYN-ACK, then ACK | The path and port work. Look higher up, at the application or its logon |
| SYN, then nothing, with the SYN sent again after a pause | The request left the PC but nothing came back: something dropped it, or the destination is unreachable |
| SYN, then a reply with the **RST** flag | The destination answered that nothing listens on that port |

At the branch, the capture shows the SYN leaving the PC repeatedly with no answer. Now you know it is not an application problem. You repeat the capture on the file server and see no SYN arriving at all. The packet vanishes between the two, which narrows the search to the devices in the path, perhaps a firewall rule that does not cover the branch's subnet. That conclusion came from two short captures and about ten minutes of reading.

### Other patterns worth recognizing

A **retransmission** happens when a sender gets no acknowledgement in time and sends the same data again. A few are normal on any network. Many, and many for the same conversation, mean packets are being lost, perhaps from a bad cable or an overloaded link. A **zero window** message means the receiver's buffer is full and it is telling the sender to stop, which points at a slow receiver rather than the network.

Other protocols have recognizable shapes as well. A DNS lookup is a question and an answer, and a missing answer is plain to see. DHCP is a four-step exchange of Discover, Offer, Request and Acknowledge. Kerberos and SMB exchanges follow a fixed order too, which is why the same skill helps with problems such as slow sign-ins. Learning to spot "the question was asked and never answered" covers an enormous number of cases.

Wireshark is the standard tool for reading captures. Its **display filters** hide everything except the packets you care about, so you start from one conversation and not from the entire capture.

### Handling captures safely

A capture can contain whatever crossed the wire: user names, file names, web pages and sometimes passwords. Encrypted traffic shows the handshake and the sizes but not the content, so modern HTTPS is safer, though old or internal protocols can still expose a lot. Treat a capture file as sensitive data. Share it only with people who need it, keep it off shared drives, and delete it when the problem is solved. If a colleague or a vendor needs it, say what it contains and who has been sent a copy.

### In practice

- Capture from the command line without installing extra tools. `netsh trace` starts a capture, and `maxsize` limits the file size in megabytes:

```powershell
netsh trace start capture=yes tracefile=C:\Temp\trace.etl maxsize=256
# reproduce the problem
netsh trace stop
```

The `.etl` file is not a standard capture format. Convert it to `.pcapng` with Microsoft's open-source `etl2pcapng` tool before opening it in Wireshark.

- Common Wireshark display filters:

```text
ip.addr == 192.0.2.10
tcp.port == 445
dns
tcp.analysis.retransmission
tcp.flags.syn == 1 && tcp.flags.ack == 0
```

The last one shows only connection attempts, so you can see which got no answer.

- Work through it in order: did the client send the request, did the server receive it, did the server answer, did the answer arrive?
- Note the time of the test so you can find the right moment in a long capture.

### Common mistakes
- Capturing for an hour and drowning in data.
- Capturing on the wrong interface or the wrong side of a firewall.
- Concluding "the network is slow" from one retransmission. A few are normal.
- Leaving capture files on shared drives.

### Key ideas
- A capture shows what actually crossed the wire, which logs and settings cannot.
- You can only see traffic that reaches the capturing machine. Capture at one end, or use a SPAN port.
- Keep captures short: start, reproduce once, note the time, stop.
- A TCP connection opens with SYN, SYN-ACK, ACK. Where that sequence stops tells you where the fault is.
- Retransmissions in large numbers suggest loss. A zero window suggests a slow receiver.
- Captures can hold passwords and personal data, so protect and delete them.

### Key terms
- **Packet capture**: a recording of the frames seen on an interface.
- **Display filter**: a Wireshark expression that shows only matching packets.
- **SYN, SYN-ACK, ACK**: the three steps that open a TCP connection.
- **Retransmission**: a packet sent again because no acknowledgement arrived.
- **SPAN port**: a switch port that copies traffic from other ports for capture.

## Lesson 4: Intermittent connectivity

A fault that is always there is easier to fix than one that comes and goes. Suppose that two weeks after the branch fix, a user at head office reports that the share "sometimes hangs", mostly in the afternoon, and by the time you look, everything works. You cannot capture or trace a problem that is not happening. The aim of this lesson is to turn an intermittent fault into an observable one: to collect the right facts, to know the usual suspects and match them to patterns, and to test them without confusing yourself.

### Collect facts before touching anything

An intermittent problem leaves clues in its pattern. Ask and write down who is affected, which destinations, what time it happens, how long it lasts and what changed recently. "Every hour on the hour" suggests a scheduled job or a lease renewal. "Only on the third floor" suggests one switch, cable or wireless access point. "Only the first connection after lunch" suggests something timing out while idle. "Since Tuesday" asks what happened on Tuesday: an update, a new device, a policy.

Then arrange to see it happen. Waiting for the user to call again means you always arrive too late. Start a continuous test that records a timestamp with each result, so the next time it fails you can read exactly when and for how long. That one habit solves many cases, because the log shows whether the failure is a short burst, a steady degradation or a periodic dip.

### Reading the log you collected

Suppose the head office user's continuous test to the gateway has now run all day, and you open the file. The shape of the log tells you what kind of fault you have. A handful of lost replies at the same minute every hour, such as 14:00, 15:00 and 16:00, points at something scheduled: a backup job saturating the link, or a lease renewal. A slow climb in reply times through the afternoon, which falls back in the evening, points at a congested link or an overloaded device. One long gap of a minute or two points at a link that went down and came back, and that gap's timestamp is your key into the other logs. Open the System log on the PC and on the switch, if you can reach it, at exactly that time and look for a disconnect, a reconnect or an address change.

Repeat the same test from a second machine on a different switch. If both fail at the same moment, the fault is shared and lies upstream of both. If only one fails, the fault is local to that machine, its cable or its port. This one comparison removes half of the possibilities at no cost.

### Common causes, matched to what you see

Intermittent faults often fall into recognizable families:

| What you see | A likely cause |
| --- | --- |
| One PC drops several times a day, others fine | A failing cable, port or network card (**NIC**) |
| Slow transfers and errors only under load | A **duplex mismatch**: one end of the link set to full duplex and the other to half |
| New devices cannot connect in the late morning | A **DHCP** scope with no free addresses left |
| Two machines lose connection in turns | An **IP address conflict**, two devices using one address |
| Some requests work, others fail, same name | A DNS name pointing at several servers, one of which is bad |
| Wi-Fi only, worst in one area | Interference or a weak access point |
| A laptop or server drops after being idle | A power-saving setting that turns off the adapter |

None of these is a guess to accept. Each one predicts something you can look at. A **flapping** link, one that goes down and up repeatedly, writes adapter disconnect and connect events in the System log. A conflict writes an event from the TCP/IP component. A power-saving drop shows on the adapter's Power Management tab. Check the prediction, and if it is absent, discard the theory.

Load-balanced or multi-path designs add one more cause. If a name is served by four servers and one is unhealthy, then about a quarter of connections fail while the rest succeed, which looks random to a user. Test each member directly to find the odd one out.

### Isolate by comparing and by changing one thing

Two techniques turn suspicion into proof. The first is comparison. Find a case that works and a case that fails and list every difference: the PC, the switch port, the time, the destination. The difference that always goes with the failure is your lead. If the same PC works on another cable but fails on the first, the cable is the cause.

The second is discipline: change **one thing at a time**, and note the result before changing the next. If you replace the cable, restart the adapter and update the driver together and the problem disappears, you do not know which action fixed it, and you cannot tell whether it will come back. Order your changes from the cheapest and least disruptive, such as a patch cable swap, to the most expensive, such as replacing the switch.

### In practice

- Run a continuous test and keep the result, so you have timestamps. `ping -t` repeats until stopped, and the pipeline adds the current time to each line before saving it to a file:

```powershell
ping -t 192.0.2.1 | ForEach-Object { "{0} {1}" -f (Get-Date -Format s), $_ } |
    Tee-Object -FilePath C:\Temp\ping-gw.log
```

- Look at the adapter's history and settings:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='System'; ProviderName='Microsoft-Windows-Dhcp-Client' } -MaxEvents 10
Get-NetAdapter | Format-Table Name, Status, LinkSpeed, FullDuplex
Get-NetAdapterAdvancedProperty -Name "Ethernet" | Where-Object DisplayName -like '*Speed*'
```

A link speed far below what the port should negotiate, or a half-duplex result on a modern network, is a strong clue.

- Check for a duplicate address in the System log (look for events from Tcpip about a conflict) and for lease exhaustion on the DHCP server.
- Swap the cable, move the switch port, then test another NIC, working from the cheapest and quickest swap to the most disruptive.

### Common mistakes
- Waiting for the user to say it happened again instead of logging continuously.
- Blaming the user's Wi-Fi or the "network team" before gathering any evidence.
- Fixing the symptom, such as restarting the adapter, and never finding the cause.
- Changing several settings together and losing track of what worked.

### Key ideas
- Start with facts: who, which destination, when, how long and what changed. The pattern points to the cause.
- Make the problem observable with a continuous, timestamped test.
- Common causes are bad cables, ports and NICs, duplex mismatch, DHCP exhaustion, address conflicts, bad pool members behind one name, Wi-Fi interference and power saving.
- Each theory predicts something to check, such as events in the System log. Drop theories whose prediction fails.
- Compare working and failing cases, and change one thing at a time, cheapest first.

### Key terms
- **Intermittent fault**: a problem that appears and disappears.
- **Flapping**: a link or service going repeatedly up and down.
- **Duplex mismatch**: two ends of a link disagreeing about full or half duplex, causing errors under load.
- **IP address conflict**: two devices using the same address.
- **DHCP exhaustion**: a DHCP scope with no free addresses left.

## Lesson 5: Document findings

An investigation that lives only in your head disappears when you go home. Picture the branch fault again: three weeks later it returns at a second site, and the person on shift was not there for the first one. If you wrote down what you found, they fix it in ten minutes. If you wrote "fixed", they start from the beginning. This lesson shows what to record while you work, how to separate what you know from what you suspect, and how to turn one incident into protection against the next.

### Write while you work

Memory is poor at order and detail, so keep a running **timeline** as you go: the time, what you tested and what you saw. It can be plain lines in a ticket or a text file. A timeline protects you in two ways. It stops you repeating tests you already ran, and it lets you reconstruct what happened if the fault turns out to be more complicated than it first looked. It also shows exactly when you changed something, which matters because your change might be part of the problem.

A finished record has six parts. The **symptom** is what the user saw, in their words. The **scope** says who and what is affected and who is not, which is often the most useful part: "only the branch subnet" cuts the search enormously. The **tests** list what you ran and the result of each. The **cause** says why it happened. The **fix** says what you did. And the **verification** says how you proved the fix worked, not just that you made a change.

### Facts, hypotheses and causes

Write down facts and guesses separately and label them. "The server did not answer on TCP 445 from three branch PCs" is a fact: you saw it. "The firewall is probably blocking it" is a **hypothesis**, a reasonable idea until a test supports or rejects it. Mixing them is how wrong explanations get into ticket history and become accepted. If you still do not know the cause when you close the case, say so. "Cause not confirmed" is honest, and it tells the next person where to start.

It is also worth being exact about what a cause is. A **root cause** explains why the problem happened. Restarting a service that stopped is a **workaround**, because it hides the fault without explaining it. Finding the faulty update that made the service crash is a cause. A good test is to ask "why?" until the answer is something you can change so it does not happen again. At the branch: the users could not reach the share because their PCs used a DNS server that no longer existed, because the DHCP scope still handed that address out, because the scope was not reviewed when the server was retired. The last answer is the one to fix and to prevent.

### Evidence without leaking secrets

Keep the evidence that supports your conclusion: the command output, the screenshot, the name of the capture file and where it is stored. Evidence turns "I think" into "here is what I saw". But removing sensitive material comes before sharing. Command output and captures can contain passwords, tokens, personal names and internal addresses. Blank them out before you paste into a ticket others can read, and never paste into a public forum or an outside service without permission. If you cannot tell whether something is sensitive, treat it as sensitive and ask the owner of the data first.

### Closing the loop

The most valuable step comes last and is the easiest to skip: make the next occurrence cheaper. Add a check that would have caught this early, update the **runbook**, the written steps for a known kind of problem, or fix the template that caused it. In the branch case, that means auditing every DHCP scope for the retired server's address and adding a monitor for unresponsive DNS servers. Link the notes from the ticket so that anyone who searches the service desk finds them.

Write for the next reader, who may be you in six months, or a colleague who has never seen the system. Plain sentences, exact names and exact times beat clever shorthand. Say which machine you ran each test from, because a result means little without it. "Ping to the gateway fails" is incomplete, while "ping to 192.0.2.1 fails from PC-BR-04 and works from PC-HQ-12" is already a finding.

### In practice

- Use a short, repeatable template:

```text
Title:       Branch office cannot reach file server
Reported:    2026-03-10 09:15, by service desk
Symptom:     \\fs01 times out from 12 users at the branch office
Scope:       Only subnet 192.0.2.0/24. Head office works.
Tests:       ping 192.0.2.1 ok; ping fs01 name fails; DNS server on adapter
             was 203.0.113.9 (old). Resolve-DnsName with -Server 198.51.100.53 ok.
Cause:       DHCP scope at branch still handed out the retired DNS server.
Fix:         Updated scope option 006 and renewed leases.
Verified:    Resolve-DnsName and \\fs01 open from three clients.
Follow up:   Audit all scopes for the old DNS address. Add DNS check to monitoring.
```

- Save it where the team keeps tickets or knowledge, and link it from the ticket.
- State what is still unknown. "Cause not confirmed" is honest and useful.

### Common mistakes
- Closing a ticket with only "fixed".
- Documenting a guess as if it were the cause.
- Pasting screenshots of secrets or whole captures into a public place.
- Never going back to prevent a repeat, such as adding a monitor or fixing the template.

### Key ideas
- Keep a timeline while you work, so tests are not repeated and your own changes are visible.
- A record holds the symptom, scope, tests, cause, fix and verification.
- Label facts and hypotheses separately. If the cause is unknown, say so.
- A root cause is something you can change to prevent a repeat. A workaround only hides the fault.
- Keep evidence, and remove passwords and personal data before sharing.
- Finish by changing a check, a runbook or a template so the same fault is caught sooner.

### Key terms
- **Root cause**: the underlying reason a problem happened.
- **Workaround**: a temporary action that hides a problem without fixing its cause.
- **Timeline**: a dated list of what happened and what you did.
- **Runbook**: written steps for handling a known kind of problem.
- **Verification**: a test that proves the fix worked.
