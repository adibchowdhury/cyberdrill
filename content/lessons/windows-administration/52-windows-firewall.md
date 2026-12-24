# Module 52: Windows Firewall

The accounts from Module 51 are only half the picture. A server that listens on far more ports than it needs gives an attacker more places to try. **Windows Defender Firewall with Advanced Security**, usually called Windows Firewall, is the host-based firewall built into every Windows computer. It decides which network traffic may reach a computer and which may leave it. This module covers profiles, rules, how rules are combined, IPsec basics, and how to manage firewall rules with PowerShell and Group Policy.

## Lesson 1: Firewall profiles

Think of a laptop that belongs to a Harborline accountant. At the office it sits on the company network and needs to talk to file servers and printers. On Friday evening the same laptop is on the Wi-Fi of an airport, where strangers share the network and nobody has checked their computers. One set of firewall settings cannot fit both places: loose enough for the office would be reckless at the airport, and strict enough for the airport would break the office. Windows solves this with **profiles**. In this lesson you will learn what the three profiles are, how Windows chooses one, what the default behaviour is, and how to check and set it.

### What a firewall does, and why it sits on the host

A firewall compares each network connection with a list of rules and either lets it through or drops it. Many networks have firewalls at the edge, but an edge firewall cannot see traffic between two computers inside the network, and it cannot protect a laptop that has left the building. A **host-based firewall** runs on the computer itself, so it protects that machine wherever it is. Windows Firewall is switched on by default in every edition of Windows, and for a server that matters a great deal: a file server listens on ports for file sharing, remote management and more, and every open port is a place an attacker can probe.

### The three profiles

A **firewall profile** is a group of firewall settings used for one kind of network. There are three.

The **Domain** profile applies when the computer is joined to an Active Directory domain and can reach a domain controller of that domain. Windows sets it automatically and you cannot choose it by hand, which is a useful safeguard: a stranger cannot make a laptop think it is on the company network. The **Private** profile is meant for networks you trust, such as a home network, and an administrator can set it manually on a connection. The **Public** profile is for everything else and is what Windows uses for a network it does not recognise, such as the airport.

Each profile has its own settings: whether the firewall is on, what to do with inbound and outbound traffic that no rule mentions, and whether to log. In every profile the default is the same: inbound traffic is blocked unless a rule allows it, and outbound traffic is allowed unless a rule blocks it. Because the profiles are separate, a rule can exist for the Domain profile only. The accountant's laptop then allows file sharing at the office and refuses it at the airport.

### Which profile a connection uses

Profiles are chosen per network connection. A computer with a wired network card and a Wi-Fi card can have two connections in two different profiles at once. The check Windows performs is to see whether it can reach a domain controller of its own domain over that connection. If it can, the connection becomes `DomainAuthenticated`. If it cannot, the connection is Private or Public according to how the network was classified.

This explains a puzzle that new administrators meet. A server is in the domain, its rules look correct, and yet clients cannot reach it. Often the server started up before the network was ready, could not find a domain controller, and fell back to the Public profile, where none of the Domain-only rules apply. Restarting the network connection, or fixing why the server could not find a domain controller, brings the Domain profile back. For this reason you check the profile before you suspect the rules.

### Turning it off is not a fix

When something does not connect, the quick test is "turn the firewall off and see". It is acceptable as a very short diagnostic on a lab machine, but never as a fix. If the connection works with the firewall off, a rule is missing or wrong, and the answer is to find that rule and add it. A server that stays unprotected because someone forgot to switch it back is a common and entirely avoidable finding in security audits. Turning the firewall off also removes protection from every other port, not just the one you are testing, so the risk is far larger than the problem you were chasing.

### Seeing what was dropped

A firewall that drops traffic silently is hard to troubleshoot, because from the client's side a dropped connection looks like a timeout. Windows can write dropped and allowed connections to a log file. The default file is `%systemroot%\system32\LogFiles\Firewall\pfirewall.log`. Logging is off by default, and when you turn it on the log is capped at 4,096 KB unless you change it (the setting accepts 1 to 32,767 KB), so you turn it on per profile and choose the size. The Windows Firewall service account, `NT SERVICE\mpssvc`, must have write access to the folder if you move the log. Start with dropped packets only. Logging allowed connections as well records everything the computer does and can fill the disk quickly. You can read the file in Notepad or with `Get-Content -Tail 20`. Each line gives the date and time, the action (`DROP` or `ALLOW`), the protocol, the source and destination addresses, and the ports, which is enough to name the rule you are missing.

