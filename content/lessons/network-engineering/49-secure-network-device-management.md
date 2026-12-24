# Module 49: Secure Network Device Management

Routers, switches, firewalls and wireless controllers decide where every packet in the company goes, so whoever can sign in to them controls the network. They are also easy to forget. Default passwords, Telnet and shared accounts stay on devices for years because the network "just works". This module follows one small company through the whole job of securing its devices: hardening a single device, signing administrators in through a central server (AAA), choosing secure management protocols, protecting the part of the device that runs routing protocols, and then auditing every configuration to prove it stays that way. Examples use Cisco IOS and IOS XE syntax with invented values from private ranges. Other vendors use different commands for the same ideas, and options vary by software version, so check your device's documentation before you change a production device, and keep console access ready in case you lock yourself out.

## Lesson 1: Device hardening checklist

Picture a company called Northwind Offices with 20 switches and routers installed over six years by several different people. An outside auditor scans the management network, finds the Telnet port open on 14 of the 20, and logs in to three of them with the password "cisco". Nothing was hacked. The devices were simply never made safe. By the end of this lesson you should be able to explain what hardening means, name the main things a hardened device does differently, read a baseline configuration line by line, and explain why a written checklist beats relying on each engineer's memory.

### What hardening means and why a device is a target

**Hardening** means reducing what a device offers to an attacker and tightening what remains. Every service a device runs, such as a web page, a remote login or a discovery protocol, is a door. Every door that is unlocked, or locked with a default key, is an **attack surface**: the set of things an attacker can try. A network device is a rewarding target because it sits on the path of everything. Someone who controls a router can copy traffic, redirect it or switch the network off, and they do not need to touch a single user computer to do it.

Hardening is not a one-time purchase. It is a list of settings, written down once and applied to every device the same way. Without the list, every engineer sets up a device from memory, and the network ends up with twenty slightly different levels of security.

### Three planes, three sets of risks

A network device does three different jobs, and each job has its own risks. Engineers call them planes. The **data plane** forwards the traffic that passes through the device, for example a user's web request travelling from a switch to a router. The **control plane** is the device's brain. It runs routing protocols, learns addresses and builds the tables the data plane uses to forward. The **management plane** is how administrators reach the device: remote logins, the web interface, SNMP monitoring and configuration backups.

Hardening covers all three, but this module concentrates on the management plane (lessons 1 to 3 and 5 to 6) and the control plane (lesson 4). The reason is that the data plane is protected mostly by access lists and firewalls, which earlier modules covered, while the other two planes decide who can reconfigure the device and whether it keeps running under stress.

### The core settings of a hardened device

Most of a baseline falls into a handful of groups. The first is credentials. Remove every default account and password. Store the privileged-mode password with a strong hash. On Cisco IOS, `enable secret` stores a one-way hash, while the older `enable password` stores the password in readable form in the configuration. The command `service password-encryption` does something different and weaker: it applies a reversible scrambling called a **type 7** password to passwords that would otherwise be shown in the clear. Cisco describes type 7 passwords as obfuscated, not encrypted, and free tools turn a type 7 string back into the original password almost instantly, so type 7 only stops someone glancing at your screen. Real protection comes from a hash type such as type 9, which uses the scrypt algorithm and is chosen with `algorithm-type scrypt` where the software supports it. The same is true of local user accounts: use the `secret` keyword for them, never `password`.

The second group is switching off what you do not use. Unused switch ports should be shut down and placed in an unused VLAN, so that someone who plugs a laptop into a wall socket gets nowhere. The web server built into the device, CDP and LLDP on ports that face outside, and IP source routing (a rarely used feature that lets a sender choose the path of a packet and can be abused) should be off unless something depends on them.

The third group is limiting how and from where people sign in. Idle sessions should end after a few minutes, repeated failed logins should lock the door for a while, and remote access should be allowed only from the management network or a hardened **jump host**, a server that administrators sign in to first and then use to reach the devices. A **login banner** states that access is for authorized use only. The wording is a legal matter, so use text your organization's legal team approves.

The last group is keeping the software current. A perfectly hardened configuration on a device with a known remote vulnerability is still exposed, so someone must watch the vendor's security advisories and plan upgrades. Vendor hardening guides and industry benchmarks, such as the CIS Benchmarks, are tested starting lists and are better than inventing your own from scratch.

### Reading a baseline configuration

Follow the baseline in the next section as Northwind's new switch is built. The first lines add timestamps to log and debug messages, so that a log entry says when it happened to the millisecond. The `no` lines then turn off the web server, the secure web server, CDP and source routing. The `enable algorithm-type scrypt secret` line sets the privileged-mode password with a strong hash. The `banner login` block shows the legal notice, written between two copies of a delimiter character. The command `login block-for 120 attempts 5 within 60` is the lockout: when the number of failed logins reaches the limit of 5 within 60 seconds, the device enters a quiet period and refuses Telnet and SSH logins for 120 seconds, which makes guessing passwords far too slow to be useful. The console stays available. Cisco's own examples are not consistent about whether the limit is hit at the fifth failure or the one after, so test the exact trigger on your release. Finally, the interface block takes the last five ports, labels them, assigns them to unused VLAN 999 and shuts them down.

