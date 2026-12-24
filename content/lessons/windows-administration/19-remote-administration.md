# Module 19: Remote Administration

Servers rarely sit next to the people who look after them. They are in a locked server room, in a data centre in another city, or in a virtual machine that has no screen at all. An administrator who could only manage a server by standing in front of it would spend the day walking, so Windows includes several ways to manage computers over the network. This module teaches the five you will use most: Remote Desktop, PowerShell remoting, the Remote Server Administration Tools, Windows Admin Center and remote Microsoft Management Console snap-ins. The examples use a small company with an admin PC called `ADMIN-PC01` and two servers, `HQ-FS01` (a file server) and `HQ-APP01` (an application server), all in the domain `hq.example.com`. The admin workstations are on the subnet `10.20.40.0/24`.

## Lesson 1: Remote Desktop

Some jobs need the full Windows desktop: installing software with a graphical installer, running a console that has no command-line equivalent, or simply looking at what the server shows. **Remote Desktop** lets you do that from another computer. It runs the server's desktop session on the server and sends a picture of it to your screen, while your keyboard and mouse movements travel the other way. By the end of this lesson you should be able to turn Remote Desktop on safely, explain who is allowed to connect and why, connect from an admin PC, and reason about what to check when a connection fails.

### What Remote Desktop is and how a connection works

The protocol behind it is the **Remote Desktop Protocol (RDP)**. A server that accepts connections runs the Remote Desktop Services service and listens on port 3389, using TCP and also UDP, which Windows uses to make the picture smoother when the network allows it. On your admin PC you use the built-in client, `mstsc.exe`, which is called Remote Desktop Connection in the Start menu.

When you connect to `HQ-FS01`, the client contacts port 3389, the two computers agree on how to encrypt the session, and you are asked for credentials. If they are accepted, Windows creates a **session** for you on the server: your own desktop, with your own running programs, that exists on the server and not on your PC. This is the key idea of the whole lesson. The programs you start run on the server, using its processor and memory. Your PC only displays them.

Remote Desktop is **turned off by default**. A server that answers on port 3389 invites anyone who can reach it to try passwords, so Microsoft leaves it closed until an administrator decides otherwise.

### Turning it on, and the two settings that matter

There are two things to do on the server. First, allow remote connections. In the graphical interface that is **Settings > System > Remote Desktop**, or the **Remote** tab of **System Properties**. Second, make sure the firewall lets port 3389 through. Turning the setting on in the interface normally enables the matching firewall rule, but when you script it you do both yourself.

The second setting is **Network Level Authentication (NLA)**. Without NLA, the server builds a session, draws the sign-in screen, and only then asks who you are. That costs memory for every attempt, including attempts from attackers, and it exposes the sign-in screen to attack. With NLA, you must prove who you are *before* the session is created, so unauthenticated visitors cost the server almost nothing and see nothing. Leave it on. The only good reason to turn it off is a very old client that cannot do it, and the right fix is to update that client.

### Who is allowed to connect

Turning Remote Desktop on does not let everyone in. Windows checks the account's membership of two local groups: **Administrators** and **Remote Desktop Users**. Members of either may connect. The second group exists so that you can allow someone to sign in remotely without making them an administrator. A person who needs to run one business application on a terminal server belongs in Remote Desktop Users. Adding them to Administrators would give them control of the whole machine.

On a domain-joined server you normally add a domain group, such as `HQ\Helpdesk`, to the local group once, then manage who is in `HQ\Helpdesk` in Active Directory. That is easier to audit than adding individual people to many servers.

There is also a limit on how many people can be connected at once. Windows Server allows **two simultaneous remote sessions** for administration without any extra licence. A third administrator who tries to sign in will be told that the maximum number of connections has been reached, or will be offered the chance to disconnect somebody else. If many ordinary users need desktops on the same server, you install the Remote Desktop Services role and buy licences for it, which is a later module's subject.

### Connecting, and what "disconnect" really means

You connect with `mstsc /v:HQ-FS01`, or by opening Remote Desktop Connection and typing the name. The `/admin` switch, as in `mstsc /v:HQ-FS01 /admin`, asks for a connection to the server's administrative session, which is what you use to manage the server itself rather than to run applications.

