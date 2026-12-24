# Module 35: DHCP and Time Synchronisation

Two quiet services decide whether a network feels reliable. DHCP hands out addresses and settings so nobody types them by hand. Time synchronisation keeps every server's clock in step, and when it fails, logs stop lining up and certificates and logins start to break in confusing ways. This module follows a small office network, 192.168.10.0/24, with a gateway at 192.168.10.1, a DNS server at 192.168.10.2 and a handful of servers: web01, web02 and db01. You learn how DHCP works, how to run a small DHCP server with `dnsmasq`, why accurate time matters, how to use `chrony` and `timedatectl`, and how to find the cause of drift.

## Lesson 1: How DHCP works

Imagine setting up fifty laptops and a printer on the office network. Each needs an IP address that nobody else uses, a subnet mask, the address of the gateway that leads to other networks and the address of a DNS server. Typing those into every machine is slow, and one typo, such as two machines with the same address, causes faults that are hard to trace. The Dynamic Host Configuration Protocol, DHCP, removes the work: a machine joins the network and asks for its settings, and a DHCP server answers. By the end of this lesson you will be able to describe the exchange step by step, explain leases and reservations, and recognise the symptoms when DHCP fails.

### What a DHCP server hands out

In one exchange, a DHCP server gives a client an **IP address**, a **subnet mask** that says which part of the address names the network, a **default gateway** (the router that leads off the network), one or more **DNS servers**, and often a search domain, a suffix added to short names. DHCP runs over UDP. The server listens on port **67** and the client uses port **68**. Each item has a numeric code in the protocol, called an option, and a server can send many others, such as a time server or a boot file for network installs, which is why the same service can set up both laptops and servers being installed from the network. Whatever the client is given, it is given for a limited time, which the next sections explain.

### The four steps: DORA

A new client has a puzzle: it has no address, so it cannot send a normal message to a server whose address it does not know either. DHCP solves it with broadcasts, messages sent to every machine on the local network, in four steps whose first letters spell **DORA**.

1. **Discover**: the client broadcasts "is there a DHCP server out there?" from the address 0.0.0.0.
2. **Offer**: a server that hears it replies with an address it is willing to give, such as 192.168.10.101, plus the other settings.
3. **Request**: the client broadcasts that it accepts that offer. The broadcast matters, because if two servers answered, it tells the other one that its offer was declined.
4. **Acknowledge**: the chosen server confirms, and the client starts using the address.

Before it commits, a careful client may check the address is not already in use. The whole exchange takes a fraction of a second, which is why you rarely notice it.

### Leases, renewal and reservations

The address is not given away for ever. It is **leased** for a period fixed by the server, say twelve hours. This lets a server reclaim addresses from laptops that have gone home, so a small pool can serve many more devices than it has addresses. The client does not wait for the lease to run out. At half the lease time it asks the same server to **renew**, and if that server does not answer, it begins asking any server at seven-eighths of the lease. If the lease expires without an answer, the client must stop using the address. These timers are defined by the protocol's standard, RFC 2131.

Some devices must keep the same address: a printer that everyone's computers point at, for example. A **reservation** tells the server to always give one device the same address, recognised by its hardware **MAC address**. The device still uses DHCP, so you manage its address in one place. Servers that other systems depend on can have a reservation too, but many administrators prefer a fixed address configured on the server itself, so that the server still works if the DHCP server is down.

### When the server is on another network

Broadcasts stop at routers. A client on the 192.168.20.0/24 network cannot reach a DHCP server on 192.168.10.0/24 by shouting. A **DHCP relay**, a feature of the router, listens for the broadcasts and forwards them to the server as ordinary messages, adding which network they came from so the server can pick an address from the right pool. One server can then serve every network in the building. The relay is configured on the router, not on the clients, and it needs the server's address; if clients on a new network get no address while the old network works, a missing relay setting is the first thing to check.

### Recognising failure

If a client hears nothing, many systems give themselves a **link-local** address in `169.254.0.0/16`. An address starting 169.254 therefore means "DHCP failed", not "this works". The opposite problem is two servers answering. A device plugged in by mistake, such as a home router connected to an office socket, may start handing out its own addresses and gateway, and clients that accept its offer lose access to everything else. This is a **rogue DHCP server**. Some switches can be told to accept DHCP replies only from trusted ports.

