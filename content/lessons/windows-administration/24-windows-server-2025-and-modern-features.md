# Module 24: Windows Server 2025 and Modern Server Features

## Lesson 1: What changed in Windows Server 2025

An administrator who learned Windows Server 2016 or 2019 can open Windows Server 2025 and find most things where they were. That familiarity is a trap. Under the same-looking console, 2025 changes some defaults that make old clients and devices stop connecting, adds features that change how you patch and secure servers, and starts a new support clock. You do not need to memorise every item on the release notes, but you do need to know which changes affect how you design, secure and manage servers, and which ones to test before a rollout. This lesson is that map. Later lessons take the biggest changes one at a time. The running example is Contoso, a company with a file server and two domain controllers that plans to move to 2025.

### The release and its support model

Windows Server 2025 reached general availability on 1 November 2024. It belongs to the **Long-Term Servicing Channel**, or **LTSC**: a release that gets a fixed number of years of support instead of a stream of feature changes. That suits servers, where you want the system to stay stable. Microsoft's lifecycle page for 2025 lists mainstream support (features and fixes) for five years, followed by five years of extended support (security updates only). Lesson 5 comes back to why those dates matter.

Compared with a desktop PC, a server changes slowly on purpose. When you choose 2025 for a new deployment you are choosing the release that will receive security fixes for the longest time, which is the usual reason it is the default choice for new servers.

### Security defaults are stricter

The change most likely to cause a ticket is that 2025 turns on protections that older releases left optional. **SMB signing**, which attaches a cryptographic check to each file-sharing message so that tampering is noticed, is now required by default for all outbound SMB connections. Earlier, Windows required it only when connecting to the `SYSVOL` and `NETLOGON` shares on domain controllers. The release also adds ways to block NTLM, an older sign-in method, for outbound SMB connections, an authentication rate limiter that slows brute-force guessing, and it disables the old Remote Mailslot protocol by default. New installations of Routing and Remote Access no longer accept VPN connections based on PPTP and L2TP by default, though you can turn them on if you must.

The practical effect is that something that worked for years can fail on the first day: a scanner that saves scans to a share, an old NAS box, a Linux server mounting a Windows share. Their connection is refused because they cannot sign, or can only use NTLM. The right response is to update or replace the device, or to enable signing on it, rather than to weaken the new server. 2025 also gives you **auditing** for this: you can ask the server to log clients that do not support signing, so you find them before they break.

### Active Directory changes

Active Directory gains several things. The database has always used an 8 KB page size, which limits how much a single object can hold. 2025 offers an optional **32k database page size**, which raises limits such as the number of values in a multivalued attribute. It needs the new **functional level**, which is the setting that states the oldest domain controller version a domain or forest will accept. Raising a functional level is a one-way decision for practical purposes, so it comes last, after every domain controller runs a supported release. New forests must use a 2016 functional level or later.

2025 also introduces **delegated Managed Service Accounts (dMSA)**. Older service accounts often have a password that nobody dares to change. A dMSA lets you migrate such an account so that its credentials become managed, randomised keys tied to the machines that use it, and the original password is disabled. You met group managed service accounts in module 21; the dMSA is the newer approach aimed at replacing legacy accounts.

### Hyper-V, clustering and management

Hyper-V, the built-in hypervisor that runs virtual machines, gains **GPU partitioning**, which gives each virtual machine a fraction of a physical graphics card. Hyper-V failover clusters can now be built from servers that are not joined to a domain (**workgroup clusters**), and virtual machines can still be live migrated between the nodes. The desktop takes on the look of Windows 11, with Windows Terminal and WinGet available, and the **Azure Arc setup** app is pinned so that connecting a server to Azure takes a few clicks. The Azure connection is what enables **hotpatching**, the subject of the next lesson.

### Planning the move

A sensible plan treats 2025 as a project. First record what you run: the version, the roles, and the functional levels. Then build a lab 2025 server, point your oldest clients, printers and scanners at it, and watch what fails. Only after that do you decide the order: usually new file and application servers first, domain controllers carefully, functional level last. Contoso would start with the file server, because it is easy to roll back and quickly shows any signing problem, then add one new 2025 domain controller beside the existing two, and leave the functional level alone until the old controllers are gone.

