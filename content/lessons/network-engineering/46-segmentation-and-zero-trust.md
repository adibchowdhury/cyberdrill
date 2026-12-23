# Module 46: Segmentation and Zero Trust

Most breaches do not end where they start. An attacker lands on one laptop or one web server, then moves sideways to reach something valuable. Segmentation limits that movement by splitting the network into zones with controlled paths between them. Zero trust goes further: it stops treating "inside the network" as a reason to trust anything. This module covers why segmentation matters, DMZs, microsegmentation, zero trust principles and how to plan a segmentation project. Examples use Cisco IOS syntax and invented values. Addresses come from private ranges, and other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Why segmentation matters

Picture a company whose whole network is one big room. Staff laptops, the file server, the finance database, the printers and the door controllers all share the address range `10.10.0.0/16`, and any device can start a conversation with any other. That is convenient to build and a disaster to defend, because the first machine an attacker controls can see everything. This lesson explains how a small breach grows into a large one, what segmentation is, and what actually makes a segment secure. By the end you should be able to say why a network with VLANs is not necessarily a segmented one.

### How one laptop becomes a company-wide breach

Most attacks do not begin on the machine the attacker wants. They begin on whatever is easiest to reach: a laptop whose user opened a phishing attachment, or a web server with an unpatched flaw. The attacker then needs a second step, called **lateral movement**, which means moving from the machine already controlled to others nearby. The attacker scans the network to find which addresses answer and which ports are open on them, tries file sharing and remote desktop services, and tries any passwords or tokens found on the first machine against the next one.

In our example company, a sales laptop at `10.10.20.57` is infected. Because the network is flat, which means it has few or no internal boundaries, the laptop can send a packet to every other address. A scan quickly shows the file server at `10.10.40.10`, the finance database at `10.10.40.30` answering on TCP 1433, and door controllers at `10.10.60.5` to `10.10.60.9` serving a web page on TCP 80. The laptop has no business with the database or the door controllers, yet nothing stops it from trying them. The network has done nothing to limit the damage.

### What segmentation changes

**Segmentation** means dividing the network into zones, called **segments**, and forcing traffic between zones through a **control point** that applies rules. A segment groups devices that share a purpose and a level of risk: staff laptops, servers, printers, cameras, guest Wi-Fi, management interfaces. The control point is usually a firewall, or a Layer 3 switch or router with access lists, the rule lists you met in the access control list module. It sits on the path between zones, so every packet that crosses a boundary meets a rule.

Now redraw the example company. Laptops live in `10.10.20.0/24`, printers in `10.10.30.0/24`, servers in `10.10.40.0/24` and cameras and door controllers in `10.10.60.0/24`. The rules at the control point say that laptops may reach the file server on TCP 445 and the web proxy on its port, and nothing else. When the same infected laptop scans the network, the database and door controllers simply do not answer. The attacker has the same foothold as before, but a few permitted services to try instead of the whole company. The idea is called reducing the **blast radius**: the amount of the network a single compromise can reach.

### Why VLANs alone are not segmentation

A common misunderstanding is that creating VLANs segments the network. A VLAN splits one switch into separate Layer 2 broadcast domains, as the switching modules explained. Hosts in different VLANs cannot talk directly, so they need a router or Layer 3 switch to pass traffic between them. If that device is configured with default behaviour and routes freely between every VLAN, then any host can still reach any other, one hop further away. The network has separate address ranges and exactly the same exposure.

The security comes from the rules applied where the segments meet, for example an access list on the VLAN interface or a firewall policy between zones. VLANs are a useful way to build the zones, but the rules make them boundaries.

Traffic inside a segment is different. Two laptops in the same VLAN talk through the switch and never meet the control point, so a segment gives no protection from its own members. That limit is why the later lessons on microsegmentation exist.

### Choosing the segments

Group devices by risk and function, not just by where they sit. A floor of an office that mixes laptops, cameras and servers is a poor segment, because one rule set cannot suit all three. Ask what a device is for, how much damage its compromise would do, and which other systems it must reach. Management interfaces for switches, firewalls and servers deserve their own protected segment, since control of them means control of the network. Sensitive data stores such as the finance database belong in a more tightly controlled zone than printers do.

