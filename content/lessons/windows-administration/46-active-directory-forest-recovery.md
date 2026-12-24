# Module 46: Active Directory Forest Recovery

Module 45 covered disaster recovery in general. This module covers the worst case for identity: the whole Active Directory forest is unusable. Ransomware has encrypted every domain controller, or a bad change has replicated corruption everywhere, so replication cannot repair it. **Forest recovery** means rebuilding a working forest from backups, in a controlled order, without bringing the problem back. It is rare and stressful, so the plan must be written and rehearsed before it is needed.

## Lesson 1: When forest recovery is needed

Picture a Monday morning at a company called Contoso. Nobody can sign in. The help desk finds that every domain controller shows a ransom note, and the disks are encrypted. Active Directory is the directory that every sign-in, file share, mail system and application depends on, so with it gone the whole company stops. The question is what to do, and the first part of the answer is to decide whether this is really a forest recovery. This lesson explains what forest recovery is, what situations call for it, what makes it different from lesser repairs, and what you should prepare in advance, because after the disaster you cannot ask the directory anything. Our running example is the forest `contoso.com`, with a child domain `eu.contoso.com`, whose domain controllers are `DC01` and `DC02` in the first domain and `EU-DC01` in the second.

### What forest recovery means

A **forest** is the top-level boundary of Active Directory: one or more domains that share a schema and a configuration. **Forest recovery** means rebuilding every domain in that forest from backups after the directory has been lost or can no longer be trusted. It is not a repair of the existing domain controllers. It is a rebuild: restore one domain controller per domain from a backup, make it the only authority, then add new domain controllers around it. It is slow, it is risky, and it is meant to be used rarely.

### Why replication makes backups the only way back

Normally Active Directory protects itself by copying. Every domain controller holds a copy of the database, and changes made on one are copied to the others, a process called **replication**. If one domain controller dies, the others carry on. The same mechanism that protects against hardware failure spreads logical damage. If an administrator or an attacker deletes thousands of accounts, or corrupts the schema, or a malicious change is made, replication copies that to every domain controller within minutes. The copies do not offer a second chance, because they hold the same damage. The way back is therefore a backup made before the damage, not another live domain controller.

### What triggers a forest recovery

A few situations call for it. Ransomware or wiper malware may have damaged all domain controllers at once. A change may have corrupted the schema or replication everywhere. An attacker may have gained so much control that the directory can no longer be trusted: they may have changed permissions, added hidden accounts or copied secrets. Finally, a site-wide disaster may have destroyed every domain controller and left only backups. The common thread is that no healthy domain controller remains to restore from or rebuild around.

### Smaller problems with smaller fixes

Most Active Directory problems are not this. Treat forest recovery as the last resort and ask what the smallest fix is.

| Problem | Smaller fix |
| --- | --- |
| One user or object deleted | Restore it from the Recycle Bin or by authoritative restore |
| One domain controller failed | Remove its records and promote a new domain controller |
| One OU damaged | Restore the OU and its children from the Recycle Bin or a backup |
| Replication broken between sites | Diagnose with `repadmin` and fix the network or DNS |

Starting a forest recovery when one of these would do wastes days and puts every user offline needlessly. A useful test is to ask whether any healthy domain controller exists that holds good data. If one does, you can almost always recover around it, by rebuilding or restoring objects, without touching the rest of the forest. Only when the answer is no, because every copy is damaged or untrustworthy, do you move to forest recovery. The later lessons teach the fixes in the table, and the Recycle Bin comes in lesson 2.

### Decisions that must be made before the disaster

A forest recovery is a series of decisions, and a crisis is a poor time to make them for the first time. Write the answers down in advance. Who has the authority to declare a forest recovery, and who is in charge once it is declared? Which backup do you restore? This is harder than it sounds, because an attacker may have been inside for weeks before the ransomware ran. If you restore the newest backup, you may restore the attacker's access with it. Many plans therefore choose a backup from before the first sign of compromise, and accept losing the changes made since.

