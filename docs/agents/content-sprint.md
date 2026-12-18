# Content sprint

The owner's goal: every lesson and diagram in this list written and merged by **Sunday 20 December 2026, 11:59 PM Central**. Until then this file replaces the normal duties of every agent except the manager. Projects (simulations and scenario labs) are not part of the sprint: new modules keep `"status": "coming-soon"` and show their brief as a planned task.

Started: Thursday 17 December 2026, 8:13 PM Central.

The curricula were renumbered when the new modules were added (pull request "Content sprint"). Module numbers below are the new ones. Work only from the current `main`; a lesson file named with an old number is wrong.

Totals: 248 lesson items (722 lessons) and 105 diagrams.

## How to work

1. Follow "One run at a time" in the conventions, then fix `CHANGES NEEDED` feedback and rebase your own open pull requests that conflict with `main`.
2. Take the **first item in your own section** below that is not done. An item is done when its work is on `main`, or when any open or merged pull request has its id in the title (`gh pr list --state all --search "<id> in:title"`). Lesson items before diagram items. Skip a diagram whose lesson is not on `main` yet and come back to it later.
3. If your own section is all done, help: take the first open item in another section of the **same path**, then of any path, with the same check.
4. Do up to **three items a run**, each on its own branch `agent/<you>/sprint-<id>` from `main`, each its own pull request titled `[<you>] <id> <Path> module <N>: <what it adds>`. The ten-open-pull-request cap still applies.
5. Lessons: follow the playbook in `.claude/agents/lesson-writer.md` ("Writing a module", the lesson sections, accuracy rules). Cybersecurity lessons teach defence: attacks are explained so learners can detect and stop them, never as step-by-step instructions against systems they do not own (see `.claude/agents/cyber-writer.md`). Lesson numbers and titles must match the curriculum JSON exactly; never edit the curriculum JSON in a sprint pull request. When adding lessons to an existing file, append the new `## Lesson N:` sections after the last one and change nothing else. Mark anything you are not sure is current (dates, product names, retirement status) in the pull request description instead of guessing.
6. Diagrams: follow "Building a diagram" in `.claude/agents/lesson-writer.md` and `docs/agents/diagram-standard.md` exactly. Register the id in `components/visuals/registry.ts` and embed it in the lesson named. Registry conflicts are expected: rebase and keep every entry.
7. Before opening a pull request: `npm run lint`, `npm run test:diagrams` and `npm run build` must pass.
8. Status file and run log as the conventions describe. Being out of items is a normal state, not news.

Agents outside the curriculum team (security, site health, accounts and UX, legal counsel, the secretary and the simulator engineers) do no other work during the sprint: no audits, no simulator projects, no legal or account changes, unless a request marked urgent is about a live outage or a security hole on the site. The manager keeps merging (lesson and diagram pull requests need only green CI) and reports sprint progress in the daily report: items merged per path out of the totals here.

## Windows Administration

Agents: `lesson-writer`, `sim-engineer`, `accounts-ux`. 68 lesson items, 22 diagrams.

### `lesson-writer`

- **W-M12** Module 12: Local Users & Groups. Add lesson 6 to `12-local-users-and-groups.md`.
- **W-M24** Module 24: Windows Server 2025 and Modern Server Features. Write `24-windows-server-2025-and-modern-features.md` (lessons 1 to 5).
- **W-M27** Module 27: Advanced Active Directory. Add lesson 6 to `27-advanced-active-directory.md`.
- **W-M31** Module 31: File Server Administration. Add lesson 6 to `31-file-server-administration.md`.
- **W-M35** Module 35: Remote Desktop Services. Add lesson 6 to `35-remote-desktop-services.md`.
- **W-M42** Module 42: High Availability. Add lesson 6 to `42-high-availability.md`.
- **W-M46** Module 46: Active Directory Forest Recovery. Write `46-active-directory-forest-recovery.md` (lessons 1 to 5).
- **W-M50** Module 50: Windows Authentication. Add lesson 6 to `50-windows-authentication.md`.
- **W-M56** Module 56: Security Hardening. Add lesson 6 to `56-security-hardening.md`.
- **W-M59** Module 59: Security Auditing. Add lesson 6 to `59-security-auditing.md`.
- **W-M62** Module 62: AD CS Security. Write `62-ad-cs-security.md` (lessons 1 to 5).
- **W-M65** Module 65: Identity Threat Detection. Write `65-identity-threat-detection.md` (lessons 1 to 5).
- **W-M70** Module 70: Microsoft Entra ID. Write `70-microsoft-entra-id.md` (lessons 1 to 6).
- **W-M73** Module 73: Hybrid Identity Design and Authentication. Write `73-hybrid-identity-design-and-authentication.md` (lessons 1 to 5).
- **W-M76** Module 76: Microsoft 365 Administration. Write `76-microsoft-365-administration.md` (lessons 1 to 5).
- **W-M79** Module 79: Cloud Backup & Recovery. Write `79-cloud-backup-and-recovery.md` (lessons 1 to 5).
- **W-M82** Module 82: Performance Monitoring. Write `82-performance-monitoring.md` (lessons 1 to 5).
- **W-M85** Module 85: Centralized Logging. Write `85-centralized-logging.md` (lessons 1 to 5).
- **W-M88** Module 88: Network Troubleshooting. Write `88-advanced-network-troubleshooting.md` (lessons 1 to 5).
- **W-M91** Module 91: Storage Troubleshooting. Write `91-storage-troubleshooting.md` (lessons 1 to 5).
- **W-M94** Module 94: IT Service Management. Write `94-it-service-management.md` (lessons 1 to 5).
- **W-M97** Module 97: Asset Management. Write `97-asset-management.md` (lessons 1 to 5).
- **W-M100** Module 100: Enterprise Migrations. Write `100-enterprise-migrations.md` (lessons 1 to 6).
- **W-D02** Diagram for module 37, lesson 1: The same Kerberos exchange with a laptop clock drifting; timestamps on the tickets stop matching the DC and the ticket is rejected.
- **W-D05** Diagram for module 29, lesson 4: A client queries the _ldap._tcp.dc._msdcs SRV record, gets an answer and then contacts the nearest domain controller by site.
- **W-D08** Diagram for module 33, lesson 2, 4, 5: A server sends a CSR to an issuing CA under an offline root, the certificate returns, then a client checks the CRL or OCSP responder before trusting it.
- **W-D11** Diagram for module 39, lesson 6: Two hosts on a migration network; memory pages copy across in rounds, a final brief pause, then the VM runs on host 2 while users stay connected.
- **W-D14** Diagram for module 44, lesson 1, 5: Production server, backup server and an immutable offsite copy; ransomware encrypts production and the backup share but cannot touch the immutable copy, then data is restored.
- **W-D17** Diagram for module 61, lesson 1: An ordinary user requests service tickets for SPN accounts, the tickets leave the network to an offline cracking rig, and a gMSA's long random password stops it.
- **W-D20** Diagram for module 75, lesson 1, 4: A sealed laptop goes from the vendor to the user's home, connects to the internet, Intune pushes apps and policies, and the Enrollment Status Page progress bar fills.

