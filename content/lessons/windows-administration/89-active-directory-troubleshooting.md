# Module 89: Active Directory Troubleshooting

When Active Directory misbehaves, the symptoms show up everywhere: sign-ins fail, Group Policy does not apply, a new user exists at headquarters but not at the branch. The cause is almost always one of a small set of things: DNS, time, network connectivity, or replication. This module teaches the two main diagnostic tools, `dcdiag` and `repadmin`, and a method for working from the symptom to the cause.

## Lesson 1: DCDiag

`dcdiag` is the built-in health check for a domain controller. It runs a series of named tests and reports each as passed or failed, so one command tells you which part of the DC is unhealthy.

### Key ideas
- `dcdiag` is installed with the Active Directory Domain Services role (or the RSAT AD DS tools). Run it from an elevated prompt on a domain controller, or point it at a remote one with `/s:<server>`.
- The default run tests the local DC only. Each test prints a line such as `Starting test: Connectivity` and then `passed test Connectivity` or `failed test Connectivity`.
- **Connectivity** checks that the DC is registered in DNS and responds on its network ports. If this fails, the other tests are skipped, so fix it first.
- **Advertising** checks that the DC announces itself as a domain controller, and **KnowsOfRoleHolders** checks that it can find the five **FSMO** role holders.
- **Replications** checks that recent inbound replication succeeded. **NetLogons** checks the permissions needed to sign users in. **Services** checks that required services (such as `NTDS`, `DNS`, `Netlogon` and `KDC`) are running. **SysVolCheck** and **FrsEvent** or **DFSREvent** check the SYSVOL share and its replication.
- **DNS** testing is a separate group: `dcdiag /test:dns` checks the DC's DNS records and forwarders in more depth.
- `/v` gives verbose output, `/q` shows only errors, and `/c` runs all non-default tests too (without the destructive ones).

### In practice
Run a quiet check first, then dig into whatever failed:

```cmd
dcdiag /q
dcdiag /test:dns /v
dcdiag /s:DC02 /test:replications
```

- No output from `dcdiag /q` means every test passed. Anything printed is a failure to read.
- Run it on both ends of a problem: a test can pass on one DC and fail on its partner.
- Read the lines near a failure. They usually include an error code and a plain-language hint, such as a name that could not be resolved.
- Save the output to a text file before you change anything, so you can compare afterwards.

### Common mistakes
- Reading only the last line. A summary can look fine while an earlier test failed.
- Running `dcdiag` on a member server and expecting domain controller results.
- Treating every failure as a root cause. One DNS fault can make many tests fail.
- Forgetting that some tests, such as the DNS group, only run when asked.

### Key terms
- **dcdiag**: the command that tests the health of a domain controller.
- **FSMO roles**: the five special roles (schema master, domain naming master, PDC emulator, RID master, infrastructure master) held by particular DCs.
- **SYSVOL**: the shared folder on each DC that holds Group Policy files and logon scripts.
- **Netlogon**: the service that handles sign-in requests and registers a DC's DNS records.

## Lesson 2: Repadmin

`repadmin` is the tool for looking at **replication**, the process that copies directory changes between domain controllers. Where `dcdiag` asks "is this DC healthy?", `repadmin` asks "is this DC getting its changes, and from whom?"

### Key ideas
- Every DC holds a writable copy of the directory. Changes made on one DC are sent to its **replication partners** over **connections**, and each DC tracks what it has received.
- `repadmin /replsummary` gives a one-screen overview: for each DC, the largest time since the last successful replication and the number of failures.
- `repadmin /showrepl` shows each inbound neighbour, the naming contexts replicated (Schema, Configuration, the domain, and DNS application partitions), the time of the last attempt, and the error code if it failed.
- `repadmin /queue` shows how many replication requests are waiting, and `repadmin /showobjmeta` shows the version and origin of each attribute on one object.
- `repadmin /syncall /AdeP` asks a DC to push changes to all partners, across sites. `repadmin /replicate <destination> <source> <naming context>` forces one inbound sync.
- Within a site, replication is quick and triggered by change. Between sites it follows the **site link schedule** and interval (the default is 180 minutes), so a delay of hours between sites can be normal.
- Each DC has a **tombstone lifetime** (180 days by default on current forests). A DC that has been disconnected longer than that must not be allowed back, because it can reintroduce deleted objects.

### In practice
Start wide, then narrow down:

```cmd
repadmin /replsummary
repadmin /showrepl
repadmin /syncall /AdeP
```

- In `/replsummary`, look at the **fails** column and at the **largest delta**. A delta of days is a problem; minutes within a site is not.
- In `/showrepl`, a failure line gives the source DC, the last attempt time, and a number such as 8524 or 1722. Write it down; it points to the cause (see lesson 3).
- Test a change directly: create a test user on one DC, force replication, then look for the user on the other.
- PowerShell offers `Get-ADReplicationFailure` and `Get-ADReplicationPartnerMetadata` with similar information.

