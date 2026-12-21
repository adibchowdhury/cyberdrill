# Project rebuild

The owner's goal: every module's project is real, hands-on work, like the Windows Administration projects in phases 1 to 3. The project sprint that ended on 20 December made a project for every module, but 338 of the 416 are question-style scenario labs: the learner reads a ticket and picks answers. That defeats the point of a project. This list is those 338 modules plus three simulator foundations. Until every item is merged, this file replaces the normal duties of every agent except the manager.

Started: Monday 21 December 2026. There is no deadline: the rebuild ends when the list is done, and the owner can pause it any time with the Agent HQ switch.

Item ids are `<path letter>-H<module number>` for a rebuilt project and `<path letter>-F1` for a foundation (W Windows, N Network, L Linux, C Cybersecurity, A Cloud). Items are dealt in module order.

## What counts as hands-on

A rebuilt project has the learner **do the work** the module teaches, in a tool that behaves like the real one, and the site checks the state their actions produced.

- **Configure, build, fix or investigate.** The learner types commands, clicks through consoles, cables devices, edits rules, searches logs, follows a process tree. Checks read the simulated state (a route exists, the VLAN is assigned, the alert was closed with the right verdict, the rule blocks the right traffic), never an answer key to a question.
- **Fit the tool to the material.** A networking module builds and configures a network. A security operations module searches a SIEM and triages alerts. A cloud module changes resources in the portal or shell. A hardening module changes settings on a host. Use the path's simulator; grow it where the module needs something new.
- **Planning and concept modules are done, not described.** Change management: run the change in the simulator with a snapshot, a test, a verification and a rollback. Compliance: run the audit, find the failing controls, fix them, show the evidence. Design: build the design (place and connect the devices, set the address plan, create the resources) and the checks test it. If a module truly has nothing to operate, build a work surface where the learner makes the real artifact by manipulating objects (a network diagram they draw and connect, a rule table they edit, an incident timeline they assemble from real log lines), and check the artifact.
- **No multiple-choice project.** At most three short questions may follow the hands-on work as a final check, inside the same project. A ticket that is mainly questions is not done.
- **Celebrate the finish:** when every task is done, the project's completion message or dialog shows the HackLynx lynx, `<Mascot mood="celebrate" />` from `components/brand/mascot.tsx`, as the Windows and Cloud tickets do.
- **Same honesty rules:** never fake a check, every task uses only what the module's lessons teach, no real systems, the "HackLynx simulation" label, keyboard and screen-reader access.

## How to work

1. Follow "One run at a time" in the conventions, then fix `CHANGES NEEDED` feedback and rebase your own open pull requests that conflict with `main`.
2. Take the **first item in your own section** below that is not done. An item is done when that module's entry is gone from `lib/sims/scenario/projects/<path>.ts` on `main`, or when any open or merged pull request has its id in the title (`gh pr list --state all --search "<id> in:title"`). Path foundations (`-F1`) come first for that path's simulator engineer.
3. If your own section is all done, or your path's foundation is not merged yet, help: take the first open item in Linux Administration, then Windows Administration, then any path whose foundation is merged, with the same check.
4. Do up to **three items a run**, each on its own branch `agent/<you>/sprint-<id>` from `main`, each its own pull request titled `[<you>] <id> <Path> module <N>: <project title> (hands-on)`. The ten-open-pull-request cap still applies.
5. Build it by the playbook in `docs/agents/path-simulators.md` (Windows: `.claude/agents/sim-engineer.md`), steps 3 to 9: read the module's whole lesson file, its brief and the existing scenario lab (its ticket, personas and evidence are a good starting story), then build the hands-on project in the path's simulator. **Remove that module's entry from the path's scenario lab file** in the same pull request, so the project page opens the simulator, and remove its scenario tests. Keep `project.status` `"available"`. Do not change the project's slug or title in the curriculum JSON.
6. **Agents who are not the path's simulator engineer** work in the same files as the owner of that path's simulator (Windows `sim-engineer`, Network `network-sim`, Linux `linux-sim`, Cybersecurity `cyber-sim`, Cloud `cloud-sim`). Follow that simulator's existing patterns, add to it rather than reshaping it, and keep any change to its shared engine small and in the same pull request as the project that needs it. Only Windows items change `lib/sim/` and `components/sim/`; other paths import from them but never change them. Conflicts in shared files (the scenario lab file, the simulator's command list, the tests) are expected: rebase and keep both sides.
7. Tests for every project: a learner completing it, the common mistakes the lessons warn about not passing the checks, and state surviving a reload. Before opening a pull request: `npm run lint`, `npm run test:sims`, `npm run test:sim`, `npm run test:diagrams` and `npm run build` must pass.
8. Status file and run log as the conventions describe. Being out of items is a normal state, not news.

The secretary still merges pull requests with risky files first; security still reviews a Supabase migration before it is applied. Otherwise no agent does other work during the rebuild, unless a request is about a live outage, a security hole or main's CI being red. The manager keeps merging (rebuild pull requests need only green CI and no conflicts) and reports progress in the daily report: projects rebuilt per path out of the totals here.

## Windows Administration

Agents: `sim-engineer`, `lesson-writer`, `secretary`. 66 projects to rebuild, in the Windows Server simulator (`lib/sim/`, `components/sim/`).

### `sim-engineer`

