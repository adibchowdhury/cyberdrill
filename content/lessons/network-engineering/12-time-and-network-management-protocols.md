# Module 12: Time and Network Management Protocols

A network you cannot see is a network you cannot fix. Four protocols give you that visibility: NTP keeps every device's clock correct, Syslog collects event messages, SNMP lets a monitoring system query devices and receive alerts from them, and NetFlow records who is talking to whom. This module teaches each one, then shows how to design a management network that ties them together, and finishes with the Precision Time Protocol for the rare networks that need clocks accurate to microseconds. One small company network runs through the whole module: a core router `R1` at `10.0.1.1`, an NTP server at `10.0.0.10`, a syslog server at `10.0.0.20`, a monitoring server at `10.0.0.20` as well, and a flow collector at `10.0.0.30`.

## Lesson 1: NTP and why time matters

Imagine a firewall, a router and a file server all log a problem within the same few seconds. When you open the three logs, the firewall says 14:02, the router says 14:05 and the server says 13:58. You cannot tell which event came first, so you cannot tell what caused what. Every device keeps its own clock, and cheap clocks drift. The Network Time Protocol (NTP) exists so that all of them agree. By the end of this lesson you should be able to explain how NTP gets accurate time from an authoritative source to every device, why a company runs its own time servers, and how to check that a device is synchronized.

### Why clocks drift and why it matters

The clock in a router or server is driven by a small quartz crystal. Crystals are not perfect: temperature changes and manufacturing differences make a clock run slightly fast or slow, and the error, called **drift**, can reach several seconds a week. Setting the time by hand fixes it for a few days and then it slips again, and a hundred devices set by hand will never agree with each other.

Wrong time causes real faults, not only untidy logs. Security investigations depend on lining up events from many devices, and a timeline built on disagreeing clocks is unusable as evidence. Certificates have a start and an end date, so a device whose clock is wrong may reject a valid certificate as "not yet valid" or "expired". Kerberos, the sign-in protocol used by Active Directory, rejects a request when the two computers' clocks differ by more than 5 minutes by default, so a server with a bad clock suddenly stops accepting logins. Scheduled jobs, backups and licence checks all depend on the time as well.

### How NTP gets time from a clock to a device

NTP, version 4 of which is defined in RFC 5905, synchronizes clocks over the network using **UDP port 123**. A client sends a request containing its own timestamp. The server replies with the time it received the request and the time it sent the reply. The client notes when the reply arrived. From these four timestamps it can estimate two things: how long the round trip took, and how far its own clock is from the server's. It then corrects its clock. For a small error it speeds the clock up or slows it down slightly until it catches up, so programs rarely see time jump. Only when the error is large, more than 125 milliseconds in the NTP standard, does a client step the clock straight to the right time. It repeats this regularly, and a client with several servers compares them and discards one that disagrees with the others.

NTP always carries time in **UTC**, Coordinated Universal Time, the world's common time standard. A device's **time zone** is only a display setting applied afterwards. That is why many teams set every router and server to show UTC: during a daylight saving change, logs in local time contain an hour that repeats or goes missing, and logs from sites in different time zones are harder to compare.

### Strata: how far from the real clock

Accurate time has to come from somewhere. **Stratum 0** is a reference clock, such as a GPS receiver or an atomic clock; these are not on the network themselves. A **stratum 1** server is attached directly to one. A server that gets its time from a stratum 1 server is stratum 2, its clients are stratum 3, and so on. The stratum number is simply the distance in hops from the reference, so a lower number is closer to the source. A stratum of 16 means "unsynchronized" and clients will not use it. Higher strata are not "worse" in an important way for ordinary networks; a few hops add only tiny errors.

### Designing time for a company

You could point every device at a public server on the internet, but that is wasteful and less predictable: each device would pick different servers and disagree by small amounts, and every device would need internet access for something so basic. The usual design is a few **internal NTP servers** that synchronize from trusted sources, such as a public pool or a GPS-connected clock, and every other device synchronizes from those internal servers. All clocks then follow the same source. Because NTP chooses the best answer by comparing sources, give each client three or four servers if you can; with only two, a client cannot tell which is wrong when they disagree. The configuration for our small network uses two internal servers.

