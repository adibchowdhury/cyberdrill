# Project sprint

The owner's goal: a working project for every module in every path. Lessons and diagrams are done (see the content sprint, finished Saturday 19 December 2026), and 121 of 416 projects are live. This list is the other 295. Until every item is merged, this file replaces the normal duties of every agent except the manager.

Started: Saturday 19 December 2026, 3:45 PM Central. There is no deadline: the sprint ends when the list is done, and the owner can pause it any time with the Agent HQ switch.

Item ids are `<path letter>-P<module number>` (W Windows, N Network, L Linux, C Cybersecurity, A Cloud). None of these modules is a launch module, so the order below is simply by module number.

## How to work

1. Follow "One run at a time" in the conventions, then fix `CHANGES NEEDED` feedback and rebase your own open pull requests that conflict with `main`.
2. Take the **first item in your own section** below that is not done. An item is done when that module's `project.status` is `"available"` on `main`, or when any open or merged pull request has its id in the title (`gh pr list --state all --search "<id> in:title"`).
3. If your own section is all done, help: take the first open item in another section of the **same path**, then of any path, with the same check.
4. Do up to **three items a run**, each on its own branch `agent/<you>/sprint-<id>` from `main`, each its own pull request titled `[<you>] <id> <Path> module <N>: <project title>`. The ten-open-pull-request cap still applies.
5. Build it by the playbook in `docs/agents/path-simulators.md` (Windows: `.claude/agents/sim-engineer.md`), steps 3 to 9: read the module's lessons and brief, decide **simulation or scenario lab**, build the smallest honest version, test it, and set that module's `project.status` to `"available"` (change no other field in the curriculum JSON). Never fake a check. If the brief cannot be done honestly in the path's simulator, build a scenario lab and say why in the pull request.
6. **Agents who are not the path's simulator engineer** work in the same files as the owner of that path's simulator (Windows `sim-engineer`, Network `network-sim`, Linux `linux-sim`, Cybersecurity `cyber-sim`, Cloud `cloud-sim`). Follow that simulator's existing patterns, add to it rather than reshaping it, and keep any change to its shared engine small and in the same pull request as the project that needs it. Only Windows items change `lib/sim/` and `components/sim/`; other paths import from them but never change them. Conflicts in shared files (the scenario lab file for the path, the simulator's command list, the tests) are expected: rebase and keep both sides.
7. Before opening a pull request: `npm run lint`, `npm run test:sims`, `npm run test:sim`, `npm run test:diagrams` and `npm run build` must pass.
8. Status file and run log as the conventions describe. Being out of items is a normal state, not news.

The secretary still merges pull requests with risky files first; security still reviews a Supabase migration before it is applied. Otherwise no agent does other work during the sprint (no audits, legal or account changes), unless a request is about a live outage, a security hole or main's CI being red. The manager keeps merging (project pull requests need only green CI and no conflicts) and reports progress in the daily report: projects merged per path out of the totals here.

## Windows Administration

Agents: `sim-engineer`, `lesson-writer`, `secretary`. 66 projects (0 launch).

### `sim-engineer`

- **W-P21** Module 21: PowerShell Engineering. Project: Publish a JEA Endpoint for the Help Desk.
- **W-P39** Module 39: Microsoft Hyper-V. Project: Build a Hyper-V Host.
- **W-P42** Module 42: High Availability. Project: Make a Critical Service Highly Available.
- **W-P45** Module 45: Disaster Recovery. Project: Recover From a Failed Server.
- **W-P48** Module 48: Enterprise Patch Management. Project: Patch the Company Safely.
- **W-P51** Module 51: Account Security. Project: Secure Accounts After an Audit.
- **W-P54** Module 54: Disk Encryption. Project: Encrypt Company Laptops.
- **W-P57** Module 57: Windows Platform Security Lifecycle. Project: Enforce LDAP Signing Without an Outage.
- **W-P60** Module 60: Active Directory Security. Project: Reduce Domain Admin Exposure.
- **W-P63** Module 63: Privileged Access and the Enterprise Access Model. Project: Lock Down Domain Admins.
- **W-P66** Module 66: Incident Response. Project: Respond to a Compromised Server.
- **W-P69** Module 69: Azure Virtual Machines. Project: Move a Server to Azure.
- **W-P72** Module 72: Identity Security. Project: Roll Out MFA and Conditional Access.
- **W-P75** Module 75: Windows Autopilot. Project: Ship Laptops Straight to New Hires.
- **W-P78** Module 78: Azure Arc. Project: Manage On-Premises Servers From Azure.
- **W-P81** Module 81: Windows Event Logs. Project: Find the Cause in the Logs.
- **W-P84** Module 84: Enterprise Monitoring. Project: Set Up Monitoring and Alerts.
- **W-P87** Module 87: System Corruption & Crashes. Project: Stop the Blue Screens.
- **W-P90** Module 90: Group Policy Troubleshooting. Project: Fix Policies That Are Not Applying.
- **W-P93** Module 93: Enterprise Troubleshooting. Project: Resolve the Monday Morning Outage.
- **W-P96** Module 96: Change Management. Project: Plan a Risky Server Upgrade.
- **W-P99** Module 99: Infrastructure Automation. Project: Automate Server Builds.