### In practice

You are asked to confirm that `HQ-FS01` is protected. First, list each profile and its defaults:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction
```

You expect `Enabled` to be `True` on all three rows, `DefaultInboundAction` to be `Block` and `DefaultOutboundAction` to be `Allow`. Next, see which profile each network connection is using:

```powershell
Get-NetConnectionProfile
```

On a server in the domain you expect `NetworkCategory` to read `DomainAuthenticated`. If it reads `Public`, fix the connection to the domain controller first. Finally, make sure all three profiles are on and that dropped packets are logged, with the log capped at 16 MB:

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True `
    -LogBlocked True -LogMaxSizeKilobytes 16384
```

After a failed connection, open `pfirewall.log` and look for a `DROP` line that names the source address, destination address and destination port. That line tells you exactly which traffic needs a rule.

### Common mistakes

- Disabling the firewall on a server during testing and forgetting to turn it back on.
- Running a server on a network that Windows classed as Public, so the Domain rules do not apply. Check that the server can reach a domain controller.
- Turning on logging for allowed traffic as well, and filling the disk. Log dropped packets first.
- Assuming a block on one profile applies to the others.

### Key ideas

- A profile is a set of firewall settings for one kind of network: Domain, Private or Public.
- Windows applies the Domain profile automatically when it reaches a domain controller. You cannot set it by hand.
- By default every profile blocks inbound traffic that no rule allows and allows outbound traffic that no rule blocks.
- Each network connection has its own profile.
- Fix the missing rule instead of disabling the firewall, and log dropped packets to see what was refused.

### Key terms

- **Profile**: a set of firewall settings for one kind of network.
- **Domain, Private, Public**: the three profile types.
- **Default action**: what the firewall does with traffic that no rule matches.
- **Firewall log**: a file listing allowed or dropped traffic.

## Lesson 2: Inbound and outbound rules

The default blocks all inbound traffic, but a file server exists to receive connections. Harborline's staff need to open shares on `HQ-FS01`, and its administrators need to manage it remotely. Each of those needs a hole in the firewall, and a **rule** is how you make one deliberately. In this lesson you will learn what a rule is made of, the difference between inbound and outbound rules, which ports a Windows server commonly uses, and how to create, enable and review rules.

### What a rule says

A **rule** says what to do with one kind of traffic. Every rule has a **direction**: an **inbound rule** is about connections arriving at the computer, and an **outbound rule** is about connections the computer starts. It has an **action**, either Allow or Block. And it describes the traffic it matches, using some or all of these: the **protocol** (TCP, UDP or another), the **local port** and **remote port**, the **local address** and **remote address**, and optionally the **program** or **service** involved and the **profile** it applies to.

Remember what "local" and "remote" mean: they are relative to the computer the rule is on. For an inbound rule on a file server, the local port is the port the server listens on, such as 445, and the remote address is the client that is connecting.

### Ports and what they mean

A **port** is a number that identifies one service on a computer, much like an apartment number at a street address. A connection names both the address and the port. Several are worth knowing by heart on a Windows server. **TCP 445** is SMB, the protocol for file sharing. **TCP 3389** is Remote Desktop. **TCP 5985 and 5986** are WinRM, which carries PowerShell remoting, over HTTP and HTTPS. **TCP and UDP 53** are DNS. When something is blocked, the first questions are "which port does it use?" and "is that port allowed?"

### Rules by port or by program

You can write a rule for a port, such as "allow TCP 445", or for a program, such as "allow this executable to receive connections". A program rule helps with applications that choose their ports on their own. A port rule is easier to read in an audit, because the port says plainly what is open. Whichever you choose, write the narrowest rule that works. A rule that opens one program is narrower than one that opens a port to every program, but a program rule depends on the file path and name staying the same, so after an upgrade that moves the executable, the rule can silently stop matching.

### Predefined rules

Windows ships with many predefined rules, collected into **groups** such as "File and Printer Sharing" or "Remote Desktop". They are disabled until you enable them, and enabling a group is usually better than hand-writing rules, because Microsoft has already chosen the right ports for a feature, including ones you might forget. When you install a server role or feature, Windows often enables the right group for you. Enabling a group also opens every rule in it, which can include more than you need, so read what the group contains before you turn it on for a production server.

### Inbound versus outbound in practice

Since inbound traffic is blocked by default, inbound **allow** rules are the ones you write most. Outbound is the other way round: it is allowed by default, so outbound rules are mostly **blocks**. Blocking outbound traffic by default is a stronger posture, because malware that gets onto a machine cannot easily call home. It is also hard to do well, because applications make many connections you do not expect, such as updates, time sync and licence checks. Most organisations leave outbound allowed on workstations and add targeted outbound blocks, and reserve strict outbound control for high-value servers after testing.

### A worked example: a new share that nobody can reach

Suppose you create a share on `HQ-FS01`, and a user at their desk gets "network path not found". You work through the same questions every time. Is the server up and does its name resolve? That is a network question. Is the service listening? On the server, `Get-NetTCPConnection -LocalPort 445 -State Listen` shows whether SMB is waiting for connections. If it is, the firewall is the next suspect, so you run `Test-NetConnection -ComputerName HQ-FS01 -Port 445` from the user's machine. If `TcpTestSucceeded` is `False` while the service is listening, a firewall rule is missing or blocking. You then check the profile the server is using, list the enabled inbound rules for port 445, and read the firewall log for a `DROP` from the user's address. This order, service first, then profile, then rules, then log, finds the cause in minutes and avoids the temptation to disable the firewall.

### In practice

`HQ-FS01` must accept SMB from the domain. Create an inbound allow rule:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 SMB In" -Direction Inbound `
    -Protocol TCP -LocalPort 445 -Action Allow -Profile Domain