When you finish, **sign out**. Clicking the X on the Remote Desktop window only **disconnects**: the session stays alive on the server with every program and file still open, using memory. It also counts against the two-session limit, and a disconnected session that holds a document open can block another person from editing it. Use Start > your name > **Sign out**, or run `logoff` in the session.

### Keeping Remote Desktop safe

A server reachable by RDP from the internet is attacked within minutes by programs that try common passwords. Never forward port 3389 from your public address to a server. Instead, reach your servers through a **VPN**, or through a **Remote Desktop Gateway**, a server that accepts RDP wrapped in an HTTPS connection and checks a policy before letting you through. On the server itself, limit the firewall rule to the admin subnet, `10.20.40.0/24`, so that even a computer inside the building cannot try the port unless it is an admin workstation.

### In practice

- You are asked to let the help desk sign in to `HQ-FS01`. On the server, turn Remote Desktop on with NLA required, then run this in an elevated PowerShell window:

  ```powershell
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server" -Name fDenyTSConnections -Value 0
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name UserAuthentication -Value 1
  Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
  Add-LocalGroupMember -Group "Remote Desktop Users" -Member "HQ\Helpdesk"
  ```

  The first line sets `fDenyTSConnections` to 0, meaning "do not deny connections". The second sets `UserAuthentication` to 1, which requires NLA. The third enables the built-in firewall rules for Remote Desktop, and the fourth adds the help desk group.
- Before blaming the server, check that the port answers from your PC:

  ```powershell
  Test-NetConnection HQ-FS01 -Port 3389
  ```

  `TcpTestSucceeded : True` means the network path and firewall are fine, so look at accounts and permissions. `False` means the service is off, the firewall is blocking, or the name resolves to the wrong address.
- A colleague says the server "is full". Run `quser /server:HQ-FS01` to list the sessions on it. A line with state `Disc` is a disconnected session that someone forgot to sign out of.

### Common mistakes

- Turning off NLA to make an old client work instead of updating the client.
- Opening the firewall rule to every address instead of the admin subnet.
- Adding everyone to Administrators when Remote Desktop Users would be enough.
- Closing the window instead of signing out, which leaves disconnected sessions consuming the server's two administrative sessions.
- Publishing port 3389 to the internet.

### Key ideas

- RDP shows a session that runs on the server; port 3389 carries it, and the client is `mstsc`.
- Remote Desktop is off by default; enabling it needs a setting and a firewall rule.
- NLA makes users authenticate before a session is built, which protects the server.
- Administrators and Remote Desktop Users may connect; Windows Server allows two administrative sessions at once.
- Sign out to end a session; closing the window only disconnects.
- Reach servers over a VPN or gateway, never straight from the internet.

### Key terms

- **RDP**: the protocol that carries a remote desktop session, on port 3389.
- **NLA**: Network Level Authentication, which checks the user before the session starts.
- **Session**: your own desktop and running programs on the server.
- **Remote Desktop Users**: the local group whose members may connect by Remote Desktop without being administrators.
- **mstsc**: the built-in Remote Desktop client.
- **Remote Desktop Gateway**: a server that lets RDP travel safely over HTTPS from outside.

## Lesson 2: WinRM and PowerShell remoting

Remote Desktop is a good fit when a person needs to look at a screen. It is a poor fit when you must check the same setting on twenty servers: you would open twenty windows, click through each one and probably make a mistake on the fifteenth. **PowerShell remoting** solves this by sending a *command* to another computer instead of a picture, and sending the result back. You can run the same command on many servers at once, put it in a script and run it every night. By the end of this lesson you should understand what WinRM is, how to run commands on one or many remote computers, and how to diagnose the most common failures.

### WinRM, the service underneath

PowerShell remoting runs on **Windows Remote Management (WinRM)**, Microsoft's implementation of an industry standard for managing computers through web requests. WinRM listens on **TCP port 5985** for HTTP and **5986** for HTTPS. The word HTTP can sound alarming, but over a domain the content is still encrypted: when both computers are in the same Active Directory domain, they prove who they are to each other with **Kerberos**, and the messages are encrypted using the keys that come from it. So the port number does not tell you whether the contents are protected.