### `lesson-writer`

- **W-P24** Module 24: Windows Server 2025 and Modern Server Features. Project: Upgrade the Domain to Windows Server 2025.
- **W-P40** Module 40: VMware Administration. Project: Take Over a VMware Environment.
- **W-P43** Module 43: Software-Defined Datacenter: S2D and Azure Local. Project: Recover From Lost Cluster Quorum.
- **W-P46** Module 46: Active Directory Forest Recovery. Project: Recover the Forest After Ransomware.
- **W-P49** Module 49: Endpoint Management. Project: Inventory and Update Every Endpoint.
- **W-P52** Module 52: Windows Firewall. Project: Lock Down Server Network Access.
- **W-P55** Module 55: Application Control. Project: Block Unapproved Software.
- **W-P58** Module 58: Vulnerability Management. Project: Run a Vulnerability Management Cycle.
- **W-P61** Module 61: Active Directory Attack Paths. Project: Find and Fix Roastable Service Accounts.
- **W-P64** Module 64: Endpoint Detection & Response. Project: Investigate a Malware Alert.
- **W-P67** Module 67: Compliance Management. Project: Prepare for a Compliance Assessment.
- **W-P70** Module 70: Microsoft Entra ID. Project: Set Up Cloud Identity.
- **W-P73** Module 73: Hybrid Identity Design and Authentication. Project: Move Off AD FS.
- **W-P76** Module 76: Microsoft 365 Administration. Project: Onboard a Team to Microsoft 365.
- **W-P79** Module 79: Cloud Backup & Recovery. Project: Protect Servers With Cloud Backup.
- **W-P82** Module 82: Performance Monitoring. Project: Diagnose a Slow Server.
- **W-P85** Module 85: Centralized Logging. Project: Centralize Logs From Every Server.
- **W-P88** Module 88: Network Troubleshooting. Project: Solve an Intermittent Network Problem.
- **W-P91** Module 91: Storage Troubleshooting. Project: Rescue a Failing Data Volume.
- **W-P94** Module 94: IT Service Management. Project: Work the Service Desk Queue.
- **W-P97** Module 97: Asset Management. Project: Build an Asset Inventory.
- **W-P100** Module 100: Enterprise Migrations. Project: Migrate a File Server.

### `secretary`

- **W-P38** Module 38: Virtualization Fundamentals. Project: Plan a Move to Virtual Servers.
- **W-P41** Module 41: Enterprise Storage. Project: Connect Servers to Shared Storage.
- **W-P44** Module 44: Backup & Recovery. Project: Restore a Deleted Folder and Fix Backups.
- **W-P47** Module 47: Database Administration. Project: Set Up a Database Server for an App.
- **W-P50** Module 50: Windows Authentication. Project: Trace an Authentication Failure.
- **W-P53** Module 53: Endpoint Protection. Project: Configure and Verify Endpoint Protection.
- **W-P56** Module 56: Security Hardening. Project: Harden a Server to a Baseline.
- **W-P59** Module 59: Security Auditing. Project: Find Out Who Changed It.
- **W-P62** Module 62: AD CS Security. Project: Close a Certificate Template Hole.
- **W-P65** Module 65: Identity Threat Detection. Project: Triage a Lateral Movement Alert.
- **W-P68** Module 68: Microsoft Azure Fundamentals. Project: Set Up an Azure Environment.
- **W-P71** Module 71: Hybrid Identity. Project: Connect On-Premises AD to the Cloud.
- **W-P74** Module 74: Microsoft Intune. Project: Manage Laptops With Intune.
- **W-P77** Module 77: Exchange Online. Project: Fix Email for a Department.
- **W-P80** Module 80: Modern Update Management. Project: Modernize Patching.
- **W-P83** Module 83: Sysinternals Suite. Project: Investigate a Misbehaving Program.
- **W-P86** Module 86: Boot & Startup Troubleshooting. Project: Fix a Server That Will Not Boot.
- **W-P89** Module 89: Active Directory Troubleshooting. Project: Fix Broken AD Replication.
- **W-P92** Module 92: Application Troubleshooting. Project: Fix a Line-of-Business App.
- **W-P95** Module 95: Leading Incidents and On-Call. Project: Run the Bridge for a Site-Wide Outage.
- **W-P98** Module 98: Technical Documentation. Project: Document an Environment for a Handover.
- **W-P101** Module 101: Infrastructure Design. Project: Design Infrastructure for a Growing Company.

