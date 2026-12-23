# Module 19: Remote Administration

Servers rarely sit next to the people who look after them. They are in a server room at the other end of the building, in a data centre in another city, or in the cloud. An administrator who had to walk up to each server with a keyboard would spend the day walking. This module teaches the five ways Windows gives you to manage a server from your own desk: Remote Desktop for a full desktop session, PowerShell remoting for commands sent to one or many servers, the Remote Server Administration Tools (RSAT) for the familiar consoles, Windows Admin Center for a browser-based view of your servers, and remote Microsoft Management Console (MMC) snap-ins for the classic tools. Each lesson also covers how to switch the method on safely, because every way into a server is also a way in for an attacker.

Throughout the module the example is a company called HQ. It has two servers, the file server `HQ-FS01` and the application server `HQ-APP01`, and the IT team works from an admin PC called `ADMIN-PC01` on the admin subnet `10.20.40.0/24`. The IT Director wants every server manageable from that PC, and only from there.

## Lesson 1: Remote Desktop

Sooner or later you need to do something on a server that is easiest to do with its normal desktop in front of you: open Server Manager, read an error dialog, or install software with a wizard. **Remote Desktop** shows the server's desktop in a window on your own screen and sends your keyboard and mouse movements back to it. By the end of this lesson you will be able to turn it on for a server, say who is allowed in, connect, and explain the settings that keep it from becoming a way for attackers to get in.

### How a remote desktop session works

When you connect, three things happen. A program on your PC, the client, opens a network connection to a service on the server. The two sides agree who you are. Then the server runs your session, with its own desktop, programs and open files, and sends a compressed picture of it to your PC while your key presses and clicks travel the other way. Nothing you do in the window runs on your PC. If you start a download in the session, it downloads onto the server.

The protocol that carries all this is the **Remote Desktop Protocol (RDP)**. A server listens for it on port 3389, and the same port number is used for TCP and for UDP, which RDP uses to carry the picture more smoothly when the network allows it. The service on the server is called Remote Desktop Services, and the client built into Windows is **Remote Desktop Connection**, whose program name is `mstsc.exe`. On a Windows server this is one of the two basic ways to administer it, alongside PowerShell remoting, which the next lesson covers.

### Switching it on, and why it starts off

On a fresh Windows installation Remote Desktop is turned off. That is deliberate. Turning it on opens a network port on the server, and any person or program that can reach that port can try to sign in. Microsoft's own guidance says to enable it only where you need it and on networks you trust. So enabling it is an act you do on purpose, for each server that needs it.

In the graphical interface you open **System Properties**, go to the **Remote** tab and choose **Allow remote connections to this computer**. Just below that choice is a tick box for **Network Level Authentication**, which the next section explains. On Windows Server you can also use **Server Manager**, where the **Local Server** page has a Remote Desktop setting that opens the same dialog. Switching it on does two jobs: it changes a setting in the registry (the value `fDenyTSConnections` under the Terminal Server key goes from 1, meaning deny, to 0), and it enables the firewall rules in the **Remote Desktop** group so that traffic to port 3389 is allowed in. If you change the registry value yourself with PowerShell, you must open the firewall as well, or the setting will look correct and nobody will be able to connect.

### Who is allowed to connect

Turning the service on does not let everyone in. A person may connect only if their account is a member of the local **Administrators** group or the local **Remote Desktop Users** group on that server. This is a choice you should make deliberately. Suppose a helpdesk technician needs to open a desktop on `HQ-FS01` to fix a printer queue but should not be able to change the server's configuration. Putting them in Administrators would give them far more power than the job needs, while Remote Desktop Users lets them in without making them an administrator. In a domain you usually add a whole group such as `HQ\Helpdesk` to the local Remote Desktop Users group rather than listing people one by one, so that a new technician gets access when they join the group.

Remember what you learned in the access control module: signing in remotely is itself a permission, and a standard user in Remote Desktop Users still has only the ordinary permissions of a standard user once the session starts.

### Network Level Authentication

When a client connects, the old behaviour was for the server to build a complete desktop session first and only then show a sign-in screen. That costs the server real memory and processor time for every connection attempt, including attempts from someone guessing passwords. **Network Level Authentication (NLA)** reverses the order: the client must prove who the user is before the server creates any session. A connection from someone who cannot authenticate is turned away cheaply, and the server's sign-in screen is not exposed to the network at all.