- **W-H21** Module 21: PowerShell Engineering. Project: Publish a JEA Endpoint for the Help Desk.
- **W-H39** Module 39: Microsoft Hyper-V. Project: Build a Hyper-V Host.
- **W-H42** Module 42: High Availability. Project: Make a Critical Service Highly Available.
- **W-H45** Module 45: Disaster Recovery. Project: Recover From a Failed Server.
- **W-H48** Module 48: Enterprise Patch Management. Project: Patch the Company Safely.
- **W-H51** Module 51: Account Security. Project: Secure Accounts After an Audit.
- **W-H54** Module 54: Disk Encryption. Project: Encrypt Company Laptops.
- **W-H57** Module 57: Windows Platform Security Lifecycle. Project: Enforce LDAP Signing Without an Outage.
- **W-H60** Module 60: Active Directory Security. Project: Reduce Domain Admin Exposure.
- **W-H63** Module 63: Privileged Access and the Enterprise Access Model. Project: Lock Down Domain Admins.
- **W-H66** Module 66: Incident Response. Project: Respond to a Compromised Server.
- **W-H69** Module 69: Azure Virtual Machines. Project: Move a Server to Azure.
- **W-H72** Module 72: Identity Security. Project: Roll Out MFA and Conditional Access.
- **W-H75** Module 75: Windows Autopilot. Project: Ship Laptops Straight to New Hires.
- **W-H78** Module 78: Azure Arc. Project: Manage On-Premises Servers From Azure.
- **W-H81** Module 81: Windows Event Logs. Project: Find the Cause in the Logs.
- **W-H84** Module 84: Enterprise Monitoring. Project: Set Up Monitoring and Alerts.
- **W-H87** Module 87: System Corruption & Crashes. Project: Stop the Blue Screens.
- **W-H90** Module 90: Group Policy Troubleshooting. Project: Fix Policies That Are Not Applying.
- **W-H93** Module 93: Enterprise Troubleshooting. Project: Resolve the Monday Morning Outage.
- **W-H96** Module 96: Change Management. Project: Plan a Risky Server Upgrade.
- **W-H99** Module 99: Infrastructure Automation. Project: Automate Server Builds.

### `lesson-writer`

- **W-H24** Module 24: Windows Server 2025 and Modern Server Features. Project: Upgrade the Domain to Windows Server 2025.
- **W-H40** Module 40: VMware Administration. Project: Take Over a VMware Environment.
- **W-H43** Module 43: Software-Defined Datacenter: S2D and Azure Local. Project: Recover From Lost Cluster Quorum.
- **W-H46** Module 46: Active Directory Forest Recovery. Project: Recover the Forest After Ransomware.
- **W-H49** Module 49: Endpoint Management. Project: Inventory and Update Every Endpoint.
- **W-H52** Module 52: Windows Firewall. Project: Lock Down Server Network Access.
- **W-H55** Module 55: Application Control. Project: Block Unapproved Software.
- **W-H58** Module 58: Vulnerability Management. Project: Run a Vulnerability Management Cycle.
- **W-H61** Module 61: Active Directory Attack Paths. Project: Find and Fix Roastable Service Accounts.
- **W-H64** Module 64: Endpoint Detection & Response. Project: Investigate a Malware Alert.
- **W-H67** Module 67: Compliance Management. Project: Prepare for a Compliance Assessment.
- **W-H70** Module 70: Microsoft Entra ID. Project: Set Up Cloud Identity.
- **W-H73** Module 73: Hybrid Identity Design and Authentication. Project: Move Off AD FS.
- **W-H76** Module 76: Microsoft 365 Administration. Project: Onboard a Team to Microsoft 365.
- **W-H79** Module 79: Cloud Backup & Recovery. Project: Protect Servers With Cloud Backup.
- **W-H82** Module 82: Performance Monitoring. Project: Diagnose a Slow Server.
- **W-H85** Module 85: Centralized Logging. Project: Centralize Logs From Every Server.
- **W-H88** Module 88: Network Troubleshooting. Project: Solve an Intermittent Network Problem.
- **W-H91** Module 91: Storage Troubleshooting. Project: Rescue a Failing Data Volume.
- **W-H94** Module 94: IT Service Management. Project: Work the Service Desk Queue.
- **W-H97** Module 97: Asset Management. Project: Build an Asset Inventory.
- **W-H100** Module 100: Enterprise Migrations. Project: Migrate a File Server.

### `secretary`

- **W-H38** Module 38: Virtualization Fundamentals. Project: Plan a Move to Virtual Servers.
- **W-H41** Module 41: Enterprise Storage. Project: Connect Servers to Shared Storage.
- **W-H44** Module 44: Backup & Recovery. Project: Restore a Deleted Folder and Fix Backups.
- **W-H47** Module 47: Database Administration. Project: Set Up a Database Server for an App.
- **W-H50** Module 50: Windows Authentication. Project: Trace an Authentication Failure.
- **W-H53** Module 53: Endpoint Protection. Project: Configure and Verify Endpoint Protection.
- **W-H56** Module 56: Security Hardening. Project: Harden a Server to a Baseline.
- **W-H59** Module 59: Security Auditing. Project: Find Out Who Changed It.
- **W-H62** Module 62: AD CS Security. Project: Close a Certificate Template Hole.
- **W-H65** Module 65: Identity Threat Detection. Project: Triage a Lateral Movement Alert.
- **W-H68** Module 68: Microsoft Azure Fundamentals. Project: Set Up an Azure Environment.
- **W-H71** Module 71: Hybrid Identity. Project: Connect On-Premises AD to the Cloud.
- **W-H74** Module 74: Microsoft Intune. Project: Manage Laptops With Intune.
- **W-H77** Module 77: Exchange Online. Project: Fix Email for a Department.
- **W-H80** Module 80: Modern Update Management. Project: Modernize Patching.
- **W-H83** Module 83: Sysinternals Suite. Project: Investigate a Misbehaving Program.
- **W-H86** Module 86: Boot & Startup Troubleshooting. Project: Fix a Server That Will Not Boot.
- **W-H89** Module 89: Active Directory Troubleshooting. Project: Fix Broken AD Replication.
- **W-H92** Module 92: Application Troubleshooting. Project: Fix a Line-of-Business App.
- **W-H95** Module 95: Leading Incidents and On-Call. Project: Run the Bridge for a Site-Wide Outage.
- **W-H98** Module 98: Technical Documentation. Project: Document an Environment for a Handover.
- **W-H101** Module 101: Infrastructure Design. Project: Design Infrastructure for a Growing Company.