### Common mistakes
- Forcing replication over and over without reading the error. If it fails once for a reason, it fails again.
- Forgetting that inter-site replication is scheduled, then "fixing" a delay that is normal.
- Running `repadmin` only against one DC. Failures are often one-sided.
- Ignoring the Configuration and Schema partitions because users only see the domain partition.

### Key terms
- **Replication**: copying directory changes between domain controllers.
- **Naming context (partition)**: a section of the directory replicated as a unit, such as Schema, Configuration or Domain.
- **Site link**: a configured connection between AD sites with a cost, interval and schedule.
- **Tombstone lifetime**: how long deleted-object records are kept; a DC offline for longer must be rebuilt.

## Lesson 3: Replication failures

When replication fails, the error code in `repadmin /showrepl` is the best clue. A few causes account for most failures, and most of them trace back to DNS, the network, or time.

### Key ideas
- **DNS is the foundation.** DCs find each other through DNS records, including SRV records and a `_msdcs` CNAME for each DC's GUID. If a DC cannot resolve its partner, replication fails.
- Common errors and what they usually mean:
  - **1722, "The RPC server is unavailable":** the partner cannot be reached. Check DNS resolution, the network path, a firewall, or that the partner is up.
  - **8524, "The DSA operation is unable to proceed because of a DNS lookup failure":** the partner's GUID-based DNS record is missing or wrong.
  - **5, "Access is denied":** a problem with the DC's credentials, trust or secure channel, or with time.
  - **8453, "Replication access was denied":** the replicating account lacks the replication permissions on the partition.
  - **1256 or 1722 across sites:** often a blocked port, such as TCP 135 or the dynamic RPC range, or a changed firewall rule.
  - **8606 or lingering objects errors:** a DC returned after longer than the tombstone lifetime, or deleted objects were not replicated in time.
- **Time matters.** Kerberos allows only a small clock difference (5 minutes by default). A DC with a wrong clock fails authentication with its partners.
- **Network and site design.** Wrong subnet-to-site mappings, a missing site link, or a link with a closed schedule can delay or stop replication.
- **SYSVOL** can fail separately. Modern domains replicate SYSVOL with **DFS Replication (DFSR)**, and its health shows in the DFS Replication event log.
- Working from the symptom: "change never reached the branch" means check, in order, DNS, connectivity, time, then permissions and site design.

### In practice
A method that works for most cases:

```cmd
nslookup dc02.contoso.local
ping dc02.contoso.local
dcdiag /test:dns /s:DC02
w32tm /monitor
ipconfig /all
```

- Confirm each DC points to a working DNS server that holds the AD zones, and not to an external public DNS server.
- Compare clocks with `w32tm /monitor` and check the time hierarchy: the PDC emulator should sync to a reliable source, and other DCs sync down from it.
- Test the required ports from one DC to the other (`Test-NetConnection dc02 -Port 135`, plus 389, 445 and 88).
- After a fix, run `repadmin /syncall /AdeP`, then `repadmin /replsummary` and confirm the failures count fell to zero.
- Record the error code, the cause and the fix. The next engineer to see the same code will save an hour.

### Common mistakes
- Pointing a DC at a public DNS server such as 8.8.8.8 "to fix internet access". It breaks AD lookups.
- Running `dcdiag` once and assuming the fix worked without re-checking replication.
- Restarting services at random instead of reading the error code.
- Deleting a DC's metadata or objects to "clean up" before understanding why replication failed.

### Key terms
- **SRV record**: a DNS record that points clients to a service, such as the domain controller for a site.
- **RPC**: the remote procedure call mechanism that replication uses, starting on port 135.
- **Lingering object**: an object deleted elsewhere that remains on a DC that missed the deletion.
- **DFSR**: DFS Replication, the service that replicates SYSVOL and DFS folders.

## Lesson 4: Authentication failures

Sign-in problems in a domain come from a short chain: find a DC, prove who you are, receive tickets, and be allowed in. Knowing the chain lets you test each link.

### Key ideas
- A domain client finds a DC through DNS (SRV records), then authenticates with **Kerberos** by default, falling back to **NTLM** when Kerberos cannot be used, for example when the server is addressed by IP.
- **Time skew** beyond the allowed tolerance (5 minutes by default) causes Kerberos failures. Event ID 4 or errors mentioning "clock skew" point here.
- The **secure channel** is the trust relationship between a computer and the domain, kept by a computer account password that changes automatically. When it breaks you see "The trust relationship between this workstation and the primary domain failed."
- **Account problems** show as specific causes: a locked-out, disabled or expired account, an expired password, a logon-hours restriction, or a user not allowed to log on to that machine.
- **SPN problems** appear when a service's Service Principal Name is missing or registered twice. Clients then fall back to NTLM or fail to connect.
- Useful evidence: the **Security** log on the DC (event 4625 failed logon with a status code, 4740 account lockout, 4771 Kerberos pre-authentication failed) and the **System** log for Kerberos errors.
- Tools: `klist` shows a client's Kerberos tickets, `nltest /sc_verify:<domain>` tests the secure channel, and `nltest /dsgetdc:<domain>` shows which DC a client finds.

