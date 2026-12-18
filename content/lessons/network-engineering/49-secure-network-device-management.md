# Module 49: Secure Network Device Management

Routers, switches, firewalls and wireless controllers control every packet in the company, so whoever logs in to them controls the network. They are also easy to forget. Default passwords, Telnet and shared accounts stay on devices for years because the network "just works". This module covers hardening a device, central sign-in with AAA, secure management protocols, protecting the control plane and auditing configurations. Examples use Cisco IOS and IOS XE syntax with invented values from private ranges. Other vendors use different commands for the same ideas, and options vary by software version, so check your device's documentation before you change a production device, and keep console access ready in case you lock yourself out.

## Lesson 1: Device hardening checklist

Hardening means reducing what a device offers to an attacker: fewer services, stronger sign-in and clear records. A written checklist makes every device the same instead of depending on who set it up.

### Key ideas
- **Three planes, three sets of risks.** The **data plane** forwards user traffic. The **control plane** runs routing protocols and builds the tables the data plane uses. The **management plane** is how administrators sign in and configure the device. Hardening covers all three, and this module focuses on management and control.
- **Change every default.** Remove default accounts and passwords, SNMP community strings such as `public` and `private`, and any demonstration settings.
- **Store passwords with strong hashes.** On Cisco IOS, `enable secret` stores a hash, while the older `enable password` is stored in readable form. `service password-encryption` only applies a weak, reversible type 7 encoding, so it stops casual shoulder-surfing and nothing more. Newer software supports stronger types, such as scrypt (type 9).
- **Turn off what you do not use.** Unused interfaces should be shut down and placed in an unused VLAN. Services such as the HTTP server, CDP or LLDP on outside-facing ports, and IP source routing should be off unless needed.
- **Limit who can sign in and from where.** Management access should come only from a management network or jump host, and be filtered with an access list.
- **Set timeouts and lockouts.** Idle sessions end after a few minutes. Repeated failed logins slow down or block guessing.
- **Show a legal banner.** A login banner states that access is for authorized use only. Wording is a legal matter, so use text your organization approves.
- **Keep software current.** A hardened configuration on a device with a known remote vulnerability is still exposed. Track vendor security advisories and plan upgrades.
- **Use a standard.** Vendor hardening guides and benchmarks such as the CIS Benchmarks give a tested starting list.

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

Use `no service password-recovery` with care. It prevents the usual way to reset a lost password, so a forgotten password may require resetting the device to defaults, which erases the configuration. Know your device's behaviour before using it. The example password is a placeholder. Never copy it onto a real device.

### Common mistakes
- Leaving the default or a shared password on devices because they sit in a locked room.
- Believing type 7 passwords are secure and posting configurations with them.
- Hardening new devices and never checking old ones.
- Disabling a service without checking what depends on it, for example turning off CDP where a phone needs it.
- Applying a lockout or an access list over a remote session with no way back in.

### Key terms
- **Hardening**: reducing a device's attack surface and tightening its settings.
- **Data, control and management planes**: forwarding traffic, building the forwarding tables and administering the device.
- **Type 7 password**: a weak, reversible Cisco encoding that is not real protection.
- **Attack surface**: the services and settings an attacker can try to use.
- **Baseline configuration**: the standard settings every device of a type should have.

## Lesson 2: AAA with TACACS+ and RADIUS

**AAA** stands for authentication, authorization and accounting. It answers who you are, what you may do and what you did. With local accounts on each device, every password change is repeated everywhere, and nobody can tell who ran a command. A central AAA server solves both problems.