### In practice

- Check which release a server runs:

```powershell
Get-ComputerInfo -Property WindowsProductName, OsVersion, OsBuildNumber
```

  The product name tells you the edition and release, and the build number tells you how current it is.

- See the functional levels the domain uses before planning a new domain controller:

```powershell
Get-ADDomain | Select-Object Name, DomainMode
Get-ADForest | Select-Object Name, ForestMode
```

- Before a rollout, find clients that cannot sign SMB messages by enabling auditing on a lab 2025 file server, then reading the events it records:

```powershell
Set-SmbServerConfiguration -AuditClientDoesNotSupportSigning $true
```

- Test older clients, printers and scanners against the lab file server. Signing is the most common surprise.

### Common mistakes

- Treating "2025" as a drop-in replacement and skipping compatibility tests.
- Raising the forest functional level before every domain controller runs a supported release.
- Weakening security settings on the new server to make one old device work, instead of updating the device.
- Assuming that every feature in the release notes is free or on by default. Some need an Azure connection and some are optional.

### Key ideas

- Windows Server 2025 is an LTSC release with five years of mainstream and five of extended support.
- Defaults are stricter: SMB signing is required for outbound connections and NTLM can be blocked.
- Active Directory gains an optional 32k page size, a new functional level and dMSA.
- Test old clients and devices in a lab before rolling out, and raise the functional level last.

### Key terms

- **LTSC**: Long-Term Servicing Channel, a release with a fixed support period.
- **dMSA**: delegated Managed Service Account, a service account whose credentials are managed and tied to specific machines.
- **Functional level**: the oldest domain controller release a domain or forest supports.
- **SMB signing**: a check attached to each SMB message so tampering is detected.

## Lesson 2: Hotpatching through Azure Arc

Every month Microsoft releases security updates, and normally installing them means restarting the server. A restart means an outage, so administrators schedule maintenance windows, warn users, and often put the work off. Servers that stay unpatched are the ones attackers use. **Hotpatching** reduces that conflict by installing most security updates into the running code in memory, so the server does not need to restart that month. This lesson explains how the monthly cycle works, what a server needs before it can use hotpatching, and what it does not do. The example is Contoso's file server, FS2025, which users depend on all day.

### How a normal update works, and what hotpatch changes

A normal Windows update replaces files on disk. Programs that are running keep using the old code in memory, so Windows must restart to start using the new files. A **hotpatch** instead changes the code of running processes in memory, without stopping them, so applications carry on and the server stays up. Hotpatch updates are smaller, because they cover only the Windows security fixes, so they install faster and use less disk and CPU.

Be clear about what that means. The patch is real and fully applied. Microsoft states that not restarting does not reduce the effect of the security fix. What hotpatching removes is the restart, not the update.

### The baseline and hotpatch calendar

Hotpatching works in a repeating cycle. First comes a **baseline**: the full cumulative update for that month, which does need a restart. Every three months the baseline is refreshed, and the two months after it receive hotpatch updates that need no restart. Microsoft's example is a January baseline followed by hotpatches in February and March. A normal year therefore has four planned baselines and eight hotpatches, which is about four restarts instead of twelve. The exact months are published on the Windows Server hotpatch calendar, so check it rather than assume.

Sometimes a serious problem needs a fix that cannot be delivered as a hotpatch. Microsoft then releases an **unplanned baseline** in place of that month's hotpatch, and it requires a restart. You cannot predict these, so plan a way to restart at short notice.

### A worked year for FS2025

Suppose FS2025 receives its baseline in January. On the second Tuesday, the normal update day, Contoso schedules an evening restart and installs the cumulative update. In February and March the server downloads the hotpatches, installs them in the background and keeps serving files; the administrator only checks that the update history shows them. April brings the next baseline, so another evening restart is booked. If a zero-day fix arrives in February that cannot be hotpatched, an unplanned baseline replaces that month's hotpatch and the server must restart, which is why the team keeps a standby window. Over the year the file server restarts about four times instead of twelve, and the users notice only those four.

