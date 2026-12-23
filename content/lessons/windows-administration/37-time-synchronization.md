# Module 37: Time Synchronization

Every computer keeps its own clock, and clocks drift. In a Windows domain that matters more than it sounds: sign-in uses **Kerberos**, and Kerberos refuses to work when two computers disagree about the time by more than a few minutes. This module covers why time matters, the **Windows Time service**, how to point a server at an NTP source, the **domain time hierarchy**, and how to find and fix drift when users cannot sign in.

## Lesson 1: Why time matters for Kerberos

A user types the correct password and still sees an error that says their account cannot be used to sign in. Nothing is wrong with the account, the password or the network. The laptop's clock is seven minutes fast. Time looks like a small thing until you know what the sign-in system does with it. In this lesson you will learn how Kerberos uses timestamps, why a small gap between two clocks is enough to break it, and what drift looks like when it reaches your help desk. The example is a laptop, `LT-0142`, signing in to the Harborline domain whose domain controller is `HQ-DC01`.

### How Kerberos signs a user in

**Kerberos** is the sign-in protocol of an Active Directory domain. Its main idea is that you prove who you are once with your password, and afterwards you carry tickets instead of sending the password again. The domain controller (DC) plays the part of the **key distribution centre**, the service that hands out tickets.

When the user signs in at `LT-0142`, the laptop contacts `HQ-DC01` and proves it knows the user's password, without sending the password itself. The DC replies with a **ticket-granting ticket** (TGT), a signed ticket that says who the user is and is good for a limited time. Later, when the user opens a file share on `HQ-FS01`, the laptop shows the TGT to the DC and asks for a **service ticket** for that server. It then presents the service ticket to `HQ-FS01`, which accepts it without bothering the user or the DC again.

### Why timestamps are in every request

Anything that travels over a network can be recorded by someone else, and a ticket request that was recorded could be sent again later by an attacker. That is called a **replay attack**. Kerberos defends against it by adding an **authenticator** to each request: a small encrypted message that contains the sender's name and the current time on the sender's clock. The receiver decrypts it and compares that time with its own clock. A recorded request from ten minutes ago carries an old timestamp and is refused.

For the check to work, honest computers must agree on the time closely enough that a real request is never mistaken for a replayed one. Kerberos therefore allows a limited difference, called the **clock skew**. By default the tolerance is **5 minutes**, set by the policy **Maximum tolerance for computer clock synchronization**, which Microsoft recommends leaving at 5 minutes. If the two clocks differ by more than that, the receiver rejects the request, and the user gets an error.

Follow the diagram. While the laptop's clock agrees with the domain controller's, its ticket request is accepted. Once the laptop's clock has drifted seven minutes ahead, the same request carries a timestamp outside the allowed window and is refused, although nothing else has changed.

{{visual:kerberos-clock-skew}}

### Time zones do not matter, UTC does

Kerberos compares times in **UTC** (Coordinated Universal Time), the time with no time zone attached. Every computer converts between UTC and local time using its time zone setting, so the zone only changes what is displayed. What matters is that the UTC time underneath is correct. This catches people out. A laptop that shows 9:00 a.m. in the wrong time zone might look right on the screen and still hold a UTC time hours away from the DC. Correcting the zone, not the clock, is then the fix.

### Tickets also have lifetimes

Every ticket has a start time and an end time. By default a TGT lasts 10 hours and can be renewed for up to 7 days. Because the lifetimes are compared with the clock, a clock that jumps forward can make a valid ticket look expired, and a clock that is behind can make a new ticket look as if it is not valid yet.

This is why a laptop that has been asleep, restored from a snapshot or running with a dead clock battery can behave strangely right after it starts: its idea of "now" is wrong, so the tickets it already holds look expired or not yet valid, and it has to ask for new ones. Once the clock is right, signing out and in again gives it fresh tickets.

### What drift looks like to users

Time problems rarely announce themselves as time problems. A domain user cannot sign in to one computer while everyone else is fine. A file share asks for a password again. A computer fails to join the domain. The error text sometimes mentions the time, for example "There is a time and/or date difference between the client and server", and the Kerberos error behind it is `KRB_AP_ERR_SKEW`, "Clock skew too great". Remember to check the clock whenever one machine fails and others do not.