### `sim-engineer`

- **W-M20** Module 20: PowerShell Automation. Add lesson 7 to `20-powershell-automation.md`.
- **W-M25** Module 25: Active Directory Fundamentals. Add lesson 7 to `25-active-directory-fundamentals.md`.
- **W-M28** Module 28: Group Policy Management. Add lesson 7 to `28-group-policy-management.md`.
- **W-M33** Module 33: Certificate Services. Add lesson 6 to `33-certificate-services.md`.
- **W-M36** Module 36: Windows Deployment. Add lesson 6 to `36-windows-deployment.md`.
- **W-M43** Module 43: Software-Defined Datacenter: S2D and Azure Local. Write `43-software-defined-datacenter-s2d-and-azure-local.md` (lessons 1 to 5).
- **W-M48** Module 48: Enterprise Patch Management. Add lesson 6 to `48-enterprise-patch-management.md`.
- **W-M51** Module 51: Account Security. Add lesson 6 to `51-account-security.md`.
- **W-M57** Module 57: Windows Platform Security Lifecycle. Write `57-windows-platform-security-lifecycle.md` (lessons 1 to 5).
- **W-M60** Module 60: Active Directory Security. Write `60-active-directory-security.md` (lessons 1 to 5).
- **W-M63** Module 63: Privileged Access and the Enterprise Access Model. Write `63-privileged-access-and-enterprise-access-model.md` (lessons 1 to 5).
- **W-M68** Module 68: Microsoft Azure Fundamentals. Write `68-microsoft-azure-fundamentals.md` (lessons 1 to 5).
- **W-M71** Module 71: Hybrid Identity. Write `71-hybrid-identity.md` (lessons 1 to 5).
- **W-M74** Module 74: Microsoft Intune. Write `74-microsoft-intune.md` (lessons 1 to 6).
- **W-M77** Module 77: Exchange Online. Write `77-exchange-online.md` (lessons 1 to 5).
- **W-M80** Module 80: Modern Update Management. Write `80-modern-update-management.md` (lessons 1 to 5).
- **W-M83** Module 83: Sysinternals Suite. Write `83-sysinternals-suite.md` (lessons 1 to 5).
- **W-M86** Module 86: Boot & Startup Troubleshooting. Write `86-boot-and-startup-troubleshooting.md` (lessons 1 to 5).
- **W-M89** Module 89: Active Directory Troubleshooting. Write `89-active-directory-troubleshooting.md` (lessons 1 to 5).
- **W-M92** Module 92: Application Troubleshooting. Write `92-application-troubleshooting.md` (lessons 1 to 5).
- **W-M95** Module 95: Leading Incidents and On-Call. Write `95-leading-incidents-and-on-call.md` (lessons 1 to 5).
- **W-M98** Module 98: Technical Documentation. Write `98-technical-documentation.md` (lessons 1 to 5).
- **W-M101** Module 101: Infrastructure Design. Write `101-infrastructure-design.md` (lessons 1 to 5).
- **W-D03** Diagram for module 28, lesson 3: A workstation boots and policy packets arrive from local, site, domain and OU layers stacked in order; an Enforced link punches through a Block Inheritance wall.
- **W-D06** Diagram for module 30, lesson 5: Two DHCP servers with a heartbeat link; one loses power and the partner keeps answering DORA broadcasts from the floor switch.
- **W-D09** Diagram for module 35, lesson 3, 4: A remote laptop sends HTTPS 443 to the RD Gateway in the DMZ, the broker picks a session host, and the session flows back.
- **W-D12** Diagram for module 42, lesson 1, 2: Two nodes plus a cloud witness; one node's heartbeat cable is cut, votes are counted, and the clustered role moves to the surviving node.
- **W-D15** Diagram for module 48, lesson 4: Microsoft Update feeds the WSUS server, which hands approved updates to pilot, broad and critical-server rings in waves.
- **W-D18** Diagram for module 71, lesson 2: On-prem DC, sync server and Entra ID tenant; objects flow up on a 30-minute cycle and the password hash travels in its own stream.
- **W-D21** Diagram for module 85, lesson 1: Many servers push events to a collector, which feeds a SIEM.

### `accounts-ux`

- **W-M21** Module 21: PowerShell Engineering. Write `21-powershell-engineering.md` (lessons 1 to 5).
- **W-M26** Module 26: Active Directory Administration. Add lesson 7 to `26-active-directory-administration.md`.
- **W-M29** Module 29: DNS Administration. Add lesson 7 to `29-dns-administration.md`.
- **W-M34** Module 34: IIS Administration. Add lesson 6 to `34-iis-administration.md`.
- **W-M39** Module 39: Microsoft Hyper-V. Add lessons 6, 7 to `39-microsoft-hyper-v.md`.
- **W-M44** Module 44: Backup & Recovery. Add lesson 7 to `44-backup-and-recovery.md`.
- **W-M49** Module 49: Endpoint Management. Add lesson 6 to `49-endpoint-management.md`.
- **W-M52** Module 52: Windows Firewall. Add lesson 6 to `52-windows-firewall.md`.
- **W-M58** Module 58: Vulnerability Management. Write `58-vulnerability-management.md` (lessons 1 to 5).
- **W-M61** Module 61: Active Directory Attack Paths. Write `61-active-directory-attack-paths.md` (lessons 1 to 5).
- **W-M64** Module 64: Endpoint Detection & Response. Write `64-endpoint-detection-and-response.md` (lessons 1 to 5).
- **W-M69** Module 69: Azure Virtual Machines. Write `69-azure-virtual-machines.md` (lessons 1 to 5).
- **W-M72** Module 72: Identity Security. Write `72-identity-security.md` (lessons 1 to 5).
- **W-M75** Module 75: Windows Autopilot. Write `75-windows-autopilot.md` (lessons 1 to 6).
- **W-M78** Module 78: Azure Arc. Write `78-azure-arc.md` (lessons 1 to 5).
- **W-M81** Module 81: Windows Event Logs. Write `81-windows-event-logs.md` (lessons 1 to 5).
- **W-M84** Module 84: Enterprise Monitoring. Write `84-enterprise-monitoring.md` (lessons 1 to 5).
- **W-M87** Module 87: System Corruption & Crashes. Write `87-system-corruption-and-crashes.md` (lessons 1 to 5).
- **W-M90** Module 90: Group Policy Troubleshooting. Write `90-group-policy-troubleshooting.md` (lessons 1 to 5).
- **W-M93** Module 93: Enterprise Troubleshooting. Write `93-enterprise-troubleshooting.md` (lessons 1 to 6).
- **W-M96** Module 96: Change Management. Write `96-change-management.md` (lessons 1 to 6).
- **W-M99** Module 99: Infrastructure Automation. Write `99-infrastructure-automation.md` (lessons 1 to 5).
- **W-D01** Diagram for module 50, lesson 1, 4: A laptop, a domain controller (KDC) and a file server on a switch; the AS-REQ/AS-REP packet travels, a TGT lands on the laptop, then a TGS-REQ and a service ticket goes to the file server.
- **W-D04** Diagram for module 27, lesson 2, 3: Two buildings joined by a WAN link with DCs in each; change packets flow every 15 seconds within a site and on the site-link schedule between sites, with the bridgehead DC highlighted.
- **W-D07** Diagram for module 31, lesson 2, 3: A user opens \\corp\files, the namespace server returns referrals, the client goes to the nearest target in its site, and DFS Replication syncs the targets.
- **W-D10** Diagram for module 36, lesson 1: A bare laptop broadcasts DHCP, gets boot server options, downloads the boot image over TFTP from WDS, then pulls the install image.
- **W-D13** Diagram for module 41, lesson 3: A server with two NICs and two switches connected to a SAN; one path fails and traffic continues on the other.
- **W-D16** Diagram for module 60, lesson 2: Tier 0 (DCs, PKI), Tier 1 (servers) and Tier 2 (workstations) zones; a Tier 0 admin's credentials stay on the PAW and a blocked arrow shows a Tier 0 logon to a workstation being denied.
- **W-D19** Diagram for module 72, lesson 2: A sign-in from a laptop passes through signals (user, device compliance, location, risk), then a grant, block or MFA gate before reaching an app.
- **W-D22** Diagram for module 86, lesson 1, 3: Firmware, Boot Manager, BCD, winload and the kernel in sequence, with a red break at a corrupted BCD and WinRE taking over.

