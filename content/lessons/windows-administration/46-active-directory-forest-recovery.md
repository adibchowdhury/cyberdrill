# Module 46: Active Directory Forest Recovery

Module 45 covered disaster recovery in general. This module covers the worst case for identity: the whole Active Directory forest is unusable. Ransomware has encrypted every domain controller, or a bad change has replicated corruption everywhere, so replication cannot repair it. **Forest recovery** means rebuilding a working forest from backups, in a controlled order, without bringing the problem back. It is rare and stressful, so the plan must be written and rehearsed before it is needed.

## Lesson 1: When forest recovery is needed

Most Active Directory problems do not need forest recovery. Losing one domain controller, deleting one user, or damaging one organizational unit (OU) can be fixed with a metadata cleanup, a new domain controller, or a restore of the deleted objects. Forest recovery is the last resort, used only when no healthy domain controller is left to restore from.

### Key ideas
- **Typical triggers**: ransomware or wiper malware on all domain controllers, a forest-wide schema or replication corruption, an attacker with enough control that the directory can no longer be trusted, or the loss of every domain controller at once.
- **Try smaller fixes first.** One bad object is an object restore. One bad domain controller is a rebuild. If healthy domain controllers still exist, you can usually recover from them.
- **Replication spreads damage.** Active Directory copies changes between domain controllers, including bad ones. A deletion or corruption on one domain controller reaches the others within the replication interval. That is why a backup, not another domain controller, is the way back.
- **A recovery plan has decisions.** Who may declare a forest recovery? Which backup do you trust? How far back may you go, given that the attacker may have been present for weeks? Write these down in advance.
- **Recovery is per forest.** Every domain in the forest is recovered. You restore one writable domain controller per domain from backup, then rebuild the others by promoting new ones.
- **Backups must be usable.** A system state backup of a domain controller is the usual starting point. Backups older than the **tombstone lifetime** (180 days by default in current forests) cannot safely be restored, because they may bring back objects that others have already purged.

### In practice
Before any disaster, record what you would need:

```powershell
Get-ADForest | Select-Object Name, Domains, SchemaMaster, DomainNamingMaster
Get-ADDomainController -Filter * | Select-Object Name, Domain, Site, IPv4Address, OperatingSystem
Get-ADObject -Identity "CN=Directory Service,CN=Windows NT,CN=Services,$((Get-ADRootDSE).configurationNamingContext)" -Properties tombstoneLifetime | Select-Object tombstoneLifetime
```

Keep an offline copy of this list, because you cannot query a forest that is down. Include passwords for the Directory Services Restore Mode (DSRM), the location of the backups, and the contact list.

### Common mistakes
- Starting a forest recovery when one domain controller or one object would have been enough.
- Keeping the recovery plan only inside the forest that has failed.
- Trusting the newest backup without checking whether it already contains the attacker.
- Having backups that are online and writable from the same domain, so the attacker can encrypt them too.

### Key terms
- **Forest recovery**: rebuilding every domain of a forest from backups.
- **System state backup**: a backup of a domain controller's directory database and related files.
- **Tombstone lifetime**: how long a deleted object's marker is kept before it is purged.
- **DSRM**: Directory Services Restore Mode, a special startup mode used for restores.

## Lesson 2: Authoritative and non-authoritative restore

A restored domain controller starts with old data. What happens next depends on the restore type. Knowing the difference matters because the wrong one either does nothing or undoes the recovery.

### Key ideas
- **Non-authoritative restore** is the default. You restore the backup, start the domain controller, and it receives newer changes from its replication partners, so it catches up. Use it to rebuild a domain controller when other healthy ones exist.
- **Authoritative restore** marks chosen objects as the correct version, so they replicate **out** to the others and override later changes. Use it when an object or subtree was deleted or damaged and the damage already replicated.
- An authoritative restore raises the **version numbers** of the restored objects so that they win replication. You run it in DSRM with `ntdsutil`, after the non-authoritative restore and before the first normal start.
- Group membership links can be tricky: restoring a user does not always restore the groups it belonged to, because the group's member list may need restoring too. Check group membership afterward.
- Since Windows Server 2008 R2, the **Active Directory Recycle Bin** can undelete objects with all attributes. It is faster and safer than an authoritative restore for deletions, if it was turned on before the deletion. It cannot be turned off again once enabled.
- In forest recovery, the first restored domain controller in each domain is restored from backup and is not told to replicate from anyone. The others are then added fresh.

### In practice
With the Recycle Bin enabled, restore a deleted OU and its contents:

```powershell
Get-ADObject -Filter 'isDeleted -eq $true -and Name -like "Finance*"' -IncludeDeletedObjects |
  Restore-ADObject
```