Time matters beyond sign-in. Event logs from different servers only line up if their clocks agree, which is essential when you reconstruct an incident. Certificates have start and end dates. Active Directory replication uses timestamps to decide which of two changes is newer. All of these depend on the same clocks.

### In practice

- Read a computer's time in UTC and its time zone:

```powershell
(Get-Date).ToUniversalTime()
Get-TimeZone
```

- Compare your clock with a domain controller's. `/dataonly` prints plain numbers instead of a chart:

```cmd
w32tm /stripchart /computer:HQ-DC01 /samples:3 /dataonly
```

Each line shows the time and the offset between the two computers. An offset such as `+09:30.0000000s` (9 minutes 30 seconds) is already past the 5-minute limit.

- To see the Kerberos tolerance, open the **Default Domain Policy** in Group Policy Management and go to Computer Configuration, Policies, Windows Settings, Security Settings, Account Policies, Kerberos Policy.
- When a user reports "can't sign in", add the clock to your first checks, next to the password and the network.

### Common mistakes

- Fixing the symptom by raising the allowed clock skew. This weakens protection against replay. Fix the clocks instead.
- Changing the time zone to "fix" a wrong clock. Set the right zone and let the time service correct the time.
- Setting the time by hand on a domain computer. The time service will overwrite it, and a hand-set clock drifts again.
- Assuming a user is locked out or has a bad password before checking the clock.

### Key ideas

- Kerberos gives a user a TGT at sign-in and service tickets for each server they use.
- Each request carries an authenticator with a timestamp, to stop recorded requests from being replayed.
- The default tolerance is 5 minutes of clock skew; beyond it, requests are refused.
- Kerberos compares UTC, so the time zone matters only for display.
- Drift shows up as one-computer sign-in failures, repeated password prompts or failed domain joins.

### Key terms

- **Kerberos**: the ticket-based sign-in protocol used by Active Directory.
- **Clock skew**: the difference between two computers' clocks.
- **TGT**: ticket-granting ticket, the first ticket a user gets after signing in.
- **Authenticator**: the timestamped proof sent with a Kerberos request.
- **Replay attack**: an attack that sends a recorded request again.
- **UTC**: Coordinated Universal Time, the time with no zone that Kerberos compares.

## Lesson 2: The Windows Time service

Something keeps every Windows computer's clock right, and when it stops, nobody notices until sign-ins start failing. That something is the Windows Time service. This lesson explains what it is, how it gets and trusts time, and how to ask a computer where its time comes from. Once you can read a computer's time status, every later fix in this module becomes a matter of changing one setting and checking the result.

### What the service does

The **Windows Time service** has the service name `w32time` and the display name **Windows Time**. It runs on every Windows computer. Its job is to read the time from a **time source**, such as another server, compare it with the local clock, and adjust the local clock to match. On some computers it also serves time to others.

The way it adjusts matters. If the local clock is only slightly wrong, the service changes the clock's speed a little, so that it gradually catches up, with no sudden jump that could confuse running programs. If the clock is far off, it sets the clock directly. The limit between the two is a setting called `MaxAllowedPhaseOffset`, which is 300 seconds on domain members and 1 second on stand-alone computers. This is called **clock discipline**.

### The protocol and its port

Computers ask each other for the time using **NTP**, the **Network Time Protocol**, on **UDP port 123**. A request carries timestamps from the client and the server, and the answer lets the client work out how far its clock is from the server's, allowing for the time the messages spent on the network. Windows time uses UDP 123 for everything, whether it is asking for time or providing it, so a firewall that blocks UDP 123 stops synchronization.

Windows does not implement NTP exactly. Its accuracy depends on the network, the hardware clock and the load on the computer. That is enough for Kerberos, whose tolerance is minutes, and newer versions can be tuned for high-accuracy needs. Do not expect it to meet needs measured in microseconds unless you set it up for them.

In practice this means two things. The more hops between a computer and the reference clock, the more error accumulates, which is why the domain hierarchy keeps the chain short. And a computer that is only occasionally connected, such as a laptop that spends weeks off the network, cannot be held to a tight accuracy, because it has nothing to compare itself with while it is away.

### Stratum

NTP describes how far a clock is from a true reference clock by its **stratum**. The reference clock itself, such as a GPS receiver or an atomic clock, sits at the top. A server that gets its time directly from the reference clock is the next level, and a server that takes its time from that server is one more step away, and so on. The higher the number, the more steps away from the source and the less accurate the time might be. A stratum of 2 or 3 is normal for a computer that syncs from the internet through an ordinary NTP server.