Microsoft recommends keeping NLA on in almost every environment. The only reason to turn it off is a very old client that cannot do it, and the right fix there is to update the client rather than to weaken the server. The dialog option reads **Allow connections only from computers running Remote Desktop with Network Level Authentication**.

### Never put port 3389 on the internet

A server whose RDP port is reachable from anywhere on the internet will be found, usually within hours, by automated programs that try common passwords and use any weakness in the service. To manage servers from outside the office, you put a protected path in front of RDP. Two common choices are a VPN, so the administrator joins the company network first and then connects as if at the office, or a **Remote Desktop Gateway**, a server role that carries RDP inside an encrypted HTTPS connection and applies its own access rules. Inside the network, you also limit who can reach port 3389. The firewall rule for Remote Desktop can be restricted to the admin subnet, so a stolen password used from any other PC still fails to connect.

### Sessions and licensing

Closing the Remote Desktop window does not sign you out. It only **disconnects**, and your session keeps running on the server with its programs and open files. That is useful when a long task is running, and it becomes a problem if forgotten sessions pile up. Windows Server allows two simultaneous remote sessions for administration without any extra licence. If the number of people who need a desktop on the server grows beyond that, or if ordinary users need to run their work there, you need the Remote Desktop Services role and licences, which a later module covers. If you find that you are being thrown out of a server because two administrators are already connected, `query user` lists the sessions and `logoff <ID>` ends one you own.

### In practice

- GUI: **System Properties > Remote** tab > **Allow remote connections to this computer**, with **Allow connections only from computers running Remote Desktop with Network Level Authentication** ticked. This is the route the project uses.
- The same thing in PowerShell, run on the server. The first line allows connections, the second requires NLA, the third opens the firewall group, and the fourth lets the helpdesk group in:
  ```powershell
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server" -Name fDenyTSConnections -Value 0
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name UserAuthentication -Value 1
  Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
  Add-LocalGroupMember -Group "Remote Desktop Users" -Member "HQ\Helpdesk"
  ```
- Limit the rule to the admin subnet so only `ADMIN-PC01` and its neighbours can reach port 3389:
  ```powershell
  Get-NetFirewallRule -DisplayGroup "Remote Desktop" | Set-NetFirewallRule -RemoteAddress 10.20.40.0/24
  ```
- Connect from the admin PC with `mstsc /v:HQ-FS01`. Add `/admin` to ask for the server's administrative session instead of a new one.
- If the connection fails, test whether the port answers before you change anything on the server. A result of `TcpTestSucceeded : True` means something is listening and the firewall lets you through, so the problem is permissions or authentication. `False` points to the service, the firewall or the network:
  ```powershell
  Test-NetConnection HQ-FS01 -Port 3389
  ```
- Sign out with **Start > user icon > Sign out** when you finish, rather than closing the window.

### Common mistakes

- Turning off NLA to make an old client work instead of updating the client.
- Opening the firewall rule to every address instead of the admin subnet.
- Adding everyone to Administrators when Remote Desktop Users would be enough.
- Leaving disconnected sessions running, which keeps files and programs open and uses up the two administrative sessions.
- Setting the registry value but forgetting the firewall rule, and then concluding that Remote Desktop is broken.

### Key ideas

- RDP shows a server's desktop on your screen and listens on port 3389. The client is `mstsc.exe`.
- Remote Desktop is off by default. You turn it on deliberately, on each server that needs it.
- Only members of Administrators and Remote Desktop Users may connect. Prefer the second group for people who do not administer the server.
- NLA makes users authenticate before a session is built. Keep it on.
- Reach servers through a VPN or a Remote Desktop Gateway, never by publishing port 3389 to the internet, and restrict the firewall rule to the admin subnet.
- Closing the window disconnects; signing out ends the session.

### Key terms

- **RDP**: the protocol that carries a remote desktop session, on port 3389.
- **NLA**: authentication of the user before the server builds the session.
- **Remote Desktop Users**: the local group whose members may connect by Remote Desktop without being administrators.
- **mstsc**: the built-in Remote Desktop Connection client.
- **Remote Desktop Gateway**: a server role that carries RDP inside HTTPS so servers are not exposed directly.

