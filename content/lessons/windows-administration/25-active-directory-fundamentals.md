# Module 25: Active Directory Fundamentals

## Lesson 1: Domains, trees and forests

Picture a company with two hundred employees and two hundred computers. Without any central system, each computer keeps its own list of people allowed to sign in. When a new colleague joins, someone has to create an account on every machine they might use. When a password changes, it has to change everywhere. When someone leaves, their account has to be found and removed from each computer, and if one is missed, a former employee can still sign in. **Active Directory Domain Services (AD DS)** is Microsoft's answer: one shared database that every computer asks. By the end of this lesson you should be able to explain what a domain, a tree and a forest are, why most companies only need one of each, and how to plan names for them.

### One directory instead of many account lists

AD DS is a **directory service**, which is a database built to hold information about the things on a network and to answer questions about them quickly. It stores **objects**: user accounts, computer accounts, groups, printers and shared folders. Each object has **attributes**, which are the facts stored about it. A user object, for example, has attributes for the sign-in name, the full name, the department and the group memberships.

The benefit is that sign-in and rules come from one place. When a user types a password at any computer that belongs to the directory, that computer sends the question to a server that holds the shared database. The server answers once for the whole company. A leaver's account is disabled in one place and stops working everywhere. Policies that control settings on computers are also kept in the directory, and later modules show how.

We will follow a made-up company called Harborline throughout this module. Its directory is called `harborline.local`.

### The domain: the basic building block

The **domain** is the basic unit of AD DS. It is a collection of objects that share one database, one set of security rules and one name. For Harborline, that name is `harborline.local`. The domain also has a short **NetBIOS name**, here `HARBORLINE`, which older tools and the `HARBORLINE\username` sign-in style still use.

Inside a domain, you can give some people the right to administer everything, and you can set policies that apply to the whole domain, such as how long passwords must be. Every computer that joins the domain accepts those rules. A domain is therefore both a way to manage people and a place where rules are enforced.

A domain is not the same as a physical location or a department. Harborline can have offices in three cities and still have just one domain, because the directory copy is spread across the offices by replication, which a later lesson covers.

### Trees: domains that share a name

Some organizations do need more than one domain, for example when two companies merge and each wants its own administrators. A **tree** is a set of domains arranged under a common DNS name. If Harborline creates a domain named `sales.harborline.local`, it is a **child domain** of `harborline.local`, and the two form one tree because the name continues from the parent. The first domain in the tree is its **root**.

The name matters because AD DS is built on DNS, the system that turns names into addresses. The domain name is a DNS name, and the hierarchy of domains follows the hierarchy of DNS names. That is why a child domain's name always ends with the parent's name.

### Forests: everything that shares a directory definition

A **forest** is one or more trees that share the same directory design and configuration. The first domain you create becomes the **forest root domain**, and every other domain you add joins that forest. Two domains in the same forest trust each other automatically, so a user in one can be given access to resources in the other.

What is shared across the forest is the **schema**, the definition of which object types and attributes exist. The schema says that a user object has a department attribute, for example. A change to the schema applies to every domain in the forest, which is why it is done carefully, as Lesson 7 explains. The forest also shares a **global catalog**, a searchable index of the whole forest, and some forest-wide settings.

The forest, not the domain, is the true **security boundary** of AD DS. That surprises many beginners. An administrator with enough rights in one domain of a forest can, in the worst case, take control of the others, because the domains share so much underneath. If two parts of an organization must be separated so that neither can ever control the other, they belong in different forests, not in different domains.

### How many do you need?

Most small and medium companies need exactly one forest with one domain. Microsoft's design guidance favors a single domain unless there is a clear reason for more. Extra domains add cost: more domain controllers, more policies to coordinate and a longer list of things that can fail.

People often create new domains to organize users, for example one per department or city. The tool for that job is the **organizational unit**, or OU, a folder inside a domain that groups objects and lets you apply policies and delegate control to just that group. OUs are cheap and easy to rearrange. Domains are neither. Reasons that do justify a second domain or forest include a legal requirement to keep administration apart, a company acquisition that cannot be merged yet, or very different security policies.

### Naming the domain

The domain name is one of the hardest choices to change later, so plan it before you build. Avoid single-label names such as `harborline` because DNS and some software handle them badly. Use a name that you control or that is reserved for internal use. Microsoft's guidance is to use a subdomain of a public name your organization owns, such as `ad.harborline.com`, so nobody else can ever claim it. This module uses `harborline.local` because it is a common lab convention, but `.local` is also used by multicast DNS on some networks, and a real deployment should follow the subdomain advice.

### In practice

You join a team that already runs Active Directory and want to see what you are working with. From a domain-joined machine that has the Active Directory PowerShell module (installed with RSAT or present on a domain controller), run:

```powershell
Get-ADForest
Get-ADDomain
```

`Get-ADForest` reports the forest name, the domains in it, the forest root, and which servers hold the forest-wide roles. `Get-ADDomain` reports the domain's DNS name and NetBIOS name, its functional level and the servers that hold the domain-wide roles. If the forest lists only one domain, you now know the design is the simple one.

When a manager says "we need a new domain for the finance team", you can ask what they need. If it is separate policies and a delegated administrator, an OU does it in minutes.

