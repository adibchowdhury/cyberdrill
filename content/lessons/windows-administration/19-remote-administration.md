# Module 19: Remote Administration

## Lesson 1: Remote Desktop

**Remote Desktop Protocol (RDP)** shows a server's desktop on your own screen and sends your keyboard and mouse back. It is how most administrators reach a server that sits in another room, building or city.

### Key ideas
- RDP listens on **TCP and UDP port 3389**. The service is called Remote Desktop Services, and the client program is `mstsc.exe` (Remote Desktop Connection).
- Remote Desktop is **off by default** on Windows. Turning it on opens a connection that anyone with a valid account and network access can try to use, so enable it deliberately.
- **Network Level Authentication (NLA)** makes the user prove who they are before the server builds a full desktop session. It saves server resources and blocks many attacks on the sign-in screen. Leave it on.
- Who may connect: members of **Administrators** and **Remote Desktop Users**. Give access by adding people to the group, not by sharing the Administrator password.
- Windows Server allows **two simultaneous administrative sessions** without extra licensing. More users than that need the Remote Desktop Services role and licences (Module 35).
- Never publish port 3389 straight to the internet. Reach servers through a VPN or a Remote Desktop Gateway.

### In practice
- GUI: **System Properties > Remote** tab > **Allow remote connections to this computer**, with **Allow connections only from computers running Remote Desktop with Network Level Authentication** ticked.
- PowerShell on the server:
  ```powershell
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server" -Name fDenyTSConnections -Value 0
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name UserAuthentication -Value 1
  Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
  Add-LocalGroupMember -Group "Remote Desktop Users" -Member "HQ\Helpdesk"
  ```
- Connect from the admin PC with `mstsc /v:HQ-FS01`, or `mstsc /v:HQ-FS01 /admin` for the administrative session.
- Check that the port is reachable before blaming the server:
  ```powershell
  Test-NetConnection HQ-FS01 -Port 3389
  ```
- Sign out when you finish. Closing the window only **disconnects**, and the session keeps running on the server.

### Common mistakes
- Turning off NLA to make an old client work instead of updating the client.
- Opening the firewall to every address instead of the admin subnet.
- Adding everyone to Administrators when Remote Desktop Users would be enough.
- Leaving disconnected sessions running, which keeps files and programs open.

### Key terms
- **RDP**: the protocol that carries a remote desktop session, on port 3389.
- **NLA**: authentication before the session starts.
- **Remote Desktop Users**: the local group whose members may connect by Remote Desktop.
- **mstsc**: the built-in Remote Desktop client.

## Lesson 2: WinRM and PowerShell remoting

Remote Desktop is a good fit for a person at a screen, but it is slow for running one command on twenty servers. **PowerShell remoting** sends commands, not pictures, and it is built on **Windows Remote Management (WinRM)**.

### Key ideas
- WinRM is Microsoft's implementation of the WS-Management web service standard. It listens on **TCP 5985 (HTTP)** and **5986 (HTTPS)**.
- PowerShell remoting is **already enabled by default on Windows Server**. Client editions such as Windows 11 need it enabled.
- In a domain, **Kerberos** authenticates both sides, and the traffic is encrypted even over port 5985. Outside a domain you need HTTPS, or the client must list the server in **TrustedHosts**, which gives up the identity check of the server.
- Who may connect: members of **Administrators** and **Remote Management Users**.
- A remote session runs as you on the other computer. Passing your credentials on from that computer to a third one (the "second hop") does not work by default.
- The firewall rule for WinRM limits access to the **local subnet** on the Public network profile, which is why remoting often fails on a PC whose network is set to Public.

{{visual:remote-admin-paths}}

### In practice
- Enable remoting on a computer:
  ```powershell
  Enable-PSRemoting -Force
  Test-WSMan HQ-FS01
  ```
- Work interactively on one server, then leave:
  ```powershell
  Enter-PSSession -ComputerName HQ-FS01
  Get-Service Spooler
  Exit-PSSession
  ```
