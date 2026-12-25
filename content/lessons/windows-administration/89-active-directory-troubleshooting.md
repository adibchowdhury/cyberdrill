# Module 89: Active Directory Troubleshooting

When Active Directory misbehaves, the symptoms show up everywhere: sign-ins fail, Group Policy does not apply, a new user exists at headquarters but not at the branch. The cause is almost always one of a small set of things: DNS, time, network connectivity, or replication. This module teaches the two main diagnostic tools, `dcdiag` and `repadmin`, and a method for working from the symptom to the cause. One domain, contoso.local, with two domain controllers (DCs), HQ-DC01 at headquarters and BR-DC01 at a branch office, runs through all five lessons. The ticket: changes made at headquarters never reach the branch.

## Lesson 1: DCDiag

A **domain controller** is a server that stores Active Directory, the database of users, computers and groups for a Windows domain, and answers sign-in requests. A domain usually has at least two, so that one can fail without stopping the business. When something seems wrong with Active Directory, you first need to know whether each DC is healthy, and checking dozens of services, DNS records and shared folders by hand would take far too long. `dcdiag` does it for you. By the end of this lesson you should be able to run it, read its pass and fail lines, and tell which failures are root causes and which are only consequences.

### What dcdiag is

`dcdiag` is a command-line program that runs a collection of named tests against a domain controller and reports each one as passed or failed. It is installed with the Active Directory Domain Services role, and with the remote server administration tools (RSAT) for AD DS on an administrator's workstation. Run it from an elevated command prompt, which means one opened with "Run as administrator", because several tests read protected information.

By default it tests the DC where you run it. Each test prints a line like `Starting test: Connectivity`, followed by `passed test Connectivity` or `failed test Connectivity`, with the reason in between. To test another DC from where you are sitting, add `/s:` and its name, for example `dcdiag /s:BR-DC01`.

### The tests that matter most

You do not need to memorise every test, but you should know what the main ones prove, because their order tells you where to start.

**Connectivity** comes first. It checks that the DC is registered in DNS, that its name resolves to an address, and that it answers on the network ports Active Directory uses. If this test fails, `dcdiag` skips most of the others, because nothing else can work without it. Always fix a Connectivity failure first.

**Advertising** checks that the DC announces itself as a domain controller, and **KnowsOfRoleHolders** checks that it can find the five **FSMO** role holders, the special domain controllers that each perform one job that only one DC may do at a time (such as issuing blocks of ID numbers for new accounts). **Replications** checks that recent inbound replication, the copying of changes from other DCs, succeeded. **NetLogons** checks that the permissions needed for users to sign in are in place. **Services** checks that the required services, such as `NTDS` (the directory itself), `DNS`, `Netlogon` and `KDC` (the Kerberos ticket service), are running. **SysVolCheck** checks the `SYSVOL` shared folder, which holds Group Policy files, and tests such as **FrsEvent** or **DFSREvent** read the event logs for problems copying it.

DNS has its own group of tests, because AD depends so heavily on it. They do not run by default: ask for them with `dcdiag /test:dns`, which checks the DC's DNS records, its forwarders and the delegation of the zone in more depth.

### Choosing how much output you get

A full run prints several hundred lines, which is too much to read when everything is fine. Three switches shape the output. `/q`, for quiet, prints only the failures, so no output at all means every test passed. `/v`, for verbose, adds detail for each test, which you want when investigating one failure. `/c` runs every test, including the optional ones that the default run leaves out, apart from the ones that could change data. You can also run a single test with `/test:<name>`, for example `dcdiag /test:replications`.

### Reading the result

A failure line is the start of a diagnosis, not the end. Read the lines just above it: they normally include an error code and a plain-language hint, such as a name that could not be resolved or a port that did not answer. One underlying fault commonly causes several failures at once. If HQ-DC01 cannot find a DNS record for BR-DC01, you may see failures in Connectivity, Replications and KnowsOfRoleHolders together. Fix the DNS fault, run again, and the others pass. Treating each failure as a separate problem wastes time.