### Common mistakes

- Creating extra domains to "organize" users when OUs would do it.
- Choosing a domain name casually, then living with it for years.
- Believing the domain is the strongest security boundary. The forest is.
- Using a single-label domain name or one you do not own.

### Key ideas

- AD DS keeps users, computers and groups in one shared directory so sign-in and policy come from one place.
- A domain is the basic unit, with one database, one set of policies and a DNS name such as `harborline.local`.
- A tree is domains sharing a continuous DNS name. A forest is one or more trees sharing a schema and configuration.
- The forest is the security boundary. Most companies need one domain in one forest.
- Use OUs, not extra domains, to organize people and computers.

### Key terms

- **AD DS**: the directory service role in Windows Server.
- **Object**: an entry in the directory, such as a user, computer or group.
- **Domain**: a unit of the directory with its own database and policies.
- **Tree**: domains sharing a continuous DNS namespace.
- **Forest**: one or more trees sharing a schema and configuration.
- **Schema**: the definition of object types and attributes.
- **Organizational unit (OU)**: a container inside a domain for grouping objects.

## Lesson 2: Domain controllers

A directory is only useful if some server holds it and answers questions. In Active Directory, that server is a **domain controller**, or **DC**. When you sign in at a computer in the Harborline domain, the computer sends your name and a proof of your password to a domain controller, which checks them and replies. This lesson explains what a domain controller holds, why a domain needs more than one, and the special jobs that can only be done by one server at a time.

### What a domain controller holds

A domain controller is a server with the AD DS role and a copy of the domain's directory database. The database is a file called `NTDS.dit`, stored by default in `C:\Windows\NTDS`. Every user, group and computer account is in that file, along with the password hashes used to check sign-ins, which is why a domain controller is among the most valuable machines on any network.

Next to the database sits a shared folder called **SYSVOL**. It holds the files that computers fetch when they sign in, mainly group policy files and logon scripts. It is shared on the network so every domain member can read it, and it is copied between domain controllers.

A domain controller also does the work of **Kerberos**, the main sign-in protocol of Windows domains. It issues the **tickets** that prove who you are when you open a file share or a web application, so that you do not send your password to each server. Kerberos depends on the clocks being close together: by default the domain controller rejects a request whose time differs by more than five minutes. That is why accurate time is a basic requirement.

### Why there should always be two

A domain with a single domain controller has a single point of failure. If it stops, nobody can sign in to a computer that has not signed them in before, group policy cannot be read, and tools that look people up in the directory fail. Microsoft therefore recommends at least two domain controllers in every domain. Harborline runs `HQ-DC01` and `HQ-DC02` in its headquarters, so if one is being patched or has failed, the other keeps working.

This works because domain controllers are **multi-master**. Every writable domain controller has a full, editable copy of the database. You can reset a password on `HQ-DC01`, and **replication** copies the change to `HQ-DC02` within moments, and the other way round. Because changes can happen in two places at once, AD DS has rules for settling conflicts, so that it still ends up with one answer.

### Other types of domain controller

A **read-only domain controller (RODC)** holds a copy of the directory that cannot be changed on it. It is for places with weak physical security, such as a small branch office with no locked server room. If someone steals an RODC, they get a limited copy, because a password replication policy decides which accounts it may keep passwords for. Changes are made on a writable domain controller and flow to the RODC.

A **global catalog server** is a domain controller that also holds a partial copy of every domain in the forest: the objects, but only the most used attributes. It is how a search across the whole forest, or a sign-in that must look up group memberships in another domain, finds its answer without asking every domain. In a single-domain forest, make every domain controller a global catalog server, which is the default for the first one.

### Operations masters, the single-holder jobs

Multi-master has an exception. A handful of tasks must be done by one server only, otherwise two servers could make conflicting decisions. These **operations master** roles are also called **FSMO roles**, for flexible single master operations. There are five:

| Role | How many | What it does |
| --- | --- | --- |
| Schema master | One per forest | The only place the schema can be changed |
| Domain naming master | One per forest | Adds and removes domains in the forest |
| RID master | One per domain | Hands out blocks of numbers used to make unique security identifiers |
| PDC emulator | One per domain | Handles password changes, time sync and account lockouts |
| Infrastructure master | One per domain | Keeps references to objects in other domains up to date |

By default, the first domain controller holds all five. In a one-domain forest it is fine to leave them on one server, but you should know which, because you must move them to another domain controller before you remove the one that holds them. The PDC emulator is the busiest, because it is the reference clock for the domain and the first place password changes go.

### Treat a domain controller as special

Since a domain controller holds every credential, give it one job only. Do not install file sharing, a database or a web server on it. Do not browse the web from it. Limit who can sign in to it. Use Server Core where you can, as module 22 explained, since it has less software to attack. Back it up, and test that you can restore it. A very old backup restored onto a domain controller can bring back deleted objects and cause replication problems, so restores follow a documented procedure.

### In practice

