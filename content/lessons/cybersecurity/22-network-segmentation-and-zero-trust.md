# Module 22: Network Segmentation and Zero Trust

Most damaging breaches do not stay on the first machine. An attacker lands on one laptop, then moves sideways to file servers, databases and domain controllers. The defender's job is to make that movement hard, slow and noisy. This module covers why flat networks fail, how VLANs, subnets and access control lists create zones, how a DMZ hosts public services safely, what zero trust actually means, and how microsegmentation controls traffic between workloads. It focuses on designing and auditing networks you are responsible for.

## Lesson 1: Why flat networks fail

A flat network puts users, servers, printers and cameras in one broadcast domain and one address range, with no controls between them. It is simple to build and simple to break.

In the diagram, an infected PC reaches a server and a camera on a flat network. After segmentation, the same attempts stop at the firewall.

{{visual:flat-vs-segmented}}

### Key ideas
- On a flat network every device can reach every other device. One compromised laptop can scan, connect to and attack every server.
- **Lateral movement** is an attacker moving from one system to others inside a network after the first foothold. MITRE ATT&CK lists it as its own tactic, Lateral Movement (TA0008).
- **North-south traffic** crosses the network edge, between inside and outside. **East-west traffic** moves between systems inside the network. Perimeter firewalls see north-south traffic; they usually never see east-west traffic on a flat network.
- The **blast radius** is how much an incident can damage. Segmentation shrinks it by making each zone a boundary the attacker must cross.
- Flat networks also make detection harder. If every host talks to every host, "normal" is wide and unusual connections hide in it.
- Common legacy protocols such as SMB (TCP 445), RDP (TCP 3389) and remote management ports are the usual paths for sideways movement. They rarely need to be open between every pair of hosts.

### In practice
- Start by finding out how flat the network really is. From a normal user subnet, check which server ports are reachable, using an authorised scan of your own network:

```bash
nmap -Pn -p 22,135,445,1433,3389 192.0.2.0/28
```

- On a Windows workstation, list what it is currently connected to:

```powershell
Get-NetTCPConnection -State Established |
  Select-Object LocalAddress, RemoteAddress, RemotePort, OwningProcess
```

- Write the result as a simple flow table. Anything a user laptop can reach that it does not need is a candidate to block:

```text
Source           Destination       Port     Needed?
User laptops     File server       445      Yes
User laptops     Database server   1433     No
User laptops     Domain controller 3389     No
```

### Common mistakes
- Trusting the perimeter firewall to protect everything inside it.
- Scanning a network you do not own or have written permission to test.
- Treating segmentation as a one-off project instead of something that must be maintained.
- Forgetting printers, cameras and other devices that cannot run security agents. They need segments too.

### Key terms
- **Flat network**: a network with no internal boundaries between devices.
- **Lateral movement**: an attacker moving between systems after the first compromise.
- **East-west traffic**: traffic between systems inside a network.
- **Blast radius**: the amount of damage one compromise can cause.

## Lesson 2: VLANs, subnets and access control lists

Segmentation is built from three pieces: a VLAN to separate devices at layer 2, a subnet to give each group its own addresses, and an access control list (ACL) or firewall to decide what may cross between them.

### Key ideas
- A **VLAN** (virtual LAN, IEEE 802.1Q) splits one physical switch into separate broadcast domains. Devices in different VLANs cannot talk directly at layer 2.
- Each VLAN normally maps to its own **subnet**. Traffic between subnets must pass through a router, layer 3 switch or firewall, and that is where rules are applied.
- A **trunk** port carries several VLANs between switches. An **access** port carries one VLAN to an end device. Trunks should only carry the VLANs they need.
- An **ACL** is an ordered list of permit and deny entries. The first match wins, and most ACL systems end with an implicit deny.
- A VLAN on its own is not a security control. Without ACLs or a firewall between the subnets, a router will happily forward everything.
- A typical zone design: users, servers, management, guests, voice, and IoT or operational devices. Management interfaces (switch, firewall and hypervisor consoles) belong in their own restricted zone.
- VLAN hopping attacks, such as abusing switch ports left in dynamic trunking mode, are prevented by configuration: set access ports explicitly, disable unused ports and do not use VLAN 1 for user traffic.

