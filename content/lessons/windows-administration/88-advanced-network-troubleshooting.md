# Module 88: Network Troubleshooting

"The network is down" is the most common and least useful way to report a problem. A Windows administrator has to find out which part is failing: name resolution, the route to the destination, the service on the far end, or something that only breaks now and then. This module teaches a repeatable method. You will diagnose DNS failures, routing problems and packet captures, chase intermittent faults, and write up what you found so the next person does not start from zero.

## Lesson 1: DNS failures

Many "network" problems are really name problems. The link works, but the client cannot turn a name into an address, or gets the wrong one.

### Key ideas
- Test the **name** and the **address** separately. If `ping 192.0.2.10` works and `ping app01` does not, the fault is name resolution.
- A Windows client resolves a name in a fixed order: the DNS client **cache** and the **hosts** file first, then the DNS servers on its network adapter, then, for some single-label names, LLMNR or NetBIOS.
- Typical causes: the wrong DNS server on the adapter (an ISP or home resolver instead of the domain controller), a stale **cached** record, a missing or duplicate record on the server, a wrong **suffix search list**, or a **split-brain** setup where inside and outside answers differ.
- **Domain-joined** machines need DNS servers that host the AD zones. A client pointed at a public resolver cannot find domain controllers, and sign-in problems follow.
- A failed lookup returns an error type that helps: `NXDOMAIN` means the name does not exist, a timeout means the server did not answer.
- A record can be correct in one server and wrong in another if zone replication or a **scavenging** setting has left stale data.

### In practice
- Check what the client is using and what it gets back:

```powershell
Get-DnsClientServerAddress -AddressFamily IPv4
Resolve-DnsName app01.corp.example.com
Resolve-DnsName app01.corp.example.com -Server 192.0.2.53 -Type A
```

Querying a specific server with `-Server` shows whether one DNS server differs from another.

- Clear a stale client cache and look at it:

```powershell
Get-DnsClientCache | Where-Object Name -like 'app01*'
Clear-DnsClientCache
```

- Check the hosts file for a forgotten override, then confirm domain controllers are discoverable:

```powershell
Get-Content C:\Windows\System32\drivers\etc\hosts
nslookup -type=SRV _ldap._tcp.dc._msdcs.corp.example.com
```

- On a DNS server, `Get-DnsServerResourceRecord -ZoneName corp.example.com -Name app01` shows what the server holds.

### Common mistakes
- Testing only with the name and never with the IP address, so you cannot tell DNS from connectivity.
- Trusting `nslookup` alone. It uses its own resolver path and can differ from what an application sees. `Resolve-DnsName` or a real application test is closer to reality.
- Forgetting the client cache, and changing a record without waiting for the TTL or flushing.
- Adding a hosts entry as a quick fix and leaving it there for years.

### Key terms
- **Name resolution**: turning a host name into an IP address.
- **DNS cache**: names the client remembers for the length of each record's TTL.
- **NXDOMAIN**: the DNS answer meaning that name does not exist.
- **Suffix search list**: the domain suffixes tried on a short name.
- **Split-brain DNS**: different answers for the same name inside and outside the network.

## Lesson 2: Routing problems

If names resolve but the destination cannot be reached, look at the path. A route is the rule that says which way to send a packet.

### Key ideas
- A host first decides whether the destination is on its own subnet. If so it sends directly. If not it sends to the **default gateway**.
- A wrong **subnet mask** makes a host believe a remote machine is local, or a local one is remote. Both cause failures that look random.
- A missing or wrong default gateway lets the host reach its own subnet but nothing beyond.
- The **route table** shows all rules. The most specific match (the longest prefix) wins, and the metric breaks ties.
- Two network adapters (for example a LAN and a storage network) can leave two default routes and send traffic out the wrong card. This is a common cause on servers.
- **Asymmetric** routing, where replies return by a different path, often breaks stateful firewalls.
- **APIPA** addresses (169.254.x.x) mean the client did not get a DHCP lease at all.
- The path can also be blocked by a firewall rather than a missing route. A block gives a timeout, while a closed port on a reachable host gives an immediate refusal.

### In practice
- Look at addressing and the route table:

```powershell
Get-NetIPConfiguration
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric
route print -4
```

- Test hop by hop and test a specific port:

```powershell
tracert -d 198.51.100.20
Test-NetConnection -ComputerName 198.51.100.20 -Port 443 -TraceRoute
```

- Ask which route and source address Windows would pick:

```powershell
Find-NetRoute -RemoteIPAddress 198.51.100.20
```

- On a multi-homed server, set the interface metric so the primary network wins, and avoid a default gateway on the storage or backup adapter.
- A static route is added with `New-NetRoute -DestinationPrefix 203.0.113.0/24 -InterfaceAlias "Ethernet 2" -NextHop 192.0.2.1`. By default `New-NetRoute` creates a route that survives a reboot. `route add` without `-p` does not, so use `-p` only when you mean it to persist.

### Common mistakes
- Pinging as the only test. Many devices block ICMP, so a failed ping does not prove the path is broken.
- Reading `tracert` stars as the fault. A hop that does not answer may simply not reply to probes.
- Giving every adapter a default gateway.
- Adding persistent routes by hand on one server and not recording them.