## Lesson 2: WinRM and PowerShell remoting

Remote Desktop is excellent when a person needs a screen, but it is a clumsy way to ask twenty servers how much free disk space they have. You would open twenty windows, run the same command twenty times, and read twenty answers. **PowerShell remoting** solves this by sending commands rather than pictures: you type a command on your PC, it runs on one or many servers, and the results come back to you as objects. It is the method scripts and automation use, and the way Microsoft itself recommends managing Windows systems. By the end of this lesson you will be able to start an interactive session on a server, run one command on several servers at once, and explain how the connection is authenticated and why it sometimes refuses to work.

### What sits underneath: WinRM

PowerShell remoting runs on **Windows Remote Management (WinRM)**, Microsoft's implementation of an industry standard for managing computers through web-style messages, called WS-Management. The WinRM service on the target server listens for those messages and starts a PowerShell process for each person who connects, running as that person. It listens on **TCP port 5985 for HTTP** and **TCP port 5986 for HTTPS**. Because the session runs as you, everything you may or may not do on that server still applies: a remote command cannot do more than you could do sitting at the keyboard.

Do not let the word HTTP mislead you. Even when the connection uses port 5985, WinRM encrypts everything after the first handshake. What differs between HTTP and HTTPS is how the *server's identity* is proven, which the next section explains.

{{visual:remote-admin-paths}}

The diagram shows the routes from an admin PC to a server. Follow the line labelled with a port number for each method and note that RDP, PowerShell remoting and the remote consoles of lesson 5 each use a different door into the server, which is why each needs its own firewall rule.

### Authentication: Kerberos, NTLM and TrustedHosts

Before commands run, two things must be proved: who you are, and that the server you reached really is the server you meant. In a domain, when you connect by the server's **name**, the default method is **Kerberos**. A domain controller vouches for you to the server and for the server to you, and your password is never sent over the network. This is the best case, and it is why in a domain remoting usually just works.

Two things take you out of that best case. If you connect by **IP address** instead of by name, or you connect to a computer that is not in the domain, Kerberos cannot be used and Windows would have to fall back to **NTLM**, an older method that proves who you are but cannot prove who the server is. By default Windows refuses that fallback for remoting. You then have two options. The better one is to give the server a certificate and connect over HTTPS on port 5986, which proves the server's identity. The other is to add the server to the client's **TrustedHosts** list, which tells PowerShell to stop complaining that it cannot verify the server. Microsoft's documentation is clear that TrustedHosts is not a statement that the host is trustworthy; it only silences the error. For that reason, adding `*` to TrustedHosts, which matches every computer, removes protection you want.

### Who may connect, and the firewall

By default only members of the **Administrators** group can open a PowerShell remoting session. To let someone who is not an administrator in, you change the permissions of the session endpoint, which PowerShell calls a session configuration, using `Set-PSSessionConfiguration`. That is an advanced job, and the safe habit is to start with the default.

Windows Server already has remoting turned on, so a server needs nothing before you connect. Client editions such as Windows 11 do not, and you switch it on with `Enable-PSRemoting`. That command starts the WinRM service, sets it to start automatically, creates a listener and opens the firewall. There is a catch tied to the network profile you met in the networking module. On a network marked **Private** or **Domain** the firewall rule accepts connections from anywhere, but on a **Public** network the rule accepts only connections from the same subnet. If remoting fails from a different subnet to a PC whose network is set to Public, the profile is the first thing to check. You can narrow the rule yourself so that only the admin subnet is accepted.

### Three ways to use it

For **one server, interactively**, `Enter-PSSession -ComputerName HQ-FS01` changes your prompt to show the server's name. Everything you type from then on runs on `HQ-FS01`, until you type `Exit-PSSession`. It feels like a command prompt on the server without a desktop.

For **the same command on many servers**, `Invoke-Command` takes a list of names and a script block, which is the code in curly braces, and runs it on all of them at the same time, collecting the answers. A technician who needs the free space on both servers writes one line instead of two sessions.

For **repeated work with one server**, `New-PSSession` creates a session you can store in a variable and reuse, so you do not pay the cost of setting up a new connection for every command. You close it with `Remove-PSSession`.

### Things that surprise people