- Run one command on several servers at once:
  ```powershell
  Invoke-Command -ComputerName HQ-FS01, HQ-APP01 -ScriptBlock { Get-Volume | Where-Object DriveLetter }
  ```
- Reuse a connection with `New-PSSession`, and close it with `Remove-PSSession` when finished.
- Give a helpdesk group access without making them administrators: add them to **Remote Management Users**, then limit what they can do with a session configuration (an advanced topic).
- Limit the WinRM firewall rule to the admin subnet:
  ```powershell
  Set-NetFirewallRule -DisplayName "Windows Remote Management (HTTP-In)" -RemoteAddress 10.20.40.0/24
  ```

### Common mistakes
- Setting `TrustedHosts` to `*` to make an error disappear. That turns off the check that you are talking to the right computer.
- Forgetting that objects returned from a remote session are **deserialised copies**, so they have properties but not live methods.
- Running `Enable-PSRemoting` on a PC with a Public network profile and ignoring the warning.
- Expecting a remote command to reach a file share with your credentials (the second hop).

### Key terms
- **WinRM**: the Windows service and protocol that carries remote management traffic.
- **PowerShell remoting**: running PowerShell commands on other computers over WinRM.
- **Session**: a remote connection you can reuse.
- **TrustedHosts**: a client-side list of computers it will connect to without mutual authentication.

## Lesson 3: RSAT tools

Administrators do not sit at the domain controller to manage Active Directory. They install the **Remote Server Administration Tools (RSAT)** on their own PC and use the same consoles from there.

### Key ideas
- RSAT is a set of management consoles and PowerShell modules: Active Directory Users and Computers, DNS Manager, DHCP, Group Policy Management and more.
- On **Windows 10 and 11** RSAT is installed as **Features on Demand**, one capability per tool. It is not available on Home editions.
- On **Windows Server**, the same tools are Windows features, such as `RSAT-AD-Tools`.
- RSAT only gives you the tools. You still need an account with permission on the target, and the target must be reachable on the network.
- Installing the tools on an admin PC keeps extra software and extra logons off the servers themselves.

### In practice
- List what is available and what is installed:
  ```powershell
  Get-WindowsCapability -Online -Name "Rsat*" | Select-Object Name, State
  ```
- Install one tool, for example the Active Directory tools:
  ```powershell
  Add-WindowsCapability -Online -Name "Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0"
  ```
- On a server, add the Active Directory tools without the role:
  ```powershell
  Install-WindowsFeature -Name RSAT-AD-Tools -IncludeManagementTools
  ```
- Start a console from the Run box, for example `dsa.msc` (Active Directory Users and Computers) or `dnsmgmt.msc`, and confirm the module with `Get-Module -ListAvailable ActiveDirectory`.
- Use Server Manager on the admin PC or a server to add several servers and manage them in one place: **Manage > Add Servers**.

### Common mistakes
- Installing RSAT on every server rather than on the admin PC.
- Expecting RSAT to work when the PC is not on the domain and cannot resolve the server's name.
- Looking for RSAT in Windows Features instead of **Optional features** (or `Add-WindowsCapability`) on Windows 11.
- Running tools as a normal user, then wondering why changes are denied.

### Key terms
- **RSAT**: Remote Server Administration Tools, the consoles and modules for managing servers from another computer.
- **Features on Demand**: optional Windows components downloaded when needed.
- **Capability**: the name Windows gives to a Feature on Demand.
- **Snap-in**: a tool that plugs into the Microsoft Management Console.

## Lesson 4: Windows Admin Center

**Windows Admin Center (WAC)** is a free, browser-based tool for managing servers, clusters and PCs. It runs from a gateway, not from the machines it manages, so you open a web page and see all your servers.