```

`-Direction Inbound` and `-Action Allow` set the two main fields, `-Protocol TCP -LocalPort 445` describe the traffic, and `-Profile Domain` means the rule works only on the Domain profile, so it is inert on any other network.

To turn on a predefined group instead of writing rules yourself:

```powershell
Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
```

To audit what is open, list the enabled inbound allow rules. `-PolicyStore ActiveStore` matters: without it, `Get-NetFirewallRule` reads only the rules created on the computer itself and leaves out any that arrive from Group Policy (Lesson 5 explains the stores):

```powershell
Get-NetFirewallRule -PolicyStore ActiveStore -Direction Inbound -Enabled True -Action Allow |
    Select-Object DisplayName, Profile
```

Read the list as a map of the server's exposure. Anything you cannot explain, ask about. Finally, to stop the server connecting out to one address, add an outbound block:

```powershell
New-NetFirewallRule -DisplayName "Block outbound to 203.0.113.50" -Direction Outbound `
    -RemoteAddress 203.0.113.50 -Action Block
```

The address is from a range reserved for documentation, so it is safe to use as an example. Always test a rule from a different computer, for instance with `Test-NetConnection -ComputerName HQ-FS01 -Port 445`. Testing from the server itself proves nothing, because local traffic does not behave like traffic from the network.

### Common mistakes

- Allowing a whole port range or "Any" port because one application would not connect.
- Leaving old rules from software that was uninstalled.
- Writing a rule for TCP when the service also uses UDP, or the other way round.
- Testing from the same computer. Use `Test-NetConnection` from a different machine.

### Key ideas

- A rule has a direction, an action and a description of the traffic: protocol, ports, addresses, and optionally a program, service and profile.
- Local and remote are relative to the computer the rule is on.
- Inbound is blocked by default, so you write inbound allow rules. Outbound is allowed by default, so outbound rules are mostly blocks.
- Predefined groups are the easy way to open the ports a feature needs.
- Test from another computer.

### Key terms

- **Inbound rule**: a rule for traffic coming to the computer.
- **Outbound rule**: a rule for traffic leaving it.
- **Predefined rule group**: a ready-made set of rules for a feature.
- **Port**: the number that identifies a service on a computer.

## Lesson 3: Rule order and scope

On a router, an access list is read from the top, and the first match wins. Many administrators expect the same of Windows Firewall, then waste an afternoon moving rules up and down a list that has no order. In this lesson you will learn how Windows Firewall actually decides between rules that disagree, and how to limit each rule to the computers that should use it, which is called its **scope**. The example continues with `HQ-FS01`, which should accept remote administration from administrators only, and file sharing from staff only.

### How Windows chooses between rules

There is no list order and you cannot assign one. Microsoft's documentation gives a small set of consistent behaviours instead. First, an explicit **allow** rule beats the default block, which is why an allow rule opens a port at all. Second, an explicit **block** rule beats any conflicting allow rule. Third, a **more specific** rule beats a less specific one, except that the second behaviour still holds: a block rule always wins.

The second behaviour is the one to remember. Suppose someone created a block rule for TCP 445 a year ago, and you now write an allow rule for TCP 445 from the staff subnet. The connection is still dropped, whichever rule is newer, because the block wins. The fix is to remove or narrow the block rule, never to add another allow. For that reason, use block rules sparingly, and name them clearly. Each one overrides everything else that overlaps it.