### Key ideas
- **Authentication** proves identity, by password, certificate or multi-factor sign-in.
- **Authorization** decides what the user may do after signing in, such as which privilege level or which commands.
- **Accounting** records what happened: sign-ins, sign-outs and, with the right setting, each command.
- **TACACS+ and RADIUS are the two common protocols.** TACACS+ (Cisco-originated, TCP port 49) encrypts the whole body of the packet and separates authentication, authorization and accounting, so it suits per-command control of device administration. RADIUS (UDP 1812 for authentication and 1813 for accounting, and the older 1645 and 1646 on some systems) encrypts only the password field and combines authentication and authorization. It is widely used for network access such as Wi-Fi, VPNs and 802.1X, and is supported on nearly all vendors' devices.
- **Use a central directory.** The AAA server can check accounts against Active Directory or another directory, so leaving the company disables the account everywhere at once.
- **Keep a fallback.** If the AAA server is unreachable, the device falls back to a local account, so administrators are not locked out. That local account needs a strong password and must be used only in emergencies.
- **Least privilege.** Give each person the lowest level that does the job. A help-desk user may need `show` commands and nothing else.
- **Named accounts, not shared ones.** Individual accounts make the accounting log mean something.
- **Protect the AAA server.** It is now the key to the network. Place it in a protected segment, patch it and monitor it.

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

Before closing the session you used to enter these commands, open a second session and check you can sign in. A mistake in `aaa authentication login` with no fallback locks everyone out. The server addresses are in a management range, the keys are placeholders, and the syntax of `tacacs server` blocks depends on the software version.

### Common mistakes
- Turning on AAA over a remote session without testing, and with no local fallback.
- One shared TACACS+ or RADIUS key across hundreds of devices, so one leak exposes everything. Use a unique key per device if the platform allows it.
- Using RADIUS where per-command authorization is required.
- Leaving the break-glass local account with a default or well-known password.
- Never reading the accounting logs.

### Key terms
- **AAA**: authentication, authorization and accounting.
- **TACACS+**: a protocol for device administration AAA, using TCP port 49.
- **RADIUS**: a protocol for network access AAA, using UDP ports 1812 and 1813.
- **Privilege level**: a Cisco setting from 0 to 15 that limits which commands a user may run.
- **Break-glass account**: a local emergency account used only when central sign-in fails.

## Lesson 3: Secure management protocols

Management protocols carry the most sensitive data on the network: passwords, configurations and orders. Choose protocols that protect them, and keep the rest turned off.

### Key ideas
- **Use SSH, not Telnet.** Telnet sends everything, passwords included, in plain text. SSH encrypts the session. Use SSH version 2.
- **Use HTTPS, not HTTP, for web interfaces.** Or turn the web interface off if you do not use it.
- **Use SNMPv3, not v1 or v2c.** SNMPv1 and v2c send a community string in clear text, which works like a password. SNMPv3 adds user authentication and encryption (the `priv` level). If you must use v2c, use a hard-to-guess string, restrict it to read-only and limit it with an access list.
- **Use secure file transfer.** SCP or SFTP for configurations and software images, not TFTP or FTP, which send data unprotected.
- **Use a separate management network.** Management interfaces live in their own VLAN or VRF. This is called **in-band** when management traffic shares the production network, and **out-of-band** when a dedicated network or console server carries it. Out-of-band lets you reach a device even when the production network is broken.
- **Filter who may connect.** An access list on the virtual terminal lines allows only the management network or jump host.
- **Protect the keys.** SSH host keys identify the device. Use RSA keys of 2048 bits or longer, or an equally strong algorithm that your software supports.
- **Time matters.** Logs and certificates need accurate time, so use authenticated NTP.

### In practice
This configuration enables SSH version 2 and restricts it to the management network:

```text
hostname SW-ACCESS-01
ip domain-name example.internal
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

Check the result with `show ip ssh` and `show running-config | section line vty`. A scan of the management network with a tool such as `nmap -p 22,23,80,443,161 10.0.99.0/24` shows which devices still answer on Telnet (23) or HTTP (80).

For SNMP, a v3 user with authentication and encryption looks like this:

```text
snmp-server group NMS-GROUP v3 priv read NMS-VIEW
snmp-server user monitor NMS-GROUP v3 auth sha Example-Auth-Pass-1 priv aes 128 Example-Priv-Pass-1
snmp-server view NMS-VIEW iso included
```

The exact options differ by version, and SHA and AES options available depend on the platform. Check the documentation for your release.

### Common mistakes
- Allowing `transport input all`, which includes Telnet.
- Enabling SSH but forgetting to turn Telnet off.
- Leaving SNMP v2c with `public` open to the whole network.
- Using TFTP for backups over untrusted links.
- Putting management interfaces on the same VLAN as user devices.

### Key terms
- **SSH**: Secure Shell, an encrypted remote login protocol.
- **SNMPv3**: the version of SNMP with authentication and encryption.
- **Out-of-band management**: management over a separate path from production traffic.
- **VTY lines**: the virtual terminals used for remote login on Cisco devices.
- **Jump host**: a hardened server through which administrators reach management interfaces.

## Lesson 4: Control plane protection

The control plane is the device's brain. Its CPU processes routing protocol messages, ARP, management traffic and other packets addressed to the device itself. An attacker, or a mistake, that floods the control plane can make a healthy device slow or unreachable.

### Key ideas
- **Most traffic goes through the device, not to it.** The data plane handles that quickly in hardware. Traffic **to** the device, such as routing updates, SSH, SNMP, ICMP and ARP, goes to the CPU, which is a small resource.
- **A flood to the CPU is a denial of service.** Even a modest rate of pings or malformed packets can disrupt routing protocol sessions and then the whole network.
- **Control Plane Policing (CoPP)** applies a quality of service policy to traffic going to the CPU. It permits needed traffic at sensible rates and limits or drops the rest. The name and syntax vary by vendor: Cisco has CoPP and CPPr, and other vendors have their own forms.
- **Authenticate routing protocols.** Use authentication on OSPF, EIGRP, BGP and others so a rogue device cannot inject routes. For BGP, TCP-AO or MD5 authentication and limits on the number of prefixes accepted protect sessions.
- **Filter at the edge.** Anti-spoofing filters and rules that drop traffic addressed to the device's own infrastructure addresses from outside the network keep attacks away from the CPU.
- **Limit what answers.** Rate-limit ICMP, and turn off services such as `ip redirects` and `ip unreachables` on interfaces facing untrusted networks.
- **Monitor CPU use.** A sudden jump in CPU or in control plane drops is a symptom of an attack or a fault, and an early warning.
- **Test first.** A CoPP policy that drops legitimate routing traffic breaks the network. Start in a mode that only counts, review the counters and then enforce.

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

Rates are in bits per second here and are examples only. Real values come from measuring normal traffic with `show policy-map control-plane`, which shows packets and drops per class. This policy sets the routing class to transmit even when exceeded, because dropping routing hellos can bring neighbours down. Platforms differ in how they implement CoPP, so follow your vendor's guidance.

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

### Common mistakes
- Dropping routing protocol or management traffic with a policy that was never tested.
- Using one rate limit for all traffic types.
- Leaving routing protocols with no authentication on user-facing links.
- Not watching control plane counters, so attacks go unseen.
- Thinking that a firewall in front of the device protects its control plane from internal threats.

### Key terms
- **Control plane**: the part of a device that runs protocols and builds forwarding tables.
- **CoPP**: Control Plane Policing, rate limits on traffic sent to the device's CPU.
- **Routing protocol authentication**: a shared key check that stops unauthorized neighbours.
- **Punt**: sending a packet from the fast forwarding hardware to the CPU.
- **Rate limit (police)**: capping how much traffic of a class is allowed.

## Lesson 5: Configuration auditing

Configurations drift. A quick fix at 2 a.m. enables Telnet, a new device is built from an old template, an engineer forgets to remove a test account. Auditing finds those gaps before an attacker or an assessor does.

### Key ideas
- **Back up every configuration, automatically.** Copy running configurations to a central, protected server after every change and on a schedule. Store them in version control, so you can see who changed what and when.
- **Compare against a baseline.** The baseline is the standard hardening configuration. A device that departs from it is flagged. This is also called finding **configuration drift**.
- **Check for specific risks.** Typical audit questions: is Telnet on, are there default or shared accounts, is SNMP v2c with a default string on, is the HTTP server on, are unused ports shut down, is logging to the central server, is the software version supported and free of known critical vulnerabilities?
- **Tools help.** Open source and commercial tools back up configurations and check them against rules, such as Oxidized, RANCID, Ansible, Batfish and vendor products. A script that reads a configuration file and searches for patterns is a good start.
- **Log and alert on changes.** Send logs to a central syslog server, and configure the device to record who made each change. Alert on changes made outside approved maintenance windows.
- **Tie changes to approval.** The change record says who approved a change. The audit checks that every change on the device has one.
- **Fix and report.** Findings need an owner, a deadline and a re-check. An audit with no follow-up improves nothing.
- **Secure the backups.** Stored configurations can contain keys and community strings. Restrict access and encrypt them.
- **Repeat.** Audit on a schedule, and again after major changes.

### In practice
The team sets up central logging and change tracking, then audits the whole estate for the audit findings in the module's scenario: default passwords and Telnet.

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
  notify syslog contenttype plaintext
 path flash:archive-
 maximum 14
 write-memory
```

