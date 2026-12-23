# Module 25: Active Directory Fundamentals

Imagine a company with two hundred employees and two hundred computers. Without a central system, each computer keeps its own list of who may sign in. A new starter needs an account created on every computer they use, and when someone leaves, an administrator has to visit each computer to remove them. **Active Directory Domain Services (AD DS)** is the Windows solution to this: one directory of users, computers and groups that every computer in the organisation consults. This module explains how that directory is organised, which servers run it, how computers find those servers, how you build the first one, how a computer joins, and how the directory is upgraded over the years. The running example is a company called Harborline, with the domain name `harborline.local`, two domain controllers `HL-DC01` and `HL-DC02`, a file server `HL-FS01` and a workstation `HL-PC07`.

## Lesson 1: Domains, trees and forests

When a Harborline employee sits down at any computer in the building and types a username and password, something has to decide whether the password is right. If every computer kept its own list, the employee would need a separate account on each. Active Directory moves that list to one place. This lesson explains how the directory is organised into domains, trees and forests, so that you can read a diagram of someone's environment, choose a sensible design for a new one, and avoid the common mistake of building too much structure. By the end you will be able to define each of those terms and say which one is the real security boundary.

### What the directory stores

AD DS keeps a database of **objects**. An object is a user, a computer, a group of users, a printer, a shared folder or a policy, and each one has **attributes**: a user has a name, a password, a department and a phone number; a computer has a name and an operating system. Computers use the directory to answer two questions. One is authentication: is this person who they say they are? The other is authorisation: is this person allowed to open this folder? Because every computer asks the same directory, one change, such as disabling a leaver's account, takes effect everywhere.

The directory is organised as a hierarchy, much like folders on a disk. A user object sits inside a container, which sits inside the domain. You will meet the containers shortly, and in the module on Group Policy you will see why where an object sits decides which rules reach it.

### The domain

The **domain** is the basic unit. A domain is a collection of objects that share one directory database, one set of security policies and one set of administrators. It has a DNS-style name, such as `harborline.local`. It also has a short **NetBIOS name**, here `HARBORLINE`, which older tools and the `HARBORLINE\username` sign-in form still use. For most organisations the domain is the whole directory: all of Harborline's users and computers live in `harborline.local`.

The domain is also where the rules are kept. Password length, how often passwords expire and when an account locks after wrong guesses are set once for the domain, not computer by computer. A computer that joins the domain, which lesson 6 covers, starts following those rules without anyone visiting it.

### Trees and forests

Sometimes a company needs more than one domain, for example after buying another company. Domains are grouped in two larger structures. A **tree** is a set of domains that share a continuous DNS name. `harborline.local` and its child `sales.harborline.local` form a tree, because the child's name ends with the parent's. A **forest** is one or more trees that share a single schema and configuration. The first domain you create becomes the **forest root domain**, and every other domain in the forest is connected to it by automatic trusts, which lesson 3 explains.

The **schema** is the rulebook that says which kinds of object and which attributes the directory can hold. Because it is shared, a change to the schema affects every domain in the forest. That is one reason a forest is treated as a single unit.

### Which boundary is the strong one

It is natural to assume that separate domains are separate security zones. They are not quite. A domain is a boundary for policies and replication, but an administrator with enough rights in one domain of a forest can take steps that affect the others, because they share a schema and a configuration. Microsoft's guidance therefore treats the **forest** as the true security boundary. If two parts of an organisation must be fully isolated from each other's administrators, they belong in separate forests, linked by a trust only if they need to share resources.

### Keep the design small

The most common beginner error is to create a new domain whenever the organisation chart has a new box. Each extra domain adds domain controllers to run, trusts to maintain and complexity to every upgrade. You organise users inside one domain with **organisational units (OUs)**, which are folders within the directory, and you can delegate control over an OU to someone without giving them control of the whole domain. Most small and mid-sized organisations use one domain in one forest, and add a domain only for a clear reason, such as a legal need for separate administration or a merged company that must stay separate.

The name deserves care, because renaming a domain later is difficult. Use a name that your organisation owns, such as a subdomain of your registered public name, or one reserved for internal use. Avoid a **single-label name** such as `harborline`, with no dot, because some software handles those badly.

### In practice

- Plan names before you build. Write down the domain name, the NetBIOS name and who will administer what.
- See the forest and domain from a domain-joined machine. The commands need the Active Directory PowerShell module, which comes with the Remote Server Administration Tools or with a domain controller. `Get-ADForest` returns the forest name, the root domain and the forest mode, and `Get-ADDomain` returns the domain name, NetBIOS name and domain mode:
  ```powershell
  Get-ADForest
  Get-ADDomain
  ```