The third behaviour is helpful when you write allow rules. A rule that names a single host is more specific than one that names a whole subnet, so the two can coexist without confusion. Windows also has a feature that lets an allow rule override a block rule when the connection is authenticated with IPsec. It exists for special designs, and Lesson 4 returns to authentication.

### What scope means

A rule's **scope** is the set of addresses it applies to. The key field is the **remote address**. If you write an allow rule for TCP 445 and leave the remote address as `Any`, then every computer that can reach the server may try to connect, from the staff VLAN to a guest Wi-Fi to a compromised workstation. Setting it to `192.168.10.0/24` means only that subnet may connect. You can give a subnet, a range, a list, a single address, or a keyword such as `LocalSubnet`, which means the subnet of the server's own network connection. Rules can also be limited by profile, by interface type such as wired or wireless, and, when combined with IPsec, by the user or computer that is connecting.

The principle is to give the least exposure: the right profile, the right port, the right addresses and, where practical, the right program. A server's firewall then becomes a short, readable list of who may talk to it and how, which is far easier to audit than a long list of broad rules.

### Broad predefined rules still apply

An easily missed problem is the predefined rule that is broader than the one you wrote. Suppose you enable the built-in group "Remote Desktop", then add your own scoped rule for the admin subnet. The built-in rule is still enabled, and it allows RDP from anywhere. Allow rules add up, so the broad one defeats your narrow one. When you scope a feature, disable the broad predefined rule, or change its scope. Then list the enabled inbound rules for that port and confirm that only the scoped rule is left.

### Do not lock yourself out

Scoping is also a way to cut off your own access. If you restrict RDP and WinRM to the admin subnet and you are on another subnet, or the admin subnet is wrong by one digit, the next connection fails and you may need the console of a virtual machine to repair it. Keep a way back in before you apply a change: stay signed in on an existing session, test the new rule from a second window, and apply scoped rules to one server first.

### Using the log to confirm

When a connection fails, the firewall log from Lesson 1 settles the argument. If the log shows a `DROP` for the client's address and the port, the firewall is the cause, and you know which rule to change. If the log shows nothing, the traffic never arrived, and you should look at the network, the client or the service instead. Check the log's time stamps as well. A `DROP` from an hour ago says nothing about a test you ran a minute ago, so repeat the connection attempt and then read the newest lines.

### In practice

Allow RDP to `HQ-FS01` only from the admin subnet:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet" -Direction Inbound `
    -Protocol TCP -LocalPort 3389 -RemoteAddress 192.168.20.0/24 -Action Allow -Profile Domain
```

Allow SMB only from two staff subnets:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 SMB from staff" -Direction Inbound `
    -Protocol TCP -LocalPort 445 -RemoteAddress 192.168.10.0/24,192.168.30.0/24 `
    -Action Allow -Profile Domain
```

Check the scope of a rule after the fact:

```powershell
Get-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet" |
    Get-NetFirewallAddressFilter
```

The output shows the `RemoteAddress` list. If it says `Any`, the scope is not what you meant. Then disable the broad built-in rule:

```powershell
Disable-NetFirewallRule -DisplayName "Remote Desktop - User Mode (TCP-In)"
```

### Common mistakes

- Adding an "allow" rule to override a block rule. It will not work: the block wins. Remove or narrow the block rule instead.
- Leaving the predefined broad rule (such as "Remote Desktop - User Mode (TCP-In)") enabled alongside your scoped one. The broad rule still allows everything.
- Forgetting your own admin subnet, and locking yourself out of RDP and WinRM.
- Scoping by a single IP address for a user whose address changes by DHCP.

### Key ideas

- Windows Firewall has no rule order. An explicit block beats an allow, an allow beats the default block, and a more specific rule beats a less specific one unless a block is involved.
- Scope limits who a rule applies to, mainly by remote address.
- Allow rules add together, so a broad rule defeats a scoped one.
- Aim for the narrowest rule that works, and keep a way back in when you change one.
- The firewall log shows whether a failure was a drop by the firewall.

### Key terms

- **Scope**: the addresses a rule applies to.
- **Block rule**: a rule that denies traffic and overrides allow rules.
- **Remote address**: the address of the other computer in the connection.
- **LocalSubnet**: a keyword that means the subnet of the local network connection.

## Lesson 4: IPsec basics