## Network Engineering

Agents: `network-sim`, `site-health`, `accounts-ux`. 61 projects (0 launch).

### `network-sim`

- **N-P16** Module 16: VLANs. Project: Separate Departments with VLANs.
- **N-P19** Module 19: Spanning Tree Protocol. Project: Stop a Network Meltdown.
- **N-P22** Module 22: Routing Fundamentals. Project: Explain Why Traffic Takes the Wrong Path.
- **N-P25** Module 25: OSPF. Project: Bring Up OSPF Across Three Sites.
- **N-P28** Module 28: BGP Fundamentals. Project: Connect to Two Internet Providers.
- **N-P31** Module 31: VRFs and Path Isolation. Project: Acquired Company Overlaps Our 10.20.0.0/16.
- **N-P34** Module 34: IP Multicast. Project: Multicast Video Works on Floor 2 Only.
- **N-P37** Module 37: Wireless Security. Project: Secure the Company Wi-Fi.
- **N-P40** Module 40: Network Security Fundamentals. Project: Assess a Small Network's Weaknesses.
- **N-P43** Module 43: VPNs. Project: Connect a Branch with a Site-to-Site VPN.
- **N-P46** Module 46: Segmentation and Zero Trust. Project: Contain a Breach with Segmentation.
- **N-P49** Module 49: Secure Network Device Management. Project: Harden the Network Devices.
- **N-P52** Module 52: MPLS and Provider Networks. Project: Branch Circuit Is Up but Routes Never Arrive From the Provider.
- **N-P55** Module 55: Voice and Video Networks. Project: Prepare the Network for a New Phone System.
- **N-P58** Module 58: Network Virtualization. Project: Extend Networks Between Data Centers.
- **N-P61** Module 61: Cloud Networking. Project: Build a Cloud Network for a New App.
- **N-P64** Module 64: Network Monitoring. Project: Set Up Monitoring Before the Next Outage.
- **N-P67** Module 67: Troubleshooting Methodology. Project: Work a Network Outage Ticket.
- **N-P70** Module 70: Network Documentation. Project: Document an Inherited Network.
- **N-P73** Module 73: Infrastructure as Code and APIs. Project: Manage Switch Configs as Code.
- **N-P76** Module 76: The Senior Network Engineer. Project: Write the Design Review for the Core Refresh.

### `site-health`

- **N-P17** Module 17: Trunking. Project: Connect Switches Across Floors.
- **N-P20** Module 20: Link Aggregation. Project: Double the Uplink Capacity.
- **N-P23** Module 23: Static Routing. Project: Connect a Small Branch with Static Routes.
- **N-P26** Module 26: Advanced OSPF. Project: Scale OSPF for a Larger Company.
- **N-P29** Module 29: Advanced BGP: Policy and Scale. Project: We Are Leaking Customer Routes to Our Transit Provider.
- **N-P32** Module 32: First Hop Redundancy. Project: Make the Default Gateway Survive a Failure.
- **N-P35** Module 35: Wireless Fundamentals. Project: Explain Poor Wi-Fi in a Conference Room.
- **N-P38** Module 38: Site Surveys and Planning. Project: Plan Wi-Fi for a Warehouse.
- **N-P41** Module 41: Access Control Lists. Project: Restrict Access to Finance Servers.
- **N-P44** Module 44: DMVPN and Overlay VPN Designs. Project: Spoke-to-Spoke Traffic Hairpins Through the Hub.
- **N-P47** Module 47: Network Security Architecture: SASE and Remote Access. Project: Move the Remote Workforce Off the Legacy VPN.
- **N-P50** Module 50: Network Attacks and Mitigation. Project: Respond to a Man-in-the-Middle Attack.
- **N-P53** Module 53: SD-WAN. Project: Move Branches to SD-WAN.
- **N-P56** Module 56: Data Center Networking. Project: Design a Small Data Center Network.
- **N-P59** Module 59: VXLAN EVPN Fabrics. Project: Hosts in Rack 4 Can't Reach Hosts in Rack 9 on the Same VLAN.
- **N-P62** Module 62: Hybrid Connectivity. Project: Connect the Office to the Cloud.
- **N-P65** Module 65: Network Observability and Streaming Telemetry. Project: Redesign the Alerts That Page the Night Shift.
- **N-P68** Module 68: Advanced Troubleshooting. Project: Solve an Intermittent Outage.
- **N-P71** Module 71: Network Change Management. Project: Plan a Core Switch Replacement.
- **N-P74** Module 74: Network Source of Truth and CI/CD. Project: Turn the Switch Audit Into a Pipeline.

