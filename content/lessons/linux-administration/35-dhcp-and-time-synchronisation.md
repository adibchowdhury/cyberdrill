# Module 35: DHCP and Time Synchronisation

Two quiet services decide whether a network feels reliable. DHCP hands out addresses and settings so nobody types them by hand. Time synchronisation keeps every server's clock in step, and when it fails, logs stop lining up and certificates and logins start to break in confusing ways. This module teaches how DHCP works, how to run a small DHCP server with `dnsmasq`, why accurate time matters, how to use `chrony` and `timedatectl`, and how to find the cause of drift.

## Lesson 1: How DHCP works

The Dynamic Host Configuration Protocol lets a machine join a network and receive everything it needs to talk on it.

### Key ideas
- A DHCP server gives a client an **IP address**, a **subnet mask**, a **default gateway**, **DNS servers** and often a search domain, in one exchange.
- DHCP uses UDP. The server listens on port **67** and the client uses port **68**.
- A new client has no address yet, so it starts with a broadcast. The four-step exchange is called **DORA**:
  1. **Discover**: the client broadcasts "is there a DHCP server?"
  2. **Offer**: a server offers an address and settings.
  3. **Request**: the client asks to take the offered address.
  4. **Acknowledge**: the server confirms and the client starts using it.
- The address is a **lease**, valid for a set time. The client tries to **renew** with the same server at about half the lease time, and tries any server if that fails near the end of the lease.
- A **reservation** always gives the same address to one device, matched by its MAC address. Use reservations for printers and other devices that need a stable address, and use static addresses configured on the server itself for infrastructure.
- Broadcasts do not cross routers. A **DHCP relay** (a relay agent on the router) forwards requests to a central server, so one server can serve many subnets.
- A client that gets no answer may give itself a **link-local** address in `169.254.0.0/16`. Seeing one means DHCP failed.
- Two DHCP servers on one network can hand out conflicting settings. A device plugged in by mistake and acting as a server is a **rogue DHCP server**.
- On the client, the network manager does the asking: NetworkManager on most desktops and Red Hat family systems, `systemd-networkd` on some servers, or Netplan on Ubuntu, which hands the work to one of those two.

### In practice
- See the address a client received and where it came from:

```bash
ip -4 addr show
ip route
nmcli device show eth0
```

- See the lease details with NetworkManager, including the server and times:

```bash
nmcli -f DHCP4 device show eth0
```

- On a system that uses `systemd-networkd`, `networkctl status eth0` shows the address and the DHCP server that gave it.
- Watch the exchange on the wire on a test system, to see the four steps:

```bash
sudo tcpdump -ni eth0 port 67 or port 68
```

- Ask a client to renew with NetworkManager by cycling the connection:

```bash
sudo nmcli connection down "Wired connection 1" && sudo nmcli connection up "Wired connection 1"
```

### Common mistakes
- Treating an address in `169.254.0.0/16` as a working address. It means no DHCP server answered.
- Forgetting a relay, so clients on a second subnet get nothing.
- Making the lease so long that changes take days to reach clients, or so short that the server is busy for no reason.
- Handing out dynamic addresses to servers that other systems refer to by IP address.

### Key terms
- **DHCP**: the protocol that gives clients their network settings automatically.
- **DORA**: Discover, Offer, Request, Acknowledge, the four steps of getting a lease.
- **Lease**: the time an address is loaned to a client.
- **Reservation**: a fixed address that the server always gives to one MAC address.
- **DHCP relay**: a router feature that forwards DHCP broadcasts to a server on another subnet.

## Lesson 2: Running a DHCP server

For a lab, an office or a small site, `dnsmasq` is the simplest way to run DHCP on Linux.

### Key ideas
- `dnsmasq` is a small server that provides DHCP and a DNS forwarder. Install it with `sudo apt install dnsmasq` or `sudo dnf install dnsmasq`.
- Its main file is `/etc/dnsmasq.conf`, and files in `/etc/dnsmasq.d/` are read too. Use a file in `dnsmasq.d` for your own settings.
- A **DHCP range** defines the pool: `dhcp-range=192.168.10.100,192.168.10.200,255.255.255.0,12h` hands out addresses from .100 to .200 with 12 hour leases.
- Extra settings are sent as **options**. `dhcp-option=option:router,192.168.10.1` sets the gateway and `dhcp-option=option:dns-server,192.168.10.2` sets the DNS server.
- A reservation is `dhcp-host=aa:bb:cc:dd:ee:ff,192.168.10.50,printer01`.
- Keep the pool outside the addresses used by static devices, so a lease never collides with one.
- `dnsmasq` writes active leases to `/var/lib/misc/dnsmasq.leases` on most Linux packages.
- Check the configuration with `dnsmasq --test`, then restart the service. Open **UDP 67** (and port 53 if the DNS part is used) in the firewall for the server's interface.
- Run **one** DHCP server per network segment, on a server with a static address. The service should listen on the interface that faces the clients (`interface=eth0`).
- Larger sites use **ISC Kea**, the current DHCP server from the Internet Systems Consortium. It replaces the older ISC DHCP server (`dhcpd`), which is no longer maintained.
- Some clouds provide DHCP for you in the virtual network. Do not run another server there without a reason.

