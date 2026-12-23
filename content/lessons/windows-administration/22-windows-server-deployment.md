# Module 22: Windows Server Deployment

Up to now you have worked on Windows computers that already existed. This module is about the day a new server arrives. A server is a computer whose job is to provide something to other computers, such as files, names or websites, and before it can do that job somebody has to decide which version of Windows Server it runs, how it is installed, what it is called, where it sits on the network, what it does and how it will be managed. The five lessons follow that order: choosing an edition, choosing an installation option, giving the server a name and a fixed address, adding a role, and setting up remote management. The running example is a new file server for a company called HQ. Its name will be `HQ-FS01`, and it will live on the office network `10.0.10.0/24`.

## Lesson 1: Windows Server editions and when to use each

Before anything is installed, someone has to answer a purchasing question: which **edition** of Windows Server should this machine run? An edition is a version of the product with its own licence terms and its own set of features. The choice looks like a detail, but it is hard to change later and it decides how much the company pays. By the end of this lesson you will be able to explain the difference between the main editions, say how Windows Server is licensed, check which edition a server is running, and pick one for a given situation.

### Two main editions

Microsoft sells Windows Server in two editions that most organisations choose between: **Standard** and **Datacenter**. They contain almost the same roles and features. The same file server, DNS server, DHCP server, web server, Active Directory and Group Policy features are in both. What differs is mainly **how many virtual machines the licence lets you run** and a short list of advanced features.

A **virtual machine** (VM) is a software-defined computer that shares the hardware of a physical server. Microsoft's licence ties the number of Windows virtual machines you may run on a host to the edition. According to Microsoft's overview, a Standard licence covers two virtual machines plus the Hyper-V host itself, and a Datacenter licence covers an unlimited number of virtual machines plus the host. Standard therefore suits a physical server doing one job, or a host with only one or two virtual machines. Datacenter suits a host running many virtual machines, where the unlimited allowance usually works out cheaper than licensing Standard again and again.

Datacenter also unlocks features aimed at large environments. Examples from Microsoft's edition comparison are **Storage Spaces Direct**, which pools the disks of several servers into shared storage, the **Network Controller**, and host support for shielded virtual machines. A small company with one file server needs none of these. This is the reason the most common mistake is overbuying. Buying Datacenter for a machine that will only share folders spends money on rights that will never be used.

Smaller editions exist too. Microsoft has offered an **Essentials** edition aimed at very small businesses, with a limit on the number of users and devices, and it has normally been sold with new hardware. Because its terms change between releases, check the current licensing page rather than relying on a number from a book.

### How the licence is counted

A Windows Server licence is not simply "one per server". Two separate things must be licensed. The first is the **server itself**, counted **per core**: you license the processor cores in the physical machine, and Microsoft sets minimum numbers of cores that must be licensed per processor and per server. A server with more cores costs more to license, which is a reason not to buy a larger machine than the workload needs. The second is access: each person or device that uses the server needs a **Client Access Licence (CAL)**. A CAL is a licence for the *user* or the *device*, not for the server, which surprises many beginners. A company can own a fully licensed server and still be out of compliance because its staff have no CALs. The exact rules, minimums and prices change between versions, so always read Microsoft's current terms before buying. What matters for your work is knowing that both parts exist.

### Evaluation copies

Microsoft offers a free **evaluation** copy of Windows Server that you can download and install without a key. It is an excellent way to learn, because you get the real product. It is limited in time, and when the period ends the server starts to shut down at intervals. Never let an evaluation copy become a production server. A file server that restarts itself every few hours because nobody remembered the trial would end is a common and embarrassing ticket. If a trial server turns out to be needed permanently, plan a proper move to a licensed installation.

### Checking what you have

Often you do not choose the edition at all, because you inherit the server. Two commands tell you what is installed. `Get-ComputerInfo` returns many properties, and the two worth selecting are the product name and the edition identifier. `systeminfo` shows the operating system name and version, which tells you which release of Windows Server it is, such as 2022 or 2025. Knowing the release matters because feature lists and support dates are tied to it.