Backups must also be usable. A **system state backup** of a domain controller holds its directory database and the files that go with it. It is the usual starting point. A backup older than the **tombstone lifetime** cannot safely be restored. The tombstone lifetime is how long Active Directory keeps the marker of a deleted object before it is purged, and in forests created with Windows Server 2003 SP1 or later it is 180 days by default. A domain controller restored from an older backup might bring back objects that every other domain controller has already forgotten. If the Active Directory Recycle Bin is enabled, Microsoft sets the usable age of a backup at the deleted object lifetime or the tombstone lifetime, whichever is shorter.

### What to record before you need it

The forest will not answer questions during the recovery, so keep an offline record: the domains and their domain controllers, which holds which role, the addresses, the tombstone lifetime, the location of the backups, the **Directory Services Restore Mode (DSRM)** passwords, which are the local passwords used to start a domain controller in the special mode needed for restores, and a contact list. Keep a printed copy somewhere other than the forest's own file shares, because those shares will be down when you need the list.

### In practice

- Record the forest layout and role holders now, while it works:

```powershell
Get-ADForest | Select-Object Name, Domains, SchemaMaster, DomainNamingMaster
Get-ADDomainController -Filter * | Select-Object Name, Domain, Site, IPv4Address, OperatingSystem
```

- Read the tombstone lifetime, which sets how old a usable backup can be. It is stored on an object in the configuration partition:

```powershell
Get-ADObject -Identity "CN=Directory Service,CN=Windows NT,CN=Services,$((Get-ADRootDSE).configurationNamingContext)" -Properties tombstoneLifetime | Select-Object tombstoneLifetime
```

- Save the output together with the DSRM passwords, the backup locations and the contact list, and keep an offline copy.

### Common mistakes

- Starting a forest recovery when one domain controller or one object would have been enough.
- Keeping the recovery plan only inside the forest that has failed.
- Trusting the newest backup without checking whether it already contains the attacker.
- Having backups that are online and writable from the same domain, so the attacker can encrypt them too.

### Key ideas

- Forest recovery rebuilds every domain from backups and is the last resort.
- Replication copies damage as faithfully as it copies good changes, so only a backup made before the damage helps.
- Triggers include ransomware on all domain controllers, forest-wide corruption, a compromised directory and total loss.
- Try the smaller fix first: restore an object, rebuild a domain controller.
- Backups older than the tombstone lifetime, 180 days by default, cannot be restored safely.
- Decisions, passwords and contacts must be written down and kept outside the forest.

### Key terms

- **Forest recovery**: rebuilding every domain of a forest from backups.
- **System state backup**: a backup of a domain controller's directory database and related files.
- **Tombstone lifetime**: how long a deleted object's marker is kept before it is purged.
- **DSRM**: Directory Services Restore Mode, a special startup mode used for restores.
- **Replication**: copying directory changes between domain controllers.

## Lesson 2: Authoritative and non-authoritative restore

Two different people ask for a restore on the same day. One needs `DC02` rebuilt after its disk failed. The other needs the `Finance` OU back, because an administrator deleted it by mistake, and the deletion has already spread to every domain controller. Both are "restore from backup", but they need opposite behaviour. In the first case the restored data should be overwritten by newer changes. In the second the restored data must overwrite everything else. This lesson explains the two kinds of restore, the faster tool that often replaces them, and how to check afterwards that the domain controllers agree.

### What a restored domain controller knows

A backup is a snapshot of the past. When you restore a domain controller from a backup taken last Tuesday, it wakes up believing it is last Tuesday. What happens next depends on how Active Directory decides which version of an object is newer. Every change an object receives is recorded with a **version number** and a time stamp. When two domain controllers disagree, replication keeps the one with the higher version. This rule lets the directory settle conflicts without a central referee, and it is what the two restore types use in opposite ways.

### Non-authoritative restore: catch up

A **non-authoritative restore** is the default. You restore the backup and start the domain controller. It then asks its replication partners for everything that changed since the backup, receives it, and becomes current. Nothing in the backup wins an argument, because the partners' changes have higher version numbers. Use this to rebuild a failed domain controller when healthy ones still exist, which is by far the most common reason to restore a domain controller.

Its limit is obvious once you think of the Finance OU. If you restore last Tuesday's backup non-authoritatively, the domain controller comes up with the OU, then learns from its partners that the OU was deleted, and deletes it again. The restore achieved nothing.