Compare the running and the saved configuration, or two archived copies, on the device:

```text
show archive config differences
show archive log config all
```

For many devices, a short script searches the backup files for risky lines:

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

### Key terms
- **Configuration drift**: devices slowly differing from the approved baseline.
- **Baseline**: the approved standard configuration.
- **Configuration audit**: a check of device settings against a standard.
- **Syslog**: a standard protocol for sending log messages to a central server.
- **Version control**: a system, such as Git, that keeps a history of file changes.

## Lesson 6: Config compliance and golden configs

Auditing finds problems once. Compliance checking keeps finding them. A golden config is the approved standard that every device of a given type is compared with, and a compliance check measures how far each device has drifted from it.

### Key ideas
- **A golden config is a template, not a full copy.** The management settings the whole network shares are the same on every device: SSH version, banner, AAA, logging and NTP servers, disabled services. Device-specific values, such as hostname and interface addresses, are variables filled in per device.
- **Compliance rules are written as tests.** Each rule says what must be present (for example `ip ssh version 2`) or must be absent (for example `transport input telnet`). Each device then passes or fails each rule.
- **Check the running configuration against the rules.** The running configuration is what the device does now. The startup configuration is what it will do after a reload. Both can differ, so check both, and treat a difference as a finding.
- **Rules can be exact or by section.** A line-for-line match is simple. A section check, such as "every `line vty` block must contain `transport input ssh`", handles the fact that the order and surrounding lines differ between devices.
- **Exceptions are recorded, not ignored.** A device that must break a rule, such as an old switch that cannot support SSH version 2, gets an exception with a reason, an owner and an expiry date. An undocumented failure is a finding. A documented exception is a managed risk.
- **Store the golden config and the rules in version control.** Changes to the standard then go through review and have a history, like any other change.
- **Remediation should be controlled.** Automatically pushing a fix to every failing device is fast but risky. Many teams fix low-risk findings automatically and send the rest through change management.
- **Report trends, not only numbers.** The share of devices that pass each rule, tracked over time, shows whether hardening is improving or drifting.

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

Remember that `service password-encryption` only obscures the passwords it covers in the configuration with a weak reversible method. It is not strong protection. Strong password storage uses types such as `secret` for enable and local users, so a compliance rule should check for those too.

### Common mistakes
- Treating the golden config as a copy of one device and pasting it everywhere, including its addresses.
- Checking only the running configuration and missing a startup configuration that undoes the fix at the next reload.
- Writing rules that are so strict that every device fails, so nobody reads the report.
- Granting exceptions without an owner or an expiry date.
- Never updating the standard when the organization's policy or the software version changes.
- Automatically pushing remediation to all devices without a test on one first.

### Key terms
- **Golden config**: the approved standard configuration a device type is built from.
- **Compliance check**: a test of a device's configuration against a set of rules.
- **Template**: a configuration with variables for the values that differ per device.
- **Exception**: a documented, approved reason a device does not meet a rule.
- **Remediation**: changing a device so it meets the rules.
- **Configuration drift**: the gradual difference between a device and its standard.