You want to see the state of the directory before a maintenance window. List the domain controllers and where the roles are:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, IPv4Address, Site, IsGlobalCatalog
netdom query fsmo
```

The first command shows each controller, its address, which AD **site** (a group of well-connected subnets) it belongs to, and whether it is a global catalog. The second shows which server holds each of the five roles. Next, check that replication works:

```cmd
repadmin /replsummary
dcdiag /q
```

`repadmin /replsummary` summarizes the replication health between controllers and shows failures and how long ago the last success was. `dcdiag /q` runs a set of tests and prints only the problems, so silence means every test passed.

### Common mistakes

- Running only one domain controller and having no tested way to recover it.
- Installing other applications on a domain controller.
- Removing a domain controller without moving the roles it holds.
- Restoring an old backup without following the restore procedure.
- Ignoring clock problems until Kerberos starts rejecting sign-ins.

### Key ideas

- A domain controller runs AD DS and holds the directory database, `NTDS.dit`, and the SYSVOL share.
- It issues the Kerberos tickets that prove who users are, and depends on accurate time.
- Run at least two writable domain controllers per domain. They are multi-master and replicate to each other.
- An RODC suits insecure branch offices. A global catalog supports forest-wide searches.
- Five FSMO roles each belong to one server. Know where they are before you change a domain controller.

### Key terms

- **Domain controller**: a server that runs AD DS and holds the directory database.
- **Replication**: copying directory changes between domain controllers.
- **Kerberos**: the protocol that gives users tickets to prove who they are.
- **RODC**: a read-only domain controller.
- **Global catalog**: a partial, forest-wide copy of the directory.
- **FSMO roles**: the five single-holder operations master roles.

## Lesson 3: Trusts

Imagine Harborline buys a smaller company, Bluewater, which already has its own directory, its own users and its own administrators. For a while, Bluewater's staff need to open files on a Harborline file server, but nobody wants to create duplicate accounts or merge the two companies' directories yet. A **trust** is the tool for this: a relationship between two domains or forests in which one side agrees to accept the other's users.

### Why a user from another domain is a stranger

By default, a domain only knows its own users. Suppose a Bluewater employee tries to open a share on a Harborline server. The server asks a Harborline domain controller whether this person may open it. The domain controller has never heard of that account, so the request fails. A trust fixes this by letting the Harborline domain controller pass the question to the Bluewater domain controller, which can say "yes, I vouch for this person". The Harborline server then decides, as for any user, whether to grant access.

This leads to an important point. **A trust does not give anyone access.** It only makes it possible to grant access. After the trust exists, an administrator still has to put a Bluewater user or group into the permissions of the Harborline share. Without that second step, the user is recognized and still refused.

### Direction

Trusts have a **direction**, and the words are easy to mix up. In a trust relationship, the **trusting** domain is the one that holds the resources, and the **trusted** domain is the one that holds the users. The arrow of trust points from the trusting domain to the trusted one, but access flows the opposite way: users in the trusted domain reach resources in the trusting domain.

A **one-way trust** goes in a single direction. If Harborline trusts Bluewater, Bluewater's users can be given access to Harborline's resources, but not the other way round. A **two-way trust** is two one-way trusts combined, so each side's users can reach the other's resources. Choose one-way when only one group needs access. It gives less away.

### Transitive trusts and the ones that are made for you

A trust is **transitive** when it extends through other trusts: if domain A trusts B and B trusts C, then A also trusts C. Inside a forest, every domain automatically has a two-way, transitive trust with its parent or child. Because of that, all domains in a forest trust each other without anybody creating a trust by hand. When you add `sales.harborline.local` to the forest, those trusts are created for you.

Trusts between forests, or with something outside AD, must be created on purpose. The main kinds are:

| Trust | Links | Transitive? |
| --- | --- | --- |
| Forest trust | Two entire forests | Yes, between the two forests |
| External trust | One domain in one forest to one domain in another | No |
| Shortcut trust | Two domains in the same forest, to shorten the sign-in path | Yes |
| Realm trust | An AD domain and a non-Windows Kerberos realm | Either |

For the Bluewater case, a **forest trust** is usual because it covers every domain in both forests. An **external trust** is narrower, so it suits a limited need such as one partner domain. A **forest trust** is transitive only between the two forests it connects: it does not extend to a third forest.

### Trusts depend on name resolution and network access

A trust is only a set of agreements, and it needs the network to work. Each side's domain controllers must be able to find the other's by DNS and must be able to connect to them. If a Harborline server cannot resolve `bluewater.local`, the trust exists on paper and fails in practice. In an environment with two forests, you therefore set up DNS between them first, for example with a **conditional forwarder** that sends questions about `bluewater.local` to Bluewater's DNS servers.

Behind the trust sits a shared secret that the two domains use to talk to each other. It is changed automatically on a schedule. If it falls out of step, for instance after one side is restored from an old backup, the trust breaks and has to be reset.

### Trusts are a security decision

A trust widens the set of people who can be given access to your resources, so it has a security cost. Create one only for a real business need, name an owner for it and write down why it exists. Microsoft's defaults for a trust to another forest turn on **SID filtering**, which stops a trusted domain from claiming rights it was never given. Leave it on. For a trust where only a few resources are shared, **selective authentication** goes further: nobody from the other side can use a server until you explicitly allow them on that server.

### In practice

Open **Active Directory Domains and Trusts** (`domain.msc`) to see the trusts for a domain, or list them in PowerShell:

```powershell
Get-ADTrust -Filter *
```

For each trust, the output shows the other domain's name, the direction (`BiDirectional`, `Inbound` or `Outbound`) and the trust type, and the trust's Properties dialog shows whether it is transitive. When you build a trust for Bluewater, test it in its Properties dialog after you create it. The Validate option reports whether each side can talk to the other. Read the result before you tell anyone it is ready.

A year later, if the Bluewater merger is done and their accounts have been moved into Harborline, remove the trust. A trust with nobody using it is only exposure.

### Common mistakes

- Assuming a trust grants access, when it only allows access to be granted.
- Creating a trust before checking that DNS works for both sides.
- Making a trust two-way when one-way would do.
- Switching off SID filtering to make a problem go away.
- Leaving old trusts in place after the partner has gone.

### Key ideas

- A trust lets one domain or forest accept users vouched for by another.
- A trust makes access possible. Permissions still have to be given.
- The trusted domain holds the users and the trusting domain holds the resources.
- Trusts inside a forest are automatic, two-way and transitive. A forest trust links two forests. An external trust is not transitive.
- Trusts need working DNS and network paths, and are a security decision.

### Key terms

- **Trust**: a relationship that lets one domain accept users from another.
- **Transitive trust**: a trust that extends through connected domains.
- **One-way and two-way trust**: the direction in which trust flows.
- **Forest trust**: a trust between two forests.
- **External trust**: a non-transitive trust between two specific domains.
- **SID filtering**: a protection that stops a trusted domain claiming rights it was not given.

## Lesson 4: Active Directory and DNS

When a laptop starts at Harborline, it needs to find a domain controller. It cannot search the whole network, and it cannot guess. It asks DNS. If DNS gives the wrong answer or none, the laptop cannot sign anyone in, apply policy or join the domain, even when every domain controller is running perfectly. Most Active Directory problems that beginners meet turn out to be DNS problems, so this lesson shows how the two work together.

### How a computer finds a domain controller

Ordinary DNS records map a name to an address. Active Directory needs something more: a way to ask "which servers provide the sign-in service for `harborline.local`?" DNS has a record type for that called an **SRV record**. An SRV record names a service, the protocol and the domain, and points to the servers that provide it, with their ports.

When a domain controller starts, it registers its own SRV records in DNS. One of the main ones has the name `_ldap._tcp.dc._msdcs.harborline.local`. Break that name into parts: `_ldap` is the directory protocol, `_tcp` is the transport, `dc` means the entry is for domain controllers, and `_msdcs` is a special area of the zone reserved for Microsoft's AD services. The answer lists `HQ-DC01` and `HQ-DC02`.

Follow the process in the diagram. The laptop asks its DNS server for that SRV record. DNS returns the list of domain controllers. The laptop then looks up one of them to get its address, and connects to it to sign in. Every step depends on the laptop asking a DNS server that has these records.

{{visual:ad-dns-find-dc}}

There are also records that are specific to an AD **site**, so a laptop at a branch finds a domain controller nearby instead of one across the country.

### Where the DNS server should live

The simplest and most common design is to install the **DNS Server role on the domain controllers themselves**. The domain controllers then register their own records locally. Zones can be **AD-integrated**, meaning they are stored in the directory itself and replicate with it, so no separate DNS replication setup is needed, and changes can be made on any DNS server that holds the zone, with the same security as the rest of the directory.

The other benefit is availability. If Harborline runs DNS on both `HQ-DC01` and `HQ-DC02`, the loss of one does not stop name resolution. Clients are given both addresses.

### What clients must use

The rule for domain members is simple and absolute: **use the domain's DNS servers, and only those.** If a domain-joined computer is pointed at a public resolver, such as one from the internet provider or a public DNS service, it asks that resolver for `_ldap._tcp.dc._msdcs.harborline.local`. The public resolver has never heard of the name and answers that it does not exist. The computer concludes that there is no domain. Joining fails, or sign-in falls back to cached credentials and then to nothing.

Clients still need to reach internet names, and this is handled by a **forwarder** on the internal DNS server. A forwarder tells the server "if you cannot answer this yourself, ask that other server". The internal servers answer anything inside the domain and forward the rest to a public resolver.

A domain controller's own DNS setting matters too. A DC usually points to another DC first and itself second, or to itself, depending on the design. Never point it at a server outside the domain.

### Why the name needs to be safe

Because the domain name is a DNS name, an unwise choice can clash with the real internet. If Harborline used `harborline.com` internally while the public website of a real company called `harborline.com` exists elsewhere, staff would not be able to reach that site, since the internal DNS claims the name. Use a subdomain of a name you own for exactly this reason. The same trap exists for a name nobody owns today but somebody could register tomorrow: whoever buys it can then publish public records that your users may reach by accident, which is also a security risk.

### Reading the symptoms

Because so much depends on DNS, a few symptoms point straight at it. A computer that signs in slowly, taking a minute or more at the sign-in screen, is often trying a DNS server that does not answer before it moves on to one that does. Group policy that does not apply on one computer while it applies on others usually means that computer cannot find the domain controller's records, or is using a different DNS server from its neighbours. A domain controller that other computers cannot find at all often has an empty or outdated record set in its zone, for example after being renamed or given a new address without the records being refreshed. In each case, start by asking which DNS server the affected computer is really using, and ask that server the SRV question yourself. Reading the answer is much faster than guessing.

### In practice

A new laptop will not join the domain, and the error says the domain controller could not be contacted. Check DNS before anything else. From the laptop, look up the SRV record:

```powershell
Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.harborline.local
nslookup harborline.local
```

The first command should list `HQ-DC01` and `HQ-DC02`. If it fails with a name that does not exist, the laptop is using the wrong DNS server. The second command should return the addresses of the domain controllers. Look at which DNS server answered, shown at the top of the output.

Fix the DNS server on the laptop:

```powershell
Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.20.30.10, 10.20.30.11
```

On a domain controller, run `dcdiag /test:dns` to test its DNS setup and see which records are missing. When the records are missing, restarting the **Netlogon** service on the domain controller makes it register them again.

### Common mistakes

- Pointing clients at a public resolver and then wondering why joining fails.
- Forgetting that the domain controller itself needs the right DNS settings.
- Deleting SRV records during "cleanup" without knowing what publishes them.
- Using a domain name that belongs to someone else on the internet.
- Skipping the second DNS server, so one failure stops name resolution.

### Key ideas

- Computers find domain controllers by asking DNS for SRV records that domain controllers register themselves.
- Domain controllers usually run DNS, with AD-integrated zones that replicate with the directory.
- Domain members must use the domain's DNS servers only. A public resolver cannot find the domain.
- Internal DNS reaches the internet through forwarders.
- When a join or sign-in fails, check DNS first.

### Key terms

- **SRV record**: a DNS record that points to the servers providing a service.
- **AD-integrated zone**: a DNS zone stored in and replicated by AD DS.
- **Forwarder**: a DNS server that receives queries your server cannot answer.
- **Netlogon**: the service on a domain controller that registers its DNS records.

## Lesson 5: Promote a domain controller

Until now `HQ-DC01` has been a plain Windows Server. It has a name, a static address and the right time, but no directory. **Promotion** is the step that turns it into a domain controller. For the first server in a company it does more: it creates the whole forest and the first domain. Because the names, passwords and file locations you choose are hard to change afterwards, this lesson explains each decision before you make it.

### Install the role, then promote

Two separate steps are involved. First you install the **Active Directory Domain Services** role, which puts the AD DS software on the server, the same way you install any role in Module 22. Installing the role does not change what the server is. **Promotion** is the second step: it creates or joins a directory and makes the server a domain controller. In Server Manager, the post-deployment flag after the role installs offers "Promote this server to a domain controller". In PowerShell you use a command from the `ADDSDeployment` module.

Before you start, check the basics. The server needs a **static IP address**, a clear name such as `HQ-DC01` (renaming a domain controller later is possible but awkward), the correct time, and a local administrator password you know. It should point to a DNS server: during promotion of the first domain controller, that will be itself once DNS is installed, and you can set its DNS to its own address.

### The decisions in the wizard

The wizard asks one question first: **what kind of promotion is this?** There are three:

- **Add a domain controller to an existing domain.** Use it for the second and later controllers.
- **Add a new domain to an existing forest.** Use it for a child or tree domain.
- **Add a new forest.** Use it for the very first domain controller of a company.

For Harborline's first controller you choose a new forest and enter the root domain name `harborline.local`. Then come the other choices:

- **Forest and domain functional levels.** These decide which features are available. For a brand-new forest that will only have current domain controllers, choose the highest level the servers support. Lesson 7 explains why the level is set carefully.
- **Capabilities.** DNS Server and Global Catalog are ticked by default, and for the first domain controller the global catalog is required. Leave both on.
- **The DSRM password.** **Directory Services Restore Mode** is a special start-up mode that boots the server without AD running, so you can repair or restore the directory. Its administrator account is separate from every domain account and uses its own password. Choose a strong one and store it in a secure place. If you lose it and the directory is damaged, recovery gets much harder.
- **NetBIOS name and paths.** Accept `HARBORLINE`. The default paths put the database, log files and SYSVOL under `C:\Windows`, which is acceptable for a small domain.

Warnings about DNS delegation appear when the parent zone is not on this server. For a brand-new forest with its own DNS, you can ignore them. If Harborline later uses a subdomain of a public name instead, the delegation warning is a reminder that the parent zone, which lives elsewhere, may need an entry for the new zone. Read each warning once and decide whether it applies to your design instead of clicking past it.

### What the first controller is doing

It helps to know what is happening behind the progress bar. The server creates the directory database and fills it with the built-in objects, such as the default Administrator, the Domain Admins group and the default containers. It writes the SYSVOL folder, creates the DNS zone for the domain if you asked for DNS, and registers the SRV records you saw in Lesson 4. Then it generates the keys that Kerberos uses and sets its role as holder of all five operations master roles. None of that exists before promotion, which is why a half-finished promotion, interrupted by a power cut, is best discarded by reinstalling instead of repaired.

### What promotion does

The wizard runs a prerequisite check first, and warns about problems before it changes anything. Read its warnings. When you accept, it installs and configures the directory, creates the domain, and restarts the server. After the restart, one important thing has changed: the server no longer has its own local accounts. The local account database is replaced by the domain's, so you sign in with a domain account such as `HARBORLINE\Administrator`, and the password you had for the local administrator becomes the password for that domain account.

### Promotion in PowerShell

The same work in two commands. Installing the role and its tools:

```powershell
Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
```

Creating the forest:

```powershell
Install-ADDSForest -DomainName "harborline.local" -DomainNetbiosName "HARBORLINE" -InstallDns
```

`Install-ADDSForest` asks for the DSRM password, shows a summary and restarts the server when it finishes. On Server Core this is the normal method, since there is no wizard. The command has many more options, such as `-DatabasePath`, `-LogPath`, `-SysvolPath` and the functional levels. Leave them at their defaults unless you have a reason, and when you do set one, write the choice down. Add `-WhatIf` to see what the command would do without changing the server, which is a safe way to practise.

### Build the second controller straight away

A domain with one controller has no safety net. Once `HQ-DC01` is working, build `HQ-DC02`: install the role, set its DNS server to `HQ-DC01`, and choose "add a domain controller to an existing domain". It copies the directory from the first one, and from then on either can fail without stopping sign-in. Afterward, set the DNS settings of each to point to the other first and to itself second. This avoids a startup problem: a domain controller that starts before its DNS service is ready can fail to register its records if it only asks itself, while asking its partner first gives it an answer from a server that is already running. Also check that `HQ-DC02` holds a copy of the DNS zone and is a global catalog, so that losing `HQ-DC01` truly changes nothing for users.

### In practice

After the restart, check that the domain is healthy before anyone depends on it:

```powershell
Get-ADDomain
dcdiag
net share
```

`Get-ADDomain` proves the directory answers. `dcdiag` runs the standard tests. `net share` should list **SYSVOL** and **NETLOGON**; if they are missing, the domain controller is not fully started or has a replication problem. Then confirm that the DNS zone `harborline.local` exists in the DNS console and holds the `_msdcs` records.

### Common mistakes

- Promoting a server that still has a dynamic IP address.
- Losing the DSRM password.
- Leaving the domain with a single domain controller.
- Choosing a domain name without thinking about the long term.
- Installing the role and expecting the server to be a domain controller without promoting it.

### Key ideas

- Install the AD DS role first, then promote the server. Promotion is what makes it a domain controller.
- The first domain controller in a company creates a new forest, which also creates its first domain.
- Plan the domain name, the functional levels and the DSRM password before you begin.
- Promotion ends with a restart and replaces the local accounts with domain accounts.
- Build a second domain controller as soon as the first is healthy, and verify with `dcdiag` and `net share`.

### Key terms

- **Promotion**: making a server a domain controller.
- **DSRM**: Directory Services Restore Mode, used for repair and restore.
- **Functional level**: the feature level a domain or forest is set to.
- **NETLOGON and SYSVOL**: the shares on a domain controller used for sign-in and group policy files.

## Lesson 6: Join computers to a domain

A domain controller can only help computers it knows about. A new Harborline laptop starts out knowing only its own local accounts. **Joining the domain** introduces the laptop to the directory, so that domain users can sign in to it and its settings can be controlled by policy. This lesson explains what a join creates, what has to be true before you try it, and what to check when it fails.

### What a join does

When you join a computer to a domain, two things happen. First, a **computer account** is created in the directory. Computers are objects, just like users, and they have their own account and their own password. Second, the computer and a domain controller establish a **secure channel**: a trust between the machine and the domain, protected by that computer-account password. The machine changes that password regularly by itself, by default every 30 days.

After the join and a restart, the sign-in screen offers domain accounts. A user signs in as `HARBORLINE\mchen` or `mchen@harborline.local`. The first form uses the NetBIOS domain name, the second a user principal name. The computer asks a domain controller to check the password, and it applies the domain's group policies on startup. Local accounts still exist on the machine, and the local Administrator account is still useful when the domain cannot be reached.

Workstations and servers join the same way. A file server such as `HQ-FS01` must be a domain member to give permissions to domain users and groups.

### What must be true before you start

Joining fails for a few predictable reasons, and nearly all of them can be checked in under a minute before you start. Run through this list first, in this order, because an early failure usually causes the later symptoms:

1. **The computer can reach a domain controller on the network.** If it is on a different subnet or behind a firewall, the needed ports must be open.
2. **It uses the domain's DNS servers.** This is the most common cause. The computer finds a controller through DNS, so a DNS server that does not know `harborline.local` makes the join fail. Lesson 4 explains why.
3. **Its clock is close to the domain controller's**, within about five minutes, for Kerberos.
4. **You have an account allowed to add computers.** Domain administrators can. By default, ordinary authenticated users can also join up to ten computers each, a limit set by the domain. Many companies lower it to zero and make joining an IT task, so a delegated group of administrators handles it instead.
5. **The edition supports it.** Windows Home cannot join a domain. Pro, Enterprise and Education can. This is one reason a business buys Pro.

If you check these five and the join still fails, the cause is almost always outside the computer. A firewall between the subnet and the domain controllers, a DHCP server that hands out the wrong DNS address, or a cached DNS answer that is out of date are the usual suspects. Flush the cache with `ipconfig /flushdns` on the client and try again before you start suspecting the domain.

### Doing the join

In the graphical interface, open System Properties, choose Change next to the computer name, select Domain, type `harborline.local`, and give a name and password of an account that may add computers. In PowerShell, from an elevated prompt on the machine:

```powershell
Add-Computer -DomainName "harborline.local" -Credential HARBORLINE\Administrator -Restart
```

`-Credential` supplies the domain account allowed to add computers, which you are asked for when you run the command. `-Restart` restarts the computer when it finishes. A restart is required for the join to take effect, so do not skip it.

If you know where the account should go, you can name the OU at the same time with `-OUPath`, for example `-OUPath "OU=Workstations,OU=HQ,DC=harborline,DC=local"`. That avoids the next problem.

### Put the computer in the right place

Unless you say otherwise, the new computer account lands in the default **Computers** container. You cannot link group policy objects to that container, and so the computer misses the policies meant for its department. After joining, move the account to the right OU in Active Directory Users and Computers, or with `Move-ADObject`. Many companies change the default location so that new computers land in an OU that has basic policies. It is better still to join to the right OU in the first place.

### When the join fails

Read the error message, because it usually names the cause. "An Active Directory domain controller for the domain could not be contacted" almost always means DNS or the network. "The specified network password is not correct" is a credential problem. "The account is not allowed to join" or a quota message means the user has no rights or has used up the ten computers. Work through the checklist above in order: DNS, then connectivity, then credentials, then time. If the computer was joined to this domain before, the old computer account may still exist. Joining with the same name then either reuses it, if you have the rights, or fails with a message about the account already existing. Delete or reset the old account in the directory, and then try again. Never rename a machine to dodge the error, since the stale account will still be there.

### Leaving or retiring a computer

When a computer is retired, remove it from the domain and delete its account in the directory. If you only wipe the machine, the old computer account remains. It adds clutter, and a stale account can cause name conflicts when a new computer is given the same name. A regular clean-up of computer accounts that have not signed in for months keeps the directory tidy. Disable the accounts first and delete them after a grace period, so that a laptop which was only away on long leave can be recovered. The `lastLogonTimestamp` attribute, which `Get-ADComputer -Properties LastLogonDate` shows, is the usual way to find them.

### In practice

A new laptop, `HQ-LT042`, arrives from the supplier. You rename it, check that its DNS points to the domain controllers, and join it:

```powershell
Resolve-DnsName harborline.local
Add-Computer -DomainName "harborline.local" -OUPath "OU=Workstations,DC=harborline,DC=local" -Credential HARBORLINE\Administrator -Restart
```

The first command confirms that DNS can see the domain. After the restart, sign in with a domain account and run `systeminfo | findstr /B "Domain"` to see the domain name, or open Active Directory Users and Computers on a domain controller to confirm the computer object exists in the right OU.

### Common mistakes

- Joining before pointing the computer at the domain's DNS servers.
- Leaving new computers in the default Computers container, so policy never reaches them.
- Not restarting after the join.
- Leaving the accounts of retired computers in the directory.
- Trying to join a Windows Home computer.

### Key ideas

- A join creates a computer account and a secure channel between the machine and the domain.
- Check DNS, network access, time, rights and the Windows edition before you join.
- Use `Add-Computer` or System Properties, and restart afterward.
- Place the computer account in the right OU so policy applies.
- Remove retired computers from the directory.

### Key terms

- **Domain join**: adding a computer to a domain.
- **Computer account**: the directory object that represents a joined computer.
- **Secure channel**: the protected link between a domain member and a domain controller.
- **Domain user**: an account stored in AD DS rather than on one machine.
- **User principal name**: a sign-in name in the form `user@domain`.

## Lesson 7: Functional levels and schema upgrades

A directory built in 2025 and still in use in 2035 will outlive several versions of Windows Server. New versions bring features, and some features only work if every domain controller in the domain can support them. **Functional levels** are how Active Directory tracks that agreement. The **schema** is a different thing that also changes over time: it is the definition of what the directory can store. Both are changed rarely and are hard to undo, so the skill here is knowing how to read them and how to prepare before touching them.

### Functional levels: an agreement between domain controllers

A **functional level** is a setting that says which AD DS features are switched on. Imagine Harborline has three domain controllers: two on Windows Server 2025 and one old one on Windows Server 2016. A feature that only exists in 2025 cannot work properly when one controller does not understand it. The functional level resolves this: it sets a minimum version that every domain controller must meet, and features up to that level are allowed.

There are two kinds. The **domain functional level** applies to one domain, and the **forest functional level** applies to the whole forest. A domain's level can be higher than the forest's, and cannot be lower, as Microsoft's documentation states. Microsoft's documentation currently lists levels for Windows Server 2025, 2016 and 2012 R2 as supported, and lists which domain controller versions can run at each. A Windows Server 2022 domain controller, for example, works at the 2016 and 2012 R2 levels but not the 2025 level.

The level is limited by the **oldest domain controller**. You cannot raise a level to one that a remaining domain controller does not support. If a forgotten 2016 server is still a domain controller, you retire or upgrade it first. Raising the level is therefore the last step of an upgrade, not the first.

### What raising a level does and does not do

Raising a functional level does not upgrade any computer, and it does not change a single user's experience by itself. It only allows features that need the higher level. A well-known example is the **Active Directory Recycle Bin**, which lets you restore deleted objects, and which requires a forest functional level of Windows Server 2008 R2 or higher. Raising the level does not turn the Recycle Bin on either. You must enable it separately, and enabling it cannot be undone.

Treat raising a level as a decision you cannot take back, even where Microsoft documents limited ways to lower one. Before you do it, take a system-state backup of the domain controllers, check that replication is healthy, and read Microsoft Learn for what your version allows. Most organizations also wait until they are sure that no older domain controller will ever be added back, because adding one at a lower version later is blocked.

### The schema

The **schema** is the list of **object classes** and **attributes** that every object in the directory is built from. A class such as `user` is defined by which attributes it may or must have: a name, a password, a department. The schema is the same throughout the forest, and it is stored in the directory itself. Only the **schema master**, the FSMO role you met in Lesson 2, accepts changes to it, and only members of the **Schema Admins** group may make them.

Why would the schema change? A new Windows Server version often needs new classes and attributes before its first domain controller can join. Applications can also extend the schema: Microsoft Exchange does, for example. Each release has a **schema version** number, stored as the `objectVersion` attribute of the schema object. Reading it tells you which release prepared your forest.

### Why schema changes need care

Schema changes have three properties that make them serious. They **cannot be reversed**: you can mark an attribute as unused, but you cannot remove it. They **replicate to every domain controller** in the forest, so a mistake spreads everywhere. And they take effect forest-wide, so a flawed change affects every domain.

Because of this, the Schema Admins group should be **empty most of the time**. Add an account only for the duration of an approved change, then take it out. Test any extension in a lab copy first.

### How a schema upgrade is done

The tool for preparing the forest and domains for a newer Windows Server version is **adprep**. Two parts exist: `adprep /forestprep` extends the schema and prepares the forest, and `adprep /domainprep` prepares each domain. You do not usually run it by hand. When you promote the first domain controller of a newer version, the promotion process runs adprep for you if the account used belongs to **Enterprise Admins**, **Schema Admins** and **Domain Admins**. If you run it yourself, run it from the installation media with those memberships, on a computer that can reach the schema master (and the infrastructure master for `/domainprep`).

### The order of a normal upgrade

1. Check replication and take backups.
2. Prepare the schema, either with adprep or by promoting the first new domain controller.
3. Add the new domain controllers.
4. Move the operations master roles to the new servers if you want to.
5. Demote and remove the old domain controllers.
6. Raise the domain functional level, then the forest functional level.

Each step can be checked before the next begins, and the irreversible one comes last. The ordering matters for a reason. The schema has to be ready before a newer controller can join, so it comes first. The old controllers must be gone before the level is raised, because the level is what stops them from ever coming back. A team that raises the level early finds out that it cannot add the controller it still needs, and a team that raises it late loses nothing but time, so when you are unsure, wait.

### In practice

Before planning an upgrade, find out where you are. Read the levels and the schema master:

```powershell
Get-ADForest | Select-Object Name, ForestMode, SchemaMaster
Get-ADDomain | Select-Object DNSRoot, DomainMode
```

`ForestMode` and `DomainMode` show the current levels. Then list the controllers and their operating systems, to find the one holding the level back:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, OperatingSystem, Site
```

