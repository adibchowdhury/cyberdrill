# Module 41: Segmentation and Zero Trust

Most breaches do not end where they start. An attacker lands on one laptop or one web server, then moves sideways to reach something valuable. Segmentation limits that movement by splitting the network into zones with controlled paths between them. Zero trust goes further: it stops treating "inside the network" as a reason to trust anything. This module covers why segmentation matters, DMZs, microsegmentation, zero trust principles and how to plan a segmentation project. Examples use Cisco IOS syntax and invented values. Addresses come from private ranges, and other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Why segmentation matters

A flat network is one big zone. Any device can try to reach any other device, so the first compromised machine gets a view of everything.

### Key ideas
- **Lateral movement is how small breaches grow.** After the first foothold, attackers scan for other hosts, reuse stolen credentials and try services such as file sharing and remote desktop. A flat network gives them a clear path.
- **A segment is a group of devices that share a purpose and a risk level.** Examples are staff laptops, servers, printers, cameras, guest Wi-Fi and management interfaces.
- **Traffic between segments passes through a control point.** That is a firewall or a Layer 3 device with access lists. Traffic inside a segment is not checked by that control point.
- **VLANs separate broadcast domains, not traffic by themselves.** Two VLANs with a router that forwards freely between them are still effectively one network. The security comes from the rules applied where the VLANs meet.
- **Segmentation shrinks the blast radius.** If the printer VLAN is compromised and its only permitted destination is the print server, the damage stops there.
- **It also helps with compliance and troubleshooting.** Standards that protect payment or health data expect sensitive systems to be isolated, and a smaller zone has fewer flows to understand.
- **Group by risk and function, not only by location.** A floor of an office is a poor segment if it mixes laptops, cameras and servers.

### In practice
A company has one network, `10.10.0.0/16`, for everything. A laptop is infected through a phishing email and scans the network. It finds the file server, the finance database and the door controllers, all reachable. After redesign, laptops are in `10.10.20.0/24`, servers in `10.10.40.0/24`, printers in `10.10.30.0/24` and cameras in `10.10.60.0/24`. A Layer 3 control point allows laptops to reach only the file server and web proxy. The same infection now sees a handful of permitted services instead of the whole company.

### Common mistakes
- Creating VLANs and routing between them with no rules, then calling it segmented.
- Making segments so small and so many that nobody can maintain the rules.
- Putting "any any" permit rules in "just until it works" and never removing them.
- Forgetting management interfaces, which should be in their own protected segment.
- Treating segmentation as a one-time project instead of something to keep current.

### Key terms
- **Segmentation**: dividing a network into zones with controlled traffic between them.
- **Lateral movement**: an attacker moving from one compromised system to others.
- **Blast radius**: how much a single compromise can reach.
- **Flat network**: a network with few or no internal boundaries.
- **Control point**: the device that enforces rules between segments.

## Lesson 2: DMZs

A demilitarized zone (DMZ) is a segment for systems that must be reachable from the internet, such as web servers, mail gateways and reverse proxies. It keeps them apart from the internal network, because they are the systems most likely to be attacked first.

### Key ideas
- **A DMZ sits between the internet and the inside.** Internet users may reach specific services in the DMZ. The DMZ may reach only specific services inside. The inside is not reachable from the internet directly.
- **One firewall with three interfaces is common.** The firewall has an outside, an inside and a DMZ interface, each with its own security level or zone and its own rules. Two firewalls in series, with the DMZ between them, is a more costly design that gives extra protection.
- **Rules differ by direction.** Typical policy: internet to DMZ only on the published ports (for example TCP 443); DMZ to inside only to named servers and ports (for example an application server on TCP 8443); inside to DMZ for administration through a jump host; inside to internet through a proxy; DMZ to inside everything else denied.
- **Treat the DMZ as if it will be compromised.** Do not give DMZ servers credentials that work on the inside, and do not join them to the internal Active Directory domain without a good reason.
- **Keep the DMZ minimal.** Only systems that must face the internet belong there. Databases and file servers do not.
- **Logging matters.** Traffic from the DMZ toward the inside should be rare and predictable, so unexpected attempts are worth an alert.
- **Cloud networks use the same idea.** A public subnet holds load balancers, and private subnets hold application and database servers, with security groups controlling what may connect.