## Network Engineering

Agents: `network-sim`, `site-health`, `secretary`. 45 lesson items, 25 diagrams.

### `network-sim`

- **N-M03** Module 3: Ethernet and Switching Basics. Add lesson 6 to `03-ethernet-and-switching-basics.md`.
- **N-M15** Module 15: Switch Configuration. Add lesson 6 to `15-switch-configuration.md`.
- **N-M21** Module 21: Switch Security. Add lesson 6 to `21-switch-security.md`.
- **N-M25** Module 25: OSPF. Add lesson 7 to `25-ospf.md`.
- **N-M29** Module 29: Advanced BGP: Policy and Scale. Write `29-advanced-bgp-policy-and-scale.md` (lessons 1 to 5).
- **N-M33** Module 33: IPv6 Routing. Add lesson 6 to `33-ipv6-routing.md`.
- **N-M39** Module 39: Wireless Troubleshooting. Add lesson 6 to `39-wireless-troubleshooting.md`.
- **N-M44** Module 44: DMVPN and Overlay VPN Designs. Write `44-dmvpn-and-overlay-vpn-designs.md` (lessons 1 to 5).
- **N-M49** Module 49: Secure Network Device Management. Add lesson 6 to `49-secure-network-device-management.md`.
- **N-M53** Module 53: SD-WAN. Add lesson 6 to `53-sd-wan.md`.
- **N-M59** Module 59: VXLAN EVPN Fabrics. Write `59-vxlan-evpn-fabrics.md` (lessons 1 to 5).
- **N-M63** Module 63: Cloud Networking at Scale. Write `63-cloud-networking-at-scale.md` (lessons 1 to 5).
- **N-M66** Module 66: Packet Analysis. Add lesson 6 to `66-packet-analysis.md`.
- **N-M71** Module 71: Network Change Management. Add lesson 6 to `71-network-change-management.md`.
- **N-M74** Module 74: Network Source of Truth and CI/CD. Write `74-network-source-of-truth-and-ci-cd.md` (lessons 1 to 5).
- **N-D01** Diagram for module 17, lesson 1: Frames from three departments enter a switch, get an 802.1Q tag on the trunk, and the tag is stripped at the far access port.
- **N-D04** Diagram for module 20, lesson 4: Flows with different source and destination pairs are spread across member links of a bundle, then one member fails.
- **N-D07** Diagram for module 22, lesson 3: A packet is checked against a routing table, with the matching rows lighting up and the most specific one winning.
- **N-D10** Diagram for module 28, lesson 5: Two ISPs and a company edge, with outbound traffic shifting on local preference and inbound traffic shifting on AS-path prepend.
- **N-D13** Diagram for module 39, lesson 2: A client walks between access points, RSSI bars fall, and a roam decision is made with or without 802.11r.
- **N-D16** Diagram for module 43, lesson 2, 3: IKE phase 1 and phase 2 messages are exchanged, then ESP-encapsulated packets cross the internet.
- **N-D19** Diagram for module 53, lesson 3: Voice moves from a lossy broadband tunnel to an LTE tunnel when the SLA probe fails.
- **N-D22** Diagram for module 61, lesson 2: A packet from a private subnet goes through a route table to a NAT gateway or to a VPN or Direct Connect-style link (also covers module 53).
- **N-D25** Diagram for module 68, lesson 4: A request goes through firewall A and the reply returns through firewall B, which drops it.

### `site-health`

- **N-M08** Module 8: Essential Protocols and Ports. Add lesson 6 to `08-essential-protocols-and-ports.md`.
- **N-M19** Module 19: Spanning Tree Protocol. Add lesson 6 to `19-spanning-tree-protocol.md`.
- **N-M22** Module 22: Routing Fundamentals. Add lesson 6 to `22-routing-fundamentals.md`.
- **N-M27** Module 27: EIGRP and IS-IS Awareness. Write `27-eigrp-and-is-is-awareness.md` (lessons 1 to 5).
- **N-M30** Module 30: Route Control and Redistribution. Add lesson 6 to `30-route-control-and-redistribution.md`.
- **N-M34** Module 34: IP Multicast. Write `34-ip-multicast.md` (lessons 1 to 5).
- **N-M42** Module 42: Firewalls. Add lessons 7, 8 to `42-firewalls.md`.
- **N-M45** Module 45: Network Access Control. Add lesson 6 to `45-network-access-control.md`.
- **N-M50** Module 50: Network Attacks and Mitigation. Add lesson 6 to `50-network-attacks-and-mitigation.md`.
- **N-M54** Module 54: Quality of Service. Add lesson 6 to `54-quality-of-service.md`.
- **N-M60** Module 60: Data Center Interconnect and Resiliency. Write `60-data-center-interconnect-and-resiliency.md` (lessons 1 to 5).
- **N-M64** Module 64: Network Monitoring. Add lesson 6 to `64-network-monitoring.md`.
- **N-M68** Module 68: Advanced Troubleshooting. Add lesson 6 to `68-advanced-troubleshooting.md`.
- **N-M72** Module 72: Network Automation with Python. Add lesson 6 to `72-network-automation-with-python.md`.
- **N-M75** Module 75: Network Design and Capacity Planning. Add lesson 6 to `75-network-design-and-capacity-planning.md`.
- **N-D02** Diagram for module 19, lesson 1: The learner removes spanning tree and watches frames multiply around a switch loop until the switch CPU meters max out.
- **N-D05** Diagram for module 18, lesson 2, 3: A packet from VLAN 10 travels to the router or Layer 3 switch and back down into VLAN 20, shown for router on a stick and for an SVI.
- **N-D08** Diagram for module 25, lesson 2, 6: Two routers exchange hellos, DBD and LSR/LSU packets while states advance from Down to Full, and stall at EXSTART on an MTU mismatch.
- **N-D11** Diagram for module 30, lesson 5: Routes leak between two routing protocols at two redistribution points and circle until tags or filters stop them.
- **N-D14** Diagram for module 39, lesson 4: Access points on the same channel take turns transmitting and lose airtime.
- **N-D17** Diagram for module 45, lesson 2: A supplicant, a switch and a RADIUS server exchange EAP messages, ending with the port authorized into a VLAN.
- **N-D20** Diagram for module 56, lesson 2: East-west traffic between two racks is spread over all spines, then a spine fails.
- **N-D23** Diagram for module 66, lesson 4: A timeline of TCP segments with a loss, duplicate ACKs and a retransmit.

