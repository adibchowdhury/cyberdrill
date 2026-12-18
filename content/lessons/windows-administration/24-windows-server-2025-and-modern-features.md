# Module 24: Windows Server 2025 and Modern Server Features

## Lesson 1: What changed in Windows Server 2025

Windows Server 2025 reached general availability in November 2024. It is the current long-term servicing release and the one new deployments should start from. You do not need to memorise every change, but you should know the ones that change how you design, secure and manage servers.

### Key ideas
- Windows Server 2025 is a **Long-Term Servicing Channel (LTSC)** release. It gets five years of mainstream support and five years of extended support.
- **Hotpatching** is available outside Azure for the first time, through Azure Arc (lesson 2).
- **SMB over QUIC** is included in Standard and Datacenter editions, not only in the Azure edition (lesson 3).
- Security defaults are stricter. For example, SMB signing is required by default and there are more options to block NTLM and limit legacy protocols. Older clients and devices may stop connecting until they are updated.
- Active Directory gets a new domain and forest functional level, a larger database page size that improves scalability, and **delegated Managed Service Accounts (dMSA)**, which help replace old service accounts.
- Hyper-V and clustering gain improvements such as workgroup and multi-domain clusters and GPU partitioning.
- The **Windows Server management enabled by Azure Arc** setup option connects a server to Azure for hotpatching, monitoring and policy.

### In practice
- Check which release a server is running:
  ```powershell
  Get-ComputerInfo -Property WindowsProductName, OsVersion, OsBuildNumber
  ```
- See which functional levels a domain uses before planning a new domain controller:
  ```powershell
  Get-ADDomain | Select-Object Name, DomainMode
  Get-ADForest | Select-Object Name, ForestMode
  ```
- Before a rollout, test older clients, printers and scanners against a lab 2025 file server. Signing requirements are the most common surprise.

### Common mistakes
- Treating "2025" as a drop-in replacement and skipping compatibility tests.
- Raising the forest functional level before every domain controller runs a supported release.
- Assuming a feature listed for Windows Server 2025 is free. Some, like hotpatching, need a paid Azure subscription.

### Key terms
- **LTSC**: Long-Term Servicing Channel, a release with a fixed support period.
- **dMSA**: delegated Managed Service Account, a service account whose credentials are tied to a specific machine.
- **Functional level**: the oldest domain controller release a domain or forest supports.

## Lesson 2: Hotpatching through Azure Arc

Normally a monthly security update means a restart, which means planning downtime. **Hotpatching** installs security updates into running code in memory, so most months need no reboot.

### Key ideas
- Hotpatch updates are applied without restarting. A restart is still needed on a **baseline** month.
- The usual schedule is a baseline (a full update with reboot) every three months, in January, April, July and October, with hotpatch months in between. That is about four restarts a year instead of twelve.
- On Windows Server 2025, hotpatching for servers outside Azure needs the machine to be **Azure Arc-enabled** and have an active hotpatch subscription on it. Check Microsoft's current pricing; it is billed per CPU core.
- The server must have **virtualization-based security (VBS)** enabled. Hardware that cannot run VBS cannot use hotpatching.
- If a hotpatch cannot be applied, or a month contains changes that cannot be hotpatched, the server falls back to a normal update that needs a restart.
- Only security updates are hotpatched. Other updates still follow the normal process and may need a restart.

### In practice
- Install the Azure Arc agent, then connect the server to Azure (the exact command comes from the Azure portal, which generates a script for your subscription).
- Check the VBS state:
  ```powershell
  Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\Microsoft\Windows\DeviceGuard |
    Select-Object VirtualizationBasedSecurityStatus
  ```
  A value of `2` means VBS is running.
- Review installed updates and the last boot time to confirm a hotpatch did not restart the server:
  ```powershell
  Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
  (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
  ```
- Plan the four baseline months into the change calendar, and still schedule those restarts.

### Common mistakes
- Believing hotpatching means "never reboot". Baseline months still restart the server.
- Enabling it on hardware or virtual machines where VBS is not available.
- Not updating a server for months because "it hotpatches itself". Hotpatch only works if the server stays current on the baseline.

### Key terms
- **Hotpatch**: a security update applied to running processes without a restart.
- **Baseline**: the quarterly update that does require a restart.
- **Azure Arc**: the Azure service that manages servers running outside Azure.
- **VBS**: virtualization-based security, a hardware-backed isolation feature.

## Lesson 3: SMB over QUIC

File shares have always been awkward over the internet. **SMB over QUIC** carries SMB traffic inside an encrypted QUIC tunnel, so a remote user can reach a file server without a VPN.

### Key ideas
- **SMB** is the file sharing protocol. **QUIC** is a modern transport protocol, running over UDP port 443, that always uses TLS 1.3 encryption.
- Traffic is encrypted end to end, and the file server needs a **TLS certificate** that the clients trust.
- The client must support it. Windows 11 and Windows Server 2025 can connect; older systems cannot.
- Users reach the server by its public name, so you place the server (or a reverse path to it) where UDP 443 can arrive. Do not expose a file server you have not hardened.
- **Client access control** lets you allow only specific client certificates to connect.
- It is off by default. You turn it on and map the certificate to the server name.