For an authoritative restore, start the domain controller in DSRM, restore the system state, then run `ntdsutil`:

```cmd
ntdsutil
activate instance ntds
authoritative restore
restore subtree "OU=Finance,DC=contoso,DC=com"
quit
quit
```

Restart normally. Afterward check that the objects replicated out and that the domain controllers agree:

```cmd
repadmin /replsummary
repadmin /showrepl
```

### Common mistakes
- Restoring a backup and expecting the deletion to be undone. A non-authoritative restore just replicates the deletion back again.
- Running an authoritative restore of a large subtree without checking what changed since, which throws away good changes.
- Forgetting that the Recycle Bin must be enabled before the deletion.
- Starting a restored domain controller on the production network too early, so it replicates old data.

### Key terms
- **Non-authoritative restore**: restore and then catch up from replication partners.
- **Authoritative restore**: restore and force chosen objects to replicate to the others.
- **DSRM**: the offline mode in which the directory database can be restored.
- **Recycle Bin**: an optional feature that keeps deleted objects with their attributes.

## Lesson 3: Seizing FSMO roles and cleaning up metadata

Active Directory has five **flexible single master operations (FSMO)** roles: two per forest (schema master and domain naming master) and three per domain (PDC emulator, RID master and infrastructure master). Only one domain controller holds each role. After a forest recovery the restored domain controller may not hold them, so you must take them.

### Key ideas
- **Transfer** is a clean hand-over between two working domain controllers. **Seize** takes a role by force when the old holder is gone and will never return. After you seize a role, the old holder must never come back online with its old data, or two domain controllers will think they hold the role.
- In a forest recovery you seize roles on the first restored domain controller in each domain (and the forest-wide roles in the root domain). Do not use the old holders.
- A restored domain controller must also be set as the **authoritative time source** (the PDC emulator in the forest root domain), or Kerberos time checks will fail across the rebuilt forest.
- The RID master hands out pools of relative identifiers (RIDs). After a restore, set a RID pool that is safe, and, in a recovery, increase the **RID pool** so new accounts cannot reuse identifiers that were issued after the backup. Microsoft's forest recovery guide describes this step.
- **Metadata cleanup** removes the records of domain controllers that no longer exist, so others stop trying to replicate with them. Windows Server removes the metadata automatically when you delete the domain controller object in Active Directory Users and Computers or Sites and Services.
- Mark the restored domain controller as a **global catalog** server and check DNS so that clients can find it. Rebuilt domain controllers then get promoted fresh into the domain.

### In practice
See who holds the roles, then seize them on the restored domain controller (only after confirming the old holder is gone for good):

```powershell
netdom query fsmo
Move-ADDirectoryServerOperationMasterRole -Identity DC01 -OperationMasterRole 0,1,2,3,4 -Force
```

The `-Force` switch seizes the roles instead of transferring them. Role numbers 0 to 4 are PDCEmulator, RIDMaster, InfrastructureMaster, SchemaMaster and DomainNamingMaster. Roles 3 and 4 exist only in the forest root domain, so in a child domain seize just 0, 1 and 2.

Check afterward:

```powershell
Get-ADDomain | Select-Object PDCEmulator, RIDMaster, InfrastructureMaster
Get-ADForest | Select-Object SchemaMaster, DomainNamingMaster
```

Then clean up the old domain controllers, check DNS and run health checks:

```cmd
dcdiag /v
repadmin /replsummary
```

### Common mistakes
- Seizing a role when the old holder is only temporarily down. A transfer is safer when the holder is reachable.
- Bringing an old domain controller back after its roles were seized.
- Skipping the RID pool step, which can later produce duplicate security identifiers.
- Leaving old domain controllers in DNS and in Sites and Services, so clients and tools keep trying them.

### Key terms
- **FSMO**: a role that only one domain controller holds at a time.
- **Seize**: take a role by force from a holder that is gone.
- **Metadata cleanup**: removing a dead domain controller's records from the directory.
- **RID master**: the role that gives domain controllers pools of identifiers for new accounts.

## Lesson 4: Resetting krbtgt twice safely

Every domain has a special account called **krbtgt**. Its password key signs and encrypts all **ticket-granting tickets (TGTs)** in the domain. If an attacker has copied that key, they can forge tickets for any account until the key changes. After a forest compromise, resetting krbtgt is a required step in recovery.