- Typical planning questions: how many sites there are, who administers which part, and whether any group needs a separate security boundary.

### Common mistakes

- Creating extra domains to "organise" users. Organisational units do that without a new domain.
- Picking a domain name casually, then living with it for years.
- Thinking a domain is the strongest boundary. The forest is.
- Choosing a single-label domain name.

### Key ideas

- AD DS is one central directory of objects, so that all computers use the same accounts and policies.
- A domain shares one database, one set of policies and one set of administrators. A tree is domains with a continuous DNS name. A forest is one or more trees with one schema.
- The forest is the real security boundary.
- Use organisational units, not new domains, to organise users.
- Choose domain names carefully, because they are hard to change.

### Key terms

- **AD DS**: the directory service role in Windows Server.
- **Domain**: a unit of the directory with its own database and policies.
- **Tree**: domains sharing a continuous DNS namespace.
- **Forest**: one or more trees sharing a schema and configuration.
- **Schema**: the definition of object types and attributes.
- **Organisational unit (OU)**: a folder inside a domain used to group objects and delegate control.

## Lesson 2: Domain controllers

A directory is only useful if there is a server that holds it and answers questions about it. At Harborline, every morning two hundred people sign in within the same half hour, and each sign-in is a question to the directory: is this password correct, and which groups does this person belong to? The servers that answer are called **domain controllers**. This lesson explains what a domain controller holds, why a domain should always have more than one, how changes travel between them, and what the special single-holder roles do. By the end you will be able to describe a healthy domain controller setup and run the commands that check it.

### What a domain controller is

A **domain controller (DC)** is a server running the AD DS role that holds a copy of its domain's directory. It checks passwords when people sign in and issues the **tickets**, small signed proofs of identity, that let people reach file servers and other resources without typing their password again. If no domain controller can be reached, domain users cannot sign in to computers that have not signed them in before, and many services stop. For that reason, domain controllers are among the most important servers in any Windows network.

On disk, the directory is a database file called `NTDS.dit`, stored by default under `C:\Windows\NTDS`. Next to it is the **SYSVOL** folder, which holds Group Policy files and logon scripts. SYSVOL is shared over the network so that every computer can read the policies that apply to it. The protection of these two items is the protection of the domain: anyone who can copy `NTDS.dit` can try to crack every password in it, which is why domain controller backups and disks must be treated as highly sensitive.

### Why there should always be at least two

A domain with one domain controller has a single point of failure. If it fails, nobody can sign in until it is rebuilt or restored, which can take hours. With two, the second keeps working while the first is repaired, and users hardly notice. This is possible because domain controllers are **multi-master**: you can change the directory on any writable domain controller, such as resetting a password on `HL-DC01`, and the change is copied to the others. That copying is called **replication**. Inside a site the controllers notify each other within seconds, and between distant sites replication runs on a schedule you control. If replication stops, the controllers drift apart, and users see odd symptoms such as a new password working on one controller and not on another.

### Special kinds of controller

A **read-only domain controller (RODC)** holds a copy of the directory that cannot be changed directly. It suits a branch office where the server may not be physically secure: if someone steals it, the attacker can read only the passwords that were allowed to be cached there, and cannot make changes that replicate to the rest of the domain.

A **global catalog (GC)** server holds every object of its own domain and a partial copy of every other domain in the forest. It lets a search or a sign-in find a user in another domain without contacting a controller of that domain. In a single-domain forest, every domain controller can simply be a global catalog, which is the recommended setting.

### The single-holder roles

Most work can happen on any controller, but five jobs cannot safely be done by several controllers at once, so each is held by exactly one. These are the **FSMO roles** (flexible single-master operations). Two exist once per forest: the **schema master**, the only controller on which the schema can be changed, and the **domain naming master**, which adds or removes domains. Three exist once per domain: the **RID master**, which hands out blocks of numbers used to create unique security identifiers; the **PDC emulator**, which is the reference for time and password changes and the first stop for lockout checks; and the **infrastructure master**, which keeps track of references to objects in other domains. In a small single-domain forest, all five can sit on the first controller. You need to know who holds them, because if that server is lost, you move the roles to a healthy controller.

### Keep them clean and in time