On **Windows Server**, PowerShell remoting is enabled by default. On **Windows 10 and 11** it is not, so on a workstation you turn it on once with `Enable-PSRemoting -Force`. That command starts the WinRM service, creates a listener and opens the firewall rule.

### Who may connect

To use remoting you need an account that the remote computer lets in. By default the members of the local **Administrators** group qualify, and so do members of **Remote Management Users**, a group that exists so that someone can use remoting without having full administrator rights. Being allowed to connect is not the same as being allowed to do things: what the connected user can then do is still limited by that user's own permissions.

A remote session runs *as you*, on the other computer. You are not logging in with a special account. That is why a missing permission shows up as the same "access denied" you would see sitting at the server.

### Working on one server: Enter-PSSession

The simplest use is an interactive session on one computer.

```powershell
Enter-PSSession -ComputerName HQ-FS01
```

The prompt changes to `[HQ-FS01]: PS C:\Users\jsmith\Documents>`, and from then on every command you type runs on `HQ-FS01`. `Get-Service Spooler` would show the Print Spooler service on the server, not on your PC. When you finish, `Exit-PSSession` returns you to your own computer. It feels like Remote Desktop with only the command line, and it uses a fraction of the bandwidth. If the connection fails, the usual causes are that WinRM is not running on the server, the firewall blocks port 5985, or your account is not in a group that may connect.

### Working on many servers: Invoke-Command

The real power is `Invoke-Command`, which runs a block of code on a list of computers, in parallel.

```powershell
Invoke-Command -ComputerName HQ-FS01, HQ-APP01 -ScriptBlock { Get-Volume | Where-Object DriveLetter }
```

The part in braces is the **script block**: the instructions to run. PowerShell sends it to both servers, each executes it locally, and the results come back to your window with an extra property, `PSComputerName`, that tells you which server produced each line. Connecting to hundreds of servers works the same way. If one server is switched off, PowerShell reports an error for that server only and carries on with the others, so one failure does not stop the whole job. Because the commands run in parallel, the order of the results is not guaranteed, which is another reason to sort by `PSComputerName` when you want a tidy report.

### Sessions you reuse

Each time you use `-ComputerName`, PowerShell builds a connection, uses it and discards it. If you plan to send several commands to the same server, create a persistent session once:

```powershell
$s = New-PSSession -ComputerName HQ-FS01
Invoke-Command -Session $s -ScriptBlock { Get-Service Spooler }
Remove-PSSession $s
```

The session keeps its state between commands. A variable set in one `Invoke-Command` is still there in the next. Remove sessions when you are finished so they do not stay open on the server.

{{visual:remote-admin-paths}}

Follow the paths in the diagram. Each tool starts on the admin PC and reaches the server over a different protocol and port, which is the reason one can work while another is blocked by the firewall.

### Computers outside the domain, and the TrustedHosts trap

Kerberos only works when both computers are in the same domain, or in domains that trust each other. If you connect by IP address, or to a computer in a workgroup, the client cannot verify the server's identity. Windows refuses, with an error that mentions TrustedHosts. There are two correct fixes. You can configure the server to listen over **HTTPS** with a certificate the client trusts, which both proves identity and encrypts traffic. Or, for a lab, you can add the server to the client's **TrustedHosts** list. Putting a name there tells Windows "do not check who this is". Setting it to `*` means "never check anyone", which removes the protection that stops an impostor on the network from answering as your server. Use specific names, and only when you must.

### Two behaviours that surprise beginners

First, the objects that come back from a remote command are **deserialised copies**. They carry the properties the original had, such as a service's `Name` and `Status`, but not the methods. You cannot call `.Stop()` on a service object you received from a remote computer. Instead, send the instruction to the server: `Invoke-Command -ComputerName HQ-FS01 -ScriptBlock { Stop-Service Spooler }`.

Second, the **second hop** problem. Suppose you connect to `HQ-APP01` and, from inside that session, try to read a file on `HQ-FS01`. The attempt fails with access denied, even though your account has permission. By default your credentials are not passed on from the first server to a second one, which protects you if the first server is compromised. Solutions exist, such as running the command from your own PC against each server separately, or setting up constrained delegation, but you should understand why it fails before reaching for them.