### In practice
- Write a small configuration:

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

- Check the syntax, start the service and allow it through the firewall:

```bash
sudo dnsmasq --test
sudo systemctl enable --now dnsmasq
sudo ufw allow 67/udp
```

- See who has a lease:

```bash
cat /var/lib/misc/dnsmasq.leases
```

- Each lease line shows the expiry time (a Unix timestamp), the MAC address, the IP address and the host name. Watch requests as they happen:

```bash
sudo journalctl -u dnsmasq -f
```

### Common mistakes
- Running a second DHCP server on a network that already has one.
- A range that overlaps addresses already assigned to servers.
- Forgetting to open UDP 67, so clients hear nothing.
- Editing `/etc/dnsmasq.conf` and the drop-in files and ending up with conflicting settings.
- Letting `dnsmasq` listen on every interface, including a network that has its own DHCP server.

### Key terms
- **dnsmasq**: a small DHCP and DNS forwarding server.
- **dhcp-range**: the setting that defines the pool and lease time.
- **DHCP option**: an extra setting sent to clients, such as the gateway.
- **Lease file**: the file where the server records active leases.
- **Kea**: ISC's modern DHCP server for larger sites.

## Lesson 3: Why accurate time matters

A clock that is wrong by a few minutes sounds harmless. In practice, a lot depends on every server agreeing what time it is.

### Key ideas
- **Logs** from different servers are compared during an incident. If the clocks differ, events appear out of order and the story of an attack or an outage cannot be put together.
- **Certificates** have a start and an end time. A server whose clock is behind sees a valid certificate as "not yet valid", and a clock that is ahead sees it as expired. HTTPS and TLS connections fail with certificate errors.
- **Kerberos**, used by Active Directory, rejects tickets when the clocks differ by more than a limit, five minutes by default. Linux machines joined to a domain stop authenticating.
- **One-time codes** (TOTP) used for multi-factor authentication depend on the clock, so codes are rejected when it drifts.
- **Scheduled jobs**, backups, database replication and file synchronisation tools all depend on time stamps.
- Clocks **drift** because a hardware clock is never perfectly accurate. A virtual machine can drift more, especially after being paused or moved.
- **NTP**, the Network Time Protocol, compares your clock with a time server over UDP port **123** and adjusts it. Servers are arranged in **strata**: stratum 0 is a reference clock such as GPS or an atomic clock, stratum 1 servers are connected to one, stratum 2 servers get time from stratum 1, and so on.
- A site normally syncs a few internal servers to reliable public or provider sources, and syncs everything else to the internal servers.
- Servers commonly keep their system clock in **UTC** and show local time only to people. That avoids confusion across time zones and daylight saving changes.
- The **hardware clock** (RTC) keeps time while the machine is off. Linux normally stores it as UTC.

### In practice
- Compare the time on two servers quickly:

```bash
date -u
ssh admin@192.168.10.20 date -u
```

- If a valid certificate is reported as expired or not yet valid, check the clock before replacing the certificate:

```bash
curl -I https://intranet.example.com
```

- Show log entries with ISO time stamps that include the UTC offset:

```bash
journalctl --since "10 minutes ago" -o short-iso | head
```

### Common mistakes
- Replacing a certificate when the real problem is the server's clock.
- Setting the time by hand with `date -s` as a permanent fix. It drifts again.
- Leaving virtual machines without a time source and assuming the host handles it.
- Mixing time zones across servers, so people read local times as if they were UTC.

### Key terms
- **Clock drift**: the slow loss of accuracy of a clock.
- **NTP**: the protocol that synchronises clocks over the network.
- **Stratum**: how many steps a time source is from a reference clock.
- **UTC**: Coordinated Universal Time, the reference time with no daylight saving.
- **Kerberos**: an authentication system that requires clocks to be close together.

## Lesson 4: Chrony and timedatectl

`chrony` keeps the clock in step with time servers. `timedatectl` shows and sets the time zone and the synchronisation switch.

