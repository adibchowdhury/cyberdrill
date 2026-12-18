# Module 52: Windows Firewall

The accounts from Module 51 are only half the picture. A server that listens on far more ports than it needs gives an attacker more places to try. **Windows Defender Firewall with Advanced Security**, usually called Windows Firewall, is the host-based firewall built into every Windows computer. It decides which network traffic may reach a computer and which may leave it. This module covers profiles, rules, how rules are combined, IPsec basics, and how to manage firewall rules with PowerShell and Group Policy.

## Lesson 1: Firewall profiles

A **firewall profile** is a group of settings that Windows picks according to the kind of network the computer is on. The same laptop can have strict rules in a coffee shop and relaxed rules in the office.

### Key ideas
- There are three profiles: **Domain** (the computer can reach a domain controller of its own domain), **Private** (a network you mark as trusted, such as a home network) and **Public** (everything else, and the default for a new, unidentified network).
- Each profile has its own state (on or off), its own default action for inbound and outbound traffic, and its own logging settings.
- By default, **inbound traffic is blocked** unless a rule allows it, and **outbound traffic is allowed** unless a rule blocks it.
- A computer can have several network connections, each with its own profile. The rules of every active profile apply.
- Never turn the firewall off to "fix" a problem. If turning it off helps, find the missing rule and add it, then turn the firewall back on.
- Dropped traffic leaves no trace unless you turn logging on. The log file is `%systemroot%\system32\LogFiles\Firewall\pfirewall.log` by default.

### In practice
- See each profile and its defaults:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction
```

- See which profile each network connection is using:

```powershell
Get-NetConnectionProfile
```

- Make sure all three profiles are on, and log dropped packets:

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True `
    -LogBlocked True -LogMaxSizeKilobytes 16384
```

### Common mistakes
- Disabling the firewall on a server during testing and forgetting to turn it back on.
- Running a server on a network that Windows classed as Public, so the Domain rules do not apply. Check that the server can reach a domain controller.
- Turning on logging for allowed traffic as well, and filling the disk. Log dropped packets first.
- Assuming a block on one profile applies to the others.

### Key terms
- **Profile**: a set of firewall settings for one kind of network.
- **Domain, Private, Public**: the three profile types.
- **Default action**: what the firewall does with traffic that no rule matches.
- **Firewall log**: a file listing allowed or dropped traffic.

## Lesson 2: Inbound and outbound rules

A **rule** says what to do with a particular kind of traffic. **Inbound rules** control traffic arriving at the computer. **Outbound rules** control traffic leaving it. Since inbound traffic is blocked by default, inbound **allow** rules are the ones you write most.

### Key ideas
- A rule matches on: **direction**, **action** (Allow or Block), **protocol** (TCP, UDP or others), **local and remote ports**, **local and remote addresses**, and optionally a **program**, a **service** or a **profile**.
- Rules can be matched to a program rather than a port. This is handy for applications that choose their ports, but a port rule is easier to read in an audit.
- Windows has many **predefined rules**, collected in **groups** such as "File and Printer Sharing" or "Remote Desktop". They are off until you enable them.
- Common server ports: **TCP 445** (SMB file sharing), **TCP 3389** (Remote Desktop), **TCP 5985 and 5986** (WinRM and PowerShell remoting), **TCP/UDP 53** (DNS).
- Default-allow outbound is the usual choice. Outbound blocking is stronger but takes careful testing, because many applications make connections you do not expect.

### In practice
- Create an inbound allow rule for SMB on a file server:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 SMB In" -Direction Inbound `
    -Protocol TCP -LocalPort 445 -Action Allow -Profile Domain
```

- Enable a predefined group instead of writing the rules yourself:

```powershell
Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
```

- List the inbound rules that are enabled and allow traffic:

```powershell
Get-NetFirewallRule -Direction Inbound -Enabled True -Action Allow |
    Select-Object DisplayName, Profile
