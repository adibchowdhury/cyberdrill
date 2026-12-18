# Module 27: Advanced Active Directory

## Lesson 1: FSMO roles

Active Directory is multi-master: you can change most things on any writable domain controller (DC). A few jobs cannot safely be done by several DCs at once, so each is given to exactly one DC. These are the **Flexible Single Master Operations (FSMO)** roles. Knowing who holds them, and what breaks when that DC is down, is basic domain controller care.

### Key ideas
- There are five roles. Two exist once per forest and three once per domain.
- **Schema master** (forest): the only DC that accepts changes to the schema, such as when you install Exchange or run an AD upgrade.
- **Domain naming master** (forest): adds and removes domains in the forest.
- **PDC emulator** (domain): the most visible role. It is the preferred target for password changes and account lockouts, it is the authoritative time source for the domain, and it is where Group Policy edits go by default.
- **RID master** (domain): hands out blocks of relative IDs (RIDs) to DCs so each can create security identifiers (SIDs) that are unique. If it is down, DCs eventually run out of RIDs and cannot create new users, groups or computers.
- **Infrastructure master** (domain): keeps references to objects in other domains up to date. In a single-domain forest it does little. Where there are several domains, do not put it on a global catalog server unless every DC in the domain is a global catalog.
- When you create a forest, the first DC holds all five roles. Moving them is a choice you make later, usually for resilience or when retiring a DC.
- Short outages are rarely noticed. Most roles matter only when someone needs the function: a new domain, a schema change, a RID block, or a password reset.

### In practice
- List the role holders:

```powershell
netdom query fsmo
Get-ADForest | Select-Object SchemaMaster, DomainNamingMaster
Get-ADDomain | Select-Object PDCEmulator, RIDMaster, InfrastructureMaster
```

- **Transfer** a role gracefully while both DCs are online:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC02" -OperationMasterRole PDCEmulator, RIDMaster
```

- If the holder is permanently lost, **seize** the role on a surviving DC by adding `-Force`. Only seize when the old DC will never return:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity "DC02" -OperationMasterRole RIDMaster -Force
```

- Before you decommission a DC, run `netdom query fsmo` and move any roles it holds. Demoting a DC normally transfers roles it holds, but check anyway.

### Common mistakes
- Seizing a role when a transfer would work. A seized role must never come back online with the old holder still believing it owns the role.
- Retiring the DC that holds the roles without checking.
- Placing the infrastructure master on a global catalog server in a multi-domain forest.
- Letting the PDC emulator drift from a reliable external time source.

### Key terms
- **FSMO**: Flexible Single Master Operations, the five single-holder roles.
- **PDC emulator**: the domain role for password changes, lockouts and time.
- **RID master**: the role that allocates pools of identifiers for new security principals.
- **Transfer and seize**: moving a role gracefully, or forcing it onto another DC when the holder is gone for good.

## Lesson 2: Replication

Every DC holds its own copy of the directory, so a change on one must reach all the others. That copying is **replication**. It runs automatically, but you are responsible for knowing whether it works, because a broken link can leave DCs disagreeing for days.

{{visual:replication-sites}}

### Key ideas
- Replication is **multi-master**: any writable DC accepts a change and passes it on. Read-only domain controllers (RODCs) only receive changes.
- Each change gets an update sequence number, and DCs track which changes they have seen from each partner. Only the differences are sent.
- The **Knowledge Consistency Checker (KCC)** runs on every DC and builds the **connection objects** that define which DCs replicate with which. You rarely need to create them by hand.
- Replication inside a site is **change-notification based**: a DC tells its partners soon after a change, and partners pull it. Between sites it follows a **schedule** (by default every 180 minutes) over **site links**, and the data is compressed.
- The directory is split into **partitions** (naming contexts): schema, configuration, the domain, and any application partitions such as AD-integrated DNS zones.
- If two admins change the same attribute on two DCs before replication, the change with the later version, then later timestamp, wins. This is why replication delay surprises people.
- **SYSVOL**, which holds Group Policy files and logon scripts, replicates separately from the directory. Current domains use **DFS Replication**; very old domains still use FRS.
- Replication needs working DNS, time within the Kerberos tolerance (5 minutes by default) and the required network ports between DCs.