Segments also help with two other jobs. Standards that protect payment card or health data expect the systems handling that data to be isolated from the rest, and a smaller zone with a short list of permitted flows is far easier to audit. In troubleshooting, a rule such as "laptops may reach the file server on TCP 445" gives you an exact list of what should work.

There is a limit on the other side. Dozens of tiny zones produce hundreds of rules that nobody can keep accurate. Aim for the smallest number of zones that separates different levels of risk, and add more only when a real need appears.

### In practice

- A security analyst investigating an alert asks one question first: from the infected host's segment, what could it reach? In a flat network the answer is everything; after segmentation it is the flow list for that zone.
- You review a design and see six VLANs routed by one switch with no access lists. You report it as unsegmented, because nothing limits traffic between them, and propose the control point and a first rule set.
- To check a boundary really works, you run a scan from a test laptop in the staff zone against a server in another zone, for example `nmap -Pn -p 1433 10.10.40.30`, and confirm the port shows as filtered or closed instead of open.

### Common mistakes

- Creating VLANs and routing between them with no rules, then calling the network segmented.
- Making segments so small and so many that nobody can maintain the rules.
- Adding an "any any" permit rule "just until it works" and never removing it.
- Forgetting management interfaces, which should sit in their own protected segment.
- Treating segmentation as a one-time project instead of something kept current as systems change.

### Key ideas

- Attackers usually enter at the easiest machine and then move laterally to reach what they want.
- A flat network lets the first compromised host reach everything else.
- Segmentation divides the network into zones of similar purpose and risk, with a control point that enforces rules between them.
- VLANs separate broadcast domains; the security comes from the rules where zones meet.
- Traffic inside one segment is not checked by the control point.
- Good segments group by risk and function, and stay few enough to maintain.

### Key terms

- **Segmentation**: dividing a network into zones with controlled traffic between them.
- **Lateral movement**: an attacker moving from one compromised system to others.
- **Blast radius**: how much a single compromise can reach.
- **Flat network**: a network with few or no internal boundaries.
- **Control point**: the device that enforces rules between segments.


## Lesson 2: DMZs

Some systems must be reachable from the internet: the public web server, the mail gateway, the reverse proxy in front of an application. They are also the systems most likely to be attacked first, because anyone in the world can send them traffic. Putting them on the same network as the file server and the finance database would hand an attacker a short walk to the valuable systems. This lesson teaches the standard answer, the DMZ: what it is, how the traffic rules around it work, and how to write them.

### The problem with exposed servers

Think of a company's public web server at `172.16.50.10`. It must accept connections from strangers on TCP 443, so it will be probed constantly, and sooner or later someone may find a flaw in it. If the server sits among the internal servers, a compromise gives the attacker a machine already inside the network. If it sits somewhere that cannot reach the inside except through narrow, watched paths, a compromise stays contained. That somewhere is the demilitarized zone, or **DMZ**, also called a **screened subnet**: a segment for internet-facing systems, kept apart from both the internet and the internal network.

The design accepts one uncomfortable fact: some systems will be compromised, so they should be placed where it hurts least.

### How the three zones fit together

A DMZ sits between the internet and the inside. The usual build is one firewall with three interfaces: an outside interface toward the internet, an inside interface toward the company network, and a DMZ interface. Each interface is a separate zone with its own rules. A more expensive design puts two firewalls in series with the DMZ between them, which adds protection because an attacker has to get through two devices, ideally of different makes.

The rules are written per direction, and it helps to read them as a short policy:

| From | To | Allowed |
| --- | --- | --- |
| Internet | DMZ | Only the published ports, for example TCP 443 to the web server |
| DMZ | Inside | Only named servers and ports, for example the app server `10.10.40.20` on TCP 8443 |
| Inside | DMZ | Administration through a jump host, a hardened machine used to manage other systems |
| Inside | Internet | Through a proxy, as the policy of the company decides |
| Internet | Inside | Nothing started from outside |
| DMZ | Inside, anything else | Denied and logged |

Follow one request through it. A customer connects to `172.16.50.10` on TCP 443, which the firewall allows. To answer, the web server needs data from the application server, so it opens a connection to `10.10.40.20` on TCP 8443, which is the one inside flow the policy permits. The customer can never address the application server directly, and if the web server were hijacked and started scanning the inside, almost every probe would be dropped and logged.

### Treat the DMZ as if it will be compromised