Two behaviours catch beginners. First, objects that come back from a remote server are **deserialised**: they are snapshots, with the properties as they were when the command ran, but without the methods that act on a live object. You can read `$service.Status`, but you cannot call `$service.Stop()` on the copy that came back. Run the action inside the remote script block instead.

Second, the **second hop**. Kerberos and NTLM prove who you are to the server without handing the server your password, which is secure, but it also means the server has nothing to present when it connects to a third computer for you. If you remote into `HQ-APP01` and, from there, try to open a file on `HQ-FS01`, the request arrives without your credentials and is denied. The fix is not to switch on an insecure workaround. It is to design for it, for example by running the command directly against the file server, or by using constrained delegation, which Microsoft's documentation describes.

### In practice

- Enable remoting on a computer that does not have it, and confirm it answers. `Test-WSMan` returns the protocol version and product information if the WinRM service on that computer responds:
  ```powershell
  Enable-PSRemoting -Force
  Test-WSMan HQ-FS01
  ```
- Work interactively on one server, then leave. Note that the prompt starts with `[HQ-FS01]` while you are inside:
  ```powershell
  Enter-PSSession -ComputerName HQ-FS01
  Get-Service Spooler
  Exit-PSSession
  ```
- Run one command on several servers at once. Each result has a `PSComputerName` property saying which server it came from:
  ```powershell
  Invoke-Command -ComputerName HQ-FS01, HQ-APP01 -ScriptBlock { Get-Volume | Where-Object DriveLetter }
  ```
- Reuse one connection, then close it:
  ```powershell
  $s = New-PSSession -ComputerName HQ-FS01
  Invoke-Command -Session $s -ScriptBlock { Get-Process | Select-Object -First 3 }
  Remove-PSSession $s
  ```
- Limit the WinRM firewall rule to the admin subnet:
  ```powershell
  Set-NetFirewallRule -DisplayName "Windows Remote Management (HTTP-In)" -RemoteAddress 10.20.40.0/24
  ```
- If a connection fails, test the port: `Test-NetConnection HQ-FS01 -Port 5985`.

### Common mistakes

- Setting `TrustedHosts` to `*` to make an error disappear. That removes the check that you are talking to the right computer.
- Connecting by IP address and then wondering why Kerberos is not used.
- Forgetting that objects returned from a remote session are copies, so they have properties but not live methods.
- Running `Enable-PSRemoting` on a PC with a Public network profile and ignoring the warning.
- Expecting a remote command to reach a file share with your credentials. That is the second hop.

### Key ideas

- PowerShell remoting sends commands, not pictures, and runs on WinRM at ports 5985 (HTTP) and 5986 (HTTPS).
- The traffic is encrypted after authentication even over HTTP. HTTPS with a certificate also proves the server's identity.
- In a domain, connecting by name uses Kerberos. An IP address or a workgroup server needs HTTPS or TrustedHosts.
- By default only Administrators may connect. Windows Server has remoting on; clients need `Enable-PSRemoting`.
- `Enter-PSSession` for one server, `Invoke-Command` for many, `New-PSSession` to reuse a connection.
- The second hop does not work by default, and returned objects are copies.

### Key terms

- **WinRM**: the Windows service and protocol that carries remote management traffic.
- **PowerShell remoting**: running PowerShell commands on other computers over WinRM.
- **Session**: a remote connection you can reuse.
- **Kerberos**: the domain authentication method that proves both the user and the server.
- **TrustedHosts**: a client-side list of computers whose identity errors PowerShell will ignore.
- **Second hop**: a remote session trying to use your credentials to reach a third computer.

## Lesson 3: RSAT tools

Administrators do not sit at the domain controller to create users. They use the same consoles from their own PC, and the consoles talk to the server across the network. The consoles and command-line modules that make this possible are the **Remote Server Administration Tools (RSAT)**. By the end of this lesson you will know what RSAT contains, how to install the pieces you need on a Windows 11 admin PC and on a server, and what must be true before a tool will work.

### What RSAT is, and why it lives on your PC

Every role a Windows server can have comes with its own management tools: Active Directory Users and Computers for the directory, DNS Manager for name resolution, the DHCP console for address leases, Group Policy Management for policy. Those tools are not part of the role itself. They are separate software, and the same tools can be installed on another computer and pointed at the server. RSAT is the name for that collection. It includes Server Manager, MMC snap-ins (the individual tools that plug into the Microsoft Management Console, covered in lesson 5), PowerShell modules and a few command-line tools.