### In practice
A baseline configuration for a new switch might include:

```text
service timestamps log datetime msec
service timestamps debug datetime msec
no service password-recovery
no ip http server
no ip http secure-server
no cdp run
no ip source-route
!
enable algorithm-type scrypt secret ChangeMe-Example-1
!
banner login ^
Authorized use only. Activity may be monitored.
^
!
login block-for 120 attempts 5 within 60
!
interface range GigabitEthernet1/0/20 - 24
 description UNUSED
 switchport access vlan 999
 switchport mode access
 shutdown
```

Use `no service password-recovery` with care. Cisco describes it as preventing the Break key sequence from reaching ROMMON during startup, which is the usual way to reset a lost password, so recovering a forgotten password becomes much harder. Read your platform's documentation to see exactly what recovery then involves before you use it. The example password is a placeholder. Never copy it onto a real device.

To find old devices that still hold weak settings, search a saved configuration for the telltale lines. In the output of `show running-config`, a line such as `enable password cisco` means a readable default is in use, and `username admin password 7 0822455D0A16` means the account uses the reversible type 7 encoding. Both need replacing with `secret` versions.

### Common mistakes
- Leaving the default or a shared password on devices because they sit in a locked room.
- Believing type 7 passwords are secure and posting configurations with them.
- Hardening new devices and never checking old ones.
- Disabling a service without checking what depends on it, for example turning off CDP where an IP phone needs it.
- Applying a lockout or an access list over a remote session with no way back in.

### Key ideas
- Hardening removes services and tightens settings so a device offers an attacker as little as possible.
- A device has a data plane (forwarding), a control plane (routing and table building) and a management plane (administration), and each needs protecting.
- `enable secret` and `secret` user passwords are hashed. `enable password` is readable, and type 7 is reversible.
- Shut down and isolate unused ports, and turn off services nobody uses.
- Limit sign-in by source, idle time and failed attempts, and show an approved banner.
- Keep software current, and apply one written checklist or standard to every device.

### Key terms
- **Hardening**: reducing a device's attack surface and tightening its settings.
- **Data, control and management planes**: forwarding traffic, building the forwarding tables and administering the device.
- **Type 7 password**: a weak, reversible Cisco encoding that is not real protection.
- **Attack surface**: the services and settings an attacker can try to use.
- **Baseline configuration**: the standard settings every device of a type should have.
- **Jump host**: a hardened server through which administrators reach management interfaces.

## Lesson 2: AAA with TACACS+ and RADIUS

Northwind's 20 devices each keep their own list of local accounts. When an administrator leaves, someone has to remember to delete the account on every device, and when something breaks nobody can tell which of the three people sharing the "admin" account typed the command that caused it. A central server solves both problems. After this lesson you should be able to explain what authentication, authorization and accounting each do, compare TACACS+ and RADIUS, read a basic AAA configuration, and set it up without locking yourself out.

### Three questions, one framework

**AAA** stands for three separate jobs. **Authentication** answers "who are you?" by checking a password, a certificate or a multi-factor code. **Authorization** answers "what may you do?" once the identity is known, for example which privilege level the user gets or which commands are allowed. **Accounting** answers "what did you do?" by recording sign-ins, sign-outs and, if enabled, every command.

The idea is to move these three jobs off each device and onto a central **AAA server**. The device becomes a client of that server. When an administrator signs in, the device asks the server to check the credentials, then asks what the user may do, and then reports what they did. Because the server can check accounts against a directory such as Active Directory, disabling one person's directory account removes their access to all 20 devices at the same time. Because every sign-in and command is recorded with a person's own name, the logs become useful evidence.

### TACACS+ and RADIUS compared

Two protocols carry these questions between device and server. **TACACS+** originated at Cisco and is now documented in RFC 8907. It runs over TCP port 49. It treats authentication, authorization and accounting as separate steps, which lets the server approve or refuse individual commands. It obfuscates the body of each packet using the shared secret, which is better than sending it in the clear, but RFC 8907 calls this obfuscation and not strong encryption, so TACACS+ traffic belongs on a protected management network and not across an untrusted one. **RADIUS** is defined in RFC 2865 for authentication and RFC 2866 for accounting. It runs over UDP, with port 1812 for authentication and 1813 for accounting. Older systems used ports 1645 and 1646, which clashed with another service, and you may still meet them. RADIUS protects only the password field in a request, combines authentication and authorization into one reply and has no per-command authorization.

