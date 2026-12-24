# Module 22: Windows Server Deployment

## Lesson 1: Windows Server editions and when to use each

Before anyone installs a server, someone has to decide which version of Windows Server to buy. That decision is the **edition**, and it controls what the server can do, how many virtual machines you may run on it and how much it costs. Picking the wrong one is not a technical failure you can patch. It is a licensing problem you pay for, so administrators are often asked to help make the choice. By the end of this lesson you should be able to read a short description of a project and say which edition fits, what else has to be licensed, and how to check what a server is running.

### The problem the editions solve

Imagine a company with a headquarters and a small branch office. At headquarters it wants one server to share files, and a second to run a handful of test machines. At the branch it wants a server for a few local users. The three jobs differ a lot in size, yet all of them run Windows Server. Microsoft sells different editions so that a small job does not pay for features only a very large job needs. The edition is chosen when you buy the licence, and it decides which features are switched on.

### The two editions you will meet most

For most organizations the real choice is between **Standard** and **Datacenter**. They contain nearly the same operating system. Almost every role you will learn in this path, including file sharing, DNS, DHCP, Active Directory, IIS and Hyper-V, works in both. The differences are in virtualization rights and in a few advanced storage and networking features.

**Virtualization rights** are the main difference. A **virtual machine**, or VM, is a software-made computer that runs on a physical host. A licence for Windows Server on the host also covers the copies of Windows Server running inside the VMs on that host, up to a limit. According to Microsoft's comparison, Standard covers two virtual machines per licensed host, while Datacenter covers an unlimited number. The same limit shows up for containers that run in their own isolated Hyper-V wrapper: two on Standard, unlimited on Datacenter.

The advanced features follow the same split. Datacenter includes **Storage Spaces Direct**, which pools the disks of several servers into one shared storage system, and it removes the size limit on **Storage Replica**, which copies a volume to another server so a failure at one site does not lose data. Standard includes Storage Replica too, but only for one partnership and one volume of up to 2 TB. If your project needs neither, those features give you nothing, and Standard is enough.

A third variant, **Datacenter: Azure Edition**, runs in Azure and on Azure Local rather than on ordinary hardware. It adds features such as hotpatching, which installs security updates without a restart by patching the code of running programs in memory. Hotpatching is built into the Azure Edition. For Windows Server 2025, Microsoft also offers it for Standard and Datacenter servers that you connect to Azure through Azure Arc. You will mostly meet the Azure Edition when you work with cloud servers.

There is also **Windows Server Essentials**, a reduced edition for very small businesses with strict limits on how many users and devices it can serve. It is usually sold already installed on new hardware. Check the current terms before you recommend it.

### How a Windows Server is licensed

Choosing an edition is half of the licensing. The rest is two more parts that beginners often forget.

First, the server itself is licensed **per core**, which means per processor core in the physical host. Microsoft sets a minimum number of core licences for each server, and sells them in packs, so you buy for the host's cores and not for the number of VMs. Work out the cores first, then compare. Because the licences cover the host, a host with many VMs can make the unlimited Datacenter edition cheaper than several Standard licences stacked on the same host.

Second, every user or device that connects to the server needs a **Client Access License**, or **CAL**. A CAL is not a copy of the software. It is permission for a person or a device to use the services of a server. The Windows Server comparison table lists the maximum number of users as "based on CALs", which tells you that the limit is a licence limit and not a technical one. A server can be installed and running perfectly well and still be out of compliance because nobody bought the CALs.

Licence rules change between releases, so treat the numbers here as the shape of the problem and read Microsoft's current licensing guide before you buy.

### Evaluation copies

Microsoft offers a free **evaluation** version of Windows Server that you can download and install without a key. It works fully for a limited period and then starts shutting down on a schedule until it is activated. An evaluation copy is the right choice for learning and for a lab, because you can make as many mistakes as you like at no cost. It is the wrong choice for a production server: the expiry date arrives on a day nobody remembers, and the server goes down in the middle of the working week.

### Changing edition later

You can move a server up from one edition to another of the same release, for example from Standard to Datacenter, with a conversion command and a product key. You cannot go the other way without reinstalling. The reason is that the installed system keeps the features of the higher edition, and the licence for them would no longer apply. Plan for the larger edition up front if you think the server may grow into it. Do not assume you can undo the choice.