### In practice

- A new Windows 11 admin PC cannot connect to servers. Run `Enable-PSRemoting -Force` on it only if you need to connect *to* it. To connect *from* it, no change is needed on the PC. If the target does not answer, test it first:

  ```powershell
  Test-WSMan HQ-FS01
  ```

  A reply that lists a product version means WinRM is working. An error means the service, the listener or the firewall needs attention.
- You want the free space on every file server. Use `Invoke-Command` with the server names as above, then pipe the result to `Sort-Object PSComputerName`.
- The WinRM firewall rule normally allows connections from any address on the Domain and Private profiles, but only from the local subnet on the Public profile. Tighten it to the admin subnet:

  ```powershell
  Set-NetFirewallRule -DisplayName "Windows Remote Management (HTTP-In)" -RemoteAddress 10.20.40.0/24
  ```
- A help desk group needs to restart one service but must not be administrators. Add them to Remote Management Users and then restrict what they can run with a custom session configuration, an advanced feature you can study later.

### Common mistakes

- Setting `TrustedHosts` to `*` to make an error disappear. It disables the check that you are talking to the right computer.
- Forgetting that returned objects are copies, then wondering why a method call fails.
- Forcing `Enable-PSRemoting` to work on a Windows client whose network is set to Public, by adding `-SkipNetworkProfileCheck`, without understanding the risk. Windows refuses by default on a Public network, and the switch opens a rule for the local subnet.
- Expecting a remote command to reach a third computer with your credentials (the second hop).
- Leaving sessions created with `New-PSSession` open.

### Key ideas

- PowerShell remoting sends commands, not pictures, and runs on WinRM at ports 5985 (HTTP) and 5986 (HTTPS).
- It is on by default on Windows Server and must be enabled on Windows clients.
- Kerberos inside a domain proves identity and encrypts the traffic; outside a domain use HTTPS.
- `Enter-PSSession` for one computer, `Invoke-Command` for many, `New-PSSession` to reuse a connection.
- Returned objects are copies without methods, and credentials do not hop to a third computer by default.

### Key terms

- **WinRM**: the Windows service and protocol that carries remote management requests.
- **PowerShell remoting**: running PowerShell commands on other computers over WinRM.
- **Script block**: the code in braces that `Invoke-Command` sends.
- **Session**: a remote connection you can reuse.
- **TrustedHosts**: a client-side list of computers it will connect to without verifying their identity.
- **Kerberos**: the domain protocol that proves identity and provides encryption keys.
- **Second hop**: using a remote session to reach a third computer, which does not pass your credentials on by default.

## Lesson 3: RSAT tools

Active Directory, DNS, DHCP and Group Policy are all managed with their own consoles. A beginner might assume these tools live only on the domain controller and that you must sign in there to use them. In real companies that is considered bad practice: every administrator who signs in to a domain controller adds risk to the most important server in the network, and a domain controller that people use as a workstation is more likely to be slowed down or compromised. Instead, administrators install the same tools on their own PC. These are the **Remote Server Administration Tools (RSAT)**. By the end of this lesson you should be able to explain what RSAT is, install it on a Windows 11 PC and on a server, and confirm that it works.

### What RSAT actually installs

RSAT is a collection of management consoles and PowerShell modules, not a single program. It includes Active Directory Users and Computers, Active Directory Sites and Services, DNS Manager, the DHCP console, Group Policy Management, the Failover Clustering tools, and many more. Each comes with the matching PowerShell module, such as `ActiveDirectory` for the Active Directory cmdlets, so installing the Active Directory tools gives you both `dsa.msc` and `Get-ADUser`.

It is important to understand what RSAT does *not* give you. It gives you the tools, not the power. To change anything you still need an account with permission on the target, such as membership of Domain Admins or a delegated group, and the target server must be reachable on the network. A user without those rights who installs RSAT sees the consoles open and then sees "access denied" on every action.

### Installing RSAT on Windows 10 and 11