That assumption drives the rest of the design. Do not give DMZ servers credentials that also work on the inside, and do not join them to the internal Active Directory domain without a strong reason, because a stolen DMZ password would then open internal systems. Keep the DMZ minimal: only systems that must face the internet belong there. A database or file server never does. If the web server needs data, it asks an application server inside through the single permitted flow.

Logging is the other half. Traffic from the DMZ toward the inside should be rare and predictable, so a denied attempt, for example the web server trying TCP 445 on a file server, is a strong signal of compromise and is worth an alert.

Cloud networks follow the same idea under other names. A public subnet holds the load balancer, private subnets hold application and database servers, and security groups say which sources may connect to what.

### Writing the DMZ rules on a Layer 3 switch

You can enforce a DMZ policy with an extended access list on the DMZ interface. The list below is applied inbound on VLAN 50, so it examines traffic that the DMZ sends toward the rest of the network. Each line is a rule, checked from the top, and the first match decides.

```text
ip access-list extended DMZ-IN
 permit tcp host 172.16.50.10 host 10.10.40.20 eq 8443
 deny   ip 172.16.50.0 0.0.0.255 10.0.0.0 0.255.255.255 log
 deny   ip 172.16.50.0 0.0.0.255 172.16.0.0 0.15.255.255 log
 deny   ip 172.16.50.0 0.0.0.255 192.168.0.0 0.0.255.255 log
 permit ip 172.16.50.0 0.0.0.255 any
!
interface Vlan50
 ip address 172.16.50.1 255.255.255.0
 ip access-group DMZ-IN in
```

The first line lets the web server reach one application server on one port. The three `deny` lines block everything else from the DMZ toward the three private ranges, and the `log` keyword records each hit. The final `permit` allows the remaining traffic, which is all internet-bound. A wildcard mask such as `0.0.0.255` marks which address bits may vary, so `172.16.50.0 0.0.0.255` means every address in the `/24`. Order matters: the specific permit must come before the broad denies, or the application server would be blocked. If an access list has no final permit, a packet that matches nothing is dropped by the **implicit deny** every list ends with. `show ip access-lists DMZ-IN` displays each line with a match counter, which is how you confirm the rules fire.

This list is stateless, meaning it judges each packet alone and does not remember connections. That causes trouble here: if an administrator on the inside opens a session to the web server, the server's replies leave the DMZ with a private destination address, and the `deny` rules drop them. A firewall tracks sessions and lets replies through automatically, which is why it is the better control for this job. The access list shows the principle, and the firewall does it properly.

### In practice

- A new web application needs a database. You refuse to place it in the DMZ, put it inside, and add one rule from the application server to it, so the web server never talks to the database directly.
- Your log review shows `DMZ-IN` denying `172.16.50.10` to `10.10.40.30` on TCP 1433 forty times in a minute. That is a web server trying to reach the finance database, so you isolate the server and start an incident response.
- To prove the DMZ blocks as designed, you run `nmap -Pn 10.10.40.0/24` from a test machine placed in the DMZ and expect only `10.10.40.20` port 8443 to answer.

### Common mistakes

- Allowing the DMZ to reach the inside "because the app needs it" with broad rules instead of one server and one port.
- Putting a database in the DMZ.
- Joining DMZ servers to the internal domain and sharing admin passwords.
- Not logging denied traffic from the DMZ, so a compromise goes unseen.
- Placing the DMZ on the same VLAN as internal servers.

### Key ideas

- A DMZ holds the systems that must face the internet, apart from the internal network.
- One firewall with three interfaces is the common build; two firewalls in series is stronger and costs more.
- Policy is directional: the internet reaches published ports only, the DMZ reaches named inside servers and ports only, and inside systems manage the DMZ through a jump host.
- Assume DMZ systems will be compromised: no shared credentials, nothing that does not need to be there, and alerts on unexpected traffic toward the inside.
- Access lists show the policy but are stateless; a firewall tracks sessions and suits the job better.

### Key terms

- **DMZ**: a segment for internet-facing systems, isolated from the internal network.
- **Screened subnet**: another name for a DMZ built with a firewall.
- **Jump host**: a hardened system used to administer others.
- **Reverse proxy**: a server that receives requests for others and forwards them.
- **Implicit deny**: the default drop at the end of an access list.