A scoped rule says "allow SMB from 192.168.10.0/24". That trusts the address, and addresses can be forged or borrowed: anyone who plugs a laptop into that subnet is "in" it. Harborline's database server holds payroll, and the security lead wants to say something stronger: only computers that belong to our domain may connect, and the data must not be readable on the wire. **IPsec** is the tool for that. In this lesson you will learn what IPsec does, how two computers set up a protected connection, how Windows Firewall expresses it, and how to roll it out without cutting people off.

### What IPsec adds

**IPsec** is a set of standards that lets two computers prove who they are to each other and, if you choose, encrypt their traffic. It works at the network layer, below the application, so it protects programs that have no encryption of their own, such as an old client talking to a database. A firewall rule decides whether traffic is allowed. IPsec adds a check of who is sending it and, if you ask for it, hides the contents from anyone watching the network, such as someone who has attached a device to a switch port. Because it sits below the application, nothing in the database client or the server has to change.

### How two computers set up protection

Before protected data flows, the two computers agree on how to protect it. First they build a **main mode** security association. A **security association (SA)** is the shared set of keys and settings both sides agreed on. The main mode SA is a trusted channel between the two computers, and this is where **authentication** happens. A computer must prove its identity, and the proofs Windows supports include **Kerberos** (a domain computer or user), a certificate, or a pre-shared key. Inside a domain, Kerberos is the simplest, because every domain computer already has an identity. That also explains an earlier lesson's point: Kerberos relies on correct clocks (Module 37).

Then they build a **quick mode** SA, which is the one that actually protects the data. IPsec can sign each packet so tampering is noticed, and it can also encrypt it. You choose which. After that, the application sends traffic as usual, and Windows adds the protection underneath.

### Transport and tunnel mode

**Transport mode** protects traffic between two hosts, and it is the mode for server-to-server and client-to-server protection inside a network. **Tunnel mode** wraps whole packets between two gateways, such as two office routers, and is the basis of many site-to-site VPNs. In this lesson we work with transport mode. A useful way to remember the difference: transport mode protects the conversation between two computers, while tunnel mode protects the road between two sites, and everything that travels along that road.

### Connection security rules and firewall rules

In Windows Firewall you create IPsec with **connection security rules**. A connection security rule says which traffic should be authenticated, and how. It does not allow or block traffic by itself: the firewall rules still do that. The two work together. For example, a firewall allow rule can say that the traffic is allowed only if it is authenticated by IPsec, so that only trusted computers get through, and a connection security rule says how to authenticate.

A connection security rule has a requirement for inbound and outbound traffic. **Request** means "use authentication if the other computer can, otherwise carry on without". **Require** means "drop the traffic if it is not authenticated". The difference decides how safe a rollout is.

### Rolling out safely

Always start with Request. With Request set, computers that have the policy authenticate, and computers that do not still work. You then watch the security associations appear, find computers that are not authenticating and fix them. Only when every legitimate client authenticates do you change to Require. Switching to Require first cuts off every client that does not yet have the policy. Remember also that IPsec needs the key exchange traffic to pass through any firewall in between: UDP 500, and UDP 4500 when NAT is involved.

### When to use it

IPsec adds processing and one more thing that can go wrong. Use it where the value is clear: database servers, domain isolation, or links across networks you do not control. Where a scoped firewall rule is enough, it is the simpler choice. A scoped rule has nothing to authenticate and nothing to expire, so it fails in fewer ways. Choose IPsec when the question is "which computers are these?" and not only "which addresses are these?", and when you are ready to monitor the security associations as part of normal operations.

### A worked example: the payroll database

Harborline's payroll database runs on `HQ-SQL01` and should accept connections only from domain-joined computers. You would first write a scoped allow rule for the database port, from the finance subnet. You would then deploy a connection security rule through Group Policy that requests Kerberos authentication on the Domain profile, to the database server and the finance PCs. After a week, `Get-NetIPsecMainModeSA` on the server lists a main mode SA for each finance PC that connected, and you fix any PC that is missing. Only then do you change the server's rule to require authentication, and add to the firewall rule the condition that traffic be authenticated. From that point, a stranger's laptop on the finance subnet gets nowhere: its address is allowed, but it cannot prove it is a domain computer.

### In practice

Create a connection security rule that requests authentication on the Domain profile. Test it before requiring anything:

```powershell
New-NetIPsecRule -DisplayName "Request auth for HQ servers" `
    -InboundSecurity Request -OutboundSecurity Request -Profile Domain