| | TACACS+ | RADIUS |
| --- | --- | --- |
| Transport | TCP port 49 | UDP 1812 (authentication), 1813 (accounting) |
| Protection of the packet | Body obfuscated with the shared secret | Only the password field is hidden |
| Authentication and authorization | Separate steps | Combined in one reply |
| Per-command control | Yes | No |
| Typical use | Administrators signing in to devices | Wi-Fi, VPN and 802.1X network access |

The practical rule: use TACACS+ when you want to control and log what administrators type on devices, and RADIUS when users sign in to the network itself, such as on Wi-Fi or a VPN. Many organizations run both.

### A configuration, step by step

Read the configuration below in order. `aaa new-model` switches the device to AAA mode. This is a big step, because from then on every sign-in uses a method list, so do not type it casually on a remote session. The two `tacacs server` blocks define the servers by address and shared key, and the `aaa group server` block groups them so the device tries TAC1 and then TAC2. The `aaa authentication login default` line says: to sign in, ask the TACACS+ group, and use the local accounts only if no server answers. Then `aaa authorization exec` decides the privilege level the user gets, and `aaa accounting commands 15` sends a record to the servers for every command typed at privilege level 15.

Notice the word "only if no server answers". The local fallback is used when the servers are unreachable. If a server is reachable and says the password is wrong, the device does not try the local account. That is what you want. It stops an attacker from simply going around the server, and it means the local account is purely an emergency door. That emergency account is often called a **break-glass account**, after the fire-alarm glass you break only in an emergency. Give it a strong, unique password, keep that password in a safe place and alert whenever it is used.

### Setting it up without locking everyone out

Changing how sign-in works over a remote session is one of the classic ways to lose access to a device. Work in this order. First create the break-glass local account. Next define both servers and the group. Then apply the authentication, authorization and accounting lines. After that, open a second session and confirm that you can sign in both with a central account and with the break-glass account. Only then close your first session and save the configuration. If the test fails, the first session is still open, and you can fix the mistake or undo it.

### In practice
This IOS configuration signs administrators in through two TACACS+ servers, falls back to a local account, and logs commands:

```text
aaa new-model
!
tacacs server TAC1
 address ipv4 10.0.99.10
 key Example-Shared-Key-1
tacacs server TAC2
 address ipv4 10.0.99.11
 key Example-Shared-Key-1
!
aaa group server tacacs+ TACACS-SERVERS
 server name TAC1
 server name TAC2
!
aaa authentication login default group TACACS-SERVERS local
aaa authorization exec default group TACACS-SERVERS local
aaa accounting commands 15 default start-stop group TACACS-SERVERS
!
username breakglass privilege 15 algorithm-type scrypt secret Another-Example-2
```

After applying it, `show aaa servers` lists each server with its request and failure counts, which tells you whether the device can reach them, and `show tacacs` shows the TACACS+ configuration. The server addresses are in a management range, the keys are placeholders, and the syntax of `tacacs server` blocks depends on the software version.

### Common mistakes
- Turning on AAA over a remote session without testing, and with no local fallback.
- One shared TACACS+ or RADIUS key across hundreds of devices, so one leak exposes everything. Use a unique key per device if the platform allows it.
- Using RADIUS where per-command authorization is required.
- Leaving the break-glass local account with a default or well-known password.
- Never reading the accounting logs.

### Key ideas
- AAA is three jobs: authentication (who), authorization (what they may do) and accounting (what they did).
- A central server means one place to add or remove people, and a log that names the person.
- TACACS+ (TCP 49) separates the three jobs and can control commands. RADIUS (UDP 1812 and 1813) suits network access such as Wi-Fi and VPN.
- The local account is used only when no server answers. Keep it, protect it and watch it.
- Set up AAA in the safe order and test in a second session before closing the first.
- Give each person their own account and the lowest privilege that does the job.

### Key terms
- **AAA**: authentication, authorization and accounting.
- **TACACS+**: a protocol for device administration AAA, using TCP port 49.
- **RADIUS**: a protocol for network access AAA, using UDP ports 1812 and 1813.
- **Privilege level**: a Cisco setting from 0 to 15 that limits which commands a user may run.
- **Break-glass account**: a local emergency account used only when central sign-in fails.
- **Method list**: the ordered list of sources, such as a server group and then local, that a device tries for sign-in.

## Lesson 3: Secure management protocols

An administrator at Northwind types a password into Telnet on a switch in the warehouse. Anyone on the same network segment running a packet capture tool can read that password, along with every command, as plain text. This lesson explains which management protocols protect that traffic, which ones do not, and how to configure a device so only the safe ones answer. By the end you should be able to enable SSH version 2, restrict the remote-login lines to it, replace SNMP v2c with SNMPv3, and describe why management traffic belongs on its own network.

### Why management traffic needs protecting