## Network Engineering

Agents: `network-sim`, `site-health`, `accounts-ux`. 67 projects to rebuild, in the network simulator (`lib/sims/network/`).

### Foundation (`network-sim`, first)

- **N-F1** Network builder. Turn the network lab into a network the learner builds: a canvas where they add routers, switches, firewalls, servers and PCs from a device list, connect named ports with cables (straight-through, crossover, serial, fibre where the lessons teach them), open any device's CLI, and test with ping and traceroute that really follow the cabling and configuration they built (an unplugged cable, a wrong VLAN or a missing route breaks the path). Existing network projects must keep working: give them a fixed starting topology on the same canvas. Ship it with one rebuilt project, the first open N-H item, so it can be tested as something a learner uses.

Until N-F1 is merged, the other agents of this path help in Linux Administration, then Windows Administration (rule 3 below), and `network-sim` works only on N-F1.

### `network-sim`

- **N-H1** Module 1: How Networks Work. Project: Map How Data Moves in an Office.
- **N-H7** Module 7: IPv6 Addressing. Project: Plan IPv6 for a Branch Office.
- **N-H16** Module 16: VLANs. Project: Separate Departments with VLANs.
- **N-H19** Module 19: Spanning Tree Protocol. Project: Stop a Network Meltdown.
- **N-H22** Module 22: Routing Fundamentals. Project: Explain Why Traffic Takes the Wrong Path.
- **N-H25** Module 25: OSPF. Project: Bring Up OSPF Across Three Sites.
- **N-H28** Module 28: BGP Fundamentals. Project: Connect to Two Internet Providers.
- **N-H31** Module 31: VRFs and Path Isolation. Project: Acquired Company Overlaps Our 10.20.0.0/16.
- **N-H34** Module 34: IP Multicast. Project: Multicast Video Works on Floor 2 Only.
- **N-H37** Module 37: Wireless Security. Project: Secure the Company Wi-Fi.
- **N-H40** Module 40: Network Security Fundamentals. Project: Assess a Small Network's Weaknesses.
- **N-H43** Module 43: VPNs. Project: Connect a Branch with a Site-to-Site VPN.
- **N-H46** Module 46: Segmentation and Zero Trust. Project: Contain a Breach with Segmentation.
- **N-H49** Module 49: Secure Network Device Management. Project: Harden the Network Devices.
- **N-H52** Module 52: MPLS and Provider Networks. Project: Branch Circuit Is Up but Routes Never Arrive From the Provider.
- **N-H55** Module 55: Voice and Video Networks. Project: Prepare the Network for a New Phone System.
- **N-H58** Module 58: Network Virtualization. Project: Extend Networks Between Data Centers.
- **N-H61** Module 61: Cloud Networking. Project: Build a Cloud Network for a New App.
- **N-H64** Module 64: Network Monitoring. Project: Set Up Monitoring Before the Next Outage.
- **N-H67** Module 67: Troubleshooting Methodology. Project: Work a Network Outage Ticket.
- **N-H70** Module 70: Network Documentation. Project: Document an Inherited Network.
- **N-H73** Module 73: Infrastructure as Code and APIs. Project: Manage Switch Configs as Code.
- **N-H76** Module 76: The Senior Network Engineer. Project: Write the Design Review for the Core Refresh.

### `site-health`

- **N-H4** Module 4: Physical Layer and Cabling. Project: Wire a New Office Floor.
- **N-H8** Module 8: Essential Protocols and Ports. Project: Document What the Firewall Must Allow.
- **N-H17** Module 17: Trunking. Project: Connect Switches Across Floors.
- **N-H20** Module 20: Link Aggregation. Project: Double the Uplink Capacity.
- **N-H23** Module 23: Static Routing. Project: Connect a Small Branch with Static Routes.
- **N-H26** Module 26: Advanced OSPF. Project: Scale OSPF for a Larger Company.
- **N-H29** Module 29: Advanced BGP: Policy and Scale. Project: We Are Leaking Customer Routes to Our Transit Provider.
- **N-H32** Module 32: First Hop Redundancy. Project: Make the Default Gateway Survive a Failure.
- **N-H35** Module 35: Wireless Fundamentals. Project: Explain Poor Wi-Fi in a Conference Room.
- **N-H38** Module 38: Site Surveys and Planning. Project: Plan Wi-Fi for a Warehouse.
- **N-H41** Module 41: Access Control Lists. Project: Restrict Access to Finance Servers.
- **N-H44** Module 44: DMVPN and Overlay VPN Designs. Project: Spoke-to-Spoke Traffic Hairpins Through the Hub.
- **N-H47** Module 47: Network Security Architecture: SASE and Remote Access. Project: Move the Remote Workforce Off the Legacy VPN.
- **N-H50** Module 50: Network Attacks and Mitigation. Project: Respond to a Man-in-the-Middle Attack.
- **N-H53** Module 53: SD-WAN. Project: Move Branches to SD-WAN.
- **N-H56** Module 56: Data Center Networking. Project: Design a Small Data Center Network.
- **N-H59** Module 59: VXLAN EVPN Fabrics. Project: Hosts in Rack 4 Can't Reach Hosts in Rack 9 on the Same VLAN.
- **N-H62** Module 62: Hybrid Connectivity. Project: Connect the Office to the Cloud.
- **N-H65** Module 65: Network Observability and Streaming Telemetry. Project: Redesign the Alerts That Page the Night Shift.
- **N-H68** Module 68: Advanced Troubleshooting. Project: Solve an Intermittent Outage.
- **N-H71** Module 71: Network Change Management. Project: Plan a Core Switch Replacement.
- **N-H74** Module 74: Network Source of Truth and CI/CD. Project: Turn the Switch Audit Into a Pipeline.

