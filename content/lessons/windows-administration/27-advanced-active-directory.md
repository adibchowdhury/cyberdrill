# Module 27: Advanced Active Directory

## Lesson 1: FSMO roles

Active Directory is designed so that you can change almost anything on almost any domain controller (DC), and the change spreads to the others. That design has a weak spot: a few jobs would produce conflicts or duplicates if two DCs did them at the same moment. Active Directory solves this by handing each of those jobs to exactly one DC. These jobs are the **Flexible Single Master Operations (FSMO)** roles, pronounced "fizz-mo". By the end of this lesson you should be able to name the five roles, say what stops working when each holder is offline, find the holders, and move a role safely when you retire or lose a DC.

### Why some jobs need a single owner

Imagine a company called Harborline with a domain named `harborline.local` and two DCs, DC01 in the head office and DC02 in a branch. Every user, group and computer in the domain has a **security identifier (SID)**, a unique number that Windows uses to recognise it in permission lists. A SID is the domain's own prefix followed by a **relative identifier (RID)**, which is a counter. If DC01 and DC02 both picked "the next number" on their own, they could give the same SID to two different accounts, and one person would suddenly have access to the other's files.

The fix is to have one DC hand out the numbers in blocks. This is the pattern behind all five roles: when a decision must be made once and cannot be left to chance, one DC owns it. Everything else in Active Directory stays multi-master, which means any writable DC accepts changes. Only these few operations are single-master.

### The two forest-wide roles

A **forest** is the whole Active Directory installation, which can hold several domains. Two roles exist once for the entire forest.

The **schema master** is the only DC that accepts changes to the **schema**, the definition of what kinds of objects and attributes the directory can store. You rarely change the schema, but some installers do it for you: adding Microsoft Exchange, or upgrading Active Directory to a newer Windows Server version, extends the schema. Those changes must be written on the schema master, and they require membership of the Schema Admins group. If the schema master is offline on an ordinary day, nobody notices.

The **domain naming master** is the only DC that can add a domain to the forest or remove one. If you try to create a new child domain while it is unreachable, the promotion fails. Like the schema master, it matters only on the days you do that kind of work.

### The three domain-wide roles

Every domain has its own set of three roles, and these are the ones that people actually notice.

The **RID master** is the answer to the SID problem above. It keeps the domain's pool of RIDs and gives each DC a block of them (by default 500). A DC uses its block to create new users, groups and computers and asks for a fresh block when the old one runs low. If the RID master is down, DCs can keep working until their blocks run out, and then they cannot create new accounts. The symptom is that "Add user" suddenly fails with a RID-related error, hours or days after the real fault.

The **PDC emulator** is the busiest role, and the one to protect. The name is historical: it stands in for the "primary domain controller" of old Windows NT domains. Today it does four jobs. When a user changes a password, the DC that handled the change immediately passes it to the PDC emulator, so a user who just changed a password and is then refused by another DC can still be authenticated by the PDC emulator. Account lockouts are counted there. It is the authoritative time source for the domain, and every other DC and member computer ultimately synchronises its clock from it. Finally, Group Policy editing tools connect to it by default, so that two administrators editing the same policy are working on the same copy.

The **infrastructure master** keeps track of objects from other domains that appear in groups in its own domain. It checks their names and updates a local reference when they change. In a forest with one domain there is nothing to update, so the role does almost nothing. In a multi-domain forest it matters where it lives: Microsoft's guidance is not to put it on a global catalog server (a DC that holds a searchable index of the whole forest, covered in lesson 4), unless every DC in the domain is a global catalog, because a DC that already has everything never notices something is out of date.

| Role | Scope | Stops working without it |
| --- | --- | --- |
| Schema master | Forest | Schema changes, such as installing Exchange |
| Domain naming master | Forest | Adding or removing domains |
| RID master | Domain | Creating accounts, once local RID blocks are used up |
| PDC emulator | Domain | Fast password propagation, lockouts, time, Group Policy editing |
| Infrastructure master | Domain | Updating names of cross-domain group members |

### Where the roles live and how they move

When you create a new forest, the first DC holds all five roles. That is a sensible start, but it means that the first server you ever built is carrying important duties, perhaps long after you have forgotten it. In a forest with several DCs, you choose holders deliberately: a reliable, well-connected DC for the PDC emulator, and a note of the others so you know what a failure would affect.

A role can be moved in two ways. A **transfer** is the graceful way: the old and new holders are both online, they agree on the handover and nothing is lost. You use it when you replace or retire a DC. A **seizure** is the emergency way: the old holder is permanently gone, so you tell a surviving DC to take over the role without the old holder's consent. Seizing is a last resort because the old DC may still believe that it owns the role. If it comes back from the dead, two DCs would then claim the same role, and for the RID master that could create duplicate SIDs. A DC whose roles were seized should be wiped and never brought back as it was.