A domain controller should do nothing else. Putting a database, a file share or an application on one enlarges the attack surface of the most valuable server in the network. Also, keep every controller's clock accurate. The sign-in protocol, **Kerberos**, rejects tickets when the clocks of the two computers differ by more than a small tolerance, five minutes by default. The PDC emulator is the time source for the domain, and the other computers follow it.

Finally, plan restores carefully. Restoring a very old backup of a controller can put back objects that were later deleted, and it can disturb replication, so the restore procedure is one to rehearse in a lab before you need it.

### In practice

- List the domain controllers and see who holds the single-holder roles. The first command shows each controller's name, address, site and whether it is a global catalog, and the second prints the five role holders:
  ```powershell
  Get-ADDomainController -Filter * | Select-Object Name, IPv4Address, Site, IsGlobalCatalog
  netdom query fsmo
  ```
- Check replication health. `repadmin /replsummary` summarises successes and failures for every controller, and `dcdiag /q` prints only the tests that fail, so no output is good news:
  ```cmd
  repadmin /replsummary
  dcdiag /q
  ```
- Check the time source and the offset from the domain with `w32tm /monitor`.

### Common mistakes

- Running only one domain controller and having no tested recovery plan.
- Installing other roles and applications on a domain controller.
- Restoring a very old domain controller backup, which can put stale data back into the domain.
- Letting a domain controller's clock drift, so that sign-ins fail.

### Key ideas

- A domain controller holds a copy of the directory (`NTDS.dit`) and the SYSVOL share, and answers sign-in requests.
- Run at least two, and keep them dedicated and protected.
- Domain controllers are multi-master. Changes made on one replicate to the others.
- An RODC holds a read-only copy for less secure sites. A global catalog holds a partial copy of the whole forest.
- Five FSMO roles each have one holder: two per forest and three per domain.
- Kerberos needs accurate clocks.

### Key terms

- **Domain controller**: a server that runs AD DS.
- **Replication**: copying directory changes between domain controllers.
- **Global catalog**: a partial, forest-wide copy of the directory.
- **FSMO roles**: the five single-holder operations roles.
- **RODC**: a read-only domain controller.
- **Kerberos**: the ticket-based sign-in protocol that AD DS uses.

## Lesson 3: Trusts

A user's account lives in one domain, but the files they need may live in another. After Harborline buys a smaller company called Northwind, whose staff have accounts in their own directory, somebody asks: can Northwind's accountants open the finance share on `HL-FS01` without getting a second set of Harborline accounts? A **trust** is the mechanism that makes this possible. This lesson explains what a trust is, how its direction and transitivity work, what a trust does and does not do, and how to look at one. By the end you will be able to draw the trust that a described situation needs and explain why it is not by itself a permission.

### What a trust is

A **trust** is a relationship between two domains or two forests in which one side agrees to accept the sign-ins that the other side's domain controllers have verified. Without a trust, a domain controller in Harborline knows nothing about Northwind's users and rejects them. With one, a Northwind user can sign in to their own domain, and the Harborline file server can accept that identity and check it against its permissions.

The sign-in itself is a short conversation. The accountant's computer asks a Northwind domain controller for a ticket for the Harborline file server. The Northwind controller cannot issue a ticket for a server it does not manage, so it sends the computer to a Harborline controller, which accepts the proof of identity because the trust says it may. That referral is the work the trust does. It is also why both sides' domain controllers must be able to find each other.

### Direction

Trusts have a **direction**, and the terms confuse most people at first. In a **one-way trust** the **trusting** domain is the one that holds the resources, and the **trusted** domain is the one whose users are allowed to reach them. Imagine Harborline's file server in the trusting domain and Northwind's accountants in the trusted domain: Harborline trusts Northwind, so Northwind users can be given access to Harborline resources, but not the other way round. A **two-way trust** works in both directions. Choose one-way when only one side needs access, because the less trust you create, the less there is to abuse.

### Transitivity

A trust is **transitive** if it extends through the domains it connects: when A trusts B and B trusts C, then A trusts C. Inside a forest, Windows creates trusts between a parent and its children automatically, and they are two-way and transitive, which is why every domain in a forest can reach every other one. Trusts between forests need to be created by an administrator. A **forest trust** links two whole forests and is transitive between them, so every domain in one forest can be reached from every domain in the other, subject to permissions. An **external trust** links two specific domains in different forests, and it is **not transitive**. It is the narrower choice when you want to share between exactly two domains.

### A trust makes access possible, not automatic