## Lesson 3: Microsegmentation

Zones separated by a firewall still leave one hole: machines inside the same zone trust each other completely. Three web servers and two database servers in one subnet can all reach each other on every port, so a single compromised web server may attack the databases and its own siblings. This lesson explains microsegmentation, which applies rules down to the individual workload, how the rules are enforced, and how to build them without breaking the applications that depend on traffic nobody wrote down.

### Traffic that the perimeter never sees

Network people describe traffic by direction. **North-south traffic** crosses the edge of the network, such as a customer reaching a web server. **East-west traffic** moves between systems inside it, such as a web server querying a database. A perimeter firewall watches the north-south path, but a web server and a database in the same subnet talk through a switch without it. Attackers know this, and lateral movement is mostly east-west traffic.

**Microsegmentation** closes that gap. Instead of one rule set at the zone boundary, each workload gets its own policy, so two servers in the same subnet can still be forbidden from talking. The goal is **default deny**: each workload accepts only the flows it needs, and everything else is dropped and logged.

### Writing rules for what a system is, not where it is

Subnet rules use addresses. In dynamic environments, with virtual machines that move between hosts and containers that start and stop, addresses change and such rules go stale. Microsegmentation therefore tries to express policy by role: "web servers may reach the database tier on TCP 5432", "the load balancer may reach web servers on TCP 443". Tags, labels or groups say what each system is, and the platform turns the policy into rules for whatever addresses currently hold those roles.

Our example has the web servers `10.10.40.11` to `10.10.40.13` and the databases `10.10.40.21` and `10.10.40.22`, all in one subnet. The policy is two sentences: each database accepts TCP 5432 only from the three web servers, and each web server accepts TCP 443 only from the load balancer. Everything else is denied. If the web server is taken over, it can try the database only on the one port the application uses, and cannot reach another web server or probe anything.

### Ways to enforce it

No single product defines microsegmentation. These are the common enforcement points:

| Method | Where the rule is enforced |
| --- | --- |
| Host firewall | On each server, for example Windows Defender Firewall, `nftables` or `iptables` on Linux |
| Distributed firewall | In the hypervisor, at each virtual machine's network port |
| Cloud security group | On each cloud workload's network interface |
| Kubernetes network policy | Between pods, enforced by the cluster's network plugin |
| Tag-based switch policy | In the network, using labels such as Cisco TrustSec security group tags |
| Private VLAN | On switch ports, at Layer 2 |

The simplest of these to understand is the host firewall, so here is one rule set for a database server using `nftables`, the packet filter in current Linux kernels:

```text
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    iif "lo" accept
    ip saddr 10.10.90.5 tcp dport 22 accept
    ip saddr { 10.10.40.11, 10.10.40.12, 10.10.40.13 } tcp dport 5432 accept
  }
}
```

Read it from the top. The `input` chain sees packets addressed to this server, and `policy drop` makes default deny the baseline: anything not accepted by a rule is discarded. The `ct state established,related accept` line lets replies to connections the server itself started come back in. The `iif "lo"` line permits loopback traffic, which programs on the same machine use to talk to each other. The `ip saddr 10.10.90.5 tcp dport 22` line admits SSH from the jump host in the management zone, and the last line admits PostgreSQL traffic on TCP 5432 from the three web servers only. Without the SSH rule you would lock yourself out, a classic mistake when a default-drop policy is applied over a remote session.

A **private VLAN** does the same job in a switch. Its ports have roles: an **isolated** port can talk only to the **promiscuous** port, usually the gateway, and a **community** port can also talk to ports in its own community. Cameras on isolated ports cannot reach each other, only their recorder through the gateway. The exact commands differ by platform.

### Observe before you enforce

Writing default-deny rules from memory breaks applications, because every environment has flows nobody documented: a backup agent, a monitoring probe, a nightly batch job. The safe method is to watch first. Collect flow records such as NetFlow, firewall logs, or the dependency map an agent-based tool builds, and list which systems talk to which, on which ports. Turn that list into a draft policy, apply it in a mode that logs what it would block, and review the log. Only when the log shows nothing legitimate being caught do you enforce.

Microsegmentation also costs effort. More rules mean more to test, document and update when systems change. Automation, tags and a short list of roles keep the burden manageable, and a good first target is the highest-value workloads, such as databases, rather than every machine at once.