### In practice
- Show replication partners and their status:

```powershell
repadmin /replsummary
repadmin /showrepl
Get-ADReplicationPartnerMetadata -Target "DC01" -Scope Server
```

- Look for failures with `Get-ADReplicationFailure -Target "DC01"`. A failure with a count that keeps rising means the link is broken, not slow.
- Force a sync after a change when you cannot wait:

```powershell
repadmin /syncall /AdeP
```

- When a failure mentions a DNS name, test the name first: `nslookup dc02.harborline.local`, then `Test-NetConnection dc02.harborline.local -Port 389`.

### Common mistakes
- Assuming a user created on one DC will be visible on another within seconds, especially across sites.
- Fixing symptoms in ADUC and never checking `repadmin /replsummary`.
- Ignoring DNS and time problems, which are the most common causes of replication failures.
- Running `repadmin /syncall` repeatedly instead of finding why replication is failing.

### Key terms
- **Replication**: copying directory changes between DCs.
- **KCC**: the process that builds the replication topology.
- **Partition**: a separately replicated section of the directory.
- **Connection object**: a one-way replication link from one DC to another.
- **SYSVOL**: the shared folder with Group Policy files, replicated separately.

## Lesson 3: Sites and subnets

A **site** in Active Directory is one or more well-connected IP subnets, usually matching a physical location. Sites tell AD where things are, so that replication uses WAN links sparingly and clients log on to a nearby DC.

### Key ideas
- An AD site is a **network** concept, not a domain or OU concept. One domain can span many sites, and one site can hold several domains' DCs.
- A **subnet object** maps an IP range to a site. A client's IP address decides which site it is in.
- A **site link** connects two or more sites and carries a **cost** and a **replication interval** (the default is 180 minutes, with a minimum of 15). Lower cost means preferred.
- DCs register **SRV records** in DNS for each site. A client asks DNS for DCs in its own site first. This is how a Denver laptop finds the Denver DC.
- A client whose IP address is in no subnet object is put in the default site, `Default-First-Site-Name`, and may log on across the WAN. Missing subnets are a common cause of slow logons.
- By default, site links are **transitive** (bridged), so sites that are not directly linked can still replicate through intermediate sites.
- You manage sites in **Active Directory Sites and Services** (`dssite.msc`) or with PowerShell.
- A site is also used by other services, such as DFS namespaces and Configuration Manager, to find nearby servers.

### In practice
- Create a site, a subnet and a site link:

```powershell
New-ADReplicationSite -Name "Denver"
New-ADReplicationSubnet -Name "10.40.0.0/24" -Site "Denver"
New-ADReplicationSiteLink -Name "HQ-Denver" -SitesIncluded "HQ","Denver" -Cost 100 -ReplicationFrequencyInMinutes 60
```

- Check which site a client thinks it is in:

```powershell
nltest /dsgetsite
nltest /dsgetdc:harborline.local
```

- List sites and subnets: `Get-ADReplicationSite -Filter *` and `Get-ADReplicationSubnet -Filter *`.
- A new DC is placed in the site whose subnet contains its address. If you promote it before the subnet exists, it lands in the default site; move it in Sites and Services (drag the server object to the right site) or with `Move-ADObject`.

### Common mistakes
- Not creating subnet objects for a new office, so its computers log on to DCs at head office.
- Leaving everything in `Default-First-Site-Name`.
- Making the replication interval very short on a slow link, or very long for no reason.
- Confusing sites with OUs or domains.

### Key terms
- **Site**: a set of well-connected subnets, used to control replication and logon.
- **Subnet object**: the record that maps an IP range to a site.
- **Site link**: the connection between sites, with a cost and a schedule.
- **Cost**: the number that ranks site links; lower is preferred.
- **Default-First-Site-Name**: the site every DC starts in.

## Lesson 4: The Global Catalog