### Key terms
- **Default gateway**: the router a host uses for destinations outside its subnet.
- **Route table**: the list of rules a host uses to choose where to send packets.
- **Metric**: a cost value that breaks ties between routes.
- **Multi-homed**: having more than one network adapter.
- **APIPA**: the 169.254.0.0/16 self-assigned address used when DHCP fails.

## Lesson 3: Packet capture analysis

Logs and settings tell you what should happen. A packet capture shows what did. It settles arguments about where a conversation stopped.

### Key ideas
- A **capture** records frames as they cross a network interface. Wireshark reads and filters them. Windows can also capture without installing anything.
- You can only see traffic that reaches the capturing machine. On a switched network, capture on the client, the server, or a **mirror (SPAN) port**.
- A good capture is **short and targeted**. Start it, reproduce the problem once, and stop it.
- Read a TCP conversation by its flags. A healthy connection starts with SYN, SYN-ACK, ACK. A SYN with no reply points to a block or an unreachable host. A SYN answered by RST means the port is closed.
- **Retransmissions**, repeated acknowledgements and **zero window** messages suggest loss or a receiver that cannot keep up.
- DNS, DHCP, Kerberos and SMB each have recognizable patterns, so the same skill applies to Windows problems such as slow logons.
- Captures can include **passwords and personal data**. Treat the file as sensitive, share it only with people who need it, and delete it afterward.
- Encrypted traffic shows the handshake and sizes but not the content.

### In practice
- Capture from the command line without extra tools, then convert for Wireshark:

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

- Work through it in order: did the client send the request, did the server receive it, did the server answer, did the answer arrive?
- Note the time of the test so you can find the right moment in a long capture.

### Common mistakes
- Capturing for an hour and drowning in data.
- Capturing on the wrong interface or the wrong side of a firewall.
- Concluding "the network is slow" from one retransmission. A few are normal.
- Leaving capture files on shared drives.

### Key terms
- **Packet capture**: a recording of the frames seen on an interface.
- **Display filter**: a Wireshark expression that shows only matching packets.
- **SYN, SYN-ACK, ACK**: the three steps that open a TCP connection.
- **Retransmission**: a packet sent again because no acknowledgement arrived.
- **SPAN port**: a switch port that copies traffic from other ports for capture.

## Lesson 4: Intermittent connectivity

A fault that is always there is easier to fix than one that comes and goes. The aim is to make the intermittent problem observable.

### Key ideas
- First collect facts: who is affected, which destinations, what time, how long, and what changed. Patterns such as "every hour" or "only on the third floor" point to causes.
- Common causes: a failing cable, port or **NIC**, a **duplex mismatch**, a **DHCP** pool running out, an **IP address conflict**, DNS records that round-robin between a good and a bad server, and **Wi-Fi** interference.
- A **flapping** link, one that goes down and up repeatedly, shows in the System log as network adapter disconnect and connect events.
- Power-saving settings can turn off the network adapter to save power. This is a classic cause on laptops and some servers.
- Load-balanced or multi-path designs may send some connections to a bad member, so only some requests fail.
- Compare working and failing cases. The difference between them is the lead.
- Change **one thing at a time** and note the result. Several changes at once leave you not knowing what fixed it.

### In practice
- Run a continuous test and keep the result, so you have timestamps:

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

- Check for a duplicate address in the System log (look for events from Tcpip about a conflict) and for DHCP lease exhaustion on the DHCP server.
- Swap the cable, move the switch port, then test another NIC, working from the cheapest and quickest swap to the most disruptive.

### Common mistakes
- Waiting for the user to say it happened again instead of logging continuously.
- Blaming the user's Wi-Fi or the "network team" before gathering any evidence.
- Fixing the symptom, such as restarting the adapter, and never finding the cause.
- Changing several settings together and losing track of what worked.

### Key terms
- **Intermittent fault**: a problem that appears and disappears.
- **Flapping**: a link or service going repeatedly up and down.
- **Duplex mismatch**: two ends of a link disagreeing about full or half duplex, causing errors under load.
- **IP address conflict**: two devices using the same address.
- **DHCP exhaustion**: a DHCP scope with no free addresses left.

## Lesson 5: Document findings

An investigation that lives only in your head disappears when you go home. Good notes make you faster the next time and make handover possible.

### Key ideas
- Write as you work. A timeline of what you tested, when, and what you saw is more reliable than memory.
- Record the **symptom**, the **scope** (who and what), the **tests** and their results, the **cause**, the **fix** and how you **verified** it.
- Separate **facts** from **guesses**. "The server did not answer on TCP 443 from three clients" is a fact. "The firewall is probably blocking it" is a hypothesis until tested.
- A **root cause** explains why it happened, not only what you did. Restarting a service is a workaround. Finding the leaking application is a cause.
- Keep evidence: command output, screenshots and capture file names. Remove passwords and personal data before sharing.
- Write for the next reader, who may be you in six months, or a colleague with no context.
- Feed the results back: update the monitoring, the runbook or the documentation so the same fault is caught sooner.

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

### Key terms
- **Root cause**: the underlying reason a problem happened.
- **Workaround**: a temporary action that hides a problem without fixing its cause.
- **Timeline**: a dated list of what happened and what you did.
- **Runbook**: written steps for handling a known kind of problem.
- **Verification**: a test that proves the fix worked.
