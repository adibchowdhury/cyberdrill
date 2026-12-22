# Module 25: Active Directory Fundamentals

## Lesson 1: Domains, trees and forests

**Active Directory Domain Services (AD DS)** is Microsoft's directory service. It stores information about users, computers, groups and other resources in one central database, and lets every machine in the organization sign users in and apply rules from one place. Instead of managing a local account database on each computer, you manage one directory.

### Key ideas
- A **domain** is the basic unit of AD DS: a set of objects (users, computers, groups) that share one database, one security boundary and one set of policies. A name like `harborline.local` identifies it.
- A **tree** is one or more domains that share a contiguous DNS namespace. `harborline.local` and `sales.harborline.local` are in the same tree.
- A **forest** is one or more trees that share one directory schema and configuration. The forest is the real security boundary of AD DS. The first domain you create is the **forest root domain**.
- The **schema** defines which object types and attributes the directory can hold. It is shared by the whole forest.
- Most small and mid-sized organizations use a single domain in a single forest. Add more domains only for a clear reason.
- A domain also has a short **NetBIOS name** (for example `HARBORLINE`) that older tools and the `DOMAIN\user` sign-in form still use.

### In practice
- Plan names before you build: the domain name is hard to change later. Use a name you own or a name reserved for internal use, and avoid single-label names.
- See the current forest and domain from a domain-joined machine with PowerShell (this needs the Active Directory module from the RSAT tools or a domain controller):

```powershell
Get-ADForest
Get-ADDomain
```

- Typical planning questions: how many sites, who administers what, and whether any group needs a separate security boundary.

### Common mistakes
- Creating extra domains to "organize" users. Organizational units do that without a new domain.
- Picking a domain name casually, then living with it for years.
- Thinking a domain is the strongest boundary. The forest is.

### Key terms
- **AD DS**: the directory service role in Windows Server.
- **Domain**: a unit of the directory with its own database and policies.
- **Tree**: domains sharing a contiguous DNS namespace.
- **Forest**: one or more trees sharing a schema and configuration.
- **Schema**: the definition of object types and attributes.

## Lesson 2: Domain controllers

A **domain controller (DC)** is a server that runs AD DS and holds a copy of the domain's directory database. It answers sign-in requests, checks passwords and hands out the tickets that let users reach resources. A domain without a working domain controller cannot sign anyone in.

### Key ideas
- The directory database is a file called `NTDS.dit`, stored by default under `C:\Windows\NTDS`. The `SYSVOL` folder holds group policy files and logon scripts and is shared to the network.
- Domain controllers are **multi-master**: you can change the directory on any writable DC, and the changes **replicate** to the others.
- Always run **at least two** domain controllers in a domain. If one fails, the other keeps users working.
- A **read-only domain controller (RODC)** holds a copy that cannot be changed directly. It suits branch offices with weak physical security.
- A **global catalog (GC)** server holds a partial copy of every domain in the forest, which is how a forest-wide search or sign-in finds a user in another domain.
- Five **FSMO roles** are single-holder jobs that cannot be done by many DCs at once: schema master and domain naming master (one each per forest), and RID master, PDC emulator and infrastructure master (one each per domain).
- A domain controller should be a dedicated, well-protected server. Do not use it as a general-purpose server.