### What hotpatching does not cover

Only Windows security updates are hotpatched. Updates that are not in the hotpatch programme still need a restart: non-security Windows updates, .NET updates and non-Windows updates such as drivers and firmware. Hotpatching also cannot roll back automatically. If a problem appears, you uninstall the latest update and install the last working baseline, and that requires a restart. And the cycle depends on the server staying current. A server that misses a baseline cannot receive the hotpatches that build on it until it catches up.

### What the server needs

Outside Azure, a server receives hotpatches by being connected to **Azure Arc**, the Azure service that lets you manage servers running anywhere as if they were Azure resources. Hotpatch for Windows Server 2025 on Arc-connected machines is available for Standard and Datacenter editions. You enable it in the Azure Arc portal, and then manage updates with Azure Update Manager, Group Policy or other patch tools. At the time of writing, Microsoft's documentation says hotpatching enabled by Azure Arc for Windows Server 2025 is available at no extra cost, but this has changed before, so confirm the current terms before you plan a budget. A server also needs **virtualization-based security (VBS)**, a hardware-backed feature that isolates parts of the system, because hotpatching depends on it. Hardware or virtual machines that cannot run VBS cannot be hotpatched.

### Checking that it worked

After each update month, confirm the result instead of assuming it. The update history should list the month's update, the last boot time should be unchanged in a hotpatch month, and Azure Update Manager should show the machine as compliant. If a machine installed a baseline when you expected a hotpatch, find out why: the usual causes are a missed earlier baseline or VBS being switched off, and both are cheaper to fix early than to discover at the next audit.

### In practice

- Connect the server to Azure Arc. The portal generates a script for your subscription and you run it on the server. Then enable hotpatch for that machine in the Azure Arc portal.
- Check whether VBS is running:

```powershell
Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\Microsoft\Windows\DeviceGuard |
  Select-Object VirtualizationBasedSecurityStatus
```

  A value of `2` means VBS is running; `0` means it is off and the server will not be able to use hotpatch.