On Windows, domain members take time automatically from the domain: ordinary computers follow their domain controller, and the domain's time hierarchy ultimately depends on the domain controller that holds the PDC emulator role, which should be pointed at a reliable external or internal source. NTP also supports authentication, so a client can refuse time from a source it does not trust.

### In practice

- Point the Cisco router `R1` at two internal servers and set its display time zone to UTC:

```
ntp server 10.0.0.10
ntp server 10.0.0.11
clock timezone UTC 0
```

- Check whether it has synchronized. A new association can take several minutes to settle, so a freshly configured device may show "unsynchronized" for a while:

```
show ntp status
show ntp associations
show clock
```

`show ntp status` should say the clock is synchronized and give the stratum and the server in use. `show ntp associations` lists each configured server and marks the chosen one with an asterisk.

- On a Windows computer, check where it takes its time from and force a fresh synchronization:

```powershell
w32tm /query /status
w32tm /resync
```

### Common mistakes

- Setting the clock by hand on each device. It drifts again within days.
- Pointing every device at a different public server, so they disagree by small amounts.
- Blocking UDP 123 on a firewall and wondering why synchronization never completes.
- Forgetting that `show clock` shows local time, which may not be UTC.

### Key ideas

- NTP synchronizes clocks over UDP port 123 and carries time in UTC; the time zone is only a display setting.
- Stratum is the distance in hops from a reference clock; 16 means unsynchronized.
- Run a few internal servers that all devices use, rather than many devices each using the internet.
- Wrong time breaks log analysis, certificates and Kerberos logins.

### Key terms

- **NTP**: a protocol for synchronizing clocks.
- **Stratum**: the distance, in hops, from a reference clock.
- **UTC**: Coordinated Universal Time, the common time standard.
- **Drift**: the way a device's clock slowly gets out of step.
- **Kerberos**: the sign-in protocol used by Active Directory, which depends on close clocks.

## Lesson 2: Syslog and severity levels

When something goes wrong on a network device, the first place you look is its log: an interface went down, someone logged in, a configuration changed. But each device keeps only a small log in memory, which is erased when the device restarts, and checking fifty devices one at a time takes too long. **Syslog** is the standard way for devices to send those messages to one central place as they happen. This lesson teaches what a syslog message contains, how its severity levels work, and how to send and filter messages sensibly.

### What a syslog message is

A syslog message is a short line of text with a little structure added in front. The structure is defined in RFC 5424; an older format in RFC 3164 is still very common on network equipment. Every message carries a **facility**, which names the kind of source such as the kernel, the mail system, authentication, or one of eight reserved "local" categories (`local0` to `local7`) that devices use for their own purposes. It also carries a **severity**, a number saying how serious the event is, and then the message itself, with a timestamp and the name of the sending device. A typical Cisco message looks like this:

```
Dec 23 08:15:02.114: %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down
```

The `3` in the middle is the severity, and `LINK-3-UPDOWN` is the message code: facility, severity and mnemonic. Learning to read these codes quickly is a large part of reading logs.

### The eight severity levels

Severity runs from 0 to 7, and the confusing part is that **lower numbers are more serious**:

| Level | Name | Meaning |
|---|---|---|
| 0 | Emergency | System is unusable |
| 1 | Alert | Act immediately |
| 2 | Critical | Critical condition |
| 3 | Error | Error condition |
| 4 | Warning | Warning condition |
| 5 | Notice | Normal but significant |
| 6 | Informational | Routine information |
| 7 | Debug | Debugging detail |

Setting a logging level of *N* means "send messages of level *N* and every more serious level". Level 4, warnings, gives you warnings, errors, critical messages, alerts and emergencies, but not notices or anything routine. The interface-down message above is level 3, an error, so it is delivered at nearly any sensible setting. Choosing the level is a balance. Too serious a threshold and you miss useful context; too detailed, such as debug, and a busy device produces an enormous stream that can slow the device itself and bury the important messages. A common choice for ordinary devices is informational, level 6.

### Sending logs over the network