On modern client Windows, most RSAT tools are a **Feature on Demand**: an optional piece of Windows that is downloaded when you ask for it. A few, such as the Hyper-V management tools, are ordinary Windows features that you turn on in the **Windows Features** dialog instead. Windows calls each one a **capability**, and it has a name beginning with `Rsat.`. You can add them in **Settings > System > Optional features**, or from an elevated PowerShell window. RSAT installs only on Windows 10 and 11 Pro and Enterprise, not on Home.

First, list the capabilities and their state:

```powershell
Get-WindowsCapability -Online -Name "Rsat*" | Select-Object Name, State
```

Each line shows a name such as `Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0` and a state of `Installed` or `NotPresent`. Then install the one you need:

```powershell
Add-WindowsCapability -Online -Name "Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0"
```

`-Online` means "this running copy of Windows". The command downloads the component from Windows Update, so the PC needs access to it, or to an internal source your company has configured.

### Installing the tools on a server

On Windows Server the tools are ordinary Windows features. You can install the Active Directory tools on a server that is *not* a domain controller with:

```powershell
Install-WindowsFeature -Name RSAT-AD-Tools -IncludeManagementTools
```

`-IncludeManagementTools` makes sure the consoles are included, and not only the module. A server used as a management jump host, where administrators connect by Remote Desktop and then use the tools, is a common design. Server Manager lets you do this with **Manage > Add Roles and Features**, choosing the tools under **Features > Remote Server Administration Tools**.

### Using the tools

After installation, tools appear in the Start menu under **Windows Tools**, or you can start them from the Run box by the name of their console file: `dsa.msc` for Active Directory Users and Computers, `dnsmgmt.msc` for DNS, `gpmc.msc` for Group Policy Management. If you want to check the PowerShell side, run:

```powershell
Get-Module -ListAvailable ActiveDirectory
```

If a row appears, the module is installed. A quick test that you can talk to the domain is `Get-ADDomain`, which should print `hq.example.com` and its details. If it fails with a message that no domain controller can be found, the problem is your network or DNS settings, not the installation.

Server Manager itself is also a remote tool. On a server or on a PC with the tools installed, **Manage > Add Servers** lets you add `HQ-FS01` and `HQ-APP01` to one dashboard, where you can see their status, install roles and open the right tool against each of them. That works on top of the same remoting you met in the previous lesson, so the target server must allow remote management.

### Why this is the better design

Keeping tools on admin PCs rather than on servers has three advantages. There is less software on servers, which means fewer things to patch and fewer ways in. Administrators do not sign in to important servers just to look at something, which also leaves a cleaner audit trail. And the tools for many servers are in one place, so a person manages the whole domain from a single desktop. It also lets you protect the admin PC properly: because it is the one place where powerful tools and credentials meet, you can lock it down, keep it patched, and allow only a few people to use it.

### In practice

- A new administrator joins the help desk and says the Active Directory tools are missing. On their Windows 11 PC, run the `Get-WindowsCapability` command above, find that the AD tools are `NotPresent`, and install them. Then open `dsa.msc` and confirm that it shows `hq.example.com`.
- The tools open but every change says access denied. This is a permissions problem, not an RSAT problem: check the person's group memberships, or whether they started the console as a normal user when their admin account is separate.
- A console reports that the domain cannot be contacted. Check that the PC is joined to the domain or can resolve it through DNS, using `nslookup hq.example.com`.

### Common mistakes

- Installing RSAT on every server rather than on the admin PC.
- Expecting RSAT to work from a PC that is not on the domain and cannot resolve the server's name.
- Looking for the Active Directory, DNS or DHCP tools in the **Windows Features** dialog on Windows 11, when they are in **Optional features** or installed with `Add-WindowsCapability`.
- Running tools with a normal account and wondering why changes are refused.

### Key ideas

- RSAT is the set of management consoles and PowerShell modules for roles such as Active Directory, DNS, DHCP and Group Policy.
- On Windows 10 and 11 most tools are a Feature on Demand (capability); on Windows Server they are Windows features.
- RSAT supplies the tools, not the permission: you still need rights on the target and network access to it.
- Managing from an admin PC keeps extra software and extra sign-ins off the servers.

### Key terms