### In practice

- You apply a default-drop host firewall to a database server over SSH and forget the SSH rule, so your session is cut. This is why you test new rules with a timed rollback, such as a scheduled job that flushes them after ten minutes, before you make them permanent.
- A cloud team puts the database in a private subnet and attaches a security group that accepts TCP 5432 only from the web tier's security group, so the rule survives when web servers are replaced and get new addresses.
- To confirm the policy, you try `nc -zv 10.10.40.21 5432` from a web server, which should succeed, and from a web server's neighbour or a laptop, which should fail or time out.

### Common mistakes

- Writing deny rules before mapping real traffic, then breaking an application nobody documented.
- Forgetting that the host firewall also needs rules for management, monitoring and backups.
- Using IP addresses in rules when workloads change addresses, so the rules go stale.
- Leaving the policy in log-only mode and never enforcing it.
- Assuming a cloud security group on one tier protects the others.

### Key ideas

- A perimeter firewall sees north-south traffic; attackers move east-west, between systems inside.
- Microsegmentation applies a default-deny policy to each workload, even within one subnet.
- Policy is best written by role or tag so it follows workloads when addresses change.
- It can be enforced by host firewalls, hypervisor firewalls, cloud security groups, Kubernetes policies, tag-based switch policy or private VLANs.
- Map the real flows first, test in log-only mode, then enforce.

### Key terms

- **Microsegmentation**: enforcing rules at the workload level instead of the subnet level.
- **East-west traffic**: traffic between systems inside the network.
- **North-south traffic**: traffic entering or leaving the network.
- **Security group tag**: a label that policy uses in place of an address.
- **Private VLAN**: a VLAN feature that restricts communication between ports in the same VLAN.


## Lesson 4: Zero trust principles

For decades the model was a castle: a strong wall around the network, and trust for anyone inside. Segmentation weakens that model, and zero trust abandons it. Remote work, cloud services and stolen passwords mean that "inside the network" no longer tells you whether a request is legitimate. This lesson explains the zero trust approach as NIST defines it in Special Publication 800-207, its working parts, how a real request is judged, and why it needs the network controls you have just studied.

### Why location stopped being a reason to trust

Under the old model, a user connected to the office network or the VPN and got an internal address, and from then on most internal systems answered them. That works only if everything inside is trustworthy. A phished laptop, a contractor's device or an attacker holding a stolen password all end up inside too, with the same access as an honest employee.

**Zero trust** is a way of designing security on the opposite assumption: no user, device or network location is trusted by default. NIST describes it as moving defences from static network perimeters to focus on users, assets and resources, and notes that a request is not trusted just because it comes from the internal network. Every request to every resource is checked.

### The principles in plain terms

Three ideas carry most of the weight.

**Verify explicitly.** A decision uses what is known about who is asking and from what. That means the user's identity, usually proven with multi-factor authentication, the state of the device, such as whether it is managed, patched and encrypted, the resource requested, and context like time and location. The decision is made for each request or session, not once at the door.

**Grant least privilege.** Access is limited to the resource and the task, often for a limited time. A contractor who needs a reporting application gets that application, not a network address from which they could try everything else.

**Assume breach.** Design as if an attacker is already inside. This is why zero trust depends on segmentation, encryption of traffic even inside the network, and detailed logging: if one thing fails, the others contain the damage and make it visible.

### The parts of a zero trust system

NIST's model separates deciding from enforcing. A **policy engine** decides whether to grant access to a resource, using the policy and signals such as identity, device health and threat information. A **policy administrator** carries out the decision, setting up or tearing down the connection. Together they form the policy decision point. A **policy enforcement point** sits in the path between the user and the resource, and allows, monitors and ends connections as instructed. The resource is hidden behind it, so a user who has not been approved cannot reach the resource at all.

In practice the enforcement point may be a gateway, a reverse proxy, a host agent or the network itself, and the policy engine often consults an identity provider and a device management service. These are the pieces vendors package.

### Zero trust network access

The common first step in an organisation is **zero trust network access (ZTNA)**, which replaces many uses of VPNs. A traditional VPN places the user on the internal network. ZTNA connects the user to one named application after checking identity and device, and the user never gets a network-level route to anything else.