Syslog traditionally uses **UDP port 514**. UDP sends a message without checking that it arrived, so a message can be lost when the network or the server is busy, and nobody will know. For important logs, use a reliable transport where the device supports it: syslog over TCP is widely used, and RFC 5425 defines syslog over TLS, normally on **port 6514**, which also encrypts the messages so they cannot be read or changed in transit.

A central **syslog server** is a computer that receives these messages and stores them. It gives you three things the device cannot: history that survives reboots, one place to search across every device at once, and a trustworthy record if a device fails or is attacked, since an intruder who takes control of a router can erase its local log but not copies already sent away. All of this assumes correct timestamps, which is why NTP comes first in this module.

### Reading a log in practice

Suppose users report that the office network dropped for a minute at 08:15. On the syslog server you search for that time across all devices. You find the level 3 interface-down message from the switch `SW1` at 08:15:02, then a level 5 message from `R1` saying a routing neighbour was lost at 08:15:04, then an up message at 08:16:10. Reading in order, the story is clear: a switch port failed first, the router noticed two seconds later, and the link recovered after about a minute. Without central logs and agreeing clocks you would have had to log in to each device and guess the order. This is the real value of syslog: it turns separate events into one timeline.

### Making messages useful

Two small settings make a large difference. First, turn on timestamps that include the date and the milliseconds, because many devices stamp messages with only the time since boot by default. Second, set a fixed **source interface**, so every message from a device arrives from the same address. A router has many interfaces and addresses, and without this the server may see the same router under several different addresses and treat them as different devices. A loopback interface, covered in lesson 5, is the usual choice because it stays up as long as the device does.

### In practice

- Send `R1`'s logs to the central server, with detailed timestamps and a fixed source address:

```
service timestamps log datetime msec
logging host 10.0.0.20
logging trap informational
logging source-interface Loopback0
```

`logging host` names the server, `logging trap informational` sets which severities go to it (by name or number), and `logging source-interface` fixes the source address.

- Look at the device's local buffer and its logging settings:

```
show logging
```

- On a Linux server running rsyslog, forward every message to the central host with a line such as the following in a file under `/etc/rsyslog.d/`. The double `@@` means TCP; a single `@` would mean UDP:

```
*.* @@10.0.0.20:514
```

### Common mistakes

- Logging at `debug` level to a server. The volume can overwhelm both the device and the server.
- Sending logs from many different source addresses, so the server cannot tell which device is which.
- Storing logs only on the device itself.
- Forgetting that severity 0 is the most serious, not the least.

### Key ideas

- A syslog message has a facility, a severity from 0 to 7 and text; lower numbers are more serious.
- A logging level sends that severity and everything more serious.
- UDP 514 can lose messages; TCP and TLS (port 6514) are more reliable.
- A central server keeps history and evidence; timestamps and a fixed source address make the logs usable.

### Key terms

- **Syslog**: a standard for sending log messages over a network.
- **Facility**: the category of the process that produced the message.
- **Severity**: a level from 0 (emergency) to 7 (debug).
- **Syslog server**: a host that collects and stores logs.
- **Source interface**: the interface whose address a device uses as the source of its messages.

## Lesson 3: SNMP versions and security

Syslog tells you what a device decided to report. Often you want the opposite: you want to ask a device a question right now, such as "how busy is your CPU?", "how many errors has port 12 seen?" or "what is your temperature?", and to do it for hundreds of devices every few minutes. The **Simple Network Management Protocol (SNMP)** is the standard way to do this. It is also one of the most commonly misconfigured protocols, so this lesson spends time on how it works and how to secure it.

### Managers, agents and the MIB

SNMP has two roles. A **manager** is the monitoring system. An **agent** is a small piece of software inside each device that knows how to answer questions about it. The manager sends queries to the agent on **UDP port 161**. An agent can also speak first: when something important happens, such as a link going down, it sends an alert to the manager on **UDP port 162**. These alerts come in two kinds. A **trap** is sent once with no confirmation, so it may be lost. An **inform** is acknowledged by the manager and resent if no acknowledgement arrives.