Run `dcdiag` on both ends of a suspected problem. A test can pass on one DC and fail on its partner, and that asymmetry is itself a clue: the problem is in the partner, or in the path between them. Save the output to a text file before you change anything so that you can compare afterwards: `dcdiag > C:\Temp\dcdiag-before.txt`.

### In practice

For the ticket about changes not reaching the branch, start on HQ-DC01 with a quiet run, then target what failed:

```cmd
dcdiag /q
dcdiag /test:dns /v
dcdiag /s:BR-DC01 /test:replications
```

- No output from `dcdiag /q` means every default test passed. Anything printed is a failure to read.
- The second command digs into DNS with detail, which is where most failures start.
- The third asks about replication on the branch DC from where you sit. A failure there that does not appear locally suggests the fault is on the branch side or on the link.

### Common mistakes

- Reading only the last line of a long output. A summary can look fine while an earlier test failed.
- Running `dcdiag` on a member server and expecting domain controller results.
- Treating every failure as a separate root cause when one DNS fault can fail many tests.
- Forgetting that the DNS group of tests only runs when you ask for it.

### Key ideas

- `dcdiag` runs named health tests against a DC and reports each as passed or failed.
- Connectivity is tested first; if it fails, fix it before anything else.
- `/q`, `/v`, `/c` and `/test:<name>` control what is run and printed.
- One fault often fails several tests, so look for the common cause and run the tool on both DCs.

### Key terms

- **dcdiag**: the command that tests the health of a domain controller.
- **FSMO roles**: the five special roles (schema master, domain naming master, PDC emulator, RID master, infrastructure master) held by particular DCs.
- **SYSVOL**: the shared folder on each DC that holds Group Policy files and logon scripts.
- **Netlogon**: the service that handles sign-in requests and registers a DC's DNS records.

## Lesson 2: Repadmin

The ticket says that a change made at headquarters never reaches the branch. In a domain with more than one DC, every DC holds its own writable copy of the directory, and a change made on one has to travel to the others. That travel is **replication**. `dcdiag` tells you whether a DC is healthy; `repadmin` tells you whether it is receiving its changes, from whom, and when the last one arrived. By the end of this lesson you should be able to read a replication summary, find a failing connection and test whether a change really arrives.

### How replication works

Imagine you create a user on HQ-DC01. That DC writes the change to its copy of the directory and records it with a number, an **update sequence number**, that increases with each change. BR-DC01 keeps track of the highest number it has received from HQ-DC01. When it next asks for changes, it says "send me everything after number N", and HQ-DC01 answers. Each DC therefore pulls from its **replication partners** over **connections**, and each remembers what it has received, so nothing is sent twice.

The directory is not copied as one lump. It is split into **partitions**, also called naming contexts, each replicated on its own: the **Schema** (the definition of what kinds of objects exist), the **Configuration** (sites, services and topology), the **domain** partition (users, computers and groups) and the DNS application partitions. A failure can affect one partition and not the others, which is why `repadmin` reports each separately.

When replication happens depends on where the DCs are. Within one **site**, a group of well-connected DCs, a change triggers a notification within about 15 seconds and the partners pull it almost at once. Between sites, replication follows a **site link**, a configured connection with a cost, an interval and a schedule. The default interval is 180 minutes, so a delay of up to three hours between HQ and the branch can be normal and not a fault.

### Getting the overview with replsummary

`repadmin /replsummary` is the first command to run. It prints one screen: for each DC, the largest time since a successful inbound or outbound replication (the "largest delta"), the number of failures out of the total number of connections, and the error behind the failures. Think of it as a dashboard. Healthy output shows deltas of minutes or hours (hours only across sites) and zero failures. A delta of days, or any failure count above zero, tells you to look closer.

### Finding the failing connection with showrepl