### `accounts-ux`

- **N-P18** Module 18: Inter-VLAN Routing. Project: Let Departments Reach Shared Servers.
- **N-P21** Module 21: Switch Security. Project: Lock Down the Access Layer.
- **N-P24** Module 24: Dynamic Routing Concepts. Project: Choose a Routing Protocol.
- **N-P27** Module 27: EIGRP and IS-IS Awareness. Project: Take Over an Inherited EIGRP Network.
- **N-P30** Module 30: Route Control and Redistribution. Project: Merge Two Networks After an Acquisition.
- **N-P33** Module 33: IPv6 Routing. Project: Route IPv6 Between Sites.
- **N-P36** Module 36: WLAN Architecture. Project: Deploy Wi-Fi for a New Office.
- **N-P39** Module 39: Wireless Troubleshooting. Project: Fix Wi-Fi That Drops When Users Walk.
- **N-P42** Module 42: Firewalls. Project: Build a Firewall Policy from Scratch.
- **N-P45** Module 45: Network Access Control. Project: Keep Unknown Devices Off the Network.
- **N-P48** Module 48: Intrusion Detection and Prevention. Project: Tune a Noisy Intrusion Prevention System.
- **N-P51** Module 51: WAN Technologies. Project: Choose WAN Links for New Branches.
- **N-P54** Module 54: Quality of Service. Project: Fix Choppy Voice Calls.
- **N-P57** Module 57: Load Balancing. Project: Keep a Web App Up During Traffic Spikes.
- **N-P60** Module 60: Data Center Interconnect and Resiliency. Project: Prove the Network Survives the Loss of the Primary Data Center.
- **N-P63** Module 63: Cloud Networking at Scale. Project: Consolidate Fifteen Cloud Networks Behind a Transit Hub.
- **N-P66** Module 66: Packet Analysis. Project: Find the Cause of Slow Application Responses.
- **N-P69** Module 69: Incident Leadership and Major Outages. Project: Run the Bridge Call: Headquarters Is Down.
- **N-P72** Module 72: Network Automation with Python. Project: Automate a Configuration Audit.
- **N-P75** Module 75: Network Design and Capacity Planning. Project: Design the Network for a Growing Company.

## Linux Administration

Agents: `linux-sim`, `legal-counsel`. 60 projects (0 launch).

### `linux-sim`