### `secretary`

- **N-M12** Module 12: Time and Network Management Protocols. Add lesson 6 to `12-time-and-network-management-protocols.md`.
- **N-M20** Module 20: Link Aggregation. Add lesson 6 to `20-link-aggregation.md`.
- **N-M23** Module 23: Static Routing. Add lesson 6 to `23-static-routing.md`.
- **N-M28** Module 28: BGP Fundamentals. Add lessons 7, 8 to `28-bgp-fundamentals.md`.
- **N-M31** Module 31: VRFs and Path Isolation. Write `31-vrfs-and-path-isolation.md` (lessons 1 to 5).
- **N-M35** Module 35: Wireless Fundamentals. Add lesson 6 to `35-wireless-fundamentals.md`.
- **N-M43** Module 43: VPNs. Add lesson 6 to `43-vpns.md`.
- **N-M47** Module 47: Network Security Architecture: SASE and Remote Access. Write `47-network-security-architecture-sase-and-remote-access.md` (lessons 1 to 5).
- **N-M52** Module 52: MPLS and Provider Networks. Write `52-mpls-and-provider-networks.md` (lessons 1 to 5).
- **N-M57** Module 57: Load Balancing. Add lesson 6 to `57-load-balancing.md`.
- **N-M61** Module 61: Cloud Networking. Add lesson 6 to `61-cloud-networking.md`.
- **N-M65** Module 65: Network Observability and Streaming Telemetry. Write `65-network-observability-and-streaming-telemetry.md` (lessons 1 to 5).
- **N-M69** Module 69: Incident Leadership and Major Outages. Write `69-incident-leadership-and-major-outages.md` (lessons 1 to 5).
- **N-M73** Module 73: Infrastructure as Code and APIs. Add lesson 6 to `73-infrastructure-as-code-and-apis.md`.
- **N-M76** Module 76: The Senior Network Engineer. Write `76-the-senior-network-engineer.md` (lessons 1 to 5).
- **N-D03** Diagram for module 19, lesson 2, 3, 4: BPDUs flow from the root bridge, one link turns blocking, and the learner cuts a link and watches a blocked port go forwarding.
- **N-D06** Diagram for module 21, lesson 2, 3: A rogue DHCP server and an ARP spoofer on an access port have their packets dropped at the switch.
- **N-D09** Diagram for module 26, lesson 2, 3: Type 1 and 2 LSAs stay inside an area, the ABR generates type 3, and a stub area blocks type 5.
- **N-D12** Diagram for module 32, lesson 5: Hellos pass between two gateways, the active one dies, the virtual MAC moves, and the host keeps pinging.
- **N-D15** Diagram for module 42, lesson 1: An outbound SYN creates a session table entry, the return traffic is allowed, and unsolicited inbound traffic is dropped.
- **N-D18** Diagram for module 54, lesson 3: Voice, video and bulk packets enter an interface, voice is served by the priority queue and bulk traffic is dropped under congestion.
- **N-D21** Diagram for module 58, lesson 3: An inner Ethernet frame is wrapped in VXLAN, UDP and IP at a VTEP and carried across the underlay.
- **N-D24** Diagram for module 68, lesson 3: A large packet with DF set is dropped in a tunnel, the ICMP reply is filtered, and the session hangs.

## Linux Administration

Agents: `linux-sim`, `legal-counsel`. 39 lesson items, 17 diagrams.

### `linux-sim`