Management protocols carry the most sensitive information on the network: passwords, full configurations and the commands that change them. The older protocols were designed when the network was a trusted place and send all of this unprotected. **Telnet** sends everything, passwords included, in plain text. **HTTP** web interfaces do the same. **FTP** and **TFTP**, which copy files, send configuration backups and software images unprotected, and TFTP has no sign-in at all. **SNMP** versions 1 and 2c send a **community string** with each request, which is just a password in plain text (RFC 3410 calls this trivial authentication), and "public" and "private" are widely used values that attackers try first. Each of these has a secure replacement, and the aim is to enable the replacement and turn the old one off, because a protocol that is merely unused but still listening is still a door.

### SSH instead of Telnet

**SSH** (Secure Shell) gives you the same command line as Telnet, but encrypts the session and lets the device prove who it is. When an SSH client connects for the first time, the device presents its **host key**, and the client shows its fingerprint and stores it. On later connections the client warns if the key has changed, which can mean someone is impersonating the device. To make the device create that key, you give it a hostname and a domain name, because the key is named after them, and then generate an RSA key of at least 2048 bits with `crypto key generate rsa modulus 2048`. Then `ip ssh version 2` limits it to version 2, the version that fixed weaknesses in version 1. Cisco notes that if you do not set it, IOS runs in a mixed "version 1.99" mode that still accepts version 1.

Enabling SSH does not disable Telnet. The remote-login lines on a Cisco device are the **VTY lines** (virtual terminals), and they accept whatever the `transport input` setting allows. If it says `all`, Telnet still works next to SSH, and a scan will show port 23 open. Setting `transport input ssh` on the lines closes it. This is the most common gap found in audits: SSH was enabled, and nobody removed Telnet.

### Limiting who may connect

Even SSH should not answer to the whole building. Create an access list that permits only the management network (here 10.0.99.0/24, where the jump host sits) and apply it to the VTY lines with `access-class MGMT-ONLY in`. Add `exec-timeout 10 0` to end idle sessions after ten minutes (ten minutes is also the IOS default, so write it down explicitly and shorten it if your policy says so). A standard ACL is enough here, because you only need to match the source address. With `deny any log`, each refused attempt creates a log entry that someone can watch. Test the list from a second session before you close the first: if you apply it from a laptop that is outside 10.0.99.0/24, your own session is the one that gets refused at the next login, and the console cable is your only way back in.

### SNMPv3 instead of v1 and v2c