### Authoritative restore: force objects to win

An **authoritative restore** makes selected objects win. After the non-authoritative restore and before the first normal start, you start the domain controller in DSRM and run `ntdsutil`, Microsoft's tool for the directory database, to mark chosen objects or a whole subtree as authoritative. The tool raises their version numbers well above the current ones. When the domain controller later starts and replicates, its restored objects now look newest, and they replicate out to every other domain controller, undoing the deletion. Use it only for what you meant to restore, because everything in the marked subtree reverts to its old state, including legitimate changes made since the backup.

Group memberships need care. A user's membership in a group is stored on the group as a list of members, so restoring a user does not automatically put it back in its groups. When you perform an authoritative restore, `ntdsutil` can write a file with the links that restore these back-references, and you import it with `ldifde`. Afterwards, check group membership for the restored objects.

### The Recycle Bin: usually a better answer

Since Windows Server 2008 R2, Active Directory can keep a deleted object with all its attributes in a **Recycle Bin** for a period instead of reducing it to a stub. Restoring from it is quick and does not need a backup, a restart or DSRM. Two limits apply. It must have been enabled before the deletion, and enabling it cannot be undone, and it requires the forest functional level of Windows Server 2008 R2 or later. Also, it restores one object at a time: Microsoft's documentation states that restoring a parent OU does not restore the objects inside it. You restore the top deleted object first, then its children, then theirs, because a child cannot be restored while its parent is deleted.

### Restores inside a forest recovery

In a forest recovery, the roles are different. The first restored domain controller in each domain comes from a backup, and it must not be left to catch up from other domain controllers, because there are none that can be trusted. It becomes the starting copy of its domain. The other domain controllers are rebuilt afterwards by promoting new servers, which replicate from the restored one. The restored domain controller must also be kept off the production network until you are ready, so that it does not replicate old data into anything still running.

### Checking the result

After any restore, confirm that the domain controllers agree. The `repadmin` tool reports whether replication is working and how recently each partner replicated, and failures here show up before users report them. Then check the restored objects from a second domain controller, not only the one you worked on, because that proves the change replicated out. For an authoritative restore of an OU, count the users and groups inside it and compare with what you expected, and ask one of the affected users to sign in. A restore that looks right on one controller can still be wrong everywhere else.

### In practice

- With the Recycle Bin enabled, find a deleted OU and restore it. Then restore its children in a second step, because the first command restores only the OU itself:

```powershell
Get-ADObject -Filter 'isDeleted -eq $true -and Name -like "Finance*"' -IncludeDeletedObjects |
  Restore-ADObject
```

- To restore the children, list the deleted objects whose last known parent is the restored OU and restore them the same way, repeating level by level for nested OUs.
- For an authoritative restore, restart the domain controller in DSRM, restore the system state backup, then run `ntdsutil` and mark the subtree. Do not restart normally until the commands are finished:

```cmd
ntdsutil
activate instance ntds
authoritative restore
restore subtree "OU=Finance,DC=contoso,DC=com"
quit
quit
```

- Restart normally, then check that the restored objects replicated out and that the domain controllers agree:

```cmd
repadmin /replsummary
repadmin /showrepl
```

### Common mistakes

- Restoring a backup and expecting the deletion to be undone. A non-authoritative restore just replicates the deletion back again.
- Running an authoritative restore of a large subtree without checking what changed since, which throws away good changes.
- Forgetting that the Recycle Bin must be enabled before the deletion.
- Expecting a Recycle Bin restore of an OU to bring back everything inside it.
- Starting a restored domain controller on the production network too early, so it replicates old data.

### Key ideas

- Replication keeps the object with the higher version, and both restore types work with that rule.
- Non-authoritative restore catches up from partners and is used to rebuild a domain controller.
- Authoritative restore raises version numbers so that chosen objects replicate out and override later changes.
- Group memberships are stored on the group, so check them after a restore.
- The Recycle Bin restores deletions faster and more safely, if it was enabled first, and restores parents before children.
- Verify with `repadmin` after every restore.

### Key terms