### In practice
- A Cisco IOS access port and an extended ACL that lets users reach a file server on SMB only (documentation addresses):

```text
interface GigabitEthernet0/5
 switchport mode access
 switchport access vlan 10
 switchport nonegotiate
!
ip access-list extended USERS-TO-SERVERS
 permit tcp 192.0.2.0 0.0.0.255 host 198.51.100.10 eq 445
 permit udp 192.0.2.0 0.0.0.255 host 198.51.100.53 eq 53
 deny   ip any 198.51.100.0 0.0.0.255 log
 permit ip any any
!
interface Vlan10
 ip access-group USERS-TO-SERVERS in
```

- The `log` keyword on the deny entry sends blocked attempts to your logging system, which turns a block into a detection.
- On Linux, `nftables` can enforce the same policy between interfaces on a routing host:

```bash
sudo nft add rule inet filter forward ip saddr 192.0.2.0/24 ip daddr 198.51.100.10 tcp dport 445 accept
sudo nft add rule inet filter forward ip saddr 192.0.2.0/24 ip daddr 198.51.100.0/24 log drop
```

- Check the result by testing from a user machine in your own network that a blocked port really is blocked.

### Common mistakes
- Creating VLANs but never filtering traffic between them.
- Leaving unused switch ports enabled and in the default VLAN.
- Putting a `permit ip any any` above the specific deny entries, so the denies never match.
- Applying an ACL in the wrong direction or on the wrong interface and locking out management access. Keep a console path available when changing rules.

### Key terms
- **VLAN**: a logical layer 2 network created on switches.
- **Trunk**: a link that carries several VLANs.
- **ACL**: an ordered permit/deny list that filters traffic.
- **Implicit deny**: the default block at the end of an ACL.

## Lesson 3: DMZs and hosting public services

Anything reachable from the internet will be probed constantly. A DMZ keeps those systems away from the internal network, so a compromised web server is a problem but not a disaster.

### Key ideas
- A **DMZ** (demilitarised zone, also called a perimeter network) is a separate zone for public-facing services such as web servers, mail gateways and reverse proxies.
- The rule is: the internet can reach the DMZ on specific ports, the DMZ can reach internal systems only on specific, narrow flows, and internal systems can reach the DMZ for administration. The DMZ should never be able to start broad connections into the internal network.
- A common layout uses one firewall with three interfaces (outside, DMZ, inside) or two firewalls in series. Both rely on the same idea: a compromised DMZ host has to cross another control to get further.
- A **reverse proxy** or **web application firewall** in the DMZ terminates the internet connection and passes only valid requests to the application behind it.
- Put the database behind the web server in an inner zone. The web server may reach it on one port; the internet may never reach it.
- Treat DMZ hosts as likely to be compromised: patch them first, keep them minimal, log everything they do and do not join them to the main domain if you can avoid it.
- In the cloud, the same idea uses public and private subnets and security groups.

### In practice
- A flow table for a small web application. This is the document the firewall rules are written from:

```text
From           To              Port      Purpose
Internet       Reverse proxy   TCP 443   Public web traffic
Reverse proxy  App server      TCP 8443  Forward valid requests
App server     Database        TCP 5432  Application data
Admin subnet   DMZ hosts       TCP 22    Management over SSH
DMZ            Internal LAN    (deny)    No new connections (the database sits in its own inner zone, not on the LAN)
```

- On a Linux firewall, forwarding rules for the DMZ flows might look like this, with a default drop policy in the forward chain:

```bash
sudo nft add rule inet filter forward iifname "wan0" ip daddr 198.51.100.20 tcp dport 443 accept
sudo nft add rule inet filter forward iifname "dmz0" oifname "lan0" log drop
```

- Verify from outside your own network, with permission, that only the intended ports answer, and review the firewall log for denied attempts from the DMZ toward the inside. A denied attempt from a DMZ host is a strong sign of compromise.

### Common mistakes
- Putting the public server on the internal network "just for now".
- Allowing the DMZ broad access to the internal network because an application is hard to configure.
- Letting DMZ servers use the same administrator accounts as internal servers.
- Not logging or monitoring the DMZ, so a compromise is found weeks later.