This point is the heart of the lesson. A trust only lets the other side's users be *recognised*. It does not give them any rights. The Northwind accountants still need permissions on the finance share, set in the normal way, for example by adding a Northwind group to the share's access list. If you create a trust and then wonder why nobody can open anything, this is the reason. The reverse matters for security as well: a trust widens the set of people who *could* be given access, and the accounts in the other domain are protected only as well as that domain's administrators protect them. For this reason, create trusts only for a clear business need, document them, and remove them when the partnership ends.

### What trusts depend on

Trusts work through domain controllers talking to each other, so they depend on the network and on DNS. Each side must be able to find the other's domain controllers by name, which usually means setting up conditional forwarders or stub zones so that each DNS server can resolve the other domain's names. They also depend on open network paths between the controllers. A trust that worked and then stops, because of a firewall change or a DNS change, produces sign-in failures for the people who depended on it. When you create one, test it from the trust's properties and read the result before you rely on it.

### In practice

- View trusts in **Active Directory Domains and Trusts** (`domain.msc`), or from PowerShell. The output lists each trust's name, direction and type:
  ```powershell
  Get-ADTrust -Filter *
  ```
- After a company merger, a forest trust often lets two directories share resources while each keeps its own administrators.
- Check that names resolve on both sides before creating the trust, for example with `Resolve-DnsName northwind.local`.
- Test a trust from the trust's **Properties** dialog, using the **Validate** option.

### Common mistakes

- Assuming a trust grants access. It only allows permissions to be assigned.
- Creating a trust without checking that DNS can resolve names on both sides.
- Making a two-way trust when one-way is enough.
- Leaving old trusts in place after the partner organisation is gone.

### Key ideas

- A trust lets one domain or forest accept users verified by another.
- In a one-way trust, the trusting side holds the resources and the trusted side holds the users.
- Trusts inside a forest are automatic, two-way and transitive. Forest trusts are transitive, external trusts are not.
- A trust makes access possible. Permissions still have to be set.
- Trusts need working DNS and network paths, and should be limited, documented and reviewed.

### Key terms

- **Trust**: a relationship that lets one domain accept users from another.
- **Transitive trust**: a trust that extends through connected domains.
- **One-way and two-way trust**: the direction in which trust flows.
- **Forest trust**: a trust between two forests.
- **External trust**: a non-transitive trust between two specific domains.

## Lesson 4: Active Directory and DNS

When the workstation `HL-PC07` starts up, it needs to find a domain controller. It cannot search the whole network, and it does not know the controllers' addresses in advance. It asks **DNS**, the service that answers questions about names, and DNS tells it. This is why, in Windows, almost every Active Directory problem begins with DNS: if the answer is wrong or missing, sign-in, Group Policy and domain join fail, even when the domain controllers themselves are perfectly healthy. By the end of this lesson you will know what the directory publishes in DNS, how clients use it, how to set up DNS for a domain, and how to test it.

{{visual:ad-dns-find-dc}}

The diagram shows a new PC asking for a domain controller. Follow the blue line first: the PC sends a DNS question to `HL-DC01`, which answers from the SRV records it holds. Then follow the amber line, where the PC joins the domain and signs in with the controller it was told about, and the violet line, where the two controllers replicate. Finally follow the red line: the same question sent to a public resolver is dropped, because the public internet knows nothing about `harborline.local`.

### What the domain controllers publish

DNS can hold more than the address of a computer. It can hold **SRV records**, which say "this service is available on this server, on this port". When a domain controller starts, it registers a set of them in the domain's DNS zone, such as `_ldap._tcp.dc._msdcs.harborline.local`, which means "the directory service (LDAP) over TCP, on a domain controller of this domain", plus matching records for Kerberos. A client that needs to sign in asks for the record, receives the names of the controllers, then looks up their addresses and connects. The records also include the site, so that a client in a branch office finds a nearby controller first.

### Where the DNS server lives

The simplest and most common design installs the **DNS Server role on the domain controllers themselves**. The domain's zone is then stored **AD-integrated**, which means the zone's records are kept in the directory database and replicated by the same mechanism as everything else, so there is no separate zone transfer to maintain. When you promote the first domain controller, the wizard offers to install DNS and does so by default, and it is usually right to accept.

It follows that every domain controller that runs DNS holds the whole zone, so a client can ask any of them. That is the other reason to run at least two controllers with DNS on both: if `HL-DC01` is down, clients that list `HL-DC02` as their second DNS server keep finding the domain without any help from you.

### Clients must use the domain's DNS