- **Non-authoritative restore**: restore and then catch up from replication partners.
- **Authoritative restore**: restore and force chosen objects to replicate to the others.
- **DSRM**: the offline mode in which the directory database can be restored.
- **Recycle Bin**: an optional feature that keeps deleted objects with their attributes.
- **Version number**: the counter replication uses to decide which copy of an object is newer.

## Lesson 3: Seizing FSMO roles and cleaning up metadata

Most of Active Directory has no boss. Any writable domain controller can accept a change, and replication sorts it out. A handful of jobs cannot work that way, because two controllers doing them at once would cause conflicts, so each of these jobs is held by exactly one domain controller at a time. After a forest recovery, the domain controller you restored from backup may not hold those jobs, and the ones that did hold them are gone. This lesson explains the jobs, how taking a role by force differs from handing it over, and how to remove the records of domain controllers that no longer exist. In our example, `DC01` is restored first in `contoso.com` and `EU-DC01` in `eu.contoso.com`.

### The five FSMO roles

The special jobs are called **flexible single master operations**, or **FSMO** roles (said "fizmo"). There are five, in two groups.

| Role | Scope | What it does |
| --- | --- | --- |
| Schema master | One per forest | Is the only place the schema, the definition of every object type, may change |
| Domain naming master | One per forest | Adds and removes domains in the forest |
| PDC emulator | One per domain | Is the time source for the domain, handles password changes and urgent lockouts, and serves as the reference domain controller for Group Policy |
| RID master | One per domain | Gives each domain controller a pool of relative identifiers, the numbers that make each new account's security identifier unique |
| Infrastructure master | One per domain | Keeps references to objects in other domains up to date |

A domain controller can hold several roles at once, and in a small forest one server often holds all five. The roles matter in daily life even when nobody thinks about them. If the RID master is gone for long, domain controllers eventually run out of identifiers and cannot create accounts. If the PDC emulator is wrong, time drifts and Kerberos starts failing, as Module 37 showed.

### Transfer and seize

There are two ways to move a role. A **transfer** is a clean hand-over between two domain controllers that are both running: the old holder agrees, hands over its state, and the new holder takes over. Prefer this whenever the old holder is reachable. A **seize** takes a role by force when the old holder is gone for good. The new holder simply declares itself the owner, with no hand-over, so it may be missing the last changes the old holder made. After a seize, the old holder must never return with its old data, because two domain controllers would believe they own the role and the directory could be damaged.

### What to do after restoring the first domain controller

In a forest recovery you seize all roles on the restored domain controllers. The three domain roles are seized on the first restored controller in each domain, and the two forest roles are seized in the forest root domain, which here is `contoso.com`. The old holders are gone, so a transfer is impossible.

Roles are only part of the work. The restored domain controller must be the **authoritative time source**: the PDC emulator of the forest root domain should be correct, or Kerberos time checks fail across the rebuilt forest. The restored domain controller should also hold the **global catalog**, a partial copy of every object in the forest that sign-in and searches need, and DNS must be working so that clients and the new domain controllers can find it.

### The RID pool step

The RID master hands out pools of identifiers. The backup was made at some moment, and between that moment and the disaster, the old RID master may have given out more pools that the restored copy knows nothing about. If the restored copy gives out the same identifiers again, two accounts could end up with the same security identifier, which is a serious problem because permissions are based on those identifiers. Microsoft's recovery guide therefore has you raise the available RID pool on the restored RID master, and invalidate the current pool, so that new accounts cannot reuse old numbers. The guide raises the `rIDAvailablePool` value on the `CN=RID Manager$,CN=System` object by 100,000, which moves the start of the next pool to be handed out up by that amount. Follow the guide's procedures "Increase the value of available RID pools" and "Invalidate the current RID pool" for the exact steps. The principle is simple. It is far better to skip a large range of identifiers that were never used than to risk handing out one that was. Identifiers are plentiful, so wasting some costs nothing, while a duplicate identifier is hard to find and repair later, because two different accounts would share the same permissions.

### Metadata cleanup

