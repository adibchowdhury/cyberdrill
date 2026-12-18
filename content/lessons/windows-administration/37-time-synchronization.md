# Module 37: Time Synchronization

Every computer keeps its own clock, and clocks drift. In a Windows domain that matters more than it sounds: sign-in uses **Kerberos**, and Kerberos refuses to work when two computers disagree about the time by more than a few minutes. This module covers why time matters, the **Windows Time service**, how to point a server at an NTP source, the **domain time hierarchy**, and how to find and fix drift when users cannot sign in.

## Lesson 1: Why time matters for Kerberos

A user who types the right password can still be refused because their computer's clock is wrong. To see why, you need to know what Kerberos puts inside its tickets.

In the diagram, a laptop's ticket request is accepted while its clock agrees with the domain controller's. Once the laptop clock drifts seven minutes ahead, the same request is refused.

{{visual:kerberos-clock-skew}}

### Key ideas
- **Kerberos** is the sign-in protocol of an Active Directory domain. A domain controller (DC) acts as the key distribution centre and gives the user a **ticket-granting ticket (TGT)**, then service tickets for each server the user reaches.
- Every ticket request carries an **authenticator**: a timestamp from the sender's clock. The receiver compares it with its own clock. This stops an attacker from recording a request and replaying it later.
- If the two clocks differ by more than the allowed **clock skew**, the request is rejected. The default maximum is **5 minutes**, set by the policy **Maximum tolerance for computer clock synchronization** in the domain's Kerberos policy.
- Kerberos compares times in UTC, so the **time zone** does not matter. What matters is that each computer has the correct UTC time underneath. A computer with the right local time shown but the wrong time zone selected has a wrong UTC time.
- Tickets also have lifetimes. By default a TGT lasts 10 hours and can be renewed for up to 7 days. A clock that jumps forward can make valid tickets look expired.
- Typical symptoms of drift: a domain user cannot sign in to one computer while others work, a file share asks for a password again, or a computer fails to join the domain. The error text mentions the time, for example "There is a time and/or date difference between the client and server". In logs the Kerberos error is `KRB_AP_ERR_SKEW`, "Clock skew too great".
- Time also matters outside sign-in: event logs from different servers only line up if their clocks agree, certificates have start and end dates, and Active Directory replication uses timestamps to decide which change is newer.

### In practice
- Read the local time in UTC and the time zone:

```powershell
(Get-Date).ToUniversalTime()
Get-TimeZone
```

- Compare your clock with a domain controller's. The `/dataonly` switch prints just the offset, in seconds:

```cmd
w32tm /stripchart /computer:HQ-DC01 /samples:3 /dataonly
```

An offset such as `+00:09:30` (9 minutes 30 seconds) is already over the 5-minute limit.

- To see the Kerberos tolerance, open the **Default Domain Policy** in Group Policy Management and go to Computer Configuration, Policies, Windows Settings, Security Settings, Account Policies, Kerberos Policy.
- When a user reports "can't sign in", add the clock to your first checks, next to the password and the network.

### Common mistakes
- Fixing the symptom by raising the allowed skew. This weakens protection against replay. Fix the clocks instead.
- Changing the time zone to "fix" a wrong clock. Set the right zone and let the time service correct the time.
- Setting the time by hand on a domain computer. The time service will overwrite it, and a hand-set clock drifts again.
- Assuming a user is locked out or has a bad password before checking the clock.

### Key terms
- **Kerberos**: the ticket-based sign-in protocol used by Active Directory.
- **Clock skew**: the difference between two computers' clocks.
- **TGT**: ticket-granting ticket, the first ticket a user gets after signing in.
- **Authenticator**: the timestamped proof sent with a Kerberos request.
- **UTC**: Coordinated Universal Time, the zone-free time Kerberos compares.

## Lesson 2: The Windows Time service

Windows keeps its clock right with one service. Knowing what it is, where it gets time from and how to ask it for its state is the foundation for every fix later in the module.