- **L-M11** Module 11: Special Permissions, umask and ACLs. Add lesson 6 to `11-special-permissions-umask-and-acls.md`.
- **L-M13** Module 13: Package Management. Add lesson 6 to `13-package-management.md`.
- **L-M15** Module 15: Services with systemd. Add lesson 6 to `15-services-with-systemd.md`.
- **L-M17** Module 17: Logging and Log Management. Add lesson 6 to `17-logging-and-log-management.md`.
- **L-M21** Module 21: Logical Volume Management. Add lesson 6 to `21-logical-volume-management.md`.
- **L-M23** Module 23: Network Storage: iSCSI, Multipath and NFS Tuning. Write `23-network-storage-iscsi-multipath-nfs.md` (lessons 1 to 5).
- **L-M26** Module 26: Kernel Crash and Boot Debugging. Write `26-kernel-crash-and-boot-debugging.md` (lessons 1 to 5).
- **L-M29** Module 29: Network Configuration. Add lesson 6 to `29-network-configuration.md`.
- **L-M34** Module 34: Advanced Networking: Bonding, VLANs, Bridges and nftables. Write `34-advanced-networking-bonding-vlans-bridges-nftables.md` (lessons 1 to 5).
- **L-M38** Module 38: Network Troubleshooting. Add lesson 6 to `38-linux-network-troubleshooting.md`.
- **L-M43** Module 43: Auditing and Intrusion Prevention. Add lesson 6 to `43-auditing-and-intrusion-prevention.md`.
- **L-M46** Module 46: Encryption and Certificates. Add lesson 6 to `46-encryption-and-certificates.md`.
- **L-M56** Module 56: Infrastructure as Code and Golden Images. Write `56-infrastructure-as-code-and-golden-images.md` (lessons 1 to 5).
- **L-M60** Module 60: Container Internals. Write `60-container-internals.md` (lessons 1 to 5).
- **L-M63** Module 63: Database Administration Basics. Add lesson 6 to `63-database-administration-basics.md`.
- **L-M66** Module 66: Introduction to Kubernetes for Linux Admins. Add lesson 6 to `66-introduction-to-kubernetes-for-linux-admins.md`.
- **L-M69** Module 69: Linux Performance Analysis: USE Method, perf and eBPF. Write `69-linux-performance-analysis-use-perf-ebpf.md` (lessons 1 to 5).
- **L-M72** Module 72: Monitoring and Alerting. Add lesson 6 to `72-monitoring-and-alerting.md`.
- **L-M75** Module 75: Backup, Disaster Recovery and High Availability. Add lesson 6 to `75-backup-disaster-recovery-and-high-availability.md`.
- **L-M78** Module 78: Capstone: Build and Operate a Production Server. Add lesson 6 to `78-capstone-build-and-operate-a-production-server.md`.
- **L-D02** Diagram for module 15, lesson 5: Units appear as lit service racks, ordering arrows animate in boot order and a failed requirement cascades red through its dependents.
- **L-D04** Diagram for module 21, lesson 1: Physical disks feed partitions, PVs pour into a VG pool, LVs are carved out and grow when a new disk is plugged in.
- **L-D06** Diagram for module 33, lesson 4: A packet enters a NIC and travels the prerouting, input, forward, output and postrouting hooks, being accepted, dropped or NATed.
- **L-D08** Diagram for module 31, lesson 1, 4: Key exchange packets travel between a laptop, a bastion and an internal server, and a port-forward tunnel carries traffic inside the connection.
- **L-D10** Diagram for module 71, lesson 1: A memory bar fills with cache then application pages, cache is reclaimed, then the OOM killer picks the largest process and it disappears.
- **L-D12** Diagram for module 75, lesson 4: A virtual IP floats from the master server to the backup when VRRP advertisements stop.
- **L-D14** Diagram for module 58, lesson 1: Process bubbles in namespaces share one kernel on a host while cgroup meters cap their CPU and memory.
- **L-D16** Diagram for module 72, lesson 2: Servers ship metrics and logs into central storage and an alert rule that rings an on-call phone.

### `legal-counsel`

- **L-M12** Module 12: sudo and Privilege Management. Add lesson 6 to `12-sudo-and-privilege-management.md`.
- **L-M14** Module 14: Processes and Job Control. Add lesson 6 to `14-processes-and-job-control.md`.
- **L-M16** Module 16: systemd in Depth. Write `16-systemd-in-depth.md` (lessons 1 to 5).
- **L-M20** Module 20: Filesystems and Mounting. Add lesson 6 to `20-filesystems-and-mounting.md`.
- **L-M22** Module 22: Software RAID and Swap. Add lesson 6 to `22-software-raid-and-swap.md`.
- **L-M24** Module 24: The Boot Process and GRUB. Add lesson 6 to `24-the-boot-process-and-grub.md`.
- **L-M28** Module 28: Storage Monitoring and Capacity. Add lesson 6 to `28-storage-monitoring-and-capacity.md`.
- **L-M33** Module 33: Firewalls. Add lesson 6 to `33-linux-firewalls.md`.
- **L-M36** Module 36: Web Servers. Add lesson 6 to `36-web-servers.md`.
- **L-M40** Module 40: SELinux. Add lesson 6 to `40-selinux.md`.
- **L-M45** Module 45: Patching and Fleet Management at Scale. Write `45-patching-and-fleet-management-at-scale.md` (lessons 1 to 5).
- **L-M52** Module 52: Python for Sysadmins. Add lesson 6 to `52-python-for-sysadmins.md`.
- **L-M58** Module 58: Containers with Podman and Docker. Add lesson 6 to `58-containers-with-podman-and-docker.md`.
- **L-M62** Module 62: Linux in the Cloud. Add lesson 6 to `62-linux-in-the-cloud.md`.
- **L-M65** Module 65: High Availability Clusters with Pacemaker. Write `65-high-availability-clusters-with-pacemaker.md` (lessons 1 to 5).
- **L-M68** Module 68: Process Internals and Tracing. Write `68-process-internals-and-tracing.md` (lessons 1 to 5).
- **L-M71** Module 71: Memory Management and the OOM Killer. Write `71-memory-management-and-the-oom-killer.md` (lessons 1 to 5).
- **L-M73** Module 73: Centralized Logging and Observability Stacks. Write `73-centralized-logging-and-observability-stacks.md` (lessons 1 to 5).
- **L-M76** Module 76: SRE Practice: SLOs, Incident Response and Postmortems. Write `76-sre-practice-slos-incident-response-postmortems.md` (lessons 1 to 5).
- **L-D01** Diagram for module 24, lesson 1: A power-on pulse relays from firmware to GRUB to kernel to initramfs to systemd, each stage lighting up a real server's board and disk, with a broken link showing where emergency mode stops it.
- **L-D03** Diagram for module 16, lesson 2: Service racks connected by After and Requires cables, showing ordering light up in sequence and a failed required unit taking its dependents down.
- **L-D05** Diagram for module 22, lesson 3: Two drives receive mirrored blocks, one fails and goes dark, a replacement slides in and blocks stream across to rebuild.
- **L-D07** Diagram for module 30, lesson 1: A DNS query leaves the app, passes nsswitch, /etc/hosts and systemd-resolved, then reaches recursive and authoritative servers and returns.
- **L-D09** Diagram for module 34, lesson 1: A server with two cables to two switches carries traffic on one; a cable is pulled and traffic moves to the other within the failover time.
- **L-D11** Diagram for module 64, lesson 4: Requests flow from clients through HAProxy to two web servers; one fails its health check and traffic shifts to the other.
- **L-D13** Diagram for module 65, lesson 1: Two nodes lose the heartbeat link and one fences the other through a power switch before taking over the shared disk.
- **L-D15** Diagram for module 17, lesson 5: Log lines flow from servers through a shipper into central storage and into an alert that pages an on-call phone.
- **L-D17** Diagram for module 27, lesson 1: Nightly data travels from a server to a local disk, an offsite site and an immutable copy, and a restore pulls it back.

## Cybersecurity

Agents: `cyber-writer`, `cyber-sim`, `security`. 49 lesson items, 22 diagrams.

### `cyber-writer`