### Who asks on the client

On the client, a network manager does the asking and tracks the lease. It is NetworkManager on most desktops and on Red Hat family systems, `systemd-networkd` on some servers, and on Ubuntu servers it is configured through Netplan, which passes the work to one of those two. This matters when you troubleshoot: the commands that show the lease, and the files that tell the client to use DHCP at all, belong to whichever of them is in charge, so check which one is running before you go looking for the lease.

### In practice

- A new laptop does not get online. The administrator first looks at what address it has and where it came from:

```bash
ip -4 addr show
ip route
nmcli device show eth0
```

An address of 169.254.x.x in the first command means DHCP failed. In the last, lines starting `IP4.` show the address, gateway and DNS the client holds.

- She shows the lease details from NetworkManager, including the server that answered and the lease times:

```bash
nmcli -f DHCP4 device show eth0
```

- On a system that uses `systemd-networkd`, `networkctl status eth0` shows the address and the DHCP server.
- To watch the four steps on the wire, she captures the DHCP ports on a test machine:

```bash
sudo tcpdump -ni eth0 port 67 or port 68
```

Each packet is labelled Discover, Offer, Request or ACK. Seeing Discover with no Offer after it means no server is answering.

- She forces a client to ask again by cycling the connection:

```bash
sudo nmcli connection down "Wired connection 1" && sudo nmcli connection up "Wired connection 1"
```

### Common mistakes

- Treating an address in `169.254.0.0/16` as a working address. It means no DHCP server answered.
- Forgetting a relay, so clients on a second subnet get nothing.
- Making the lease so long that changes take days to reach clients, or so short that the server is busy for no reason.
- Handing out dynamic addresses to servers that other systems refer to by IP address.
- Plugging a second router into the office network without turning its DHCP server off.

### Key ideas

- DHCP gives a client an address, mask, gateway, DNS servers and more in one exchange over UDP 67 and 68.
- The exchange is Discover, Offer, Request, Acknowledge, using broadcasts because the client has no address yet.
- An address is a lease. The client renews at half the time and rebinds at seven-eighths.
- A reservation gives one MAC address the same IP every time, and a relay carries requests across routers.
- A 169.254 address means DHCP failed. Two servers on one network cause conflicts.

### Key terms

- **DHCP**: the protocol that gives clients their network settings automatically.
- **DORA**: Discover, Offer, Request, Acknowledge, the four steps of getting a lease.
- **Lease**: the time an address is loaned to a client.
- **Reservation**: a fixed address that the server always gives to one MAC address.
- **DHCP relay**: a router feature that forwards DHCP broadcasts to a server on another subnet.

## Lesson 2: Running a DHCP server

The office network above needs a DHCP server, and the gateway is a small appliance that cannot do it. A Linux machine can. For a lab, an office or a small site, `dnsmasq` is the simplest way to run DHCP on Linux: a single small program that also forwards DNS queries. This lesson teaches how to configure it, how to give a printer a reservation, how to start it safely, and when to use something larger.

### Installing and where the settings go

Install it with `sudo apt install dnsmasq` on Ubuntu and Debian or `sudo dnf install dnsmasq` on Red Hat family systems. Its main file is `/etc/dnsmasq.conf`, and it also reads files from `/etc/dnsmasq.d/`. Put your own settings in a small file in `dnsmasq.d`, such as `lan.conf`, and leave the main file as the package supplied it. If you split settings across both places, duplicates can conflict and it is hard to see which one wins.

The server should run on a machine with a **static address**, one set by hand, since a DHCP server cannot ask a DHCP server for its own address. It should also run on only the network it is meant to serve. The `interface=eth0` setting limits it to the interface facing the clients, which prevents it from answering on a second network that has its own DHCP server.

### Defining the pool and the options

The core setting is the **DHCP range**, the pool of addresses the server may give out:

```text
dhcp-range=192.168.10.100,192.168.10.200,255.255.255.0,12h
```

It gives the first address, the last address, the subnet mask and the lease time. This pool is 101 addresses, with twelve-hour leases. Keep the pool away from addresses already used by servers and network equipment. The gateway is 192.168.10.1 and the DNS server 192.168.10.2, both below .100, so there is no overlap. A pool that includes an address a server already uses sends the same address to a laptop and breaks both.