```

`-InboundSecurity Request` and `-OutboundSecurity Request` mean "authenticate when possible" in each direction. Unless you name an authentication method, main mode negotiation uses Kerberos version 5 for computer and user authentication, which suits domain members and fails for computers outside the domain. The combinations of security settings the cmdlet accepts include `Request` with `Request`, and `Require` inbound with `Request` outbound, which is the usual choice for domain isolation. Once you are ready to enforce, a rule can use `-InboundSecurity Require -OutboundSecurity Request`.

Then see whether SAs are being created:

```powershell
Get-NetIPsecMainModeSA
Get-NetIPsecQuickModeSA
```

If the main mode list is empty, the computers are not completing authentication. If a connection fails and IPsec rules exist, look in the Security log for IPsec events and check the main mode result before anything else.

### Common mistakes

- Setting **Require** on a server before every client has the policy.
- Forgetting that Kerberos authentication needs correct clocks on both computers.
- Using IPsec when a simpler scoped firewall rule would do.
- Forgetting that IPsec traffic and ports (UDP 500 and 4500 for key exchange) must be allowed through any firewall in between.

### Key ideas

- IPsec authenticates computers and can encrypt their traffic, below the application.
- Two computers build a main mode SA to authenticate, then a quick mode SA to protect data.
- In a domain, Kerberos is the simplest authentication method.
- Connection security rules define authentication. Firewall rules still allow or block.
- Start with Request, test, then move to Require.

### Key terms

- **IPsec**: a set of standards for authenticating and protecting IP traffic.
- **Connection security rule**: the rule that sets up IPsec between computers.
- **Security association (SA)**: the agreed keys and settings for a protected connection.
- **Transport mode / tunnel mode**: protecting host-to-host traffic or gateway-to-gateway traffic.

## Lesson 5: Manage rules with PowerShell and policy

Writing a rule on one server takes a minute. Harborline has fifty servers, and the same rules must exist on all of them, stay identical over time, and be changed in one place. Typing them fifty times invites mistakes, and servers drift apart. **Group Policy**, which Module 28 covered, solves this for firewall rules in the same way it does for other settings, and PowerShell helps you build and verify them. In this lesson you will learn where firewall policy lives, how local and policy rules combine, how to write rules into a GPO, and how to confirm what a server is really using.

### Where firewall policy lives

In the Group Policy editor, firewall settings are under **Computer Configuration > Policies > Windows Settings > Security Settings > Windows Defender Firewall with Advanced Security**. A GPO there can set each profile's state, default actions and logging, and can contain inbound and outbound rules and connection security rules. You link the GPO to the OU that holds the computers it should affect, such as an OU of file servers. Linking it to the whole domain is rarely right, because workstations and domain controllers need different rules.

### Local rules and policy rules

A computer can have rules created locally and rules delivered by policy. A profile setting decides whether locally created rules are merged with policy rules. On a server that you manage centrally, you often turn local rules off, so that only managed rules count. The benefit is that anything on the server's firewall came from policy and can be audited in one place, and a well-meaning administrator cannot quietly add a rule on one machine. The cost is that applications that add their own rules during installation will not get them, so you must include those rules in the policy.

### Building policy with PowerShell

You can click rules into a GPO, but PowerShell is better for repeatable work. The idea is to open the GPO as a session, add rules and settings into the session, and then save it. The same `New-NetFirewallRule` cmdlet you used locally takes a `-GPOSession` parameter to target the policy instead of the local computer. A script is also a record of what you intended, which you can keep in version control and review. When a colleague asks why port 5986 is open on the file servers, the script, with a comment beside the rule, answers better than anyone's memory, and rebuilding the policy after a mistake is a matter of running it again.

### Checking what is really in force

A GPO describes what should happen. What a server actually uses is the **active store**, the combined set of rules from policy and local sources that are in effect now. After you change a policy, run `gpupdate /force` on a test server and read the active store. Comparing it with your intent catches mistakes such as a rule linked to the wrong OU, a rule that arrives disabled, or a policy not yet applied. You can also ask the other direction: adding `-TracePolicyStore` to `Get-NetFirewallRule -PolicyStore ActiveStore` fills in each rule's `PolicyStoreSource` and `PolicyStoreSourceType`, which tells you whether it came from Group Policy (`GroupPolicy`) or from the local computer (`Local`), so a stray local rule stands out.

### Why policy beats typing

Consider what happens without policy. Over two years, different administrators open ports on different servers for different reasons, nobody writes it down, and no two file servers have the same rules. When an auditor asks which servers allow RDP from the staff network, the only way to answer is to log in to each one. With policy, the answer is in the GPO, and a new server placed in the OU gets the same rules the moment it joins. Removing a rule is also one change in one place, with the effect arriving on every server at the next policy refresh.

### Changing safely

A bad firewall policy can break every server at once, so change in steps. Apply it to one test server first and check the services that matter. Keep a rule that allows RDP and WinRM from the admin subnet, so that you can still reach servers whatever else goes wrong. Export the current firewall configuration before a large change, so you can restore it. And write down why each rule exists, in its description, so the next person knows whether it is safe to remove.

### In practice

Write rules into a GPO named `Server Firewall Policy`:

```powershell
$gpo = Open-NetGPO -PolicyStore "corp.example.com\Server Firewall Policy"
New-NetFirewallRule -DisplayName "SMB from staff" -Direction Inbound -Protocol TCP `
    -LocalPort 445 -RemoteAddress 192.168.10.0/24 -Action Allow -Profile Domain -GPOSession $gpo
Set-NetFirewallProfile -Profile Domain -LogBlocked True -GPOSession $gpo
Save-NetGPO -GPOSession $gpo
```

