# Module 45: Disaster Recovery

Module 44 covered backups and restores. **Disaster recovery (DR)** is the bigger question: when something serious goes wrong, such as a dead server, a failed storage array, ransomware or a flooded server room, how fast can the business get working again, and how much recent data can it afford to lose? This module covers the two numbers that answer that, how to plan the order of recovery, how to rebuild a server from nothing (bare-metal recovery), how to write a runbook a tired colleague can follow at 3 a.m., and how to test it all before a real disaster does.

## Lesson 1: RPO and RTO

Every recovery plan starts with two numbers that the business sets, not the IT team. They turn "back it up" into something you can design, price and test.

### Key ideas
- **Recovery point objective (RPO)** is how much data loss is acceptable, measured in time. An RPO of 4 hours means that after a failure you may lose up to the last 4 hours of changes. Your backup or replication interval must be shorter than the RPO.
- **Recovery time objective (RTO)** is how long a service may stay down. An RTO of 4 hours means the service must be working again within 4 hours of the failure. The clock covers everything: finding the problem, deciding, restoring and checking.
- A shorter RPO or RTO costs more. Hourly backups cost more than nightly ones. Replication to a second site costs more than tape. Ask the business what an hour of downtime costs, then match the spend to the answer.
- Each service gets its own numbers. Payroll may tolerate a day. The ordering system may tolerate fifteen minutes.
- Backup, high availability and disaster recovery are different. Backup (Module 44) is a copy you can restore from. High availability (Module 42) keeps a service running through one failure. Disaster recovery is the plan for getting back after a failure that high availability did not cover.
- RTO and RPO are targets. You only know whether you meet them by testing (Lesson 5).

### In practice
- Work out what your backups give you. If backups run at 21:00 each night and the server dies at 16:00, you lose 19 hours of data. That fails an RPO of 4 hours.
- Check when backups last ran, so you know the real recovery point today:

```powershell
Get-WBSummary
```

Look at `LastSuccessfulBackupTime`. The gap between that time and now is your exposure.
- Write the numbers down per service in a table the business signs off:

| Service | RPO | RTO | How it is protected |
|---|---|---|---|
| File server | 4 hours | 8 hours | Backup every 4 hours |
| Line-of-business app | 15 minutes | 2 hours | Replication plus backup |
| Print server | 24 hours | 1 working day | Nightly backup, rebuild from script |

### Common mistakes
- Setting the RPO and RTO without asking the business, then being blamed when a restore takes longer than anyone hoped.
- Promising a 1-hour RTO when a full restore takes 5 hours to copy. Measure restore times.
- Counting only the restore. Detection, approval, finding the media and verifying all use the RTO clock.
- Giving every service the same expensive numbers, or the same cheap ones.

### Key terms
- **Disaster recovery (DR)**: the plan and tools for restoring service after a serious failure.
- **RPO**: the most data loss, in time, the business accepts.
- **RTO**: the longest downtime the business accepts.
- **Recovery point**: the moment your latest usable copy of the data was taken.

## Lesson 2: Recovery planning

A disaster recovery plan decides, before anything breaks, what comes back first, who does it and what it depends on. Recovering the wrong server first can waste hours.

### Key ideas
- A **business impact analysis (BIA)** lists each service, what the business loses when it is down, and who depends on it. The RPO and RTO values come from it.
- Recover in **dependency order**. Servers that other servers need come first: network, then Active Directory and DNS, then database and file servers, then applications that use them, then workstations. An application server restored before the domain controller cannot authenticate anyone.
- Group services into **tiers**. Tier 1 is critical (restore first), tier 2 important, tier 3 can wait. Tiers tell the team where to spend the first hours.
- The plan names **people and roles**, not only systems: who declares a disaster, who restores, who talks to the business. Keep contact details somewhere that does not depend on the failed systems.
- List **what recovery needs**: backup media or storage, passwords and keys (kept safely off the failed systems), installation media, drivers, licence keys, and a place to restore to.
- Plan for **different disasters**: one failed server, a failed host, a failed site, ransomware. Ransomware changes the plan: you restore to clean systems and must be sure the backups are not infected.
- Common recovery options are restoring from backup, **replication** to a second server or site (for example Hyper-V Replica or Azure Site Recovery), and rebuilding from automation. Pick per tier.

### In practice
- Build the recovery order from your service list. A simple order for a small office:
  1. Network, firewall and internet link
  2. Domain controller and DNS (Modules 25 and 29)
  3. DHCP, file and print servers
  4. Database server, then applications that use it
  5. Remote access, then workstations