Active Directory records every domain controller in its directory, in Sites and Services and in the replication topology. When a domain controller is gone for good, those records remain. Other domain controllers keep trying to replicate with it and log errors. **Metadata cleanup** removes those records. In current versions of Windows Server, deleting the domain controller's object in Active Directory Users and Computers or in Sites and Services does the cleanup for you. In a forest recovery, you remove the records of every domain controller that was not restored, and then promote fresh ones.

### In practice

- See who holds the roles now:

```powershell
netdom query fsmo
```

- After confirming that the old holders are gone for good, seize the roles on the restored domain controller. The `-Force` switch is what makes it a seize instead of a transfer: the cmdlet still tries a clean transfer first, and seizes only if that is not possible. Microsoft's forest recovery guide shows the same seizure with `ntdsutil` (`roles`, `connections`, then `seize pdc`, `seize rid master`, `seize infrastructure master`, `seize schema master` and `seize naming master`), and either tool works. The numbers are 0 PDC emulator, 1 RID master, 2 infrastructure master, 3 schema master, 4 domain naming master. Roles 3 and 4 exist only once per forest, so in a child domain seize only 0, 1 and 2:

```powershell
Move-ADDirectoryServerOperationMasterRole -Identity DC01 -OperationMasterRole 0,1,2,3,4 -Force
```

- Check afterwards that the roles show the new holder:

```powershell
Get-ADDomain | Select-Object PDCEmulator, RIDMaster, InfrastructureMaster
Get-ADForest | Select-Object SchemaMaster, DomainNamingMaster
```

- Clean up records of old domain controllers, check DNS, and run health checks. `dcdiag /v` tests the domain controller in detail and `repadmin /replsummary` summarises replication:

```cmd
dcdiag /v
repadmin /replsummary
```

### Common mistakes

- Seizing a role when the old holder is only temporarily down. A transfer is safer when the holder is reachable.
- Bringing an old domain controller back after its roles were seized.
- Skipping the RID pool step, which can later produce duplicate security identifiers.
- Leaving old domain controllers in DNS and in Sites and Services, so clients and tools keep trying them.

### Key ideas

- Five FSMO roles exist: two per forest and three per domain, each held by one domain controller.
- Transfer is a clean hand-over, and seize is for a holder that will never return.
- In forest recovery, seize roles on the restored domain controllers, and set time and the global catalog.
- Raise and invalidate the RID pool so that restored controllers do not reuse identifiers.
- Metadata cleanup removes the records of domain controllers that no longer exist.
- Check roles, DNS and replication afterwards.

### Key terms

- **FSMO**: a role that only one domain controller holds at a time.
- **Seize**: take a role by force from a holder that is gone.
- **Metadata cleanup**: removing a dead domain controller's records from the directory.
- **RID master**: the role that gives domain controllers pools of identifiers for new accounts.
- **Global catalog**: a partial copy of every object in the forest, used for sign-in and searches.

## Lesson 4: Resetting krbtgt twice safely

A rebuilt forest is only safe if the attacker is out of it. One of the things an attacker with domain administrator rights can do is copy a secret that lets them create their own sign-in tickets for any account, with any group memberships, and the tickets keep working until that secret changes. The secret belongs to a special account called **krbtgt**. This lesson explains what krbtgt does, why resetting its password once is not enough, why the two resets must be spaced apart, and how to do it without locking everyone out.

### What krbtgt protects

When you sign in to a domain, Kerberos, the sign-in protocol you met in earlier modules, gives you a **ticket-granting ticket**, or **TGT**. It is your proof that you signed in, and you present it whenever you need a ticket for a file server or an application. The domain controller seals each TGT with a secret key derived from the password of the krbtgt account, and it trusts any TGT that decrypts correctly with that key. Nobody signs in as krbtgt. It is disabled, and exists only to hold this key.

Now suppose an attacker has copied the krbtgt key from a domain controller. They can build a TGT that claims to be anyone, such as a domain administrator, and the domain controller will accept it because the seal is genuine. This forged ticket is called a **golden ticket**. It survives changes to the real accounts' passwords, because it does not depend on them. Only changing the krbtgt key makes forged tickets stop working. That is why resetting it is a required step after any compromise of a domain.

### Why twice