### Key ideas
- The **Windows Time service** is named `w32time` (display name **Windows Time**). It runs on every Windows computer. It reads time from a **time source**, adjusts the local clock, and on some computers also serves time to others.
- It uses **NTP**, the **Network Time Protocol**, on **UDP port 123**. Windows' implementation is described as a simple NTP client (SNTP) in domains, not a full NTP daemon. It is accurate enough for Kerberos, not for work that needs millisecond precision.
- NTP describes how far a clock is from a reference clock as a **stratum**. Stratum 1 is a server attached directly to a reference clock such as GPS or an atomic clock. Each step away adds one: a server that syncs from a stratum 1 server is stratum 2, and so on. Stratum 0 is the reference clock itself, and a stratum value of 0 in `w32tm` output usually means the computer has not synchronized.
- The service has a **sync type**, set in the registry value `Type` under `HKLM\SYSTEM\CurrentControlSet\Services\W32Time\Parameters`:
  - `NT5DS` uses the domain hierarchy (lesson 4). This is the default for domain members.
  - `NTP` uses the servers you list in `NtpServer`. This is how you point a computer at an external source.
  - `AllSync` uses both.
  - `NoSync` turns synchronization off.
- A computer that is **not** joined to a domain defaults to `NTP` with `time.windows.com` as its source.
- The main command-line tool is `w32tm`. The most used switches are `/query /status`, `/query /source`, `/query /configuration`, `/query /peers`, `/resync`, `/config` and `/stripchart`.
- The service can only correct a clock gradually when the error is small. A large error is stepped. Either way, the service needs to be running and able to reach its source.

### In practice
- Check the service:

```powershell
Get-Service w32time
```

If it is stopped, start it with `Start-Service w32time`.

- Ask the time service what it is doing:

```cmd
w32tm /query /status
```

The lines to read are **Source** (where time comes from), **Stratum**, **Last Successful Sync Time** and **Poll Interval**. A source of `Local CMOS Clock` or `Free-running System Clock` means it is not synchronizing with anything.

- Show just the source, and the peers it knows:

```cmd
w32tm /query /source
w32tm /query /peers
```

- Show the full configuration, including `Type` and `NtpServer`:

```cmd
w32tm /query /configuration
```

- Ask for an immediate sync:

```cmd
w32tm /resync
```

- Look for time problems in the System log. Provider name is `Microsoft-Windows-Time-Service`:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Time-Service' } -MaxEvents 20 |
    Format-Table TimeCreated, Id, Message -AutoSize -Wrap