### Key terms
- **DMZ**: a separate zone for services exposed to the internet.
- **Reverse proxy**: a server that receives client requests and forwards them to back-end systems.
- **Screened subnet**: another name for a DMZ built with firewalls on both sides.
- **Attack surface**: everything reachable by an attacker.

## Lesson 4: Zero trust principles

Zero trust is a way of designing access, not a product. It responds to the fact that the network location of a device no longer proves it is safe.

{{visual:ztna-access-decision}}

### Key ideas
- The core idea, described in **NIST SP 800-207**, is "never trust, always verify": no user or device is trusted just because it is on the internal network.
- Every request to a resource is **authenticated and authorised** using identity, device health, location and the sensitivity of the resource, as close to the resource as possible.
- **Least privilege** gives each identity only the access it needs, for only as long as it needs it.
- **Assume breach**: design as if an attacker is already inside, so that every control limits damage and produces logs.
- NIST describes a **policy decision point** that decides, and a **policy enforcement point** that allows or blocks the connection. Together they sit between the user and the resource.
- Practical building blocks: strong multi-factor authentication, device compliance checks, conditional access, short-lived sessions, application-level access instead of whole-network VPN access, and continuous monitoring.
- Zero trust is adopted step by step. Many organisations begin with identity and the most sensitive applications, not with the whole estate at once.

### In practice
- Replace "anyone on the VPN can reach the whole server network" with per-application access. Compare the two as rules:

```text
Before: VPN users         -> 198.51.100.0/24   any port
After:  Finance group on managed device, MFA -> accounting app 198.51.100.30 TCP 443
```

- On a Windows host, check that a device actually meets a health requirement that a policy might use, such as a firewall being on and BitLocker protecting the system drive:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled
manage-bde -status C:
```

- Write each rule as who, what device state, which resource, which port and what logging. If you cannot fill in all five, the rule is too broad.

### Common mistakes
- Buying a "zero trust product" and believing the work is finished.
- Verifying identity once at login and trusting the session for the whole day.
- Applying strict controls to users but leaving service accounts with broad, permanent access.
- Skipping the inventory. You cannot protect devices and applications you do not know about.

### Key terms
- **Zero trust**: a design approach that trusts no request by default and verifies each one.
- **Least privilege**: giving only the access that is needed.
- **Policy enforcement point**: the component that allows or blocks a connection.
- **Assume breach**: designing as if an attacker is already inside.

## Lesson 5: Microsegmentation and east-west controls

Microsegmentation applies the same segmentation idea at the level of individual workloads, so even two servers in the same subnet cannot talk unless a rule says so.

### Key ideas
- **Microsegmentation** controls traffic between individual workloads (servers, containers, virtual machines) rather than only between large zones.
- It is usually enforced by **host-based firewalls**, hypervisor or virtual-network firewalls, cloud security groups or network policies, not by a central perimeter device, because the traffic never leaves the subnet.
- Rules follow **application flows**: the web tier may talk to the app tier on one port, the app tier to the database on one port, and nothing else.
- Policies are best written against **labels or groups** (such as "web" or "database") instead of IP addresses, so they survive servers being rebuilt or moved.
- Start in **monitor mode**: record real flows first, build the allow list from observed and approved traffic, then switch to enforcement. Blocking before you understand the flows breaks applications.
- East-west monitoring matters as much as blocking. Flow logs, host firewall logs and IDS sensors on internal links reveal scanning and unusual connections.
- Segment management and backup traffic as well. Backup servers and hypervisor consoles are high-value targets because they reach everything.

### In practice
- Restrict inbound RDP and SMB to a server so only an administration subnet can reach them, using Windows Defender Firewall. An allow rule does not block anyone by itself: the built-in rules that accept these ports from any address must be disabled first, or the server still accepts them from everywhere.

```powershell
# Turn off the built-in rules that accept RDP and file sharing from any address
Disable-NetFirewallRule -DisplayGroup "Remote Desktop"
Disable-NetFirewallRule -DisplayGroup "File and Printer Sharing"

# Allow RDP (TCP 3389) and SMB (TCP 445) only from the admin subnet
New-NetFirewallRule -DisplayName "RDP from admin subnet only" `
  -Direction Inbound -Protocol TCP -LocalPort 3389 `
  -RemoteAddress 203.0.113.0/28 -Action Allow