The edition also affects upgrades. You cannot assume that a server can move from one edition to another, or from an old release to a new one, in one step. Microsoft publishes the supported upgrade paths, and an unsupported path means a clean installation and a migration of the roles.

### In practice

- Check which edition and release a server runs. The first command returns a short table with names such as `Windows Server 2025 Standard` and an edition identifier such as `ServerStandard`:
  ```powershell
  Get-ComputerInfo | Select-Object WindowsProductName, WindowsEditionId
  ```
- The older command shows the operating system name and version in a few lines:
  ```cmd
  systeminfo | findstr /B /C:"OS Name" /C:"OS Version"
  ```
- A first rule of thumb for HQ: one file server on physical hardware, or in one virtual machine, is a Standard case. A host that will run a dozen virtual machines is worth pricing as Datacenter. Check Microsoft's current licensing terms before you order, because they change.

### Common mistakes

- Buying Datacenter for a server that will host nothing but a file share.
- Forgetting CALs, so the server is installed but not fully licensed.
- Leaving an evaluation copy in production until it starts shutting itself down.
- Assuming a server can be moved to another edition without checking the supported upgrade path.

### Key ideas

- Standard and Datacenter hold nearly the same roles. The main difference is the virtual machine allowance, plus some advanced features in Datacenter.
- Standard covers two virtual machines per licence, Datacenter an unlimited number.
- A server needs a core-based licence and CALs for the users or devices that connect.
- An evaluation copy is for learning and testing, never for production.
- Check the edition with `Get-ComputerInfo` or `systeminfo`, and check the supported upgrade path before changing it.

### Key terms

- **Edition**: a version of Windows Server with its own feature set and licence terms.
- **CAL**: a Client Access Licence, needed by each user or device that connects to the server.
- **Per-core licensing**: counting the licence by the processor cores in the server.
- **Evaluation copy**: a time-limited trial version.
- **Virtual machine**: a software-defined computer that shares a physical server's hardware.

## Lesson 2: Server Core vs Desktop Experience

When you run the Windows Server installer, it asks a second question after the edition: how much of Windows do you want to install? The answer decides whether the server has a graphical desktop or not. It sounds like a matter of taste, but it affects how many updates the server needs, how much an attacker can try to exploit, and how you will manage it for years. By the end of this lesson you will be able to describe the two installation options, say why Microsoft recommends one of them, and manage a server that has no desktop.

### The two options

**Server with Desktop Experience** installs what you probably expect: the familiar Windows desktop, the Start menu, File Explorer, Server Manager, and the full set of graphical tools. If you sat down at the server, it would look much like a Windows PC.

**Server Core** installs only the parts of Windows that the server needs to do its work. There is no desktop, no Start menu and no File Explorer. When you sign in locally you see a PowerShell window instead. In Windows Server 2022 and later the window runs a text menu called **SConfig** automatically. The server still does everything a server does: it shares files, answers DHCP requests and runs Active Directory. Only the way you look at it differs.

In the setup wizard the names appear as a list. The entries *without* the words "Desktop Experience", such as **Windows Server Standard**, are the Server Core options. This is easy to get backwards, so read the list carefully.

### Why Microsoft recommends Server Core

Microsoft's documentation recommends Server Core unless you have a particular need for the extra graphical components. The reasons are simple. Everything installed on a server can contain a flaw, and every flaw needs a patch. A desktop, a web browser engine and graphical tools are all extra software. Without them, Server Core has a **smaller attack surface**, which is the total of things an attacker could try to exploit, and fewer updates to install and restart for. It also uses less disk space and memory: Microsoft's documentation gives the system disk difference as about 4 GB. A smaller machine also boots faster and gives the roles it hosts more of the hardware.

The trade-off is that some roles and features are not available on Server Core, and Microsoft's page points to a list of them. Some older software expects a desktop and will not install. Server Core has no Microsoft Management Console installed by default either, which you can add with the App Compatibility Feature on Demand. If an application needs a graphical interface on the server itself, that application decides the question for you.