What can the manager ask for? Every value a device can report is stored in a tree called the **MIB** (Management Information Base), and each value is named by a number path called an **OID**, an object identifier. For example, `1.3.6.1.2.1.1.5.0` is the device's system name. Vendors publish MIBs that translate those number paths into names, so a monitoring system can show "ifInErrors" instead of a string of digits. The main operations are **Get**, which reads one value, **Set**, which changes a value, and **Walk**, which reads a whole branch of the tree. Set is the dangerous one: a manager that can write values can change a device's configuration.

### The three versions

**SNMPv1** and **SNMPv2c** protect access with a **community string**. This is a shared word that works like a password, and it is sent across the network in clear text, so anyone who can see the traffic can read it. Defaults such as `public` and `private` are well known and are among the first things an attacker tries. A read-write community can let an attacker change settings on the device, not just read them.

**SNMPv3** fixes this. It adds user names, **authentication** to prove who is asking (for example with SHA) and optional **encryption** to hide the content (for example with AES). It defines three security levels: `noAuthNoPriv` (nothing), `authNoPriv` (users are authenticated, traffic is readable) and `authPriv` (authenticated and encrypted). Use `authPriv` wherever the devices support it.

### A polling cycle, step by step

Here is what a monitoring system actually does each time it checks `R1`. Every five minutes it sends a Get request to `10.0.1.1` on UDP 161 asking for the byte counter of an interface, identified by its OID. The agent replies with a number, for example 8,412,903,115 bytes. Five minutes later the manager asks again and gets 8,712,903,115. It subtracts the two numbers and divides by 300 seconds to get the traffic rate, then draws the point on a graph. Counters only grow until they wrap around to zero or the device restarts, so it is the difference between two readings that carries meaning, and a good monitoring system allows for a wrap. This is why polling gives smooth trends and why a very short spike between two polls can be missed. Traps cover that gap: the agent does not wait for the next poll to report that a link has gone down.

### Securing SNMP in practice

Because the manager holds the keys to every device, treat the monitoring server like a router: patch it, restrict who can log in, and keep its credentials out of shared documents. Whatever the version, three habits apply. Give read-only access unless writing is genuinely needed, and in most monitoring it is not. Limit who may poll the device with an access list so only the monitoring server can talk to the agent. And do not leave default community strings or accounts in place. If an old device supports only v2c, make its community read-only, long and random, and restricted to the monitoring server, and avoid sending it across untrusted links.

It also helps to know what SNMP is good for. Because the manager polls at intervals, often every one to five minutes, SNMP is excellent for trends and thresholds, such as "alert when a link stays above 90% busy". It is not a view of individual conversations; for that, lesson 4 introduces flow data.

### In practice

- A Cisco SNMPv3 setup for `R1` with a group requiring authentication and encryption, a user, and a trap destination. Choose your own strong passwords in place of the placeholders. The exact options vary between IOS versions, so check the command reference for your platform:

```
snmp-server group MONITOR v3 priv
snmp-server user monitor1 MONITOR v3 auth sha <auth-password> priv aes 128 <priv-password>
snmp-server host 10.0.0.20 version 3 priv monitor1
snmp-server enable traps
```

- If you must use v2c for a legacy device, make it read-only, use a long random string and restrict it to the monitoring server:

```
access-list 10 permit 10.0.0.20
snmp-server community <long-random-string> RO 10
```

`RO` means read-only, and `10` ties the community to the access list.

- Test from a Linux host with the net-snmp tools. This walks the `system` branch of the tree using v3 authentication and encryption:

```bash
snmpwalk -v3 -l authPriv -u monitor1 -a SHA -A '<auth-password>' -x AES -X '<priv-password>' 10.0.1.1 system
```

The output lists names such as `sysName`, `sysUpTime` and `sysDescr` with their values. If you get a timeout, check the access list, the user name and the passwords.

### Common mistakes

- Leaving the community strings `public` or `private`.
- Enabling SNMP write access on devices that only need to be monitored.
- Allowing SNMP from any address instead of the monitoring server only.
- Using v2c across untrusted links, where the community string can be read in transit.

### Key ideas

- A manager queries agents on UDP 161; agents send traps and informs to the manager on UDP 162.
- Values live in the MIB and are named by OIDs; Get, Set and Walk are the main operations.
- v1 and v2c rely on a clear-text community string; v3 adds users, authentication and encryption.
- Use read-only access, `authPriv`, and an access list limiting who can poll.