### Where the service looks for time: sync types

The service has a **sync type**, stored in the registry value `Type` under `HKLM\SYSTEM\CurrentControlSet\Services\W32Time\Parameters`.

`NT5DS` makes the computer use the domain hierarchy, taking its time from a domain controller. It is the default for domain members. `NTP` makes the computer use the servers listed in the `NtpServer` value, which is how you point a computer at an outside source. A computer that is not joined to a domain defaults to `NTP` with `time.windows.com` as its source. `AllSync` uses both: the domain hierarchy first and the manual list as a fallback. `NoSync` switches synchronization off.

Every other lesson in the module is about choosing the right type for the right computer. Group Policy can also set these options, and a policy-set value overrides the registry, so a computer's real configuration is what `w32tm /query /configuration` reports, not what you see in the registry.

### Security of time

A computer in a domain asks a domain controller for the time over a signed exchange. The DC signs the reply with a key it shares with the computer, and the computer rejects an unsigned or wrongly signed answer. Time from a manually chosen NTP server on the internet is not signed in this way. That is a reason to let only one computer in the domain, at the top of the hierarchy, fetch time from outside, and let everything else get it from the signed domain chain.

### In practice

- Check that the service is running:

```powershell
Get-Service w32time
```

If it is stopped, start it with `Start-Service w32time`.

- Ask the service what it is doing:

```cmd
w32tm /query /status
```

Read **Source** (where time comes from), **Stratum**, **Last Successful Sync Time** and **Poll Interval**. A source of `Local CMOS Clock` or `Free-running System Clock` means the computer is not synchronizing with anything.

- Show only the source, and the peers the service knows about:

```cmd
w32tm /query /source
w32tm /query /peers
```

- Show the full configuration, including the effective `Type` and `NtpServer`:

```cmd
w32tm /query /configuration
```

- Ask for an immediate sync:

```cmd
w32tm /resync
```

- Read the service's own messages in the System log. The provider is `Microsoft-Windows-Time-Service`:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Time-Service' } -MaxEvents 20 |
    Format-Table TimeCreated, Id, Message -AutoSize -Wrap