### Managing a server without a desktop

Beginners worry that Server Core means typing everything. In practice, an administrator manages almost all servers from another computer, as you learned in module 19. The remote tools work equally well on both options: Windows Admin Center, the Remote Server Administration Tools, Server Manager from another server, and PowerShell remoting all connect to a Server Core machine as readily as to one with a desktop. So the person who administers HQ's file server will rarely sign in to it at all.

For first-time setup at the console, the **SConfig** menu covers the basics with numbered options: joining a domain or workgroup, setting the computer name, adding a local administrator, enabling remote management and Remote Desktop, configuring the network, setting update behaviour, activating Windows, and restarting. You type the number and answer the prompts. For anything else, option 15 drops you into PowerShell, which has the same commands as on a server with a desktop. Notice that you can also use SConfig over a Remote Desktop session, but not inside a remote PowerShell session.

### The choice is permanent

You make this decision at installation time and you cannot change it afterwards. Earlier versions of Windows Server let you convert between the options, but Microsoft's documentation says that current versions do not: you need a clean installation to switch. That raises the cost of choosing wrongly, so decide with the whole life of the server in mind. A sensible approach for a new deployment is to choose Server Core for roles that do not need a desktop, such as file, DHCP, DNS and domain controller roles, and to choose Desktop Experience when an application or a team's skills require it. If the team is still learning PowerShell, a lab server with a desktop is a reasonable place to practise, because every command works the same on both.

### In practice

- On Server Core, SConfig starts after you sign in. If you leave it to use the prompt, start it again from PowerShell:
  ```powershell
  SConfig
  ```
  The menu lists numbered choices such as `1) Domain/workgroup`, `2) Computer name`, `4) Configure remote management`, `8) Network settings` and `15) Exit to command line`.
- Find out which option an existing server uses. The value is `Server Core` on Server Core and `Server` on Desktop Experience:
  ```powershell
  Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' | Select-Object InstallationType
  ```
- Work on a Server Core machine from your admin PC, in a session that behaves like a local prompt:
  ```powershell
  Enter-PSSession -ComputerName HQ-FS01
  ```
- If you close SConfig by mistake on Windows Server 2022 or later, it restarts on its own. Typing `exit` at the PowerShell prompt closes the window and opens a fresh SConfig.

### Common mistakes

- Choosing Desktop Experience out of habit, then leaving the larger attack surface in place for years.
- Choosing Server Core before the team is comfortable with PowerShell and remote tools.
- Installing an application that needs a desktop on a Server Core machine, and finding out afterwards.
- Reading the setup list backwards and picking Desktop Experience when you meant Server Core.
- Planning to switch later. The switch is a clean installation.

### Key ideas

- Desktop Experience has the full graphical desktop. Server Core has none and is managed by command line and remote tools.
- Microsoft recommends Server Core for most roles because it has a smaller attack surface and needs fewer updates.
- In the setup list, the entries without "Desktop Experience" are Server Core.
- SConfig is the text menu for basic setup on Server Core, and PowerShell commands are the same on both options.
- You cannot convert between the two options after installation.

### Key terms

- **Server Core**: the installation option with no desktop, managed by command line or remotely.
- **Desktop Experience**: the installation option with the full graphical desktop.
- **SConfig**: the text menu for basic setup on a server.
- **Attack surface**: everything on a system that an attacker could try to exploit.
- **Clean installation**: installing the operating system from scratch rather than upgrading.

## Lesson 3: Set a static IP, DNS servers and hostname

A new server should have a name people recognise and an address that never changes. Think about what happens when staff open a shared folder on the file server. Their computers find it by name, ask DNS for its address and connect to that address. If the server's address changed overnight, every shortcut, mapped drive and printer connection that depends on it would break until somebody noticed. This lesson shows how to give `HQ-FS01` a stable identity. It builds on what you learned about addressing and DNS in module 16, and by the end you will be able to choose and apply a hostname, a static IPv4 address, a gateway and DNS servers, and check the result.

{{visual:static-server-address}}