### Key terms

- **SNMP**: a protocol to monitor and manage network devices.
- **MIB / OID**: the database of device values, and the number that names each one.
- **Trap / inform**: an alert sent by a device, without or with acknowledgement.
- **Community string**: the shared password used by SNMPv1 and v2c.
- **SNMPv3**: the version with user authentication and encryption.

## Lesson 4: NetFlow and traffic visibility

SNMP can tell you that the link from `R1` to the internet is 90% busy. It cannot tell you why. Is it a backup job, a software update, someone streaming video, or an infected computer sending data out? To answer that you need to know which hosts and which applications are generating the traffic. **Flow data** provides that answer, and this lesson explains what a flow is, how devices export them, and what you can and cannot learn from them.

### What a flow is

A **flow** is a series of packets that belong together: they share the same key fields, normally the source and destination IP address, the source and destination port, the protocol, and the interface the traffic came in on. A single web download between the laptop `10.0.2.15` and a web server `203.0.113.10` on port 443 is one flow, however many thousands of packets it contains. Instead of keeping every packet, the device keeps a summary record per flow: the key fields plus how many packets and bytes there were, and when the flow started and ended.

This is a very efficient trade-off. A record is far smaller than the traffic it describes, so a router can keep millions of them and export them cheaply. What you lose is the content: flow records tell you who talked to whom, using which port, how much and when, but not the data inside the packets. For many questions that is exactly enough.

### Exporters, collectors and analyzers

The technology comes in a few flavours. **NetFlow** was created by Cisco. **IPFIX** (Internet Protocol Flow Information Export, RFC 7011) is the IETF standard based on NetFlow version 9. **sFlow** is a related technology that works by sampling packets rather than tracking every flow. Vendors often give their own names to similar features, so read the documentation for the platform you have.

Three parts take part. The **exporter** is the router, switch or firewall that watches the traffic and builds the records. It sends them across the network to a **collector**, a server that receives and stores them. An **analyzer**, often part of the same product, turns the stored records into reports: top talkers, top applications, traffic by hour. Collectors listen on a UDP port that you configure; 2055 is a common choice for NetFlow, and IPFIX collectors commonly use UDP 4739.

### What flow data is good for

With flow data the "90% busy" problem becomes answerable. The analyzer shows that one internal host, `10.0.2.77`, sent about 40 GB to an unfamiliar address overnight. That tells you whether to investigate a backup job or a possible data theft. Beyond that, flows are used for capacity planning, such as deciding which links need upgrading, for checking that a new rule or QoS policy works, and for security, since an unusual pattern like a server suddenly contacting many outside addresses stands out in flow records.

Flow data is not a full capture. If you need to read the contents of a conversation to see exactly what an application said, you need a packet capture, which is much larger and is taken only when needed.

### Reading a flow record

A typical record looks like this when written out in plain words: source `10.0.2.77`, destination `198.51.100.25`, protocol TCP, source port 51234, destination port 443, 31,200,000 packets, 41,800,000,000 bytes, started 01:12, ended 01:48. The destination port tells you it was HTTPS, so the traffic was encrypted web traffic or something using the same port. The size and the hour are what stand out. A normal workstation does not upload about 40 GB to an unknown address at 1 a.m. You would next look at who uses that workstation and what runs on it. Notice how much was learned without ever seeing a single byte of content. The analyzer does this at scale by sorting millions of records and showing only the largest or the strangest.

### The cost, sampling and timeouts

Tracking every flow on a busy device costs CPU and memory, especially on every interface. Two techniques manage that. **Sampling** counts only one packet in every N, so the device does less work, but the numbers become estimates, which is fine for spotting large flows and poor for exact billing. And **timeouts** limit how long a flow stays in the cache: a long conversation is exported in several pieces, because an active flow is reported periodically, so the collector adds the pieces together.

Also choose interfaces carefully. Monitor the traffic going in on the interfaces where you want to see it: monitoring input on every interface covers both directions of every link, whereas watching only one direction of one link shows half of what happens.