- Record each server's facts you will need during a rebuild: name, IP address, role, disk layout, last good backup. This inventory helps:

```powershell
Get-ComputerInfo | Select-Object CsName, OsName, OsVersion
Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress
Get-Disk
```

- Keep a copy of the plan, the contact list and the key passwords **outside** the environment it protects, such as a printed copy and a secure offline store. A plan stored only on the dead file server does not help.

### Common mistakes
- Writing the plan once and never updating it after servers are added or retired.
- Storing the plan and credentials only on systems that a disaster would take down.
- Forgetting dependencies, such as DNS or a licence server, so a restored application cannot start.
- Planning for a single server failure only, with no thought for losing the whole site.

### Key terms
- **Business impact analysis**: the study of what each service is worth and what its downtime costs.
- **Dependency order**: the order of recovery that respects what depends on what.
- **Tier**: a group of services with the same recovery priority.
- **Replication**: continuously copying data or a virtual machine to another location.

## Lesson 3: Bare-metal recovery

**Bare-metal recovery (BMR)** rebuilds a whole server, including the operating system, settings, applications and data, onto new or empty hardware from a backup. You use it when the system drive is dead and there is nothing to boot.

### Key ideas
- A bare-metal backup must include everything needed to start the server: the boot and system volumes and the **critical volumes**. In Windows Server Backup that is the **Bare metal recovery** option, or `-allCritical` in `wbadmin`.
- You restore by booting from the **Windows Server installation media**, choosing **Repair your computer**, then **Troubleshoot** and **System Image Recovery**. The Windows Recovery Environment (WinRE) finds the backup and restores it.
- The target disks must be **at least as large** as the originals. Different hardware is usually fine for a physical-to-physical restore if you load the storage or network driver in the recovery environment. A virtual machine is simpler, because its virtual hardware is the same each time.
- Restoring a **domain controller** needs more care. Restoring an old copy back into a running domain can cause replication problems. Use **Directory Services Restore Mode (DSRM)** and follow Microsoft's Active Directory restore guidance (you set the DSRM password in Module 25), preferably with a second domain controller still available.
- After the restore, verify before you hand the server back: it boots, joins the domain, has the right name and IP address, and its services and data are healthy.
- Windows Server Backup writes the image to a disk or share you can reach from the recovery environment. Keep the backup target reachable and its credentials known.

### In practice
- Take a bare-metal backup of the critical volumes to an external disk:

```powershell
wbadmin start backup -backupTarget:E: -allCritical -quiet
```

- List the versions available on that disk and what they contain. Run this in the recovery environment's command prompt, or on a working server:

```powershell
wbadmin get versions -backupTarget:E:
```

- Restore from the recovery environment. Choose **System Image Recovery** in the wizard, or restore the whole system with a command such as this (the version identifier comes from `wbadmin get versions`):

```powershell
wbadmin start sysrecovery -version:12/16/2026-21:00 -backupTarget:E: -machine:HQ-APP01 -restoreAllVolumes -recreateDisks -quiet
```

`-recreateDisks` repartitions the new disks to match the originals. It erases them.
- Afterwards, check the result:

```powershell
Get-ComputerInfo | Select-Object CsName, CsDomain
Get-NetIPAddress -AddressFamily IPv4
Test-ComputerSecureChannel -Verbose
Get-Service | Where-Object Status -eq 'Stopped' | Where-Object StartType -eq 'Automatic'
```

`Test-ComputerSecureChannel` confirms the server's trust with the domain still works. If it fails, repair it with `Test-ComputerSecureChannel -Repair -Credential (Get-Credential)`.

### Common mistakes
- Backing up only data volumes, then finding there is no system image to restore.
- Pointing `-recreateDisks` at the wrong disk and wiping data you wanted to keep.
- Restoring onto a smaller disk than the original.
- Forgetting drivers for the storage controller or network card on different hardware.
- Restoring a domain controller like an ordinary server, without DSRM.

### Key terms
- **Bare-metal recovery**: rebuilding a whole server from backup onto empty hardware.
- **Windows Recovery Environment (WinRE)**: the repair environment you boot from the installation media.
- **System Image Recovery**: the WinRE tool that restores a full system backup.
- **Directory Services Restore Mode (DSRM)**: the special boot mode used to restore Active Directory.

## Lesson 4: Recovery runbooks

A **runbook** is the step-by-step instruction for one recovery, written so that someone who did not build the system can follow it under pressure. The plan says what and in what order. The runbook says exactly how.