This is the rule behind most failures. A domain member must use a DNS server that knows the domain, which means a domain controller or another internal DNS server. If a workstation's DNS setting points at a public resolver, for example an internet provider's server, the workstation asks it about `_ldap._tcp.dc._msdcs.harborline.local`. The public server has never heard of that name, and answers "no such name". The workstation concludes there is no domain and the join fails. The same applies to the domain controllers. A domain controller normally points at itself or at another domain controller for DNS, not at a public server.

The workstation still needs the internet, and the solution is a **forwarder**. You configure the internal DNS server to pass any question it cannot answer, such as `microsoft.com`, to a public resolver. Clients then need only one resolver address, the internal one, and get both internal and internet names.

Choose the domain name with DNS in mind too. A domain called `harborline.com` would collide with the real public name if the company does not control it. Use a name your company owns, or one reserved for internal use.

### Testing DNS

When something fails, test DNS before touching the directory. Ask for the SRV record directly: if it returns controller names, DNS is publishing correctly. Ask for the domain name itself, which should return the controllers' addresses. And on a controller, `dcdiag /test:dns` runs a series of DNS checks for you and reports which one fails. Do not delete SRV records during a clean-up unless you know what publishes them: the `Netlogon` service on each controller recreates them, but until it does, clients cannot find that controller.

### In practice

- Check that the domain's records resolve. The first command should list the controllers, with port 389 and their names; the second should return their addresses:
  ```powershell
  Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.harborline.local
  nslookup harborline.local
  ```
- Run `dcdiag /test:dns` on a domain controller to test its DNS setup.
- Set a workstation's DNS server to the domain controller, then confirm with `Get-DnsClientServerAddress`:
  ```powershell
  Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.20.30.10, 10.20.30.11
  ```
- If a join fails, run `ipconfig /all` on the workstation and read the DNS server line first.

### Common mistakes

- Setting clients' DNS to a public resolver and then wondering why the domain join fails.
- Forgetting that the domain controller itself needs correct DNS settings.
- Deleting SRV records during "cleanup" without knowing what publishes them.
- Using a public name that the company does not own as the domain name.

### Key ideas

- Computers find domain controllers by asking DNS for SRV records that the controllers publish.
- Installing DNS on the domain controllers with AD-integrated zones is the usual design.
- Domain members and domain controllers must use the domain's DNS servers, never only a public resolver.
- Forwarders let the internal DNS server answer internet names too.
- When anything in the domain misbehaves, test DNS first.

### Key terms

- **SRV record**: a DNS record that points to a service and its server.
- **AD-integrated zone**: a DNS zone stored in and replicated by AD DS.
- **Forwarder**: a DNS server that receives queries your server cannot answer.
- **LDAP**: the protocol clients use to query the directory.

## Lesson 5: Promote a domain controller

Everything so far has described the directory as if it already existed. Now you build it. A new Windows Server has no directory on it, and it becomes a domain controller through **promotion**. For the very first controller in a company, promotion also creates the forest and the domain. The choices made during that one step, the name, the passwords and the file locations, are hard to change afterwards, so preparation matters more than the commands. By the end of this lesson you will be able to prepare a server for promotion, make the choices in the right way and verify the result.

### Before you promote

A short checklist prevents most problems. The server needs a **static IP address**, because every client will find it through that address (lesson 3 of module 22 showed how to set one). It needs a meaningful **computer name**, because renaming a controller later is awkward. Its clock should be right, and its network connection should work. You need to be signed in as the local Administrator, because for a new forest that is what the installation requires. And its DNS setting should point at itself, since it will be the DNS server for the domain, or at an existing domain controller when you are adding to a domain that already exists.

### Two steps: install the role, then promote

Installing the **Active Directory Domain Services** role only puts the files on the server. The server is not yet a domain controller. The second step, **promotion**, configures the directory. In Server Manager, the role installation ends with a link, **Promote this server to a domain controller**, which opens the Active Directory Domain Services Configuration Wizard. In PowerShell the role comes from `Install-WindowsFeature` and promotion from a cmdlet in the `ADDSDeployment` module.

The first choice is the **deployment operation**: add a domain controller to an existing domain, add a new domain to an existing forest, or **add a new forest**. The first controller in a company creates a new forest. Every later controller is added to the existing domain.

### The choices you make

For a new forest you set the **root domain name**, here `harborline.local`, and the NetBIOS name, `HARBORLINE`. You choose the **forest and domain functional levels**, which decide which features are available and which Windows Server versions the other controllers may run (lesson 7). Microsoft advises setting the highest level your environment can support. You choose whether to install the **DNS server** and make it a **global catalog**, and for a new forest both are the right answer. The wizard also lets you choose where the database, log files and SYSVOL are stored. Microsoft warns against placing them on a volume formatted with ReFS, so keep the defaults on NTFS unless you have a reason.