### In practice

- A Cisco flexible NetFlow configuration for `R1`, written in the order the parts depend on each other: first where to send records, then what to record, then which interface to watch. This is the form for IOS and IOS XE; check your platform's guide:

```
flow exporter EXPORT-TO-COLLECTOR
 destination 10.0.0.30
 transport udp 2055
flow monitor MONITOR-IPV4
 exporter EXPORT-TO-COLLECTOR
 record netflow ipv4 original-input
interface GigabitEthernet0/1
 ip flow monitor MONITOR-IPV4 input
```

- Look at what the device has seen so far:

```
show flow monitor MONITOR-IPV4 cache
```

The output lists current flows with their addresses, ports, and packet and byte counts. If the cache is empty, check that the monitor is applied to the interface and that traffic is flowing in that direction.

### Common mistakes

- Monitoring only one direction of a link and missing half the traffic.
- Expecting flow data to show packet contents, or to replace a packet capture when you need to inspect a conversation.
- Forgetting that sampled data is approximate.
- Sending flows across a congested link so the exports are lost.

### Key ideas

- A flow is a set of packets with the same key fields, summarised into one record.
- Exporters send records to a collector; an analyzer shows top talkers and trends.
- Flows tell you who, how much and when, not what was in the packets.
- Sampling and timeouts keep the load manageable, at the cost of exact numbers.

### Key terms

- **Flow**: a set of packets with the same key fields.
- **Exporter / collector**: the device that sends flow records, and the system that receives them.
- **NetFlow / IPFIX / sFlow**: the main flow export technologies.
- **Top talkers**: the hosts that send or receive the most traffic.
- **Sampling**: counting only one packet in every N to reduce load.

## Lesson 5: Build a management network

NTP, syslog, SNMP and flow export each work alone, but a real network needs them to work together, reliably, and without becoming a way in for attackers. The monitoring servers collect everything about the network and can often change it, which makes them valuable targets. A deliberate **management network** design solves both problems: it gives every device a predictable path to the tools, and it keeps that path away from ordinary users. This lesson shows how to design one for the small company network used in this module.

### Management traffic and why to separate it

**Management traffic** is the traffic used to run the network rather than to do the company's work: administrators connecting by SSH, SNMP polling, syslog, NTP and flow exports. It is sensitive because it can reveal the layout of the network or change it, and it must keep working when ordinary traffic is overloaded. Mixing it with user traffic means a user's computer sits on the same network segment as the router's login prompt, and a flood of user traffic can starve monitoring at the moment you need it.

The standard answer is a separate **management network**, usually its own VLAN and address range, such as `10.0.0.0/24` for the servers and a range for device management addresses. Only administrators' workstations and the management servers are allowed to reach it, using firewall rules or access lists. Users cannot reach the devices' login services at all.

### In-band and out-of-band management

**In-band** management reaches devices over the same links that carry user traffic. It is simple and cheap, but if a link or a configuration mistake takes down the production network, you lose your view and your way in together. **Out-of-band** management uses a separate path: a dedicated management port on the device connected to a separate switch, or a **console server** that connects to each device's serial console port and is reachable over its own link, for example a cellular connection. When a router fails to boot or has had its configuration broken, out-of-band access is how you recover it without driving to the site. Large networks use out-of-band for critical devices; a small one may accept in-band and keep a console cable.

### A stable address for every device

A router may have a dozen interfaces and addresses, and an interface can go down while the router is fine. If you identify a device by one of its physical interface addresses, monitoring breaks whenever that interface fails. A **loopback interface** is a virtual interface that exists only in software and stays up as long as the device runs. Give each device a loopback address, for example `R1` gets `10.0.255.1`, and use it as the **source** for syslog, SNMP, NTP and flow exports. The servers then always see the same address for the same device, and you can write simple access lists and server rules around it.

### Build services once, point devices at them

Resist configuring a different set of tools on every device. Build the services once, centrally: two NTP servers, a syslog server, a monitoring system that polls with SNMP, and a flow collector. Then every device is configured to use the same servers. Standard templates make this reliable; with fifty switches configured by hand, small differences creep in, and the one with a typo in its syslog address is the one that fails when you need its logs. Document the design too: which devices send which data to which servers, which SNMPv3 users exist, and how long logs are kept. The **retention** period matters both for investigating old incidents and, in some organisations, for rules about records.