There is a security reason to keep the tools on the admin PC. Every program installed on a server is something that can be attacked, and every person who signs in to a server leaves credentials behind on it. If administrators use consoles from their own PC, the servers stay small and few people log on to them. RSAT gives you the tools only. It does not give you rights, so the account you use still needs permission on the server it manages, and the server must be reachable over the network.

### Installing on Windows 11

On a Windows 10 or 11 PC, each RSAT tool is an optional component called a **Feature on Demand**. Windows keeps it out of the installation until you ask for it, then downloads it. Windows calls the unit that you add a **capability**. The tools work only on the Pro, Enterprise and Education editions of Windows. Home editions cannot install them.

In the interface you open **Settings > System > Optional features**, choose to view or add features, search for the tool, such as **RSAT: Active Directory Domain Services and Lightweight Directory Services Tools**, and install it. The same job in PowerShell is two steps. First you list the capabilities whose names start with `Rsat` and see which are installed. Then you add the one you want by its full name. The names look odd because they carry a version tail, for example `Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0`. After installing, the Active Directory consoles appear in the **Windows Tools** folder, and the `ActiveDirectory` PowerShell module becomes available.

A practical point: Windows normally downloads these components from Windows Update. On a PC that is allowed to get updates only from an internal update server, the installation can fail until the policy for optional components allows the download. If the install stops with an error about not finding the source files, check that policy before anything else.

### Installing on Windows Server

On a server, the same tools are ordinary Windows features, grouped under **Remote Server Administration Tools** in the **Add Roles and Features** wizard. In PowerShell the cmdlet is `Install-WindowsFeature`, and feature names that start with `RSAT-` are the tools, for example `RSAT-AD-Tools` for the Active Directory tools or `RSAT-DNS-Server` for the DNS tools. Installing the tools on a server does not turn it into a domain controller or a DNS server, because installing the *tools* and installing the *role* are separate decisions. This is useful when one management server is used as a jump point for the whole team.

### Managing many servers from Server Manager

With the Server Manager tool installed, you can manage servers as a group instead of one at a time. In **Server Manager**, choose **Manage > Add Servers**, and look up `HQ-FS01` and `HQ-APP01` in Active Directory or by name. Both appear in the **All Servers** list with their status. You can read event logs and service states for all of them together, right-click a server to open PowerShell or start a Remote Desktop session, and add roles to it. Behind the scenes, Server Manager uses the same WinRM connection that the previous lesson described, which is why remote management of other servers works out of the box on Windows Server. Notice also that the consoles behave like local tools: when you open DNS Manager from a client PC you are asked which server to connect to, because the console itself runs on your PC while the work happens on the server.

### What to check when a tool will not connect

Because RSAT depends on the network and on permissions, a failure is nearly always one of four things. The name does not resolve, so the console cannot find the server: check with `Resolve-DnsName`. The server cannot be reached, because a firewall blocks the console's traffic: the next lessons show which ports matter. Your account lacks rights on that server: you will see an access denied message. Or the PC is not in, or cannot reach, the domain, so a domain-based console has nowhere to authenticate. Work through them in that order before you suspect the tool itself.

### In practice

- List what is available and what is installed. `NotPresent` means not installed; `Installed` means it is:
  ```powershell
  Get-WindowsCapability -Online | Where-Object Name -like "Rsat*" | Select-Object Name, State
  ```
- Install the Active Directory tools on the admin PC. A result with `RestartNeeded : False` means you can use them straight away:
  ```powershell
  Add-WindowsCapability -Online -Name "Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0"
  ```
- On a server, add the Active Directory tools without adding the role:
  ```powershell
  Install-WindowsFeature -Name RSAT-AD-Tools -IncludeAllSubFeature
  ```
- Start a console from the Run box with `dsa.msc` (Active Directory Users and Computers) or `dnsmgmt.msc` (DNS Manager), and check that the module is present with `Get-Module -ListAvailable ActiveDirectory`.
- In Server Manager, use **Manage > Add Servers** to put `HQ-FS01` and `HQ-APP01` in one view.

### Common mistakes