`Open-NetGPO` loads the policy into a session named `$gpo`. It needs domain administrator rights, and if you do not name a domain controller with `-DomainController` it may pick a read-only one and lose the saved changes, so name a writable domain controller in a real run. The next two commands add a rule and a logging setting to that session, and `Save-NetGPO` writes it back. Nothing changes in the GPO until the save.

On a server, refresh policy and read what is in force:

```powershell
gpupdate /force
Get-NetFirewallRule -PolicyStore ActiveStore -TracePolicyStore | Where-Object Enabled -eq True |
    Select-Object DisplayName, Direction, Action, PolicyStoreSourceType
```

Back up and, if needed, restore the whole configuration:

```powershell
netsh advfirewall export "C:\Backup\firewall.wfw"
netsh advfirewall import "C:\Backup\firewall.wfw"
```

### Common mistakes

- Deploying a "block all inbound" policy without an allow rule for remote management.
- Linking the GPO to the whole domain instead of the server OU.
- Editing the local firewall on a server and wondering why the policy overwrote it.
- Keeping no record of why each rule exists.

### Key ideas

- Firewall rules for many computers belong in a GPO linked to the right OU.
- A profile setting decides whether local rules merge with policy. Turning local rules off makes servers easier to audit.
- `-GPOSession` lets the same cmdlets write into a GPO.
- The active store shows what a computer really uses.
- Test on one server, keep a way back in and export before large changes.

### Key terms

- **Group Policy firewall settings**: firewall rules and defaults delivered by a GPO.
- **Active store**: the combined set of rules a computer is using now.
- **Policy store**: where rules are saved, such as a GPO or the local computer.
- **Export / import**: saving and restoring the firewall configuration.

## Lesson 6: Firewall rules for domain controllers and admin tiers

A domain controller (DC) is the one server type where a firewall mistake does not break one service, it breaks sign-in for the whole company. Every computer asks a DC for directory data, passwords checks and time. A DC is also the most valuable target, because whoever controls it controls every account. Those two facts pull in opposite directions: open enough to serve everyone, closed enough to protect. In this lesson you will learn what a DC needs open, why you leave the built-in rules mostly alone, and how to restrict management access to the machines that administrators use. The example is `HQ-DC01`.

### What a DC must accept

When you install the Active Directory Domain Services role, Windows adds the inbound rules the role needs, and a DC normally uses the Domain profile. The ports it serves include DNS on 53 (TCP and UDP), Kerberos on 88, LDAP on 389 and LDAPS on 636, the global catalog on 3268 (3269 with TLS), SMB on 445, Kerberos password changes on 464 and time on UDP 123. Many other tools use RPC, which first contacts the **endpoint mapper** on TCP 135, and is then sent to a **dynamic RPC port**. On Windows Server 2008 and later the default range is 49152 to 65535. If a firewall blocks this range, replication and many administration tools fail, even though the simple ports work.

### Why you leave the built-in rules alone

The rules the role adds are correct for what a DC does. The common error is to tighten them without knowing every client that uses them, and then see sign-in, group policy or replication fail in a pattern that looks random. Narrow a built-in rule's scope only when you know exactly which computers should reach the DC, and test before and after, because the symptoms of a wrong rule are far from the cause: a user cannot open a share, a group policy does not apply, a new DC will not replicate. In most networks the better places to restrict are the management ports, which only administrators should use.