- Review the most recent updates and the last start-up time to confirm a hotpatch did not restart the server:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
(Get-CimInstance Win32_OperatingSystem).LastBootUpTime
```

  If the last boot time is older than the date of the latest update, the update was applied without a restart.

- Put the four baseline months into the change calendar and keep a maintenance window for each, plus a standby window for an unplanned baseline.

### Common mistakes

- Believing hotpatching means "never reboot". Baseline months still restart the server.
- Enabling it on hardware or virtual machines where VBS is not available.
- Leaving a server unpatched for months because "it hotpatches itself". The cycle depends on staying current on the baseline.
- Forgetting that drivers, .NET and other non-security updates still need their own restarts.

### Key ideas

- A hotpatch changes running code in memory, so a security update needs no restart.
- The cycle is a quarterly baseline that restarts, with hotpatch months between.
- Only Windows security updates are hotpatched, and unplanned baselines can still occur.
- Outside Azure, the server must be Azure Arc-connected, enabled for hotpatch, and run VBS.

### Key terms

- **Hotpatch**: a security update applied to running processes without a restart.
- **Baseline**: the quarterly cumulative update that does require a restart.
- **Azure Arc**: the Azure service that manages servers running outside Azure.
- **VBS**: virtualization-based security, a hardware-backed isolation feature.

## Lesson 3: SMB over QUIC

You learned in module 18 that Windows shares files with SMB over TCP port 445. That works well inside an office. It works badly over the internet, and for good reasons: opening port 445 to the world is dangerous, and the usual alternative is to make remote staff start a VPN before they can reach any file. **SMB over QUIC** is another way. It carries ordinary SMB traffic inside an encrypted tunnel on UDP port 443, which the internet is built to allow, so a remote user can reach a file server without a VPN. This lesson explains what QUIC is, what the server and the client need, and how to switch it on. The example is a sales team that works from home and needs `\\files.contoso.com\Data`.

### What QUIC adds

**QUIC** is a modern network transport protocol, standardised by the IETF. It runs over UDP and builds in what used to be separate layers: it is always encrypted, and its handshake is authenticated with **TLS 1.3**, the current version of the protocol that secures websites. It also handles lost packets well and keeps a connection alive when the client's network changes, for example when a laptop moves from home Wi-Fi to a phone's hotspot.

Inside the tunnel, SMB behaves exactly as usual. Signing, compression, multichannel and the other SMB features work, and the user sees an ordinary file share. The difference is that the authentication and the file traffic are never exposed to the network between the client and the server. This is why Microsoft describes it as an "SMB VPN".

### What you need

On the server, Microsoft's documentation lists Windows Server 2025, in any edition, or Windows Server 2022 Datacenter: Azure Edition. The client must be Windows 11. Older clients cannot use it. The server needs a **TLS certificate** that the clients trust. It must be issued by a certificate authority the clients trust, whether your own company authority or a public one, and it must have the server's fully qualified DNS name (such as `files.contoso.com`) as a Subject Alternative Name. A self-signed certificate that clients do not trust will not work, and an IP address should not be used as the name. The certificate lives in the server's **Local Machine > Personal** certificate store. The server must also be reachable from the internet on **UDP 443**, and Microsoft's guidance is that you must not allow TCP 445 inbound.

### Authentication and who may connect

Clients that are away from the office cannot reach a domain controller, so by default sign-in falls back to NTLMv2, carried safely inside the encrypted tunnel. Microsoft still recommends Kerberos, and describes a **KDC proxy**, which forwards Kerberos requests over HTTPS on the user's behalf, as optional but highly recommended. You can also use **client access control** to allow only clients with certain certificates to connect. Because the server is exposed, use strong passwords or passwordless sign-in, account lockout and monitoring for password guessing. Never publish a file server you have not hardened.

### Why not just open port 445 or use a VPN

Port 445 on the internet is attacked constantly, and SMB has been used by past worms, so exposing it directly is not an option. A VPN is safe, but it has a cost: the user must start it, it often routes all traffic through the company network, and it gives the user a way into much more than one file server. SMB over QUIC narrows the exposure to one server and one share name. A user opens the share, and the connection is established on demand. The trade is that this one server is now reachable from the internet, so it must be well hardened, patched and monitored, and it should hold only what remote users need.

### It is off until you turn it on

SMB over QUIC is an opt-in feature: the administrator enables it on the server by mapping the certificate to the server's name, and a client cannot force a server to use it. Windows clients still try TCP first and use QUIC only when TCP fails, or when you ask for it with `net use /transport:quic` or `New-SmbMapping -TransportType QUIC`. When a certificate expires and you replace it, the new certificate has a new thumbprint, so you must update the mapping or the feature stops working. Put that date in your calendar.

### Checking from the client

When a remote user says the share will not open, work through the same chain as before. Can the name `files.contoso.com` be resolved from outside? Is UDP 443 reachable, which a firewall that only allows TCP will silently block? Does the certificate chain to an authority the laptop trusts, and does its name match? Is the laptop running Windows 11? Because the client falls back from TCP to QUIC only when TCP fails, a user on the office network will quietly use TCP while a user at home uses QUIC, which can make a problem look intermittent.

### In practice

- Find the certificate in the server's store, keep it in a variable, and map it to the server's name:

```powershell
$serverCert = Get-ChildItem -Path Cert:\LocalMachine\My | Where-Object { $_.Subject -Match 'files.contoso.com' }
New-SmbServerCertificateMapping -Name 'files.contoso.com' -Thumbprint $serverCert.Thumbprint -StoreName My
```

  The first line finds the certificate whose subject matches your server name. The second ties that certificate to the name clients will use. On Windows Server 2025, Microsoft documents PowerShell as the way to do this; Windows Admin Center is not currently supported for it.

- Check the mapping, and turn the feature on or off on the server:

```powershell
Get-SmbServerCertificateMapping
Set-SmbServerConfiguration -EnableSMBQUIC $true
```

  A server with a valid mapping accepts QUIC connections; setting the option to `$false` turns it off.

- From a Windows 11 client, map a share and require the QUIC transport:

```powershell
New-SmbMapping -LocalPath 'Z:' -RemotePath '\\files.contoso.com\Data' -TransportType QUIC
```

- Open **UDP 443** inbound on the server's firewall. Do not open TCP 445 to the internet.

### Common mistakes

- Using a self-signed certificate that clients do not trust, or a certificate without the server's name in it.
- Opening TCP 443 or TCP 445 instead of UDP 443.
- Letting a certificate expire, and forgetting that a renewed certificate needs a new mapping.
- Publishing the file server to the internet without limiting who can connect, or without strong authentication.

### Key ideas

- QUIC is an encrypted UDP transport that uses TLS 1.3, and SMB runs unchanged inside it.
- It removes the need for a VPN for file access, and uses UDP 443 instead of TCP 445.
- The server needs a trusted certificate with its DNS name, and clients must run Windows 11.
- The administrator must turn it on, and certificate renewals need a new mapping.

### Key terms

- **QUIC**: an encrypted, UDP-based transport protocol.
- **SMB over QUIC**: SMB carried inside QUIC, so no VPN is needed.
- **Certificate mapping**: the link between a server name and the certificate it presents.
- **KDC proxy**: a service that forwards Kerberos requests over HTTPS to a domain controller.

## Lesson 4: In-place upgrades and the upgrade path

A server running Windows Server 2016 is ageing, and it hosts a line-of-business application that the company cannot do without. There are two broad ways to move forward. You can install the new version over the old one and keep everything, which is an **in-place upgrade**. Or you can build a new server, move the workload and retire the old one, which is a **migration**. Each fits some situations. This lesson explains how an in-place upgrade works, which paths Microsoft supports to Windows Server 2025, what stops it, and how to plan one so it can be undone. The example is Contoso's application server APP01, running Windows Server 2016.

### Choosing between upgrade and migration

An in-place upgrade is fast and keeps the server's name, roles, data and settings, and it needs no new hardware. Its risk is that you change a working machine and carry its history forward: old drivers, old software and any settings that you never documented. A migration or clean install starts from a known clean state and leaves the old server running until you are sure, which makes rollback easy, but it takes more work and sometimes more hardware. Microsoft's guidance is to consider downtime tolerance, hardware, which roles support in-place upgrade and the gap between versions. Not every role does, so check Microsoft's role and feature matrix before you decide.

### The supported paths

Starting with Windows Server 2025, a non-clustered server can be upgraded up to four versions at a time. Microsoft's table for installation media allows you to go directly to 2025 from Windows Server 2012 R2, 2016, 2019 or 2022. Windows Server 2012, without R2, can only go to 2012 R2 or 2016 first. You can also receive the upgrade as a feature update through Windows Update, but only from Windows Server 2019 and 2022, and only with the required cumulative update installed. Servers in a failover cluster use a **cluster rolling upgrade** instead, which moves one version at a time and keeps the workload running. For Windows Server 2022 and earlier, non-clustered upgrades are limited to two versions. Because these rules change, check the current table before you plan.

### Restrictions that stop an upgrade

Several things are never supported during an in-place upgrade. You cannot change between **Server Core** (no desktop) and **Server with Desktop Experience**, and you cannot change the language. Upgrades from 32-bit are impossible, which no longer matters because current releases are 64-bit only. You cannot upgrade from a preview build or to an evaluation copy. A server that boots from a virtual hard disk cannot be upgraded in place, and NIC Teaming must be disabled first and re-enabled afterwards. The edition is kept by default: Standard stays Standard. You may move from Standard up to Datacenter during an upgrade, but you cannot go down.

### Domain controllers and applications

Domain controllers need extra care. Many administrators avoid upgrading them in place and instead promote a new 2025 domain controller, move the roles, and demote the old one, because it gives a clean machine and an easy fallback. Whichever route you choose, check replication health before and after.

The upgrade of the operating system is only half of it. Each application on the server must be supported by its vendor on the new Windows version. An upgrade that completes without errors can still leave you running an application that the vendor will not support, and you find out when something breaks.

### What happens during the upgrade

When `setup.exe` runs, it checks compatibility, copies the new system files, and restarts the server several times while it converts the installed system. The server is unavailable for the whole time. How long that is depends on the disks, the number of roles and the amount of data, so measure it on your test copy instead of guessing, and add a safety margin. Afterwards it keeps its name, IP address, domain membership and data. This is why you plan the window around the slowest case and why users and dependent systems must be told in advance.

### A plan that can be undone

A good plan has the same parts every time. Take a verified backup, and test that it restores. Run the upgrade on a copy first, for example a restored virtual machine. Decide the rollback in advance: what condition makes you go back, and how. Choose a maintenance window long enough to include rollback. And review the server's event logs beforehand, because unresolved errors before the upgrade become mysteries afterwards. For APP01 the team would restore last night's backup to a spare virtual machine, upgrade that copy, and run the application's own checks on it. Only when the copy works, and the vendor confirms support, do they book the real window.

### In practice

- Check what the server runs and its build before you plan:

```powershell
Get-ComputerInfo -Property WindowsProductName, WindowsVersion, OsBuildNumber
```

- List installed roles and features, to spot ones that need special handling such as Active Directory, Exchange or SQL Server:

```powershell
Get-WindowsFeature | Where-Object Installed
```

- Start the upgrade by running `setup.exe` from the new installation media and choosing to **keep personal files and apps**. Choosing the option that removes everything makes it a clean install, not an upgrade.
- On a domain controller, check replication health before and after:

```powershell
repadmin /replsummary
```

  A healthy result shows zero failures. Do not start the upgrade if replication is already failing.

- After the upgrade, check services, read the event logs, confirm that a backup works on the new version, and confirm with the application vendor.

### Common mistakes

- Upgrading with no tested backup or rollback plan.
- Skipping the application vendor's support check.
- Upgrading a server that already has unresolved errors in its event log.
- Assuming Server Core can be turned into a full desktop during an upgrade.

### Key ideas

- An in-place upgrade keeps roles and data; a migration moves the workload to a new server.
- 2025 can be upgraded to directly from 2012 R2 and later, up to four versions at a time.
- Windows Update can feature-upgrade from 2019 and 2022 with the required update installed.
- Core versus Desktop Experience and the language cannot be changed during an upgrade.
- Back up, test on a copy, check vendor support and decide the rollback beforehand.

### Key terms

- **In-place upgrade**: changing the server's OS version while keeping its data and roles.
- **Migration**: moving a workload to a new server.
- **Rollback**: returning to the state before the change.
- **Cluster rolling upgrade**: upgrading cluster nodes one at a time while the workload keeps running.

## Lesson 5: Server lifecycle and end-of-support planning

Every Windows Server release is supported for a limited time. When that time ends, Microsoft stops releasing security updates for it. The server still runs, which is the dangerous part: nothing breaks on the day, so the deadline is easy to ignore, but every newly found weakness stays open from then on. Auditors and insurers ask about unsupported systems, and many compliance rules forbid them. This lesson explains how Microsoft's lifecycle works, what the current dates are, and how to build a simple register so that no server reaches its date by surprise. The example is Contoso's server estate, which includes machines on Windows Server 2016, 2019 and 2022.

### How the lifecycle works

Windows Server follows what Microsoft calls the **Fixed Lifecycle Policy**: a release has a fixed start date and fixed end dates. The first period is **mainstream support**, during which the product receives security updates, bug fixes and sometimes new features. The second is **extended support**, during which it receives security updates only. Together they usually last ten years. After extended support ends, the product is **out of support**.

For a few releases Microsoft sells **Extended Security Updates (ESU)**, a paid, time-limited way to keep receiving security fixes. It is a bridge for organisations that cannot move in time, not a plan. For example, Microsoft's lifecycle page lists ESU years for Windows Server 2016 that start after its extended support ends. Windows Server 2012 and 2012 R2 reached the end of extended support on 10 October 2023, and Microsoft's upgrade documentation says ESU is available for them, with one option being to move the servers to Azure virtual machines. Check the current terms before relying on it.

### The dates to know

These are the dates from Microsoft's lifecycle pages. Microsoft's tables show the end time as early morning on the following day in universal time, which is the end of the stated day in Pacific time. When in doubt, plan to be finished well before.

| Release | Mainstream support ends | Extended support ends |
| --- | --- | --- |
| Windows Server 2016 | 11 January 2022 | 12 January 2027 |
| Windows Server 2019 | 9 January 2024 | 9 January 2029 |
| Windows Server 2022 | 13 October 2026 | 14 October 2031 |
| Windows Server 2025 | 13 November 2029 | 14 November 2034 |

Two points follow from the table. Windows Server 2016 reaches the end of its extended support in January 2027, so any 2016 server still in service needs a plan now, and Windows Server 2022 has already moved from mainstream into extended support. A server in extended support is still safe from new security flaws, but gets no new features or ordinary bug fixes.

### Why an unsupported server is a business risk

An unsupported server is not only an IT problem. A single vulnerability can let an attacker in, and an attacker who controls one old server can move on to others. Insurers may refuse claims or raise prices. Customers may require proof of supported systems in a contract. So the question "which servers will go out of support in the next two years?" belongs on a manager's desk as well as the administrator's. A clear answer, with names, dates and costs, is what lets a manager approve a budget in time, and it is the administrator's job to produce it.

### Reading a date correctly

Two simple rules prevent most mistakes. First, use the end of **extended** support as the hard deadline, and treat the end of mainstream support as the point where new features stop. Second, use your own organisation's patch cycle: a server that loses support on 12 January 2027 receives no fix in the February update, so the last safe patch month is the one before. Subtract the time you need to migrate from that date and you have the day you must start.

### The lifecycle register

A **lifecycle register** is a simple list: every server, its operating system, its role, its owner and the end-of-support date of its operating system. Without it, nobody sees the deadline coming, because the information is spread across people's memories. Include virtual machines, lab hosts and servers that belong to another department. A register that counts only physical servers misses the machines most likely to be forgotten.

Plan replacement 12 to 18 months before the date. The work is longer than people expect: you must test applications, secure budget, build and migrate, and then retire the old machine. Group servers by risk: servers reachable from the internet first, then domain controllers, then everything else. For any server that cannot be replaced in time, write down the exception, who accepted the risk, and the **compensating controls**, such as isolating it on its own network segment, limiting who can reach it and monitoring it closely.

### In practice

- Build the first version of the register from Active Directory:

```powershell
Get-ADComputer -Filter 'OperatingSystem -like "*Server*"' -Properties OperatingSystem, OperatingSystemVersion |
  Select-Object Name, OperatingSystem, OperatingSystemVersion |
  Sort-Object OperatingSystem
```

  This lists every computer account whose operating system is a server release. It misses servers that are not joined to the domain, so add those by hand.

- Look up each release on Microsoft's lifecycle site and record the date next to each server.
- Sort by risk, and attach a plan and an owner to every server due within 18 months.
- For servers that cannot be replaced in time, write the exception and the compensating controls, and set a date to review them.

### Common mistakes

- Finding out about an end-of-support date after it has passed.
- Counting only physical servers and forgetting virtual machines and lab hosts.
- Relying on memory instead of a register.
- Treating a paid extension as a plan instead of a short bridge.

### Key ideas

- Releases have mainstream support, then extended support, then no support.
- Unsupported servers receive no security updates and are a business risk.
- Keep a register of every server and its end-of-support date, including virtual machines.
- Start replacement 12 to 18 months ahead, and use ESU only as a short bridge.

### Key terms

- **End of support**: the date after which a product receives no security updates.
- **Extended Security Updates (ESU)**: a paid, time-limited way to keep receiving security fixes.
- **Lifecycle register**: the list of systems and their support dates.
- **Compensating control**: a safeguard that reduces the risk of a system that cannot be fixed.