A forest can hold millions of objects across many domains. The **global catalog (GC)** is a searchable index of all of them, held on selected DCs. It lets someone find or sign in as a user from any domain without asking every domain controller.

### Key ideas
- A GC server holds a full, writable copy of its own domain plus a **partial, read-only copy** of every other domain in the forest. The partial copy contains only some attributes.
- GCs answer on **TCP 3268** (LDAP) and **3269** (LDAP over TLS). Regular LDAP uses 389 and 636.
- A GC is needed for several jobs:
  - Searching the whole forest, such as picking a user in Outlook's address book.
  - Signing in with a **user principal name (UPN)**.
  - Finding **universal group** memberships when a user logs on. A DC that cannot reach a GC may refuse the logon in a multi-domain forest unless universal group caching is on.
- In a **single-domain forest** every DC can be a GC without extra cost, and Microsoft recommends doing so.
- Which attributes sit in the partial copy is controlled by the schema (the **partial attribute set**). Adding an attribute increases replication traffic.
- Place at least one GC in every site that has users, so logons do not cross the WAN.
- A DC becomes a GC by a setting on its NTDS Settings object; the first DC in a forest is a GC automatically.

### In practice
- See which DCs are global catalogs:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, Site, IsGlobalCatalog
```

- Make a DC a GC from Sites and Services: expand the site, the server, right-click **NTDS Settings**, choose **Properties** and tick **Global Catalog**. In PowerShell:

```powershell
Set-ADObject -Identity (Get-ADDomainController "BR-DC01").NTDSSettingsObjectDN -Replace @{options = 1}
```

- Confirm a DC is advertising the role:

```powershell
nltest /dsgetdc:harborline.local /GC
Test-NetConnection BR-DC01 -Port 3268
```

- After the setting is applied, the DC needs time to replicate the partial copies before it advertises as a GC.

### Common mistakes
- Making every DC a GC in a multi-domain forest without thinking about the infrastructure master.
- Having no GC in a branch site, so every logon waits on the WAN.
- Expecting the GC to hold every attribute of every object.
- Assuming a DC is a GC the moment you tick the box, before it has replicated.

### Key terms
- **Global catalog**: a partial, forest-wide, searchable copy of the directory.
- **Partial attribute set**: the attributes the GC keeps for objects from other domains.
- **Universal group**: a group whose membership is stored in the GC.
- **UPN**: the `user@domain` sign-in name.
- **NTDS Settings**: the object whose properties control GC status and replication connections for a DC.

## Lesson 5: Check domain controller health

After you add or change a domain controller, verify it. A DC can look fine and still fail to replicate, register in DNS or hand out logons. A few built-in tools tell you quickly, and you should run them in a fixed order.

### Key ideas
- **`dcdiag`** runs a set of tests on one or all DCs. It is the main health check. Most failures come from DNS, time or replication.
- **`repadmin`** shows replication state, and `Get-ADReplicationFailure` shows failures as objects.
- DNS comes first: a DC must have its **SRV records** registered in the zone for its site, and point to a DNS server that knows the domain.
- Check the **services** on the DC: Active Directory Domain Services (`NTDS`), DNS Server, Kerberos Key Distribution Center (`Kdc`), Netlogon and `DFSR`.
- Check the **time**: `w32tm /query /status` shows the source and offset. A skew greater than 5 minutes breaks Kerberos.
- Check the **event logs**: Directory Service, DNS Server and DFS Replication logs under Applications and Services Logs.
- Check that `SYSVOL` and `NETLOGON` are shared on the DC.
- Health is a pattern. Run the same checks regularly, not only when something breaks.

### In practice
- Run a general check, then DNS:

```powershell
dcdiag /s:BR-DC01
dcdiag /test:dns /s:BR-DC01 /v
```

- Run all tests against every DC, writing a summary of failures only:

```powershell
dcdiag /e /q
```

- Check replication and shares:

```powershell
repadmin /replsummary
Get-SmbShare | Where-Object Name -in "SYSVOL","NETLOGON"
```

- Check a client logs on to the right DC and site:

```powershell
nltest /dsgetsite
nltest /dsgetdc:harborline.local
```

- Check roles and time:

```powershell
netdom query fsmo
w32tm /query /status
```

### Common mistakes
- Running only `dcdiag` and ignoring the DNS tests it lists.
- Fixing the symptom, such as restarting the DC, without reading the event log.
- Testing from the DC alone and never from a client in the branch.
- Never checking health until users complain.

### Key terms
- **dcdiag**: the tool that tests a DC's health.
- **repadmin**: the tool that reports and manages replication.
- **SRV record**: the DNS record clients use to find a DC.
- **SYSVOL / NETLOGON**: the shares that carry policy files and logon scripts.
- **Time skew**: the difference between two clocks.

## Lesson 6: Read-only domain controllers

A small branch office often has a poor link to head office and no secure room for a server. A **read-only domain controller (RODC)** gives that office local sign-in and directory lookups while limiting the damage if the server is stolen or compromised.

### Key ideas
- An RODC holds a read-only copy of the Active Directory database. Changes cannot be made on it. Writable domain controllers send changes to it, and it never sends changes back.
- By default, an RODC does **not store user or computer passwords**. When someone signs in, the RODC asks a writable domain controller to authenticate them, and only caches the password if policy allows.
- The **Password Replication Policy (PRP)** decides which accounts may be cached on a given RODC. Two groups control it: **Allowed RODC Password Replication Group** (empty by default) and **Denied RODC Password Replication Group**, which holds privileged accounts and groups such as Domain Admins.
- Each RODC has its own `krbtgt_<number>` account, so tickets issued by one RODC are not valid everywhere.
- **Administrator role separation** lets you give a branch technician local admin rights on the RODC without making them a domain admin.
- RODCs host a read-only copy of DNS, and a **filtered attribute set** can keep sensitive attributes off the RODC entirely.
- If the link to a writable domain controller is down, users whose passwords are **not cached** cannot sign in at that site. Users with cached passwords can.

### In practice
- Stage an RODC from a writable DC, naming who administers it and which accounts may be cached:
  ```powershell
  Add-ADDSReadOnlyDomainControllerAccount -DomainControllerAccountName 'BRANCH-RODC1' `
    -DomainName 'contoso.com' -SiteName 'Branch-Leeds' `
    -DelegatedAdministratorAccountName 'CONTOSO\Branch-Admins' `
    -AllowPasswordReplicationAccountName 'CONTOSO\Leeds-Users'
  ```
  The branch server is then promoted and attaches to that prepared account.