**SNMP** (Simple Network Management Protocol) lets a monitoring system ask devices for counters and status. It is valuable, and the old versions are weak. **SNMPv3** adds real user accounts, authentication of each message and optional encryption. Its security levels are `noauth` (a name only), `auth` (messages are authenticated) and `priv` (authenticated and encrypted). Use `priv`. A v3 configuration has three pieces: a **view** (which part of the device's data may be read), a **group** (which view the group may read and at which security level) and a **user** (credentials, joined to a group). If you cannot avoid v2c, choose a long random community string, make it read-only and limit it with an access list.

### Moving files and separating management traffic

Copy configurations and software images with SCP or SFTP, which both run over SSH. Do not use TFTP or FTP over links you do not trust. Keep the management interfaces of devices in a separate VLAN or routing instance. Management is **in-band** when it shares the production network and **out-of-band** when it uses a dedicated network or a console server. Out-of-band means you can still reach the device when the production network is the thing that is broken. Finally, accurate time matters: logs from different devices can only be lined up if their clocks agree, and certificates fail when the clock is wrong, so devices should take time from an NTP server that they authenticate.

### In practice
This configuration enables SSH version 2 and restricts it to the management network:

```text
hostname SW-ACCESS-01
ip domain name example.internal
crypto key generate rsa modulus 2048
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
ip access-list standard MGMT-ONLY
 permit 10.0.99.0 0.0.0.255
 deny any log
!
line vty 0 15
 transport input ssh
 access-class MGMT-ONLY in
 exec-timeout 10 0
 login authentication default
```

Check the result with `show ip ssh`, which should say that SSH version 2 is enabled, and `show running-config | section line vty`. A scan of the management network with a tool such as `nmap -p 22,23,80,443,161 10.0.99.0/24` shows which devices still answer on Telnet (23) or HTTP (80). Only scan networks you are authorized to scan. If port 23 is still open on a device where you enabled SSH, look at the VTY lines first: they probably still say `transport input all`.

For SNMP, a v3 user with authentication and encryption looks like this:

```text
snmp-server view NMS-VIEW mib-2 included
snmp-server group NMS-GROUP v3 priv read NMS-VIEW
snmp-server user monitor NMS-GROUP v3 auth sha Example-Auth-Pass-1 priv aes 128 Example-Priv-Pass-1
```

The view covers the `mib-2` subtree (the standard interface, IP and system counters, and the subtree used in Cisco's own example), the group requires the `priv` level and can only read, and the user `monitor` belongs to it with an SHA authentication password and an AES-128 encryption password. The monitoring system must be set up with the same user and passwords. The exact options differ by version, and the SHA and AES options available depend on the platform. Check the documentation for your release.

### Common mistakes
- Allowing `transport input all`, which includes Telnet.
- Enabling SSH but forgetting to turn Telnet off.
- Leaving SNMP v2c with `public` open to the whole network.
- Using TFTP for backups over untrusted links.
- Putting management interfaces on the same VLAN as user devices.

### Key ideas
- Telnet, HTTP, FTP, TFTP and SNMP v1 and v2c send data unprotected. SSH, HTTPS, SCP or SFTP and SNMPv3 replace them.
- SSH needs a hostname, a domain name and an RSA key of 2048 bits or more, and should be set to version 2.
- `transport input ssh` on the VTY lines is what actually closes Telnet.
- An access class limits the sources that may reach the VTY lines, and an exec timeout ends idle sessions.
- SNMPv3 at `priv` level authenticates and encrypts. Use a view, a group and a user.
- Keep management on its own network, ideally out-of-band, and keep device clocks accurate.

### Key terms
- **SSH**: Secure Shell, an encrypted remote login protocol.
- **SNMPv3**: the version of SNMP with authentication and encryption.
- **Community string**: the clear-text password that SNMP v1 and v2c send with each request.
- **Out-of-band management**: management over a separate path from production traffic.
- **VTY lines**: the virtual terminals used for remote login on Cisco devices.
- **Host key**: the key a device uses to prove its identity to SSH clients.

## Lesson 4: Control plane protection

A router at Northwind is healthy and forwarding traffic at full speed. Then someone, or something, starts sending it a stream of ping requests addressed to the router itself. The traffic that passes through the router is still fast, but the router's small processor is busy answering pings, and it misses the routing protocol messages from its neighbours. The neighbours decide it is dead, and the network reroutes or breaks. This lesson explains why that happens, how to limit it with control plane policing, and how to make routing protocols reject impostors.

### Traffic through the device and traffic to the device

Most packets go **through** a router: they arrive on one interface and leave on another, and specialised forwarding hardware handles them very quickly. A smaller set of packets is addressed **to** the router itself: routing updates, SSH sessions, SNMP requests, ping, ARP and the like. The forwarding hardware cannot handle those, so it hands them up to the device's general-purpose CPU. That hand-off is called a **punt**. The CPU is powerful enough for normal levels of this traffic, but it is tiny compared with the forwarding hardware, so a flood of punted packets can use it all up. A flood of traffic at the CPU is a denial of service attack, and a misconfigured device or a loop can create the same effect by accident. Even a modest rate of malformed or unwanted packets can break routing sessions, and then the whole network.

### Control Plane Policing

**Control Plane Policing (CoPP)** applies a rate limit to the traffic that is punted to the CPU. You sort that traffic into classes, such as routing protocol traffic, management traffic from the management network and everything else, and give each class a rate. The device then passes what is under the rate and, depending on the policy, drops or marks what is above it. It uses the same class-map and policy-map structure as quality of service: an access list identifies a type of traffic, a `class-map` picks it up, a `policy-map` says what to do, and a `service-policy` applied to the special `control-plane` interface attaches it. Names and syntax vary by vendor and platform, so follow your vendor's guidance.

The decision that matters is what to do when a class exceeds its rate. For SSH from the management network, dropping the excess is fine, because a human can retry. For routing protocols it is not. Dropping a router's OSPF hello messages can bring neighbours down, which is exactly the outage you are trying to prevent. So routing traffic is allowed through even when it exceeds the rate, and the other classes are dropped.

### Deploying a policy safely

A CoPP policy that drops legitimate traffic breaks the network, and you often learn this only when it is too late. So never enforce a policy you have not measured. Start with a policy that only counts: it classifies traffic and applies no drops. Read the counters with `show policy-map control-plane` for a few days, including a busy period, and see the normal rate of each class. Set your limits well above normal. Allow routing protocols to exceed. Then switch on the drops, and keep watching the counters. Using one rate for all traffic is a mistake for the same reason: the traffic types are not alike.

### Authenticating routing protocols

Policing limits how much traffic reaches the CPU, but it cannot tell a real neighbour from an impostor. A rogue device plugged into a network, or a compromised one, could send false routing updates and pull traffic through itself. Routing protocols therefore support authentication: neighbours share a key and each message is signed with it, so an update without a valid signature is ignored. OSPF and EIGRP support MD5 authentication, and newer IOS versions add HMAC-SHA for OSPFv2 through a key chain, which is stronger than the older MD5 option. For BGP, which links a company to other networks, use TCP-AO or MD5 authentication on each session and a limit on the number of prefixes a neighbour may send, so a neighbour's mistake cannot flood your tables.

### Reducing what answers

Other small settings help. Rate-limit ICMP. On interfaces that face untrusted networks, turn off `ip redirects` and `ip unreachables`, which make the device generate extra replies. Filter at the network edge: drop packets that claim to come from your own address space (anti-spoofing) and packets from outside that are addressed to your own infrastructure addresses. And watch CPU use and control plane drop counters. A sudden jump is an early warning of an attack or a fault, and monitoring it turns the first sign into an alert.

### In practice
This simplified CoPP policy allows SSH from the management network at a limited rate, allows OSPF, and polices everything else:

```text
ip access-list extended COPP-MGMT
 permit tcp 10.0.99.0 0.0.0.255 any eq 22
ip access-list extended COPP-ROUTING
 permit ospf any any
!
class-map match-all CM-MGMT
 match access-group name COPP-MGMT
class-map match-all CM-ROUTING
 match access-group name COPP-ROUTING
!
policy-map PM-COPP
 class CM-ROUTING
  police 256000 conform-action transmit exceed-action transmit
 class CM-MGMT
  police 128000 conform-action transmit exceed-action drop
 class class-default
  police 64000 conform-action transmit exceed-action drop
!
control-plane
 service-policy input PM-COPP
```

Rates are in bits per second here and are examples only. Real values come from measuring normal traffic with `show policy-map control-plane`, which shows packets and drops per class. This policy sets the routing class to transmit even when exceeded, because dropping routing hellos can bring neighbours down. Because the routing class transmits everything, it only counts, which is the safe way to begin. Platforms differ in how they implement CoPP, so follow your vendor's guidance.

For OSPF authentication on an interface, newer IOS versions support a key chain with HMAC-SHA:

```text
key chain OSPF-KEYS
 key 1
  key-string Example-OSPF-Key-1
  cryptographic-algorithm hmac-sha-256
!
interface GigabitEthernet0/0
 ip ospf authentication key-chain OSPF-KEYS
```

Both routers on a link need the same key. After configuring both, `show ip ospf neighbor` should again show the neighbour as FULL. If the neighbour disappears, the keys or algorithms do not match.

### Common mistakes
- Dropping routing protocol or management traffic with a policy that was never tested.
- Using one rate limit for all traffic types.
- Leaving routing protocols with no authentication on user-facing links.
- Not watching control plane counters, so attacks go unseen.
- Thinking that a firewall in front of the device protects its control plane from internal threats.

### Key ideas
- Traffic to the device is punted to a small CPU, so a flood of it can disrupt routing even when forwarding is fast.
- CoPP classifies that traffic and rate-limits each class with the same tools as quality of service.
- Never drop routing protocol traffic by accident. Measure first, count only, then enforce.
- Routing protocols should authenticate neighbours, and BGP should also limit prefixes.
- Turn off unneeded replies on untrusted interfaces, filter spoofed and infrastructure-addressed traffic at the edge, and monitor CPU and drops.

### Key terms
- **Control plane**: the part of a device that runs protocols and builds forwarding tables.
- **CoPP**: Control Plane Policing, rate limits on traffic sent to the device's CPU.
- **Routing protocol authentication**: a shared key check that stops unauthorized neighbours.
- **Punt**: sending a packet from the fast forwarding hardware to the CPU.
- **Rate limit (police)**: capping how much traffic of a class is allowed.

## Lesson 5: Configuration auditing

Northwind hardens all 20 devices. Six months later someone enables Telnet on one switch at 2 a.m. to fix an urgent fault and never turns it off, a new switch is built from an old template, and a test account is forgotten. Nobody did anything unusual. The configurations simply drift away from the standard, and the only way to catch it is to look. After this lesson you should be able to explain how to collect and store configurations, how to detect what changed and who changed it, and how to search many devices for known risks.

### Why configurations drift

A hardened device is only hardened until the next change. Quick fixes, copied templates, replaced hardware that is configured from a stale copy and engineers who leave with unfinished work all push devices away from the approved standard. Fixes made in an emergency are the worst offenders, because the person making them is thinking about the outage and not about the standard. This gradual difference is called **configuration drift**. An audit is a planned check of the devices' settings against a standard, and it finds drift before an attacker or an outside assessor does.

### Back up and keep history

An audit needs something to read, so the first step is to copy every device's running configuration to a central server automatically, after each change and on a schedule. Tools that do this include Oxidized, RANCID and Ansible. Keep the copies in **version control**, such as Git, a system that stores every version of a file with the time and the author of each change. Then you can ask what a device looked like last Tuesday, and what exactly changed. Treat the backup server as sensitive. Configurations can contain keys, community strings and password hashes, so restrict access and encrypt the storage.

### Know who changed what

Backups show that something changed. Logging shows who changed it and when. Send device logs to a central **syslog** server, a standard way for devices to send log messages over the network. On Cisco IOS, the `archive` feature can record each configuration command with the user who typed it, and keep numbered copies of the configuration in flash memory. If devices use AAA with accounting (lesson 2), each command is also recorded on the AAA server under the person's own account. Then tie the record to approval: every change on a device should match a change ticket that someone approved, and a change made outside an approved maintenance window should raise an alert.

### Reading a configuration difference

The most useful thing a versioned backup gives you is a **diff**, a listing of the lines that were added or removed between two versions. Suppose the Monday copy of a switch's configuration has `transport input ssh` on its VTY lines and the Tuesday copy has `transport input all`. The diff shows that one line replaced the other, the backup history shows the time, and the syslog or AAA accounting record shows which account was signed in at that moment. Together they answer the audit questions: what changed, when, by whom, and whether a change ticket covers it. If no ticket does, you have found an unapproved change, which is a finding even when the change itself was harmless.

### Search for specific risks

An audit asks concrete questions. Is Telnet allowed on any VTY line? Are there default or shared accounts? Is SNMP v2c on, with a default string? Is the HTTP server on? Are unused ports shut down? Do logs go to the central server? Is the software version supported and free of known critical vulnerabilities? You do not need a commercial product to start. With backups stored as files, a short script that reads each file and searches for patterns will answer many of them. Tools such as Batfish go further and analyse configurations as a model of the network.

The two `grep` commands in the section below show the pattern. In `grep`, the option `-l` lists the files that contain a match, and `-L` (capital) lists the files that do not. So the first command finds configurations that allow Telnet, and the second finds configurations that are missing a required line. Both are useful, but they answer different questions, and mixing them up gives you a list that is exactly backwards.

### Make findings count

An audit that produces a list and no follow-up improves nothing. Give each finding an owner and a due date, track it in a ticket queue, and check again that it was fixed. Rank findings by risk, so that Telnet on a device reachable from user networks comes before a missing banner, and report progress to whoever asked for the audit, so they can see the number of open findings fall. Look at the other devices built from the same template as the one you fixed, because they probably have the same fault. Audit on a schedule, and again after major changes.

### In practice
The team sets up central logging and change tracking, then audits the whole estate for the audit findings in this module's scenario: default passwords and Telnet.

Logging to a syslog server and tracking configuration changes on IOS:

```text
service timestamps log datetime msec
logging host 10.0.99.20
logging trap informational
logging source-interface Loopback0
!
archive
 log config
  logging enable
  hidekeys
  notify syslog contenttype plaintext
 path flash:archive-
 maximum 14
 write-memory
```

The `logging host` line sends messages to the syslog server, `logging trap informational` sets how detailed they are, and the `archive` block records configuration commands (`hidekeys` keeps passwords out of that log) and keeps up to 14 saved copies of the configuration, which is the largest value `maximum` accepts (the default is 10). Compare the saved and the running configuration, or two archived copies, on the device:

```text
show archive config differences nvram:startup-config system:running-config
show archive log config all
```

The first shows the lines that differ between the two files, and the second lists the recorded configuration commands with the user who entered them. For many devices, a short script searches the backup files for risky lines:

```bash
grep -l "transport input.*telnet\|transport input all" backups/*.cfg
grep -L "ip ssh version 2" backups/*.cfg
```

The first command lists configurations that allow Telnet. The second lists the ones that do not set SSH version 2. Results go in a spreadsheet or ticket queue with an owner and a due date for each device. Patterns differ between platforms, so adjust them for each vendor's syntax.

### Common mistakes
- Backing up configurations to a server nobody secures.
- Auditing once a year and never again.
- Fixing a finding on one device and not checking the others built from the same template.
- Treating the audit as the task of finding fault rather than of improving the baseline.
- Recording changes without recording who approved them.

### Key ideas
- Configurations drift from the standard through quick fixes, old templates and forgotten changes.
- Back up every configuration automatically into version control, and protect those backups.
- Central syslog, the archive feature and AAA accounting show who changed what and when.
- Searching backups for specific risks, with `grep -l` for matches and `grep -L` for missing lines, is an easy first audit.
- Findings need an owner, a deadline and a re-check, and the audit repeats on a schedule.

### Key terms
- **Configuration drift**: devices slowly differing from the approved baseline.
- **Baseline**: the approved standard configuration.
- **Configuration audit**: a check of device settings against a standard.
- **Syslog**: a standard protocol for sending log messages to a central server.
- **Version control**: a system, such as Git, that keeps a history of file changes.

## Lesson 6: Config compliance and golden configs

An audit finds problems once. Northwind wants to find them every day, on every device, without an engineer reading 20 files. That calls for two ideas: a golden config, which is the approved standard, and a compliance check, which measures how far each device is from it. By the end of this lesson you should be able to explain what goes into a golden config and what stays out, write compliance rules as present-or-absent tests, read a compliance report, and handle devices that cannot comply.

### What a golden config is

A **golden config** is the approved standard that every device of a given type is built from and compared with. It is not a full copy of one device. If you paste one switch's configuration onto another, you also copy its hostname and its addresses, and create duplicate addresses on the network. Instead, the golden config is a **template**: the settings the whole network shares are written once, such as SSH version, banner, AAA, logging and NTP servers and disabled services. The values that differ per device, such as the hostname and interface addresses, are variables filled in when the configuration is generated. Templates are often written with a templating language, where text in double braces, such as `{{ hostname }}`, marks a variable.

### Rules as tests

A compliance rule is a test with a clear answer. A rule says what must be present, such as `ip ssh version 2`, or what must be absent, such as `transport input telnet`. Each device passes or fails each rule, and the result is a table the team can read at a glance. Rules come in two kinds. A line rule checks for an exact line anywhere in the configuration. A section rule checks inside a block, for example that every `line vty` block contains `transport input ssh`. Section rules matter because the order and the surrounding lines differ between devices, so a simple search could match a line in the wrong place.

Keep rules reasonable. If every rule is strict enough that every device fails, nobody reads the report and it is useless. Write each rule so that its failure message tells the engineer what was found and not only that something is wrong, as in the report below, because "found: transport input all" is something a person can fix in a minute. Start with the rules that matter most, for example Telnet off, SSH version 2 on, no default accounts and logging on, and add more as you fix the first ones.

### Running versus startup

A device holds two configurations. The **running** configuration is what it is doing now. The **startup** configuration is what it loads after a reload. They can differ if an engineer fixed something and did not save it, or saved something and did not fix it. A compliance check that only reads the running configuration can pass a device whose startup configuration will undo the fix at the next power cut. So check both, and treat a difference between them as a finding in its own right.

### Exceptions and remediation

Some devices cannot meet a rule. An old switch may not support SSH version 2. Deleting the rule so everyone passes hides a real risk, and leaving the failure unexplained clutters the report. The right approach is an **exception**: a recorded approval that names the reason, an owner and an expiry date, together with a plan to replace or upgrade the device. An undocumented failure is a finding. A documented exception is a managed risk.

**Remediation** means changing the device so that it meets the rules. Automatically pushing a fix to every failing device is fast, and it can also break the network quickly. Many teams fix low-risk findings automatically, test any other fix on one device first, and send the rest through the normal change process. Whichever way the fix is made, the next compliance run confirms it worked.

### Keep the standard alive

The golden config and the rules should be stored in version control, like the backups. A change to the standard is then reviewed and has a history. Revisit it when the organization's policy or the device software changes. A standard that nobody updates slowly turns into a list of rules for devices the company no longer owns. And report trends as well as snapshots: the share of devices passing each rule, tracked month by month, shows whether hardening is improving or the network is drifting back.

### In practice
A team keeps this fragment in its golden config for access switches, written as a template. The text in double braces is a variable:

```text
hostname {{ hostname }}
ip domain name example.net
ip ssh version 2
no ip http server
no ip http secure-server
service password-encryption
logging host 192.0.2.50
ntp server 192.0.2.10
!
line vty 0 15
 transport input ssh
 login local
 exec-timeout 10 0
```

A compliance tool, or a simple script, pulls each device's running configuration from the backup server and tests it against rules. For one switch the result might read:

```text
sw-floor2   ip ssh version 2             PASS
sw-floor2   no ip http server            FAIL  (found: ip http server)
sw-floor2   logging host 192.0.2.50      PASS
sw-floor2   transport input ssh (vty)    FAIL  (found: transport input all)
```

Two failures give the engineer a short, specific work list: turn off the HTTP server, and limit the VTY lines to SSH. The fix goes through the normal change process, and the next compliance run confirms it:

```text
configure terminal
 no ip http server
 line vty 0 15
  transport input ssh
 end
copy running-config startup-config
```

The last command saves the fix, so it survives a reload. Remember that `service password-encryption` only obscures the passwords it covers in the configuration with a weak reversible method. It is not strong protection. Strong password storage uses types such as `secret` for enable and local users, so a compliance rule should check for those too.

### Common mistakes
- Treating the golden config as a copy of one device and pasting it everywhere, including its addresses.
- Checking only the running configuration and missing a startup configuration that undoes the fix at the next reload.
- Writing rules that are so strict that every device fails, so nobody reads the report.
- Granting exceptions without an owner or an expiry date.
- Never updating the standard when the organization's policy or the software version changes.
- Automatically pushing remediation to all devices without a test on one first.

### Key ideas
- A golden config is a template of the shared settings, with variables for what differs per device.
- Compliance rules are present-or-absent tests, with a pass or fail per device, either by line or by section.
- Check running and startup configurations, because they can differ.
- A device that cannot comply gets a recorded exception with a reason, an owner and an expiry date.
- Test remediation on one device before pushing it widely, and confirm it with the next compliance run.
- Keep the standard and rules in version control, and track pass rates over time.

### Key terms
- **Golden config**: the approved standard configuration a device type is built from.
- **Compliance check**: a test of a device's configuration against a set of rules.
- **Template**: a configuration with variables for the values that differ per device.
- **Exception**: a documented, approved reason a device does not meet a rule.
- **Remediation**: changing a device so it meets the rules.
- **Configuration drift**: the gradual difference between a device and its standard.