The pool alone gives clients an address and mask. The gateway and DNS server are sent as **options**:

```text
dhcp-option=option:router,192.168.10.1
dhcp-option=option:dns-server,192.168.10.2
```

If you leave the DNS option out, `dnsmasq` hands out its own address as the DNS server, because it also forwards DNS.

### Reservations

To give the printer the same address each time, tie its MAC address to an IP address and name:

```text
dhcp-host=aa:bb:cc:dd:ee:ff,192.168.10.50,printer01
```

The reserved address, .50, sits outside the pool, which is allowed. When the printer asks for a lease, it gets .50 and the name `printer01`. Because `dnsmasq` also answers DNS, other machines can then reach the printer by that name instead of by the number. The MAC address must be exact: a reservation with one wrong digit never matches, and the printer quietly receives an ordinary address from the pool instead, which is a common reason a reservation seems to be ignored.

### Starting it and keeping it running

`dnsmasq --test` reads the configuration and reports whether the syntax is valid, without starting anything. Then `sudo systemctl enable --now dnsmasq` starts the service and enables it at boot. The firewall must allow incoming **UDP 67** on the client-facing interface, or no Discover message reaches the server. If you use the DNS part as well, allow port 53 too.

If the server needs to do DHCP only, you can switch off its DNS function by setting `port=0`. This is also the usual fix on Ubuntu when `dnsmasq` fails to start because something else, typically `systemd-resolved`, already uses port 53.

### Where leases are recorded

`dnsmasq` records active leases in a file, `/var/lib/misc/dnsmasq.leases` on most Linux packages. Each line has the expiry time as a Unix timestamp (seconds since 1 January 1970), the client's MAC address, the IP address it holds and its host name. It is the first place to look when someone asks which machine has 192.168.10.137, and the file survives a restart so that the server keeps its promises about who holds what. To see the server working live, follow its log with `journalctl -u dnsmasq -f`, which prints each Discover, Offer, Request and Ack.

### One server per network, and when to use something bigger

Run **one** DHCP server on each network. Two independent servers with overlapping pools, or one that is wrong, produce the rogue-server problems from lesson 1. On a cloud network, DHCP is usually already provided by the platform, so do not add another without a reason.

`dnsmasq` suits small sites. Larger networks use **ISC Kea**, a DHCP server from the Internet Systems Consortium that handles many networks, high availability and a database for leases. It replaces the older ISC DHCP server, `dhcpd`, which is no longer maintained.

### In practice

- The administrator creates the configuration:

```bash
sudo nano /etc/dnsmasq.d/lan.conf
```

```text
interface=eth0
dhcp-range=192.168.10.100,192.168.10.200,255.255.255.0,12h
dhcp-option=option:router,192.168.10.1
dhcp-option=option:dns-server,192.168.10.2
dhcp-host=aa:bb:cc:dd:ee:ff,192.168.10.50,printer01
```

- She checks the syntax, starts the service and opens the port on Ubuntu:

```bash
sudo dnsmasq --test
sudo systemctl enable --now dnsmasq
sudo ufw allow 67/udp
```

A successful test prints a line saying the syntax check is OK.

- She lists who has a lease and watches requests as they happen:

```bash
cat /var/lib/misc/dnsmasq.leases
sudo journalctl -u dnsmasq -f
```

### Common mistakes

- Running a second DHCP server on a network that already has one.
- A range that overlaps addresses already assigned to servers.
- Forgetting to open UDP 67, so clients hear nothing.
- Editing `/etc/dnsmasq.conf` and the drop-in files and ending up with conflicting settings.
- Letting `dnsmasq` listen on every interface, including a network that has its own DHCP server.

### Key ideas

- `dnsmasq` provides DHCP and a DNS forwarder from `/etc/dnsmasq.conf` and `/etc/dnsmasq.d/`.
- `dhcp-range` defines the pool and lease time. `dhcp-option` sends the gateway and DNS server, and `dhcp-host` makes a reservation.
- Keep the pool away from static addresses and run the server on a static address, on the right interface.
- Test with `dnsmasq --test`, allow UDP 67, and read leases from `/var/lib/misc/dnsmasq.leases`.
- One server per network. Larger sites use Kea.