- Review the policy for an RODC:
  ```powershell
  Get-ADDomainControllerPasswordReplicationPolicy -Identity 'BRANCH-RODC1' -Allowed
  Get-ADDomainControllerPasswordReplicationPolicy -Identity 'BRANCH-RODC1' -Denied
  ```
- See which accounts have actually been cached, and which have signed in through it:
  ```powershell
  Get-ADDomainControllerPasswordReplicationPolicyUsage -Identity 'BRANCH-RODC1' -RevealedAccounts
  Get-ADDomainControllerPasswordReplicationPolicyUsage -Identity 'BRANCH-RODC1' -AuthenticatedAccounts
  ```
- If an RODC is lost or stolen, delete its computer account in **Active Directory Users and Computers** and choose to **reset the passwords** of every account it had cached.

### Common mistakes
- Adding the whole domain to the Allowed group, which turns the RODC into a full copy of every password.
- Forgetting that users not cached cannot sign in during a WAN outage.
- Placing an RODC where a writable domain controller is already reachable and fast, gaining nothing.
- Assuming an RODC cannot run other roles safely. Keep it limited to what the branch needs.

### Key terms
- **RODC**: a domain controller with a read-only copy of Active Directory.
- **Password Replication Policy (PRP)**: the rules for which passwords an RODC may cache.
- **Administrator role separation**: delegating local admin on an RODC without domain admin rights.
- **Filtered attribute set**: attributes that are never replicated to RODCs.