### Key ideas
- `chrony` is the default time service on Red Hat family systems and is available on Debian and Ubuntu. It is made of the daemon `chronyd` and the command `chronyc`. The package is `chrony`, the service is `chronyd` on Red Hat family systems and `chrony` on Debian and Ubuntu.
- The configuration is `/etc/chrony.conf` on Red Hat family systems and `/etc/chrony/chrony.conf` on Debian and Ubuntu.
- `server ntp1.example.com iburst` names a time source. `iburst` makes the first synchronisation faster. `pool pool.ntp.org iburst` uses a group of public servers. Use your organisation's time source when it has one.
- `makestep 1.0 3` lets `chrony` **step** the clock (jump it) if it is off by more than one second during the first three updates after start. After that it only **slews** the clock, meaning it speeds up or slows down gently, which is safer for running software.
- `chronyc tracking` shows the current offset, stratum and whether the clock is synchronised. `chronyc sources -v` lists the servers: a `^*` marks the server in use, `^+` a good extra source and `^?` one that cannot be used yet.
- `chronyc makestep` forces an immediate correction. Use it once, after a large error, not as a routine.
- `timedatectl` shows the local time, UTC, the **time zone**, whether the clock is synchronised (`System clock synchronized: yes`) and whether the NTP service is active.
- `timedatectl set-timezone Europe/London` sets the zone and `timedatectl list-timezones` lists the choices. `timedatectl set-ntp true` turns automatic synchronisation on.
- Ubuntu uses `systemd-timesyncd`, a simple client, by default. Install `chrony` to replace it, and it will take over. Run only one time service.
- The server may need a firewall rule to reach the sources. Outgoing UDP 123 is normally allowed. If you serve time to others, add `allow 192.168.10.0/24` to the configuration and open UDP 123 incoming.

### In practice
- Check the current state:

```bash
timedatectl
```

- Install and configure `chrony` on a Red Hat family system:

```bash
sudo dnf install chrony
sudo nano /etc/chrony.conf
```

```text
server ntp1.example.com iburst
server ntp2.example.com iburst
makestep 1.0 3
```

- Start the service and check it works:

```bash
sudo systemctl enable --now chronyd
chronyc sources -v
chronyc tracking
```

- Set the zone and turn synchronisation on:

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

### Key terms
- **chronyd / chronyc**: the `chrony` daemon and its command line tool.
- **timedatectl**: the command that shows and sets the time, zone and synchronisation.
- **Step / slew**: jumping the clock at once, or adjusting its speed gradually.
- **iburst**: an option that sends several quick requests at start for faster synchronisation.
- **Time zone**: the offset from UTC used to display local time.

## Lesson 5: Troubleshooting drift

When clocks disagree, work from the symptom to the source: is the service running, can it reach a server, and does it trust what it hears?

### Key ideas
- Start with `timedatectl`. If it says `System clock synchronized: no`, or `NTP service: inactive`, the time service is not working.
- Then `chronyc tracking`. The `System time` line shows how far the clock is from the true time, and `Leap status: Normal` means all is well. A `Reference ID` of `00000000` means no source is selected.
- `chronyc sources -v` explains why. The `Reach` column is an octal number of recent replies: `377` means the last eight polls all worked, and `0` means no reply at all. A server stuck at `0` or marked `^?` points to a network or firewall problem.
- Common causes, from most to least likely:
  - The service is stopped or disabled.
  - **UDP 123 is blocked** by the host firewall or a network firewall, or DNS cannot resolve the server name.
  - The configuration names a source that is down or wrong.
  - Two time services are fighting.
  - A **virtual machine** is also synchronised by its hypervisor, or was paused or restored from a snapshot.
  - The offset is huge. `chrony` may refuse to step it when `makestep` is not set. `chronyc makestep` fixes it once.
  - The source itself is wrong, so every server follows a wrong clock together.
- Check which time services are running: `systemctl status chronyd systemd-timesyncd` shows both.
- Look at the log with `journalctl -u chronyd` (`-u chrony` on Debian and Ubuntu) for errors and messages about selecting sources.
- After the fix, **verify** on every server, not only one: compare `chronyc tracking` on each and confirm the offsets are small.
- A well-run site monitors clock offset and alerts on drift before certificates and logins begin to fail.

### In practice
- A quick diagnosis sequence:

```bash
timedatectl
systemctl status chronyd
chronyc tracking
chronyc sources -v
```

- Test that the time server is reachable and the name resolves:

```bash
getent hosts ntp1.example.com
sudo journalctl -u chronyd --since "1 hour ago"
```

- Allow outgoing NTP if a host firewall blocks it, then correct a large offset once and confirm:

```bash
sudo chronyc makestep
chronyc tracking
```

- Check the time on every server in a list, for a final check:

```bash
for h in web01 web02 db01; do echo -n "$h "; ssh "$h" date -u +%T; done
```

### Common mistakes
- Fixing one server by hand while the cause (a blocked port or a bad source) remains.
- Checking `date` once and not `chronyc tracking`, which shows whether the clock is actually held in sync.
- Forgetting that a snapshot restore or a paused virtual machine can jump the clock.
- Closing the ticket without checking the other servers.

### Key terms
- **Offset**: the difference between the local clock and the time source.
- **Reach**: a register showing whether recent requests to a source were answered.
- **Reference ID**: the source `chrony` is currently following.
- **Leap status**: whether the clock is synchronised and whether a leap second is pending.
- **Hypervisor time sync**: a virtual machine's clock being set from its host.