- **L-P16** Module 16: systemd in Depth. Project: Payroll API Restarts Every 30 Seconds.
- **L-P21** Module 21: Logical Volume Management. Project: Grow a Full Volume Without Downtime.
- **L-P23** Module 23: Network Storage: iSCSI, Multipath and NFS Tuning. Project: NFS Clients Hang on ls.
- **L-P25** Module 25: Kernel Modules and Hardware. Project: Diagnose a Misbehaving Network Card.
- **L-P27** Module 27: Backups and Archives. Project: Set Up and Prove a Nightly Backup.
- **L-P29** Module 29: Network Configuration. Project: Give a Server a Static Address.
- **L-P31** Module 31: Remote Administration with SSH. Project: Enable Secure Remote Access.
- **L-P33** Module 33: Firewalls. Project: Open Only What the Web Server Needs.
- **L-P35** Module 35: DHCP and Time Synchronisation. Project: Fix Clock Drift Across Servers.
- **L-P37** Module 37: File Sharing with NFS and Samba. Project: Share a Folder With Mixed Clients.
- **L-P39** Module 39: Linux Security Fundamentals. Project: Harden a Fresh Server to a Baseline.
- **L-P41** Module 41: AppArmor. Project: Confine a Service With AppArmor.
- **L-P43** Module 43: Auditing and Intrusion Prevention. Project: Detect Changes to Sensitive Files.
- **L-P45** Module 45: Patching and Fleet Management at Scale. Project: Roll a Kernel Security Patch to 200 Servers.
- **L-P47** Module 47: Compliance and Hardening Benchmarks. Project: Scan a Server and Fix the Top Findings.
- **L-P49** Module 49: Conditionals and Loops. Project: Bulk Create Accounts From a List.
- **L-P51** Module 51: Regular Expressions, sed and awk. Project: Summarise Log Data for Management.
- **L-P53** Module 53: Git for Administrators. Project: Put Server Configuration Under Version Control.
- **L-P55** Module 55: Ansible Roles, Variables and Vault. Project: Build a Reusable Web Server Role.
- **L-P57** Module 57: Centralised Authentication. Project: Join Servers to the Company Directory.
- **L-P59** Module 59: Building Images and Compose. Project: Containerise a Two-Tier App.
- **L-P61** Module 61: Virtualisation with KVM. Project: Host Test VMs on a Linux Server.
- **L-P63** Module 63: Database Administration Basics. Project: Install and Back Up a Database.
- **L-P65** Module 65: High Availability Clusters with Pacemaker. Project: Build an HA Pair for the File Service.
- **L-P67** Module 67: Performance Monitoring. Project: Diagnose a Slow Linux Server.
- **L-P69** Module 69: Linux Performance Analysis: USE Method, perf and eBPF. Project: API p99 Latency Doubled Since the Patch.
- **L-P71** Module 71: Memory Management and the OOM Killer. Project: Java Service Killed Overnight.
- **L-P73** Module 73: Centralized Logging and Observability Stacks. Project: Build a Central Log and Alert Pipeline.
- **L-P75** Module 75: Backup, Disaster Recovery and High Availability. Project: Write and Test a Recovery Runbook.
- **L-P77** Module 77: Documentation, Change Management and Tickets. Project: Write a Change Request and Post-Incident Review.

### `legal-counsel`

- **L-P20** Module 20: Filesystems and Mounting. Project: Mount the New Data Disk Permanently.
- **L-P22** Module 22: Software RAID and Swap. Project: Recover From a Failed Disk in a Mirror.
- **L-P24** Module 24: The Boot Process and GRUB. Project: Recover a Server That Will Not Boot to Multi-User.
- **L-P26** Module 26: Kernel Crash and Boot Debugging. Project: Server Will Not Boot After Patching.
- **L-P28** Module 28: Storage Monitoring and Capacity. Project: Find What Filled the Disk.
- **L-P30** Module 30: Name Resolution and Hostnames. Project: Fix an Application That Cannot Resolve a Name.
- **L-P32** Module 32: SSH Keys and Hardening. Project: Move SSH to Key-Only Access.
- **L-P34** Module 34: Advanced Networking: Bonding, VLANs, Bridges and nftables. Project: Bond Two NICs for the Database Server.
- **L-P36** Module 36: Web Servers. Project: Host the Company Website.
- **L-P38** Module 38: Network Troubleshooting. Project: Find Why a Service Is Unreachable.
- **L-P40** Module 40: SELinux. Project: Fix a Web App Blocked by SELinux.
- **L-P42** Module 42: Authentication, PAM and Password Policy. Project: Enforce a Password and Lockout Policy.
- **L-P44** Module 44: Patch and Update Management. Project: Create a Patching Routine.
- **L-P46** Module 46: Encryption and Certificates. Project: Encrypt a Data Volume and Renew a Certificate.
- **L-P48** Module 48: Bash Scripting Basics. Project: Automate a Server Health Check.
- **L-P50** Module 50: Functions and Robust Scripts. Project: Make a Backup Script Safe to Run Unattended.
- **L-P52** Module 52: Python for Sysadmins. Project: Write a Disk Report Tool.
- **L-P54** Module 54: Ansible Basics. Project: Configure Three Servers With One Playbook.
- **L-P56** Module 56: Infrastructure as Code and Golden Images. Project: Build a Golden Image and Provision Hosts From It.
- **L-P58** Module 58: Containers with Podman and Docker. Project: Run an App in a Container.
- **L-P60** Module 60: Container Internals. Project: Debug a Container That Logs Nothing.
- **L-P62** Module 62: Linux in the Cloud. Project: Launch and Secure a Cloud Linux Instance.
- **L-P64** Module 64: Reverse Proxies and Load Balancing. Project: Balance Traffic Across Two Web Servers.
- **L-P66** Module 66: Introduction to Kubernetes for Linux Admins. Project: Deploy and Scale a Simple App.
- **L-P68** Module 68: Process Internals and Tracing. Project: Diagnose a Hung Binary Without the Source Code.
- **L-P70** Module 70: Performance Tuning and Resource Limits. Project: Limit a Noisy Service.
- **L-P72** Module 72: Monitoring and Alerting. Project: Set Up Basic Server Monitoring.
- **L-P74** Module 74: Troubleshooting Method and Recovery. Project: Recover a Server With a Lost Root Password.
- **L-P76** Module 76: SRE Practice: SLOs, Incident Response and Postmortems. Project: Sev-2 Outage Postmortem.
- **L-P78** Module 78: Capstone: Build and Operate a Production Server. Project: Deliver a Production-Ready Web Server.