```

- Block one outbound destination:

```powershell
New-NetFirewallRule -DisplayName "Block outbound to 203.0.113.50" -Direction Outbound `
    -RemoteAddress 203.0.113.50 -Action Block
```

### Common mistakes
- Allowing a whole port range or "Any" port because one application would not connect.
- Leaving old rules from software that was uninstalled.
- Writing a rule for TCP when the service also uses UDP, or the other way round.
- Testing from the same computer. Use `Test-NetConnection` from a different machine.

### Key terms
- **Inbound rule**: a rule for traffic coming to the computer.
- **Outbound rule**: a rule for traffic leaving it.
- **Predefined rule group**: a ready-made set of rules for a feature.
- **Port**: the number that identifies a service on a computer.

## Lesson 3: Rule order and scope

Many people expect firewall rules to run top to bottom, like a router access list. Windows Firewall does not work like that, so you need to know what actually wins. You also need to **scope** each rule so it allows only the computers that should connect.

### Key ideas
- Windows Firewall has **no rule order**. It checks rules in stages: **connection security (IPsec) rules**, then **block rules**, then **allow rules**, then the **profile default**.
- Therefore **a matching block rule beats a matching allow rule**, whichever one you created first. Use block rules sparingly, because they override everything.
- **Scope** limits a rule by address. Set the **remote address** to the subnets or hosts that are allowed (`192.168.10.0/24`, a range, or `LocalSubnet`). An allow rule with remote address `Any` is open to every computer that can reach the server.
- Allow rules can also be limited by **interface type**, by **profile**, and by **user or computer** (when combined with IPsec).
- The least exposure comes from the **narrowest** rule that works: right profile, right port, right addresses, ideally right program.
- When a connection fails, the firewall log tells you whether it was dropped by the firewall, with the source and destination, so you do not have to guess.

### In practice
- Allow RDP only from the admin subnet:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet" -Direction Inbound `
    -Protocol TCP -LocalPort 3389 -RemoteAddress 192.168.20.0/24 -Action Allow -Profile Domain
```

- Allow SMB only from staff subnets:

```powershell
New-NetFirewallRule -DisplayName "HQ-FS01 SMB from staff" -Direction Inbound `
    -Protocol TCP -LocalPort 445 -RemoteAddress 192.168.10.0/24,192.168.30.0/24 `
    -Action Allow -Profile Domain
```

- Check what scope a rule has:

```powershell
Get-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet" |
    Get-NetFirewallAddressFilter
```

### Common mistakes
- Adding an "allow" rule to override a block rule. It will not work: the block wins. Remove or narrow the block rule instead.
- Leaving the predefined broad rule (such as "Remote Desktop - User Mode (TCP-In)") enabled alongside your scoped one. The broad rule still allows everything.
- Forgetting your own admin subnet, and locking yourself out of RDP and WinRM.
- Scoping by a single IP address for a user whose address changes by DHCP.

### Key terms
- **Scope**: the addresses a rule applies to.
- **Block rule**: a rule that denies traffic and overrides allow rules.
- **Remote address**: the address of the other computer in the connection.
- **LocalSubnet**: a keyword that means the subnet of the local network connection.

## Lesson 4: IPsec basics

**IPsec** protects traffic between two computers by authenticating them and, if you choose, encrypting the data. Windows Firewall includes IPsec through **connection security rules**. It lets you say "only a domain computer may connect to this server", not just "only this address".

### Key ideas
- IPsec works at the network layer, so it protects applications that have no encryption of their own.
- **Authentication** can use Kerberos (for domain computers or users), certificates or a pre-shared key. In a domain, Kerberos is the simplest.
- The two computers first set up a **main mode** security association (a trusted channel between them) and then a **quick mode** association that protects the data.
- **Transport mode** protects traffic between two hosts. **Tunnel mode** wraps traffic between two gateways, and is used for site-to-site VPNs.
- A connection security rule can **Request** authentication (use it if both sides can, otherwise carry on) or **Require** it (drop traffic that is not authenticated). Start with Request and move to Require after testing.
- A firewall allow rule can also require that traffic is authenticated, so only trusted computers get through.
- IPsec adds processing and troubleshooting work. Use it where the value is clear, such as database servers and domain isolation.

### In practice
- Create a connection security rule that requests Kerberos authentication on the Domain profile. Test it first, because requiring authentication wrongly cuts off connections:

```powershell
New-NetIPsecRule -DisplayName "Request auth for HQ servers" `
    -InboundSecurity Request -OutboundSecurity Request -Profile Domain
```