### Key ideas
- **Why twice?** Active Directory keeps the current and the previous krbtgt password. A single reset still leaves the previous password valid, so tickets signed with the stolen key still work. The second reset removes it. Do both resets in each domain.
- **Wait between resets.** After the first reset, wait at least the maximum ticket lifetime (10 hours by default) and ideally for replication to finish everywhere. Resetting twice at once logs out everyone with a valid ticket and can break services that hold tickets.
- **Replication matters.** Each domain controller must receive the new password before you reset it again. Check replication health first, and again between resets.
- **Each domain has its own krbtgt.** Reset it in every domain of the forest. Read-only domain controllers have their own separate krbtgt account (named `krbtgt_` plus a number).
- **Other secrets also change.** After a compromise, also reset the Directory Services Restore Mode password, the passwords of privileged accounts, trust passwords where needed, and service account secrets. Microsoft publishes a script (New-KrbtgtKeys.ps1) that supports resets with safety checks.
- **Expect side effects.** Users may have to sign in again, and some long-running services may fail until they get new tickets.

### In practice
Check replication, reset the password with a value you do not need to know (the system generates the real key), then check that the change replicated:

```powershell
repadmin /replsummary
Set-ADAccountPassword -Identity krbtgt -Reset -NewPassword (ConvertTo-SecureString -AsPlainText (New-Guid).Guid -Force)
Get-ADUser krbtgt -Properties PasswordLastSet | Select-Object Name, PasswordLastSet
```

Do this on the PDC emulator, wait for replication, wait out the ticket lifetime, then repeat once and verify `PasswordLastSet` on each domain controller:

```powershell
Get-ADDomainController -Filter * | ForEach-Object {
  Get-ADUser krbtgt -Server $_.HostName -Properties PasswordLastSet |
    Select-Object @{n='DC';e={$_.DistinguishedName}}, PasswordLastSet
}
```

### Common mistakes
- Resetting only once and believing the old key is gone.
- Resetting twice in quick succession, which invalidates every ticket at once.
- Resetting before replication has finished, so some domain controllers hold the old key.
- Forgetting the read-only domain controller krbtgt accounts and the other domains.

### Key terms
- **krbtgt**: the account whose key protects every ticket-granting ticket in a domain.
- **TGT**: the ticket a user gets at logon, used to request service tickets.
- **Golden ticket**: a forged TGT made with a stolen krbtgt key.
- **Maximum ticket lifetime**: how long a TGT stays valid, 10 hours by default.

## Lesson 5: Rehearse recovery in an isolated network

A recovery plan that has never been run will fail on details. Backups that do not restore, missing passwords, a DNS record nobody noted, or a step in the wrong order show up only when you try. A rehearsal finds them while the stakes are low.

### Key ideas
- **Isolate.** Restore into a network that has no route to production. If a restored domain controller can reach production domain controllers, it may replicate old data, or overwrite DNS.
- **Use real backups.** Restore from the same backups and use the same tools and documents you would use in an emergency. Otherwise you test the lab, not the plan.
- **Follow the written plan.** Whoever runs the rehearsal reads the document step by step. Each gap, ambiguity or wrong command is fixed in the document.
- **Measure time.** Record how long each stage takes: restore, role seizure, krbtgt resets and rebuilding other domain controllers. These numbers tell the business the real recovery time, which you compare to the **recovery time objective (RTO)**.
- **Check the result.** After the rehearsal, run health checks: replication, DNS, time, sysvol, global catalog, and a test sign-in with an ordinary user and an administrator.
- **Repeat.** Rehearse on a schedule (at least yearly) and after big changes, such as new domains, a new backup product, or a new operating system version of the domain controllers.
- **Keep a printed or offline copy** of the plan, credentials and contacts, because email, file shares and the password vault may all depend on the forest you are recovering.

### In practice
A rehearsal checklist might run in this order:

1. Build an isolated network and a restore host.
2. Restore one writable domain controller per domain in DSRM.
3. Start it, confirm it starts, and do not connect it to production.
4. Seize the FSMO roles and set time and DNS.
5. Reset krbtgt twice, with the wait in between (in a lab you may shorten the wait and note that you did).
6. Promote fresh domain controllers and run health checks.
7. Test sign-in, Group Policy and one application.
8. Record the times and the problems, and update the plan.

Health checks at the end:

```cmd
dcdiag /e /q
repadmin /replsummary
nltest /dsgetdc:contoso.com
```

### Common mistakes
- Rehearsing on a network that can still reach production.
- Checking only that the domain controller boots, not that sign-in and replication work.
- Leaving the findings in someone's head rather than fixing the written plan.
- Rehearsing once and never again, so the plan goes out of date.

### Key terms
- **Isolated network**: a network with no route to production, used for safe restores.
- **RTO**: the longest outage the business accepts.
- **Rehearsal**: a practice run of the recovery plan.
- **Health check**: a set of tests (`dcdiag`, `repadmin`) that show whether the directory is working.