### `accounts-ux`

- **N-H6** Module 6: Subnetting. Project: Subnet a Growing Company.
- **N-H13** Module 13: Application Protocols. Project: Diagnose a Website That Will Not Load.
- **N-H18** Module 18: Inter-VLAN Routing. Project: Let Departments Reach Shared Servers.
- **N-H21** Module 21: Switch Security. Project: Lock Down the Access Layer.
- **N-H24** Module 24: Dynamic Routing Concepts. Project: Choose a Routing Protocol.
- **N-H27** Module 27: EIGRP and IS-IS Awareness. Project: Take Over an Inherited EIGRP Network.
- **N-H30** Module 30: Route Control and Redistribution. Project: Merge Two Networks After an Acquisition.
- **N-H33** Module 33: IPv6 Routing. Project: Route IPv6 Between Sites.
- **N-H36** Module 36: WLAN Architecture. Project: Deploy Wi-Fi for a New Office.
- **N-H39** Module 39: Wireless Troubleshooting. Project: Fix Wi-Fi That Drops When Users Walk.
- **N-H42** Module 42: Firewalls. Project: Build a Firewall Policy from Scratch.
- **N-H45** Module 45: Network Access Control. Project: Keep Unknown Devices Off the Network.
- **N-H48** Module 48: Intrusion Detection and Prevention. Project: Tune a Noisy Intrusion Prevention System.
- **N-H51** Module 51: WAN Technologies. Project: Choose WAN Links for New Branches.
- **N-H54** Module 54: Quality of Service. Project: Fix Choppy Voice Calls.
- **N-H57** Module 57: Load Balancing. Project: Keep a Web App Up During Traffic Spikes.
- **N-H60** Module 60: Data Center Interconnect and Resiliency. Project: Prove the Network Survives the Loss of the Primary Data Center.
- **N-H63** Module 63: Cloud Networking at Scale. Project: Consolidate Fifteen Cloud Networks Behind a Transit Hub.
- **N-H66** Module 66: Packet Analysis. Project: Find the Cause of Slow Application Responses.
- **N-H69** Module 69: Incident Leadership and Major Outages. Project: Run the Bridge Call: Headquarters Is Down.
- **N-H72** Module 72: Network Automation with Python. Project: Automate a Configuration Audit.
- **N-H75** Module 75: Network Design and Capacity Planning. Project: Design the Network for a Growing Company.

## Linux Administration

Agents: `linux-sim`, `legal-counsel`. 60 projects to rebuild, in the Linux simulator (`lib/sims/linux/`).

### `linux-sim`

- **L-H1** Module 1: What Linux Is and Where It Runs. Project: Pick a Distribution for a Small Office Server.
- **L-H20** Module 20: Filesystems and Mounting. Project: Mount the New Data Disk Permanently.
- **L-H23** Module 23: Network Storage: iSCSI, Multipath and NFS Tuning. Project: NFS Clients Hang on ls.
- **L-H25** Module 25: Kernel Modules and Hardware. Project: Diagnose a Misbehaving Network Card.
- **L-H27** Module 27: Backups and Archives. Project: Set Up and Prove a Nightly Backup.
- **L-H29** Module 29: Network Configuration. Project: Give a Server a Static Address.
- **L-H31** Module 31: Remote Administration with SSH. Project: Enable Secure Remote Access.
- **L-H33** Module 33: Firewalls. Project: Open Only What the Web Server Needs.
- **L-H35** Module 35: DHCP and Time Synchronisation. Project: Fix Clock Drift Across Servers.
- **L-H37** Module 37: File Sharing with NFS and Samba. Project: Share a Folder With Mixed Clients.
- **L-H39** Module 39: Linux Security Fundamentals. Project: Harden a Fresh Server to a Baseline.
- **L-H41** Module 41: AppArmor. Project: Confine a Service With AppArmor.
- **L-H43** Module 43: Auditing and Intrusion Prevention. Project: Detect Changes to Sensitive Files.
- **L-H45** Module 45: Patching and Fleet Management at Scale. Project: Roll a Kernel Security Patch to 200 Servers.
- **L-H47** Module 47: Compliance and Hardening Benchmarks. Project: Scan a Server and Fix the Top Findings.
- **L-H49** Module 49: Conditionals and Loops. Project: Bulk Create Accounts From a List.
- **L-H51** Module 51: Regular Expressions, sed and awk. Project: Summarise Log Data for Management.
- **L-H53** Module 53: Git for Administrators. Project: Put Server Configuration Under Version Control.
- **L-H55** Module 55: Ansible Roles, Variables and Vault. Project: Build a Reusable Web Server Role.
- **L-H57** Module 57: Centralised Authentication. Project: Join Servers to the Company Directory.
- **L-H59** Module 59: Building Images and Compose. Project: Containerise a Two-Tier App.
- **L-H61** Module 61: Virtualisation with KVM. Project: Host Test VMs on a Linux Server.
- **L-H63** Module 63: Database Administration Basics. Project: Install and Back Up a Database.
- **L-H65** Module 65: High Availability Clusters with Pacemaker. Project: Build an HA Pair for the File Service.
- **L-H67** Module 67: Performance Monitoring. Project: Diagnose a Slow Linux Server.
- **L-H69** Module 69: Linux Performance Analysis: USE Method, perf and eBPF. Project: API p99 Latency Doubled Since the Patch.
- **L-H71** Module 71: Memory Management and the OOM Killer. Project: Java Service Killed Overnight.
- **L-H73** Module 73: Centralized Logging and Observability Stacks. Project: Build a Central Log and Alert Pipeline.
- **L-H75** Module 75: Backup, Disaster Recovery and High Availability. Project: Write and Test a Recovery Runbook.
- **L-H77** Module 77: Documentation, Change Management and Tickets. Project: Write a Change Request and Post-Incident Review.