### In practice

You will check roles whenever you add or remove a DC. First list the holders:

```powershell
netdom query fsmo
Get-ADForest | Select-Object SchemaMaster, DomainNamingMaster
Get-ADDomain | Select-Object PDCEmulator, RIDMaster, InfrastructureMaster
```

`netdom query fsmo` prints all five in one go. The two PowerShell commands show the same information as objects, split by scope: `Get-ADForest` answers for the forest and `Get-ADDomain` for the domain.

To retire DC01 while DC02 is healthy, transfer its roles first:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC02" -OperationMasterRole PDCEmulator, RIDMaster
```

`-Identity` names the DC that will receive the roles. You can list several roles, each by name. Run `netdom query fsmo` again to confirm the new holder.

If DC01 has failed for good, seize instead by adding `-Force`:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC02" -OperationMasterRole RIDMaster -Force
```

Demoting a DC in the normal way transfers its roles automatically, but a quick `netdom query fsmo` before you shut it down costs nothing.

### Common mistakes

- Seizing a role when a transfer would work, or bringing the old holder back online after a seizure.
- Retiring the DC that holds the roles without checking, and discovering a RID shortage days later.
- Placing the infrastructure master on a global catalog server in a multi-domain forest where not every DC is a global catalog.
- Letting the PDC emulator take its time from its own clock instead of a reliable external source, so the whole domain drifts.

### Key ideas

- Five roles exist because a few jobs must be done by one DC at a time: two per forest and three per domain.
- The PDC emulator is the most visible: password changes, lockouts, domain time and Group Policy editing.
- The RID master prevents duplicate SIDs, and its absence only shows when local RID blocks run out.
- Transfer when both DCs are online; seize only when the old holder will never return.

### Key terms

- **FSMO**: Flexible Single Master Operations, the five single-holder roles.
- **PDC emulator**: the domain role for password changes, lockouts, time and Group Policy editing.
- **RID master**: the role that allocates blocks of identifiers for new security principals.
- **SID**: the unique security identifier of a user, group or computer.
- **Transfer and seize**: moving a role gracefully, or forcing it onto another DC when the holder is gone for good.

## Lesson 2: Replication

Every domain controller keeps its own complete copy of the directory, which is why a branch office can keep working when the head office link drops. The price is that a change made on one DC must reach all the others. That copying is **replication**. It runs by itself, but you are responsible for knowing whether it works, because a broken link can leave two DCs disagreeing about who exists for days. In this lesson you will learn how a change travels, how Active Directory decides what to copy, why replication inside an office differs from replication between offices, and how to tell if it is healthy.

### What gets copied and how

Suppose you create a user called Priya on DC01. DC01 writes the new object and stamps it with an **update sequence number (USN)**, a counter that rises on that DC each time anything changes. Every DC remembers, for each partner, the highest USN it has already received. When DC02 asks DC01 for news, it says in effect "I have everything up to number 4,800, what is newer?" and DC01 sends only the changes after that. This is why replication is efficient: full copies of the directory are never sent, only differences.

The directory is also divided into **partitions**, also called naming contexts, which replicate independently. The schema partition and the configuration partition are copied to every DC in the forest. The domain partition, which holds users, groups and computers, goes to every DC in that domain. Application partitions hold data such as DNS zones that are stored in Active Directory, and can be copied to a chosen set of DCs. Splitting things this way keeps each DC from storing data it does not need.

### Who talks to whom

Each DC has **connection objects**, which are one-way links meaning "pull changes from that partner". You rarely build them by hand. A process called the **Knowledge Consistency Checker (KCC)** runs on every DC, by default every 15 minutes, looks at the DCs and sites that exist and builds a replication topology: a pattern of connections that reaches every DC with a few hops while avoiding too many links. When you add or remove a DC, the KCC adjusts the topology without your help.

Creating connection objects manually is possible, but it is rarely a good idea, because the KCC will not repair or tidy manual links.

### Replication inside a site and between sites

A **site** is a group of well-connected locations, which the next lesson covers. How fast changes travel depends on whether the two DCs are in the same site.

Inside a site, replication is based on **change notification**. After a change, the DC waits a short delay (15 seconds by default) and then tells its first partner, which pulls the change. It tells further partners a few seconds apart (3 seconds by default), so a change crosses a site in about a minute even with several DCs. A few events are treated as urgent and are sent at once instead of waiting: an account being locked out (an unlock is not urgent), a change to the account lockout policy or the domain password policy, a change to a domain controller's own computer-account password, and a change of RID master. An ordinary password change is handled differently: the DC that took it forwards it straight to the PDC emulator, and it reaches the other DCs through normal replication.

