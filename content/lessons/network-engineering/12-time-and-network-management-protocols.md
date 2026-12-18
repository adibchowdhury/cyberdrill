# Module 12: Time and Network Management Protocols

A network you cannot see is a network you cannot fix. Four protocols give you that visibility: NTP keeps every device's clock correct, Syslog collects event messages, SNMP lets a monitoring system query and receive alerts from devices, and NetFlow records who is talking to whom. This module covers each one and finishes with how to design a management network that ties them together.

## Lesson 1: NTP and why time matters

Logs from ten devices are only useful together if every timestamp agrees. A router that thinks it is three minutes ahead makes an incident timeline impossible to read.

### Key ideas
- The **Network Time Protocol (NTP)** synchronizes clocks over the network. NTPv4 is defined in RFC 5905 and uses **UDP port 123**.
- NTP organises time sources into **strata**. Stratum 0 is a reference clock such as GPS or an atomic clock. Stratum 1 servers connect directly to one. Each hop away adds one stratum, so a client of a stratum 2 server is stratum 3. A lower number is closer to the source. Stratum 16 means "unsynchronized".
- A typical design uses a few internal servers that sync from trusted public sources, and every other device syncs from those internal servers. This keeps all clocks consistent and avoids every device contacting the internet.
- Time matters beyond logs. Kerberos in Active Directory rejects authentication when clocks differ by more than 5 minutes by default. Certificates have validity periods, and many security tools correlate events by timestamp.
- NTP carries time in UTC. The device's **time zone** is only a display setting. Many teams run all infrastructure in UTC to avoid confusion during daylight saving changes.
- NTP supports authentication, so clients can reject time from a source they do not trust.

### In practice
- Point a Cisco router at two NTP servers and set its time zone:

```
ntp server 10.0.0.10
ntp server 10.0.0.11
clock timezone UTC 0
```

- Check whether it has synchronized:

```
show ntp status
show ntp associations
show clock
```

`show ntp status` should say the clock is synchronized, and give the stratum and the server it is using. A new association can take several minutes to sync.

- On Windows, check and resync the clock:

```powershell
w32tm /query /status
w32tm /resync
```

### Common mistakes
- Setting the clock by hand on each device. It drifts again within days.
- Pointing every device at a different public server, so devices disagree by small amounts.
- Blocking UDP 123 on a firewall and wondering why synchronization never completes.
- Forgetting that `show clock` shows local time, which may not be UTC.

### Key terms
- **NTP**: a protocol for synchronizing clocks.
- **Stratum**: the distance, in hops, from a reference clock.
- **UTC**: Coordinated Universal Time, the common time standard.
- **Drift**: the way a device's clock slowly gets out of step.

## Lesson 2: Syslog and severity levels

Devices generate messages constantly: interfaces going down, logins, configuration changes. **Syslog** is the standard way to send those messages to one place.

### Key ideas
- Syslog is defined in RFC 5424 (the older format is RFC 3164). Devices commonly send syslog over **UDP port 514**. TCP and TLS transports exist for reliable delivery, and a TLS-protected transport uses port 6514.
- A syslog message has a **facility** (the kind of source), a **severity** (how serious) and the text. UDP syslog can be lost with no warning, so use a reliable transport for important logs where the device supports it.
- There are eight severity levels, numbered 0 to 7. A lower number is more serious:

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

- Setting a logging level of *N* sends messages of level *N* and every lower (more serious) number. Level 4 gives you warnings, errors, critical, alerts and emergencies.
- Local logs are small and vanish on reboot. A central **syslog server** keeps history, lets you search across devices and keeps evidence if a device is compromised or fails.
- Messages are only as good as their timestamps, which is why NTP comes first.

### In practice
- Send a Cisco device's logs to a central server and add timestamps with the date and millisecond:

```
service timestamps log datetime msec
logging host 10.0.0.20
logging trap informational
logging source-interface Loopback0
```

`logging trap informational` controls what is sent to the server. Levels can be given by name or number.

- Look at the local buffer and the logging settings:

```
show logging
```

- On a Linux server running rsyslog, send messages on to a central host with a line such as `*.* @@10.0.0.20:514` in a file under `/etc/rsyslog.d/`. The double `@@` means TCP, and a single `@` means UDP.

### Common mistakes
- Logging at `debug` level to a server. The volume can overwhelm both the device and the server.
- Sending logs from many different source addresses, so the server cannot tell which device is which. Use a fixed source interface.
- Storing logs only on the device itself.
- Forgetting that severity 0 is the most serious, not the least.

### Key terms
- **Syslog**: a standard for sending log messages over a network.
- **Facility**: the category of the process that produced the message.
- **Severity**: a level from 0 (emergency) to 7 (debug).
- **Syslog server**: a host that collects and stores logs.