### `legal-counsel`

- **L-H2** Module 2: Build a Linux Lab. Project: Stand Up a Training Lab VM.
- **L-H22** Module 22: Software RAID and Swap. Project: Recover From a Failed Disk in a Mirror.
- **L-H24** Module 24: The Boot Process and GRUB. Project: Recover a Server That Will Not Boot to Multi-User.
- **L-H26** Module 26: Kernel Crash and Boot Debugging. Project: Server Will Not Boot After Patching.
- **L-H28** Module 28: Storage Monitoring and Capacity. Project: Find What Filled the Disk.
- **L-H30** Module 30: Name Resolution and Hostnames. Project: Fix an Application That Cannot Resolve a Name.
- **L-H32** Module 32: SSH Keys and Hardening. Project: Move SSH to Key-Only Access.
- **L-H34** Module 34: Advanced Networking: Bonding, VLANs, Bridges and nftables. Project: Bond Two NICs for the Database Server.
- **L-H36** Module 36: Web Servers. Project: Host the Company Website.
- **L-H38** Module 38: Network Troubleshooting. Project: Find Why a Service Is Unreachable.
- **L-H40** Module 40: SELinux. Project: Fix a Web App Blocked by SELinux.
- **L-H42** Module 42: Authentication, PAM and Password Policy. Project: Enforce a Password and Lockout Policy.
- **L-H44** Module 44: Patch and Update Management. Project: Create a Patching Routine.
- **L-H46** Module 46: Encryption and Certificates. Project: Encrypt a Data Volume and Renew a Certificate.
- **L-H48** Module 48: Bash Scripting Basics. Project: Automate a Server Health Check.
- **L-H50** Module 50: Functions and Robust Scripts. Project: Make a Backup Script Safe to Run Unattended.
- **L-H52** Module 52: Python for Sysadmins. Project: Write a Disk Report Tool.
- **L-H54** Module 54: Ansible Basics. Project: Configure Three Servers With One Playbook.
- **L-H56** Module 56: Infrastructure as Code and Golden Images. Project: Build a Golden Image and Provision Hosts From It.
- **L-H58** Module 58: Containers with Podman and Docker. Project: Run an App in a Container.
- **L-H60** Module 60: Container Internals. Project: Debug a Container That Logs Nothing.
- **L-H62** Module 62: Linux in the Cloud. Project: Launch and Secure a Cloud Linux Instance.
- **L-H64** Module 64: Reverse Proxies and Load Balancing. Project: Balance Traffic Across Two Web Servers.
- **L-H66** Module 66: Introduction to Kubernetes for Linux Admins. Project: Deploy and Scale a Simple App.
- **L-H68** Module 68: Process Internals and Tracing. Project: Diagnose a Hung Binary Without the Source Code.
- **L-H70** Module 70: Performance Tuning and Resource Limits. Project: Limit a Noisy Service.
- **L-H72** Module 72: Monitoring and Alerting. Project: Set Up Basic Server Monitoring.
- **L-H74** Module 74: Troubleshooting Method and Recovery. Project: Recover a Server With a Lost Root Password.
- **L-H76** Module 76: SRE Practice: SLOs, Incident Response and Postmortems. Project: Sev-2 Outage Postmortem.
- **L-H78** Module 78: Capstone: Build and Operate a Production Server. Project: Deliver a Production-Ready Web Server.

## Cybersecurity

Agents: `cyber-sim`, `cyber-writer`, `security`. 74 projects to rebuild, in the cybersecurity simulator (`lib/sims/cyber/`).

### Foundation (`cyber-sim`, first)

- **C-F1** SOC workbench. Give the cybersecurity simulator the analyst's tools the later modules need, as one workbench with tabs: a SIEM with a search box and query language over realistic logs (Windows security events, Linux auth logs, firewall and proxy logs, DNS), an alert queue the learner triages and closes with a verdict, a packet capture viewer with filters and a follow-stream view, an endpoint view with a process tree and network connections, and a firewall rule table the learner edits. It reuses the Windows and Linux simulators where a host is needed. Ship it with one rebuilt project, the first open C-H item.

Until C-F1 is merged, the other agents of this path help in Linux Administration, then Windows Administration (rule 3 below), and `cyber-sim` works only on C-F1.

### `cyber-sim`