### In practice

You are asked to confirm what a server in the headquarters rack is running before an audit.

On the server, PowerShell can report the edition:

```powershell
Get-ComputerInfo | Select-Object WindowsProductName, WindowsEditionId
```

This returns a table with the product name, such as Windows Server 2025 Datacenter, and a short edition identifier such as `ServerDatacenter`. If you only have the older command prompt, `systeminfo` prints similar details:

```cmd
systeminfo | findstr /B /C:"OS Name" /C:"OS Version"
```

`findstr /B` keeps only the lines that start with the text you give, so you see just the product name and build number instead of a page of output.

Then use a simple rule of thumb to answer the follow-up question about what to buy for the new test host. One or two Windows VMs on a host fit Standard. Many VMs on one host usually make Datacenter the better value. Write the host's core count, the expected VM count and the number of users next to your recommendation, so the person who approves the purchase can see the reasons.

### Common mistakes

- Buying Datacenter for a server that only shares files, and paying for virtualization rights nobody uses.
- Buying Standard for a host that will run many VMs, then discovering the licence only covers two.
- Installing the server and forgetting the CALs, so the server works but is not licensed for its users.
- Leaving an evaluation copy in production until it starts to shut itself down.
- Assuming a Datacenter licence can be downgraded to Standard without a reinstall.

### Key ideas

- The edition decides features and virtualization rights, not how the server is installed.
- Standard covers two VMs per licensed host. Datacenter covers an unlimited number and adds Storage Spaces Direct and unlimited Storage Replica.
- Licensing has two parts: per core for the server, and CALs for the users or devices that connect.
- An evaluation copy is for learning and labs, never for production.
- You can convert up to a higher edition. Going down means a reinstall.

### Key terms

- **Edition**: a version of Windows Server with its own feature set and licence terms.
- **Virtual machine (VM)**: a software-made computer that runs on a physical host.
- **Per-core licensing**: counting the server licence by the processor cores in the host.
- **CAL**: a Client Access License, the permission a user or device needs to use a server.
- **Evaluation copy**: a free, time-limited trial version.

## Lesson 2: Server Core vs Desktop Experience

When you start the Windows Server installer it asks a second question after the edition: how much of Windows do you want? One answer gives you the familiar desktop, with a Start menu, a taskbar and graphical tools. The other gives you a screen of text. This lesson explains what each option really contains, what you give up with the smaller one, how you manage it, and how to decide.

### The two installation options

The first option is **Server with Desktop Experience**, usually just called Desktop Experience. It looks like the Windows you already know, so you can open Server Manager, Event Viewer and File Explorer with the mouse.

The second is **Server Core**. Microsoft's description is a minimal installation option, available for both the Standard and Datacenter editions. Server Core leaves out the graphical shell. When you sign in you do not see a desktop at all: you see a command window and, on current versions, a text menu called `sconfig`. The server runs the same services as it would with a desktop, and your users cannot tell which one they are connecting to. Only the administrator notices.

Because the desktop is not installed, a lot of tools are not there either. Microsoft's list shows that Server Core has no Server Manager, no Microsoft Management Console (`mmc.exe`), no Event Viewer window, no Control Panel, no File Explorer and no `mstsc.exe` remote desktop client. Some tools remain: PowerShell, the command prompt, Task Manager, `regedit`, `diskpart` and `wevtutil`, which reads event logs from the command line.

### Why you would choose Server Core

Every piece of software on a server is something that can contain a flaw, needs a patch, and might be used by an attacker. Server Core installs fewer pieces, so there is **less to attack and less to patch**. Fewer updates also means fewer restarts, and fewer restarts mean less downtime. It uses less disk space and memory, which matters when you run many VMs on one host and every gigabyte is multiplied by the number of guests.

Core also removes the temptation to use the server as a workstation. Nobody opens a web browser on a Server Core machine, because there is no browser. That sounds like a small thing, yet browsing the internet from a server is how a surprising number of servers become infected.

Many roles run happily on it: Active Directory domain controllers, DNS, DHCP, file servers, Hyper-V and IIS. A few things need the desktop, notably older applications whose installers or management tools are graphical. If a vendor says its product needs a desktop, believe the vendor and choose Desktop Experience for that server.

### How you manage a server with no desktop

An administrator manages Server Core in three ways, and the same three work for Desktop Experience servers too.