## Lesson 3: SNMP versions and security

The **Simple Network Management Protocol (SNMP)** lets a monitoring system ask devices for facts such as interface counters, CPU load and temperature, and lets devices send alerts.

### Key ideas
- A **manager** (the monitoring system) talks to an **agent** on each device. Queries use **UDP port 161**. Alerts the device sends on its own, called **traps** or **informs**, go to the manager on **UDP port 162**.
- Data is stored in a **MIB** (Management Information Base), a tree of values named by **OIDs** (object identifiers). For example, `1.3.6.1.2.1.1.5.0` is the system name.
- Main operations: **Get** reads a value, **Set** changes one, and **Walk** reads a whole branch. A **trap** is an unacknowledged alert, while an **inform** is acknowledged.
- **SNMPv1 and v2c** authenticate only with a **community string**, which is sent in clear text and works like a shared password. Defaults such as `public` and `private` are well known and are among the first things attackers try. A write-enabled community can let someone change device settings.
- **SNMPv3** adds real security: user names, authentication (for example SHA) and optional encryption (for example AES). Its security levels are `noAuthNoPriv`, `authNoPriv` and `authPriv`. Use `authPriv` wherever devices support it.
- Whatever the version, limit who may poll the device with an access list, and give read-only access unless writing is genuinely needed.
- Polling is periodic, so SNMP shows trends and thresholds well. It is not a packet-level view of traffic.

### In practice
- A Cisco SNMPv3 setup with a read-only group requiring authentication and encryption (choose your own strong passwords):

```
snmp-server group MONITOR v3 priv
snmp-server user monitor1 MONITOR v3 auth sha <auth-password> priv aes 128 <priv-password>
snmp-server host 10.0.0.20 version 3 priv monitor1
snmp-server enable traps
```

- If you must use v2c for a legacy device, make it read-only, use a long random community string and restrict it to the monitoring server:

```
access-list 10 permit 10.0.0.20
snmp-server community <long-random-string> RO 10
```

- Query a device from a Linux host with the net-snmp tools:

```bash
snmpwalk -v3 -l authPriv -u monitor1 -a SHA -A '<auth-password>' -x AES -X '<priv-password>' 10.0.1.1 system
```

### Common mistakes
- Leaving the community strings `public` or `private`.
- Enabling SNMP write access on devices that only need to be monitored.
- Allowing SNMP from any address instead of the monitoring server only.
- Using v2c across untrusted links, where the community string can be read in transit.

### Key terms
- **SNMP**: a protocol to monitor and manage network devices.
- **MIB / OID**: the database of device values, and the number that names each one.
- **Trap / inform**: an alert sent by a device.
- **Community string**: the shared password used by SNMPv1 and v2c.
- **SNMPv3**: the version with user authentication and encryption.

## Lesson 4: NetFlow and traffic visibility

SNMP can tell you a link is 90% full. It cannot tell you why. **Flow data** answers: which hosts and which applications are using the bandwidth.

### Key ideas
- A **flow** is a series of packets sharing key fields, usually source and destination IP address, source and destination port, protocol and ingress interface. The device summarises each flow into a record rather than keeping every packet.
- **NetFlow** was created by Cisco. **IPFIX** (RFC 7011) is the IETF standard based on it, and sFlow is a related sampling-based alternative. Many vendors use their own names for similar features.
- Records are sent by an **exporter** (the router, switch or firewall) to a **collector**, where an **analyzer** shows top talkers, top applications and trends.
- Flow records show who talked to whom, how much and when. They do not include the packet payload. That makes them far smaller than a full capture and useful for capacity planning, billing, troubleshooting and detecting unusual behaviour such as a host sending large amounts of data to an unfamiliar address.
- Collecting flows on every interface of a busy device costs CPU and memory. Sampling, where only one in N packets is counted, reduces the load but makes the numbers estimates.
- Flows have timeouts. A long conversation is exported in pieces, so a collector adds them together.

### In practice
- A Cisco flexible NetFlow configuration, in the order the pieces depend on each other:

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

- Look at what the device has seen:

```
show flow monitor MONITOR-IPV4 cache
```

The collector's port is configurable; 2055 is a common choice, and IPFIX collectors often use UDP 4739.

### Common mistakes
- Monitoring only one direction of a link and missing half the traffic.
- Expecting flow data to show packet contents, or to replace a packet capture when you need to inspect a conversation.
- Forgetting that sampled data is approximate.
- Sending flows across a congested link so the exports are lost.

### Key terms
- **Flow**: a set of packets with the same key fields.
- **Exporter / collector**: the device that sends flow records, and the system that receives them.
- **NetFlow / IPFIX / sFlow**: the main flow export technologies.
- **Top talkers**: the hosts that send or receive the most traffic.

## Lesson 5: Build a management network