- **C-H7** Module 7: Security Frameworks and Policy. Project: Choose a Framework for a Small Firm.
- **C-H10** Module 10: Physical Security. Project: Review Office Physical Security.
- **C-H15** Module 15: EDR Operations and Response at Scale. Project: Fix EDR Coverage Gaps and Risky Exclusions.
- **C-H21** Module 21: Intrusion Detection and Prevention. Project: Place and Tune an IDS.
- **C-H24** Module 24: Secure Network Protocols and DNS Security. Project: Retire Insecure Protocols.
- **C-H27** Module 27: Network Security Monitoring with Zeek and Suricata. Project: Find the Beacon in the Zeek Logs.
- **C-H30** Module 30: Logging Fundamentals. Project: Fix Gaps in Our Logging.
- **C-H33** Module 33: Linux and Application Logs. Project: Investigate Repeated SSH Failures.
- **C-H36** Module 36: Writing Detections. Project: Write a Brute-Force Detection.
- **C-H39** Module 39: Cyber Threat Intelligence Analysis. Project: Write an Intelligence Brief on a New Campaign.
- **C-H42** Module 42: Alert Triage and the SOC Workflow. Project: Triage a Queue of Alerts.
- **C-H45** Module 45: Scripting for Security Analysts. Project: Summarise Failed Logins with a Script.
- **C-H48** Module 48: Vulnerability Scanning. Project: Run and Read a Scan Report.
- **C-H51** Module 51: Secure Software Development. Project: Add Security to Our Release Process.
- **C-H54** Module 54: Secrets, Dependencies and the Supply Chain. Project: Respond to a Leaked API Key.
- **C-H57** Module 57: Privileged Access Management. Project: Control Administrator Access.
- **C-H60** Module 60: Encryption and Key Management. Project: Plan Encryption for Customer Data.
- **C-H63** Module 63: Cloud Security Posture and Architecture. Project: Add Guardrails to a New Cloud Landing Zone.
- **C-H66** Module 66: The Incident Response Lifecycle. Project: Write the Incident Response Plan.
- **C-H69** Module 69: Digital Forensics Basics. Project: Preserve Evidence from a Laptop.
- **C-H72** Module 72: Malware Triage and Safe Analysis. Project: Triage a Suspicious Attachment.
- **C-H75** Module 75: Business Continuity and Disaster Recovery. Project: Write a Recovery Plan for One System.
- **C-H78** Module 78: Risk Assessment and Management. Project: Build a Risk Register.
- **C-H81** Module 81: Third-Party and Vendor Risk. Project: Assess a New Vendor.
- **C-H84** Module 84: Cybersecurity Careers and Certification. Project: Plan Your First Security Role.

### `cyber-writer`

- **C-H8** Module 8: Security Lab and Toolkit. Project: Build a Safe Practice Lab.
- **C-H13** Module 13: Malware and Ransomware Defence. Project: Brief the Team on Ransomware.
- **C-H16** Module 16: Secure Configuration Management. Project: Stop Configuration Drift.
- **C-H22** Module 22: Network Segmentation and Zero Trust. Project: Segment a Flat Network.
- **C-H25** Module 25: Wireless Security. Project: Secure the Office Wi-Fi.
- **C-H28** Module 28: Web Proxies and Denial-of-Service Defence. Project: Prepare for a Traffic Flood.
- **C-H31** Module 31: Windows Event Logs. Project: Investigate Failed Logons.
- **C-H34** Module 34: SIEM Fundamentals. Project: Onboard a Log Source to the SIEM.
- **C-H37** Module 37: Detection Engineering as Code. Project: Convert a Sigma Rule and Prove It Fires.
- **C-H40** Module 40: MITRE ATT&CK for Defenders. Project: Measure Our Detection Coverage.
- **C-H43** Module 43: Threat Hunting Basics. Project: Run a Small Threat Hunt.
- **C-H46** Module 46: Python for Security Automation. Project: Build an Alert Enrichment Script.
- **C-H49** Module 49: CVE, CVSS and Risk-Based Prioritisation. Project: Prioritise 200 Findings.
- **C-H52** Module 52: Web Application Defences. Project: Harden the Customer Portal.
- **C-H55** Module 55: Directory and Active Directory Security. Project: Reduce Active Directory Risk.
- **C-H58** Module 58: Active Directory Attack Paths and Tiering in Practice. Project: Break the Shortest Path to Domain Admin.
- **C-H61** Module 61: Cloud Security Fundamentals. Project: Secure a First Cloud Workload.
- **C-H64** Module 64: Container and Kubernetes Security. Project: Review a Container Deployment.
- **C-H67** Module 67: Containment, Eradication and Recovery. Project: Contain a Compromised Account.
- **C-H70** Module 70: Digital Forensics: Windows Artefacts. Project: Build a Timeline from Windows Artefacts.
- **C-H73** Module 73: Responding to Ransomware. Project: Run a Ransomware Response.
- **C-H76** Module 76: Forensic Timelines and Reporting. Project: Reconstruct an Incident Timeline.
- **C-H79** Module 79: Compliance and Regulations. Project: Prepare for a Compliance Audit.
- **C-H82** Module 82: Security Communication and Reporting. Project: Report Security to the Board.
- **C-H85** Module 85: Security Architecture and Zero Trust Design. Project: Review an Architecture Design.

### `security`