The first is **locally with `sconfig`**, the Server Configuration tool. It is a numbered text menu for the first jobs after installation: joining a domain, renaming the computer, adding a local administrator, configuring remote management and Remote Desktop, setting up the network adapter, choosing how updates are installed, and restarting. You type a number and press Enter. Microsoft notes that `sconfig` works when you are signed in locally or connected through Remote Desktop, but not from a remote PowerShell session, so it is an on-the-console tool.

The second is **PowerShell**. Everything `sconfig` does can also be done with PowerShell commands, and many things it cannot do. From your own computer you connect to the server and run commands there. Module 19 covered PowerShell remoting, and the next lessons of this module use the same commands.

The third is **graphical tools run from another machine**. You install Remote Server Administration Tools or use Windows Admin Center on your own computer, add the server by name and click as you would on a local server. This is how most administrators work: the server has no desktop, but the administrator does.

### A decision you make once

You make this choice during installation, and you have to live with it. Microsoft's upgrade guidance says that switching from Server Core to Desktop Experience, or the other way round, during an in-place upgrade is not supported, and it documents no way to convert an installed server. Plan on reinstalling if you change your mind. That is the main reason to think before you click. A server that begins as Desktop Experience "just for now" tends to stay that way for years, carrying a larger attack surface the whole time.

For a learner there is an easy compromise. Use Desktop Experience on your first lab server to find your way around, then build your next server as Server Core and do everything with PowerShell. The commands and role names are identical, so little of what you learn is wasted.

### In practice

Suppose you have installed a Server Core machine for the branch office and signed in for the first time. A window shows the `sconfig` menu. You choose the numbered options to set the computer name and the network, and you choose the Remote Desktop option so you can reach it from your desk. When you finish, you exit to the command line.

If you close the menu by accident, you are left at a plain prompt that looks as though something broke. Nothing did. Start the menu again:

```cmd
sconfig
```