## Cybersecurity

Agents: `cyber-sim`, `cyber-writer`, `security`. 56 projects (0 launch).

### `cyber-sim`

- **C-P15** Module 15: EDR Operations and Response at Scale. Project: Fix EDR Coverage Gaps and Risky Exclusions.
- **C-P33** Module 33: Linux and Application Logs. Project: Investigate Repeated SSH Failures.
- **C-P36** Module 36: Writing Detections. Project: Write a Brute-Force Detection.
- **C-P39** Module 39: Cyber Threat Intelligence Analysis. Project: Write an Intelligence Brief on a New Campaign.
- **C-P42** Module 42: Alert Triage and the SOC Workflow. Project: Triage a Queue of Alerts.
- **C-P45** Module 45: Scripting for Security Analysts. Project: Summarise Failed Logins with a Script.
- **C-P48** Module 48: Vulnerability Scanning. Project: Run and Read a Scan Report.
- **C-P51** Module 51: Secure Software Development. Project: Add Security to Our Release Process.
- **C-P54** Module 54: Secrets, Dependencies and the Supply Chain. Project: Respond to a Leaked API Key.
- **C-P57** Module 57: Privileged Access Management. Project: Control Administrator Access.
- **C-P60** Module 60: Encryption and Key Management. Project: Plan Encryption for Customer Data.
- **C-P63** Module 63: Cloud Security Posture and Architecture. Project: Add Guardrails to a New Cloud Landing Zone.
- **C-P66** Module 66: The Incident Response Lifecycle. Project: Write the Incident Response Plan.
- **C-P69** Module 69: Digital Forensics Basics. Project: Preserve Evidence from a Laptop.
- **C-P72** Module 72: Malware Triage and Safe Analysis. Project: Triage a Suspicious Attachment.
- **C-P75** Module 75: Business Continuity and Disaster Recovery. Project: Write a Recovery Plan for One System.
- **C-P78** Module 78: Risk Assessment and Management. Project: Build a Risk Register.
- **C-P81** Module 81: Third-Party and Vendor Risk. Project: Assess a New Vendor.
- **C-P84** Module 84: Cybersecurity Careers and Certification. Project: Plan Your First Security Role.

### `cyber-writer`

- **C-P27** Module 27: Network Security Monitoring with Zeek and Suricata. Project: Find the Beacon in the Zeek Logs.
- **C-P34** Module 34: SIEM Fundamentals. Project: Onboard a Log Source to the SIEM.
- **C-P37** Module 37: Detection Engineering as Code. Project: Convert a Sigma Rule and Prove It Fires.
- **C-P40** Module 40: MITRE ATT&CK for Defenders. Project: Measure Our Detection Coverage.
- **C-P43** Module 43: Threat Hunting Basics. Project: Run a Small Threat Hunt.
- **C-P46** Module 46: Python for Security Automation. Project: Build an Alert Enrichment Script.
- **C-P49** Module 49: CVE, CVSS and Risk-Based Prioritisation. Project: Prioritise 200 Findings.
- **C-P52** Module 52: Web Application Defences. Project: Harden the Customer Portal.
- **C-P55** Module 55: Directory and Active Directory Security. Project: Reduce Active Directory Risk.
- **C-P58** Module 58: Active Directory Attack Paths and Tiering in Practice. Project: Break the Shortest Path to Domain Admin.
- **C-P61** Module 61: Cloud Security Fundamentals. Project: Secure a First Cloud Workload.
- **C-P64** Module 64: Container and Kubernetes Security. Project: Review a Container Deployment.
- **C-P67** Module 67: Containment, Eradication and Recovery. Project: Contain a Compromised Account.
- **C-P70** Module 70: Digital Forensics: Windows Artefacts. Project: Build a Timeline from Windows Artefacts.
- **C-P73** Module 73: Responding to Ransomware. Project: Run a Ransomware Response.
- **C-P76** Module 76: Forensic Timelines and Reporting. Project: Reconstruct an Incident Timeline.
- **C-P79** Module 79: Compliance and Regulations. Project: Prepare for a Compliance Audit.
- **C-P82** Module 82: Security Communication and Reporting. Project: Report Security to the Board.
- **C-P85** Module 85: Security Architecture and Zero Trust Design. Project: Review an Architecture Design.

