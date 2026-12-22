# Module 22: Windows Server Deployment

## Lesson 1: Windows Server editions and when to use each

A new server starts with a purchasing decision: which **edition** of Windows Server to install. The edition sets which features you get and how the licence is counted, so a wrong choice is expensive to fix later.

### Key ideas
- **Standard** suits physical servers and small virtual setups. A Standard licence allows a small, fixed number of Windows virtual machines on the licensed host.
- **Datacenter** is for heavily virtualized hosts. It allows an unlimited number of Windows virtual machines on the licensed host, and it adds advanced features such as full Storage Replica and Software-Defined Networking.
- **Essentials** is a cut-down edition for very small businesses, with limits on users and devices. It is usually sold only with new hardware.
- Windows Server is licensed **per core**, plus **Client Access Licenses (CALs)** for the users or devices that connect to it. A CAL is a separate licence for the person or device, not for the server.
- Editions differ by **licence and features, not by how you install them**. Server Core and Desktop Experience (the next lesson) are available in the main editions.
- An **evaluation** copy runs for a limited time and is the safe way to learn. Never run an evaluation copy as a real production server.
- A server in a lab or a training course can be a virtual machine. Real servers are often virtual machines too, so the host's edition matters.

### In practice
- Check which edition is installed:
  ```powershell
  Get-ComputerInfo | Select-Object WindowsProductName, WindowsEditionId
  ```
- Or use the older command, which also shows the Windows version:
  ```cmd
  systeminfo | findstr /B /C:"OS Name" /C:"OS Version"
  ```
- A simple way to decide: one or two virtual machines on a host means Standard is often enough. Many virtual machines on one host means Datacenter is often cheaper overall. Check the current licensing terms before you buy, because Microsoft changes them.

### Common mistakes
- Buying Datacenter for a server that will host nothing but a file share.
- Forgetting CALs, so the server is installed but not fully licensed.
- Leaving an evaluation copy in production until it starts shutting itself down.
- Assuming a server can be moved to another edition without checking the supported upgrade path.

### Key terms
- **Edition**: a version of Windows Server with its own feature set and licence terms.
- **CAL**: a Client Access License, needed by each user or device that connects.
- **Per-core licensing**: counting the licence by the processor cores in the server.
- **Evaluation copy**: a time-limited trial version.

## Lesson 2: Server Core vs Desktop Experience

When you install Windows Server you choose an **installation option**. **Desktop Experience** gives you the familiar desktop with graphical tools. **Server Core** has no desktop at all: you manage it from a command line or from another computer.

### Key ideas
- Server Core has **less to attack and less to patch**. With no desktop shell, browser or many graphical components, there is less software to go wrong and fewer updates to install.
- Server Core uses **less disk space and memory** than Desktop Experience.
- On Server Core you manage the server with **PowerShell**, the text menu **`sconfig`**, and remote tools such as Server Manager, MMC snap-ins and Windows Admin Center.
- Desktop Experience is easier to learn and is needed by some older applications that expect a graphical interface.
- The choice is made at install time. **Do not plan on changing it later.** Switching between the two on an installed server is not supported on current versions, so you reinstall to change.
- Microsoft recommends Server Core for most roles. Many real servers, such as domain controllers, DHCP servers and file servers, run happily on it.
- A beginner can still learn on Desktop Experience. The PowerShell commands are the same on both.

### In practice
- On Server Core, the `sconfig` menu starts at sign-in. If it is closed, start it again:
  ```cmd
  sconfig
  ```
- It offers numbered choices for the computer name, network settings, updates and remote management.
- From PowerShell, check which option is installed:
  ```powershell
  Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' | Select-Object InstallationType
  ```
  The value is `Server` for Desktop Experience and `Server Core` for Server Core.
- Open an interactive PowerShell session on a Server Core machine from another computer:
  ```powershell
  Enter-PSSession -ComputerName HQ-FS01
  ```

### Common mistakes
- Choosing Desktop Experience out of habit, then leaving the larger attack surface for years.
- Choosing Server Core before the team is comfortable with PowerShell and remote tools.
- Installing an application that needs a desktop on a Server Core machine, and only finding out afterwards.
- Opening a command prompt on Server Core, closing `sconfig`, and thinking the server has crashed.

### Key terms
- **Server Core**: the installation option with no desktop, managed by command line or remotely.
- **Desktop Experience**: the installation option with the full graphical desktop.
- **sconfig**: the text menu for basic setup on a server.
- **Attack surface**: everything on a system an attacker could try to exploit.

## Lesson 3: Set a static IP, DNS servers and hostname

A new server should have a **name people recognise** and an **address that never changes**. Other computers find servers by name and address, so a server whose address moves from day to day breaks everything that points at it.

{{visual:static-server-address}}

### Key ideas
- A **hostname** is the computer's name. A short, clear scheme helps, such as `HQ-FS01` for the first file server at headquarters. The name can have at most 15 characters for the older NetBIOS name, so stay within that.
- Servers use a **static IP address**, one set by hand, so it does not change. Workstations normally use DHCP.
- A complete static setup has four parts: the **IP address**, the **subnet mask** (or prefix length), the **default gateway** (the router out of the subnet), and the **DNS servers**.
- A **prefix length** is another way to write a subnet mask. `255.255.255.0` is `/24`.
- **DNS servers** turn names into addresses. In a company that uses Active Directory, point servers only at the company's own DNS servers, not at a public one.
- Renaming a computer needs a **restart**. Changing the IP address does not, but you will lose a remote connection if you change the address you are connected through.
- Write the plan down first. Adding an address that is already in use causes an IP conflict that is hard to trace.

### In practice
- List the network adapters and note the alias, such as `Ethernet`:
  ```powershell
  Get-NetAdapter
  ```