The diagram shows the situation. Follow the amber line first: a workstation asks the company's DNS server where `HQ-FS01` is, and gets the answer `10.0.10.21`. Then follow the blue line, where the workstation connects to that address. Finally follow the violet line, which shows the server leaving the subnet through the gateway, for instance to reach Windows Update on the internet. Each of those steps depends on a setting you make on the server.

### The hostname

The **hostname** is the computer's name on the network. Pick a scheme and use it everywhere, so that a name tells you something. `HQ-FS01` reads as the first file server at headquarters, and a second one would be `HQ-FS02`. A good name avoids spaces and unusual characters and avoids details that will change, such as the name of the person who requested the server. Keep it to 15 characters or fewer. Windows still keeps a short NetBIOS name for compatibility, which is limited to 15 characters, and a longer name leads to confusing results.

Renaming needs a restart, so do it at the start of the setup. On a domain-joined server, rename it before joining the domain if you can, because changing it afterwards also changes its account in Active Directory.

### Why servers use static addresses

Most workstations get their address from **DHCP**, which hands out addresses automatically from a pool called a scope. That is convenient for laptops, but a DHCP address can change, because it is only leased for a period. A server is the opposite. It must be at a known address so that DNS records, firewall rules and other servers can point to it. So a server gets a **static** address, one that you set by hand.

A complete static configuration has four parts, and a mistake in any of them produces its own kind of failure. The **IP address** identifies this server, for instance `10.0.10.21`. The **prefix length** says which part of the address is the network: `/24` means the first 24 bits, the same thing as the subnet mask `255.255.255.0`. The **default gateway** is the router that carries traffic to other networks, here `10.0.10.1`. And the **DNS servers** answer the question "what is the address of this name?", here `10.0.10.10` and `10.0.10.11`.

### Which DNS servers to use

This is the setting people most often get wrong. In a company that uses Active Directory, the domain's DNS servers hold the records that let computers find domain controllers and each other. A domain-joined server must therefore point **only** at the company's own DNS servers. If you add a public resolver such as one from an internet provider as a second choice, the server will sometimes ask it for internal names, receive "no such name" and fail in ways that appear and disappear at random. The company's DNS servers forward questions about internet names on your behalf, so the server still reaches the internet.

### Choosing the address

Write the plan down before you type anything. Decide which range of the subnet is for servers, check that the chosen address is not already in use, and make sure it is outside the DHCP scope or excluded from it. If a DHCP server later hands the same address to a laptop, two devices will claim it and both will see intermittent failures, which is slow to trace. A table of addresses kept by the team, or the address management tool, prevents this.

When you apply the settings, there are two practical cautions. First, changing the address of the adapter you are connected through drops your remote session, because you are connected to the old address. Make the change from the console, or be prepared to reconnect to the new address. Second, check your work with a test that goes beyond the server itself: the gateway should answer `ping`, and a name from the domain should resolve.

### In practice

- List the network adapters and note the name, called the alias, such as `Ethernet`. The `Status` column should say `Up`:
  ```powershell
  Get-NetAdapter
  ```
- Turn off DHCP on that adapter, then set the static address and gateway:
  ```powershell
  Set-NetIPInterface -InterfaceAlias "Ethernet" -Dhcp Disabled
  New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 10.0.10.21 -PrefixLength 24 -DefaultGateway 10.0.10.1
  ```
- Set the preferred and alternate DNS servers. Both are the company's own:
  ```powershell
  Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.0.10.10, 10.0.10.11
  ```
- Rename the computer and restart to apply the name:
  ```powershell
  Rename-Computer -NewName HQ-FS01 -Restart
  ```
- Check the result. `Get-NetIPConfiguration` shows the address, gateway and DNS servers together, and `ipconfig /all` shows the same details in a command prompt:
  ```powershell
  Get-NetIPConfiguration
  ```
- Confirm that the gateway answers with `ping 10.0.10.1`, and that a domain name resolves with `Resolve-DnsName HQ-DC01`. If either fails, read the output of the first command again before changing anything.