- Check whether security associations were created:

```powershell
Get-NetIPsecMainModeSA
Get-NetIPsecQuickModeSA
```

If a connection fails and IPsec rules are present, look in the Security log for IPsec events and check the main mode result first.

### Common mistakes
- Setting **Require** on a server before every client has the policy.
- Forgetting that Kerberos authentication needs correct clocks on both computers.
- Using IPsec when a simpler scoped firewall rule would do.
- Forgetting that IPsec traffic and ports (UDP 500 and 4500 for key exchange) must be allowed through any firewall in between.

### Key terms
- **IPsec**: a set of standards for authenticating and protecting IP traffic.
- **Connection security rule**: the rule that sets up IPsec between computers.
- **Security association (SA)**: the agreed keys and settings for a protected connection.
- **Transport mode / tunnel mode**: protecting host-to-host traffic or gateway-to-gateway traffic.

## Lesson 5: Manage rules with PowerShell and policy

On one server you can create rules by hand. On fifty you cannot. Rules for many computers should be written once and deployed through **Group Policy**, and PowerShell helps you build and check them.

### Key ideas
- Firewall settings are in a GPO under **Computer Configuration > Policies > Windows Settings > Security Settings > Windows Defender Firewall with Advanced Security**.
- A policy can set profile defaults, logging and rules. Link the GPO to the OU that holds the servers (see Module 28).
- Local rules and policy rules can combine. A profile setting decides whether **locally created rules** are merged. For servers, turning local rules off means only managed rules count, which is easier to audit.
- PowerShell can edit the GPO directly. Open it, add rules, then save it.
- The rules that are actually in effect are in the **active store**. Compare the active store with what you intended.
- Test rule changes on one server first and keep a way back in (a rule allowing RDP or WinRM from the admin subnet).
- Export the firewall configuration before a big change so you can restore it.

### In practice
- Write rules into a GPO:

```powershell
$gpo = Open-NetGPO -PolicyStore "corp.example.com\Server Firewall Policy"
New-NetFirewallRule -DisplayName "SMB from staff" -Direction Inbound -Protocol TCP `
    -LocalPort 445 -RemoteAddress 192.168.10.0/24 -Action Allow -Profile Domain -GPOSession $gpo
Set-NetFirewallProfile -Profile Domain -LogBlocked True -GPOSession $gpo
Save-NetGPO -GPOSession $gpo
```

- On a server, update policy and see what applies:

```powershell
gpupdate /force
Get-NetFirewallRule -PolicyStore ActiveStore | Where-Object Enabled -eq True |
    Select-Object DisplayName, Direction, Action