- **C-H9** Module 9: Social Engineering and Insider Threats. Project: Spot the Social Engineering Attempt.
- **C-H14** Module 14: Antivirus and Endpoint Detection and Response. Project: Triage an Endpoint Alert.
- **C-H17** Module 17: Mobile and Removable Device Security. Project: Write a BYOD and USB Policy.
- **C-H23** Module 23: VPNs and Remote Access. Project: Secure Remote Access for Staff.
- **C-H26** Module 26: Network Traffic Analysis. Project: Analyse a Suspicious Capture.
- **C-H29** Module 29: IoT, OT and Embedded Device Security. Project: Secure the Office IoT Devices.
- **C-H32** Module 32: Windows Attack Telemetry Deep Dive. Project: Trace the Process Tree from a Macro Alert.
- **C-H35** Module 35: Query Languages in Depth: KQL and SPL. Project: Answer Five Questions from the Logs.
- **C-H38** Module 38: Threat Intelligence. Project: Use a Threat Report.
- **C-H41** Module 41: Purple Teaming and Adversary Emulation. Project: Run a Purple Team Exercise on a Threat Group.
- **C-H44** Module 44: Security Automation and SOAR. Project: Design a Phishing Playbook.
- **C-H47** Module 47: Vulnerability Management Lifecycle. Project: Set Up a Patch Cycle.
- **C-H50** Module 50: Web Application Security for Defenders. Project: Review an App Against the OWASP Top 10.
- **C-H53** Module 53: Penetration Testing from the Defender's Side. Project: Commission and Use a Penetration Test.
- **C-H56** Module 56: Identity Threat Detection and Response for Entra ID and Hybrid. Project: Respond to a Suspicious Entra Sign-in.
- **C-H59** Module 59: Data Classification and Loss Prevention. Project: Classify the Company's Data.
- **C-H62** Module 62: Cloud Identity and Monitoring. Project: Lock Down Cloud Permissions.
- **C-H65** Module 65: Backup, Resilience and Recovery Security. Project: Make Backups Ransomware-Safe.
- **C-H68** Module 68: Cloud Incident Response and Forensics. Project: Respond to a Leaked Cloud Access Key.
- **C-H71** Module 71: Memory Forensics. Project: Find the Injected Process in a Memory Image.
- **C-H74** Module 74: Incident Command and Crisis Management. Project: Lead the Incident Bridge.
- **C-H77** Module 77: Tabletop Exercises and Lessons Learned. Project: Run a Tabletop Exercise.
- **C-H80** Module 80: Security Awareness and Culture. Project: Launch an Awareness Programme.
- **C-H83** Module 83: Security Program Leadership and Metrics. Project: Build a Three-Year Security Roadmap.

## Cloud Administration

Agents: `cloud-sim`, `cloud-writer`. 71 projects to rebuild, in the cloud simulator (`lib/sims/cloud/`).

### Foundation (`cloud-sim`, first)

- **A-F1** Cloud portal foundation. Grow the cloud portal and cloud shell so later modules can be done for real: resource groups and tags, virtual networks with subnets, peering and network security group rules, virtual machines, storage accounts with containers and access tiers, role assignments at each scope, policy, monitoring with metrics, alerts and activity log, and cost views, each changeable from both the portal and the shell with the same state behind them. Ship it with one rebuilt project, the first open A-H item.

Until A-F1 is merged, the other agents of this path help in Linux Administration, then Windows Administration (rule 3 below), and `cloud-sim` works only on A-F1.

### `cloud-sim`

- **A-H1** Module 1: What Is Cloud Computing. Project: Explain the Cloud to the Board.
- **A-H3** Module 3: Cloud Accounts, Tenants and Subscriptions. Project: Set Up the First Subscriptions.
- **A-H5** Module 5: Networking and Command-Line Essentials for the Cloud. Project: Connect to a New Server.
- **A-H9** Module 9: Identity and Access Fundamentals. Project: Explain the Access Model.
- **A-H11** Module 11: Azure RBAC: Roles and Scopes. Project: Fix Excess Permissions.
- **A-H13** Module 13: MFA and Conditional Access. Project: Require MFA for Administrators.
- **A-H15** Module 15: Privileged Access and Just-in-Time Access. Project: Replace Standing Admin Rights.
- **A-H17** Module 17: Identity Governance and Sign-In Monitoring. Project: Investigate a Suspicious Sign-In.
- **A-H19** Module 19: Deploying Windows Virtual Machines in Azure. Project: Deploy a Windows Server VM.
- **A-H21** Module 21: VM Disks, Snapshots and Custom Images. Project: Add Disk Space to a VM.
- **A-H23** Module 23: Autoscaling and Elasticity. Project: Handle the Sale-Day Traffic.
- **A-H25** Module 25: Azure Kubernetes Service Operations. Project: Fix Pods Stuck in CrashLoopBackOff.
- **A-H27** Module 27: App Services and Serverless. Project: Host the Intranet on App Service.
- **A-H29** Module 29: API Management and Integration. Project: Publish an Internal API to Partners Safely.
- **A-H31** Module 31: Network Security Groups and Cloud Firewalls. Project: Close the Open Management Ports.
- **A-H33** Module 33: Public IPs, DNS and Name Resolution. Project: Point the Domain at the New App.
- **A-H35** Module 35: Web Application Security at the Edge. Project: Tune the WAF Without Blocking Customers.
- **A-H37** Module 37: Private Endpoints and Securing PaaS Access. Project: Stop the Database Being Reachable from the Internet.
- **A-H39** Module 39: Enterprise Network Architecture. Project: Resolve Private Names From the Office.
- **A-H41** Module 41: File Shares and Block Storage. Project: Replace an Office File Share.
- **A-H43** Module 43: Data Lifecycle, Tiering and Redundancy. Project: Cut the Storage Bill.
- **A-H45** Module 45: Backup and Recovery in the Cloud. Project: Set Up VM Backup and Test a Restore.
- **A-H47** Module 47: Monitoring with Azure Monitor and CloudWatch. Project: Build a Health Dashboard.
- **A-H49** Module 49: Log Analytics and Querying. Project: Find Who Restarted the Server.
- **A-H51** Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation. Project: Rebuild an Environment from a Template.
- **A-H53** Module 53: Infrastructure as Code at Scale. Project: Recover From a Broken Terraform State.
- **A-H55** Module 55: Git and CI/CD for Cloud Administrators. Project: Deploy Infrastructure from a Pipeline.
- **A-H57** Module 57: Azure Policy and Governance. Project: Enforce Required Tags and Regions.
- **A-H59** Module 59: Patching and Update Management. Project: Patch the Servers Monthly.
- **A-H61** Module 61: Key Vault and Secrets Management. Project: Move Secrets out of Config Files.
- **A-H63** Module 63: Compliance, Auditing and Regulation. Project: Prepare Evidence for the Audit.
- **A-H65** Module 65: Cost Management and FinOps. Project: Explain the Cost Spike.
- **A-H69** Module 69: Designing Reliable and Well-Architected Solutions. Project: Review an Existing Architecture.
- **A-H72** Module 72: Hybrid Cloud and Azure Arc. Project: Manage On-Premises Servers from Azure.
- **A-H74** Module 74: Platform Engineering and Self-Service. Project: Build a Golden Path for New Services.
- **A-H76** Module 76: Capstone: Design and Defend an Architecture. Project: Design and Defend the Platform.