### `security`

- **C-P32** Module 32: Windows Attack Telemetry Deep Dive. Project: Trace the Process Tree from a Macro Alert.
- **C-P35** Module 35: Query Languages in Depth: KQL and SPL. Project: Answer Five Questions from the Logs.
- **C-P38** Module 38: Threat Intelligence. Project: Use a Threat Report.
- **C-P41** Module 41: Purple Teaming and Adversary Emulation. Project: Run a Purple Team Exercise on a Threat Group.
- **C-P44** Module 44: Security Automation and SOAR. Project: Design a Phishing Playbook.
- **C-P47** Module 47: Vulnerability Management Lifecycle. Project: Set Up a Patch Cycle.
- **C-P50** Module 50: Web Application Security for Defenders. Project: Review an App Against the OWASP Top 10.
- **C-P53** Module 53: Penetration Testing from the Defender's Side. Project: Commission and Use a Penetration Test.
- **C-P56** Module 56: Identity Threat Detection and Response for Entra ID and Hybrid. Project: Respond to a Suspicious Entra Sign-in.
- **C-P59** Module 59: Data Classification and Loss Prevention. Project: Classify the Company's Data.
- **C-P62** Module 62: Cloud Identity and Monitoring. Project: Lock Down Cloud Permissions.
- **C-P65** Module 65: Backup, Resilience and Recovery Security. Project: Make Backups Ransomware-Safe.
- **C-P68** Module 68: Cloud Incident Response and Forensics. Project: Respond to a Leaked Cloud Access Key.
- **C-P71** Module 71: Memory Forensics. Project: Find the Injected Process in a Memory Image.
- **C-P74** Module 74: Incident Command and Crisis Management. Project: Lead the Incident Bridge.
- **C-P77** Module 77: Tabletop Exercises and Lessons Learned. Project: Run a Tabletop Exercise.
- **C-P80** Module 80: Security Awareness and Culture. Project: Launch an Awareness Programme.
- **C-P83** Module 83: Security Program Leadership and Metrics. Project: Build a Three-Year Security Roadmap.

## Cloud Administration

Agents: `cloud-sim`, `cloud-writer`. 52 projects (0 launch).

### `cloud-sim`

- **A-P25** Module 25: Azure Kubernetes Service Operations. Project: Fix Pods Stuck in CrashLoopBackOff.
- **A-P27** Module 27: App Services and Serverless. Project: Host the Intranet on App Service.
- **A-P29** Module 29: API Management and Integration. Project: Publish an Internal API to Partners Safely.
- **A-P31** Module 31: Network Security Groups and Cloud Firewalls. Project: Close the Open Management Ports.
- **A-P33** Module 33: Public IPs, DNS and Name Resolution. Project: Point the Domain at the New App.
- **A-P35** Module 35: Web Application Security at the Edge. Project: Tune the WAF Without Blocking Customers.
- **A-P37** Module 37: Private Endpoints and Securing PaaS Access. Project: Stop the Database Being Reachable from the Internet.
- **A-P39** Module 39: Enterprise Network Architecture. Project: Resolve Private Names From the Office.
- **A-P41** Module 41: File Shares and Block Storage. Project: Replace an Office File Share.
- **A-P43** Module 43: Data Lifecycle, Tiering and Redundancy. Project: Cut the Storage Bill.
- **A-P45** Module 45: Backup and Recovery in the Cloud. Project: Set Up VM Backup and Test a Restore.
- **A-P47** Module 47: Monitoring with Azure Monitor and CloudWatch. Project: Build a Health Dashboard.
- **A-P49** Module 49: Log Analytics and Querying. Project: Find Who Restarted the Server.
- **A-P51** Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation. Project: Rebuild an Environment from a Template.
- **A-P53** Module 53: Infrastructure as Code at Scale. Project: Recover From a Broken Terraform State.
- **A-P55** Module 55: Git and CI/CD for Cloud Administrators. Project: Deploy Infrastructure from a Pipeline.
- **A-P57** Module 57: Azure Policy and Governance. Project: Enforce Required Tags and Regions.
- **A-P59** Module 59: Patching and Update Management. Project: Patch the Servers Monthly.
- **A-P61** Module 61: Key Vault and Secrets Management. Project: Move Secrets out of Config Files.
- **A-P63** Module 63: Compliance, Auditing and Regulation. Project: Prepare Evidence for the Audit.
- **A-P65** Module 65: Cost Management and FinOps. Project: Explain the Cost Spike.
- **A-P67** Module 67: Cloud Security Incident Response. Project: Respond to a Compromised VM.
- **A-P69** Module 69: Designing Reliable and Well-Architected Solutions. Project: Review an Existing Architecture.
- **A-P71** Module 71: Cloud Migration Strategies. Project: Plan the First Migration Wave.
- **A-P73** Module 73: Multi-Cloud and Vendor Strategy. Project: Translate an Azure Design to AWS.
- **A-P75** Module 75: Cloud Certification and Career Readiness. Project: Plan Your Cloud Career Path.