```

- Back up and restore the full configuration:

```powershell
netsh advfirewall export "C:\Backup\firewall.wfw"
netsh advfirewall import "C:\Backup\firewall.wfw"
```

### Common mistakes
- Deploying a "block all inbound" policy without an allow rule for remote management.
- Linking the GPO to the whole domain instead of the server OU.
- Editing the local firewall on a server and wondering why the policy overwrote it.
- Keeping no record of why each rule exists.

### Key terms
- **Group Policy firewall settings**: firewall rules and defaults delivered by a GPO.
- **Active store**: the combined set of rules a computer is using now.
- **Policy store**: where rules are saved, such as a GPO or the local computer.
- **Export / import**: saving and restoring the firewall configuration.

## Lesson 6: Firewall rules for domain controllers and admin tiers

A domain controller (DC) answers requests from every computer in the domain, so a careless firewall rule can lock out sign-in for everyone. The firewall on a DC should be on, and its rules should be deliberate: allow what Active Directory needs, and allow management only from the machines admins use.

### Key ideas
- Do not turn the firewall off on a DC. Installing the **Active Directory Domain Services** role adds inbound rules for the services a DC needs, and a DC normally uses the **Domain** profile.
- Common DC traffic: DNS on 53 (TCP and UDP), Kerberos on 88, LDAP on 389 (and LDAPS on 636), global catalog on 3268 (3269 over TLS), SMB on 445, Kerberos password change on 464, time on UDP 123, and the RPC endpoint mapper on 135 followed by **dynamic RPC ports** (49152 to 65535 by default on modern Windows).
- You normally leave the built-in AD DS rules alone and add **scope** (remote address) only where you are sure which clients exist. Over-tightening a DC is a frequent cause of "the domain stopped working" outages.
- **Admin tiers** split administration by risk. Tier 0 is the DCs and the systems that control identity, Tier 1 is servers and applications, Tier 2 is workstations and users. Admins sign in from a **privileged access workstation (PAW)** that matches their tier.
- Firewall rules can support the tiers: allow RDP (3389) and WinRM (5985 for HTTP, 5986 for HTTPS) to Tier 0 servers only from the PAW subnet, and from nowhere else.
- Outbound rules matter too. A DC rarely needs to browse the internet, so blocking its outbound web traffic reduces the damage if it is ever compromised. Test first: the DC may still need to reach time sources, update services and monitoring.
- Deploy DC rules through a GPO linked to the **Domain Controllers** OU, separate from the member server policy (Lesson 5).
- Document the dynamic RPC range you rely on. Narrowing it is possible but needs matching changes on the DC, so treat it as a planned change with testing and a rollback.

### In practice
- Look at the rules that the AD DS role added and which are enabled:

```powershell
Get-NetFirewallRule -DisplayGroup "Active Directory Domain Services" |
    Select-Object DisplayName, Direction, Enabled, Profile
```

- Add a management rule that allows RDP to DCs only from the PAW subnet. Here `192.168.50.0/24` is an example PAW subnet:

```powershell
New-NetFirewallRule -DisplayName "RDP from PAW subnet" -Direction Inbound -Protocol TCP `
    -LocalPort 3389 -RemoteAddress 192.168.50.0/24 -Action Allow -Profile Domain
```

- Check the profile on a DC after a restart. It should say `DomainAuthenticated`:

```powershell
Get-NetConnectionProfile | Select-Object Name, NetworkCategory
```

- From a client, test that the DC is reachable on the ports that matter before and after a change:

```powershell
Test-NetConnection -ComputerName HQ-DC01 -Port 389
Test-NetConnection -ComputerName HQ-DC01 -Port 88
```

- Before applying the policy to all DCs, link it to one DC, check sign-in, replication and DNS, then widen it.

### Common mistakes
- Disabling the firewall on a DC "to make it work" and never turning it back on.
- Blocking the RPC endpoint mapper or the dynamic RPC range, which breaks replication and many admin tools.
- Allowing RDP to Tier 0 servers from the whole corporate network instead of only the PAW subnet.
- Pushing a new DC policy to every DC at once with no way back in.
- Forgetting that a DC on the wrong network profile (not Domain) can apply the wrong rules.

### Key terms
- **Domain controller (DC)**: a server that holds a copy of the Active Directory database and answers sign-in requests.
- **Dynamic RPC ports**: the high port range that many Windows services use after the endpoint mapper on port 135.
- **Admin tier**: a level of administration grouped by how much damage a compromise can do, with Tier 0 the most sensitive.
- **Privileged access workstation (PAW)**: a hardened computer used only for administration.
- **Scope**: the local and remote addresses a firewall rule applies to.