### In practice
- Check that the server certificate is installed in the **Local Machine > Personal** store and note its thumbprint, then map it:
  ```powershell
  New-SmbServerCertificateMapping -Name 'files.contoso.com' -Thumbprint '<thumbprint>' -StoreName My
  ```
- Turn the feature on and verify:
  ```powershell
  Set-SmbServerConfiguration -EnableSMBQUIC $true
  Get-SmbServerCertificateMapping
  ```
- From a client, map a share using the QUIC transport:
  ```powershell
  New-SmbMapping -LocalPath 'Z:' -RemotePath '\\files.contoso.com\Data' -TransportType QUIC
  ```
- Open UDP 443 inbound on the firewall for the server.

### Common mistakes
- Using a self-signed certificate that clients do not trust.
- Opening TCP 443 instead of UDP 443.
- Publishing the file server to the internet without limiting who can connect, or without strong authentication.

### Key terms
- **QUIC**: an encrypted, UDP-based transport protocol.
- **SMB over QUIC**: SMB carried inside QUIC, so no VPN is needed.
- **Certificate mapping**: the link between a server name and the certificate it presents.

## Lesson 4: In-place upgrades and the upgrade path

An **in-place upgrade** moves a server to a newer version of Windows Server and keeps its roles, data and settings. A **migration** builds a new server and moves the workload to it. Both are valid; you choose by risk.

### Key ideas
- Windows Server 2025 supports an in-place upgrade from Windows Server 2012 R2 and later, up to four versions at a time. Always confirm the exact path for your edition in Microsoft's documentation.
- A server running a supported release can also use **Windows Update** to feature-upgrade, so long as you have approved the upgrade.
- You cannot change from Server Core to Desktop Experience (or the other way) during an upgrade. The installation type stays the same.
- A domain controller needs a supported path and the schema must be ready. Many administrators prefer a fresh DC in a new release, then retire the old one.
- Applications must be vendor-supported on the new version. An upgrade that "works" can still leave an application unsupported.
- A good plan has a verified backup, a test on a copy, a rollback decision and a maintenance window.

### In practice
- Check what is installed and its current build:
  ```powershell
  Get-ComputerInfo -Property WindowsProductName, WindowsVersion, OsBuildNumber
  ```
- Look for roles that need special handling (Active Directory, Exchange, SQL Server):
  ```powershell
  Get-WindowsFeature | Where-Object Installed
  ```
- Start an upgrade by running `setup.exe` from the new installation media, and choose to **keep personal files and apps**.
- If it is a domain controller, check replication health with `repadmin /replsummary` before and after.
- After the upgrade, verify services, review event logs, and confirm a backup works on the new version.

### Common mistakes
- Upgrading with no tested backup or rollback.
- Skipping application vendor checks.
- Upgrading a server that already has unresolved errors in its event log.
- Assuming Server Core can be turned into a full desktop during an upgrade.

### Key terms
- **In-place upgrade**: changing the server's OS version while keeping its data and roles.
- **Migration**: moving a workload to a new server.
- **Rollback**: returning to the state before the change.

## Lesson 5: Server lifecycle and end-of-support planning

Every Windows Server release has a lifecycle. After the **end of support** date it stops getting security updates, which makes it a risk and often fails compliance checks. Planning replacement before that date is part of the job.

### Key ideas
- Each release has **mainstream support** (features and fixes) and then **extended support** (security updates only), usually five years each.
- Windows Server 2012 and 2012 R2 reached the end of extended support on 10 October 2023. Paid Extended Security Updates were offered for a limited period; check whether any remain for you.
- Windows Server 2016 extended support ends on 12 January 2027. Windows Server 2019 ends on 9 January 2029. Windows Server 2022 ends on 14 October 2031. Windows Server 2025 mainstream support ends on 13 November 2029, and extended support on 14 November 2034.
- An unsupported server is a business risk, not just an IT one. Insurers and auditors ask about it.
- A **lifecycle register** is a simple list of every server, its OS, its role, its owner and its end-of-support date. Without it, nobody sees the deadline coming.
- Plan replacement 12 to 18 months before the date: application testing, budget, migration and decommissioning all take time.

### In practice
- Build the register from the servers themselves:
  ```powershell
  Get-ADComputer -Filter 'OperatingSystem -like "*Server*"' -Properties OperatingSystem, OperatingSystemVersion |
    Select-Object Name, OperatingSystem, OperatingSystemVersion |
    Sort-Object OperatingSystem
  ```
- Look up each release on the Microsoft Lifecycle site and record the date.
- Group servers by risk: internet-facing first, then domain controllers, then everything else.
- For servers that cannot be replaced in time, document the exception and the compensating controls such as network isolation.

### Common mistakes
- Finding out about an end-of-support date after it has passed.
- Counting only physical servers and forgetting virtual machines and lab hosts.
- Relying on memory instead of a register.
- Treating a paid extension as a plan rather than a short bridge.

### Key terms
- **End of support**: the date after which a product receives no security updates.
- **Extended Security Updates (ESU)**: a paid, time-limited way to keep receiving security fixes.
- **Lifecycle register**: the list of systems and their support dates.