Between sites, the WAN links are slower and often paid for, so replication follows a **schedule**. By default each **site link** replicates every 180 minutes, and the minimum you can set is 15. The data is compressed to save bandwidth. This means a user created at the head office may not exist at a branch DC for up to three hours. That surprises people who test by creating a user in one place and looking in another a minute later, and it is by design.

{{visual:replication-sites}}

Follow the diagram from the head office to the branch: the first hop is fast, notification-driven and uncompressed, while the hop across the WAN waits for its schedule.

### When two changes collide

Because any writable DC accepts changes, two administrators can change the same attribute on two DCs before either change replicates. Active Directory decides the winner automatically. It compares the version number of the attribute first, then the timestamp, and if those tie it uses a tie-breaking identifier. The winning value spreads and the losing one is overwritten. This is why accurate clocks matter: when timestamps are compared, a DC with a wrong clock can make its older change win. For example, if DC02's clock runs ten minutes fast, a change made there at 09:00 carries a timestamp of 09:10, and it can beat a genuinely later change made on DC01 at 09:05. Nobody sees an error, because the system did exactly what the timestamps said.

### Replicating SYSVOL

One part of a DC does not travel with the directory. **SYSVOL** is a shared folder holding Group Policy files and logon scripts. It replicates separately, using **DFS Replication (DFSR)** in current domains. Very old domains may still use the older File Replication Service (FRS), which current Windows Server versions no longer include, so such a domain has to be migrated to DFSR. This explains a classic puzzle: the directory says a Group Policy object exists, but clients on one DC get an old version of the policy because its SYSVOL copy has not caught up.

### What replication needs

Replication fails if any of its foundations fail. DNS must work, because DCs find each other through names. Clocks must be within five minutes of each other, the default tolerance of Kerberos, the authentication protocol DCs use between themselves. The ports between DCs must be open, including the RPC endpoint mapper (TCP 135), LDAP (389), Kerberos (88) and SMB (445), plus a range of dynamic ports for RPC. When replication breaks, DNS, time and firewalls are the first three suspects.

### In practice

Start with the summary, which shows each DC's latest success and failure count:

```powershell
repadmin /replsummary
repadmin /showrepl
Get-ADReplicationPartnerMetadata -Target "DC01" -Scope Server
```

`/replsummary` gives you one table for the whole domain and highlights failures. `/showrepl` shows, per DC, each partition and the last attempt. Look at the failure count in `Get-ADReplicationFailure -Target "DC01"`. A count that keeps rising means a broken link, while a count of zero with a late timestamp means a slow one.

If you cannot wait for the schedule, force a sync:

```powershell
repadmin /syncall /AdeP
```

`/A` syncs all partitions, `/d` shows names rather than GUIDs, `/e` crosses site boundaries and `/P` pushes changes outward. When an error names a DC, test the name and port before anything else: `nslookup dc02.harborline.local`, then `Test-NetConnection dc02.harborline.local -Port 389`.

### Common mistakes

- Assuming a user created on one DC will be visible on another within seconds, especially across sites.
- Fixing symptoms in Active Directory Users and Computers and never checking `repadmin /replsummary`.
- Ignoring DNS and time problems, which are the most common causes of replication failures.
- Running `repadmin /syncall` repeatedly instead of finding why replication is failing.

### Key ideas

- Replication is multi-master: any writable DC takes a change and only differences are copied.
- The KCC builds the topology automatically; connection objects are the one-way links it creates.
- Inside a site, changes spread within seconds by notification. Between sites, they wait for a schedule, 180 minutes by default.
- SYSVOL replicates separately from the directory, using DFSR.
- DNS, time and open ports are the foundations. Check them first when replication fails.

### Key terms

- **Replication**: copying directory changes between DCs.
- **USN**: the per-DC counter used to track which changes a partner has already received.
- **KCC**: the process that builds the replication topology.
- **Partition**: a separately replicated section of the directory.
- **Connection object**: a one-way replication link from one DC to another.
- **SYSVOL**: the shared folder with Group Policy files, replicated separately.

## Lesson 3: Sites and subnets

A domain controller in Denver and a laptop in Denver should talk to each other, not to a DC in New York, and the two DCs should swap changes in a way that does not flood a thin WAN link. Active Directory needs to know where things are in the network to do that. It learns this from **sites**. In this lesson you will learn what a site is, how subnets and site links describe your network, how a client finds a nearby DC, and what goes wrong when the description is missing.

### What a site is, and what it is not