You also set the **DSRM password**. **Directory Services Restore Mode (DSRM)** is a special start-up mode used to repair or restore the directory when it cannot start normally, and it has its own administrator password, separate from every domain account. If you lose it, you can still reset it, but it is far better to store it in your password vault on the day you set it. Microsoft's documentation warns never to put it in a script as clear text, because anyone who learns it can act as the domain controller itself.

### What happens at the end

Promotion finishes with an automatic restart. After it, the server's local accounts no longer exist in the usual sense. The local Administrator account becomes the domain's Administrator, and people sign in with domain accounts. The server now starts the directory services, registers its SRV records in DNS and shares SYSVOL and NETLOGON.

The very next job is to add a **second domain controller**, by running the promotion again on another server and choosing to add it to the existing domain. A domain with one controller is one hardware failure from a bad day.

### Check before you commit

Each promotion cmdlet has a matching test cmdlet, such as `Test-ADDSForestInstallation`, which runs the prerequisite checks without changing anything. Run it first. Its warnings, such as a missing static address or a DNS delegation that cannot be created, are much cheaper to fix before promotion than after it.

The same cmdlets also help you build a second controller without surprises. `Test-ADDSDomainControllerInstallation` checks that the server can reach an existing controller, that the DNS settings are right and that the credentials are sufficient. A run that passes cleanly is a good sign that the real one will finish without stopping halfway.

### In practice

- Install the role and promote the first server in a new forest. The cmdlet prompts for the DSRM password, which it masks, and restarts the server when it finishes:
  ```powershell
  Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
  Test-ADDSForestInstallation -DomainName "harborline.local"
  Install-ADDSForest -DomainName "harborline.local" -DomainNetbiosName "HARBORLINE" -InstallDns
  ```
- Verify the result after the restart. `Get-ADDomain` shows the domain, `dcdiag` runs the health tests, and `net share` should list the `SYSVOL` and `NETLOGON` shares:
  ```powershell
  Get-ADDomain
  dcdiag
  net share
  ```
- Add the second domain controller to the same domain as soon as you can, from the second server:
  ```powershell
  Install-ADDSDomainController -DomainName "harborline.local" -Credential (Get-Credential HARBORLINE\Administrator)
  ```

### Common mistakes

- Promoting a server that still has a dynamic IP address.
- Losing the DSRM password.
- Forgetting to build a second domain controller.
- Choosing a domain name without thinking about the long term.
- Putting the directory database on a ReFS volume.

### Key ideas

- Promotion turns a server into a domain controller. The first one in a company creates the forest and the domain.
- Prepare first: a static address, a good name, the right time and working DNS.
- Install the role, then promote. Run the matching test cmdlet before promoting.
- You choose the names, functional levels, DNS and global catalog options, paths and the DSRM password.
- Add a second domain controller as soon as the first is healthy.

### Key terms

- **Promotion**: making a server a domain controller.
- **DSRM**: Directory Services Restore Mode, used for repair and restore.
- **Functional level**: the feature level a domain or forest is set to.
- **Deployment operation**: the choice between adding a controller, a domain or a forest.

## Lesson 6: Join computers to a domain

The domain exists and its controllers are healthy. For anyone to use it, the computers must become part of it. At Harborline, a new laptop, `HL-PC07`, arrives from the supplier, and until it joins the domain, an employee can sign in only with an account stored on that one laptop. **Joining** the domain creates the link between the computer and the directory. By the end of this lesson you will be able to join a computer by hand and with PowerShell, explain what the join actually creates, and diagnose a failed join.

### What a join does

When a computer joins, three things happen. First, the computer contacts a domain controller, which it finds through DNS (the previous lesson). Second, an account with the right to add computers authorises the join, and a **computer account** is created in the directory: an object that stands for this machine, just as a user account stands for a person. Third, the computer and the domain set up a shared secret, a password the two keep for each other and change automatically. That secret is what lets the domain trust the machine, and it is why a computer that is restored from an old backup can sometimes lose its relationship with the domain.

After a restart, the computer behaves differently. The sign-in screen offers domain accounts, which people use in the form `HARBORLINE\username` or `username@harborline.local`. Domain **Group Policy**, the rules covered in the next module, starts to apply, and domain groups can be used in permissions on the machine.

### What you need first