- Installing RSAT on every server rather than on the admin PC, which puts extra software and extra sign-ins on the servers.
- Expecting RSAT to work when the PC cannot resolve the server's name or reach the domain.
- Looking for RSAT in **Windows Features** on Windows 11 instead of **Optional features** (or using `Add-WindowsCapability`).
- Trying to install RSAT on a Home edition, which does not support it.
- Running the tools as a normal user and then being surprised that changes are denied.

### Key ideas

- RSAT is the set of consoles, modules and command-line tools for managing server roles from another computer.
- On Windows 10 and 11 Pro, Enterprise and Education, each tool is a Feature on Demand. On Windows Server, they are features named `RSAT-...`.
- RSAT supplies tools, not permissions. You still need rights on the server and a network path to it.
- Server Manager can manage many servers together once you add them.
- Installing a role's tools is separate from installing the role.

### Key terms

- **RSAT**: Remote Server Administration Tools, the consoles and modules for managing servers from another computer.
- **Feature on Demand**: an optional Windows component that is downloaded only when you ask for it.
- **Capability**: the name Windows gives to a Feature on Demand when you manage it in PowerShell.
- **Snap-in**: a single tool that plugs into the Microsoft Management Console.
- **Server Manager**: the console for managing roles, features and many servers from one place.

## Lesson 4: Windows Admin Center

RDP gives you one desktop, PowerShell gives you commands, and RSAT gives you a different console for each role. **Windows Admin Center (WAC)** takes a different approach: it is a single web page where you see all your servers and use the common management tools for any of them. It is free, and it is aimed at the day-to-day work of checking health, reading logs, restarting services, adding storage and installing roles. By the end of this lesson you will know where WAC runs, how it reaches your servers, and how to set it up so that it does not become the easiest way to break into all of them.

### How it works: the gateway

WAC is not installed on each server you manage. It is installed on one computer, the **gateway**, which runs a small web server. You open a browser, go to the gateway's address over HTTPS and sign in. Microsoft Edge and Google Chrome are the supported browsers. When you choose a server in the list, the gateway connects to it and carries out your requests: it uses PowerShell remoting and Windows Management Instrumentation (WMI) over WinRM, the same machinery from lesson 2. The managed servers need no extra software, which is why the previous lesson's setting matters, and why WAC cannot reach a server whose WinRM is switched off or blocked.

There are different places to install the gateway. On a single Windows 11 PC, a **local client** installation is quick and suits one administrator who manages servers from that PC; it opens at `https://localhost:6516`. On a **gateway server**, a Windows Server that people in your organisation can reach with a browser, several administrators share one installation. Microsoft's guidance is not to install it on a domain controller, and not to use it to manage the same server it is installed on.

### What you can do with it

When you add `HQ-FS01`, you get an overview with processor, memory, disk and network use, and then a list of tools down the side: **Files** to browse and copy, **Services** and **Processes**, **Events** for the event log, **Firewall**, **Storage**, **Roles & features**, **Registry**, **Scheduled tasks**, **Updates**, and a **PowerShell** and a **Remote Desktop** tool inside the page. Many of these correspond to the consoles you already know, and for a quick job on one server it is faster to use the page than to open five separate consoles.

WAC is not a replacement for everything. Some jobs, such as editing Group Policy, are still done with the dedicated consoles from RSAT, and anything complicated or repeated across many servers belongs in a script. Think of WAC as a good first stop, and a good tool for people who prefer a graphical page.

### Adding servers and controlling who can use it

You build the server list as **connections**. Choose **Add**, enter the server's name, and WAC checks that it can reach it. You can add servers one by one, search Active Directory, or import a list. The account that WAC uses to talk to the server must have administrative rights on it. By default WAC uses your own sign-in; you can also supply another account for a connection.

Access to the gateway itself is separate from access to the servers, and this is the part that deserves care. The gateway has its own lists of who may use it and who may change its settings, and these can be based on local groups, Active Directory groups or Microsoft Entra ID, with role-based access control for finer rights. A person who can open the gateway and who has administrative rights on a server can manage that server through it, so the gateway holds a path into every server it knows. That makes it a high-value target. Install the gateway on a server that you patch, restrict the people in its access lists to those who need it, and use a certificate your PCs trust so that people are not taught to click through browser warnings, because a warning that is always ignored will not be noticed on the day it matters.

### When a server will not connect