### Key ideas
- WAC is installed on one **gateway** computer. Administrators browse to it over **HTTPS**, and the gateway talks to each managed server, using **WinRM** for most tasks.
- It shows the common jobs in one place: overview, files, services, processes, events, firewall, storage, roles and features, PowerShell, and a remote desktop view.
- It does not replace RSAT or PowerShell. Some tasks, such as full Group Policy editing, still need other tools.
- Servers are added as **connections**. You can also add connections in bulk from a list.
- The gateway holds access to every server it manages. Treat it like a domain controller: patch it, restrict who can open it, and use HTTPS with a certificate your PCs trust.

### In practice
- Install the gateway on a management server or admin PC, choose the HTTPS port, and use a trusted certificate if you have one.
- Browse to the gateway address, then use **Add** to connect to `HQ-FS01` and `HQ-APP01`.
- Make sure the managed server accepts WinRM from the gateway. If a server will not connect, check it first:
  ```powershell
  Test-WSMan HQ-FS01
  Test-NetConnection HQ-FS01 -Port 5985
  ```
- Add the right people to the **gateway's** user and administrator lists, not just to the servers.
- Use the **PowerShell** tool inside WAC when you need a quick command and have no console open.

### Common mistakes
- Using an expired or self-signed certificate and teaching users to click through browser warnings.
- Putting the gateway on a PC that is switched off every evening.
- Giving everyone gateway administrator rights.
- Treating WAC as a read-only dashboard. Changes you make in it take effect on the server.

### Key terms
- **Windows Admin Center**: a browser-based management tool for Windows servers and PCs.
- **Gateway**: the computer that runs WAC and connects to the managed servers.
- **Connection**: a server or PC added to WAC.
- **Extension**: an add-on that gives WAC a new tool.

## Lesson 5: Remote MMC consoles

Many classic tools, such as Computer Management, Event Viewer and Services, are **Microsoft Management Console (MMC)** snap-ins. Most can be pointed at another computer, so you manage a server's disks or services from your own desk.

### Key ideas
- A **snap-in** is a tool inside MMC. Many have a **Connect to another computer** option, or an **Another computer** choice when you add them.
- Remote MMC does not use WinRM. It relies on **RPC and DCOM** or **WMI**, which use TCP port 135 and a range of dynamic ports.
- The firewall needs the right rule group enabled on the **target**, such as Remote Event Log Management, Remote Service Management, Remote Volume Management, Remote Scheduled Tasks Management or Windows Management Instrumentation (WMI).
- You need an account that is an administrator on the target, and the name must resolve in DNS.
- Create saved consoles (`.msc` files) with the snap-ins you use, so you do not have to rebuild them each time.

### In practice
- Open Computer Management on your PC, right-click **Computer Management (Local)**, choose **Connect to another computer**, and type `HQ-FS01`.
- Build a custom console: run `mmc`, then **File > Add/Remove Snap-in**, add **Event Viewer** and **Services** for `HQ-FS01`, and save the file.
- Open the needed firewall groups on the server, limited to the admin subnet:
  ```powershell
  Enable-NetFirewallRule -DisplayGroup "Remote Service Management"
  Enable-NetFirewallRule -DisplayGroup "Remote Event Log Management"
  Get-NetFirewallRule -DisplayGroup "Remote Service Management" | Set-NetFirewallRule -RemoteAddress 10.20.40.0/24
  ```
- When a console says **RPC server is unavailable**, test name resolution and ports before changing anything else:
  ```powershell
  Resolve-DnsName HQ-FS01
  Test-NetConnection HQ-FS01 -Port 135
  ```

### Common mistakes
- Enabling every firewall rule group on a server instead of the ones the console needs.
- Allowing RPC from any address rather than the admin subnet.
- Confusing the **Another computer** field with the local machine, then changing the wrong server.
- Assuming a blocked console means the server is down, when a firewall rule is the cause.

### Key terms
- **MMC**: Microsoft Management Console, the host for management snap-ins.
- **Snap-in**: a single tool that plugs into MMC.
- **RPC**: remote procedure call, the mechanism behind many remote consoles, starting on port 135.
- **WMI**: Windows Management Instrumentation, an interface for reading and changing system information.