A join fails for the same few reasons, so check them first. The computer must reach a domain controller over the network, and it must use the domain's DNS servers, because that is how it finds the controller. You need an account that is allowed to join computers. By default, any authenticated domain user may join up to 10 computers to the domain, a limit set on the domain, and administrators are not held to it. Many organisations remove this default and delegate the right to a specific group, so that only the IT team can add computers. The editions matter as well: Windows Pro, Enterprise and Education can join a domain. Windows Home cannot.

### Where the computer account goes

By default a new computer account is created in the **Computers** container, which is a plain container and not an organisational unit. You cannot link Group Policy to it, so a computer left there misses the policies you designed for it. Move the account to the right OU, such as one for workstations or for servers, as part of the joining routine. Better still, create the account in the right OU before the join, or give the join command the OU to use, so the machine gets its policies from the first restart.

### Joining, step by step

Using the graphical interface, you open **System Properties**, choose **Change**, select **Domain**, enter `harborline.local`, and supply the credentials of an account allowed to join. After a welcome message, you restart. With PowerShell, `Add-Computer` does the same in one line and can restart the computer for you. The same steps apply whether the computer is a workstation or a server such as `HL-FS01`.

If the join fails, the error message is a good start, but the usual causes are in a fixed order. First, the DNS server setting on the computer, because a computer that cannot find the SRV records reports that the domain cannot be contacted. Second, connectivity to the domain controller. Third, the credentials and the account's right to join. Fourth, a leftover computer account of the same name in the directory, which a different administrator may need to reset or delete.

### Leaving

When a computer is retired, removing it from the domain is only half of the clean-up. The computer account stays in the directory until somebody deletes it, and stale accounts clutter the directory and can be a security risk. Make deleting the account a step in the retirement procedure.

The opposite problem also occurs. If a computer is rebuilt and given the same name, the old computer account is still in the directory with its old secret. The new installation cannot prove it is the same machine, so the join is refused until the old account is reset or deleted. Knowing this saves an hour of searching for a fault in the network when the real cause is a leftover object.

### In practice

- GUI: **System Properties**, then **Change**, choose **Domain**, enter the name and credentials, then restart.
- PowerShell, from an elevated prompt on the machine. The `-OUPath` parameter places the account in the right OU as it is created:
  ```powershell
  Add-Computer -DomainName "harborline.local" -OUPath "OU=Workstations,DC=harborline,DC=local" -Credential HARBORLINE\Administrator -Restart
  ```
- Check membership afterwards. `systeminfo | findstr /B /C:"Domain"` shows the domain name, and the command below returns `harborline.local` on a member and `WORKGROUP` on a computer that has not joined:
  ```powershell
  (Get-CimInstance Win32_ComputerSystem).Domain
  ```
- Verify the computer object exists in **Active Directory Users and Computers** and sits in the right OU.
- If the join fails, check the DNS server setting first with `ipconfig /all`, then test the controller with `Test-NetConnection HL-DC01 -Port 389`.

### Common mistakes

- Joining before pointing the computer at the domain's DNS.
- Leaving new computers in the default Computers container, so policy never reaches them.
- Not restarting after the join.
- Forgetting to remove a decommissioned computer's account from the directory.
- Trying to join a Windows Home computer.

### Key ideas

- Joining creates a computer account and a secret shared between the computer and the domain.
- The computer must find a domain controller through the domain's DNS, and you need an account allowed to join.
- By default a domain user can join up to 10 computers. Many organisations restrict this.
- New accounts land in the Computers container. Move them to an OU so policy applies.
- Restart after joining, and delete the account when the computer is retired.

### Key terms

- **Domain join**: adding a computer to a domain.
- **Computer account**: the directory object that represents a joined computer.
- **Domain user**: an account stored in AD DS rather than on one machine.
- **Computers container**: the default location for new computer accounts. It is not an OU.

## Lesson 7: Functional levels and schema upgrades

Active Directory is long-lived. A domain created today may run for fifteen years, through several versions of Windows Server. Its domain controllers are replaced one by one, yet the directory carries on. New versions add features, and some of those features need every domain controller to be new enough. **Functional levels** and the **schema** are how the directory keeps track of this. Both are changed rarely and are difficult to undo, so the skill is to read them and understand them before you touch them. By the end of this lesson you will be able to check the current levels, explain what limits a raise, and describe the usual order of an upgrade.

### What a functional level is

A **functional level** is a setting that decides which AD DS features are switched on and which versions of Windows Server may run as domain controllers. There are two kinds. The **domain functional level** applies to one domain, and the **forest functional level** applies to the whole forest. When you create a forest you set both. A domain level can be higher than the forest level, but it cannot be lower.