### `cloud-writer`

- **A-P26** Module 26: Kubernetes Workloads, Scaling and GitOps. Project: Upgrade the Cluster Without Downtime.
- **A-P28** Module 28: Messaging, Queues and Event-Driven Design. Project: Decouple the Order Processor.
- **A-P30** Module 30: Virtual Networks and Subnets. Project: Design the First Virtual Network.
- **A-P32** Module 32: Routing, Peering and Network Connectivity. Project: Connect Two Virtual Networks.
- **A-P34** Module 34: Load Balancers, Application Gateways and CDN. Project: Balance Traffic Across Two Web Servers.
- **A-P36** Module 36: VPN and Private Connectivity. Project: Connect the Office to the Cloud.
- **A-P38** Module 38: Cloud Network Troubleshooting. Project: Find Why the App Cannot Reach the Database.
- **A-P40** Module 40: Storage Accounts and Object Storage. Project: Set Up Storage for Company Documents.
- **A-P42** Module 42: Storage Security and Encryption. Project: Fix a Publicly Readable Bucket.
- **A-P44** Module 44: Managed Databases: Relational and NoSQL. Project: Move the Database to a Managed Service.
- **A-P46** Module 46: Disaster Recovery and Business Continuity. Project: Plan Recovery for the Order System.
- **A-P48** Module 48: Alerts and Action Groups. Project: Get Alerted Before the Disk Fills.
- **A-P50** Module 50: Application Observability and SLOs. Project: Set SLOs for the Checkout Service.
- **A-P52** Module 52: Terraform Fundamentals. Project: Deploy a Network with Terraform.
- **A-P54** Module 54: Scripting and Automation with the CLI and PowerShell. Project: Stop Dev VMs Every Evening.
- **A-P56** Module 56: Secure CI/CD Pipelines for Infrastructure. Project: Stop the Pipeline Leaking Deploy Rights.
- **A-P58** Module 58: Enterprise Landing Zones and Management Group Design. Project: Stand Up a Landing Zone for a New Team.
- **A-P60** Module 60: Cloud Security Posture Management. Project: Raise the Secure Score.
- **A-P62** Module 62: Data Protection and Encryption in the Cloud. Project: Protect Customer Data at Rest.
- **A-P64** Module 64: Governing AI Workloads in the Cloud. Project: Lock Down the Team's AI Endpoint.
- **A-P66** Module 66: Cost Optimization and Rightsizing. Project: Cut the Compute Bill.
- **A-P68** Module 68: Incident Management, On-Call and Runbooks. Project: Write the Postmortem for Last Night's Outage.
- **A-P70** Module 70: Resilience Engineering and Chaos Testing. Project: Run the Region Outage Game Day.
- **A-P72** Module 72: Hybrid Cloud and Azure Arc. Project: Manage On-Premises Servers from Azure.
- **A-P74** Module 74: Platform Engineering and Self-Service. Project: Build a Golden Path for New Services.
- **A-P76** Module 76: Capstone: Design and Defend an Architecture. Project: Design and Defend the Platform.