Most connection failures come from the same four checks. The gateway cannot resolve the server's name: test with `Resolve-DnsName`. WinRM is not running on the server or the firewall blocks port 5985: `Test-WSMan` and `Test-NetConnection` show this. The account used has no administrative rights on the server. Or the server is too old: Windows Admin Center needs the PowerShell features from Windows Management Framework 5.1 or newer on Windows Server 2012 and 2012 R2. Notice how the first three repeat what you learned in the previous lessons. WAC is a friendlier face on top of the same plumbing, so troubleshooting uses the same tools.

### In practice

- Install the gateway on a management server or on `ADMIN-PC01`, choosing a certificate your PCs trust where you can. A local-client installation answers on `https://localhost:6516`.
- Browse to the gateway address and choose **Add**. Enter `HQ-FS01`, then `HQ-APP01`. Each appears in the list with its connection status.
- If a server will not connect, check from the gateway computer. `Test-WSMan` returns version information when WinRM answers; `Test-NetConnection` with port 5985 returns `TcpTestSucceeded : True` when the port is open:
  ```powershell
  Test-WSMan HQ-FS01
  Test-NetConnection HQ-FS01 -Port 5985
  ```
- Open the gateway's access settings and give the IT team group access, rather than adding individuals one at a time.
- Use the **PowerShell** tool inside a server's page when you need a quick command and have no console open.

### Common mistakes

- Using an expired or self-signed certificate and teaching users to click through browser warnings.
- Putting the gateway on a PC that is switched off every evening, or on a domain controller.
- Giving everyone gateway administrator rights.
- Treating WAC as a read-only dashboard. Changes you make in it take effect on the server.
- Forgetting that WAC needs WinRM on the managed servers, then blaming WAC when it cannot connect.

### Key ideas

- WAC is a browser-based tool installed once on a gateway, and it manages servers over WinRM with no agent on them.
- It covers common jobs in one page, and does not replace PowerShell or every RSAT console.
- Servers are added as connections, and the account used must be an administrator on the server.
- The gateway reaches every server it manages, so patch it, limit who can use it and use a trusted HTTPS certificate.
- Troubleshooting WAC means checking name resolution, WinRM, the firewall and permissions.

### Key terms

- **Windows Admin Center**: a browser-based management tool for Windows servers and PCs.
- **Gateway**: the computer that runs WAC and connects to the managed servers.
- **Connection**: a server or PC added to WAC.
- **WMI**: Windows Management Instrumentation, an interface for reading and changing system information.
- **Role-based access control**: giving people only the permissions of a defined role.

## Lesson 5: Remote MMC consoles

Long before Windows Admin Center, administrators managed servers with **Microsoft Management Console (MMC)**: Computer Management, Event Viewer, Services, Disk Management and many more. These tools look as if they only manage the computer they run on, but most can be pointed at another computer, so you can read a server's event log or stop its service from your own desk. By the end of this lesson you will be able to connect a console to a remote server, build a saved console for the servers you manage, and, most importantly, diagnose the **RPC server is unavailable** error by knowing what these consoles need from the network.

### What MMC is

MMC is a host window. The tools inside it are **snap-ins**: Event Viewer is a snap-in, so are Services, Device Manager and Disk Management. A console such as **Computer Management** is simply several snap-ins already added together. When you run `mmc` on its own you get an empty frame, and **File > Add/Remove Snap-in** lets you pick which tools to put in it, and for many tools, which computer they should manage. You can save the result as an `.msc` file, which is how Microsoft's own consoles such as `services.msc` and `eventvwr.msc` are made.

### Pointing a console at another computer

There are two ways. In a console such as Computer Management, right-click the top node and choose **Connect to another computer**, then type `HQ-FS01`. Everything beneath the node now refers to that server: its services, its shared folders, its event logs, its disks. When you add a snap-in to your own empty console, the dialog asks whether it should manage **the local computer** or **another computer**, and you enter the server's name there. Be careful with this choice. With several consoles open it is easy to restart a service on the wrong server, so look at the node name at the top of the tree before you act.

### How remote consoles reach the server

This is the part that explains the failures. Remote MMC does not use WinRM. The old consoles were built on a mechanism called **Remote Procedure Call (RPC)**, which lets a program on one computer call a function on another. A client first contacts the server's **RPC endpoint mapper** on **TCP port 135** and asks where the service it wants is listening. The server answers with a port number, picked from a large dynamic range, which for modern Windows is 49152 to 65535, and the client then opens a second connection to that port. Some consoles use **DCOM** or WMI, which are carried by RPC in the same way.