### Common mistakes

- Typing the wrong gateway or prefix length, so the server works on its own subnet but cannot reach anything beyond it.
- Leaving the DNS servers blank, or set to a public DNS server on a domain-joined machine.
- Choosing an address inside the DHCP scope, so DHCP later hands the same address to another device.
- Changing the address of the adapter you are connected through, which drops your remote session.
- Naming servers after people or with spaces, so the names have to be changed later.

### Key ideas

- A server needs a recognisable hostname of 15 characters or fewer, and a static address that does not change.
- A complete static setup is the address, the prefix length, the default gateway and the DNS servers.
- Domain-joined servers use only the company's own DNS servers.
- Plan the address first and keep it outside the DHCP scope.
- Renaming needs a restart. Verify the result with `Get-NetIPConfiguration`, `ping` and a name lookup.

### Key terms

- **Hostname**: the name of a computer on the network.
- **Static IP address**: an address set by hand that does not change.
- **Default gateway**: the router a computer uses to reach other networks.
- **DNS server**: a server that answers questions about names and addresses.
- **Prefix length**: the number of network bits in an address, such as `/24`.
- **DHCP scope**: the range of addresses a DHCP server may hand out.

## Lesson 4: Install roles and features with Server Manager

A freshly installed Windows Server does nothing in particular. It runs, but it does not share files, answer DHCP requests or host websites, because none of those jobs are switched on. You give the server its purpose by installing a **role**, the main job a server performs, such as file server, DHCP server, DNS server or web server. A **feature** is a smaller supporting capability that is not a job in itself, such as Windows Server Backup or a remote administration tool. This lesson shows how roles and features are installed with Server Manager and with PowerShell, and how to do it without adding things the server does not need.

### Why install only what you need

Installing a role does more than copy files. It adds services that start with the server, it may open firewall ports, and it adds more components that need updates. A server that has a dozen roles "just in case" has a larger attack surface and more reasons to restart for patches than one with a single role. Microsoft's guidance is to give a server only the roles it needs. For `HQ-FS01`, one role is enough: the file server.

There is a second reason to be selective, which shows up when something breaks. If a server has one role, a problem with sharing files points at one service and one set of settings. If the same server is also a DHCP server, a web server and a print server, you must rule out each of them before you find the cause, and a restart to fix one role interrupts the other three. Keeping roles apart is what lets you patch and restart without surprising people.

### Server Manager and the wizard

On a server with Desktop Experience, **Server Manager** opens when you sign in. It shows the roles installed and the health of each, and it can manage other servers you have added to it, which you saw in module 19. To add a role you choose **Manage > Add Roles and Features**, and the **Add Roles and Features Wizard** walks you through a fixed sequence of pages. You choose the installation type, normally *role-based or feature-based installation*, and then the **destination server**, which can be the local one or another server in your list. This is how you install a role on a Server Core machine without a desktop of its own. Then you select roles, then features, and the wizard ends with a confirmation page.

Read the confirmation page. It lists everything that will be installed, including **dependencies**, the extra components a role needs, which the wizard offers to add when you pick the role. It also has a tick box to restart the server automatically if the installation requires it. Leave that box clear on a server that people are using, and restart at a quiet time instead. The wizard also offers to include **management tools**, the consoles and PowerShell modules used to administer the role. Accept this if you will manage the server from itself. If you manage it from your admin PC, you can leave the tools off the server.

### Finding a role: the File Server

Roles live in a tree. The file server role is **File Server**, inside **File and iSCSI Services**, inside **File and Storage Services**. Installing it makes the server able to share folders over the network with the SMB protocol, which is what you will do in the file server module. Notice that installing the role does not create any shares. The role only provides the ability, and you still need to configure it. Many "I installed it but it does nothing" problems come from stopping at this point.

### Doing the same thing in PowerShell