`repadmin /showrepl` lists, for the DC you run it on, each inbound neighbour: the source DC, the partition, the time of the last successful replication and the time of the last attempt. For a failing connection it adds the result, with a numeric error code and its description. Run it on the destination, the DC that is not receiving changes. On BR-DC01, a failing line names HQ-DC01 as the source, and the code points to the cause (the codes are the subject of lesson 3). Write the code down exactly.

Other subcommands answer narrower questions. `repadmin /queue` shows how many replication requests are waiting on a DC, which tells you whether it is busy or stuck. `repadmin /showobjmeta` followed by an object's distinguished name shows the version and origin of each attribute of that object, which proves whether one specific change has arrived and where it started.

### Forcing replication, carefully

You can ask for replication immediately instead of waiting. `repadmin /syncall /AdeP` asks a DC to synchronise with all its partners: `A` for all partitions, `d` to show names instead of identifiers, `e` to include partners in other sites and `P` to push changes out. To force one inbound sync, use `repadmin /replicate <destination DC> <source DC> <partition>`.

Forcing replication is a test, not a fix. If a connection is failing because of DNS or a firewall, forcing it fails the same way each time. Use it to check that your fix worked, not instead of reading the error.

### An old danger: the tombstone lifetime

When an object is deleted, AD keeps a marker for it, called a **tombstone**, for a period so that every DC learns about the deletion. That period is the **tombstone lifetime**. For forests created on any currently supported version of Windows Server it is 180 days, but a forest that began on an old version may still use 60, because upgrading does not change the value. You can read it from the `tombstoneLifetime` attribute of the `CN=Directory Service,CN=Windows NT,CN=Services` object in the Configuration partition. A DC that has been disconnected longer than this cannot safely rejoin. It would still hold the objects that other DCs have already forgotten were deleted, and replication would bring them back to life as **lingering objects**. Windows blocks replication from such a DC for exactly this reason. The block shows up as error 8614 in `repadmin` and `dcdiag` output and as event 2042 in the Directory Service log. The usual remedy is to rebuild the DC, or to remove the lingering objects first and then resume replication.

### In practice

For the ticket, start wide on HQ-DC01 and narrow down to the branch:

```cmd
repadmin /replsummary
repadmin /showrepl BR-DC01
repadmin /syncall /AdeP
```

- In `/replsummary`, read the fails column and the largest delta. A delta of days is a problem; minutes within a site is not.
- In `/showrepl`, a failure line gives the source DC, the last attempt time and a code such as 8524 or 1722.
- Test end to end: create a test user on HQ-DC01, force replication, then look for that user on BR-DC01 with `Get-ADUser testuser -Server BR-DC01`.
- PowerShell has equivalents: `Get-ADReplicationFailure` and `Get-ADReplicationPartnerMetadata` return similar information as objects you can filter.

### Common mistakes

- Forcing replication over and over without reading the error.
- Forgetting that inter-site replication is scheduled, then trying to fix a delay that is normal.
- Running `repadmin` only against one DC, when failures are often one-sided.
- Ignoring the Configuration and Schema partitions because users only see the domain partition.

### Key ideas

- Each DC pulls changes from its partners, partition by partition, and tracks what it has received.
- Within a site replication is quick; between sites it follows the site link interval (180 minutes by default).
- `/replsummary` gives the overview, `/showrepl` shows the failing connection and its error code, and `/syncall` forces a test.
- A DC offline longer than the tombstone lifetime must be rebuilt, not reconnected.

### Key terms

- **Replication**: copying directory changes between domain controllers.
- **Naming context (partition)**: a section of the directory replicated as a unit, such as Schema, Configuration or Domain.
- **Site link**: a configured connection between AD sites with a cost, interval and schedule.
- **Tombstone lifetime**: how long deleted-object records are kept; a DC offline for longer must be rebuilt.

## Lesson 3: Replication failures