The monitoring tools only work if devices can reach them, and the tools themselves become a target. A deliberate management design brings the pieces together.

{{visual:management-network}}

### Key ideas
- **Management traffic** is the traffic used to run the network: SSH, SNMP, syslog, NTP and flow exports. It should be separated from user traffic, ideally on its own VLAN or network, called the **management network**.
- **In-band** management uses the same links as user traffic. **Out-of-band** management uses a separate path, such as a dedicated management port or a console server, so you can still reach a device when the production network is down.
- Give each device a stable address for management, such as a **loopback** interface, and set it as the source for syslog, SNMP and NTP so the servers always see the same address.
- Build the services once, centrally: two NTP servers, a syslog server, a monitoring system with SNMP and a flow collector. Point every device at them.
- Protect the management network. Allow only the administrators' addresses to reach device management, use SSH rather than Telnet, and restrict which sources the servers will accept.
- Document the design: which devices send what to which server, the community or SNMPv3 users, and the retention period for logs.
- Test it. Change something on a device, then confirm the log appears on the server, the clock matches and the monitoring system sees the device.

### In practice
- A typical order of work for a new device: set the hostname and loopback, point NTP at the internal servers, enable logging to the syslog server, configure SNMPv3, restrict access with an ACL, then add the device to the monitoring system.
- A simple check list to confirm a device is managed correctly:

```
show ntp status
show logging | include Logging to
show snmp
show ip ssh
```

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

### Key terms
- **Management network**: a separate network used to run and monitor devices.
- **Out-of-band management**: reaching a device over a path that does not use production links.
- **Loopback interface**: a virtual interface whose address stays up while the device is running.
- **Retention**: how long logs and data are kept.

## Lesson 6: PTP and time accuracy

NTP keeps clocks close enough for logs and certificates. Some networks need much tighter agreement, down to microseconds or better. The Precision Time Protocol (PTP) is built for that.

### Key ideas
- **PTP** is defined by IEEE 1588 (version 2, often called PTPv2). It synchronizes clocks across a LAN far more precisely than NTP, typically to well under a microsecond when the network is designed for it.
- **NTP vs PTP:** NTP usually reaches a few milliseconds or better on a LAN, and works across the internet. PTP needs support in the network and is normally used inside one site.
- The accuracy comes from **hardware timestamping**. Network cards and switches record the exact moment a PTP packet leaves or arrives, instead of letting software add unpredictable delay.
- A PTP network has a **grandmaster clock**, the best time source, usually fed by GPS or another reference. The **Best Master Clock Algorithm (BMCA)** lets clocks pick the grandmaster by comparing quality attributes.
- Clock roles: an **ordinary clock** has one PTP port (a server or end device); a **boundary clock** terminates PTP on each port and re-serves time downstream; a **transparent clock** passes PTP through and records the time the packet spent inside the switch so the receiver can correct for it.
- The basic exchange uses `Sync` and `Follow_Up` messages from the leader, then `Delay_Req` and `Delay_Resp` from the follower, so the follower can work out both its offset and the path delay.
- PTP over IPv4 uses UDP ports 319 (event messages) and 320 (general messages). Asymmetric paths, where the trip out takes longer than the trip back, are the main source of error.

### In practice
- Typical users are financial trading and its timestamping rules, mobile networks, broadcast video, power utilities and industrial control. If an application owner asks for "microsecond accuracy", that is a PTP design, not an NTP tweak.
- Every switch between grandmaster and clients should be a boundary or transparent clock. A normal switch adds variable queuing delay and ruins the accuracy.
- On a Linux server with a PTP-capable network card, the `linuxptp` tools show the idea:

```bash
sudo ptp4l -i eth0 -m          # run PTP on eth0, print messages
sudo phc2sys -s eth0 -c CLOCK_REALTIME -w   # copy the card clock to the system clock
```

- Check the reported offset from the leader. Small, stable numbers (nanoseconds to a few microseconds) mean the design works; large swings point to a switch that is not PTP-aware or to an asymmetric path.
- Keep NTP for everything that does not need PTP. Many sites run both.

### Common mistakes
- Using PTP through switches that do not support it and expecting microsecond accuracy.
- Choosing PTP when millisecond accuracy is enough, which adds cost and complexity for no benefit.
- Ignoring asymmetric paths, such as different fiber lengths for each direction.
- Trusting a single GPS antenna with no backup grandmaster or plan for GPS loss.

### Key terms
- **PTP (IEEE 1588)**: a protocol that synchronizes clocks to sub-microsecond accuracy.
- **Grandmaster clock**: the clock chosen as the time source for the PTP network.
- **Boundary clock**: a device that acts as follower upstream and leader downstream.
- **Transparent clock**: a switch that records how long a PTP packet spent inside it.
- **Hardware timestamping**: recording packet times in hardware for precision.