### Key terms

- **dnsmasq**: a small DHCP and DNS forwarding server.
- **dhcp-range**: the setting that defines the pool and lease time.
- **DHCP option**: an extra setting sent to clients, such as the gateway.
- **Lease file**: the file where the server records active leases.
- **Kea**: ISC's modern DHCP server for larger sites.

## Lesson 3: Why accurate time matters

A clock that is a few minutes wrong sounds harmless. Then the intranet's HTTPS stops working, the Linux servers stop accepting domain logins, and a security investigation cannot work out which server did what first. Many systems quietly depend on every machine agreeing what time it is. This lesson explains why, how clocks go wrong, and how the Network Time Protocol puts them right, so that the setup in the next lesson has a reason behind it.

### Where time is relied on

When an outage involves web01, web02 and db01, an administrator reads the logs of all three and puts the events in order. That only works if the clocks agree. If db01 is four minutes ahead, its error appears to happen before the request that caused it, and the story of what happened cannot be reconstructed. Security teams meet the same problem when tracing an intruder across machines.

Certificates use time too. Every TLS certificate has a start and an end time. A server whose clock is behind sees a perfectly valid certificate as "not yet valid", and one whose clock is ahead sees it as expired. The result is a browser or `curl` complaining about certificates, and the natural response of replacing the certificate does nothing, since the certificate was fine.

Authentication depends on it as well. **Kerberos**, the ticket-based system behind Active Directory, rejects a ticket when the clocks of client and server differ by more than a limit, five minutes by default. A Linux server joined to a domain with a drifting clock stops being able to log anyone in. **One-time codes** from authenticator apps (TOTP) are calculated from the current time in thirty-second windows, so a clock that is off by a minute produces codes the server refuses. Scheduled jobs, backups, database replication and file synchronisation tools also rely on time stamps and misbehave when clocks differ.

### Why clocks drift

A computer's clock is a small oscillator counting ticks, and no oscillator is perfect. A clock gains or loses a small amount every day, and the amount changes with temperature. This is **drift**. On a physical server it may be a second or so a week, which is enough to cause the problems above in time. A virtual machine can drift faster, because it may be paused, moved to another host or restored from a snapshot, and when it wakes the clock still shows the time it was stopped.

### How NTP corrects it

The **Network Time Protocol (NTP)** keeps clocks correct. A client sends a time server a small UDP message on port **123** that contains its own time, and the server replies with its own. By recording when the message left and when the answer arrived, the client estimates the network delay and works out how far its clock is from the server's. A good client asks several servers and discards any that disagree with the rest, so one wrong server cannot mislead it.

The servers form a hierarchy of **strata**. A stratum 0 source is a reference clock such as a GPS receiver or an atomic clock. A stratum 1 server is connected directly to one, a stratum 2 server takes its time from a stratum 1 server, and so on. The number tells you how many steps lie between a machine and the reference, and each step adds a little error. A typical site has a few of its own servers that follow reliable public or provider sources, and everything else follows those servers, which keeps the load off public servers and keeps the site's own machines agreeing with each other even if the internet is unreachable.

### UTC and the hardware clock

Servers commonly keep their system time in **UTC**, Coordinated Universal Time, which has no daylight saving changes, and convert to a local zone only when showing time to people. That way a log line written in summer and one written in winter are directly comparable, and servers in different countries agree. The **hardware clock**, the battery-backed real-time clock (RTC) that keeps time while the machine is off, is normally also set to UTC on Linux. The system reads it at boot to start its own clock, and a time service can copy the corrected time back to it (`chrony` does this with the `rtcsync` directive), so a machine whose hardware clock was never corrected can start up with the wrong time after a reboot. A dual-boot machine shared with Windows, which expects local time in the hardware clock, shows the problem as a clock that is hours off after every switch.

### In practice

- Is the clock the problem? The administrator compares times in UTC on two servers:

```bash
date -u
ssh admin@192.168.10.20 date -u
```

A difference of more than a second or two is worth investigating.

- If a certificate that should be valid is reported as expired or not yet valid, she checks the clock before replacing anything:

```bash
curl -I https://intranet.example.com
date -u
```

- She prints log entries with ISO time stamps that include the UTC offset, which makes logs from different machines comparable:

```bash
journalctl --since "10 minutes ago" -o short-iso | head
```

### Common mistakes

- Replacing a certificate when the real problem is the server's clock.
- Setting the time by hand with `date -s` as a permanent fix. It drifts again.
- Leaving virtual machines without a time source and assuming the host handles it.
- Mixing time zones across servers, so people read local times as if they were UTC.
- Using a single time server for the whole site with no alternative if it fails.

### Key ideas

- Logs, certificates, Kerberos, one-time codes and scheduled jobs all depend on agreed time.
- Clocks drift, and virtual machines can jump when paused or restored.
- NTP compares a client's clock with servers over UDP 123 and corrects it, preferring several sources that agree.
- Strata count the steps from a reference clock.
- Keep servers on UTC and show local time to people only.

### Key terms

- **Clock drift**: the slow loss of accuracy of a clock.
- **NTP**: the protocol that synchronises clocks over the network.
- **Stratum**: how many steps a time source is from a reference clock.
- **UTC**: Coordinated Universal Time, the reference time with no daylight saving.
- **Kerberos**: an authentication system that requires clocks to be close together.

## Lesson 4: Chrony and timedatectl

The last lesson explained that machines need to ask for the time. Now the job is to set that up on the servers. On Linux, the usual program for it is `chrony`, and the usual command for looking at the result and setting the time zone is `timedatectl`. This lesson teaches how to install and configure `chrony`, how it corrects a clock without upsetting running programs, how to read its output, and how `timedatectl` fits in.

### What chrony is made of

`chrony` has two parts: the daemon `chronyd`, a background service that talks to time servers and adjusts the clock, and `chronyc`, a command you use to ask it questions. It is the default time service on Red Hat family systems and is available on Debian and Ubuntu. The package is called `chrony`. The service is called `chronyd` on Red Hat systems and `chrony` on Debian and Ubuntu, a difference to watch for, like SSH's. The configuration file is `/etc/chrony.conf` on Red Hat family systems and `/etc/chrony/chrony.conf` on Debian and Ubuntu.

Ubuntu uses a simpler built-in client, `systemd-timesyncd`, unless you install `chrony`, which then takes over. Only one time service should run on a machine, because two programs adjusting the same clock fight each other.

### Choosing sources

In the configuration file, each time source is a line. `server ntp1.example.com iburst` names one server. The `iburst` option makes `chronyd` send a quick burst of requests when it starts, so the first synchronisation takes seconds instead of minutes. `pool pool.ntp.org iburst` names a pool of public servers instead of one machine. Use the organisation's own time servers if it has them, and configure more than one source, because with a single source `chrony` has no way to tell which clock is right when it is wrong. With three or more, a wrong one is outvoted.

### Stepping and slewing

When `chronyd` finds the clock is wrong, it can correct it two ways. To **step** is to jump the clock to the right time at once. To **slew** is to run the clock slightly faster or slower until it catches up. Slewing is gentle and keeps time moving forward steadily, so it is how a running system should be adjusted: a sudden jump backwards can confuse databases, schedulers and anything measuring durations. But slewing a large error takes a long time. The line `makestep 1.0 3` says: if the clock is off by more than one second, step it, but only during the first three updates after `chronyd` starts. After that, `chronyd` only slews. `chronyc makestep` forces a correction immediately, which is right once, after a large error, and wrong as a habit.

### Reading chronyc

`chronyc tracking` summarises the state: the stratum, the current offset in the `System time` line, and `Leap status`, which should read `Normal`. `chronyc sources -v` lists each source with a symbol in the second column. `^*` marks the source in use, `^+` a good additional source, and `^?` one that cannot be selected, for example because it is unreachable, not synchronised itself or has too few measurements so far. The `-v` flag prints a legend. The `Reach` column, covered in the next lesson, shows whether polls are being answered. The columns that follow show the stratum of each source, how often it is polled, how long ago the last reply arrived and the estimated offset and error, so you can see not only which source is chosen but how far apart the sources are from each other. If two sources disagree by seconds, that gap is worth investigating before trusting either.

### timedatectl: time zone and the switch