Follow a contractor through it. They open the reporting application and are redirected to sign in. The identity provider checks the password and a second factor. The device check confirms the laptop is managed and its disk is encrypted. The policy engine finds that the contractor's role includes the reporting application, so the policy administrator tells the enforcement point to open a session to that one application. When the contractor tries a file server, the policy engine finds no entitlement, and the request is denied and logged. When the session ends or the device falls out of compliance, access ends too.

Notice what makes the denial real. The segmentation and microsegmentation from the earlier lessons mean the network itself drops traffic to the file server, so even a contractor who guesses its address reaches nothing. Zero trust decides who may do what, and segmentation makes the answer hold.

### How organisations adopt it

Zero trust is an approach, not a product. A vendor can sell a tool labelled zero trust, but the outcome comes from identity, device management, network controls and monitoring working together. Most organisations move one application or user group at a time, starting with identity, since strong sign-in underpins every decision. Legacy systems that cannot support modern authentication are isolated behind an enforcement point instead of being left open, and the stricter checks must stay usable, or people find ways round them.

Verification at connection time does not see what happens afterwards, so monitoring continues throughout the session. A user who passes every check can still be misusing access, and logs, alerts and the ability to cut a session are part of the design.

### In practice

- A manager asks whether to replace the VPN. You check which applications staff need, start with the web applications that can sit behind an access proxy, and keep the VPN for the few that cannot until they are covered.
- You write a policy sentence before configuring anything: "Members of Finance, on a managed and encrypted laptop, with MFA, may reach the ledger application on TCP 443." Each part of the sentence becomes a check.
- During an incident, a stolen password is used from an unmanaged device. Policy refuses the sign-in because the device check fails, and the log shows the attempt.

### Common mistakes

- Buying a product marked "zero trust" and assuming the job is done.
- Starting with the network instead of identity; weak identity makes zero trust meaningless.
- Making checks so strict that users work around them.
- Ignoring legacy systems that cannot support modern authentication, instead of isolating them.
- Forgetting to monitor, because verification at connection time does not catch what happens afterwards.

### Key ideas

- Zero trust gives no request trust because of where it comes from.
- Its principles are verify explicitly, grant least privilege and assume breach.
- A policy engine decides, a policy administrator sets up the connection, and a policy enforcement point allows or blocks it.
- ZTNA connects a verified user and device to one application instead of putting them on the network.
- It is adopted step by step, starting with identity, and relies on segmentation and monitoring.

### Key terms

- **Zero trust**: a design approach where no request is trusted by default.
- **Least privilege**: giving only the access needed for a task.
- **Assume breach**: planning on the basis that an attacker may already be inside.
- **Policy enforcement point**: the component that allows or blocks a connection.
- **ZTNA**: zero trust network access, per-application access based on identity and device state.


## Lesson 5: Plan a segmentation project

Knowing what segmentation is does not tell you how to introduce it into a network that is already running and that people depend on. A project that starts by writing firewall rules usually breaks something nobody remembered, and the team loses trust in the whole idea. This lesson gives you a staged method: find out what exists, learn how it talks, decide the zones, test without blocking, enforce in small steps, and keep the result true.

### Start by finding out what exists

You cannot protect what you have not listed. Begin with an **inventory**: each system, its owner, its purpose, the data it holds and how bad its compromise would be. The owner column matters more than it looks. A rule that allows traffic to a system is a decision about that system, so someone has to be able to approve it, and later to say whether it is still needed. A system without an owner is a risk of its own.

In our example company, the inventory shows staff laptops, a file server, an app server, a finance database, a public web server, a camera and door controller network, and the switches and firewalls. The owners are IT operations, the application team and the network team.

### Learn how the systems talk

Next, map the flows: who talks to whom, on which ports, how often. Sources are flow data from switches and routers, firewall logs, host connection tables and, above all, conversations with the people who own applications. Tools only show what happened in the weeks you watched. The owner tells you about the quarterly job.

The result is a list of real dependencies, not the ones in the diagram. Every environment has surprises, such as a backup job, a monitoring probe, a patching service, and DNS, which crosses every zone.

### Define zones and write the flow matrix

Zones follow risk and function. Typical ones are user devices, servers, databases, DMZ, management, guest, IoT and **operational technology (OT)**, the systems that control physical equipment such as door controllers and building systems. For each zone write down what it may reach, and for each permitted flow an owner and a purpose. The table of all of these is the **flow matrix**:

```text
Source zone     Destination        Port         Purpose           Owner
Staff laptops   File server        TCP 445      File shares       IT ops
Staff laptops   Web proxy          TCP 3128     Web access        IT ops
Web servers     Database servers   TCP 5432     Application data  App team
Admin jump host Management zone    TCP 22, 443  Administration    Network team
Everything else Everything else    Any          Deny and log      Security
```

The last line is the point: anything not on the list is denied. Start where value and risk are highest, typically management interfaces, domain controllers and sensitive data stores, then expand.

### Monitor before you block

The riskiest moment in the project is turning a rule on. To reduce the risk, first apply the matrix in **log-only mode**: a rule that records what it would block without blocking it, which many firewalls offer as a monitor or permit-and-log action. Leave it for a period long enough to cover regular jobs, such as two weeks.

Then read the log. Suppose it shows a backup job from `10.10.40.50` to the file server on TCP 10000, which nobody listed. You find its owner, confirm the job is legitimate, and add a specific rule with that owner recorded. If it were not legitimate, that is also a finding. You repeat until the log shows no unexplained traffic.

### Enforce in stages, with a way back

Switch on enforcement one zone at a time, in a quiet window, with the previous configuration saved and the rollback tested beforehand, as the change management module explained. A rollback is a return to the last working configuration. Announce the change to the application owners before it starts. Afterwards, watch the control point's drop logs and the help desk queue for the first hours, because a broken flow shows up there first as a spike of denied traffic or of calls about a slow or failing application. If a business-critical flow is cut, undo the change first and investigate afterwards. Moving everything in one weekend makes any failure impossible to trace to its cause, while one zone at a time tells you exactly which change did the damage.

### Test from the attacker's side

After enforcement, check two things. Needed traffic works, which application owners confirm. Blocked traffic is blocked, which you test directly. From a laptop in the staff zone, run a scan against the database zone, for example `nmap -Pn 10.10.50.0/24`. The `-Pn` option skips host discovery and scans the addresses even if they do not answer ping, which is what you want when a firewall may be dropping probes. If the zone is protected, the scan finds nothing open, and the log of the control point shows the dropped attempts. Only scan networks you are authorised to test.

### Keep it true

A segmentation project does not end at go-live. Systems are added and retired, and every exception someone requests changes the picture. Keep the flow matrix current as a document that is part of change management. Review rules regularly, remove those for retired systems, and check that temporary rules were removed on time. Rules with an owner can be questioned, and rules without one stay forever. Treat the review as ordinary maintenance with a date in the calendar, the way you treat patching, because a matrix that is only correct on the day it was written protects less every month. Each time a firewall or access list is changed, the same pull request or change ticket should update the matrix, so the document and the devices cannot drift apart.

### In practice

- You are asked to open TCP 3389 from the staff zone to the servers "for a vendor". You ask for the owner, the purpose and an end date, add the rule with all three, and note a reminder to remove it.
- Two weeks of log-only data shows 400 hits on a rule from the printer zone to the file server. You discover the scan-to-folder feature, add a narrow rule for the printers to TCP 445 on one share server, and enforce.
- The quarterly review finds a rule for a server decommissioned eight months ago. The matrix shows its owner, who confirms, and you delete it.

### Common mistakes

- Starting enforcement without flow data.
- Moving everything in one weekend.
- Leaving rules without an owner, so nobody dares remove old ones.
- Forgetting backups, monitoring, patching and DNS, which cross every zone.
- Never testing from the attacker's side.
- Treating the project as finished at go-live instead of keeping the matrix current.

### Key ideas

- Inventory first, with an owner for every system and every rule.
- Map the real flows from data and from people.
- Define zones by risk and function and write a flow matrix whose last line is deny and log.
- Run in log-only mode, fix the policy, then enforce one zone at a time with a tested rollback.
- Test from the attacker's side, and keep the matrix and rules current.

### Key terms

- **Flow matrix**: a table of the traffic allowed between zones.
- **Log-only mode**: applying a rule that records what it would block without blocking it.
- **Zone**: a segment or group of segments with the same policy.
- **Operational technology (OT)**: systems that control physical equipment, such as building controls.
- **Rollback**: returning to the previous working configuration.