Every role and feature has a short **name**. `Get-WindowsFeature` lists them with their install state, and `Install-WindowsFeature` installs one by name. The file server role is `FS-FileServer`. PowerShell is the better tool for repeated work, because the same command can be run on any server, in a script, on Server Core, and from your admin PC with `-ComputerName`. It also leaves a record of exactly what you did, unlike clicks in a wizard. Notice the switch `-IncludeManagementTools`, the same choice the wizard asks about. To remove a role you no longer need, `Uninstall-WindowsFeature` does the reverse, and the server may need a restart afterwards.

After installing, check the result rather than assuming. `Get-WindowsFeature` marks installed items, and a filter on the `Installed` property shows just those. The command's output also tells you whether a restart is needed, in the `RestartNeeded` property, so read it before you walk away.

A role you install this way is also something you must be able to find later. When a colleague asks what `HQ-FS01` is for, the answer should be visible in Server Manager and in `Get-WindowsFeature`, not in someone's memory. Write the role and the date in the server's entry in your documentation, and use the same installation steps on the next file server so that `HQ-FS02` ends up identical to the first.

### In practice

- Install the File Server role from PowerShell. The output shows `Success : True` and whether `RestartNeeded` is `No`:
  ```powershell
  Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools
  ```
- See what is available and what is installed. Installed items show `[X]` in the list:
  ```powershell
  Get-WindowsFeature
  ```
- Show only what is installed:
  ```powershell
  Get-WindowsFeature | Where-Object Installed
  ```
- In Server Manager, choose **Manage > Add Roles and Features**, keep **Role-based or feature-based installation**, choose the server, tick **File Server**, accept the dependencies, and read the confirmation page before clicking **Install**.
- Install on a remote server by naming it:
  ```powershell
  Install-WindowsFeature -Name FS-FileServer -ComputerName HQ-FS01
  ```
- Remove a role you no longer need with `Uninstall-WindowsFeature -Name FS-FileServer`.

### Common mistakes

- Installing every role "just in case".
- Clicking through the wizard without reading what it is about to add.
- Letting the wizard restart a production server in working hours.
- Forgetting that an installed role often still needs configuring, such as creating the share.
- Installing the management tools on every server when the admin PC already has them.

### Key ideas

- A role is the main job of a server, and a feature is a supporting capability.
- Install only the roles a server needs, because each one adds services, open ports and updates.
- The Add Roles and Features Wizard asks for the installation type, the destination server, roles, features and a confirmation. Read the last page.
- The same job in PowerShell is `Install-WindowsFeature`, with `Get-WindowsFeature` to check the result and `Uninstall-WindowsFeature` to remove.
- Installing a role gives the ability. You still have to configure it.

### Key terms

- **Role**: the main job a server performs.
- **Feature**: a supporting capability that is not a job on its own.
- **Server Manager**: the console for managing servers, roles and features.
- **Add Roles and Features Wizard**: the guided tool for installing them.
- **Dependency**: an extra component that a role needs in order to work.

## Lesson 5: Manage a server remotely (RDP, Windows Admin Center)

The new server has a name, an address and a role. The last step of a deployment is to make sure you can manage it without ever standing in front of it, because real servers sit in racks, in other buildings or in the cloud. Module 19 taught remote administration in depth. This lesson applies it to a freshly deployed server: it shows which method suits which situation, and what to switch on and secure while you are still setting the server up.

### Choosing a method

Different jobs suit different tools. Use **Remote Desktop** when you need a graphical session on the server itself, for example to run an installer wizard or to look at an error dialog. It uses the Remote Desktop Protocol on TCP port 3389. Use **PowerShell remoting** when you want to run commands, particularly on several servers, and in scripts. Use **Windows Admin Center**, a free browser-based tool from Microsoft, when you want a single page that shows many servers with their performance, files, services and roles. Windows Admin Center works well for servers without a desktop, because it gives them a graphical face from another computer. A good administrator uses all three, and Server Core machines in particular are managed this way from the first day.

### Turning Remote Desktop on, safely

Remote Desktop is off by default on Windows Server, so it has to be enabled, and enabling it has three parts. First, the setting that allows connections. Second, the firewall rule group named **Remote Desktop**, which opens port 3389. If you change the setting but not the firewall, the server looks correctly configured and still refuses connections. Third, the list of people allowed in: members of the local Administrators group can connect by default, and anyone else must be in **Remote Desktop Users**.