```

### Common mistakes
- Looking only at the clock in the taskbar, which shows local time and hides the source and the offset.
- Treating a running service as proof that time is synchronized. Check **Source** and **Last Successful Sync Time**.
- Disabling the Windows Time service to stop it "changing the clock". On a domain computer this breaks sign-in later.
- Blocking UDP 123 on a firewall, then wondering why a server cannot sync.

### Key terms
- **w32time**: the Windows Time service.
- **NTP**: Network Time Protocol, UDP port 123.
- **Stratum**: the number of steps between a time server and a reference clock.
- **Time source**: the server or clock a computer takes its time from.
- **`w32tm`**: the command-line tool for configuring and checking the time service.

## Lesson 3: Configure NTP

Inside a domain, one computer should get its time from outside the company, and everything else should follow it. This lesson shows how to give that computer an external NTP source.

### Key ideas
- Pick the NTP servers first. Public pools such as `pool.ntp.org` (with `0.pool.ntp.org` to `3.pool.ntp.org`) and `time.windows.com` are common. Companies with strict rules may use their router, a GPS time appliance, or a source their ISP provides.
- Use more than one source, so one failing server does not stop synchronization.
- Each entry in `NtpServer` can have **flags** after a comma. `0x8` means "use client mode with the normal poll interval", and is the usual choice for a pool. `0x1` uses a special poll interval instead. When you pass a list to `w32tm /config /manualpeerlist`, separate the servers with spaces and quote the list.
- `/syncfromflags:manual` tells the service to use the manual list. `/reliable:yes` marks the computer as a **reliable time source** that other domain computers can trust. Only the one computer at the top of the domain (lesson 4) gets that flag.
- `/update` tells the running service to reread the settings.
- The computer must be able to send UDP 123 out to its sources. If it also acts as a time server for the network, UDP 123 must be allowed in.
- Group Policy can set the same options. Under Computer Configuration, Policies, Administrative Templates, System, Windows Time Service, Time Providers you will find **Configure Windows NTP Client**, **Enable Windows NTP Client** and **Enable Windows NTP Server**. Use a policy filtered to the one computer that holds the external role (a WMI filter on the PDC emulator is the usual method) and do not apply it to every domain controller.

### In practice
- On the computer that will sync from outside (in an elevated PowerShell or cmd window), set the sources and mark it reliable:

```cmd
w32tm /config /manualpeerlist:"0.pool.ntp.org,0x8 1.pool.ntp.org,0x8" /syncfromflags:manual /reliable:yes /update
```

- Restart the service and force a new look for the sources:

```powershell
Restart-Service w32time
w32tm /resync /rediscover
```

- Check the result. **Source** should now show a pool name and **Stratum** should be a small number such as 2 or 3:

```cmd
w32tm /query /status
w32tm /query /configuration
```

- Test that the source answers, without changing anything:

```cmd
w32tm /stripchart /computer:0.pool.ntp.org /samples:3 /dataonly
```

If it times out, look at DNS resolution of the name and at the firewall for UDP 123.

- Look in the System log for the time service's messages if the sync does not happen. A failure to resolve or reach a peer is logged by `Microsoft-Windows-Time-Service`.

### Common mistakes
- Typing the server list without quotes, so only the first server is used.
- Running `w32tm /config` on the wrong computer, for example on a member server instead of the PDC emulator.
- Pointing every domain controller at the internet. This produces several sources that disagree with each other.
- Forgetting `/update` or the service restart, so the new settings are saved but not used.
- Allowing UDP 123 on the computer but not on the network firewall.

### Key terms
- **NtpServer**: the registry value that holds the list of NTP servers.
- **Manual peer list**: the NTP servers you set with `/manualpeerlist`.
- **Reliable time source**: a computer marked with `/reliable:yes` as a trusted source for the domain.
- **Poll interval**: how often the service asks its source for the time.
- **Pool**: a group of public NTP servers that share one DNS name, such as `pool.ntp.org`.

## Lesson 4: The domain time hierarchy

If every computer asked the internet for the time, their clocks would still differ a little, and the traffic would be wasteful. Active Directory uses a hierarchy instead, so computers agree with each other first and with the outside world second.

### Key ideas
- In a domain, the default sync type `NT5DS` makes each computer take its time from a computer above it, in this order:
  1. A **domain member** (workstation or member server) syncs from a domain controller in its domain, normally the one that signed it in.
  2. A **domain controller** syncs from the **PDC emulator** of its domain, or from a DC the hierarchy picks as a reliable time source.
  3. The **PDC emulator** of a child domain syncs from a DC in its parent domain.
  4. The PDC emulator of the **forest root domain** is the top of the hierarchy. It is the one computer that should be set to use an external NTP source.
- A domain with one domain (like `harborline.local`) is simple: the DC holding the **PDC emulator** role gets its time from outside, every other DC gets it from the PDC emulator, and every member gets it from a DC.
- The PDC emulator is one of the five **FSMO roles** from the Active Directory modules. If the role is moved to another DC, the external NTP settings must move too, or the old holder keeps its settings and the new one has none.
- Computers can be deliberately configured against the hierarchy, for example a member server set to `NTP` pointing at the internet. Such a computer is a common cause of one machine being out of step.
- **Virtual machines** can receive time from their host through the hypervisor's integration services as well as from the domain. If both are active, the two sources can fight. On a virtual DC, check which source it is using, and prefer the domain hierarchy and the PDC emulator's NTP source.
- A DC that cannot find a reliable source from the hierarchy may keep using its own clock, and the time slowly drifts. The `w32tm` source then shows `Local CMOS Clock`.

### In practice
- Find which DC holds the PDC emulator role (needs the Active Directory PowerShell module):

```powershell
Get-ADDomain | Select-Object DNSRoot, PDCEmulator
Get-ADForest | Select-Object RootDomain
```

`netdom query fsmo` lists all five roles.

- Find the DC a computer would use as its time server:

```powershell
Get-ADDomainController -Discover -Service TimeService
```

- Check where a member or a DC currently gets its time:

```cmd
w32tm /query /source
```

On a healthy domain member this is a domain controller name, such as `HQ-DC02.harborline.local`. On the PDC emulator it is the external server you set in lesson 3.

- Put a computer back into the hierarchy, if someone had set it to a manual source:

```cmd
w32tm /config /syncfromflags:domhier /update
Restart-Service w32time
w32tm /resync /rediscover
```

(`domhier` stands for "domain hierarchy" and sets the type to `NT5DS`.)

- Check every DC at once and compare their offsets from one computer:

```cmd
w32tm /monitor /domain:harborline.local
```

### Common mistakes
- Pointing several DCs, or all of them, at external servers.
- Configuring the wrong DC after the PDC emulator role was moved.
- Leaving a VM syncing from the host while it also uses the domain hierarchy.
- Setting a member server to use `NTP` as its type and forgetting about it.
- Changing the time on a DC by hand to "fix" a user's sign-in. The next sync can create a bigger gap.

### Key terms
- **Domain time hierarchy**: the chain of members, DCs and PDC emulators that pass time down from the forest root.
- **NT5DS**: the sync type that follows the domain hierarchy.
- **PDC emulator**: the DC with the FSMO role that is the time source for its domain.
- **Forest root domain**: the first domain created in a forest, whose PDC emulator sits at the top of the hierarchy.
- **`domhier`**: the `/syncfromflags` value that selects the domain hierarchy.

## Lesson 5: Troubleshoot time drift

Time problems arrive as sign-in problems. A short, repeatable routine finds the computers that are off and the reason, then confirms the fix. This lesson ties the module together.

### Key ideas
- Work from the top down. The PDC emulator must be right first, then the other DCs, then members. Fixing a member while the DC above it is wrong does not last.
- Questions to answer, in order:
  1. Which computers are off, and by how much?
  2. What is each one using as its time source?
  3. Is the source reachable, and is the time service running?
  4. Is anything overriding the hierarchy: a wrong sync type, a Group Policy, a VM integration service, or a hand-set clock?
- The most frequent causes: the service is stopped or disabled, a firewall blocks UDP 123, the PDC emulator has no working external source, a computer was set to `NTP` or `NoSync`, a dead CMOS battery (the computer starts with a wrong date), a wrong time zone, and a VM host with a wrong clock.
- Fix the source, not just the symptom. A manual `Set-Date` helps for a moment and the problem returns.
- After the fix, check that the offset is well under the 5-minute limit on every computer, and have an affected user sign in.
- Keep an eye on it afterwards: add the offset check to your regular health checks, and read the Time-Service events in the System log. A message that the service has not synchronized for a long time is an early warning. (The exact event IDs vary between Windows versions, so read the message, not just the number.)

### In practice
- **Step 1: measure.** From any computer, see every DC's offset, and then a suspect member's:

```cmd
w32tm /monitor /domain:harborline.local
w32tm /stripchart /computer:HQ-DC01 /samples:5 /dataonly
```

- **Step 2: ask the suspect what it uses.** On the affected computer:

```cmd
w32tm /query /status
w32tm /query /configuration
sc query w32time
```

Read `Source`, `Type` and whether the service is running.

- **Step 3: fix from the top.**
  - On the PDC emulator, set the external source (lesson 3) and check `Source` and `Stratum`.
  - On other DCs and on members, set them to follow the hierarchy (lesson 4).
  - If a computer's time service is damaged, rebuild its registration:

```cmd
net stop w32time
w32tm /unregister
w32tm /register
net start w32time
w32tm /resync /rediscover
```

- **Step 4: recover a computer that is already far off.** If the clock is hours or days wrong, `w32tm /resync` may refuse the large change. Set the clock close first, in an elevated PowerShell window, then resync:

```powershell
Set-Date -Date "2026-12-16 09:15"
w32tm /resync /rediscover
```

Check the time zone first with `Get-TimeZone`, because `Set-Date` takes local time.

- **Step 5: verify.** Compare offsets again with `w32tm /monitor`, check every `/query /status`, and ask the affected users to sign in. Sign-in works again when the offset is within 5 minutes and the computer has a fresh ticket. If a computer still has a bad ticket, sign out and in, or run `klist purge` (from the user's session) to drop cached tickets.
- Write down in the ticket what you found: the source, the offset before and after, and the reason it drifted.

### Common mistakes
- Fixing members first, and finding they drift again an hour later.
- Raising the Kerberos tolerance instead of repairing time.
- Changing several settings at once, so you cannot tell what fixed it.
- Closing the ticket before a real user signs in.
- Not recording the cause, so the same drift returns after a restore or after the PDC emulator role moves.

### Key terms
- **Time drift**: a clock slowly moving away from the correct time.
- **Offset**: the difference between a computer's clock and its source, as shown by `w32tm /stripchart`.
- **`klist purge`**: the command that clears the cached Kerberos tickets in the current session.