- **RSAT**: Remote Server Administration Tools, the consoles and modules for managing servers from another computer.
- **Feature on Demand**: an optional Windows component downloaded when needed.
- **Capability**: the name Windows gives to a Feature on Demand in commands such as `Add-WindowsCapability`.
- **Module**: a package of PowerShell commands, such as `ActiveDirectory`.
- **Snap-in**: a tool that plugs into the Microsoft Management Console.

## Lesson 4: Windows Admin Center

With RSAT you install several tools, each in its own window with its own design. With PowerShell you must remember commands. **Windows Admin Center (WAC)** takes a third approach: one web page that shows all of your servers, with the common administration jobs built in. It is free from Microsoft, it runs in your browser, and it does not need to be installed on the servers you manage. By the end of this lesson you should understand how WAC is built, what you can do with it, how to connect a server, and why its own security needs care.

### How WAC is built

WAC has a **gateway**: a Windows computer on which you install the WAC software. People do not run anything on their own PC beyond a browser. They open the gateway's address, for example `https://wac.hq.example.com`, and sign in. The gateway then connects outwards to each server you have added and carries out the work. For most tasks it does this over **WinRM**, the same service as PowerShell remoting, so the managed server needs remoting enabled and reachable from the gateway.

This design matters for two reasons. You do not install anything on `HQ-FS01` or `HQ-APP01` to manage them. And everyone shares the same list of servers, so a new administrator opens the page and sees them all.

### What you can do with it

After you add a server as a **connection**, a menu of tools appears down the left side. The tools cover the daily jobs: an overview with processor, memory and disk use; files, where you can browse and copy; services, processes and events; the firewall; storage and volumes; installed roles and features; scheduled tasks; and a PowerShell window and a remote desktop view inside the browser. Many of these do what the classic consoles do, in a simpler layout and with the numbers on the overview page updating as you watch.

WAC does not replace everything. Detailed Group Policy editing, for example, still needs the Group Policy Management console from RSAT, and some roles have features that WAC does not show. Think of WAC as a good first stop for server health and routine changes, with RSAT and PowerShell for the rest. Changes you make in it are real: stopping a service in WAC stops the service on the server.

### Adding servers

Open WAC, select **Add**, and choose **Servers**. Type `HQ-FS01` and select **Add**. WAC contacts the server and, if the connection works, the server appears in the list. You can import many servers at once from a text file with one name per line. If a server shows an error, the gateway cannot reach it over WinRM, or the signed-in account has no rights there. You can test the same path yourself from the gateway with PowerShell:

```powershell
Test-WSMan HQ-FS01
Test-NetConnection HQ-FS01 -Port 5985
```

If the first succeeds and the second reports `TcpTestSucceeded : True`, WinRM is healthy. If not, enable remoting on the server or open the firewall rule for the gateway's address.

### Who may use the gateway

There are two layers of access, and beginners often mix them up. The first is who may open the **gateway**. WAC has two gateway roles: **gateway users**, who may connect and manage servers through the gateway, and **gateway administrators**, who also decide who gets access and how people sign in. Until you define access groups in WAC, these roles follow each person's Windows account access to the gateway computer. The second layer is what that person may do on each **server**: the gateway uses the person's own credentials, so a user without administrator rights on `HQ-FS01` can open WAC but cannot manage that server by default. Give access to both layers deliberately.

### Protecting the gateway

A gateway that can administer every server is as sensitive as a domain controller. If an attacker takes it over, they gain a route to all the servers. So patch it as you would a critical server, limit who may reach its web page to the admin subnet, and require HTTPS. During installation WAC offers a self-signed certificate, which is suitable for a test. On a production network, use a certificate from your company's certificate authority so that browsers trust it. Teaching colleagues to click past a certificate warning teaches them to ignore the very warning that would one day catch a fake site.

Place the gateway on a server that is switched on whenever administrators might need it, not on a laptop that is closed every evening. When it is down, so is your central tool.

### In practice