### In practice
```cmd
nltest /dsgetdc:contoso.local
nltest /sc_verify:contoso.local
klist
setspn -L fileserver01
```

```powershell
Test-ComputerSecureChannel -Verbose
Test-ComputerSecureChannel -Repair -Credential (Get-Credential)
Search-ADAccount -LockedOut
Get-ADUser jdoe -Properties LockedOut, PasswordExpired, Enabled
```

- If only one computer fails while others work, suspect that computer: its clock, its DNS setting, or its secure channel.
- If only one user fails everywhere, suspect the account: locked, expired or restricted.
- If everyone fails against one server, suspect that server's SPN, its time, or its own secure channel.
- For lockouts, find the source machine in the 4740 event on the PDC emulator, then look for a stale saved password or a mapped drive.

### Common mistakes
- Resetting a password before checking whether the account is locked, expired or disabled.
- Rejoining a computer to the domain when `Test-ComputerSecureChannel -Repair` would fix it and keep the computer account.
- Changing Kerberos or NTLM policy to "make it work" instead of finding the broken link.
- Ignoring the clock on a virtual machine that was restored or paused.

### Key terms
- **Kerberos**: the default domain authentication protocol, based on tickets and time.
- **NTLM**: an older challenge-response protocol used as a fallback.
- **Secure channel**: the trusted link between a domain member and a domain controller.
- **SPN**: a Service Principal Name that identifies a service for Kerberos.
- **Account lockout**: a block applied after too many bad password attempts.

## Lesson 5: Recover a domain controller

Sometimes a DC cannot be repaired. Knowing the recovery options, and which to pick, keeps a bad day from becoming a forest-wide problem.

### Key ideas
- **First question: is it the only DC?** If other healthy DCs exist, the usual and safest answer is to remove the failed DC and build a new one, not to restore the old one.
- **Rebuild.** Install Windows, promote the server as a new DC in the existing domain, and let it replicate a fresh copy from healthy DCs. This avoids carrying the damage forward.
- **Seize or transfer FSMO roles.** A healthy DC can **transfer** roles. If the holder is gone for good, **seize** them (`Move-ADDirectoryServerOperationMasterRole -Force` or `ntdsutil`) and never bring the old holder back online.
- **Metadata cleanup.** After a DC is lost, its objects remain. Removing the DC from **Active Directory Users and Computers** (right-click, Delete, and tick that it is permanently offline) cleans its metadata on current versions. Then check DNS records and Sites and Services for leftovers.
- **Restore from backup.** A **system state** backup can be restored in **Directory Services Restore Mode (DSRM)**. A **non-authoritative** restore brings the DC back and lets replication update it. An **authoritative** restore marks chosen objects as the newest, for example to undo an accidental deletion of an OU; it needs `ntdsutil`.
- **Active Directory Recycle Bin**, if enabled, is the first tool for accidental deletions: `Get-ADObject -Filter 'isDeleted -eq $true' -IncludeDeletedObjects` and `Restore-ADObject`.
- **Never restore a backup older than the tombstone lifetime**, and never roll back a DC with a virtual machine snapshot unless the platform supports **VM-GenerationID** safeguards. Both can cause USN rollback and lingering objects.
- **Total loss** of every DC means a **forest recovery**, a much larger process covered in its own module.

### In practice
```powershell
netdom query fsmo
Get-ADDomainController -Filter * | Select-Object Name, Site, IsGlobalCatalog
Move-ADDirectoryServerOperationMasterRole -Identity DC02 -OperationMasterRole PDCEmulator
```

- Document the DSRM password for each DC and test that it works before it is needed.
- Take regular system state backups of at least two DCs per domain, and test a restore in an isolated lab.
- After recovery, run `dcdiag` and `repadmin /replsummary` on every DC, then confirm users can sign in and Group Policy applies.
- Check the clock, DNS settings and sites of the new DC before it starts serving clients.

### Common mistakes
- Restoring a failed DC from an old backup when two healthy DCs exist and a rebuild would be cleaner.
- Seizing a FSMO role while the old holder is still reachable, then leaving both online.
- Using a VM snapshot as a backup for a domain controller.
- Skipping metadata cleanup and DNS cleanup, which causes later confusing errors.

### Key terms
- **DSRM**: Directory Services Restore Mode, a special startup mode for offline directory work.
- **Authoritative restore**: a restore that forces chosen objects to replicate out as the correct version.
- **Seize**: take a FSMO role by force when its holder cannot be contacted.
- **Metadata cleanup**: removing the leftover directory records of a lost domain controller.
- **USN rollback**: a replication-breaking condition caused by an unsupported restore of a DC.