`timedatectl` is part of systemd. Run alone, it shows the local time, UTC, the **time zone**, whether the clock is synchronised (`System clock synchronized: yes`) and whether a network time service is active. `timedatectl list-timezones` lists the zones, and `timedatectl set-timezone Europe/London` sets one. The time zone changes only how the time is displayed, not what the clock counts. `timedatectl set-ntp true` enables and starts the network time service the system knows about. The zone is stored as a link to a file in `/usr/share/zoneinfo`, and the machine's applications, such as `date` and the log viewers, use it when they print local time. Most servers should keep UTC as the zone unless the organisation has a reason to show local time on the servers themselves, because it removes a whole class of confusion when logs are compared.

### Serving time to others

A server can also act as the site's time source. Adding `allow 192.168.10.0/24` to its configuration lets machines on that network ask it for the time, and the host's firewall must then allow incoming UDP 123. Clients on that network then name this server in their own `server` lines. Outgoing UDP 123 to the upstream servers is normally allowed already. Serving time is worth doing on a site with many machines, because only one or two machines then talk to the outside world, and every other machine gets its time from them even if the internet link is down. Check from a client with `chronyc sources` that the internal server shows as the chosen source.

### In practice

- On web01 the administrator starts by seeing what the system believes:

```bash
timedatectl
```

- She installs and configures `chrony` on a Red Hat family system:

```bash
sudo dnf install chrony
sudo nano /etc/chrony.conf
```

```text
server ntp1.example.com iburst
server ntp2.example.com iburst
server ntp3.example.com iburst
makestep 1.0 3
```

- She starts it and confirms it works. On Ubuntu the service name is `chrony`:

```bash
sudo systemctl enable --now chronyd
chronyc sources -v
chronyc tracking
```

A line beginning `^*` in the sources list means the server is chosen and reachable.

- She sets the zone and makes sure synchronisation is on:

```bash
sudo timedatectl set-timezone America/Chicago
sudo timedatectl set-ntp true
```

### Common mistakes

- Running `chrony` and `systemd-timesyncd` (or `ntpd`) together.
- Using the wrong service name for the distribution (`chronyd` or `chrony`).
- Editing the configuration and forgetting to restart the service.
- Setting the wrong time zone and thinking the clock is wrong, when only the display is off.
- Only one time source configured. With a single source, `chrony` cannot tell which clock is correct when it is wrong.

### Key ideas

- `chronyd` adjusts the clock and `chronyc` queries it. The service name is `chronyd` or `chrony` depending on the distribution.
- Sources are `server` or `pool` lines, ideally three or more, with `iburst`.
- Step jumps the clock and slew adjusts gradually. `makestep 1.0 3` allows a step only at start.
- `chronyc tracking` and `chronyc sources -v` show the state. `^*` is the source in use.
- `timedatectl` shows the time, sets the zone and turns synchronisation on.

### Key terms

- **chronyd / chronyc**: the `chrony` daemon and its command line tool.
- **timedatectl**: the command that shows and sets the time, zone and synchronisation.
- **Step / slew**: jumping the clock at once, or adjusting its speed gradually.
- **iburst**: an option that sends several quick requests at start for faster synchronisation.
- **Time zone**: the offset from UTC used to display local time.

## Lesson 5: Troubleshooting drift

db01 has started to fail logins, and its logs are four minutes ahead of the others. You know why accurate time matters and how `chrony` is meant to work. Now you need a method for finding why it is not working. The method is to move from the symptom towards the source, asking in order: is the time service running, can it reach a server, and does it trust what it hears. This lesson teaches that order, how to read the evidence `chrony` gives you, and how to confirm the fix on every machine.

### Start with what the system says

Run `timedatectl`. If it says `System clock synchronized: no`, or shows that the time service is inactive, then the clock is not being held in step. This is the quick check that tells you whether there is a problem at all. Then run `chronyc tracking`. The `System time` line gives the current offset from the true time, and `Leap status : Normal` means the clock is synchronised. A `Reference ID` of `00000000` means `chronyd` has chosen no source at all, which is the strongest sign of a problem with sources or the network.

### Why no source: reading the sources

`chronyc sources -v` shows why. For each source it prints the **Reach** value, an octal number whose bits record the last eight polls, a 1 for an answer and a 0 for none. `377` is eight out of eight, the healthy state. `0` means no reply to any of the recent polls, and a source with `0` or marked `^?` points to a problem between you and the server: a blocked port, a name that does not resolve or a server that is down. A source that has some bits missing, such as `357`, is answering unreliably, which suggests packet loss.