### In practice
- List the domain controllers and see who holds the FSMO roles:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, IPv4Address, Site, IsGlobalCatalog
netdom query fsmo
```

- Check replication health between domain controllers:

```cmd
repadmin /replsummary
dcdiag /q
```

- Keep DC clocks accurate. Kerberos sign-in fails when clocks drift too far apart.

### Common mistakes
- Running only one domain controller and having no tested recovery plan.
- Installing other roles and applications on a domain controller.
- Restoring a very old domain controller backup, which can put stale data back into the domain.

### Key terms
- **Domain controller**: a server that runs AD DS.
- **Replication**: copying directory changes between domain controllers.
- **Global catalog**: a partial, forest-wide copy of the directory.
- **FSMO roles**: the five single-holder operations roles.
- **RODC**: a read-only domain controller.

## Lesson 3: Trusts

A **trust** is a relationship between two domains or forests that lets users in one be given access to resources in the other. Without a trust, a user in one domain has no standing in another.

### Key ideas
- Inside a forest, trusts between domains are created **automatically**. They are **transitive**: if A trusts B and B trusts C, then A trusts C.
- Trusts have a **direction**. In a one-way trust, the **trusting** domain holds the resources and the **trusted** domain holds the users who are allowed to reach them. In a two-way trust, each side trusts the other.
- A **forest trust** links two forests and is transitive between them. An **external trust** links two specific domains in different forests and is not transitive.
- A trust only makes access **possible**. Users still need permissions on the resource itself.
- Trusts depend on working DNS and network connectivity between the two sides.
- Trusts widen who might reach your resources, so create them only when there is a business need and keep them documented.

### In practice
- View trusts in **Active Directory Domains and Trusts** (`domain.msc`), or from PowerShell:

```powershell
Get-ADTrust -Filter *
```

- After a company merger, a forest trust often lets two directories share resources while each keeps its own administrators.
- Test a trust from the trust's Properties dialog and read the result before you rely on it.

### Common mistakes
- Assuming a trust grants access. It only allows permissions to be assigned.
- Creating a trust without checking that DNS can resolve names on both sides.
- Leaving old trusts in place after the partner organization is gone.

### Key terms
- **Trust**: a relationship that lets one domain accept users from another.
- **Transitive trust**: a trust that extends through connected domains.
- **One-way and two-way trust**: the direction in which trust flows.
- **Forest trust**: a trust between two forests.

## Lesson 4: Active Directory and DNS

AD DS depends on **DNS**. Computers do not find a domain controller by guessing: they ask DNS. If DNS is wrong, sign-in, group policy and joining the domain all fail, even when the domain controller itself is healthy.

{{visual:ad-dns-find-dc}}

### Key ideas
- Domain controllers publish **SRV records** in DNS, such as `_ldap._tcp.dc._msdcs.<domain>`, that tell clients which servers provide directory and Kerberos services.
- The easiest and most common setup is to install the **DNS Server role on the domain controller** and store zones **AD-integrated**, so they replicate with the directory.
- **Clients must use the domain's DNS servers.** Pointing a domain member at a public resolver such as your ISP or a public DNS service means it cannot find the domain controller.
- A DC usually points to itself or to another DC for DNS. The server's own address is a common choice for the first DC.
- Public DNS can be reached through **forwarders** on the internal DNS server, so clients only need one resolver address.
- Use a domain name that does not clash with real public names you do not own.

### In practice
- Check that the domain's records resolve:

```powershell
Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.harborline.local
nslookup harborline.local
```

- Run `dcdiag /test:dns` on a domain controller to test its DNS setup.
- Set a client's DNS server to the domain controller. In PowerShell:

```powershell
Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.20.30.10
```

### Common mistakes
- Setting clients' DNS to a public resolver and then wondering why the domain join fails.
- Forgetting that the domain controller itself needs correct DNS settings.
- Deleting SRV records during "cleanup" without knowing what publishes them.

### Key terms
- **SRV record**: a DNS record that points to a service and its server.
- **AD-integrated zone**: a DNS zone stored in and replicated by AD DS.
- **Forwarder**: a DNS server that receives queries your server cannot answer.

## Lesson 5: Promote a domain controller

**Promotion** turns a Windows Server into a domain controller. For the first one, it also creates the new forest and domain. Plan it carefully, because the choices you make (names, passwords, paths) are hard to change.

### Key ideas
- Before you start: a static IP address, a meaningful computer name, the correct time and a local administrator password you know.
- Install the **Active Directory Domain Services** role, then **promote** the server. Promotion is the step that makes it a domain controller.
- In the wizard or cmdlet you choose: add a domain controller to an existing domain, add a new domain, or **add a new forest**. The first DC in a company creates a new forest.
- You set the **domain name**, the **forest and domain functional levels**, and whether to install DNS and make it a global catalog.
- You set a **DSRM password**. Directory Services Restore Mode is a special boot mode used to repair or restore the directory, and its password is separate from normal accounts. Record it in a secure vault.
- Promotion ends with a restart. Afterward the local accounts are gone and sign-in uses domain accounts.

### In practice
- Install the role and promote the first DC in a new forest with PowerShell:

```powershell
Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
Install-ADDSForest -DomainName "harborline.local" -DomainNetbiosName "HARBORLINE" -InstallDns
```

- The cmdlet prompts for the DSRM password and restarts the server when it finishes.
- Verify the result after the restart: `Get-ADDomain`, `dcdiag`, and check that the SYSVOL and NETLOGON shares exist with `net share`.
- Add the second domain controller to the same domain as soon as you can.

### Common mistakes
- Promoting a server that still has a dynamic IP address.
- Losing the DSRM password.
- Forgetting to build a second domain controller.
- Choosing a domain name without thinking about the long term.

### Key terms
- **Promotion**: making a server a domain controller.
- **DSRM**: Directory Services Restore Mode, used for repair and restore.
- **Functional level**: the feature level a domain or forest is set to.

## Lesson 6: Join computers to a domain

A computer must **join** the domain before domain users can sign in on it and domain policy applies. Joining creates a **computer account** in the directory and sets up a secure relationship between the machine and the domain.

### Key ideas
- Before joining: the computer must reach a domain controller and use the domain's DNS servers, and you need an account allowed to join computers.
- By default, any authenticated user can join up to 10 computers to the domain. Administrators can join more, and many organizations restrict this.
- Joining creates a computer object, by default in the **Computers** container. Move it to the right OU afterward, so policy applies as intended.
- After joining, restart. Users then sign in as `HARBORLINE\username` or `username@harborline.local`.
- Servers (such as a file server) and workstations are both joined the same way.
- Windows Home editions cannot join a domain. Pro, Enterprise and Education can.

### In practice
- GUI: **System Properties**, then **Change**, choose **Domain**, enter the name and credentials.
- PowerShell, from an elevated prompt on the machine:

```powershell
Add-Computer -DomainName "harborline.local" -Credential HARBORLINE\Administrator -Restart
```

- Check membership with `Get-ComputerInfo` or by reading the domain in `systeminfo`. If the join fails, check the DNS server setting first, then connectivity to the domain controller.
- Verify the computer object exists in **Active Directory Users and Computers**.

### Common mistakes
- Joining before pointing the computer at the domain's DNS.
- Leaving new computers in the default Computers container.
- Not restarting after the join.
- Forgetting to remove a decommissioned computer's account from the directory.

### Key terms
- **Domain join**: adding a computer to a domain.
- **Computer account**: the directory object that represents a joined computer.
- **Domain user**: an account stored in AD DS rather than on one machine.

## Lesson 7: Functional levels and schema upgrades

Active Directory changes over time. New Windows Server versions add features, and some of them need the whole domain or forest to agree on a minimum version. **Functional levels** and the **schema** are how AD tracks that. Both are changed rarely and are hard to undo, so learn to check them before you touch them.

### Key ideas
- A **functional level** is a setting that decides which AD DS features are available. It is set per domain (the **domain functional level**) and for the forest (the **forest functional level**).
- The level is limited by the oldest domain controller. You cannot raise the level to one that a remaining domain controller's Windows Server version does not support, so retire old domain controllers first.
- Raising a level switches on features; it does not upgrade any computer. For example, the AD Recycle Bin needs a forest functional level of Windows Server 2008 R2 or higher.
- Treat raising a functional level as a one-way step. Back up the domain controllers and confirm replication is healthy first, and check Microsoft Learn for what lowering a level is still allowed to do on your version.
- The **schema** is the list of object classes and attributes that every AD object is built from. There is one schema for the whole forest, held by the **schema master** role.
- A new Windows Server version can need a **schema upgrade**, which adds classes and attributes. The upgrade is done with `adprep` (forest and domain preparation). When you promote the first domain controller of a newer version, the promotion wizard runs `adprep` for you if the account used is a member of Enterprise Admins, Schema Admins and Domain Admins.
- **Schema changes cannot be reversed**, and they replicate to every domain controller in the forest. That is why membership of the **Schema Admins** group should be empty except while a change is made.
- The schema version is stored as the `objectVersion` number on the schema object, and each Windows Server release has its own number.
- The usual upgrade order: prepare the schema, add the new domain controllers, move the operations master roles if wanted, retire the old domain controllers, then raise the functional levels.

### In practice
- Read the current levels:
  ```powershell
  Get-ADForest | Select-Object Name, ForestMode, SchemaMaster
  Get-ADDomain | Select-Object DNSRoot, DomainMode
  ```
- List the domain controllers and their operating systems, to see what is holding a level back:
  ```powershell
  Get-ADDomainController -Filter * | Select-Object Name, OperatingSystem, Site
  ```
- Read the schema version:
  ```powershell
  $schema = (Get-ADRootDSE).schemaNamingContext
  Get-ADObject $schema -Properties objectVersion | Select-Object objectVersion
  ```
- Check replication before any change:
  ```powershell
  repadmin /replsummary
  ```
- After the older domain controllers are gone and a backup exists, raise the levels, domain first and then the forest. Use the level your oldest remaining domain controller allows:
  ```powershell
  Set-ADDomainMode -Identity harborline.local -DomainMode Windows2016Domain
  Set-ADForestMode -Identity harborline.local -ForestMode Windows2016Forest
  ```
- If you run `adprep` by hand, run it from the installation media on the schema master, in an account that has the needed group memberships:
  ```cmd
  adprep /forestprep
  adprep /domainprep
  ```

### Common mistakes
- Raising the functional level before the last old domain controller is retired or demoted.
- Raising a level with no backup and no replication check.
- Leaving accounts in the Schema Admins group after a schema change.
- Believing a higher functional level upgrades the servers. It only allows new features.
- Running a schema upgrade in production without testing it in a lab copy first.

### Key terms
- **Functional level**: the setting that decides which AD DS features a domain or forest can use.
- **Schema**: the definition of every object class and attribute in the forest.
- **Schema master**: the operations master role that is the only place the schema can be changed.
- **adprep**: the tool that prepares a forest and its domains for a newer Windows Server version.
- **Schema Admins**: the group allowed to change the schema.