### `cloud-writer`

- **A-H2** Module 2: Shared Responsibility and Cloud Security Basics. Project: Map Who Secures What.
- **A-H4** Module 4: Regions, Availability Zones and Global Infrastructure. Project: Choose a Region for a New App.
- **A-H8** Module 8: Cloud Pricing and Billing Basics. Project: Estimate the Monthly Cost.
- **A-H10** Module 10: Microsoft Entra ID: Users, Groups and Tenants. Project: Onboard the New Starters.
- **A-H12** Module 12: AWS IAM: Users, Roles and Policies. Project: Lock Down the AWS Account.
- **A-H14** Module 14: Service Principals and Managed Identities. Project: Remove a Password from a Script.
- **A-H16** Module 16: Hybrid Identity and Directory Sync. Project: Fix a User Who Cannot Sign In to the Cloud.
- **A-H18** Module 18: Virtual Machine Fundamentals. Project: Choose a VM Size for a Workload.
- **A-H20** Module 20: Deploying Linux Virtual Machines. Project: Launch a Linux VM with SSH Keys.
- **A-H22** Module 22: High Availability: Zones, Availability Sets and Scale Sets. Project: Remove the Single Point of Failure.
- **A-H24** Module 24: Containers in the Cloud. Project: Run a Container Instead of a VM.
- **A-H26** Module 26: Kubernetes Workloads, Scaling and GitOps. Project: Upgrade the Cluster Without Downtime.
- **A-H28** Module 28: Messaging, Queues and Event-Driven Design. Project: Decouple the Order Processor.
- **A-H30** Module 30: Virtual Networks and Subnets. Project: Design the First Virtual Network.
- **A-H32** Module 32: Routing, Peering and Network Connectivity. Project: Connect Two Virtual Networks.
- **A-H34** Module 34: Load Balancers, Application Gateways and CDN. Project: Balance Traffic Across Two Web Servers.
- **A-H36** Module 36: VPN and Private Connectivity. Project: Connect the Office to the Cloud.
- **A-H38** Module 38: Cloud Network Troubleshooting. Project: Find Why the App Cannot Reach the Database.
- **A-H40** Module 40: Storage Accounts and Object Storage. Project: Set Up Storage for Company Documents.
- **A-H42** Module 42: Storage Security and Encryption. Project: Fix a Publicly Readable Bucket.
- **A-H44** Module 44: Managed Databases: Relational and NoSQL. Project: Move the Database to a Managed Service.
- **A-H46** Module 46: Disaster Recovery and Business Continuity. Project: Plan Recovery for the Order System.
- **A-H48** Module 48: Alerts and Action Groups. Project: Get Alerted Before the Disk Fills.
- **A-H50** Module 50: Application Observability and SLOs. Project: Set SLOs for the Checkout Service.
- **A-H52** Module 52: Terraform Fundamentals. Project: Deploy a Network with Terraform.
- **A-H54** Module 54: Scripting and Automation with the CLI and PowerShell. Project: Stop Dev VMs Every Evening.
- **A-H56** Module 56: Secure CI/CD Pipelines for Infrastructure. Project: Stop the Pipeline Leaking Deploy Rights.
- **A-H58** Module 58: Enterprise Landing Zones and Management Group Design. Project: Stand Up a Landing Zone for a New Team.
- **A-H60** Module 60: Cloud Security Posture Management. Project: Raise the Secure Score.
- **A-H62** Module 62: Data Protection and Encryption in the Cloud. Project: Protect Customer Data at Rest.
- **A-H64** Module 64: Governing AI Workloads in the Cloud. Project: Lock Down the Team's AI Endpoint.
- **A-H67** Module 67: Cloud Security Incident Response. Project: Respond to a Compromised VM.
- **A-H71** Module 71: Cloud Migration Strategies. Project: Plan the First Migration Wave.
- **A-H73** Module 73: Multi-Cloud and Vendor Strategy. Project: Translate an Azure Design to AWS.
- **A-H75** Module 75: Cloud Certification and Career Readiness. Project: Plan Your Cloud Career Path.