Active Directory remembers two krbtgt passwords: the current one and the previous one. It does so to avoid cutting off users whose tickets were sealed just before a change. A domain controller will accept a ticket sealed with either. So after one reset, the stolen key becomes the previous password and still works. The second reset replaces the previous password with the one made by the first reset, and the stolen key is finally gone. Both resets are needed, in every domain.

### Why the wait between resets

You cannot do the two resets back to back. If you do, you replace both the current and the previous key at once, and every ticket already issued becomes invalid together. Users and services holding valid tickets suddenly fail. Between the resets, wait at least the **maximum ticket lifetime**, which is 10 hours by default, so that tickets sealed with the older key expire naturally. Also wait for replication, so that every domain controller has the new password before you change it again. A domain controller that did not receive the first reset would reject tickets made after the second.

Each domain has its own krbtgt, so reset it in every domain of the forest. **Read-only domain controllers**, which hold a limited copy of the directory for branch offices, have their own krbtgt accounts, named `krbtgt_` followed by a number, and need their own handling. Because the real password is generated by the system, you do not need to know the value you set. Plan the work as a small project: list the domains, decide which domain controller is the PDC emulator in each one, choose the times for both resets, and name who checks replication before each. Most mistakes with krbtgt are not technical. They come from doing the second reset too early, or from forgetting a domain that nobody remembered existed.

### The rest of the secrets

The krbtgt key is one of many secrets an attacker may have taken, and resetting it alone leaves the others working. In a real compromise you must also reset the DSRM password, the passwords of privileged accounts, the computer account passwords of domain controllers, the passwords of trusts between domains, and the secrets of service accounts. Microsoft's forest recovery guide has a procedure for each of these. Treat the whole list as one plan: if you reset the krbtgt key but leave a privileged account's password unchanged, the attacker may simply use that account to take the key again.

### What users will notice

Expect some effects. A few users may need to sign in again, and long-running services may fail until they fetch new tickets. Examples are a database service that runs for months without restarting, or a scheduled task that holds one ticket for a long time. Schedule the second reset when the effects can be handled, tell the help desk what to expect, and have a list of important services ready so that someone can restart them if they stop authenticating. A calm, announced reset is far better than a surprise.

### In practice

- Check that replication is healthy before the first reset, and again before the second. A reset against a broken replication topology leaves some domain controllers with the old key:

```powershell
repadmin /replsummary
```

- Reset the password with a throwaway random value. The system derives the real key, and nobody ever needs to know the value you typed. Run it on the domain's PDC emulator:

```powershell
Set-ADAccountPassword -Identity krbtgt -Reset -NewPassword (ConvertTo-SecureString -AsPlainText (New-Guid).Guid -Force)
Get-ADUser krbtgt -Properties PasswordLastSet | Select-Object Name, PasswordLastSet
```

- Wait for replication and for the ticket lifetime, then repeat once. Check that every domain controller shows the same `PasswordLastSet`:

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

### Key ideas

- Every TGT is sealed with a key from the krbtgt password, so a stolen key lets an attacker forge tickets.
- Active Directory accepts the current and previous krbtgt password, so one reset is not enough.
- Reset twice, with at least the maximum ticket lifetime and full replication between resets.
- Do it in every domain, and handle read-only domain controllers' own krbtgt accounts.
- Reset the other secrets too, and warn the help desk about re-sign-ins.

### Key terms

- **krbtgt**: the account whose key protects every ticket-granting ticket in a domain.
- **TGT**: the ticket a user gets at logon, used to request service tickets.
- **Golden ticket**: a forged TGT made with a stolen krbtgt key.
- **Maximum ticket lifetime**: how long a TGT stays valid, 10 hours by default.
- **Read-only domain controller**: a domain controller with a limited copy of the directory, used in branches.

## Lesson 5: Rehearse recovery in an isolated network

Every step in this module is easy to describe and hard to do for the first time, under pressure, with the whole company waiting. A recovery plan that has never been run will fail on small details: a backup that does not restore, a password nobody recorded, a DNS record that was never written down, a step in the wrong order. A rehearsal finds those problems while the stakes are low. This lesson explains how to run one safely and what to measure.

### Why rehearse