### Protect it and test it

Protect the management network itself. Allow device logins only from administrators' addresses, use SSH rather than Telnet because Telnet sends passwords in clear text, and tell the servers which sources they accept data from. Then test the whole chain, not just the configuration. Make a change on a device, then confirm that the log message appears on the server, that the device's clock matches, that the monitoring system shows it as up and graphs its interfaces, and that flow records arrive from it. A setup that has never been tested usually has one part quietly not working.

{{visual:management-network}}

Follow the diagram from the device outwards: each device sends time requests, logs, SNMP data and flow records over the management network to the central tools, while administrators reach the devices only through the management network.

### In practice

- A sensible order of work for a new device: set the hostname and loopback address, point NTP at the internal servers, enable logging to the syslog server, configure SNMPv3, restrict access with an access list, then add the device to the monitoring system.
- A short checklist to confirm a Cisco device is managed correctly:

```
show ntp status
show logging | include Logging to
show snmp
show ip ssh
```

These show, in order: synchronized time, the logging destination, SNMP status and counters, and whether SSH is enabled.

- Generate a test message and look for it on the central server:

```
send log "management test from this device"
```

If your platform does not support `send log`, make a harmless change such as entering and leaving configuration mode, which creates a syslog message on most Cisco devices.

### Common mistakes

- Putting management interfaces on the same network as user devices.
- Having a monitoring system that depends on the network it is monitoring, with no out-of-band path when the network fails.
- Configuring each device by hand and ending up with different settings. Use templates.
- Never testing that logs, time and polling actually arrive.

### Key ideas

- Management traffic (SSH, SNMP, syslog, NTP, flows) belongs on a separate, protected management network.
- Out-of-band access keeps working when the production network is down.
- A loopback address gives each device one stable identity as the source of its management traffic.
- Build the services once, configure devices from templates, document the design and test it end to end.

### Key terms

- **Management network**: a separate network used to run and monitor devices.
- **In-band management**: managing a device over the same links that carry user traffic.
- **Out-of-band management**: reaching a device over a path that does not use production links.
- **Loopback interface**: a virtual interface whose address stays up while the device is running.
- **Retention**: how long logs and data are kept.

## Lesson 6: PTP and time accuracy

NTP keeps clocks close enough for logs, certificates and logins, typically within about a millisecond on a good local network. Some networks need far tighter agreement. A stock exchange must prove the order of trades to a fraction of a millisecond, a mobile network needs its radio equipment timed to a few microseconds, and a factory may coordinate robots to the microsecond. The **Precision Time Protocol (PTP)** is built for that. This lesson explains how PTP achieves accuracy NTP cannot, what a PTP network contains, and when it is worth the extra cost.

### Why NTP cannot do better

NTP works at the software level. A request leaves a program, passes through the operating system and network card, crosses the network, and returns the same way. Each step adds a delay that varies from moment to moment: the operating system is busy, a switch queues the packet behind others. Because NTP assumes the time out equals the time back, uneven delays become errors in the result, and these leave a typical error of around a millisecond on a local network, sometimes better, but not a figure you can guarantee down to microseconds.

### How PTP does better

PTP is defined by IEEE 1588; the version in use today is version 2, often called PTPv2. It reaches accuracy well under a microsecond on a network built for it, using two techniques. The first is **hardware timestamping**: network cards and switches record the exact moment a PTP packet leaves or arrives using a clock in the hardware, instead of letting software add unpredictable delay. The second is that the switches themselves take part, correcting for the time a packet spends inside them.

The exchange is simple to follow. The time source sends a `Sync` message and records exactly when it left, sending that time in the message or in a `Follow_Up`. The follower notes when it arrived. Then the follower sends a `Delay_Req` and notes when it left; the source replies with `Delay_Resp` containing the time it arrived. From these four times the follower can work out two numbers: how far its clock is offset from the source's, and how long the path takes. It adjusts its clock by the offset, and repeats this many times a second to stay accurate.