Two consequences follow. First, port 135 on its own is not enough, because the second connection uses a port that varies. A firewall that allows only 135 will let the first request through and block the second, which is a puzzling failure. Windows Firewall solves this with predefined **rule groups** that open exactly what each console needs, rather than leaving you to list port numbers. The groups include **Remote Event Log Management**, **Remote Service Management**, **Remote Volume Management**, **Remote Scheduled Tasks Management** and **Windows Management Instrumentation (WMI)**. Enable the groups on the *server* that match the consoles you want to use. Second, you need an account that is an administrator on that server, and the server's name must resolve, because Kerberos and RPC both need to find the right computer.

### Diagnosing RPC server is unavailable

This error is the most common message you will see, and it is vague on purpose: it means the client could not reach an RPC service, not that the server is down. Work out the cause in a fixed order. First check the name, with `Resolve-DnsName HQ-FS01`; a wrong answer or no answer means you are talking to the wrong place. Then check that port 135 answers, using `Test-NetConnection HQ-FS01 -Port 135`. If that fails, a firewall or the network is blocking you. If it succeeds but the console still fails, the second connection on the dynamic port is being blocked, which almost always means the matching rule group is not enabled on the server, or it is limited to a different subnet than the one you are on. Only after these checks should you look at the server itself.

### Limiting the exposure

These consoles give a lot of control, so the firewall rules for them should not be open to the whole network. When you enable a rule group, restrict its remote addresses to the admin subnet, `10.20.40.0/24`, so that a PC outside it cannot use RPC to talk to the server. Compare this with the other methods you have met. RDP, WinRM and remote MMC are three doors into the same server, and each needs its own rule. For the project, the aim is that all three work from the admin subnet and from nowhere else.

### In practice

- Open Computer Management on your PC, right-click **Computer Management (Local)**, choose **Connect to another computer**, and type `HQ-FS01`. Check that the node now reads `Computer Management (HQ-FS01)` before you change anything.
- Build a custom console. Run `mmc`, then **File > Add/Remove Snap-in**, add **Event Viewer** and **Services**, choose **Another computer** for each, enter `HQ-FS01`, and save the file as `HQ-FS01.msc`.
- Open the needed rule groups on the server and limit them to the admin subnet. Each `Enable-NetFirewallRule` line switches on one group, and the last line narrows the addresses allowed:
  ```powershell
  Enable-NetFirewallRule -DisplayGroup "Remote Service Management"
  Enable-NetFirewallRule -DisplayGroup "Remote Event Log Management"
  Get-NetFirewallRule -DisplayGroup "Remote Service Management" | Set-NetFirewallRule -RemoteAddress 10.20.40.0/24
  ```
- When a console says **RPC server is unavailable**, test the name and the port before changing anything else:
  ```powershell
  Resolve-DnsName HQ-FS01
  Test-NetConnection HQ-FS01 -Port 135
  ```

### Common mistakes

- Enabling every firewall rule group on a server instead of the ones the console needs.
- Allowing RPC from any address instead of the admin subnet.
- Acting on the wrong server because the console is still pointed at another computer.
- Opening only port 135 and expecting the console to work.
- Assuming a blocked console means the server is down, when a firewall rule is the cause.

### Key ideas

- MMC hosts snap-ins, and many snap-ins can manage another computer, which you choose with Connect to another computer or Another computer.
- Remote consoles use RPC and DCOM or WMI, starting on TCP port 135 and then a dynamic port range, not WinRM.
- Enable the matching firewall rule groups on the target server and limit them to the admin subnet.
- You need administrative rights on the target, and its name must resolve.
- For RPC server is unavailable, check the name, then port 135, then the firewall rule groups.

### Key terms

- **MMC**: Microsoft Management Console, the host for management snap-ins.
- **Snap-in**: a single tool that plugs into MMC.
- **RPC**: remote procedure call, the mechanism behind many remote consoles, starting on port 135.
- **DCOM**: a way for programs to call each other across computers, carried over RPC.
- **Rule group**: a set of related Windows Firewall rules that you enable together.