- You install WAC on `HQ-MGMT01` in gateway mode on port 443 using a certificate from the internal CA. Administrators browse to `https://hq-mgmt01` and add `HQ-FS01`.
- `HQ-APP01` shows "Unable to connect". From the gateway run `Test-WSMan HQ-APP01`. It fails, so on the server run `Enable-PSRemoting -Force` and re-add it.
- A trainee should look at disk space but not change anything. Do not make them an administrator of the gateway. Their rights on each server decide what they can change, so give them none, and they can only see what a standard user can see.
- You need to restart a service on `HQ-FS01` quickly. In WAC choose the server, then **Services**, find the service and select **Restart**. The PowerShell tool inside WAC is the alternative if you prefer a command.

### Common mistakes

- Using a self-signed certificate in production and teaching staff to ignore browser warnings.
- Putting the gateway on a PC that is switched off each evening.
- Giving everyone gateway administrator rights.
- Treating WAC as a read-only dashboard when its changes take effect on the server.
- Forgetting that the managed server must accept WinRM from the gateway.

### Key ideas

- WAC is a free browser-based tool, installed once on a gateway, that manages many servers without agents on them.
- The gateway uses WinRM, so remoting must work between gateway and server.
- It covers common jobs, but does not replace RSAT or PowerShell for everything.
- Access has two layers: who may open the gateway, and what each person may do on each server.
- The gateway holds access to every server, so patch and protect it, and use a trusted HTTPS certificate.

### Key terms

- **Windows Admin Center**: a browser-based management tool for Windows servers and PCs.
- **Gateway**: the computer that runs WAC and connects to the managed servers.
- **Connection**: a server or PC added to WAC.
- **Gateway administrators**: the role that decides who may use the gateway and how they sign in.
- **Certificate authority**: the service that issues certificates the network's computers trust.

## Lesson 5: Remote MMC consoles

Before PowerShell, Remote Desktop and WAC, administrators managed servers from **Microsoft Management Console (MMC)**, and the same tools remain in use today. Computer Management, Event Viewer, Services, Disk Management and Task Scheduler are all **snap-ins**, which are individual tools hosted inside MMC. Most of them can be pointed at another computer, so you can read the event log of `HQ-FS01` or restart a service on it without leaving your desk. This lesson explains how that works, what it needs from the network, and how to diagnose the common failure, "The RPC server is unavailable". By the end you should be able to connect a console to a remote server and fix the firewall if it refuses.

### What a snap-in is

MMC is an empty window that can hold tools. A tool added to it is a snap-in, and a saved collection of snap-ins is a file ending in `.msc`. When you run `services.msc` you are opening MMC with the Services snap-in already loaded. Many snap-ins have a target: by default **the local computer**, but changeable to another computer. In Computer Management you right-click **Computer Management (Local)** and choose **Connect to another computer**. When you add a snap-in manually in your own console, a dialog asks whether it should manage the local computer or **another computer**, where you type the name.

### How the connection is made

This is the part that differs from PowerShell remoting. Remote MMC consoles generally do not use WinRM. They use older Windows mechanisms: **remote procedure call (RPC)** and **Windows Management Instrumentation (WMI)**, which itself is built on **DCOM**. The details differ by snap-in, but the pattern is the same. Your PC first contacts the **RPC endpoint mapper** on the target at **TCP port 135**. The mapper replies with the dynamic port on which the real service is listening. Your PC then reconnects to that second port, which on modern Windows is in the range 49152 to 65535.

That two-step design explains why a rule that opens only port 135 is not enough. A simple firewall that allows 135 but blocks the dynamic range lets the first step succeed and breaks the second, and the console hangs or fails. Windows solves this with predefined **rule groups** that open exactly what each tool needs.

### The rule groups

On the server, enable the group for the snap-in you want to use:

| Console feature | Firewall rule group on the target |
| --- | --- |
| Event Viewer | Remote Event Log Management |
| Services | Remote Service Management |
| Disk Management | Remote Volume Management |
| Task Scheduler | Remote Scheduled Tasks Management |
| WMI-based tools and Computer Management information | Windows Management Instrumentation (WMI) |