### The clocks in a PTP network

A PTP network has a **grandmaster clock**, the best time source, normally fed by GPS or another reference. Clocks choose it using the **Best Master Clock Algorithm (BMCA)**: each clock announces its quality, such as accuracy and priority, and all the clocks agree on the best one. If it fails, the next best takes over, so you should plan a backup. A clock feeds time down to others in the network, and each has one of a few roles:

| Clock role | What it does |
| --- | --- |
| Ordinary clock | One PTP port; a time source or an end device |
| Boundary clock | Takes time from upstream on one port and acts as source on the others |
| Transparent clock | Passes PTP through and records how long each packet spent inside, so the receiver can correct for it |

Standard documentation also uses the words "master" and "slave"; "leader" and "follower" are used in newer text and mean the same thing.

The key point is that **every switch between the grandmaster and the clients must be a boundary or transparent clock**. An ordinary switch adds a variable queuing delay and silently destroys the accuracy PTP was meant to provide. PTP over IPv4 uses UDP ports 319 for event messages (the ones that need exact timestamps) and 320 for general messages.

### Why the follower needs four timestamps

It is worth seeing why four times are needed. Call them t1 (the source sends Sync), t2 (the follower receives it), t3 (the follower sends Delay_Req) and t4 (the source receives it). The difference t2 minus t1 is the true path delay plus the amount the follower's clock is ahead of the source. The difference t4 minus t3 is the path delay minus that same amount. Add the two differences and the offset cancels, leaving twice the delay, so the delay is half the sum. Subtract them and the delay cancels, leaving twice the offset. That is how one exchange separates "how far away is the source" from "how wrong is my clock". The method rests on one assumption, that the path delay is the same in both directions, which is exactly why asymmetry causes error.

### The main source of error and when to use PTP

PTP assumes the trip out takes the same time as the trip back. If the two directions differ, for example because the fibre to one side is longer or the path uses different equipment, the follower's estimate is wrong by half the difference. This **asymmetry** is the main source of error in a well-designed network and has to be measured and corrected for.

PTP is a specialist tool. Financial trading, mobile networks, broadcast video, power utilities and industrial control are typical users. If an application owner asks for "microsecond accuracy", that is a PTP project that touches switches and servers, not an NTP setting. For everything else, NTP is enough, and many sites run both: NTP for ordinary devices, PTP in the one area that needs it.

### In practice

- On a Linux server with a PTP-capable network card, the `linuxptp` package shows the idea. The first command runs PTP on a network interface and prints messages; the second copies the card's hardware clock to the system clock:

```bash
sudo ptp4l -i eth0 -m
sudo phc2sys -s eth0 -c CLOCK_REALTIME -w
```

- Read the offset reported by `ptp4l`. Small, stable values, from nanoseconds to a few microseconds, mean the design works. Large swings point to a switch that is not PTP-aware or to an asymmetric path.
- When designing, list every device between the grandmaster and each client and confirm that each supports boundary or transparent clock mode before purchase.

### Common mistakes

- Using PTP through switches that do not support it and expecting microsecond accuracy.
- Choosing PTP when millisecond accuracy is enough, which adds cost and complexity for no benefit.
- Ignoring asymmetric paths, such as different fibre lengths for each direction.
- Trusting a single GPS antenna with no backup grandmaster or plan for GPS loss.

### Key ideas

- PTP (IEEE 1588) synchronizes clocks to well under a microsecond using hardware timestamping and PTP-aware switches.
- A grandmaster, chosen by the Best Master Clock Algorithm, feeds time to ordinary, boundary and transparent clocks.
- Offset and path delay are calculated from four timestamps; asymmetric paths cause the main errors.
- Use PTP only where the application demands it; NTP remains right for most devices.

### Key terms

- **PTP (IEEE 1588)**: a protocol that synchronizes clocks to sub-microsecond accuracy.
- **Grandmaster clock**: the clock chosen as the time source for the PTP network.
- **Boundary clock**: a device that acts as follower upstream and leader downstream.
- **Transparent clock**: a switch that records how long a PTP packet spent inside it.
- **Hardware timestamping**: recording packet times in hardware for precision.