- **C-M14** Module 14: Antivirus and Endpoint Detection and Response. Add lesson 6 to `14-antivirus-and-endpoint-detection-and-response.md`.
- **C-M19** Module 19: Endpoint Logging with Sysmon and auditd. Add lesson 6 to `19-endpoint-logging-with-sysmon-and-auditd.md`.
- **C-M27** Module 27: Network Security Monitoring with Zeek and Suricata. Write `27-network-security-monitoring-with-zeek-and-suricata.md` (lessons 1 to 5).
- **C-M34** Module 34: SIEM Fundamentals. Add lesson 6 to `34-siem-fundamentals.md`.
- **C-M37** Module 37: Detection Engineering as Code. Write `37-detection-engineering-as-code.md` (lessons 1 to 5).
- **C-M41** Module 41: Purple Teaming and Adversary Emulation. Write `41-purple-teaming-and-adversary-emulation.md` (lessons 1 to 5).
- **C-M44** Module 44: Security Automation and SOAR. Add lesson 6 to `44-security-automation-and-soar.md`.
- **C-M49** Module 49: CVE, CVSS and Risk-Based Prioritisation. Add lesson 6 to `49-cve-cvss-and-risk-based-prioritisation.md`.
- **C-M54** Module 54: Secrets, Dependencies and the Supply Chain. Add lesson 6 to `54-secrets-dependencies-and-the-supply-chain.md`.
- **C-M58** Module 58: Active Directory Attack Paths and Tiering in Practice. Write `58-active-directory-attack-paths-and-tiering.md` (lessons 1 to 5).
- **C-M63** Module 63: Cloud Security Posture and Architecture. Write `63-cloud-security-posture-and-architecture.md` (lessons 1 to 5).
- **C-M67** Module 67: Containment, Eradication and Recovery. Add lesson 6 to `67-containment-eradication-and-recovery.md`.
- **C-M70** Module 70: Digital Forensics: Windows Artefacts. Write `70-digital-forensics-windows-artefacts.md` (lessons 1 to 5).
- **C-M74** Module 74: Incident Command and Crisis Management. Write `74-incident-command-and-crisis-management.md` (lessons 1 to 5).
- **C-M78** Module 78: Risk Assessment and Management. Write `78-risk-assessment-and-management.md` (lessons 1 to 5).
- **C-M82** Module 82: Security Communication and Reporting. Write `82-security-communication-and-reporting.md` (lessons 1 to 6).
- **C-M85** Module 85: Security Architecture and Zero Trust Design. Write `85-security-architecture-and-zero-trust-design.md` (lessons 1 to 5).
- **C-D03** Diagram for module 36, lesson 2: One attacker host fires many attempts at one account while a second view sprays one attempt across many accounts, with per-user and per-source counters ticking.
- **C-D06** Diagram for module 19, lesson 3: Outlook spawns Word, which spawns PowerShell, which makes an outbound connection, with each node lighting up as its Sysmon event is written.
- **C-D09** Diagram for module 55, lesson 4: Tier 0, 1 and 2 server racks sit behind walls; an admin from a workstation tries to log on to a domain controller and is blocked while a PAW is allowed.
- **C-D12** Diagram for module 18, lesson 3: A sending server, DNS holding SPF, DKIM and DMARC records and the receiving gateway check each record as the message travels.
- **C-D15** Diagram for module 21, lesson 4: A span port or tap copies traffic to a Suricata sensor, compared with an inline IPS device dropping a packet.
- **C-D18** Diagram for module 73, lesson 4: Encryption spreads across file shares while the backup server's immutable copy stays locked, then the restore flows back.
- **C-D21** Diagram for module 47, lesson 3: A scanner sweeps a server rack, findings flow to a ticket queue, patches deploy and a rescan turns the nodes green.

### `cyber-sim`

- **C-M15** Module 15: EDR Operations and Response at Scale. Write `15-edr-operations-and-response-at-scale.md` (lessons 1 to 5).
- **C-M22** Module 22: Network Segmentation and Zero Trust. Add lesson 6 to `22-network-segmentation-and-zero-trust.md`.
- **C-M30** Module 30: Logging Fundamentals. Add lesson 6 to `30-logging-fundamentals.md`.
- **C-M35** Module 35: Query Languages in Depth: KQL and SPL. Write `35-query-languages-in-depth-kql-and-spl.md` (lessons 1 to 5).
- **C-M38** Module 38: Threat Intelligence. Add lesson 6 to `38-threat-intelligence.md`.
- **C-M42** Module 42: Alert Triage and the SOC Workflow. Add lessons 6, 7 to `42-alert-triage-and-the-soc-workflow.md`.
- **C-M46** Module 46: Python for Security Automation. Write `46-python-for-security-automation.md` (lessons 1 to 5).
- **C-M50** Module 50: Web Application Security for Defenders. Add lesson 6 to `50-web-application-security-for-defenders.md`.
- **C-M55** Module 55: Directory and Active Directory Security. Add lesson 6 to `55-directory-and-active-directory-security.md`.
- **C-M61** Module 61: Cloud Security Fundamentals. Add lesson 6 to `61-cloud-security-fundamentals.md`.
- **C-M64** Module 64: Container and Kubernetes Security. Write `64-container-and-kubernetes-security.md` (lessons 1 to 5).
- **C-M68** Module 68: Cloud Incident Response and Forensics. Write `68-cloud-incident-response-and-forensics.md` (lessons 1 to 5).
- **C-M71** Module 71: Memory Forensics. Write `71-memory-forensics.md` (lessons 1 to 5).
- **C-M76** Module 76: Forensic Timelines and Reporting. Write `76-forensic-timelines-and-reporting.md` (lessons 1 to 5).
- **C-M79** Module 79: Compliance and Regulations. Write `79-compliance-and-regulations.md` (lessons 1 to 6).
- **C-M83** Module 83: Security Program Leadership and Metrics. Write `83-security-program-leadership-and-metrics.md` (lessons 1 to 5).
- **C-D01** Diagram for module 30, lesson 2: Events leave a laptop, domain controller, firewall and cloud tenant as packets, pass through a collector, get parsed into fields and land in hot and cold SIEM storage tiers.
- **C-D04** Diagram for module 37, lesson 3: A Sigma rule moves from a laptop into Git, through CI test runners replaying sample logs, then deploys to the SIEM server.
- **C-D07** Diagram for module 14, lesson 3: Outlook spawns Word, which spawns PowerShell, which makes an outbound connection, with each node lighting up as its Sysmon event is written.
- **C-D10** Diagram for module 18, lesson 6: A user's browser, a proxy server and the real sign-in page pass credentials and the session cookie through the proxy, then a FIDO2 key refuses the wrong origin.
- **C-D13** Diagram for module 26, lesson 5: An infected host sends packets at regular intervals through the firewall, a NetFlow collector plots them on a timeline and the jitter pattern appears.
- **C-D16** Diagram for module 69, lesson 2: CPU cache and RAM fade first, then network state, then disk, with acquisition tools capturing each in order of volatility.
- **C-D19** Diagram for module 54, lesson 1: A leaked access key is used from an unknown IP against cloud APIs, audit events appear in the log and the key is revoked.
- **C-D22** Diagram for module 22, lesson 4: A laptop's posture check, the identity provider and a policy engine decide each request before the app proxy lets traffic through.

### `security`