Read the schema version, and check replication:

```powershell
$schema = (Get-ADRootDSE).schemaNamingContext
Get-ADObject $schema -Properties objectVersion | Select-Object objectVersion
repadmin /replsummary
```

When only current domain controllers remain and a backup exists, raise the levels, the domain first and then the forest, to a level that your oldest controller allows:

```powershell
Set-ADDomainMode -Identity harborline.local -DomainMode Windows2016Domain
Set-ADForestMode -Identity harborline.local -ForestMode Windows2016Forest
```

### Common mistakes

- Raising the functional level before the last old domain controller is retired.
- Raising a level with no backup and no replication check.
- Leaving accounts in Schema Admins after a schema change.
- Thinking a higher level upgrades the servers. It only allows features.
- Running a schema upgrade in production without testing it first.

### Key ideas

- A functional level sets the minimum domain controller version, and so the features available. It exists per domain and for the forest.
- The oldest domain controller limits the level. Retire old controllers before raising it.
- Raising a level upgrades nothing by itself. Treat it as one-way.
- The schema defines every object class and attribute. Changes cannot be reversed and replicate forest-wide.
- Keep Schema Admins empty, test first, and do the irreversible steps last.

### Key terms

- **Functional level**: the setting that decides which AD DS features a domain or forest can use.
- **Schema**: the definition of every object class and attribute in the forest.
- **Schema master**: the operations master role that accepts schema changes.
- **adprep**: the tool that prepares a forest and its domains for a newer Windows Server version.
- **Schema Admins**: the group allowed to change the schema.
- **AD Recycle Bin**: an optional feature that allows deleted objects to be restored.