The important idea is that the level is limited by your **oldest domain controller**. If one controller still runs Windows Server 2012 R2, the domain cannot be raised to a level that 2012 R2 does not support. Microsoft's table of supported levels at the time of writing lists three: the Windows Server 2012 R2, 2016 and 2025 levels. Windows Server 2019 and 2022 introduced no new level, and use the 2016 one. A domain controller on Windows Server 2025 can run at the 2016 or the 2025 level, while a 2012 R2 controller supports only the 2012 R2 level, so it cannot remain once you raise the domain above that. The level does not affect the workstations and member servers in the domain: raising it never upgrades any computer. It only unlocks capabilities and removes support for the older controller versions.

What does a higher level give? The answer depends on the version. The 2012 R2 level adds protections for members of the Protected Users group, and authentication policies. The 2016 level adds features such as privileged access management with Microsoft Identity Manager. The 2025 level adds the optional 32k database page size. The point is not to memorise the list but to know that the level is where you look to see whether a feature is available.

### Raising a level safely

Raising a level is effectively a one-way step. Treat it that way. Before you raise one, check three things: every domain controller runs a version the new level supports, replication is healthy, and you have a current backup. After a raise, the domain controllers cannot go back to the old versions. Microsoft Learn describes the narrow cases in which a level can be lowered again, so read the page for your version before relying on that option. In order, you raise the domain level first and then the forest level.

### The schema

The **schema** is the definition of every kind of object and every attribute the directory can store, such as the object class `user` and the attribute `telephoneNumber`. There is one schema for the whole forest, kept by the **schema master**, the one controller on which it can be changed. New Windows Server versions sometimes need new classes and attributes, so the schema may need an **upgrade** before the first controller of the new version is added. The tool for this is `adprep`, which prepares the forest (`/forestprep`) and each domain (`/domainprep`).

You often do not run it by hand. When you promote the first domain controller that runs a newer Windows Server version into an existing forest, the promotion wizard offers to run `adprep` for you, provided you supply an account that belongs to Enterprise Admins, Schema Admins and Domain Admins. Microsoft's installation article states those requirements.

Schema changes are special in two ways. They **cannot be reversed**, and they replicate to every domain controller in the forest. A mistake affects everyone and cannot be taken back. This is why the **Schema Admins** group should have no members except during a change. Test the upgrade on a copy of the forest in a lab first. The version of the schema is stored as a number, `objectVersion`, and each Windows Server release has its own value, which is how you confirm that an upgrade has been done.

### The usual order of an upgrade

Put together, an upgrade to new domain controllers follows a sequence. Check replication and make backups. Prepare the schema, either by running `adprep` or by letting the first promotion do it. Build the new domain controllers and add them to the domain. Move the single-holder roles to them if you want to. Remove the old controllers properly, by demoting them. Only then raise the functional levels, because the oldest controller was holding them back.

Leave time between the steps. Give replication a few cycles to settle after the new controllers appear, check `repadmin /replsummary` between stages, and keep a note of what you changed, so that if something looks wrong afterwards, you know which step to examine.

### In practice

- Read the current levels. `ForestMode` and `DomainMode` show the levels, and `SchemaMaster` shows which controller holds the schema role:
  ```powershell
  Get-ADForest | Select-Object Name, ForestMode, SchemaMaster
  Get-ADDomain | Select-Object DNSRoot, DomainMode
  ```
- List the domain controllers and their operating systems, to see which one is holding a level back:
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
- If you run `adprep` by hand, run it from the installation media on the schema master, using an account with the needed group memberships:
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

### Key ideas

- A functional level decides which features are available and which Windows Server versions may be domain controllers. There is one for each domain and one for the forest.
- The oldest domain controller limits the level. Raising it upgrades nothing by itself.
- Treat a raise as one-way: check versions, replication and backups first.
- The schema is forest-wide and its changes cannot be reversed. `adprep` prepares the forest and domains, and a promotion can run it for you.
- Upgrade in order: schema, new controllers, roles, retire old controllers, raise levels.

### Key terms

- **Functional level**: the setting that decides which AD DS features a domain or forest can use.
- **Schema**: the definition of every object class and attribute in the forest.
- **Schema master**: the operations master role that is the only place the schema can be changed.
- **adprep**: the tool that prepares a forest and its domains for a newer Windows Server version.
- **Schema Admins**: the group allowed to change the schema.