### In practice
A DMZ VLAN 50 uses `172.16.50.0/24`. A web server is at `172.16.50.10`. An internal application server is at `10.10.40.20`. On a Layer 3 switch, an extended access list on the DMZ interface allows the web server to reach the application server on one port and blocks everything else toward private ranges:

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

Access lists are checked in order and an unmatched packet is dropped by an implicit deny, so the order matters. This list is stateless: it does not track connections. A firewall is the better control for this job because it tracks sessions, as Module 38 explained. Verify with `show ip access-lists DMZ-IN`, which shows match counters.

### Common mistakes
- Allowing the DMZ to reach the inside "because the app needs it" with broad rules instead of one server and one port.
- Putting a database in the DMZ.
- Joining DMZ servers to the internal domain and sharing admin passwords.
- Having no logging on denied traffic from the DMZ, so a compromise goes unseen.
- Placing the DMZ on the same VLAN as internal servers.

### Key terms
- **DMZ**: a segment for internet-facing systems, isolated from the internal network.
- **Screened subnet**: another name for a DMZ built with a firewall.
- **Jump host**: a hardened system used to administer others.
- **Reverse proxy**: a server that receives requests for others and forwards them.
- **Implicit deny**: the default drop at the end of an access list.

## Lesson 3: Microsegmentation

Traditional segmentation works at the level of subnets and VLANs. Microsegmentation applies rules down to the individual workload, so two servers in the same subnet can still be kept from talking to each other.

### Key ideas
- **East-west traffic is the target.** North-south traffic crosses the network edge. East-west traffic moves between systems inside it. Perimeter firewalls rarely see east-west traffic, and attackers use it.
- **Policy follows the workload, not the address.** Rules are written as "web servers may reach the app tier on TCP 8443" rather than a list of IP addresses, so they keep working when servers move or change address.
- **There are several ways to enforce it.** Host firewalls on each server (Windows Defender Firewall, `nftables` or `iptables`), distributed firewalls in a hypervisor, cloud security groups, Kubernetes network policies, and tag-based switch policy such as Cisco TrustSec security group tags.
- **Private VLANs are a switch-level option.** Isolated ports in a private VLAN can reach only the promiscuous port (the gateway), not each other.
- **Start by observing.** Map which systems talk to which, over which ports, before writing deny rules. Flow data such as NetFlow, firewall logs or an agent's map shows the real dependencies.
- **Default deny is the goal.** Each workload accepts only the flows it needs. Everything else is dropped and logged.
- **It costs effort.** More rules means more to test, document and keep correct. Automation and tags keep that manageable.

### In practice
Three web servers and two database servers share one subnet. Without microsegmentation, a compromised web server can try the other web servers and the database on every port. With host firewall policy, each database accepts TCP 5432 only from the three web servers, and each web server accepts TCP 443 only from the load balancer. On a Linux server using `nftables`, a rule that allows one source to one port might look like this:

```text
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    iif "lo" accept
    ip saddr 10.10.40.11 tcp dport 5432 accept
  }
}
```

The `policy drop` line makes default deny the baseline, and the established rule lets replies back. On a switch, a private VLAN does the same job at Layer 2 for ports such as isolated cameras, but the exact commands depend on the platform.

### Common mistakes
- Writing deny rules before mapping real traffic, then breaking an application nobody documented.
- Forgetting that the host firewall also needs rules for management, monitoring and backups.
- Using IP addresses in rules when workloads change addresses, so rules go stale.
- Leaving the policy in "log only" mode and never enforcing it.
- Assuming a cloud security group on one tier protects the others.

### Key terms
- **Microsegmentation**: enforcing rules at the workload level instead of the subnet level.
- **East-west traffic**: traffic between systems inside the network.
- **North-south traffic**: traffic entering or leaving the network.
- **Security group tag**: a label that policy uses in place of an address.
- **Private VLAN**: a VLAN feature that restricts communication between ports in the same VLAN.

## Lesson 4: Zero trust principles

Zero trust is a way of designing security around the idea that no user, device or network location is trusted by default. NIST describes it in Special Publication 800-207.