Enable only the ones you need, and limit them to your admin subnet. A group that is on for every address lets any computer on the network try RPC against the server. Each group is a bundle of firewall rules, so enabling it opens port 135 and the program-specific rules that let the matching service answer on its dynamic port. You can list what a group contains with `Get-NetFirewallRule -DisplayGroup "Remote Service Management"`, which is a good habit before you enable anything you do not recognise. In a domain, administrators usually set these rules once with Group Policy so that every new server starts with the same settings instead of being fixed by hand.

### Permissions and names

Opening the port is only half of it. The account you run the console under must be an administrator on the target, or hold the particular permission for that task. And the name you type must resolve: `HQ-FS01` must resolve in DNS to the right address, and the Kerberos checks expect you to use the computer's proper name, not an alias or an IP address. If you connect by IP, Windows may fall back to older NTLM authentication, which is weaker and often blocked.

### Building your own console

Typing the server name every time is tedious, so administrators build **custom consoles**. Run `mmc`, choose **File > Add/Remove Snap-in**, add **Event Viewer** and **Services**, tell each one to manage `HQ-FS01`, and use **File > Save As** to keep it as `HQ-FS01.msc`. Next time you double-click the file, both tools open already pointed at the server. You can add several servers to the same console, a tidy way to keep a whole tier of machines together. Give each snap-in a clear name in the tree, because two Event Viewers that both say "Event Viewer" invite you to read or change the wrong server's data. Store the saved file in a folder only administrators can read, since it records the names of your servers.

### Where remote MMC fits today

PowerShell and WAC are usually the better choices for modern, repeatable work, and they use fewer ports. But MMC consoles remain valuable. Some snap-ins have no equivalent anywhere else, and many administrators find them fastest for a single glance. Knowing how they connect lets you troubleshoot them, which is the more common reason you will need this lesson. Many support articles and older scripts assume these consoles, and the same RPC and WMI traffic is used by monitoring tools and backup software, so a firewall problem you solve here often explains other mysterious failures. When a task can be done in more than one way, choose the one whose network requirements you can explain to the firewall team: WinRM needs one or two known ports, while RPC needs the endpoint mapper and a wide dynamic range.

### In practice

- You want to see why `HQ-FS01` rebooted. On your PC, open `eventvwr.msc`, choose **Action > Connect to Another Computer**, and enter `HQ-FS01`. If it says **RPC server is unavailable**, work through these steps.
- First test the name: `Resolve-DnsName HQ-FS01`. A wrong or missing address is the cause surprisingly often.
- Then test the endpoint mapper port: `Test-NetConnection HQ-FS01 -Port 135`. If it fails, a firewall is blocking the connection or the server is down.
- If the port answers, the rule group is probably off on the server. On `HQ-FS01`, run:

  ```powershell
  Enable-NetFirewallRule -DisplayGroup "Remote Event Log Management"
  Get-NetFirewallRule -DisplayGroup "Remote Event Log Management" | Set-NetFirewallRule -RemoteAddress 10.20.40.0/24
  ```

  The first line turns the rules on. The second narrows them to the admin subnet.

### Common mistakes

- Enabling every firewall rule group on a server instead of the ones the console needs.
- Allowing RPC from any address rather than the admin subnet.
- Opening port 135 only and forgetting the dynamic ports.
- Connecting by IP address and then being surprised by authentication failures.
- Changing the wrong server because the snap-in was still pointed at the local computer.
- Assuming that a blocked console means the server is down.

### Key ideas

- Snap-ins run inside MMC, and many can manage another computer.
- Remote consoles use RPC and WMI, starting at TCP 135 and moving to a dynamic port, not WinRM.
- Each snap-in needs its own firewall rule group enabled on the target, ideally limited to the admin subnet.
- You need administrator rights on the target and a name that resolves in DNS.
- Saved `.msc` files keep your usual servers one double-click away.

### Key terms

- **MMC**: Microsoft Management Console, the host for management snap-ins.
- **Snap-in**: a single tool that plugs into MMC.
- **RPC**: remote procedure call, the mechanism behind many remote tools, which starts at port 135.
- **Endpoint mapper**: the service on port 135 that tells the client which dynamic port to use.
- **WMI**: Windows Management Instrumentation, an interface for reading and changing system information.
- **DCOM**: the older Windows technology that carries WMI and some consoles over RPC.