Think of a fire drill. Nobody learns the exits by reading the policy. They learn them by walking to them, and the walk shows that one door is locked. Recovery is the same. The people who run the rehearsal discover that the backup software needs a licence server that lives inside the failed forest, that the DSRM password is recorded only in the password vault, which also depends on the forest, and that nobody knows which backup is the good one. Each discovery becomes a fix in the plan.

### Isolate the rehearsal completely

The most important rule is isolation. Restore into a network that has no route to production. A restored domain controller thinks it is the real thing. If it can reach live domain controllers, it can replicate old data into them, overwrite DNS records, or clash with the roles they hold, which would turn the rehearsal into a real incident. Build a separate virtual network, with no routers, VPNs or shared switches to the production network, and put the restored machines and a few test clients inside it.

### Rehearse with real materials

Use the same backups, tools and documents you would use in an emergency. If the rehearsal uses a fresh copy of a lab domain controller and a hand-tuned procedure, it tests the lab, not the plan. Read the written plan step by step, and have the person who runs it be someone other than the person who wrote it, because the writer's memory fills the gaps that a stranger would trip on. When a step is ambiguous, wrong or missing, stop and fix the document before continuing.

### Measure the time

Record how long each stage takes: restoring the first domain controller, seizing roles, the krbtgt resets and waiting periods, rebuilding the other domain controllers, and testing. The total is your real recovery time. Compare it to the **recovery time objective (RTO)**, the longest outage the business has said it can accept. If the rehearsal takes three days and the business expected six hours, you have learned this while it is still a plan and not a promise. In a lab you may shorten the wait between the two krbtgt resets, but write down that you did so, and include the real wait in your timing.

### Check that it actually works

A domain controller that boots is not a working directory. After the rehearsal, check replication, DNS, time, the SYSVOL share that holds Group Policy files, the global catalog, and a real sign-in with an ordinary user and an administrator. Test one Group Policy and one application that depends on the directory. Many problems show up only here: a Group Policy that does not apply because SYSVOL was not restored correctly, an application that cannot find its service account, or a time difference that breaks tickets between two sites. Write each problem down with the fix, because it will recur in a real recovery. If the health tools report errors, resolve them before declaring the rehearsal complete, and not by ignoring them as lab noise.

### Keep the plan alive

Rehearse on a schedule, at least once a year, and after big changes such as a new domain, a new backup product or a new operating system on the domain controllers. People change too: the person who knew how to restore the backups may have left, and a plan that depends on one person's memory is not a plan. Keep the document short enough to follow at three in the morning, number its steps, and have the owner of each step named in it. Keep a printed or offline copy of the plan, the credentials and the contacts, since email, file shares and the password vault may all depend on the forest you are recovering. Store it where the recovery team can reach it at night, such as a sealed envelope in a safe or an encrypted drive held by two named people, and check once a year that it is still current.

### In practice

A rehearsal can follow this order:

1. Build an isolated network and a restore host.
2. Restore one writable domain controller per domain in DSRM.
3. Start it, confirm it starts, and do not connect it to production.
4. Seize the FSMO roles and set time and DNS.
5. Reset krbtgt twice, with the wait in between.
6. Promote fresh domain controllers and run health checks.
7. Test sign-in, Group Policy and one application.
8. Record the times and the problems, and update the plan.

Run these health checks at the end. `dcdiag /e /q` tests all domain controllers and prints only errors, `repadmin /replsummary` shows replication status, and `nltest /dsgetdc` shows which domain controller a client would find:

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

### Key ideas

- A recovery plan that has not been rehearsed will fail on details.
- Isolate the rehearsal network completely from production.
- Use real backups, tools and the written plan, run by someone other than its author.
- Measure each stage and compare the total to the recovery time objective.
- Judge success by sign-in, replication, DNS and applications, not by a boot.
- Repeat on a schedule and keep an offline copy of the plan.

### Key terms

- **Isolated network**: a network with no route to production, used for safe restores.
- **RTO**: the longest outage the business accepts.
- **Rehearsal**: a practice run of the recovery plan.
- **Health check**: a set of tests (`dcdiag`, `repadmin`) that show whether the directory is working.