To confirm which option a server was installed with, ask the registry. The `InstallationType` value is `Server Core` on Server Core and `Server` on Desktop Experience:

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' | Select-Object InstallationType
```

Once remote management is on, from your own computer you can open a text session on the branch server:

```powershell
Enter-PSSession -ComputerName BR-FS01
```

The prompt changes to `[BR-FS01]: PS C:\>`. Every command you type now runs on that server until you type `exit`.

### Common mistakes

- Choosing Desktop Experience out of habit, then leaving the larger attack surface in place for years.
- Choosing Server Core for a team that has never used PowerShell, and then having no way to fix a simple problem.
- Installing an application that needs a desktop on Server Core, and only finding out when the installer fails.
- Closing `sconfig` and thinking the server has crashed.
- Planning to "switch later" when Microsoft documents no supported way to switch.

### Key ideas

- Both options run the same roles. They differ in whether the desktop and its graphical tools are installed.
- Server Core has a smaller footprint, less to patch and a smaller attack surface.
- You manage Server Core with `sconfig` on the console, PowerShell, and graphical tools from another computer.
- Microsoft documents no supported way to switch an installed server between the two options. Reinstall to change.
- Choose Desktop Experience only when an application or a team really needs it.

### Key terms

- **Server Core**: the installation option with no desktop, managed by command line or from another computer.
- **Desktop Experience**: the installation option with the full graphical desktop and tools.
- **sconfig**: the text menu on a server for basic setup tasks.
- **Attack surface**: everything on a system that an attacker could try to exploit.
- **Remote Server Administration Tools (RSAT)**: graphical administration tools you install on a client computer to manage servers.

## Lesson 3: Set a static IP, DNS servers and hostname

A newly installed server has a random name such as `WIN-7K2Q9FD3LMP` and an address handed out by whatever DHCP server happened to answer. Neither is acceptable for a server that other people depend on. This lesson follows one server, a file server called `HQ-FS01`, from that default state to a finished network configuration, and explains each setting so you know what breaks if you get it wrong.

### Why a server needs a fixed name and address

Computers on a network find each other by address, and people find them by name. When a workstation opens `\\HQ-FS01\Sales`, it first asks a **DNS server** to turn the name `HQ-FS01` into an address, and then it connects to that address. If the server's address changes overnight, the DNS record may point at a machine that is no longer there, and every shortcut, mapped drive and application setting that uses the name stops working until someone repairs the record.

Workstations are happy with changing addresses because nobody connects to them. Servers are the opposite: other devices connect to them. So a server gets a **static IP address**, one that you type in by hand and that never changes.

{{visual:static-server-address}}

In the diagram, follow the first request. A workstation asks the company DNS server for `HQ-FS01` and is told `10.0.10.21`. It then connects to the file server at that address. Later, find the line that leaves the server through the default gateway `10.0.10.1`: that is how the server reaches the internet and other networks.

### The four settings that make an address work

A server's address is really four settings that must agree with each other.

The **IP address** identifies the server. For `HQ-FS01` it is `10.0.10.21`. The **subnet mask**, or its shorter form the **prefix length**, says how much of the address names the network and how much names the device. `255.255.255.0` and `/24` mean the same thing: the first three numbers, `10.0.10`, identify the network, so everything from `10.0.10.1` to `10.0.10.254` is on the same local network.

The **default gateway** is the router on that network that handles anything outside it. When the server wants to talk to an address outside `10.0.10.0/24`, it sends the traffic to the gateway, `10.0.10.1`, and the router passes it on. If the gateway is wrong or missing, the server works fine with its neighbours but cannot reach anything beyond them, a very confusing symptom.

The **DNS servers** are where the server sends its own name questions. In a company that uses Active Directory, point servers at the company's own DNS servers, here `10.0.10.10` and `10.0.10.11`, and not at a public resolver. Active Directory depends on special DNS records that only the company's servers hold. A server that asks a public DNS server for them gets "does not exist" and cannot find its domain.

Before you type anything, write the plan down: the name, the address, the gateway and the DNS servers, and check that the address is not already used and not inside the range the DHCP server hands out. If the address is also given to another device, both lose connectivity at random, and the problem is hard to trace.

### Choosing a hostname

The **hostname** is the computer's name. A short, regular scheme makes a rack of servers readable: `HQ-FS01` means headquarters, file server, number one. Windows limits computer names to 15 characters, because of the older NetBIOS name format that still exists underneath. Use letters, digits and hyphens. A name made only of digits is not allowed. Changing the name requires a restart, and for a domain-joined machine it also changes its account in the domain, so choose a good name before you join.

### Doing it with PowerShell

First look at the adapters and note the **alias** of the one you want to change, such as `Ethernet`:

```powershell
Get-NetAdapter
```

Turn off DHCP on that adapter, and then give it the address, prefix length and gateway. (`New-NetIPAddress` also turns DHCP off on an interface where it is enabled, so the first command makes the change explicit rather than being strictly required.)

```powershell
Set-NetIPInterface -InterfaceAlias "Ethernet" -Dhcp Disabled
New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 10.0.10.21 -PrefixLength 24 -DefaultGateway 10.0.10.1
```

`Set-NetIPInterface` stops the adapter from asking DHCP for an address. `New-NetIPAddress` then adds the static address you chose. The gateway is part of the same command, because the gateway and the address belong together.

Set the DNS servers, preferred first:

```powershell
Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.0.10.10, 10.0.10.11
```

Rename the computer and restart in one step. On a computer that is already joined to a domain, `Rename-Computer` also needs `-DomainCredential` with an account allowed to rename computers:

```powershell
Rename-Computer -NewName HQ-FS01 -Restart
```

On Server Core you can do the same jobs from the `sconfig` menu, which asks you the same questions one at a time.

### Checking your work

After the restart, check the result in two ways. `Get-NetIPConfiguration` shows the address, gateway and DNS servers per adapter in one tidy listing, and `ipconfig /all` in a command prompt shows the same facts plus whether DHCP is enabled. Then prove each part works by using it:

```powershell
Test-Connection 10.0.10.1
Resolve-DnsName HQ-FS01
```

The first sends test packets to the gateway and shows whether the network side works. The second asks the configured DNS server for a name and shows whether name resolution works. If the first succeeds and the second fails, the problem is the DNS setting, not the cable.

### In practice

You are setting up a new file server over a remote session. The danger is that the address you are connected through is the address you are about to change. When you set the new address, your session drops, and you may not be able to reconnect if you typed it wrongly. Work from the server's console or a virtual machine console, not through the connection you are changing, or change the settings in a way you can undo, and keep the old address documented.

If a colleague reports that they can open the file server by address but not by name, you already know where to look: the DNS records and the DNS servers on the client, not the server's gateway.

### Common mistakes

- Typing the wrong gateway or prefix length, so the server works locally but cannot reach other networks.
- Leaving the DNS servers blank, or pointing a domain-joined server at a public DNS server.
- Choosing an address inside the DHCP scope, so DHCP later gives it to another device.
- Changing the address of the adapter you are connected through and losing the session.
- Giving a server a name longer than 15 characters or one that is hard to read in a list.

### Key ideas

- Servers need a fixed name and a static address because other devices connect to them.
- A complete setup is four settings that agree: address, prefix length, default gateway and DNS servers.
- Domain-joined servers use the company's own DNS servers.
- A hostname is limited to 15 characters, and renaming needs a restart.
- Check with `Get-NetIPConfiguration`, then test the gateway and name resolution separately.

### Key terms

- **Hostname**: the name of a computer on the network.
- **Static IP address**: an address set by hand that does not change.
- **Prefix length**: the number of network bits in an address, such as `/24`.
- **Default gateway**: the router a computer uses to reach other networks.
- **DNS server**: a server that answers questions about names and addresses.
- **DHCP**: the service that hands out addresses automatically.

## Lesson 4: Install roles and features with Server Manager

A freshly installed Windows Server is a blank operating system. It starts, it has a network address and it can be managed, but it does not yet do a job for anyone. You decide what it will be by installing roles and features. This lesson explains what the two words mean, how the Server Manager wizard works, and how to do the same work faster and more safely with PowerShell.

### Roles and features

A **role** is the main job a server performs for other computers: file server, DNS server, DHCP server, web server, domain controller. A role installs the software, adds the services and opens what is needed for that job. A **feature** is a supporting capability that is not a job on its own: a backup tool, a remote management tool, a clustering component. A role often has **role services**, optional pieces of it. The File Server role, for example, has separate services for deduplication, branch caching and others.

The reason Windows works this way is to keep servers small. Everything Windows Server can do is stored on disk, but none of it runs until you add it. A server that is only a file server runs only the file server software, so it has fewer services to patch and fewer ports open. This is the same idea as choosing Server Core in the last lesson, applied one level down.

### How the wizard works

**Server Manager** is the administration console that opens by default when you sign in to Desktop Experience. Choose Manage, and then Add Roles and Features. The **Add Roles and Features Wizard** walks through a fixed series of pages:

1. The installation type: a role-based or feature-based installation on a server, which is what you normally want.
2. The destination server. You can choose the local server or another server you have added to Server Manager, so you can install roles on remote machines without signing in to them.
3. The roles. Tick the role you want. If it needs other pieces, the wizard shows them in a box and offers to add them. The option to include the **management tools** is usually worth accepting, because it installs the consoles you need to administer the role.
4. The features, for anything extra.
5. A confirmation page that lists everything about to be installed, and an option to restart automatically.

Read the confirmation page. It is the only place that lists what you are actually about to change. Ticking the automatic restart option is only safe when nobody is using the server, so on a production server leave it off and restart at a quiet time.

Our example is the file server. In the wizard it sits under File and Storage Services, in File and iSCSI Services, and is called File Server. After you install it, the server is able to share folders over the network, but no folder is shared yet. Installing a role makes a job possible. It does not do the job for you. Creating shares, setting permissions and configuring quotas still have to be done, and that is what later modules cover.

### What happens after the install finishes

When the wizard or the command completes, Server Manager shows a flag with a yellow warning in its toolbar. That flag is the list of **post-deployment tasks**: configuration the role still needs before it can work. Some roles need a lot. Promoting a server to a domain controller, for example, is a separate step that asks for a domain name and a recovery password. Others need very little. Read the flag instead of dismissing it, because it tells you what the role expects next. Also look in the Server Manager dashboard for a role's tile, which turns red when one of its services stops or an error appears in its logs. That is the quickest way to notice a role that is installed but not healthy.

Roles can depend on each other. The wizard handles this for you when you tick a role, by adding what it requires. With PowerShell, the output of `Install-WindowsFeature` lists every feature it added, so you can see the full result, and the optional `-IncludeAllSubFeature` switch adds every role service under the role you named.

### Installing with PowerShell

The wizard does the same work as two PowerShell commands, and the commands work on Server Core, which has no Server Manager locally. `Get-WindowsFeature` lists every role, role service and feature, with an `Installed` column. Every item has a short **name**, and that is the value you use in the install command.

```powershell
Get-WindowsFeature
Get-WindowsFeature | Where-Object Installed
```

The second command filters the list to what is already installed, which is how you audit a server. To install, use `Install-WindowsFeature` with the name:

```powershell
Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools
```

`-IncludeManagementTools` is the command-line version of the wizard's management tools box. The command reports whether it succeeded, whether a restart is needed and which features were added. You can name a remote server and install without ever signing in to it:

```powershell
Install-WindowsFeature -Name FS-FileServer -ComputerName HQ-FS01
```

To see what a command would do without doing it, add `-WhatIf`. To take something off, use `Uninstall-WindowsFeature` with the same name. Removing roles you no longer need is part of keeping a server small.

### Why install only what you need

Every role you add brings software that needs updates, services that start at boot and often a network port that listens for connections. An attacker looks for exactly those. A server that has ten roles "just in case" has ten times the surface to defend and more reasons to restart for updates. One server per job, or at least a short and deliberate list of roles per server, is easier to secure, patch, troubleshoot and describe in a document. When someone asks "what does HQ-FS01 do?" the answer should be a sentence.

### In practice

A manager asks for a new file server at the branch. You have already named it `BR-FS01` and given it a static address. From your own workstation, install the role remotely and check the result:

```powershell
Install-WindowsFeature -Name FS-FileServer -ComputerName BR-FS01 -IncludeManagementTools
Get-WindowsFeature -ComputerName BR-FS01 | Where-Object Installed
```

The first command installs the role. The second lists what is installed on the server afterwards, and you should see File Server in it. If the result of the first command says a restart is needed, schedule it for the evening and tell the people who use the server.

When you take over a server and no one remembers what it does, `Get-WindowsFeature | Where-Object Installed` is the first thing to run. The list tells you what the previous administrator intended.

### Common mistakes

- Installing every role "just in case", and so widening the attack surface.
- Clicking through the wizard without reading the confirmation page.
- Restarting a production server in working hours because the wizard offered to.
- Thinking that installing a role finishes the job, when it still has to be configured.
- Forgetting the management tools, then wondering why there is no console for the role.

### Key ideas

- A role is the main job of a server. A feature is a supporting capability.
- Windows keeps everything on disk and runs only what you install, so servers stay small.
- Server Manager's Add Roles and Features Wizard can install on the local server or on a remote one.
- `Get-WindowsFeature` lists them and `Install-WindowsFeature -Name` installs them. Both work without a desktop.
- Installing a role makes the job possible but does not configure it.

### Key terms

- **Role**: the main job a server performs.
- **Role service**: an optional part of a role.
- **Feature**: a supporting capability that is not a job on its own.
- **Server Manager**: the console for managing servers, roles and features.
- **Add Roles and Features Wizard**: the guided tool for installing them.

## Lesson 5: Manage a server remotely (RDP, Windows Admin Center)

Servers sit in racks, in other buildings and in the cloud. Administrators almost never stand in front of them. They connect from their own desks, and a server that cannot be reached remotely is a server that someone has to drive to. This lesson covers the two most common ways to reach a Windows Server with a graphical view, Remote Desktop and Windows Admin Center, and the security care each one needs.

### Remote Desktop

**Remote Desktop Protocol (RDP)** shows a server's screen in a window on your computer and sends your keyboard and mouse back. To the server, you look like someone sitting at its console. RDP listens on **TCP port 3389** by default.

On Windows Server, Remote Desktop is **off by default**. Turning it on takes two separate steps, and forgetting the second is a classic beginner trap. First, a setting in the registry or in System Properties allows remote connections. Second, the Windows Defender Firewall must allow the traffic. If you enable the first and not the second, the setting looks correct but connections time out.

The third setting is **Network Level Authentication (NLA)**. With NLA the client must prove who the user is before the server builds the remote session. Without it, the server first draws a sign-in screen for anybody who connects, which takes resources and gives attackers a view of the server. Keep NLA on. Only turn it off for a very old client, and then fix the client.

Who is allowed to connect? Members of the local Administrators group can. Anyone else must be in the **Remote Desktop Users** group. Giving someone administrator rights just so they can connect is the wrong fix.

There is also a limit. Windows Server includes **two** simultaneous remote sessions meant for administration. If several people need to run their own desktops on the server, that is a different use called Remote Desktop Services, which needs its own role and licences and is covered in module 35. If you try to connect for a third time without it, one of the existing sessions gets disconnected.

### Turning it on, step by step

On a server you can do it in the interface, in System Properties on the Remote tab, or with PowerShell. These three commands do the three jobs:

```powershell
Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections -Value 0
Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp' -Name UserAuthentication -Value 1
```

The first command clears the setting that denies terminal-server connections, which means "allow". The second enables the built-in firewall rules for Remote Desktop. The third requires NLA. On Server Core, the `sconfig` menu has a Remote desktop page with the same choices.

Then connect from your own computer with the Remote Desktop client:

```cmd
mstsc /v:HQ-FS01
```

`mstsc` is the Remote Desktop client, and `/v:` names the server. You will be asked for credentials and, if the server certificate is self-signed, shown a warning that you should read instead of clicking through.

### Never put RDP on the internet

RDP is one of the most attacked services there is. Anyone who can reach port 3389 can try passwords endlessly, and servers whose RDP port is open to the internet are scanned within minutes. Reach servers through a VPN, a bastion host or another protected path, so that the port is only visible on the inside. Combine that with strong passwords, NLA, and a short list of allowed users.

Treat a failed sign-in storm as a signal too. If the Security log of a server shows hundreds of failed sign-ins from one address in a few minutes, someone is guessing passwords against RDP. Windows can lock an account after a set number of failures, which slows guessing down, but the stronger answer is to make the port unreachable to strangers in the first place. A lockout rule also lets an attacker deliberately lock real users out, so it is a supplement, not a replacement for a closed port.

### Windows Admin Center

RDP gives you one server's desktop. **Windows Admin Center**, or WAC, gives you a browser-based console for many servers at once. Microsoft provides it for free. You install it, as a service, on a Windows machine, which can be a server or a management workstation. You then open it in a web browser and add the servers you want to manage by name.

In the browser you get the tools administrators use most for each server: performance graphs, events, services, processes, files, networking, storage, roles and features, updates, a PowerShell window and even a remote desktop. It works through the same remote management channel as PowerShell remoting, so the server must be set up for it, as in module 19, and your account needs administrator rights on that server.

WAC fits Server Core well. A Server Core machine has no tools of its own to click on, and with WAC you get a graphical view of the server from your browser, with nothing installed on the server itself. It also saves you from opening many RDP windows when you manage a dozen servers.

When to use which? Use WAC for day-to-day management and monitoring, and use PowerShell for anything you will repeat. Use RDP when you have to run a program that has only a graphical tool on the server.

### In practice

You have built `HQ-FS01` and now need to reach it. On the server, run the three commands above. From your workstation, test that the port is reachable before you start the client:

```powershell
Test-NetConnection HQ-FS01 -Port 3389
```

`TcpTestSucceeded : True` in the output means the network and firewall allow RDP. If it says `False`, you have a firewall or network problem, not a credentials problem, and you can stop checking passwords.

Add the file server administrators to the Remote Desktop Users group instead of making them local administrators, then add `HQ-FS01` to Windows Admin Center for everyday checks.

### Common mistakes

- Enabling Remote Desktop but not the firewall rule, then believing the setting did not work.
- Turning NLA off to get an old client in instead of updating the client.
- Opening port 3389 to the whole internet.
- Making people administrators only to let them connect.
- Treating RDP as the only tool, and having no way in if the desktop is not responding.

### Key ideas

- RDP shows a server's desktop remotely on port 3389. It is off by default and needs the setting and a firewall rule.
- Keep NLA on, and never expose RDP directly to the internet.
- Non-administrators connect through the Remote Desktop Users group.
- Windows Server includes two administrative remote sessions. More users need Remote Desktop Services.
- Windows Admin Center is a free browser-based console for many servers and suits Server Core.

### Key terms

- **RDP**: the Remote Desktop Protocol, which shows a desktop remotely.
- **NLA**: Network Level Authentication, which checks the user before a session starts.
- **Remote Desktop Users**: the group that lets non-administrators connect with RDP.
- **Windows Admin Center**: Microsoft's browser-based tool for managing servers.
- **VPN**: a protected tunnel into a private network.