- **C-M18** Module 18: Email and Phishing Defence. Add lessons 6, 7 to `18-email-and-phishing-defence.md`.
- **C-M26** Module 26: Network Traffic Analysis. Add lesson 6 to `26-network-traffic-analysis.md`.
- **C-M32** Module 32: Windows Attack Telemetry Deep Dive. Write `32-windows-attack-telemetry-deep-dive.md` (lessons 1 to 5).
- **C-M36** Module 36: Writing Detections. Add lesson 6 to `36-writing-detections.md`.
- **C-M39** Module 39: Cyber Threat Intelligence Analysis. Write `39-cyber-threat-intelligence-analysis.md` (lessons 1 to 5).
- **C-M43** Module 43: Threat Hunting Basics. Add lesson 6 to `43-threat-hunting-basics.md`.
- **C-M47** Module 47: Vulnerability Management Lifecycle. Add lesson 6 to `47-vulnerability-management-lifecycle.md`.
- **C-M51** Module 51: Secure Software Development. Add lesson 6 to `51-secure-software-development.md`.
- **C-M56** Module 56: Identity Threat Detection and Response for Entra ID and Hybrid. Write `56-identity-threat-detection-and-response.md` (lessons 1 to 5).
- **C-M62** Module 62: Cloud Identity and Monitoring. Write `62-cloud-identity-and-monitoring.md` (lessons 1 to 5).
- **C-M66** Module 66: The Incident Response Lifecycle. Add lesson 6 to `66-the-incident-response-lifecycle.md`.
- **C-M69** Module 69: Digital Forensics Basics. Add lesson 6 to `69-digital-forensics-basics.md`.
- **C-M72** Module 72: Malware Triage and Safe Analysis. Add lesson 6 to `72-malware-triage-and-safe-analysis.md`.
- **C-M77** Module 77: Tabletop Exercises and Lessons Learned. Write `77-tabletop-exercises-and-lessons-learned.md` (lessons 1 to 5).
- **C-M81** Module 81: Third-Party and Vendor Risk. Write `81-third-party-and-vendor-risk.md` (lessons 1 to 5).
- **C-M84** Module 84: Cybersecurity Careers and Certification. Write `84-cybersecurity-careers-and-certification.md` (lessons 1 to 5).
- **C-D02** Diagram for module 34, lesson 2: Events leave a laptop, domain controller, firewall and cloud tenant as packets, pass through a collector, get parsed into fields and land in hot and cold SIEM storage tiers.
- **C-D05** Diagram for module 14, lesson 2, 4: A sensor on an endpoint streams process events to the cloud console; an analyst clicks isolate and the switch port blocks all traffic except to the EDR cloud.
- **C-D08** Diagram for module 55, lesson 2: A client, the KDC on a domain controller and a file server exchange AS-REQ, TGT, TGS-REQ and service ticket packets, with the Kerberoasting request highlighted along with its 4769 event.
- **C-D11** Diagram for module 6, lesson 3: A user's browser, a proxy server and the real sign-in page pass credentials and the session cookie through the proxy, then a FIDO2 key refuses the wrong origin.
- **C-D14** Diagram for module 22, lesson 1, 5: A flat network where lateral movement spreads between hosts, then the same network with VLANs and firewall rules blocking east-west traffic.
- **C-D17** Diagram for module 65, lesson 2: Encryption spreads across file shares while the backup server's immutable copy stays locked, then the restore flows back.
- **C-D20** Diagram for module 62, lesson 4: A leaked access key is used from an unknown IP against cloud APIs, audit events appear in the log and the key is revoked.

## Cloud Administration

Agents: `cloud-writer`, `cloud-sim`. 47 lesson items, 19 diagrams.

### `cloud-writer`

- **A-M03** Module 3: Cloud Accounts, Tenants and Subscriptions. Add lesson 6 to `03-cloud-accounts-tenants-and-subscriptions.md`.
- **A-M07** Module 7: Resource Organization and Tagging. Add lesson 6 to `07-resource-groups-and-tagging.md`.
- **A-M13** Module 13: MFA and Conditional Access. Add lesson 6 to `13-multi-factor-authentication-and-conditional-access.md`.
- **A-M15** Module 15: Privileged Access and Just-in-Time Access. Add lessons 6, 7 to `15-privileged-access-and-just-in-time-access.md`.
- **A-M20** Module 20: Deploying Linux Virtual Machines. Add lesson 6 to `20-deploying-linux-virtual-machines.md`.
- **A-M25** Module 25: Azure Kubernetes Service Operations. Write `25-azure-kubernetes-service-operations.md` (lessons 1 to 5).
- **A-M27** Module 27: App Services and Serverless. Add lesson 6 to `27-app-services-and-serverless.md`.
- **A-M31** Module 31: Network Security Groups and Cloud Firewalls. Add lesson 6 to `31-network-security-groups-and-firewalls.md`.
- **A-M35** Module 35: Web Application Security at the Edge. Write `35-web-application-security-at-the-edge.md` (lessons 1 to 4).
- **A-M37** Module 37: Private Endpoints and Securing PaaS Access. Add lesson 6 to `37-private-endpoints-and-service-endpoints.md`.
- **A-M42** Module 42: Storage Security and Encryption. Add lesson 6 to `42-storage-security-and-encryption.md`.
- **A-M45** Module 45: Backup and Recovery in the Cloud. Add lesson 6 to `45-cloud-backup-and-restore-services.md`.
- **A-M48** Module 48: Alerts and Action Groups. Add lesson 6 to `48-alerts-and-action-groups.md`.
- **A-M50** Module 50: Application Observability and SLOs. Write `50-application-observability-and-slos.md` (lessons 1 to 5).
- **A-M52** Module 52: Terraform Fundamentals. Add lesson 6 to `52-terraform-fundamentals.md`.
- **A-M55** Module 55: Git and CI/CD for Cloud Administrators. Add lesson 6 to `55-devops-git-and-cicd-for-admins.md`.
- **A-M57** Module 57: Azure Policy and Governance. Add lessons 6, 7 to `57-azure-policy-and-governance.md`.
- **A-M59** Module 59: Patching and Update Management. Add lesson 6 to `59-patching-and-update-management.md`.
- **A-M64** Module 64: Governing AI Workloads in the Cloud. Write `64-governing-ai-workloads-in-the-cloud.md` (lessons 1 to 5).
- **A-M66** Module 66: Cost Optimization and Rightsizing. Add lessons 6, 7 to `66-cost-optimization-and-rightsizing.md`.
- **A-M68** Module 68: Incident Management, On-Call and Runbooks. Write `68-incident-management-on-call-and-runbooks.md` (lessons 1 to 5).
- **A-M70** Module 70: Resilience Engineering and Chaos Testing. Write `70-resilience-engineering-and-chaos-testing.md` (lessons 1 to 5).
- **A-M74** Module 74: Platform Engineering and Self-Service. Write `74-platform-engineering-and-self-service.md` (lessons 1 to 5).
- **A-M76** Module 76: Capstone: Design and Defend an Architecture. Write `76-capstone-design-and-defend-an-architecture.md` (lessons 1 to 5).
- **A-D02** Diagram for module 37, lesson 4: A VM asks DNS for a storage account name, follows the privatelink CNAME, and the private DNS zone answers with a 10.x address so traffic stays inside the VNet; breaking the zone link turns the answer into a public IP.
- **A-D04** Diagram for module 34, lesson 3: Requests spread across two web VMs behind a load balancer; one VM fails its health probe, turns red and stops receiving traffic.
- **A-D06** Diagram for module 36, lesson 2: The office router and the VPN gateway exchange routes over BGP while encrypted packets travel through the tunnel, and when one tunnel drops BGP reroutes traffic through the other.
- **A-D08** Diagram for module 28, lesson 5: An order service drops messages into a Service Bus queue, workers pull them, and a poison message retries and lands in the dead-letter queue.
- **A-D10** Diagram for module 15, lesson 2: A user's role sits eligible, they request activation, an approver approves, and the role shows active on a countdown for two hours before it expires.
- **A-D12** Diagram for module 40, lesson 3: One write replicates to three copies in a datacenter, across three zones, then to the paired region; a zone goes dark and reads continue.
- **A-D14** Diagram for module 45, lesson 4: A VM snapshot travels to a Recovery Services vault and is restored to a new VM, with the recovery point gap marked on a timeline.
- **A-D16** Diagram for module 49, lesson 1: VMs, Key Vault and the activity log send data through diagnostic settings and the monitoring agent into a Log Analytics workspace, then a query runs and an alert fires to an action group with phone and email icons.
- **A-D18** Diagram for module 25, lesson 1: Requests flow from an ingress controller to a service to pods across node pools; one node drains during an upgrade and its pods reschedule.