A **site** is a set of IP subnets that are well connected: fast and reliable, such as one office or one campus. Sites describe the physical network, not the organisation. A domain can have DCs in many sites, and one site can contain DCs from several domains. Sites are not the same as domains, which are about administration and security boundaries, and they are not the same as organisational units (OUs), which are about delegating management and applying policy.

Picture Harborline with its head office in Chicago and branches in Denver and Leeds. The head office has subnet `10.10.0.0/16`, Denver has `10.40.0.0/24`, and Leeds has `10.50.0.0/24`. You create three sites, one per location, and tell Active Directory which subnet belongs to each.

### The three objects you create

You build the description from three kinds of objects, all managed in **Active Directory Sites and Services** (`dssite.msc`).

A **site** is simply a named container, such as `Denver`. A **subnet object** maps an IP range to a site, for example "`10.40.0.0/24` is in Denver". This is how Active Directory decides where a computer is: it looks at the computer's IP address and finds the matching subnet. A **site link** joins two or more sites and describes the connection between them. It has a **cost**, a number that ranks links so lower is preferred, and a **replication interval**, how often DCs across it replicate (default 180 minutes, minimum 15). Cost is a relative score, not money. Give a fast fibre link 50 and an overloaded satellite link 500, and replication will prefer the cheaper path where there is a choice.

Site links are **transitive** by default, which is called bridging all site links. If Denver links to Chicago and Chicago links to Leeds, then Denver and Leeds can still replicate through Chicago without a link of their own, and the KCC works out the route. You only turn this off in unusual networks that are not fully routed.

### How a client finds its nearest DC

When a Windows computer starts, it must locate a DC. It does not scan the network. It asks DNS. Every DC registers **SRV records**, special DNS entries that say "this service is on this server", under the domain and also under a name for each site it belongs to. A laptop in Denver works out its site from its IP address, then asks DNS for DCs registered for the Denver site, and so it finds the Denver DC first. It remembers its site and checks again later in case it moves.

This is why subnet objects matter. If a new office opens and nobody creates its subnet object, the computers there are not in any known site. They are treated as having no site, and they may pick any DC in the forest, including one on the other side of a slow link. The result is long logons and slow Group Policy processing that looks like a client problem but is really a missing record. A DC with no matching subnet also lands in the default site, `Default-First-Site-Name`, until you move it.

### Designing sites for a real network

The usual rule is one site per well-connected location. A head office and a branch connected by a 20 Mbps WAN link are two sites. Two small offices in the same building complex joined by fast fibre can share one. Create a subnet object for every address range that has computers in it, including ranges used only by VPN clients or Wi-Fi, because a computer in an unlisted range has no site and picks a DC with no regard for distance. Name sites after places, such as `Denver`, not after jobs, because the network will outlive the project that created the name.

Sites help more than logon and replication. DFS namespaces use the client's site to refer it to a nearby file server, and Configuration Manager uses sites to choose distribution points. So a site description that matches reality quietly improves several services at once. When a site has users, make sure that it has either its own DC or a dependable link to one. The final lesson in this module covers a special kind of DC meant for small branches with weak security.

### In practice

Create a site, a subnet and a site link:

```powershell
New-ADReplicationSite -Name "Denver"
New-ADReplicationSubnet -Name "10.40.0.0/24" -Site "Denver"
New-ADReplicationSiteLink -Name "HQ-Denver" -SitesIncluded "HQ","Denver" -Cost 100 -ReplicationFrequencyInMinutes 60
```

The first command makes the container. The second says that this IP range lives there. The third creates a link between two sites named `HQ` and `Denver`, with a cost of 100 and replication every 60 minutes.

From a client, check which site it believes it is in and which DC it found:

```powershell
nltest /dsgetsite
nltest /dsgetdc:harborline.local
```

If the first returns `Default-First-Site-Name` for a branch computer, the subnet is missing. List what you have with `Get-ADReplicationSite -Filter *` and `Get-ADReplicationSubnet -Filter *`. A server promoted before its subnet existed lands in the default site. Drag its server object to the right site in Sites and Services, or use `Move-ADObject`.

### Common mistakes

- Not creating subnet objects for a new office, so its computers log on to DCs at head office.
- Leaving everything in `Default-First-Site-Name`.
- Making the replication interval very short on a slow link, or very long for no reason.
- Confusing sites with OUs or domains.

### Key ideas

- A site describes network location, a subnet maps addresses to sites, and a site link joins sites with a cost and an interval.
- A client's IP address decides its site, and DNS SRV records point it to a DC in that site.
- Lower cost is preferred. Links are transitive by default.
- A missing subnet object is the usual reason a branch logs on across the WAN.

### Key terms