### The usual causes, in order

Work through these from most to least likely, because most drift has an ordinary explanation.

The service is stopped or disabled. A quick `systemctl status chronyd` (`chrony` on Debian and Ubuntu) tells you. The next most common cause is that **UDP port 123 is blocked**, by the host firewall or by a firewall between the server and the time source, or that DNS cannot resolve the server name; `getent hosts` tests the second. The configuration may also name a source that has been retired or is misspelled.

Two time services may be running together, which you can see with `systemctl status chronyd systemd-timesyncd`. A **virtual machine** has extra causes. Its hypervisor may be adjusting the guest clock as well, and a pause or a snapshot restore makes the clock jump. If the offset is huge, `chronyd` may refuse to correct it quickly because `makestep` did not allow a step, and `chronyc makestep` fixes it once. Finally, the source itself may be wrong, in which case every machine follows the wrong clock together and agrees with each other but not with the real time. Comparing against a different, independent source reveals this, and it is the reason a site should name sources from more than one provider rather than several servers run by the same one. Keep a short note of the causes you ruled out as you go, because the order of the checks is only a guide and the same symptom, a large offset, can come from more than one of them at once.

### Reading the log

The service's own log gives reasons the commands do not. Use `journalctl -u chronyd` (`-u chrony` on Debian and Ubuntu). Look for messages about sources being selected or lost, a time that was stepped, or a clock found too far off to follow. A line saying that the system clock was stepped tells you when the correction happened, which you can compare with the time of the login failures. If the log shows nothing at all, the service has probably not been started, which brings you back to the first check.

### Verify every machine

After the fix, check more than the one machine that caused the report. If db01 had a blocked firewall rule, web01 and web02 may share the problem. Run `chronyc tracking` on each and confirm the offsets are small, and then compare `date -u` across the group. Any server that still differs after the others have settled is the next one to investigate, and it often has its own local cause, such as a different configuration file or a virtual machine setting. The last step in a well-run site is monitoring: an alert on clock offset triggers well before certificates and logins fail.

### In practice

- The administrator runs the diagnosis sequence on db01:

```bash
timedatectl
systemctl status chronyd
chronyc tracking
chronyc sources -v
```

The tracking output shows an offset of minutes, and every source shows `Reach 0`.

- She tests that the name resolves and reads the log for a reason:

```bash
getent hosts ntp1.example.com
sudo journalctl -u chronyd --since "1 hour ago"
```

The name resolves, so the fault is in the network. A firewall rule on db01 is dropping outgoing UDP 123. She allows it, and checks again with `chronyc sources -v` until the source shows `^*` and a rising Reach value.

- She corrects the large offset once and confirms:

```bash
sudo chronyc makestep
chronyc tracking
```

- She checks the time on every server in the group:

```bash
for h in web01 web02 db01; do echo -n "$h "; ssh "$h" date -u +%T; done
```

### Common mistakes

- Fixing one server by hand while the cause (a blocked port or a bad source) remains.
- Checking `date` once and not `chronyc tracking`, which shows whether the clock is actually held in sync.
- Forgetting that a snapshot restore or a paused virtual machine can jump the clock.
- Closing the ticket without checking the other servers.
- Reading a lone `^?` as proof that the server is down, when the cause may be the local firewall.

### Key ideas

- Start with `timedatectl` and `chronyc tracking`. A `Reference ID` of `00000000` means no source is selected.
- `chronyc sources -v` shows Reach: `377` is healthy and `0` means no replies.
- Likely causes in order: service stopped, UDP 123 or DNS blocked, bad source, two time services, virtual machine effects, huge offset, wrong source.
- Read the service log for reasons.
- Verify on every server, and monitor offset so drift is caught early.

### Key terms

- **Offset**: the difference between the local clock and the time source.
- **Reach**: a register showing whether recent requests to a source were answered.
- **Reference ID**: the source `chrony` is currently following.
- **Leap status**: whether the clock is synchronised and whether a leap second is pending.
- **Hypervisor time sync**: a virtual machine's clock being set from its host.