### Admin tiers

Modern guidance on protecting Active Directory divides administration into **tiers** by how much damage a compromise causes. **Tier 0** is the identity systems themselves: domain controllers, and anything that can control them. **Tier 1** is servers and applications. **Tier 2** is workstations and ordinary users. The point is that a credential from a lower tier must never be used on a higher tier, because a compromised workstation could then steal a powerful credential. Administrators of Tier 0 use a **privileged access workstation (PAW)**, a hardened computer used only for administration, and never sign in to Tier 0 from a regular desktop.

Firewall rules turn this idea into a technical control. If RDP (TCP 3389) and WinRM (TCP 5985 for HTTP, 5986 for HTTPS) to the DCs are allowed only from the PAW subnet, then even a stolen Tier 0 password does little good from a normal desktop, because the connection never reaches the DC.

### Outbound rules on a DC

A DC rarely needs to browse the internet. Blocking its outbound web traffic limits what an attacker can do if the DC is compromised, since malware cannot easily download tools or send data out. Test before enforcing: the DC may still need to reach a time source, update services or monitoring systems, and a block that stops those can create new problems. Make the list of required destinations first, by watching the DC's outbound connections for a while and recording what it genuinely talks to. Block only what the list does not include.

### How to deploy DC rules

Use a separate GPO linked to the **Domain Controllers** OU, not the member server policy from Lesson 5, since the needs are different. Link it to one DC first, then check sign-in, replication and DNS before widening it. A DC that has taken the new policy can be tested with `repadmin /replsummary` for replication health and `dcdiag` for general health, both from the AD tools, before the next DC follows. Record the dynamic RPC range you depend on. Narrowing that range is possible, but it needs matching changes on every DC and on firewalls in between, so treat it as a planned change with a rollback and not an afternoon tweak. Write the change down with the date, the reason and the person who approved it, so that a later outage can be traced to it quickly.

### In practice

See the rules that the AD DS role added and whether they are enabled:

```powershell
Get-NetFirewallRule -DisplayGroup "Active Directory Domain Services" |
    Select-Object DisplayName, Direction, Enabled, Profile
```

Allow RDP to the DC only from the PAW subnet. `192.168.50.0/24` is an example PAW subnet:

```powershell
New-NetFirewallRule -DisplayName "RDP from PAW subnet" -Direction Inbound -Protocol TCP `
    -LocalPort 3389 -RemoteAddress 192.168.50.0/24 -Action Allow -Profile Domain
```

Remember to disable the broad built-in Remote Desktop rules, as Lesson 3 explained, or this rule achieves nothing. After a restart, confirm the DC is on the right profile:

```powershell
Get-NetConnectionProfile | Select-Object Name, NetworkCategory
```

It should say `DomainAuthenticated`. From a client, test that the DC answers on the ports that matter, before and after a change:

```powershell
Test-NetConnection -ComputerName HQ-DC01 -Port 389
Test-NetConnection -ComputerName HQ-DC01 -Port 88
```

`TcpTestSucceeded : True` in the output means the port accepted a connection.

### Common mistakes

- Disabling the firewall on a DC "to make it work" and never turning it back on.
- Blocking the RPC endpoint mapper or the dynamic RPC range, which breaks replication and many admin tools.
- Allowing RDP to Tier 0 servers from the whole corporate network instead of only the PAW subnet.
- Pushing a new DC policy to every DC at once with no way back in.
- Forgetting that a DC on the wrong network profile (not Domain) can apply the wrong rules.

### Key ideas

- A DC serves DNS, Kerberos, LDAP, SMB, time and RPC, and a wrong firewall rule can stop sign-in for everyone.
- Leave the built-in AD DS rules alone unless you know every client. Restrict the management ports instead.
- Admin tiers separate Tier 0 identity systems from servers and workstations, and PAWs are used to administer Tier 0.
- Allow RDP and WinRM to Tier 0 only from the PAW subnet.
- Roll DC policy out to one DC first, with a way back in.

### Key terms

- **Domain controller (DC)**: a server that holds a copy of the Active Directory database and answers sign-in requests.
- **Dynamic RPC ports**: the high port range that many Windows services use after the endpoint mapper on port 135.
- **Admin tier**: a level of administration grouped by how much damage a compromise can do, with Tier 0 the most sensitive.
- **Privileged access workstation (PAW)**: a hardened computer used only for administration.
- **Scope**: the local and remote addresses a firewall rule applies to.