- **Site**: a set of well-connected subnets, used to control replication and logon.
- **Subnet object**: the record that maps an IP range to a site.
- **Site link**: the connection between sites, with a cost and a schedule.
- **Cost**: the number that ranks site links; lower is preferred.
- **SRV record**: the DNS record that says which server offers a service.
- **Default-First-Site-Name**: the site every DC starts in.

## Lesson 4: The Global Catalog

A large company's forest can hold millions of objects across several domains, and each domain controller holds the full details only for its own domain. A person in the finance domain who wants to find a colleague in the sales domain has no way to ask every domain controller in turn. The **global catalog (GC)** solves that: it is a searchable index of every object in the forest, kept on selected DCs. In this lesson you will see what a GC holds, what needs it, where to put it, and how to turn a DC into one.

### What the global catalog holds

An ordinary DC holds a writable copy of its own domain and nothing from other domains. A **global catalog server** holds a full, writable copy of its own domain, as usual, plus a partial, read-only copy of every other domain in the forest. "Partial" means that only some attributes of each object are stored: the ones that people search by most, such as name, email address and department. The set of attributes held is called the **partial attribute set** and is defined in the schema. Everything else, such as a home address, must be fetched from a DC of the object's own domain.

This design keeps the index small enough to copy around, while still letting a search find an object anywhere in the forest. A GC answers queries on its own ports, **TCP 3268** (plain LDAP) and **3269** (LDAP over TLS), so that applications can choose a forest-wide search instead of a domain-only one on the usual ports 389 and 636.

### What needs a global catalog

Three everyday jobs depend on a GC.

The first is **forest-wide searching**. When a user opens the address book in Outlook and picks a colleague from another domain, Outlook asks a GC. Without one, the lookup fails.

The second is **signing in with a user principal name (UPN)**, the `user@harborline.local` form. The user is not told which domain to use, so the DC asks a GC to find which domain holds the account.

The third is **universal group membership**. A **universal group** can contain users from any domain and be used anywhere in the forest, and its membership is stored in the global catalog. When a user logs on, the DC has to work out all the groups the user belongs to, and that includes universal groups, so the DC contacts a GC. If it cannot reach one, in a multi-domain forest the logon can be refused. To avoid this, a site with few users can use **universal group membership caching**, where a local DC remembers the memberships it last saw and no GC is needed for each logon.

### Where to place global catalogs

The rule is simple: every site with users should have a GC close by, so logons and searches do not cross a WAN link. Microsoft's guidance for a forest with a single domain is to make every DC a global catalog, because the GC then has nothing extra to hold: it already has the whole domain. In a multi-domain forest, each extra GC stores more data and replicates more traffic, and you have to think about the infrastructure master from lesson 1. A small site with a thin link can use universal group membership caching instead of a GC. Choose based on the number of users and the load.

Adding an attribute to the partial attribute set makes every GC store it and replicate it, so it increases traffic across the whole forest. Do this deliberately, not casually.

### What happens when no global catalog is reachable

Because three common jobs need a GC, its absence is felt quickly. Suppose the branch DC at Leeds has no local GC and the WAN link to Chicago is cut. Anyone who signs in with a UPN cannot be found, and in a multi-domain forest a user whose groups include universal groups may be refused at logon, because the DC cannot be sure what access to grant. Users who already have an open session continue working, and the problems fall on new logons. Outlook's address book would also stop searching across domains.

This is why the placement rule comes first and the trade-off second. One extra GC in a site costs a little disk space and some replication traffic. A missing one costs you a morning of calls from the branch. Where a site is too small to justify a GC, universal group membership caching removes the logon dependency, though forest-wide searches would still need a link to a GC elsewhere.

### Turning a DC into a global catalog

The setting lives on the DC's **NTDS Settings** object, the object under each server in Sites and Services that controls replication connections and GC status. The first DC in a forest is a GC automatically. For any other DC you set a tick box. Once set, the DC needs time to replicate the partial copies of the other domains from other GCs. Until it has finished, it does not advertise itself as a GC, so wait before testing. In a large forest with big domains that can take a while, and the Directory Service event log records when the DC has finished and starts advertising the role.

### In practice