```

### Common mistakes

- Looking only at the clock in the taskbar, which shows local time and hides the source and the offset.
- Treating a running service as proof that time is synchronized. Check **Source** and **Last Successful Sync Time**.
- Disabling the Windows Time service to stop it "changing the clock". On a domain computer this breaks sign-in later.
- Blocking UDP 123 on a firewall, then wondering why a server cannot sync.

### Key ideas

- The Windows Time service (`w32time`) reads time from a source and adjusts the local clock gradually, or sets it directly when it is far off.
- NTP uses UDP port 123 in both directions.
- Stratum counts the steps from a reference clock; lower is closer to the source.
- The sync type decides the source: `NT5DS` for the domain, `NTP` for a manual list, `AllSync` for both, `NoSync` for none.
- `w32tm /query /status` and `/configuration` show what a computer is really doing.

### Key terms

- **w32time**: the Windows Time service.
- **NTP**: Network Time Protocol, which uses UDP port 123.
- **Stratum**: the number of steps between a time server and a reference clock.
- **Time source**: the server or clock a computer takes its time from.
- **Clock discipline**: how the service corrects a clock, by adjusting its speed or setting it directly.
- **`w32tm`**: the command-line tool for configuring and checking the time service.

## Lesson 3: Configure NTP

Inside a domain, one computer should get its time from outside the company, and everything else should follow it. Without an outside source, the domain's clocks still agree with each other, which is all Kerberos needs, but they slowly drift away from the real time, and logs, certificates and anything that connects to the outside world will be off. In this lesson you will learn how to choose sources, how to point the computer at the top of the domain at them, and how to check that it worked. The example is `HQ-DC01`, the domain controller that holds the PDC emulator role, which the next lesson explains.

### Choosing the sources

A source can be a public pool such as `pool.ntp.org`, which offers the names `0.pool.ntp.org` to `3.pool.ntp.org` that resolve to different volunteer servers, or `time.windows.com`. Companies with stricter rules use a GPS time appliance on their own network, a source their internet provider gives them, or a network device they trust. The choice is a policy decision, so ask what your organization has approved before pointing a server at the internet.

Use more than one source. Microsoft recommends three or more time servers since Windows Server 2016, because the time algorithms can then spot and outvote a source that is wrong. If you have only two, mark one as a fallback so the service does not try to average two sources that may disagree.

### The manual peer list and its flags

You tell the service which servers to use with the **manual peer list**. In a command, the list is one string, with the servers separated by spaces, inside quotes. Each server can have **flags** after a comma, written as a hexadecimal number. `0x8` means "use client mode", the normal way of asking a server for time, and is the usual choice for a pool. `0x1` means "use a special poll interval", so the computer polls on a fixed schedule instead of the system choosing one. `0x2` means "use as fallback only", which keeps a server in reserve until the others fail. Flags can be combined by adding their values.

The command also needs `/syncfromflags:manual`, which tells the service to take time from the manual list, and `/update`, which tells the running service to reread its settings. The option `/reliable:yes` marks the computer as a **reliable time source**, one that other domain controllers should prefer. It only means something on a domain controller, and it belongs on one computer at the top of the domain, not on every DC.

### Group Policy as another way

The same options can be set with Group Policy under Computer Configuration, Administrative Templates, System, Windows Time Service, Time Providers. The policies are **Configure Windows NTP Client**, **Enable Windows NTP Client** and **Enable Windows NTP Server**. If a policy sets `NtpServer` on a domain member, the service ignores the registry value, so `w32tm /query /configuration` is the place to look to see which one is in force. The point to remember is to apply such a policy to the one computer that holds the external role only. A WMI filter on the PDC emulator is the usual way to restrict it, because applying it to every DC would give you the several competing sources that this design avoids.

### The network side

The computer needs to send UDP 123 out to its sources, so check that the firewall at the edge of your network allows it. If the computer also provides time to the rest of the domain, UDP 123 must be allowed in to it as well. A common cause of a failed first sync is DNS: the name of the pool must resolve, so test that before suspecting NTP.

Pool names are meant to be used as names, not as addresses. A pool name returns different servers over time, so the list you type keeps working while individual volunteer servers come and go. Typing one server's IP address into the list ties your domain to a single machine that you do not control. If your company runs its own time appliance, an IP address or a fixed name for it is fine, because you control it.

Expect the change to take a few minutes. After `/update` and a restart, the service first has to resolve the names, ask each server for samples and decide which one to trust, so the first status check may still show the old source. Run `/resync /rediscover` and check again after a minute or two. If `Source` still shows the local clock after ten minutes, the cause is nearly always DNS or the firewall rather than the command.

### In practice

- On the computer that will sync from outside, in an elevated window, set the sources and mark it reliable:

```cmd
w32tm /config /manualpeerlist:"0.pool.ntp.org,0x8 1.pool.ntp.org,0x8 2.pool.ntp.org,0x8" /syncfromflags:manual /reliable:yes /update
```

The quotes keep the three servers together as one value. Without them only the first server would be used.

- Restart the service, then force a new look for sources:

```powershell
Restart-Service w32time
w32tm /resync /rediscover
```

- Check the result. **Source** should now show a pool name and **Stratum** should be a small number such as 2 or 3:

```cmd
w32tm /query /status
w32tm /query /configuration
```

- Test that a source answers without changing anything:

```cmd
w32tm /stripchart /computer:0.pool.ntp.org /samples:3 /dataonly
```

If this times out, check DNS for the name and the firewall for UDP 123.

- If synchronization does not start, read the Time-Service messages in the System log. A failure to resolve or reach a peer is logged there.

### Common mistakes

- Typing the server list without quotes, so only the first server is used.
- Running `w32tm /config` on the wrong computer, for example a member server instead of the PDC emulator.
- Pointing every domain controller at the internet, so the domain has several sources that disagree.
- Forgetting `/update` or the service restart, so the settings are saved but not used.
- Allowing UDP 123 on the computer but not on the network firewall.

### Key ideas

- One computer at the top of the domain takes time from outside; everything else follows it.
- Use three or more sources, or mark a fallback when you have only two.
- `/manualpeerlist`, `/syncfromflags:manual`, `/reliable:yes` and `/update` together set a source; the flag `0x8` selects normal client mode.
- A Group Policy setting overrides the registry, so check `/query /configuration`.
- UDP 123 must be allowed out, and DNS must resolve the source names.

### Key terms

- **NtpServer**: the registry value that holds the list of NTP servers.
- **Manual peer list**: the servers you set with `/manualpeerlist`.
- **Reliable time source**: a domain controller marked with `/reliable:yes` as a preferred source for the domain.
- **Poll interval**: how often the service asks its source for the time.
- **Pool**: a group of public NTP servers that share one DNS name, such as `pool.ntp.org`.

## Lesson 4: The domain time hierarchy

If every computer in a company asked the internet for the time, their clocks would still differ by small amounts, and the outside traffic would be wasteful. More importantly, Kerberos does not need the right time; it needs every computer to agree with its domain controller. Active Directory therefore builds a chain, so computers agree with each other first and with the outside world second. In this lesson you will learn who gets time from whom, how a domain controller chooses its source, and what happens when the chain is broken. The example domain is `harborline.local`, with domain controllers `HQ-DC01` and `HQ-DC02`.

### The chain from the top

Domain members, by default, use the sync type `NT5DS`, meaning "follow the domain hierarchy". The hierarchy has four levels. A workstation or member server takes its time from a domain controller in its own domain. A domain controller takes its time from a more authoritative domain controller: normally the **PDC emulator** of its domain. The PDC emulator of a child domain takes its time from a domain controller in its parent domain. At the top, the PDC emulator of the **forest root domain** has nobody above it, so it is the one computer configured with an external source, as you did in lesson 3.



In `harborline.local`, which is a single domain and therefore is its own forest root, the picture is simple. `HQ-DC01` holds the PDC emulator role and syncs from the pool. `HQ-DC02` syncs from `HQ-DC01`. Every workstation and member server syncs from a DC. Because every computer agrees with the DC it signs in to, Kerberos works, and the only computer that talks to the internet is `HQ-DC01`.

### How a domain controller picks a source

A domain controller does not follow a fixed rule. It runs up to six queries to find the best domain controller to sync from and scores what it finds. A DC in the same site scores 8 points, one marked as a reliable time source scores 4, one in the parent domain scores 2, and a PDC emulator scores 1. The scores add up, so a PDC emulator in the same site scores 9. The DC stops searching once it has found the best score available. In practice the result is what you would expect: a DC prefers a reliable source, and prefers one close by.

Remember what the first domain controller in a new domain does by default: it is set up as a reliable time source. That is why the PDC emulator is where the external settings go, and why the settings must travel with the role. The PDC emulator is one of the five **FSMO roles** from the Active Directory modules. If you move the role to another DC, the external NTP settings stay on the old one, and the new holder has none, so the domain quietly loses its outside source. Moving the role is therefore a two-part job: move the role, then move the time configuration.

### When something overrides the chain

The hierarchy only works for computers that follow it. A computer can be set to `NTP` with its own list, perhaps because it was once outside the domain, and it will then follow its own source and slowly disagree with its domain controller. This is one of the most common reasons why a single machine has time problems while all its neighbours are fine.

Virtual machines add a second source. A hypervisor can provide time to guests through integration services, and a guest running the domain hierarchy at the same time has two sources that may disagree. On a virtual domain controller, look at what `w32tm /query /status` reports as the source. If it names a virtual machine time provider instead of a domain controller, decide on purpose which source should win, and prefer the domain hierarchy and the PDC emulator's external source.

If a domain controller cannot find any reliable source in the hierarchy, it may keep running on its own clock, and `w32tm` shows `Local CMOS Clock` as the source. The time then drifts slowly and the domain goes on agreeing with itself while the outside world moves on. The first sign is often a certificate or log that does not line up.

Trust inside the chain is also what makes it safe. A member asks its domain controller for the time over a signed exchange, and the DC signs the reply with a key it shares with that member, so a forged answer from someone else on the network is rejected. Time from a manually listed source outside the domain has no such signature, which is another reason to let only one computer take time from outside and keep everything else inside the signed chain.

### In practice

- Find which DC holds the PDC emulator role (needs the Active Directory PowerShell module):

```powershell
Get-ADDomain | Select-Object DNSRoot, PDCEmulator
Get-ADForest | Select-Object RootDomain
```

`netdom query fsmo` lists all five roles.

- Find which DC a computer would use as its time server:

```powershell
Get-ADDomainController -Discover -Service TimeService
```

- Check where a member or a DC gets its time:

```cmd
w32tm /query /source
```

On a healthy domain member this is a DC name such as `HQ-DC02.harborline.local`. On the PDC emulator it is the external server you set in lesson 3.

- Put a computer back into the hierarchy if someone set it to a manual source:

```cmd
w32tm /config /syncfromflags:domhier /update
net stop w32time
net start w32time
w32tm /resync /rediscover
```

`domhier` stands for "domain hierarchy". Restarting the service makes sure it uses the change.

- Check every domain controller at once and compare their offsets:

```cmd
w32tm /monitor /domain:harborline.local
```

### Common mistakes

- Pointing several DCs, or all of them, at external servers.
- Configuring the wrong DC after the PDC emulator role moved, or moving the role and forgetting its time settings.
- Leaving a virtual machine syncing from its host while it also uses the domain hierarchy.
- Setting a member server to `NTP` and forgetting about it.
- Changing the time on a DC by hand to "fix" a user's sign-in, which can leave a larger gap after the next sync.

### Key ideas

- Members follow a DC, DCs follow the PDC emulator, and the forest root PDC emulator takes time from outside.
- A DC scores candidate sources by site, reliability, domain and PDC role, and picks the best.
- The external NTP settings must move with the PDC emulator role.
- A computer set to `NTP`, or a virtual machine with a second time source, breaks the chain for that computer.
- `w32tm /monitor` compares the whole domain at once.

### Key terms

- **Domain time hierarchy**: the chain of members, DCs and PDC emulators that pass time down from the forest root.
- **NT5DS**: the sync type that follows the domain hierarchy.
- **PDC emulator**: the DC with the FSMO role that is the time source for its domain.
- **Forest root domain**: the first domain created in a forest, whose PDC emulator sits at the top of the hierarchy.
- **`domhier`**: the `/syncfromflags` value that selects the domain hierarchy.

## Lesson 5: Troubleshoot time drift

A user calls to say they cannot sign in on their own laptop, though it worked yesterday and their password is right. The previous lessons gave you the pieces: why time breaks Kerberos, how the service works, how to set a source and how the domain chain should look. Now you need a routine that finds the computers that are off, finds the reason, fixes it from the right end, and proves it is fixed. This lesson ties the module together as a method you can repeat.

### Work from the top down

The most important rule is the order. The chain runs from the PDC emulator, to the other domain controllers, to the members. If the PDC emulator is wrong, everything below it follows a wrong clock, and fixing a member while its DC is off lasts only until the next sync. So check the top first, and then work down. Four questions, in this order, keep you on track. Which computers are off, and by how much? What is each of them using as its time source? Is that source reachable, and is the time service running? And is something overriding the hierarchy, such as a wrong sync type, a Group Policy, a virtual machine time provider or a hand-set clock?

### The usual causes

The same handful of causes explain most cases. The Windows Time service is stopped or disabled. A firewall blocks UDP 123 between the computer and its source. The PDC emulator has no working external source, so the whole domain drifts together. Someone set a computer to `NTP` or `NoSync`. A laptop's CMOS battery, the small battery that keeps the hardware clock running while it is switched off, has died, so it starts every day with a wrong date. A wrong time zone, which makes the UTC time wrong even though the screen looks right. Or the virtual machine host itself has a wrong clock.

Telling the cases apart is mostly a matter of comparing offsets. If one computer is far from its DC while every other computer agrees with that DC, the fault is on that one computer: its source, its service, its firewall or its battery. If all the computers agree with each other but disagree with real time, the fault is at the top, usually the PDC emulator and its external source. If the domain controllers disagree with one another, look at which sources they each chose, because one of them is probably following something other than the hierarchy.

### How big a correction the service will make

A related detail matters when a clock is badly off. The service only makes corrections up to a limit. On domain controllers, the largest correction it applies is 48 hours in either direction, set by `MaxPosPhaseCorrection` and `MaxNegPhaseCorrection`. If a DC is further off than that, the service logs an event and does not change the clock, so you must set the clock close to correct yourself and let the service finish the job. Domain members have no such limit by default. A stand-alone computer's limit is 15 hours.



### A worked example

Take the call from the start of this lesson. You run `w32tm /monitor /domain:harborline.local` and see that `HQ-DC01` and `HQ-DC02` agree within a fraction of a second, so the top of the chain is healthy. You then run `w32tm /stripchart /computer:HQ-DC01 /samples:3 /dataonly` on the laptop `LT-0142` and see an offset of about nine minutes. Only this computer is off, so the fault is on the laptop.

Next you ask the laptop what it uses. `w32tm /query /status` reports a source of `Local CMOS Clock`, and `w32tm /query /configuration` shows a `Type` of `NoSync`. Someone, perhaps the previous owner of the laptop, or a "performance tuning" script, turned synchronization off. Because the laptop has been disconnected from any source, its clock has drifted until it passed the 5-minute limit. The cause is now clear, and so is the fix: put it back on the domain hierarchy with `w32tm /config /syncfromflags:domhier /update`, restart the service and resync. You then check that the offset is close to zero, ask the user to sign in, and write in the ticket that the laptop's time type was `NoSync`.

### Fix the source, then verify

A manual `Set-Date` can bring a clock back for a moment, but if the source or setting that caused the drift is still wrong, the clock drifts again. The fix is always to repair the source or the setting, then confirm that the offset is far below the 5-minute limit on every computer you touched. Finish by having an affected user sign in, because the proof that time is fixed is that the real symptom has gone. Afterwards, read the Time-Service events in the System log from time to time. A message that the service has not synchronized for a long time is an early warning, and the event numbers differ between Windows versions, so read the message, not just the number.



### In practice

- **Step 1: measure.** From any computer, see every DC's offset, then a suspect member's:

```cmd
w32tm /monitor /domain:harborline.local
w32tm /stripchart /computer:HQ-DC01 /samples:5 /dataonly
```

`/monitor` lists each DC with its offset from the computer you run it on.

- **Step 2: ask the suspect what it is using.** On the affected computer:

```cmd
w32tm /query /status
w32tm /query /configuration
sc query w32time
```

Read the `Source`, the `Type` and whether the service is running.

- **Step 3: fix from the top.**
  - On the PDC emulator, set the external source as in lesson 3 and check that `Source` and `Stratum` look right.
  - On other DCs and on members, set them to follow the hierarchy as in lesson 4.
  - If a computer's time service is damaged, register it again:

```cmd
net stop w32time
w32tm /unregister
w32tm /register
net start w32time
w32tm /resync /rediscover
```

`/unregister` removes the service's registration and configuration, and `/register` puts the default back.

- **Step 4: recover a computer that is far off.** If a clock is hours or days wrong and the service will not correct it, set it close first, in an elevated PowerShell window, then resync:

```powershell
Set-Date -Date "2026-12-16 09:15"
w32tm /resync /rediscover
```

Check the time zone first with `Get-TimeZone`, because `Set-Date` takes local time.

- **Step 5: verify.** Compare the offsets again with `w32tm /monitor`, check `/query /status` on each computer you changed, and ask the affected users to sign in. Sign-in works again once the offset is within 5 minutes and the computer holds a fresh ticket. If a computer still has a bad ticket, sign out and back in, or run `klist purge` in the user's session to drop the cached tickets.
- Write down in the ticket what you found: the source, the offset before and after, and the reason it drifted.

### Common mistakes

- Fixing members first, and finding they drift again an hour later.
- Raising the Kerberos tolerance instead of repairing time.
- Changing several settings at once, so you cannot tell what fixed it.
- Closing the ticket before a real user signs in.
- Not recording the cause, so the same drift returns after a restore or after the PDC emulator role moves.

### Key ideas

- Start at the PDC emulator and work down, because members follow the DCs above them.
- Ask four questions: which computers, what source, is it reachable, and what overrides the chain.
- The usual causes are a stopped service, a blocked UDP 123, no external source, a manual setting, a dead CMOS battery, a wrong zone and a wrong host clock.
- A DC will not correct a clock more than 48 hours off, so set it near the correct time first.
- Verify with offsets and with a real user signing in, and record the cause.

### Key terms

- **Time drift**: a clock slowly moving away from the correct time.
- **Offset**: the difference between a computer's clock and its source, as shown by `w32tm /stripchart`.
- **CMOS battery**: the small battery that keeps a computer's hardware clock running when it is off.
- **`klist purge`**: the command that clears the cached Kerberos tickets in the current session.