- Turn off DHCP on the adapter, then set the static address and gateway:
  ```powershell
  Set-NetIPInterface -InterfaceAlias "Ethernet" -Dhcp Disabled
  New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 10.0.10.20 -PrefixLength 24 -DefaultGateway 10.0.10.1
  ```
- Set the preferred and alternate DNS servers:
  ```powershell
  Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.0.10.10, 10.0.10.11
  ```
- Rename the computer and restart:
  ```powershell
  Rename-Computer -NewName HQ-FS01 -Restart
  ```
- Check the result:
  ```powershell
  Get-NetIPConfiguration
  ```
- Or use `ipconfig /all` in cmd to see the same details.

### Common mistakes
- Typing the wrong gateway or mask, so the server works on its own subnet but cannot reach anything beyond it.
- Leaving the DNS servers blank or set to a public DNS server on a domain-joined machine.
- Choosing an address inside the DHCP scope, so DHCP later hands the same address to another device.
- Changing the address of the adapter you are connected through, which drops your remote session.

### Key terms
- **Hostname**: the name of a computer on the network.
- **Static IP address**: an address set by hand that does not change.
- **Default gateway**: the router a computer uses to reach other networks.
- **DNS server**: a server that answers questions about names and addresses.
- **Prefix length**: the number of network bits in an address, such as `/24`.

## Lesson 4: Install roles and features with Server Manager

A fresh Windows Server does nothing special until you tell it what to be. A **role** is the main job the server performs, such as file server, DHCP server or web server. A **feature** is a supporting capability that is not a job of its own, such as a backup tool or a remote administration tool.

### Key ideas
- **Server Manager** is the console that opens at sign-in on Desktop Experience. Its **Add Roles and Features Wizard** installs roles and features, locally or on a remote server.
- The wizard asks for the installation type, the target server, the roles, the features, and then confirms. Read the confirmation page before you click Install.
- Some roles need extra pieces. The wizard offers to add them. The option to include **management tools** is usually worth accepting.
- Some installs ask for a **restart**. Tick the restart option only when no one is using the server.
- The **File Server** role lives under File and Storage Services, in File and iSCSI Services. It lets the server share folders over the network.
- Install only the roles a server needs. Every extra role adds services, open ports and updates.
- Each role has a short **name** used by PowerShell, such as `FS-FileServer`. Use it with `Install-WindowsFeature`.

### In practice
- Install the File Server role from PowerShell:
  ```powershell
  Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools
  ```
- See what is available and what is installed:
  ```powershell
  Get-WindowsFeature
  ```
- Find only the installed roles and features:
  ```powershell
  Get-WindowsFeature | Where-Object Installed
  ```
- In Server Manager, choose Manage, then Add Roles and Features, and follow the wizard.
- Install on a remote server by naming it:
  ```powershell
  Install-WindowsFeature -Name FS-FileServer -ComputerName HQ-FS01
  ```
- Remove a role you no longer need with `Uninstall-WindowsFeature`.

### Common mistakes
- Installing every role "just in case".
- Clicking through the wizard without reading what it is about to add.
- Restarting a production server in working hours because the wizard said it could.
- Forgetting that an installed role often still needs configuring, such as creating the share.

### Key terms
- **Role**: the main job a server performs.
- **Feature**: a supporting capability that is not a job on its own.
- **Server Manager**: the console for managing servers, roles and features.
- **Add Roles and Features Wizard**: the guided tool for installing them.

## Lesson 5: Manage a server remotely (RDP, Windows Admin Center)

Servers sit in racks or in the cloud. Administrators almost never stand in front of them. **Remote management** is how you work on a server from your own desk.

### Key ideas
- **Remote Desktop Protocol (RDP)** shows a server's desktop in a window on your computer. It uses **TCP port 3389** by default.
- Remote Desktop is **off by default** on Windows Server. You turn it on, and the firewall must allow it.
- **Network Level Authentication (NLA)** makes a user prove who they are before the remote session starts. Keep it **on**. It guards the server against some attacks and uses fewer resources from unauthenticated visitors.
- Administrators can connect by default. Other people must be members of the **Remote Desktop Users** group.
- Windows Server allows **two** simultaneous remote sessions for administration without extra Remote Desktop Services licences. More users need the Remote Desktop Services role and licences (module 35).
- **Windows Admin Center** is a free, browser-based tool from Microsoft. It manages many servers from one page: performance, files, services, roles and more. It works well for Server Core.
- Never expose RDP directly to the internet. Reach servers through a VPN or another protected path.

### In practice
- Turn on Remote Desktop with PowerShell:
  ```powershell
  Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections -Value 0
  ```
- Allow it through the firewall:
  ```powershell
  Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
  ```
- Require NLA:
  ```powershell
  Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp' -Name UserAuthentication -Value 1
  ```
- Or do all of it in the interface: System Properties, Remote tab, Allow remote connections, and tick the NLA box.
- Connect from another computer:
  ```cmd
  mstsc /v:HQ-FS01
  ```
- For text-only work without a desktop, PowerShell remoting does the job (module 19).

### Common mistakes
- Enabling Remote Desktop but leaving the firewall rule off, then thinking the setting did not work.
- Turning NLA off to get an old client to connect, instead of updating the client.
- Opening port 3389 to the whole internet.
- Giving everyone administrator rights when only Remote Desktop Users membership was needed.

### Key terms
- **RDP**: the Remote Desktop Protocol, the way a desktop is shown remotely.
- **NLA**: Network Level Authentication, which checks the user before a session starts.
- **Windows Admin Center**: Microsoft's browser-based management tool for servers.
- **Remote Desktop Users**: the group that lets non-administrators connect.