See which DCs are global catalogs, and where:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, Site, IsGlobalCatalog
```

This lists each DC with its site and a True or False for the GC role. A site with only `False` values has no local GC.

To make a DC a GC in the console, expand its site and server in Sites and Services, right-click **NTDS Settings**, choose **Properties** and tick **Global Catalog**. In PowerShell:

```powershell
Set-ADObject -Identity (Get-ADDomainController "BR-DC01").NTDSSettingsObjectDN -Replace @{options = 1}
```

This sets the `options` attribute of the NTDS Settings object to 1, which is the GC flag. Note that this replaces any other flags already set in the attribute, so look at the current value first if you are unsure.

To confirm that the DC is advertising the role and listening on the GC port:

```powershell
nltest /dsgetdc:harborline.local /GC
Test-NetConnection BR-DC01 -Port 3268
```

If `nltest` reports a different DC, or the port test fails, the DC has not finished replicating yet.

### Common mistakes

- Making every DC a GC in a multi-domain forest without thinking about the infrastructure master.
- Having no GC in a branch site, so every logon waits on the WAN.
- Expecting the GC to hold every attribute of every object.
- Assuming a DC is a GC the moment you tick the box, before it has replicated.

### Key ideas

- A GC has everything for its own domain plus a partial, read-only copy of every other domain.
- It answers on TCP 3268 and 3269 and is needed for forest searches, UPN sign-in and universal group lookups at logon.
- Put one in every site with users, or use universal group membership caching in small sites.
- In a single-domain forest, every DC can be a GC.

### Key terms

- **Global catalog**: a partial, forest-wide, searchable copy of the directory.
- **Partial attribute set**: the attributes the GC keeps for objects from other domains.
- **Universal group**: a group whose membership is stored in the GC.
- **UPN**: the `user@domain` sign-in name.
- **NTDS Settings**: the object whose properties control GC status and replication connections for a DC.

## Lesson 5: Check domain controller health

A domain controller can look completely healthy and still fail to replicate, fail to register itself in DNS, or hand out logons slowly. Because so many other services depend on DCs, you check them on a routine, and you check any new or changed DC straight away. In this lesson you will learn what a healthy DC looks like, which built-in tools test it, and the order in which to work so that you find the root cause rather than a symptom.

### What "healthy" means

A DC is healthy when five things are true. Its services are running. It has registered the DNS records that clients use to find it. It replicates with its partners with no rising failure counts. Its clock agrees with the domain's. And it shares `SYSVOL` and `NETLOGON` so clients can fetch policies and scripts. If any one is false, the symptoms can appear anywhere: slow logons in a branch, policies that do not apply, or a user who exists on one DC and not another. That is why you check the basics in a fixed order.

### The order to work in

Start from the bottom of the dependency chain and go upward, because problems higher up are usually caused by something lower.

Start with **network and DNS**. A DC must resolve names and must have registered its **SRV records**, the DNS entries that clients use to find a DC. If DNS is wrong, every layer above it fails in confusing ways, which makes it the most common root cause of DC trouble. Check it first and you will often save an hour.

Next check **time**. Kerberos refuses tickets when two clocks differ by more than five minutes by default, so a DC whose clock has drifted can fail authentication for people whose own computers are correct. Look at how far this DC is from its time source.

Then check **services**. The ones that matter are Active Directory Domain Services (`NTDS`), DNS Server, the Kerberos Key Distribution Center (`Kdc`), Netlogon and DFS Replication (`DFSR`). A stopped service is the easiest fault to see and to fix.

After that look at **replication**: is this DC receiving changes from its partners, and are the failure counts zero? Finally check the **shares and logs**. `SYSVOL` and `NETLOGON` must be shared, and the event logs usually name the real cause of whatever failed above.

A worked example shows why the order matters. Users in Leeds complain that logons take two minutes. `dcdiag` on the Leeds DC shows a replication failure, so you might start fixing replication. But the DNS test in the same output shows that the DC's SRV records are missing. The DC could not register them because its network card pointed at a DNS server that does not host the domain. Correcting the DNS setting and restarting Netlogon re-registers the records, replication recovers by itself, and logons speed up. Starting at replication would have cost you the afternoon.

### The tools

`dcdiag` is the main health check. It runs a set of tests on a DC: connectivity, replication, services, DNS, the FSMO roles and more. It prints a line for each test saying passed or failed, and for failures it tells you what failed. It is a starting point, not a verdict. Read the failure, then use a more specific tool to look deeper.

`repadmin` reports on replication in detail, as lesson 2 showed, and `Get-ADReplicationFailure` returns failures as PowerShell objects you can filter. `w32tm /query /status` shows the time source and the offset. `nltest` can show which DC a client is using and which site it believes it is in. Together these cover the five checks.

The **event logs** are the best explanation of why something failed. On a DC, look at the Directory Service, DNS Server and DFS Replication logs (under Applications and Services Logs in Event Viewer). A good habit is to note the time you saw the symptom, then look at what was logged at that moment.

### Testing from the client's side

A DC that passes every test on its own console may still be unreachable from a branch: the problem might be a missing subnet, a firewall or a wrong DNS setting on the client. So test from a client in the branch, not only from the DC. `nltest /dsgetdc:harborline.local` tells you which DC that client actually found, and whether it chose a local one or one across the WAN. If a branch client names a DC in Chicago, the site and subnet setup from lesson 3 is the next thing to check, not the DC.

### Making health a routine

Health is a pattern, not an event. Run the same checks on a schedule, such as every week, and after any change: promoting a DC, moving a role, changing DNS, or altering a site. A DC that fails a test the week after you changed something is easy to explain. A DC that has been failing quietly for six months is not, and by then its partners may have stopped replicating with it altogether. Active Directory removes deleted objects only after a fixed lifetime, so a DC that is offline or cut off for longer than that can reintroduce objects that were deleted. Regular checks catch the problem long before it gets there.

### In practice

Run a general check against one DC, then a detailed look at DNS:

```powershell
dcdiag /s:BR-DC01
dcdiag /test:dns /s:BR-DC01 /v
```

`/s:` names the DC to test. `/test:dns` runs the DNS tests only, and `/v` prints verbose detail so you can see what each sub-test did.

To check every DC in the forest and only print failures:

```powershell
dcdiag /e /q
```

`/e` means every DC in the enterprise and `/q` means quiet: print errors only. Use it with care, since it contacts every server, including those across slow links.

Then replication, shares, roles and time:

```powershell
repadmin /replsummary
Get-SmbShare | Where-Object Name -in "SYSVOL","NETLOGON"
netdom query fsmo
w32tm /query /status
```

The `Get-SmbShare` line should show both shares. The `w32tm` output shows the time source and the last sync, which should be a recent time, not "Free-running System Clock" on a domain member.

### Common mistakes

- Running only `dcdiag` and ignoring the DNS tests it lists.
- Fixing the symptom, such as restarting the DC, without reading the event log.
- Testing from the DC alone and never from a client in the branch.
- Never checking health until users complain.

### Key ideas

- A healthy DC has running services, registered DNS records, clean replication, correct time and shared SYSVOL and NETLOGON.
- Work from the bottom up: DNS, time, services, replication, then shares and logs.
- `dcdiag` is the general test and `repadmin` the replication one. The event logs explain failures.
- Test from the client side too, and run the checks on a schedule.

### Key terms

- **dcdiag**: the tool that tests a DC's health.
- **repadmin**: the tool that reports and manages replication.
- **SRV record**: the DNS record clients use to find a DC.
- **SYSVOL / NETLOGON**: the shares that carry policy files and logon scripts.
- **Time skew**: the difference between two clocks.

## Lesson 6: Read-only domain controllers

A branch office usually has a thin link to head office and often no locked server room, so the server may sit in a cupboard. A normal domain controller there is a risk: if someone steals it, they have a copy of the directory with password data for the whole domain. A **read-only domain controller (RODC)** is built for this case. It gives the branch local sign-in and lookups while limiting the damage if the machine is stolen or compromised. By the end of this lesson you will understand what is different about an RODC, how its password policy works, and how to deploy and recover one.

### What an RODC is

An RODC holds a read-only copy of the Active Directory database. Nobody can change the directory on it. Changes are made on a writable DC at the head office and replicated down to the RODC, and the RODC never sends changes back. If a user at the branch tries to change their password, the RODC passes the request to a writable DC rather than handling it.

The most important difference is about passwords. By default, an RODC does not store the password hashes of users and computers. When a branch user signs in, the RODC forwards the request to a writable DC, which checks the password and returns a ticket that the RODC can pass on. The branch gets local sign-in speed in the cases where it can cache the password, while a stolen RODC reveals very little.

### The Password Replication Policy

You decide which passwords an RODC may keep through its **Password Replication Policy (PRP)**. It works from two groups. The **Allowed RODC Password Replication Group** lists accounts whose passwords may be copied to RODCs, and it is empty by default. The **Denied RODC Password Replication Group** lists accounts that must never be copied, and it contains privileged accounts and groups such as Domain Admins, so that the most dangerous passwords never leave head office. You can also set the allowed and denied lists for each RODC separately.

The right design for Harborline's Leeds branch is to create a group for the people who work there, say `Leeds-Users`, and allow that group, along with the branch computers. When one of those users signs in for the first time, their password is fetched and cached, and from then on they can sign in even if the WAN is down. Users who are not allowed, or who have never signed in through this RODC, cannot sign in during a WAN outage because there is nobody to check their password. That is the trade-off: the narrower the list, the safer a stolen RODC but the more users depend on the link.

### Other protections

Each RODC has its own `krbtgt_<number>` account, the key that signs its Kerberos tickets. A ticket issued by one RODC is only trusted for what that RODC is allowed to cache, so a compromised RODC cannot issue tickets that work everywhere.

**Administrator role separation** lets you make a branch technician a local administrator of the RODC, so they can patch it, manage its services and log on, without being a domain admin. A normal DC has no such option: anyone who can log on locally to it is effectively a domain admin. An RODC can also hold a read-only copy of DNS, and a **filtered attribute set** lets you keep certain sensitive attributes from being copied to RODCs at all.

### When an RODC is the right choice

An RODC fits when a branch has a poor link, poor physical security and a modest number of users. It gains nothing where a writable DC is already reachable over a fast link. Do not put other roles on an RODC unless the branch needs them; keep it limited. The reasoning is simple: every extra service is another thing to patch and another way in, on a machine that you chose to treat as exposed. Two further points to check before you commit are that the branch needs local sign-in at all, since users there may be fine with a slower logon over the WAN, and that a writable DC at head office running a recent Windows Server version is available to answer the RODC's requests.

### Deploying one

Deployment is usually done in two steps so that the person at the branch needs no domain rights. A domain admin first **stages** the RODC from a writable DC, which creates its computer account, names who will administer it and which accounts may be cached. This is done at head office, where the domain admin credentials are safe. The branch server is then installed with Windows Server and promoted, and the person doing it uses the delegated administrator account, which gives enough rights to attach the server to the prepared account and nothing more. The domain admin password is never typed into the exposed machine, which is the point of the two-step approach.

### Recovering from loss or theft

If an RODC is lost or stolen, treat it as a security incident. In Active Directory Users and Computers, delete the RODC's computer account. The wizard lists the accounts whose passwords had been cached on it and offers to reset them. Choose that, and make sure the users choose new passwords. Because only a small list of accounts was ever cached, the impact is limited. This is the payoff of a narrow allowed list: with a careful policy, the reset covers a short list of branch accounts, whereas with a writable DC you would have to treat every password in the domain as exposed. Afterwards, check which accounts were revealed, and review whether anyone with extra rights had signed in through the server.

### In practice

Stage an RODC from a writable DC:

```powershell
Add-ADDSReadOnlyDomainControllerAccount -DomainControllerAccountName 'BRANCH-RODC1' `
  -DomainName 'harborline.local' -SiteName 'Leeds' `
  -DelegatedAdministratorAccountName 'HARBORLINE\Branch-Admins' `
  -AllowPasswordReplicationAccountName 'HARBORLINE\Leeds-Users'
```