New-NetFirewallRule -DisplayName "SMB from admin subnet only" `
  -Direction Inbound -Protocol TCP -LocalPort 445 `
  -RemoteAddress 203.0.113.0/28 -Action Allow

# Log dropped packets
Set-NetFirewallProfile -Profile Domain,Private,Public -LogBlocked True
```

- On Linux, allow the application tier to reach the database and drop everything else inbound to the database port:

```bash
sudo nft add rule inet filter input ip saddr 198.51.100.40 tcp dport 5432 accept
sudo nft add rule inet filter input tcp dport 5432 log drop
```

- In Kubernetes, a NetworkPolicy expresses the same idea with labels. This policy lets only pods labelled `app: web` reach the database pods on port 5432:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-from-web-only
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 5432
```

- A NetworkPolicy only takes effect if the cluster's network plugin enforces it. Check that before relying on it.

### Common mistakes
- Turning on default deny everywhere on day one without observing the flows, and breaking production.
- Writing rules by IP address in dynamic environments, so they silently stop matching.
- Forgetting outbound rules. A compromised server that can reach the whole internet can still send data out.
- Leaving temporary "allow all" rules in place after troubleshooting.

### Key terms
- **Microsegmentation**: workload-level traffic control inside a zone.
- **Host-based firewall**: a firewall running on the server itself.
- **NetworkPolicy**: a Kubernetes object that controls pod-to-pod traffic.
- **Default deny**: blocking everything not explicitly allowed.

## Lesson 6: Identity-aware proxies and ZTNA replacing VPNs

A traditional VPN puts a remote user onto the internal network, and from there they can often reach far more than they need. Zero trust network access (ZTNA) and identity-aware proxies grant access to one application at a time, after checking who the user is and the state of their device.

### Key ideas
- A **VPN** extends the network to the user. Once connected, the device usually sits on a network segment with broad reach, so a stolen password or an infected laptop gives an attacker a path to many systems.
- **ZTNA** grants access to a specific application rather than to a network. Users never get a route to the rest of the network, and applications can be hidden from the internet.
- An **identity-aware proxy** sits in front of an application. For each request it checks the user's identity, multi-factor authentication result and, often, the device's posture, then forwards the request only if policy allows it.
- **Device posture** signals include whether the disk is encrypted, the operating system is patched, a screen lock is set and the EDR agent is healthy. A managed, healthy laptop can get more access than an unknown device.
- **Policy is per application and per user or group.** A finance application can require a managed device and a fresh MFA check, while an intranet page needs only sign-in.
- Applications that do not speak HTTP, such as SSH or RDP, can be published through the same service using a connector or agent, but not every product supports every protocol. Check what yours supports.
- A ZTNA service is a new critical dependency and a new target. Protect its administrator accounts, log every access decision and plan what happens if the service is unavailable.
- Moving from VPN to ZTNA is gradual. Most organisations move one application at a time and keep a restricted VPN until the last legacy application has moved.

### In practice
- List what your VPN users actually use. Group them by application and move the most-used web applications first.
- Define a baseline policy: sign in with MFA, a managed device and a supported operating system. Add stricter rules for sensitive applications.
- Hide the application from the internet. Its servers accept connections only from the proxy or connector, so a scan of the public address finds nothing to attack.
- Review the access logs after each migration. Look for denied requests, which show either a policy mistake or someone probing.
- Keep a break-glass plan: a documented way for a small group to reach critical systems if the identity provider or proxy fails, with the account protected and its use alerted.

### Common mistakes
- Replacing the VPN product but granting the same broad access, which keeps the old risk under a new name.
- Allowing access from any device because posture checks were hard to deploy.
- Leaving the original application reachable directly from the internet, so the proxy can be bypassed.
- Forgetting service accounts, scripts and non-web protocols when planning the move.
- No monitoring of the proxy's own administrators and policy changes.

### Key terms
- **ZTNA**: zero trust network access; per-application access decided on identity and device state.
- **Identity-aware proxy**: a proxy that checks who is asking before forwarding a request to an application.
- **Device posture**: the security state of a device, used as an input to access decisions.
- **Break-glass account**: a tightly controlled emergency account used when normal sign-in is unavailable.