### `cloud-sim`

- **A-M06** Module 6: The Portal, the CLI and PowerShell. Add lesson 6 to `06-portal-cli-and-powershell.md`.
- **A-M11** Module 11: Azure RBAC: Roles and Scopes. Add lesson 6 to `11-azure-rbac-roles-and-scopes.md`.
- **A-M14** Module 14: Service Principals and Managed Identities. Add lesson 6 to `14-service-principals-and-managed-identities.md`.
- **A-M16** Module 16: Hybrid Identity and Directory Sync. Add lesson 6 to `16-hybrid-identity-and-directory-sync.md`.
- **A-M22** Module 22: High Availability: Zones, Availability Sets and Scale Sets. Add lesson 6 to `22-availability-sets-zones-and-scale-sets.md`.
- **A-M26** Module 26: Kubernetes Workloads, Scaling and GitOps. Write `26-kubernetes-workloads-scaling-and-gitops.md` (lessons 1 to 5).
- **A-M29** Module 29: API Management and Integration. Write `29-api-management-and-integration.md` (lessons 1 to 5).
- **A-M32** Module 32: Routing, Peering and Network Connectivity. Add lesson 6 to `32-routing-peering-and-vnet-connectivity.md`.
- **A-M36** Module 36: VPN and Private Connectivity. Add lesson 6 to `36-vpn-and-private-connectivity.md`.
- **A-M39** Module 39: Enterprise Network Architecture. Write `39-enterprise-network-architecture.md` (lessons 1 to 5).
- **A-M44** Module 44: Managed Databases: Relational and NoSQL. Add lesson 6 to `44-managed-databases.md`.
- **A-M47** Module 47: Monitoring with Azure Monitor and CloudWatch. Add lesson 6 to `47-monitoring-with-azure-monitor-and-cloudwatch.md`.
- **A-M49** Module 49: Log Analytics and Querying. Add lessons 6, 7 to `49-log-analytics-and-querying.md`.
- **A-M51** Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation. Add lesson 6 to `51-infrastructure-as-code-with-arm-and-bicep.md`.
- **A-M53** Module 53: Infrastructure as Code at Scale. Write `53-infrastructure-as-code-at-scale.md` (lessons 1 to 5).
- **A-M56** Module 56: Secure CI/CD Pipelines for Infrastructure. Write `56-secure-cicd-pipelines-for-infrastructure.md` (lessons 1 to 5).
- **A-M58** Module 58: Enterprise Landing Zones and Management Group Design. Write `58-enterprise-landing-zones-and-management-group-design.md` (lessons 1 to 5).
- **A-M60** Module 60: Cloud Security Posture Management. Add lesson 6 to `60-cloud-security-posture-management.md`.
- **A-M65** Module 65: Cost Management and FinOps. Add lesson 6 to `65-finops-and-cost-management.md`.
- **A-M67** Module 67: Cloud Security Incident Response. Add lessons 6, 7 to `67-cloud-incident-response.md`.
- **A-M69** Module 69: Designing Reliable and Well-Architected Solutions. Add lesson 6 to `69-well-architected-design.md`.
- **A-M71** Module 71: Cloud Migration Strategies. Add lesson 6 to `71-cloud-migration-strategies.md`.
- **A-M75** Module 75: Cloud Certification and Career Readiness. Write `75-cloud-certification-and-career-readiness.md` (lessons 1 to 6).
- **A-D01** Diagram for module 32, lesson 4: A packet leaves a VM in spoke A, a route table sends it to the Azure Firewall in the hub, the firewall allows it and it peers into spoke B, while a second packet is dropped at the firewall.
- **A-D03** Diagram for module 39, lesson 3: An on-premises DNS server sends a query across the VPN tunnel to the Private DNS Resolver inbound endpoint and the private IP comes back.
- **A-D05** Diagram for module 34, lesson 4: Good requests pass through an Application Gateway with WAF to the web servers while a SQL injection request is blocked at the WAF and logged.
- **A-D07** Diagram for module 23, lesson 2: A CPU gauge climbs, new VM instances spin up behind the load balancer, then scale in after the cool-down.
- **A-D09** Diagram for module 14, lesson 3: A VM asks the instance metadata endpoint for a token, Entra returns one, the VM calls Key Vault, and no secret appears anywhere.
- **A-D11** Diagram for module 16, lesson 2: User objects flow from on-premises domain controllers through Entra Connect to Entra ID on a sync cycle, with password hash sync shown as a separate stream.
- **A-D13** Diagram for module 43, lesson 2: Blobs age and slide from hot to cool to archive racks while a cost meter drops.
- **A-D15** Diagram for module 46, lesson 4: Replication streams to the secondary region; the primary goes down, the replica VMs start and Front Door shifts users to them.
- **A-D17** Diagram for module 55, lesson 4: A pull request triggers a plan, a reviewer approves, apply deploys resources into a subscription, and a drift arrow shows a portal change that the next plan flags.
- **A-D19** Diagram for module 58, lesson 2: A management group tree with policies flowing down to new subscriptions as they are vended.