This creates the account for a server that will be named `BRANCH-RODC1`, places it in the `Leeds` site, delegates local administration to the `Branch-Admins` group and allows `Leeds-Users` to be cached. The backtick continues the command onto the next line.

Review the policy for an RODC:

```powershell
Get-ADDomainControllerPasswordReplicationPolicy -Identity 'BRANCH-RODC1' -Allowed
Get-ADDomainControllerPasswordReplicationPolicy -Identity 'BRANCH-RODC1' -Denied
```

See which accounts have actually been cached and which have signed in through it:

```powershell
Get-ADDomainControllerPasswordReplicationPolicyUsage -Identity 'BRANCH-RODC1' -RevealedAccounts
Get-ADDomainControllerPasswordReplicationPolicyUsage -Identity 'BRANCH-RODC1' -AuthenticatedAccounts
```

`-RevealedAccounts` lists whose passwords the RODC holds, which is exactly the list to reset after a theft. `-AuthenticatedAccounts` lists whose sign-ins the RODC has handled, which helps you decide who to add to the allowed group.

### Common mistakes

- Adding the whole domain to the Allowed group, which turns the RODC into a full copy of every password.
- Forgetting that users not cached cannot sign in during a WAN outage.
- Placing an RODC where a writable domain controller is already reachable and fast, gaining nothing.
- Assuming an RODC cannot run other roles safely. Keep it limited to what the branch needs.

### Key ideas

- An RODC has a read-only copy of the directory and does not cache passwords unless policy allows it.
- The Password Replication Policy decides whose passwords may be cached. Privileged accounts are denied by default.
- Users who are not cached cannot sign in when the WAN is down, so the allowed list is a trade-off between safety and availability.
- Administrator role separation, a separate `krbtgt` account and a filtered attribute set limit the harm from a stolen server.
- If an RODC is lost, delete its account and reset the passwords it had cached.

### Key terms

- **RODC**: a domain controller with a read-only copy of Active Directory.
- **Password Replication Policy (PRP)**: the rules for which passwords an RODC may cache.
- **Administrator role separation**: delegating local admin on an RODC without domain admin rights.
- **Filtered attribute set**: attributes that are never replicated to RODCs.