`repadmin /showrepl` on BR-DC01 shows that the connection from HQ-DC01 is failing, with an error code. This lesson is about what to do with that code. A few causes account for most replication failures, and nearly all of them trace back to DNS, the network path or the clock. By the end you should be able to translate the common error codes into a likely cause, run a short set of checks in a sensible order and confirm that a fix worked.

### Why DNS comes first

Domain controllers do not keep a list of each other's addresses. They find each other through DNS. When a domain controller is created, it registers records in DNS: **SRV records**, which tell a client where a service is offered (for example, which servers answer sign-in requests for a site), and a **CNAME record** under the `_msdcs` zone named after the DC's globally unique identifier (its GUID). Replication uses that GUID-based name. If HQ-DC01's name works with `ping` but its GUID record is missing, replication from it fails even though the server is up and reachable.

For this reason the first rule of AD troubleshooting is to check DNS. Each DC must use a DNS server that holds the AD zones, usually another DC, and must not use an outside DNS server such as a public resolver. A public DNS server knows nothing about `contoso.local`, so the lookups return nothing, and replication breaks.

### What the common errors usually mean

The numeric code in the `repadmin` output is the best clue, because it is the error that Windows itself reported when the attempt failed, and so it narrows the search more than the symptom does. A user saying that the branch does not see new accounts could mean ten different things; code 1722 on the connection from HQ-DC01 means the first thing to prove is whether HQ-DC01 can be reached at all. These are the codes you will meet most often:

- **1722, "The RPC server is unavailable".** The source DC could not be reached. Replication uses RPC (remote procedure call), which starts on TCP port 135 and then moves to a dynamic high port. Suspect a DNS name that resolves to the wrong address, a DC that is off, or a firewall that blocks port 135 or the dynamic range between the two sites.
- **8524, "The DSA operation is unable to proceed because of a DNS lookup failure".** The GUID-based CNAME of the source DC cannot be resolved. Check DNS on the destination DC, and run `dcdiag /test:dns`.
- **5, "Access is denied", and 8453, "Replication access was denied".** The DCs cannot authenticate to each other or the account lacks replication permission. Check the clocks first, then the secure channel (lesson 4), then the permissions on the partition.
- **8614, "Active Directory cannot replicate with this server because the time since the last replication with this server has exceeded the tombstone lifetime".** The DC has been out of contact for longer than the tombstone lifetime, or its clock jumped by that much. Check the clocks first. Do not force replication through; the DC must be cleaned of lingering objects or rebuilt.
- **8606, "Insufficient attributes were given to create an object", and 8240, "There is no such object on the server".** These are signs of lingering objects. Do not force replication through; the objects must be removed (for example with `repadmin /removelingeringobjects` or Microsoft's Lingering Object Liquidator tool) or the DC rebuilt.

A list of codes is only a starting point. The same code can have more than one cause: 1722 can come from a wrong DNS address, a stopped server or a closed port, and each has a different fix. Confirm the cause with a test before you change anything, because a change made on a guess can hide the real fault or add a second one. Write the code, your test and its result in your notes as you go.

### Time

AD authenticates with **Kerberos**, a protocol based on encrypted tickets that carry a timestamp. A ticket is rejected if the clock of the sender differs from the clock of the receiver by more than the allowed skew, five minutes by default. A DC whose clock has drifted can therefore be refused by its partners and show "Access is denied". In a domain the time flows downward: the **PDC emulator** (the FSMO role holder at the top of the domain) synchronises with a reliable external source, and every other DC and member computer takes its time from the domain. A restored or paused virtual machine is a classic source of a stale clock.

### Network and site design

Sometimes DNS, time and ports are all fine, and replication still lags. Look at the design. A subnet that is not mapped to its site makes clients and DCs pick the wrong partner. A missing site link leaves a site isolated. A link schedule that is closed for most of the day delays changes by hours. These faults produce delay without error codes, so compare what the design says with what the diagram of your branch offices shows.

SYSVOL can fail separately from the directory. Current domains replicate it with **DFS Replication (DFSR)**, a service that copies folders between servers. If Group Policy applies at headquarters but not at the branch while users and groups are in sync, check the **DFS Replication** event log on both DCs rather than `repadmin`.

### A method that works

When a symptom arrives, work in a fixed order. Starting with the cheap, common causes, and ending with the rare ones, means you usually stop after the first or second check. It also stops you from changing permissions or site links, which are risky to alter, when the real cause was a wrong DNS entry. Stop at the first step that fails, fix it, and run the checks again from the top, because fixing one fault often reveals another behind it:

1. Read the error code in `repadmin /showrepl` on the destination DC.
2. Resolve the source DC by name and by GUID, and ping it.
3. Check that each DC points to a DNS server that hosts the AD zones.
4. Compare clocks.
5. Test the ports.
6. Only then look at permissions and site design.

### In practice

On BR-DC01, with code 1722 against HQ-DC01 (using the example names):

```cmd
nslookup hq-dc01.contoso.local
ping hq-dc01.contoso.local
dcdiag /test:dns /s:HQ-DC01
w32tm /monitor
ipconfig /all
```

```powershell
Test-NetConnection hq-dc01.contoso.local -Port 135
Test-NetConnection hq-dc01.contoso.local -Port 389
Test-NetConnection hq-dc01.contoso.local -Port 445
Test-NetConnection hq-dc01.contoso.local -Port 88
```

`nslookup` asks DNS what address a name has, `ping` tests the path, `w32tm /monitor` compares the clocks of the DCs and `ipconfig /all` shows which DNS servers the DC uses. `Test-NetConnection` with `-Port` tells you whether a TCP port answers: 135 is RPC, 389 is LDAP (directory queries), 445 is file sharing (SYSVOL) and 88 is Kerberos. A `TcpTestSucceeded : False` on port 135 matches code 1722, and a firewall rule at the branch becomes the suspect.

After a fix, run `repadmin /syncall /AdeP`, then `repadmin /replsummary`, and confirm the failure count fell to zero. Record the error code, the cause and the fix. The next engineer to see the same code will save an hour.

### Common mistakes

- Pointing a DC at a public DNS server such as 8.8.8.8 to fix internet access, which breaks AD lookups. Use forwarders on the DNS server instead.
- Running `dcdiag` once and assuming the fix worked without re-checking replication.
- Restarting services at random instead of reading the error code.
- Deleting a DC's metadata or objects to clean up before understanding why replication failed.

### Key ideas

- DCs find each other through DNS records, including a GUID-based CNAME, so DNS faults cause many replication failures.
- 1722 points to reachability, 8524 to DNS, 5 and 8453 to access, time or secure channel, 8614 to a DC offline longer than the tombstone lifetime, and 8606 to lingering objects.
- Kerberos tolerates five minutes of clock difference by default, and time flows down from the PDC emulator.
- Check in order: error code, DNS, connectivity, time, ports, then permissions and design. Confirm the fix with `repadmin /replsummary`.

### Key terms

- **SRV record**: a DNS record that points clients to a service, such as the domain controller for a site.
- **RPC**: the remote procedure call mechanism that replication uses, starting on port 135.
- **Lingering object**: an object deleted elsewhere that remains on a DC that missed the deletion.
- **DFSR**: DFS Replication, the service that replicates SYSVOL and DFS folders.

## Lesson 4: Authentication failures

A branch user, Dana, cannot sign in to her PC this morning, while her colleague next to her can. Replication might be healthy and the DCs might pass every test. Sign-in is a separate chain, and the fault can sit in any link. By the end of this lesson you should be able to describe the chain from a computer asking for a sign-in to a DC granting access, explain the three most common ways it breaks, and use the right tool to test each link.

### How a domain sign-in works

When Dana types her password, her computer first has to find a domain controller. It asks DNS for the SRV records of the domain and picks a DC in its own site where possible. You can see the DC it found with `nltest /dsgetdc:contoso.local`.

Then it proves who Dana is. The default protocol is **Kerberos**. The computer sends the DC a request, encrypted with a key derived from Dana's password; if the DC can read it, the DC hands back a **ticket-granting ticket**, a proof of identity for the next hours. When Dana opens a file share, her computer shows that ticket to the DC and receives a **service ticket** for that particular server. The server never sees her password. Each ticket carries a timestamp, so the clocks matter.

Kerberos needs a name, the **Service Principal Name (SPN)**, to know which service the ticket is for. If a client reaches a server by IP address, or the SPN is missing, Kerberos cannot be used, and Windows falls back to **NTLM**, an older challenge-response protocol. NTLM works in more situations but is weaker, and a failure of the Kerberos link often hides behind it.

### Link one: the clock

Kerberos accepts a ticket only if the timestamps of both sides agree within the allowed skew, five minutes by default. A computer whose clock is wrong, for example a virtual machine restored from a snapshot, fails to authenticate even with the right password. The log shows Kerberos errors mentioning clock skew (event ID 4 in the System log of the client and "KRB_AP_ERR_SKEW" in the detail). The fix is to correct the time at its source, not to widen the tolerance.

### Link two: the secure channel

Every domain computer has a **computer account** in AD with its own password, which the computer and the domain change automatically about every 30 days. This relationship is the **secure channel**. If the computer's stored password and the domain's copy fall out of step, for example after a restore from an old backup, the computer can no longer prove who it is. The visible result is "The trust relationship between this workstation and the primary domain failed", and domain users cannot sign in to that machine, although a local account still can. Only that one computer is affected.

### Link three: the account

Many sign-in failures are about the user and not the system. The account might be **locked out**, a block that applies after too many wrong passwords (the limit is set by policy), **disabled**, **expired**, or have an **expired password**. A logon-hours rule may forbid signing in at this hour, or the user may not be allowed to log on to this particular computer. The messages differ: "Your account has been locked out", "Your account has been disabled" and "Your password has expired" each point to one answer, so read the message before resetting anything.

### Reading the evidence

The DCs record every attempt. In the **Security** log, event **4625** is a failed sign-in and carries a status code that says why (for example, unknown user name versus bad password); **4740** records that an account was locked out and names the computer that caused it; **4771** is a failed Kerberos pre-authentication, usually a bad password. Because lockouts are recorded on the PDC emulator, that is the DC to check for event 4740. Kerberos problems also appear in the **System** log.

### Choosing where to look

Before running any tool, ask who is affected, because the pattern shortens the search more than any command can. A fault in one user's account follows the user from computer to computer, while a fault in a computer's secure channel stays with the computer whoever signs in. A fault in a server shows only to people using that server, and a fault in the domain controllers or DNS shows to everyone. Compare the cases in this table:

| Who fails | Where to look |
| --- | --- |
| One computer, every user | The computer: its clock, its DNS setting, its secure channel |
| One user, every computer | The account: locked, disabled, expired, restricted |
| Everyone, against one server | That server: its SPN, its clock, its own secure channel |
| Everyone, everywhere | The DCs: DNS, replication, the services from lesson 1 |

For Dana, her colleague signs in on his own PC without trouble, but the real question is whether Dana can sign in on his. If she can, her account is fine, so her own computer is the suspect: look at its clock, its DNS setting and its secure channel. If she cannot sign in anywhere, look at her account.

### In practice

On Dana's PC, test the links in order:

```cmd
nltest /dsgetdc:contoso.local
nltest /sc_verify:contoso.local
klist
setspn -L fileserver01
```

`nltest /dsgetdc` shows which DC the computer found, `nltest /sc_verify` tests the secure channel to the domain, `klist` lists the Kerberos tickets the computer holds and `setspn -L` lists the SPNs registered for a server's account. Then, in PowerShell:

```powershell
Test-ComputerSecureChannel -Verbose
Test-ComputerSecureChannel -Repair -Credential (Get-Credential)
Search-ADAccount -LockedOut
Get-ADUser dana -Properties LockedOut, PasswordExpired, Enabled
```

`Test-ComputerSecureChannel` returns `True` when the channel is healthy; with `-Repair` and domain credentials it resets the computer's password, which fixes the trust relationship error without rejoining the domain. `Search-ADAccount -LockedOut` lists locked accounts, and `Get-ADUser` with the properties shown tells you whether one account is locked, expired or disabled.

For a lockout that keeps coming back, find the source computer in the 4740 event on the PDC emulator, and look there for a stale saved password, a mapped drive or a service running under the user's account.

### Common mistakes

- Resetting a password before checking whether the account is locked, expired or disabled.
- Rejoining a computer to the domain when `Test-ComputerSecureChannel -Repair` would fix it and keep the computer account.
- Changing Kerberos or NTLM policy to make it work instead of finding the broken link.
- Ignoring the clock on a virtual machine that was restored or paused.

### Key ideas

- A sign-in finds a DC through DNS, then proves identity with Kerberos tickets, falling back to NTLM when Kerberos cannot be used.
- The common breaks are the clock, the computer's secure channel and the user account.
- The pattern of who fails (one computer, one user, one server, everyone) points to the link.
- Security events 4625, 4740 and 4771 and the tools `nltest`, `klist` and `Test-ComputerSecureChannel` test each link.

### Key terms

- **Kerberos**: the default domain authentication protocol, based on tickets and time.
- **NTLM**: an older challenge-response protocol used as a fallback.
- **Secure channel**: the trusted link between a domain member and a domain controller.
- **SPN**: a Service Principal Name that identifies a service for Kerberos.
- **Account lockout**: a block applied after too many bad password attempts.

## Lesson 5: Recover a domain controller

Suppose the branch DC, BR-DC01, has a failed disk and cannot be repaired. Or someone has deleted a whole organisational unit (OU) by mistake. Both are recoveries, but they call for different tools, and choosing the wrong one can turn a bad day into a forest-wide problem. By the end of this lesson you should be able to decide between rebuilding and restoring, explain what moving or seizing a FSMO role means, clean up after a lost DC and recover an accidentally deleted object.

### First question: is it the only DC?

If other healthy DCs exist, the usual and safest answer is not to restore the failed one but to remove it and build a new one. A new DC is a clean copy. It replicates a fresh version of the directory from the healthy DCs, so it carries none of the damage that the old one had. Restoring from a backup instead brings back old data and old problems, and it risks the replication faults described below. A restore is for the case where no healthy DC remains, or where an object must be brought back.

The rebuild goes in four steps: remove the lost DC from the directory, install Windows on a new server, promote it as an additional DC in the existing domain, and check that replication works. Before you promote it, verify the clock, the DNS setting and the site.

### FSMO roles: transfer or seize

If the lost DC held a FSMO role, check which ones it had with `netdom query fsmo`. A healthy DC can **transfer** a role to another DC while both are running. This is the normal, safe way, and in PowerShell it is `Move-ADDirectoryServerOperationMasterRole -Identity DC02 -OperationMasterRole PDCEmulator`.

When the holder is gone for good and cannot be contacted, you must **seize** the role, which means taking it by force. In PowerShell the same command with `-Force` seizes it, and `ntdsutil` can do the same. A seized role must never return: if the old holder starts again with its old copy of the directory, two DCs believe they hold the role, which can corrupt the directory. If a seized server is ever recovered, wipe it before reconnecting it.

### Metadata cleanup

When a DC is lost without being demoted, its objects stay in the directory: its computer account, its entry in Sites and Services, its DNS records. Replication keeps trying to reach it and logs errors. Removing these leftovers is **metadata cleanup**. On current versions, delete the DC's computer account in **Active Directory Users and Computers**: choose Delete, and when asked, confirm that the domain controller is permanently offline. The console removes the metadata, including its entries in Sites and Services. Then check DNS for leftover records, and run `dcdiag` to see whether errors remain.

### Restoring from a backup

A **system state** backup holds the directory database, SYSVOL and the registry of a DC. To restore one, restart the DC into **Directory Services Restore Mode (DSRM)**, a special startup mode in which the directory service is offline and you sign in with the DSRM password. You met DSRM in module 86.

There are two kinds of restore. A **non-authoritative restore** brings the DC back to the state in the backup and lets normal replication bring it up to date. It is the default, and what you want after a hardware failure. An **authoritative restore**, done with `ntdsutil` after the non-authoritative one, marks chosen objects as the newest version so they replicate out and replace what the other DCs have. It undoes deletions that have already spread, such as an OU deleted by mistake, which is why it needs care.

Two rules protect you. Never restore a backup that is older than the tombstone lifetime (180 days by default in new forests), because the restored DC would hold objects other DCs have long since deleted. And never roll a DC back with a virtual machine snapshot unless the hypervisor supports **VM-GenerationID** (a value that tells the DC it was rolled back) and the DC is a supported version: an unsupported rollback causes **USN rollback**, where the DC reuses sequence numbers that its partners have already seen, and its changes silently stop replicating.

### Accidental deletions: the Recycle Bin first

For a single deleted user or OU, a restore is usually too much. The **Active Directory Recycle Bin**, if it was enabled earlier, keeps deleted objects with their attributes for a retention period. From PowerShell, find the object with `Get-ADObject -Filter 'isDeleted -eq $true' -IncludeDeletedObjects` and bring it back with `Restore-ADObject`. It is quick, and it needs no downtime. Enabling it is a one-way change, so do it as planned work, before it is needed.

If every DC in the forest is lost, a **forest recovery** is required. It is a larger procedure, with its own preparation, and is outside this module.

### In practice

For BR-DC01, the failed branch DC, from a healthy DC:

```powershell
netdom query fsmo
Get-ADDomainController -Filter * | Select-Object Name, Site, IsGlobalCatalog
Move-ADDirectoryServerOperationMasterRole -Identity HQ-DC02 -OperationMasterRole PDCEmulator
```

The first lists the role holders, the second lists every DC with its site and whether it is a global catalog (a DC that holds a searchable summary of the whole forest, needed for sign-in), and the third moves a role to a surviving DC. If BR-DC01 held the role and cannot be reached, the same command with `-Force` seizes it.

- Record the DSRM password for every DC and test it before you need it.
- Take system state backups of at least two DCs per domain, and test a restore in an isolated lab.
- After recovery, run `dcdiag` and `repadmin /replsummary` on every DC, then confirm users can sign in and Group Policy applies.
- For the new DC, check its clock, its DNS servers and its site before clients use it.

### Common mistakes

- Restoring a failed DC from an old backup when two healthy DCs exist and a rebuild would be cleaner.
- Seizing a FSMO role while the old holder is still reachable, then leaving both online.
- Using a VM snapshot as a backup for a domain controller.
- Skipping metadata cleanup and DNS cleanup, which causes confusing errors later.

### Key ideas

- With healthy DCs remaining, remove the failed DC and build a new one rather than restoring.
- Transfer FSMO roles while both DCs run; seize them only when the holder is gone for good, and never bring it back.
- A system state restore runs in DSRM; non-authoritative brings the DC back, authoritative forces chosen objects to win.
- The Recycle Bin recovers single deleted objects; backups older than the tombstone lifetime and snapshots must not be used.

### Key terms

- **DSRM**: Directory Services Restore Mode, a special startup mode for offline directory work.
- **Authoritative restore**: a restore that forces chosen objects to replicate out as the correct version.
- **Seize**: take a FSMO role by force when its holder cannot be contacted.
- **Metadata cleanup**: removing the leftover directory records of a lost domain controller.
- **USN rollback**: a replication-breaking condition caused by an unsupported restore of a DC.