### Key ideas
- **Location is not trust.** Traditional design trusts anything inside the network. Zero trust treats the internal network as no safer than the internet and checks every request.
- **Verify explicitly.** Each request is judged on identity (user and device), device health, the resource asked for and context such as time and place. Multi-factor authentication is a common input.
- **Grant least privilege.** Access is limited to the resource and the task, often for a limited time, not to a whole network.
- **Assume breach.** Design as if an attacker is already inside. That is why segmentation, encryption inside the network and detailed logging are part of the approach.
- **There is a policy decision and a policy enforcement point.** NIST's model has a policy engine that decides and an enforcement point, such as a gateway or proxy, that allows or blocks the connection.
- **Zero trust is an approach, not a product.** Vendors sell tools labelled zero trust, but it is delivered by identity, device management, network controls and monitoring working together.
- **Zero trust network access (ZTNA) replaces many VPN uses.** Instead of placing a user on the internal network, it connects them to one named application after checking identity and device.
- **It is adopted step by step.** Most organisations move one application or user group at a time, not all at once.

### In practice
A contractor needs a reporting web application. Under the old model, they connect to the VPN and get an internal address, so they could try to reach any internal system. Under zero trust, they sign in with multi-factor authentication from a managed device. The access service checks that the device is compliant and that the contractor's role includes the reporting application. It then allows a connection only to that application, for that session. A request for a file server from the same contractor is denied and logged. Segmentation and microsegmentation from the earlier lessons are the controls that make "denied" real, because the network does not let the traffic through even if the contractor guesses the address.

### Common mistakes
- Buying a product marked "zero trust" and assuming the job is done.
- Starting with the network instead of identity. Weak identity makes zero trust meaningless.
- Making checks so strict that users work around them.
- Ignoring legacy systems that cannot support modern authentication, rather than isolating them.
- Forgetting to monitor. Verification at connection time does not catch what happens afterwards.

### Key terms
- **Zero trust**: a design approach where no request is trusted by default.
- **Least privilege**: giving only the access needed for a task.
- **Assume breach**: planning on the basis that an attacker may already be inside.
- **Policy enforcement point**: the component that allows or blocks a connection.
- **ZTNA**: zero trust network access, per-application access based on identity and device state.

## Lesson 5: Plan a segmentation project

A segmentation project that starts with firewall rules usually breaks something. A good one starts with knowing what exists and builds protection in stages.

### Key ideas
- **Inventory first.** List systems, owners, purposes, the data they hold and their risk. Without owners, nobody can approve a rule.
- **Map the flows.** Use flow data, firewall logs and conversations with application owners to find who talks to whom and on which ports.
- **Define zones by risk and function.** Typical zones are user devices, servers, databases, DMZ, management, guest, IoT and operational technology (OT). Write down what each zone may reach.
- **Start with the highest value.** Protect management interfaces, domain controllers and sensitive data stores first, then expand.
- **Monitor before blocking.** Apply rules in log-only or permit-and-log mode, review what would be blocked, fix the policy and then enforce.
- **Make changes reversible.** Schedule each change in a quiet window, keep the previous configuration and test the rollback, as the change management lessons explain.
- **Document and test.** Keep an up-to-date matrix of allowed flows. Test that blocked traffic is blocked, for example with `nmap` from a laptop in the staff zone against a server in the database zone, and that legitimate traffic works.
- **Review regularly.** Remove rules for retired systems, and check that temporary rules were removed.

### In practice
A flow matrix for the first phase might look like this, with each line owned by a named person:

```text
Source zone     Destination        Port         Purpose           Owner
Staff laptops   File server        TCP 445      File shares       IT ops
Staff laptops   Web proxy          TCP 3128     Web access        IT ops
Web servers     Database servers   TCP 5432     Application data  App team
Admin jump host Management zone    TCP 22, 443  Administration    Network team
Everything else Everything else    Any          Deny and log      Security
```

The team applies each rule in log-only mode for two weeks, finds that an unlisted backup job uses TCP 10000 to the file server, adds a rule with an owner, then switches to enforcement one zone at a time. Afterwards they test from a staff laptop that a scan of the database zone with `nmap -Pn 10.10.50.0/24` finds nothing open.

### Common mistakes
- Starting enforcement without flow data.
- Moving everything in one weekend.
- Having no owner for rules, so nobody dares remove old ones.
- Forgetting backups, monitoring, patching and DNS, which cross every zone.
- Never testing from the attacker's side.
- Treating the project as finished at go-live instead of keeping the matrix current.

### Key terms
- **Flow matrix**: a table of the traffic allowed between zones.
- **Log-only mode**: applying a rule that records what it would block without blocking it.
- **Zone**: a segment or group of segments with the same policy.
- **Operational technology (OT)**: systems that control physical equipment, such as building controls.
- **Rollback**: returning to the previous working configuration.