### Key ideas
- Write a runbook **per service or server**, not one huge document. Each is short enough to follow in a crisis.
- Every runbook states: its purpose, who owns it, the RPO and RTO, what you need before starting, the **numbered steps**, how to **verify** success, and who to tell when it is done.
- Use **exact commands, paths, names and addresses**. "Restore the backup" is not a step. `wbadmin get versions -backupTarget:E:` is.
- Include **decision points** in plain words: "If the version list is empty, go to step 12."
- Include a **rollback or stop** point: what to do if a step fails, and when to ask for help.
- Keep runbooks **somewhere reachable during a disaster** (a printed copy, an offline copy, or a system on separate infrastructure) and version them with a date.
- Update the runbook after every test and every real recovery. The first run always exposes a missing step.

### In practice
A short runbook for the server in this module's project:

```text
Runbook: Rebuild HQ-APP01 (bare-metal recovery)
Owner: Server team          Target: RTO 4 hours, RPO 24 hours
Needs: Windows Server install media, backup disk E: (safe in rack B),
       local admin password (sealed envelope in the IT safe)

1. Declare the incident and note the start time.
2. Replace or wipe the failed system drive. Keep the data drives.
3. Boot from the install media: Repair your computer > Troubleshoot >
   System Image Recovery. Choose the latest backup on E:.
4. Restore the system volume only. Do NOT tick "Format and repartition disks".
5. Reboot. Sign in with the local administrator account.
6. Check: name HQ-APP01, IP 192.168.10.20, joined to the domain.
   Run: Test-ComputerSecureChannel -Verbose
7. Check the services that must be running and open the application.
8. Tell the IT Director that service is restored and note the end time.
If step 3 finds no backups: stop and call the backup owner.
```

- Time each step on a test run and write the minutes beside it. These add up to your real RTO.

### Common mistakes
- Writing steps only the author understands, with undefined names and shortcuts.
- Leaving out where the media, keys and passwords are.
- Never testing the runbook, so a missing step shows up at the worst moment.
- Storing the only copy on the server being recovered.

### Key terms
- **Runbook**: a step-by-step recovery or operations procedure.
- **Decision point**: a step where the next action depends on what you see.
- **Verification**: the checks that prove the recovery worked.
- **Version**: the dated revision of a document, so you know you have the latest.

## Lesson 5: Disaster recovery tests

A plan that has never been tested is a guess. Tests show whether you can meet your RPO and RTO, and they find the missing step while it still costs nothing.

### Key ideas
- A **tabletop exercise** talks through a scenario around a table: "The file server is dead, what do we do?" It is cheap and finds gaps in the plan and the people side.
- A **walkthrough** follows the runbook step by step, without changing anything, to check each step makes sense.
- A **restore test** actually restores a backup, to a separate or isolated place, and checks the data works. Module 44 covered it.
- A **full DR test** or **failover test** brings a whole service back at the recovery site or on rebuilt hardware, as it would in a real disaster. It is the only test that truly proves the RTO.
- Test in an **isolated network** so a restored copy cannot clash with the live server, for example with the same name or IP address.
- Measure and record: start and end time, each step's duration, problems found, and whether the RPO and RTO were met.
- Test regularly (at least once a year for key systems) and after big changes. Fix what you find, update the runbook, and test again.

### In practice
- Restore a test copy of a server to a Hyper-V virtual machine, isolated from production (Module 39), then compare it with the plan. Put the VM's network adapter on a private switch:

```powershell
New-VMSwitch -Name "DR-Test" -SwitchType Private
Connect-VMNetworkAdapter -VMName "HQ-APP01-TEST" -SwitchName "DR-Test"
```

- Time the recovery with a stopwatch, and record it in a test report:

| Item | Result |
|---|---|
| Target RTO | 4 hours |
| Measured recovery time | 3 hours 20 minutes |
| Data loss (RPO measured) | 6 hours, target was 24 hours |
| Problems found | Storage driver missing, added to runbook |
| Actions | Update runbook step 3, retest in 3 months |

- Treat a failed test as a good result: it found a problem cheaply.

### Common mistakes
- Testing only the backup job (it reported success) and never a real restore.
- Running a test on the live network, so the restored copy conflicts with the production server.
- Testing once and never again, while the environment changes.
- Not writing down what went wrong, so the same problem returns next time.

### Key terms
- **Tabletop exercise**: a discussion-based test of the plan.
- **Walkthrough**: reading through the runbook step by step.
- **Failover test**: running a service from its recovery copy to prove it works.
- **Isolated network**: a test network with no route to production.