Then decide on **Network Level Authentication (NLA)**. With it, users must prove who they are before the server sets up a session, so a connection from someone without a valid account is refused before it uses the server's resources. Keep it on. If an old client cannot connect with NLA, update the client rather than turning NLA off. On Server Core, SConfig has a Remote desktop page that does this for you: you choose to enable it and choose whether to allow only clients that support NLA, which is the more secure option.

Two limits are worth remembering. Windows Server allows two simultaneous remote sessions for administration without extra licences, and more users than that need the Remote Desktop Services role and licences, covered in module 35. And port 3389 must never be exposed directly to the internet. Reach servers through a VPN or another protected path, and, where you can, restrict the firewall rule to the admin subnet.

### Remote management from the first day

For command-line work you rely on PowerShell remoting, which is already on by default in Windows Server, as module 19 explained. Windows Admin Center needs it, because it manages servers over WinRM. On Server Core, the **Configure remote management** page of SConfig turns on the settings that remote PowerShell, Windows Admin Center and some remote consoles need. Microsoft's documentation says this is enabled by default for a server on an authenticated domain network and for the local subnet on a workgroup server.

In Windows Admin Center, you add the new server as a **connection** by name and then see its overview. Because the gateway reaches every server it manages, give access to the gateway only to the administrators who need it. A newly deployed server that is not yet in a list is easy to forget. Add it to your tools at once so that it is monitored and patched from the day it goes live.

### A short deployment check

When the server is built, run a few quick tests from your admin PC, not from the server. The name should resolve with `Resolve-DnsName HQ-FS01`. The port you plan to use should answer: `Test-NetConnection HQ-FS01 -Port 3389` for Remote Desktop, or port 5985 for remoting. Then connect with the method itself. If something fails, the output tells you which layer to look at, the name, the network or the permission, as module 17 taught.

One last habit belongs to the end of every deployment. Restart the server once after the setup is complete and check that everything comes back by itself: the address is still static, the name is right, the role's services start and the remote tools can still connect. A server that works only until its first reboot is better discovered now, in the setup window, than at three in the morning after a power cut.

### In practice

- Turn on Remote Desktop with PowerShell, on the server. This changes the setting that allows connections:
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
- Or do all of it in the interface: **System Properties > Remote** tab > **Allow remote connections**, and tick the NLA box.
- Connect from another computer, then test the port first if it fails:
  ```cmd
  mstsc /v:HQ-FS01
  ```
  ```powershell
  Test-NetConnection HQ-FS01 -Port 3389
  ```
- For text-only work without a desktop, PowerShell remoting does the job (module 19): `Enter-PSSession -ComputerName HQ-FS01`.

### Common mistakes

- Enabling Remote Desktop but leaving the firewall rule off, then thinking the setting did not work.
- Turning NLA off to get an old client to connect, instead of updating the client.
- Opening port 3389 to the whole internet.
- Giving everyone administrator rights when only Remote Desktop Users membership was needed.
- Deploying a server and never adding it to the management tools.

### Key ideas

- Use Remote Desktop for a graphical session, PowerShell remoting for commands and scripts, and Windows Admin Center for a browser view of many servers.
- Remote Desktop is off by default. Enable the setting and the firewall rule, and put the right people in Remote Desktop Users.
- Keep NLA on, and never expose port 3389 to the internet.
- Two administrative sessions are allowed without extra licences.
- Add a new server to your management tools on the day it is deployed, and test it from your admin PC.

### Key terms

- **RDP**: the Remote Desktop Protocol, the way a desktop is shown remotely.
- **NLA**: Network Level Authentication, which checks the user before a session starts.
- **Windows Admin Center**: Microsoft's browser-based management tool for servers.
- **Remote Desktop Users**: the group that lets non-administrators connect.
- **Connection**: a server added to Windows Admin Center so it can be managed there.
